param(
  [string]$RootDir = (Get-Location).Path,
  [int]$Port = 69
)

$ErrorActionPreference = "Stop"
$rootFull = [System.IO.Path]::GetFullPath($RootDir)
if (-not $rootFull.EndsWith([System.IO.Path]::DirectorySeparatorChar)) {
  $rootFull += [System.IO.Path]::DirectorySeparatorChar
}

function Log-Msg([string]$msg) {
  [Console]::Out.WriteLine($msg)
  [Console]::Out.Flush()
}

function Send-TftpError($client, $ep, [int]$code, [string]$msg) {
  $msgBytes = [System.Text.Encoding]::ASCII.GetBytes($msg)
  $pkt = New-Object byte[] (4 + $msgBytes.Length + 1)
  $pkt[0] = 0
  $pkt[1] = 5
  $pkt[2] = [byte](($code -shr 8) -band 0xFF)
  $pkt[3] = [byte]($code -band 0xFF)
  [Array]::Copy($msgBytes, 0, $pkt, 4, $msgBytes.Length)
  $pkt[$pkt.Length - 1] = 0
  $null = $client.Send($pkt, $pkt.Length, $ep)
}

function Parse-NullStrings([byte[]]$buf, [int]$start) {
  $list = New-Object System.Collections.Generic.List[string]
  $i = $start
  while ($i -lt $buf.Length) {
    $zero = [Array]::IndexOf($buf, [byte]0, $i)
    if ($zero -lt 0) { break }
    $list.Add([System.Text.Encoding]::ASCII.GetString($buf, $i, $zero - $i))
    $i = $zero + 1
  }
  return $list
}

function Recv-Ack($xfer, $expectedEp, [int]$expectedBlock) {
  $deadline = [DateTime]::UtcNow.AddMilliseconds(2000)
  while ([DateTime]::UtcNow -lt $deadline) {
    $rem = [int][Math]::Max(1, ($deadline - [DateTime]::UtcNow).TotalMilliseconds)
    $xfer.Client.ReceiveTimeout = $rem
    try {
      $ep = New-Object System.Net.IPEndPoint([System.Net.IPAddress]::Any, 0)
      $rx = $xfer.Receive([ref]$ep)
      if (-not $ep.Address.Equals($expectedEp.Address) -or $ep.Port -ne $expectedEp.Port) {
        continue
      }
      if ($rx.Length -lt 4) { continue }
      $op = ([int]$rx[0] -shl 8) -bor [int]$rx[1]
      if ($op -eq 4) {
        $blk = ([int]$rx[2] -shl 8) -bor [int]$rx[3]
        if ($blk -eq ($expectedBlock -band 0xFFFF)) {
          return "OK"
        }
      } elseif ($op -eq 5) {
        $errCode = ([int]$rx[2] -shl 8) -bor [int]$rx[3]
        $errMsg = ""
        if ($rx.Length -gt 4) {
          $errMsg = [System.Text.Encoding]::ASCII.GetString($rx, 4, $rx.Length - 4).TrimEnd([char]0)
        }
        return "ERR:$errCode`:$errMsg"
      }
    } catch [System.Net.Sockets.SocketException] {
      return "TIMEOUT"
    }
  }
  return "TIMEOUT"
}

function Send-WithAck($xfer, $ep, [byte[]]$pkt, [int]$expectedBlock) {
  for ($try = 1; $try -le 8; $try++) {
    $null = $xfer.Send($pkt, $pkt.Length, $ep)
    $res = Recv-Ack $xfer $ep $expectedBlock
    if ($res -eq "OK") { return $true }
    if ($res.StartsWith("ERR:")) {
      Log-Msg "[TFTP] Client error on block $expectedBlock`: $res"
      return $false
    }
  }
  Log-Msg "[TFTP] Timeout waiting for ACK $expectedBlock from $($ep.Address):$($ep.Port)"
  return $false
}

function Handle-Rrq([byte[]]$req, $remoteEp) {
  $fields = Parse-NullStrings $req 2
  if ($fields.Count -lt 2) {
    Log-Msg "[TFTP] Malformed RRQ from $($remoteEp.Address):$($remoteEp.Port)"
    return
  }
  $rawName = $fields[0]
  $mode = $fields[1].ToLowerInvariant()
  Log-Msg "[TFTP] RRQ '$rawName' ($mode) from $($remoteEp.Address):$($remoteEp.Port)"

  $xfer = New-Object System.Net.Sockets.UdpClient(0)
  try {
    if ($mode -ne "octet") {
      Send-TftpError $xfer $remoteEp 4 "Only octet mode supported"
      return
    }

    $cleanName = $rawName.TrimStart('/')
    $baseName = [System.IO.Path]::GetFileName($cleanName)
    if ([string]::IsNullOrEmpty($cleanName) -or $cleanName -ne $baseName -or $cleanName.Contains("..")) {
      Send-TftpError $xfer $remoteEp 2 "Access violation"
      return
    }

    $targetPath = [System.IO.Path]::GetFullPath((Join-Path $rootFull $baseName))
    if (-not $targetPath.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase)) {
      Send-TftpError $xfer $remoteEp 2 "Access violation"
      return
    }
    if (-not (Test-Path -LiteralPath $targetPath -PathType Leaf)) {
      Log-Msg "[TFTP] File not found: $targetPath"
      Send-TftpError $xfer $remoteEp 1 "File not found"
      return
    }

    $data = [System.IO.File]::ReadAllBytes($targetPath)
    $blksize = 512
    $oackPairs = New-Object System.Collections.Generic.List[string]

    for ($i = 2; ($i + 1) -lt $fields.Count; $i += 2) {
      $optName = $fields[$i].ToLowerInvariant()
      $optVal = $fields[$i + 1]
      if ($optName -eq "blksize") {
        $reqBlk = 0
        if ([int]::TryParse($optVal, [ref]$reqBlk) -and $reqBlk -ge 8 -and $reqBlk -le 65464) {
          $blksize = [Math]::Min($reqBlk, 1468)
          $oackPairs.Add("blksize")
          $oackPairs.Add($blksize.ToString())
        }
      } elseif ($optName -eq "tsize") {
        $oackPairs.Add("tsize")
        $oackPairs.Add($data.Length.ToString())
      }
    }

    if ($oackPairs.Count -gt 0) {
      $ms = New-Object System.IO.MemoryStream
      $ms.WriteByte(0)
      $ms.WriteByte(6)
      foreach ($s in $oackPairs) {
        $b = [System.Text.Encoding]::ASCII.GetBytes($s)
        $ms.Write($b, 0, $b.Length)
        $ms.WriteByte(0)
      }
      $oackPkt = $ms.ToArray()
      $ms.Dispose()
      if (-not (Send-WithAck $xfer $remoteEp $oackPkt 0)) {
        return
      }
    }

    $block = 1
    $offset = 0
    while ($true) {
      $chunkLen = [Math]::Min($blksize, $data.Length - $offset)
      $pkt = New-Object byte[] (4 + $chunkLen)
      $pkt[0] = 0
      $pkt[1] = 3
      $pkt[2] = [byte](($block -shr 8) -band 0xFF)
      $pkt[3] = [byte]($block -band 0xFF)
      if ($chunkLen -gt 0) {
        [Array]::Copy($data, $offset, $pkt, 4, $chunkLen)
      }

      if (-not (Send-WithAck $xfer $remoteEp $pkt $block)) {
        return
      }

      if (($block % 1000) -eq 0) {
        Log-Msg "[TFTP] Progress: block $block ($($offset + $chunkLen)/$($data.Length) bytes)"
      }

      $offset += $chunkLen
      $block = ($block + 1) -band 0xFFFF
      if ($chunkLen -lt $blksize) { break }
    }

    Log-Msg "[TFTP] Done: $($data.Length) bytes sent to $($remoteEp.Address):$($remoteEp.Port)"
  } finally {
    $xfer.Close()
  }
}

$listener = New-Object System.Net.Sockets.UdpClient($Port)
try {
  Log-Msg "[TFTP] Listening on 0.0.0.0:$Port (root: $rootFull)"
  while ($true) {
    $ep = New-Object System.Net.IPEndPoint([System.Net.IPAddress]::Any, 0)
    $req = $listener.Receive([ref]$ep)
    if ($req.Length -lt 2) { continue }
    $op = ([int]$req[0] -shl 8) -bor [int]$req[1]
    if ($op -eq 1) {
      try {
        Handle-Rrq $req $ep
      } catch {
        Log-Msg "[TFTP] Transfer error: $($_.Exception.Message)"
      }
    } else {
      Log-Msg "[TFTP] Rejected opcode $op from $($ep.Address):$($ep.Port)"
      $tmp = New-Object System.Net.Sockets.UdpClient(0)
      try { Send-TftpError $tmp $ep 4 "Read-only TFTP server" } finally { $tmp.Close() }
    }
  }
} finally {
  $listener.Close()
}
