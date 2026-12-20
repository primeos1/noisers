#!/usr/bin/env bash
# Prepares a copy of the mobile app for an EAS cloud build.
#
# Why this exists: the app imports shared code from ../frontend (the wrap,
# the player insights, the club and match day shapes). Metro resolves those
# relative imports, so the uploaded project has to contain the repository
# layout — mobile/ next to frontend/ — or the bundle step fails with
# "Unable to resolve module ../../../../frontend/src/lib/wrap".
#
# EAS_NO_VCS=1 uploads exactly this folder as the project root, so we put
# mobile/ at the top of it and copy frontend/ in beside it. The build then
# lands at <root>/mobile, and ../frontend resolves as it does locally.
#
# Usage:  bash scripts/prepare-eas-build.sh [target-dir]
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${1:-${EAS_SCRATCH:-$REPO/.eas-build}}"

echo "Repo:    $REPO"
echo "Target:  $TARGET"

if [ ! -f "$REPO/mobile/package.json" ]; then
  echo "ERROR: $REPO/mobile/package.json not found — run this from the repo root." >&2
  exit 1
fi

rm -rf "$TARGET"
mkdir -p "$TARGET/mobile" "$TARGET/frontend"

# The app itself: source, config and assets. No node_modules (EAS installs
# its own), no .expo cache, no native projects (they are generated).
tar -C "$REPO/mobile" \
  --exclude=node_modules \
  --exclude=.expo \
  --exclude=ios \
  --exclude=android \
  --exclude=dist \
  --exclude='*.apk' \
  --exclude='*.p8' \
  --exclude='*.ipa' \
  -cf - . | tar -C "$TARGET/mobile" -xf -

# The shared web code the app imports. Only the source is needed; the web
# app's own build output and dependencies are not.
tar -C "$REPO/frontend" \
  --exclude=node_modules \
  --exclude=dist \
  --exclude=.wrangler \
  -cf - . | tar -C "$TARGET/frontend" -xf -

echo
echo "Prepared:"
echo "  app:     $TARGET/mobile"
echo "  shared:  $TARGET/frontend"
echo
echo "Build from inside the app folder:"
echo "  cd $TARGET/mobile && npm ci && EAS_NO_VCS=1 EAS_SKIP_AUTO_FINGERPRINT=1 npx eas-cli build -p ios --profile production"
