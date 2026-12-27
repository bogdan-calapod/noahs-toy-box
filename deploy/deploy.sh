#!/usr/bin/env bash
# Deploy dist/ to the toybox LXC (CT 123 on Proxmox host 192.168.1.188, 192.168.1.196).
# Usage: deploy/deploy.sh [--build] [--no-conf]
#   --build    run `npm ci && npm run build` first
#   --no-conf  skip pushing nginx-toybox.conf
# Needs key-based `ssh root@$PVE_HOST`. Atomic: extracts to a new dir, then swaps the symlink.
set -euo pipefail

PVE_HOST="${PVE_HOST:-192.168.1.188}"
CTID="${CTID:-123}"
CT_IP="${CT_IP:-192.168.1.196}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST="$ROOT_DIR/dist"
BUILD=0; CONF=1
for a in "$@"; do case "$a" in --build) BUILD=1;; --no-conf) CONF=0;; *) echo "unknown arg $a" >&2; exit 2;; esac; done

if [ "$BUILD" = 1 ]; then (cd "$ROOT_DIR" && npm ci && npm run build); fi
[ -f "$DIST/index.html" ] || { echo "dist/ missing: run with --build" >&2; exit 1; }

REL="release-$(date +%Y%m%d%H%M%S)"
SSH=(ssh -o BatchMode=yes "root@$PVE_HOST")

if [ "$CONF" = 1 ]; then
  "${SSH[@]}" "pct exec $CTID -- tee /etc/nginx/sites-available/toybox >/dev/null" < "$ROOT_DIR/deploy/nginx-toybox.conf"
  "${SSH[@]}" "pct exec $CTID -- bash -c 'ln -sf /etc/nginx/sites-available/toybox /etc/nginx/sites-enabled/toybox; rm -f /etc/nginx/sites-enabled/default; nginx -t'"
fi

echo "Uploading dist/ -> CT $CTID:/var/www/releases/$REL"
"${SSH[@]}" "pct exec $CTID -- mkdir -p /var/www/releases/$REL"
tar -C "$DIST" --exclude='_headers' -cf - . | "${SSH[@]}" "pct exec $CTID -- tar -xf - -C /var/www/releases/$REL --no-same-owner"

"${SSH[@]}" "pct exec $CTID -- bash -c 'set -e
  chmod -R a+rX /var/www/releases/$REL
  ln -sfn /var/www/releases/$REL /var/www/toybox.new && mv -T /var/www/toybox.new /var/www/toybox
  nginx -t && systemctl reload nginx
  cd /var/www/releases && ls -1dt release-* | tail -n +4 | xargs -r rm -rf'"   # keep 3 releases

echo "Done. Check: curl -sI http://$CT_IP/ | head -1"
