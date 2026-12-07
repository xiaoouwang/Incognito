#!/usr/bin/env bash
# Deploy the Incognito Albert proxy to the EOSC VM (SSH host: eosc).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REMOTE_DIR=/home/ubuntu/albert-incognito
HOST="${EOSC_SSH_HOST:-eosc}"

echo "→ Sync ${ROOT}/web_interface/eosc-server/ → ${HOST}:${REMOTE_DIR}/"
rsync -av --delete \
  --exclude '.env' \
  "${ROOT}/web_interface/eosc-server/" \
  "${HOST}:${REMOTE_DIR}/"

echo "→ Install systemd unit"
scp "${ROOT}/web_interface/deploy/albert-incognito.service" \
  "${HOST}:/tmp/albert-incognito.service"
ssh "${HOST}" 'sudo mv /tmp/albert-incognito.service /etc/systemd/system/albert-incognito.service
  sudo systemctl daemon-reload
  sudo systemctl enable albert-incognito
  sudo systemctl restart albert-incognito
  systemctl is-active albert-incognito'

echo "→ Ensure Caddy site (merge from albert_ocr deploy/Caddyfile if needed)"
echo "  If albert-incognito.*.sslip.io is not yet in /etc/caddy/Caddyfile, copy the"
echo "  block from web_interface/deploy/Caddyfile.snippet (or albert_ocr/web/deploy/Caddyfile),"
echo "  then: ssh ${HOST} 'sudo systemctl reload caddy'"

echo "→ Health check"
curl -fsS --max-time 20 \
  "https://albert-incognito.89.47.191.203.sslip.io/api/health" \
  && echo \
  || echo "Health URL not reachable yet (Caddy site or cert may still need setup)."

echo "Done."
