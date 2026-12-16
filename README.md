# OpenWrt 24.10.3 for Evoluzn FX-ID4 (PLDT Home WiFi CAT6)

Full, open, reproducible mainline **OpenWrt 24.10.3** (`Linux 6.6.104`, `ramips/mt7621`) port for the **Evoluzn FX-ID4** LTE CAT6 gigabit router — complete with source DTS, patches, rootfs overlay, hardware-verified LEDs, LuCI hardware console (Light + Dark mode), and step-by-step UART/TFTP flashing instructions.

> No paywalls, no private builds, no gatekeeping. Built so anyone with an FX-ID4 can flash OpenWrt or compile it from source themselves.

---

## Features

- **Mainline OpenWrt `24.10.3` / Linux `6.6.104`** on MediaTek `MT7621A` + `MT7530` DSA switch.
- **Auto-WAN Combo Port (`lan1`):** Automatically probes `lan1` on link-up via DHCP (`metric 10` WAN) or bridges it into `br-lan` (`Auto`, `Force WAN`, `Force LAN` modes configurable in LuCI).
- **CAT6 LTE Modem Dashboard & Toggle:** Powers the internal USB RNDIS/ACM modem cleanly on/off via **GPIO 6** (`fxid4-ltepower`), defaults to disabled (`lte_enabled=0`) for clean Ethernet/AP usage without SIM clutter, and supports AT band locking, APN configuration, signal telemetry, and modem power-cycling (`Network → FX-ID4 Modem & Ports`).
- **Complete 9-LED Front-Panel Mapping:**
  - Real traffic blinking (`netdev` `link tx rx`) on `2.4Ghz`, `5Ghz`, and `LAN1`–`LAN4`
  - True active-HIGH polarity fix on `GPIO 5` & `GPIO 9`
  - Dynamic **Ethernet** link LED (`GPIO 7`)
  - Real Internet reachability check (`fxid4-inetled`) lighting **Internet** Blue when online (works in both Router/WAN and bridged LAN AP mode) and Red when offline.
- **Custom Hardware Console LuCI Theme (`fxid4`):** Clean Light & Dark Mode UI (auto-follows OS `prefers-color-scheme: dark` with a persistent header/login **Dark / Light** toggle) + live port matrix and telemetry widget on **Status → Overview**.
- **Safe Partition Layout:** Keeps stock `u-boot` (`mtd0`), Wi-Fi calibration & MACs (`factory` / `mtd2`), and stock dual-boot recovery partition (`oem-backup` / `mtd4`) marked **read-only**.

---

## Hardware Specifications

| Component | Hardware |
|---|---|
| **SoC** | MediaTek MT7621A (Dual-Core 880 MHz, MIPS 1004Kc) |
| **RAM** | 128 MB DDR3 |
| **Flash** | 32 MB SPI NOR (`W25Q256FV`) |
| **2.4 GHz Wi-Fi** | MediaTek MT7603E (`mt7603e`, PCIe0, `eeprom@0`) |
| **5 GHz Wi-Fi** | MediaTek MT7612E (`mt76x2e`, PCIe1, `eeprom@8000`) |
| **Ethernet Switch** | Embedded MT7530 5-port Gigabit DSA (`lan1`–`lan4` + `wan`) |
| **LTE Modem** | Internal USB CAT6 modem (`rndis_host` `usb0` + `cdc_acm` `/dev/ttyACM0`, power on GPIO 6) |
| **Buttons** | Reset (GPIO 12), WPS (GPIO 17), LTE/ODU Reset (GPIO 11) |
| **UART Header** | `57600 8N1` (`3.3V` TTL) |

---

## Front-Panel LED Mapping (Left to Right)

| # | Icon | Linux LED / Driver | Hardware Pin / Polarity | Behavior in This Build |
|---|---|---|---|---|
| 1 | **Power (`⏻`)** | Hardwired to 3.3V | — | Solid Blue when powered |
| 2 | **Ethernet** | `blue:ethernet` | GPIO 7 (active-LOW) | Blue when any `lan1`–`lan4` has link; Off when unplugged |
| 3 | **2.4Ghz** | `mt76-phy0` | MT7603E LED pin 0 (active-low) | Solid Blue when `phy0-ap0` is up, blinks on TX/RX |
| 4 | **5Ghz** | `mt76-phy1` | MT7612E LED pin 2 (active-low) | Solid Blue when `phy1-ap0` is up, blinks on TX/RX |
| 5 | **Internet (`🌐`)** | `blue:internet` / `red:internet` | GPIO 16 / GPIO 24 (active-LOW) | Blue when Internet ping succeeds; Red when offline |
| 6 | **Data (`‹·›`)** | `green:lan1` *(+ `blue:lan1`, `red:lan1`)* | GPIO 22 *(13, 23)* (active-LOW) | Green & blinks on `lan1` TX/RX; Off when unplugged |
| 7 | **Signal 1** | `green:lan2` *(+ `blue:lan2`)* | GPIO 26 *(14)* (active-LOW) | Green & blinks on `lan2` TX/RX; Off when unplugged |
| 8 | **Signal 2** | `green:lan3` *(+ `blue:lan3`)* | GPIO 27 *(15)* (active-LOW) | Green & blinks on `lan3` TX/RX; Off when unplugged |
| 9 | **Signal 3** | `green:lan4` *(+ `blue:lan4`)* | GPIO 9 *(5)* (**active-HIGH**) | Green & blinks on `lan4` TX/RX; Off when unplugged |

---

## Flash Partition Layout (32 MB NOR)

| Partition | Name | Address Range | Size | Purpose |
|---|---|---|---|---|
| `mtd0` | `u-boot` | `0x00000000` – `0x00030000` | 192 KB | Ralink U-Boot 1.1.3 (**read-only**) |
| `mtd1` | `u-boot-env` | `0x00030000` – `0x00040000` | 64 KB | U-Boot environment |
| `mtd2` | `factory` | `0x00040000` – `0x00050000` | 64 KB | Wi-Fi EEPROM & factory MACs (**read-only — back up!**) |
| `mtd3` | `firmware` | `0x00050000` – `0x00fb0000` | 15,744 KB | OpenWrt kernel + rootfs (`squashfs`) |
| `mtd4` | `oem-backup` | `0x00fb0000` – `0x02000000` | 16,704 KB | Stock dual-boot image + NV/certs (**read-only preserved**) |

---

## Prebuilt Release Downloads (`v1.0.0`)

Verify SHA-256 checksums before flashing:

| Artifact | Size | SHA-256 |
|---|---|---|
| `openwrt-ramips-mt7621-evoluzn_fx-id4-initramfs-kernel.bin` | 8,023,151 B | `368c80722976e97906294f3dea6225bb60bdf2012f126993310531af37335bc5` |
| `openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin` | 8,324,155 B | `2e559fcb14b57a27589bf8c310ed84d83a3ea794a9ec6a80586f46b5ffad748a` |

- **First-time install (from stock firmware):** Use `initramfs-kernel.bin` to boot into RAM via UART/TFTP, back up your full flash, then flash `squashfs-sysupgrade.bin`.
- **Upgrading existing OpenWrt:** Flash `squashfs-sysupgrade.bin` directly in LuCI (**System → Backup / Flash Firmware**) or via SSH (`sysupgrade`).

---

## Installation Guide (Stock → OpenWrt via UART + TFTP)

> **Warning:** Opening the router and soldering/holding UART pins is required on stock firmware because stock HTTP updates reject unsigned OpenWrt images. Always make a full 32 MB flash backup before writing to flash.

### 1. Prepare Your PC & TFTP Server
1. Connect a USB-to-TTL (`3.3V`) adapter to the FX-ID4 UART header (**TX, RX, GND** — do **not** connect VCC) at **`57600` baud, `8N1`**.
2. Connect an Ethernet cable from your PC to the router's **LAN2** port (avoid `lan1` during initial TFTP/setup).
3. Set your PC Ethernet adapter to static IPv4 **`10.10.10.3`** / subnet **`255.255.255.0`** (matching the FX-ID4 U-Boot defaults `ipaddr=10.10.10.123`, `serverip=10.10.10.3`).
4. Place `openwrt-ramips-mt7621-evoluzn_fx-id4-initramfs-kernel.bin` in a folder and serve it over TFTP (UDP port 69). On Windows you can run the included helper from that folder (allow UDP 69 through Windows Firewall):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\tools\tftp_server.ps1
   ```

### 2. Boot OpenWrt Initramfs Into RAM
1. Power on the router while watching the serial console (`57600 8N1`).
2. When the U-Boot boot menu appears, press **`1`** (`Load system code to SDRAM via TFTP`):
   - Confirm / enter device IP: `10.10.10.123`
   - Confirm / enter server IP: `10.10.10.3`
   - Filename: `openwrt-ramips-mt7621-evoluzn_fx-id4-initramfs-kernel.bin`
3. Wait ~30 seconds for OpenWrt to boot into RAM (UART will run at `57600`, or connect over Ethernet).

### 3. Back Up Your Entire Stock Flash (Mandatory!)
Change your PC Ethernet adapter back to **DHCP** (the router serves `192.168.10.1/24`), or assign `192.168.10.2/24`, then pull every stock MTD partition over SSH before flashing permanently:

```sh
ssh root@192.168.10.1 "cat /dev/mtd0" > backup_mtd0_uboot.bin
ssh root@192.168.10.1 "cat /dev/mtd1" > backup_mtd1_uboot_env.bin
ssh root@192.168.10.1 "cat /dev/mtd2" > backup_mtd2_factory.bin
ssh root@192.168.10.1 "cat /dev/mtd3" > backup_mtd3_stock_firmware.bin
ssh root@192.168.10.1 "cat /dev/mtd4" > backup_mtd4_oem_backup.bin
```

Keep these backups safe — especially **`mtd2` (`factory`)**, which holds your unique Wi-Fi calibration and MAC addresses!

### 4. Permanently Flash OpenWrt (`sysupgrade`)
Upload `openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin` to `/tmp/` (or flash via LuCI **System → Backup / Flash Firmware**):

```sh
scp -O openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin root@192.168.10.1:/tmp/
ssh root@192.168.10.1 "sysupgrade -n /tmp/openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin"
```

After reboot (~45 seconds):
- **Web UI:** `http://192.168.10.1/`
- **Username:** `root` *(no password by default — set a strong password immediately under **System → Administration**)*

---

## Building from Source (Ubuntu / WSL2 / Debian)

Install OpenWrt build dependencies:

```sh
sudo apt update
sudo apt install -y build-essential clang flex bison g++ gawk gcc-multilib g++-multilib \
  gettext git libncurses5-dev libssl-dev python3-setuptools rsync swig unzip zlib1g-dev \
  file wget curl cpio xz-utils
```

Run the reproducible build script from the repository root:

```sh
chmod +x tools/build.sh
./tools/build.sh
```

Built images will be written to `./openwrt/bin/targets/ramips/mt7621/`.

---

## Repository Layout

```text
├── config/
│   └── diffconfig                              # Minimal OpenWrt 24.10.3 package & target config
├── files/                                      # Rootfs overlay (LuCI fxid4 app, Dark/Light theme, scripts)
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
    ├── build.sh                                # One-command reproducible OpenWrt 24.10.3 builder
    └── tftp_server.ps1                         # Standalone read-only Windows PowerShell TFTP server
```

---

## Disclaimer & License

- Flashing custom firmware is at your own risk. Always back up your stock flash (`mtd0`–`mtd4`) before flashing.
- Licensed under **GPL-2.0-or-later** ([LICENSE](LICENSE)).
