#!/bin/bash
# Local driver (WSL with Docker): build StreamNook.AppImage from a commit.
#
#   bash scripts/linux-cef/build-local.sh [<git rev>]   (default HEAD)
#
# Builds the image from scripts/linux-cef/Dockerfile, exports the commit with
# `git archive` (so another session's uncommitted edits never ride along), adds
# the untracked .env the build reads, and runs build-appimage.sh in the image.
# Everything lives under $WORK (default /root/sn-linux-cef): src/, target/
# (kept warm between runs), cargo/ (registry cache), out/ (the AppImage).
# Delete $WORK when done; `docker rmi streamnook-linux-cef` drops the image.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
rev=${1:-HEAD}
WORK=${WORK:-/root/sn-linux-cef}
IMAGE=${IMAGE:-streamnook-linux-cef}
JOBS=${JOBS:-4}

mkdir -p "$WORK"/{target,cargo/registry,cargo/git,out}
docker build -t "$IMAGE" "$here"

rm -rf "$WORK/src"
mkdir -p "$WORK/src"
git -C "$repo" archive "$rev" | tar -x -C "$WORK/src"
if [ -f "$repo/.env" ]; then cp "$repo/.env" "$WORK/src/.env"; fi
echo "source: $(git -C "$repo" rev-parse --short "$rev")"

# The release profile is thin LTO with one codegen unit: the last link of the
# app crate alone peaks near 7 GB. The cap keeps a runaway from taking WSL.
docker run --rm \
  --memory "${MEM:-11g}" \
  -e JOBS="$JOBS" \
  -e PACK_ONLY="${PACK_ONLY:-0}" \
  -v "$WORK/src:/src" \
  -v "$WORK/target:/target" \
  -v "$WORK/out:/out" \
  -v "$WORK/cargo/registry:/root/.cargo/registry" \
  -v "$WORK/cargo/git:/root/.cargo/git" \
  -v "$here/build-appimage.sh:/builder/build-appimage.sh:ro" \
  "$IMAGE" bash /builder/build-appimage.sh
