#!/usr/bin/env bash
# Puts the Cloudflare analytics token on the radio server without showing it on screen or in any chat, then copies
# Cloudflare's numbers into Supabase once to check it works. Doesn't restart the relay (safe during a show).
# Run in Terminal:  ~/Documents/Textures/platform/server/setup/set-cloudflare-token.sh
set -euo pipefail
HOST="${1:-178.128.33.133}"
KEY="$HOME/.ssh/id_ed25519_textures"
read -r -s -p "Cloudflare API token (nothing shows while you paste; that's normal): " T; echo
[ -n "$T" ] || { echo "Nothing pasted; nothing changed."; exit 1; }
# Sent over the encrypted SSH connection as input, never as part of a command line.
printf '%s\n' "$T" | ssh -i "$KEY" root@"$HOST" '
  read -r T
  F=/etc/textures/relay.env
  grep -v "^CF_ANALYTICS_TOKEN=" "$F" > "$F.new"; printf "CF_ANALYTICS_TOKEN=%s\n" "$T" >> "$F.new"
  chmod 640 "$F.new"; chown root:textures "$F.new" 2>/dev/null || true; mv "$F.new" "$F"
  echo "Token saved. Copying Cloudflare numbers once to check:"
  systemctl start textures-cf-stats.service && journalctl -u textures-cf-stats.service -n 3 --no-pager -o cat | tail -2'
echo "Done. Tell Claude it's done so it can check."
