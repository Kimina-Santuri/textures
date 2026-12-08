#!/usr/bin/env bash
# Copy the server folder to the Textures radio server and run the setup there.
#
#   Trial (no domain yet):   ./send-to-server.sh 203.0.113.5
#   Full (domain ready):     DOMAIN=textures.example ./send-to-server.sh stream.textures.example
#
# Uses the SSH key ~/.ssh/id_ed25519_textures (its .pub was added to the server when it was created).
# Safe to run again: passwords are kept on the server in /etc/textures/passwords.
set -euo pipefail
HOST="${1:?Give the server address, e.g. ./send-to-server.sh 203.0.113.5}"
ADMIN_EMAIL="${ADMIN_EMAIL:-kimina@santuri.org}"
KEY="${KEY:-$HOME/.ssh/id_ed25519_textures}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"   # platform/server
SSH=(ssh -i "$KEY" -o StrictHostKeyChecking=accept-new "root@$HOST")

echo "== copying $HERE to $HOST"
rsync -az --delete --exclude node_modules --exclude '.env' -e "ssh -i $KEY -o StrictHostKeyChecking=accept-new" \
  "$HERE/" "root@$HOST:/root/textures-server/"

if [[ -n "${DOMAIN:-}" ]]; then
  "${SSH[@]}" "DOMAIN='$DOMAIN' ADMIN_EMAIL='$ADMIN_EMAIL' ${SITE_ORIGINS:+SITE_ORIGINS='$SITE_ORIGINS'} ${KEEP_PORT_8000:+KEEP_PORT_8000=1} bash /root/textures-server/setup/setup-ubuntu.sh"
else
  "${SSH[@]}" "TRIAL=1 ADMIN_EMAIL='$ADMIN_EMAIL' bash /root/textures-server/setup/setup-ubuntu.sh"
fi
