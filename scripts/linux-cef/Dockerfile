# Builder for the Linux AppImage (CEF runtime).
#
# Why Arch, and why this date: the Linux app runs on CEF 151.3.24 (the `cef`
# crate's build metadata, see src-tauri/vendor/tauri-runtime-cef), and Twitch
# needs H.264 + AAC, which the stock CEF downloads leave out. Arch's own `cef`
# package is built with `proprietary_codecs=true ffmpeg_branding="Chrome"`, and
# its 151.3.24-1 (2026-08-22 to 2026-09-10 in [extra]) is the exact CEF commit
# the runtime binds to: 2384915b7b1f0fe5ad1107e48d80c34e86b698d7, Chromium
# 151.0.7922.174. The Arch Linux Archive keeps that day's whole repository, so
# the image is pinned to an archlinux:base tag from that window and its mirror
# to the same day: libcef.so and every library it links come from one
# consistent snapshot instead of today's rolling Arch.
#
# The AppImage bundles its own glibc and every library (sharun), so building on
# a 2026 Arch does not raise the floor for users on older distros.
FROM archlinux:base-20260906.0.587075

ARG ARCH_SNAPSHOT=2026/09/06

# The Archive stalls single connections now and then ("Operation too slow"
# with pacman's default 5 parallel downloads; a stall hangs forever with the
# timeout off). So: two at a time, pacman's normal timeout, and retries. Files
# that did arrive stay in pacman's cache, so each retry only fetches the rest.
RUN printf 'Server = https://archive.archlinux.org/repos/%s/$repo/os/$arch\n' "$ARCH_SNAPSHOT" \
      > /etc/pacman.d/mirrorlist \
 && sed -i 's/^#\?ParallelDownloads.*/ParallelDownloads = 2/' /etc/pacman.conf \
 && retry() { for i in 1 2 3 4 5 6 7 8 9 10; do "$@" && return 0; echo "retry $i: $*"; sleep 5; done; return 1; } \
 && retry pacman -Syyuu --noconfirm \
 && retry pacman -S --noconfirm --needed \
      base-devel git rustup nodejs npm \
      cef \
      gtk3 libayatana-appindicator xdotool openssl libwebp \
      nss pipewire-audio pulseaudio-alsa vulkan-icd-loader mesa \
      patchelf file desktop-file-utils strace wget zsync ripgrep \
      xorg-server-xvfb dbus \
 && test "$(pacman -Q cef)" = "cef 151.3.24-1" \
 && pacman -Scc --noconfirm

# Build-only: tauri-runtime names webkit2gtk types on Linux whatever runtime the
# app picks, so its -sys crates need the headers and pkg-config files to
# compile. Nothing is called, so `--as-needed` drops the library from the
# binary; build-appimage.sh checks that libwebkit2gtk is not linked.
RUN for i in 1 2 3 4 5 6 7 8 9 10; do pacman -S --noconfirm --needed webkit2gtk-4.1 && break; echo "retry $i"; sleep 5; done \
 && pacman -Q webkit2gtk-4.1 \
 && pacman -Scc --noconfirm

RUN rustup default stable && rustup component remove rust-docs 2>/dev/null || true

WORKDIR /src
