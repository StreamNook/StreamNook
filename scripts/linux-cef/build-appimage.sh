#!/bin/bash
# Build StreamNook.AppImage for Linux on the CEF runtime, with H.264 + AAC.
#
# Runs INSIDE the image from scripts/linux-cef/Dockerfile, with the repository
# at /src (a clean copy: `git archive HEAD` plus the untracked .env the build
# reads). Outputs land in $OUT (default /out):
#
#   StreamNook.AppImage   the bundle, the exact file the updater serves
#   build-info.txt        versions and hashes this run checked
#
# Steps, each checked rather than assumed:
#   1. Lay Arch's codec-enabled CEF 151.3.24 out the way cef-dll-sys reads a
#      local distribution (CEF_PATH/<ver>/cef_linux_x86_64 + archive.json), and
#      point CEF_DOWNLOAD_URL at a dead host: when the layout is wrong the crate
#      would otherwise download the STOCK codec-less CEF without a word, and the
#      app would play black and silent (GitHub #250).
#   2. Build the frontend and the release binary (tauri build --no-bundle: the
#      Tauri CLI's AppImage bundler is the WebKitGTK/linuxdeploy one and knows
#      nothing about CEF).
#   3. Prove the libcef.so next to the binary is Arch's codec build, byte for byte.
#   4. Pack with quick-sharun (pkgforge-dev/Anylinux-AppImages): the binary, CEF
#      and EVERY library they load, glibc included, so the AppImage starts on
#      distros older and newer than this builder.
#   5. Check the result is a type-2 AppImage (the magic the updater tests before
#      it installs anything).
set -euo pipefail

CEF_VER=151.3.24
CEF_NAME="cef_binary_151.3.24+g2384915+chromium-151.0.7922.174_linux64_minimal.tar.bz2"
# quick-sharun is pinned to a commit; it pins the hashes of what it downloads.
QUICK_SHARUN_REV=${QUICK_SHARUN_REV:-7b737cc0d6d9b9a061e3073285e809aac1f91fdf}
OUT=${OUT:-/out}
JOBS=${JOBS:-4}
export CARGO_TARGET_DIR=${CARGO_TARGET_DIR:-/target}

say() { printf '\n==== %s\n' "$*"; }

test -f /src/src-tauri/Cargo.toml || { echo "no repository at /src"; exit 1; }
test "$(pacman -Q cef)" = "cef $CEF_VER-1" || { echo "expected Arch cef $CEF_VER-1, have $(pacman -Q cef)"; exit 1; }
mkdir -p "$OUT"

say "1. CEF $CEF_VER from Arch (proprietary codecs) as CEF_PATH"
cef_root=/opt/cef-path/$CEF_VER/cef_linux_x86_64
rm -rf /opt/cef-path
mkdir -p "$cef_root"
cp -a /usr/lib/cef/. "$cef_root/"
cp -a /usr/include/cef/include "$cef_root/include"
printf '{"type":"minimal","name":"%s","sha1":""}\n' "$CEF_NAME" > "$cef_root/archive.json"
export CEF_PATH=/opt/cef-path
export CEF_DOWNLOAD_URL=http://127.0.0.1:9/refusing-the-stock-codec-less-cef
cef_sha=$(sha256sum /usr/lib/cef/libcef.so | cut -d' ' -f1)
echo "libcef.so $cef_sha"

bin="$CARGO_TARGET_DIR/release/StreamNook"
if [ "${PACK_ONLY:-0}" = 1 ]; then
  # Local iteration on packing: reuse the binary the last full run left.
  say "2. (PACK_ONLY) reusing $bin"
else
  say "2. frontend + release binary"
  cd /src
  npm ci --no-audit --no-fund
  npx tauri build --no-bundle -- -j "$JOBS"
fi
test -x "$bin" || { echo "no binary at $bin"; exit 1; }

say "3. the bundled CEF is the codec build"
# cef-dll-sys copies the distribution three levels above its OUT_DIR, which was
# target/<profile>/ until cargo moved build-script outputs one level deeper
# (the build-dir layout); the copy then lands under target/<profile>/build/.
# Every copy it made is checked, and the runtime files are put beside the
# binary from the same Arch package either way.
found=0
while IFS= read -r f; do
  found=1
  got=$(sha256sum "$f" | cut -d' ' -f1)
  if [ "$got" != "$cef_sha" ]; then
    echo "$f is NOT Arch's codec build ($got); refusing to pack a player that cannot decode H.264"
    exit 1
  fi
  echo "ok: $f"
done < <(find "$CARGO_TARGET_DIR/release" -name libcef.so -type f)
[ "$found" = 1 ] || echo "note: cef-dll-sys copied no libcef.so into the target dir"
cp -a /usr/lib/cef/. "$CARGO_TARGET_DIR/release/"
# Not an official build means DCHECKs compiled in, which kill renderers on a
# failed assert and slow every frame (field report on GitHub #250: a self-built
# CEF went from 80 to 8 "DCHECK" strings once dcheck_always_on was off). Arch
# builds with is_official_build=true; this keeps it honest.
dchecks=$(strings -a /usr/lib/cef/libcef.so | rg -c DCHECK || true)
echo "DCHECK strings in libcef.so: $dchecks"
[ "${dchecks:-0}" -le 20 ] || { echo "libcef.so looks like a DCHECK build ($dchecks); refusing"; exit 1; }
# WebKitGTK is only in the build for tauri-runtime's type names; linking it
# would make sharun bundle about 100 MB of a web engine the app never starts.
if ldd "$bin" | rg -q "libwebkit2gtk|libjavascriptcoregtk"; then
  ldd "$bin" | rg "webkit|javascriptcore"
  echo "the binary links WebKitGTK; the CEF build must not"
  exit 1
fi
# Our binary must find libcef.so beside itself ($ORIGIN rpath from build.rs).
ldd "$bin" | rg -q "libcef.so => $CARGO_TARGET_DIR/release/libcef.so" \
  || { ldd "$bin" | rg libcef; echo "libcef.so does not resolve next to the binary"; exit 1; }

say "4. AppDir + AppImage (quick-sharun $QUICK_SHARUN_REV)"
work=$(mktemp -d /tmp/sn-appimage.XXXXXX)
cd "$work"
curl -fsSL -o quick-sharun \
  "https://raw.githubusercontent.com/pkgforge-dev/Anylinux-AppImages/$QUICK_SHARUN_REV/useful-tools/quick-sharun.sh"
chmod +x quick-sharun

mkdir -p AppDir/bin
cp "$bin" AppDir/bin/StreamNook
# Everything cef-dll-sys put beside the binary is CEF's runtime: libcef.so,
# the ANGLE/SwiftShader GL libraries, the .pak resources, icudtl.dat,
# v8_context_snapshot.bin, locales/ and chrome-sandbox.
cp -a /usr/lib/cef/. AppDir/bin/

# Icons where linux_desktop_entry.rs copies them from ($APPDIR/usr/share/icons).
for pair in 32x32:32x32.png 128x128:128x128.png 256x256:128x128@2x.png 512x512:icon.png; do
  size=${pair%%:*}; file=${pair#*:}
  install -Dm644 "/src/src-tauri/icons/$file" "AppDir/usr/share/icons/hicolor/$size/apps/StreamNook.png"
done
# The entry linux_desktop_entry.rs renders into ~/.local/share/applications.
cat > StreamNook.desktop <<'EOF'
[Desktop Entry]
Type=Application
Name=StreamNook
Comment=Watch and chat on Twitch, Kick and YouTube
Exec=StreamNook %u
Icon=StreamNook
Categories=AudioVideo;Video;
MimeType=x-scheme-handler/streamnook;
StartupWMClass=StreamNook
Terminal=false
EOF

export ARCH=x86_64
export APPDIR="$work/AppDir"
export OUTPATH="$work/dist"
export OUTNAME=StreamNook.AppImage
export DESKTOP="$work/StreamNook.desktop"
export ICON="/src/src-tauri/icons/icon.png"
export DEPLOY_CHROMIUM=1
export DEPLOY_OPENGL=1
export DEPLOY_VULKAN=1
export DEPLOY_PIPEWIRE=1
export DEPLOY_PULSE=1
export DEPLOY_GTK=1
export DEPLOY_P11KIT=1
# Tracing launches the app to find dlopened libraries; this app needs a
# display, D-Bus and a profile to get that far, so the Chromium set above is
# deployed explicitly instead.
export STRACE_MODE=0
# Mesa from the same snapshot, llvmpipe and its libLLVM included. quick-sharun
# stops here by default and points at pkgforge's LLVM-free mesa, but that is a
# rolling "continuous" release built on today's Arch: it cannot be pinned, and
# its glibc can be newer than this snapshot's. Mesa has to come from the
# bundle (the host's would load against our glibc), so the snapshot's it is;
# llvmpipe is also the software fallback on a machine without a usable GPU.
export I_WANT_FAT_APPIMAGE=1
# No fix-namespaces.hook: it asks for an admin password (pkexec) to turn off
# Ubuntu's user-namespace restriction system-wide, and where it cannot, it
# blocks the launch on an "unprivileged user-namespaces are disabled" dialog.
# The app decides its sandbox itself (linux_graphics.rs: user namespaces when
# they work, otherwise --no-sandbox, logged), so it needs neither.
# CEF's own libraries (libcef.so, ANGLE's libEGL/libGLESv2, SwiftShader) are
# passed so their dependencies get deployed too, but quick-sharun also copies
# each one into lib/ under its full source path (lib/tmp/sn-appimage.X/AppDir/
# bin/libcef.so), a second 200 MB libcef.so with no resources beside it. The
# copies in bin/ are the ones CEF loads (SHARUN_EXTRA_LIBRARY_PATH puts bin/
# first), so the mirrored tree is removed and nothing may point into it.
./quick-sharun AppDir/bin/StreamNook AppDir/bin/*.so* /usr/lib/libnss* /usr/lib/libsoftokn3.so /usr/lib/libfreeblpriv3.so /usr/lib/libgtk-3.so* /usr/lib/libayatana-appindicator3.so*
rm -rf "$APPDIR/lib/${work#/}" "$APPDIR/shared/lib/${work#/}"
rmdir -p "$APPDIR/lib/tmp" "$APPDIR/shared/lib/tmp" 2>/dev/null || true
dangling=$(find "$APPDIR" -xtype l)
[ -z "$dangling" ] || { echo "dangling links in the AppDir:"; echo "$dangling"; exit 1; }
( cd "$APPDIR" && find . -maxdepth 3 ! -path './share/*' | sort ) > "$OUT/appdir-tree.txt"
du -sh "$APPDIR"/* | sort -h | tail -8
./quick-sharun --make-appimage

# CEF reads icudtl.dat, the .pak files, locales/ and v8_context_snapshot.bin
# from libcef.so's own directory. A layout that separates them aborts every
# launch before a window ("Invalid file descriptor to ICU data received"), and
# a flat target/release/ never shows it (GitHub #250 field report).
while IFS= read -r lib; do
  d=$(dirname "$lib")
  for r in icudtl.dat v8_context_snapshot.bin resources.pak chrome_100_percent.pak locales/en-US.pak; do
    test -e "$d/$r" || { echo "$r is not beside $lib"; exit 1; }
  done
  echo "ok: CEF resources beside ${lib#$APPDIR/}"
done < <(find "$APPDIR" -name libcef.so -type f)
find "$APPDIR" -name libcef.so -type f | rg -q . || { echo "no libcef.so in the AppDir"; exit 1; }

say "5. check the AppImage"
built="$OUTPATH/$OUTNAME"
test -s "$built" || { ls -la "$OUTPATH"; echo "no AppImage"; exit 1; }
magic=$(head -c 11 "$built" | od -An -tx1 | tr -d ' \n')
case "$magic" in
  7f454c46????????414902) ;;
  *) echo "not a type-2 AppImage (magic $magic)"; exit 1 ;;
esac
install -m755 "$built" "$OUT/StreamNook.AppImage"

say "6. smoke test: start it headless and ask its webview for H.264 + AAC"
# A normal user (Chromium will not run as root with its sandbox), a virtual X
# display and a session bus (CEF dies without one), FUSE-less extract-and-run.
# Passes only when the main webview answers MediaSource.isTypeSupported for
# Twitch's H.264 + AAC with true: proof the shipped file plays Twitch, not just
# that it contains our libcef.so.
id smoke >/dev/null 2>&1 || useradd -m smoke
install -o smoke -m755 "$OUT/StreamNook.AppImage" /home/smoke/StreamNook.AppImage
cat > /tmp/sn-codec-probe.mjs <<'EOF'
const port = process.argv[2];
const deadline = Date.now() + 90_000;
let page;
while (!page && Date.now() < deadline) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    page = list.find((t) => t.type === 'page' && /^(tauri|http|https):/.test(t.url));
  } catch {}
  if (!page) await new Promise((r) => setTimeout(r, 1000));
}
if (!page) { console.log('no webview answered on the debug port'); process.exit(2); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, expression:
  `JSON.stringify({ h264_aac: MediaSource.isTypeSupported('video/mp4; codecs="avc1.64002A,mp4a.40.2"'),
    aac: MediaSource.isTypeSupported('audio/mp4; codecs="mp4a.40.2"'), ua: navigator.userAgent })` } }));
const msg = await new Promise((r) => { ws.onmessage = (e) => r(JSON.parse(e.data)); });
const v = JSON.parse(msg.result.result.value);
console.log(JSON.stringify(v));
process.exit(v.h264_aac && v.aac ? 0 : 3);
EOF
log=/home/smoke/smoke.log
su smoke -s /bin/bash -c "cd ~ && APPIMAGE_EXTRACT_AND_RUN=1 SN_CDP_PORT=9339 \
  xvfb-run -a -s '-screen 0 1600x1000x24' dbus-run-session -- ./StreamNook.AppImage > $log 2>&1 &"
probe=0
node /tmp/sn-codec-probe.mjs 9339 || probe=$?
pkill -u smoke -f StreamNook || true
sleep 2
if rg -q "FATAL|Check failed|Invalid file descriptor to ICU" "$log"; then
  rg "FATAL|Check failed|ICU" "$log" | head -5; echo "the AppImage logged a fatal error at start"; exit 1
fi
[ "$probe" = 0 ] || { tail -30 "$log"; echo "smoke test failed (probe exit $probe)"; exit 1; }
echo "smoke test passed"

version=$(rg -m1 '^version' /src/src-tauri/Cargo.toml | sed 's/.*"\(.*\)".*/\1/')
{
  echo "version $version"
  echo "cef $(pacman -Q cef)"
  echo "libcef.so sha256 $cef_sha"
  echo "quick-sharun $QUICK_SHARUN_REV"
  echo "AppImage sha256 $(sha256sum "$OUT/StreamNook.AppImage" | cut -d' ' -f1)"
  echo "AppImage size $(stat -c%s "$OUT/StreamNook.AppImage")"
} | tee "$OUT/build-info.txt"
rm -rf "$work"
