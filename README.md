# OpenWrt 24.10.3 for Evoluzn FX-ID4 (PLDT Home WiFi CAT6)

This is an OpenWrt 24.10.3 (`Linux 6.6.104`, `ramips/mt7621`) port for the Evoluzn FX-ID4 LTE CAT6 router. It includes the Device Tree, target patches, rootfs overlay, LED and modem helper scripts, a custom LuCI theme with light and dark modes, and build/flashing scripts.

The source files and prebuilt images are public so anyone with an FX-ID4 can flash OpenWrt or compile it locally without dealing with paywalled or private builds.

## What's Included

- Mainline OpenWrt `24.10.3` (`Linux 6.6.104`) targeting the MediaTek `MT7621A` and embedded `MT7530` DSA switch.
- Auto-WAN combo port on `lan1`. On link-up, `fxid4-autowan` probes `lan1` via DHCP and brings it up as WAN (`metric 10`) if an upstream DHCP server responds; otherwise it bridges `lan1` into `br-lan`. You can switch between `Auto`, `Force WAN`, and `Force LAN` in LuCI.
- Internal CAT6 LTE modem control via GPIO 6 (`fxid4-ltepower`). The internal USB RNDIS/ACM modem is turned off by default (`lte_enabled=0`) to keep the router clean when used over Ethernet or as an AP. Under `Network → FX-ID4 Modem & Ports`, you can power-cycle the modem, send AT band-lock commands, set the APN, and view signal stats.
- All 9 front-panel LEDs mapped and tested against the board:
  - Traffic blinking (`netdev` `link tx rx`) on `2.4Ghz`, `5Ghz`, and `LAN1`–`LAN4`
  - Active-HIGH polarity fix for `GPIO 5` and `GPIO 9`
  - Ethernet link LED on `GPIO 7`
  - Internet reachability daemon (`fxid4-inetled`) that lights the Internet LED blue when online and red when offline, working in both router/WAN mode and bridged LAN AP mode
- Custom LuCI theme (`fxid4`) with light and dark modes. It follows `prefers-color-scheme: dark` by default and adds a persistent `Dark / Light` toggle on the header and login screen, along with a port status matrix and hardware widget on `Status → Overview`.
- Preserved flash layout. Stock `u-boot` (`mtd0`), Wi-Fi calibration and MAC addresses (`factory` / `mtd2`), and the stock dual-boot recovery partition (`oem-backup` / `mtd4`) stay read-only.

## Hardware Specifications

| Component | Hardware |
|---|---|
| SoC | MediaTek MT7621A (Dual-Core 880 MHz, MIPS 1004Kc) |
| RAM | 128 MB DDR3 |
| Flash | 32 MB SPI NOR (`W25Q256FV`) |
| 2.4 GHz Wi-Fi | MediaTek MT7603E (`mt7603e`, PCIe0, `eeprom@0`) |
| 5 GHz Wi-Fi | MediaTek MT7612E (`mt76x2e`, PCIe1, `eeprom@8000`) |
| Ethernet Switch | Embedded MT7530 5-port Gigabit DSA (`lan1`–`lan4` + `wan`) |
| LTE Modem | Internal USB CAT6 modem (`rndis_host` `usb0` + `cdc_acm` `/dev/ttyACM0`, power on GPIO 6) |
| Buttons | Reset (GPIO 12), WPS (GPIO 17), LTE/ODU Reset (GPIO 11) |
| UART Header | `57600 8N1` (`3.3V` TTL) |

## Front-Panel LED Mapping (Left to Right)

| # | Icon | Linux LED / Driver | Hardware Pin / Polarity | Behavior in This Build |
|---|---|---|---|---|
| 1 | Power (`⏻`) | Hardwired to 3.3V | — | Solid Blue when powered |
| 2 | Ethernet | `blue:ethernet` | GPIO 7 (active-LOW) | Blue when any `lan1`–`lan4` has link; Off when unplugged |
| 3 | 2.4Ghz | `mt76-phy0` | MT7603E LED pin 0 (active-low) | Solid Blue when `phy0-ap0` is up, blinks on TX/RX |
| 4 | 5Ghz | `mt76-phy1` | MT7612E LED pin 2 (active-low) | Solid Blue when `phy1-ap0` is up, blinks on TX/RX |
| 5 | Internet (`🌐`) | `blue:internet` / `red:internet` | GPIO 16 / GPIO 24 (active-LOW) | Blue when Internet ping succeeds; Red when offline |
| 6 | Data (`‹·›`) | `green:lan1` *(+ `blue:lan1`, `red:lan1`)* | GPIO 22 *(13, 23)* (active-LOW) | Green & blinks on `lan1` TX/RX; Off when unplugged |
| 7 | Signal 1 | `green:lan2` *(+ `blue:lan2`)* | GPIO 26 *(14)* (active-LOW) | Green & blinks on `lan2` TX/RX; Off when unplugged |
| 8 | Signal 2 | `green:lan3` *(+ `blue:lan3`)* | GPIO 27 *(15)* (active-LOW) | Green & blinks on `lan3` TX/RX; Off when unplugged |
| 9 | Signal 3 | `green:lan4` *(+ `blue:lan4`)* | GPIO 9 *(5)* (active-HIGH) | Green & blinks on `lan4` TX/RX; Off when unplugged |

## Flash Partition Layout (32 MB NOR)

| Partition | Name | Address Range | Size | Purpose |
|---|---|---|---|---|
| `mtd0` | `u-boot` | `0x00000000` – `0x00030000` | 192 KB | Ralink U-Boot 1.1.3 (read-only) |
| `mtd1` | `u-boot-env` | `0x00030000` – `0x00040000` | 64 KB | U-Boot environment |
| `mtd2` | `factory` | `0x00040000` – `0x00050000` | 64 KB | Wi-Fi EEPROM & factory MACs (read-only — back up before flashing) |
| `mtd3` | `firmware` | `0x00050000` – `0x00fb0000` | 15,744 KB | OpenWrt kernel + rootfs (`squashfs`) |
| `mtd4` | `oem-backup` | `0x00fb0000` – `0x02000000` | 16,704 KB | Stock dual-boot image + NV/certs (read-only, preserved) |

## Prebuilt Release Downloads (`v1.0.0`)

Check the SHA-256 hashes before flashing:

| Artifact | Size | SHA-256 |
|---|---|---|
| `openwrt-ramips-mt7621-evoluzn_fx-id4-initramfs-kernel.bin` | 8,023,151 B | `368c80722976e97906294f3dea6225bb60bdf2012f126993310531af37335bc5` |
| `openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin` | 8,324,155 B | `2e559fcb14b57a27589bf8c310ed84d83a3ea794a9ec6a80586f46b5ffad748a` |

- First-time install from stock firmware: boot `initramfs-kernel.bin` into RAM over UART/TFTP, dump a full backup of your flash, then flash `squashfs-sysupgrade.bin`.
- Upgrading an existing OpenWrt install: flash `squashfs-sysupgrade.bin` through LuCI (`System → Backup / Flash Firmware`) or over SSH using `sysupgrade`.

## Installation Guide (Stock → OpenWrt via UART + TFTP)

> **Warning:** Stock firmware rejects unsigned OpenWrt images through the web updater, so the initial install requires opening the case and using the UART header. Back up the full 32 MB flash before writing anything to NOR.

### 1. Prepare Your PC and TFTP Server

1. Connect a `3.3V` USB-to-TTL adapter to the FX-ID4 UART header (TX, RX, GND only — leave VCC disconnected) at `57600` baud, `8N1`.
2. Plug an Ethernet cable from your PC into `LAN2`. Avoid `lan1` during initial TFTP and setup.
3. Set your PC's Ethernet adapter to static IPv4 `10.10.10.3` with subnet mask `255.255.255.0`. This matches the FX-ID4 U-Boot defaults (`ipaddr=10.10.10.123`, `serverip=10.10.10.3`).
4. Put `openwrt-ramips-mt7621-evoluzn_fx-id4-initramfs-kernel.bin` in a directory and serve it over TFTP (UDP port 69). On Windows, you can run the helper script from that directory (make sure UDP 69 is allowed through Windows Firewall):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\tools\tftp_server.ps1
   ```

### 2. Boot OpenWrt Initramfs Into RAM

1. Power on the router with your serial terminal open (`57600 8N1`).
2. When the U-Boot menu appears, press `1` (`Load system code to SDRAM via TFTP`):
   - Device IP: `10.10.10.123`
   - Server IP: `10.10.10.3`
   - Filename: `openwrt-ramips-mt7621-evoluzn_fx-id4-initramfs-kernel.bin`
3. Give it about 30 seconds to boot OpenWrt into RAM. UART stays at `57600`, or you can connect over Ethernet once it is up.

### 3. Back Up the Stock Flash

Switch your PC Ethernet adapter back to DHCP (the router runs on `192.168.10.1/24`), or assign a static IP like `192.168.10.2/24`. Dump all five MTD partitions over SSH before flashing:

```sh
ssh root@192.168.10.1 "cat /dev/mtd0" > backup_mtd0_uboot.bin
ssh root@192.168.10.1 "cat /dev/mtd1" > backup_mtd1_uboot_env.bin
ssh root@192.168.10.1 "cat /dev/mtd2" > backup_mtd2_factory.bin
ssh root@192.168.10.1 "cat /dev/mtd3" > backup_mtd3_stock_firmware.bin
ssh root@192.168.10.1 "cat /dev/mtd4" > backup_mtd4_oem_backup.bin
```

Keep these dumps somewhere safe. `mtd2` (`factory`) contains the board's unique Wi-Fi calibration data and MAC addresses, which cannot be recreated from another unit.

### 4. Flash OpenWrt Permanently (`sysupgrade`)

Copy `openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin` to `/tmp/` and run `sysupgrade`, or upload it through LuCI under `System → Backup / Flash Firmware`:

```sh
scp -O openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin root@192.168.10.1:/tmp/
ssh root@192.168.10.1 "sysupgrade -n /tmp/openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin"
```

After reboot (~45 seconds):

- Web UI: `http://192.168.10.1/`
- Username: `root` (no password by default — set one right away under `System → Administration`)

## Building from Source (Ubuntu / WSL2 / Debian)

Install the OpenWrt build dependencies:

```sh
sudo apt update
sudo apt install -y build-essential clang flex bison g++ gawk gcc-multilib g++-multilib \
  gettext git libncurses5-dev libssl-dev python3-setuptools rsync swig unzip zlib1g-dev \
  file wget curl cpio xz-utils
```

Run the build script from the repository root:

```sh
chmod +x tools/build.sh
./tools/build.sh
```

Compiled images end up in `./openwrt/bin/targets/ramips/mt7621/`.

## Repository Layout

```text
├── config/
│   └── diffconfig                              # Minimal OpenWrt 24.10.3 package & target config
├── files/                                      # Rootfs overlay (LuCI fxid4 app, theme, scripts)
│   ├── etc/
│   │   ├── config/fxid4                        # LAN1 auto-WAN & LTE power defaults
│   │   ├── hotplug.d/iface/95-fxid4-leds       # Triggers Internet LED refresh on interface events
│   │   ├── init.d/fxid4-{autowan,inetled,ltepower}
│   │   └── uci-defaults/98-fxid4-ui-and-wan, 99-fx-id4-defaults
│   ├── lib/upgrade/keep.d/fxid4
│   ├── usr/
│   │   ├── bin/fxid4-{at,autowan,inetled}      # AT command helper, Auto-WAN/Eth LED, Internet probe daemon
│   │   ├── libexec/fxid4-inetprobe             # Temporary bridge DHCP gateway probe helper
│   │   └── share/...                           # LuCI fxid4 ucode RPC, ACL, menu, theme templates
│   └── www/...                                 # Custom fxid4 Light/Dark CSS & dashboard views
├── patches/
│   └── openwrt-24.10.3-evoluzn-fx-id4.patch    # Adds evoluzn_fx-id4 profile & factory MAC setup
├── target/linux/ramips/dts/
│   └── mt7621_evoluzn_fx-id4.dts               # Device Tree (MT7621A, partitions, buttons, GPIOs, Wi-Fi LEDs)
└── tools/
    ├── build.sh                                # OpenWrt 24.10.3 build script
    └── tftp_server.ps1                         # Standalone read-only Windows PowerShell TFTP server
```

## Disclaimer & License

- Flashing custom firmware is at your own risk. Back up `mtd0`–`mtd4` before writing to flash.
- Licensed under GPL-2.0-or-later ([LICENSE](LICENSE)).
