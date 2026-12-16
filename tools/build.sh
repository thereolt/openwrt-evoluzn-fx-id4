#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OPENWRT_DIR="${OPENWRT_DIR:-$ROOT_DIR/openwrt}"
OPENWRT_TAG="${OPENWRT_TAG:-v24.10.3}"
JOBS="${JOBS:-$(nproc)}"

echo "=== Building OpenWrt $OPENWRT_TAG for Evoluzn FX-ID4 ($JOBS jobs) ==="

if [ ! -d "$OPENWRT_DIR/.git" ]; then
	git clone --branch "$OPENWRT_TAG" --depth 1 https://git.openwrt.org/openwrt/openwrt.git "$OPENWRT_DIR"
else
	echo "Using existing OpenWrt tree at $OPENWRT_DIR"
fi

cd "$OPENWRT_DIR"

if [ ! -d feeds/luci ]; then
	./scripts/feeds update -a
	./scripts/feeds install -a
fi

if git apply --check "$ROOT_DIR/patches/openwrt-24.10.3-evoluzn-fx-id4.patch" 2>/dev/null; then
	git apply "$ROOT_DIR/patches/openwrt-24.10.3-evoluzn-fx-id4.patch"
else
	echo "Patch already applied (or target files already modified); skipping git apply."
fi

mkdir -p target/linux/ramips/dts
cp -f "$ROOT_DIR/target/linux/ramips/dts/mt7621_evoluzn_fx-id4.dts" target/linux/ramips/dts/

rm -rf "$OPENWRT_DIR/files"
cp -a "$ROOT_DIR/files" "$OPENWRT_DIR/files"

for dir in \
	etc/hotplug.d/iface \
	etc/init.d \
	etc/uci-defaults \
	usr/bin \
	usr/libexec; do
	if [ -d "$OPENWRT_DIR/files/$dir" ]; then
		find "$OPENWRT_DIR/files/$dir" -type f -exec chmod 0755 {} +
	fi
done

cp -f "$ROOT_DIR/config/diffconfig" "$OPENWRT_DIR/.config"
make defconfig
make -j"$JOBS"

BIN_DIR="$OPENWRT_DIR/bin/targets/ramips/mt7621"
INIT_BIN="$BIN_DIR/openwrt-ramips-mt7621-evoluzn_fx-id4-initramfs-kernel.bin"
SYSUP_BIN="$BIN_DIR/openwrt-ramips-mt7621-evoluzn_fx-id4-squashfs-sysupgrade.bin"

echo ""
echo "=== Build Complete ==="
ls -lh "$INIT_BIN" "$SYSUP_BIN"
sha256sum "$INIT_BIN" "$SYSUP_BIN"
