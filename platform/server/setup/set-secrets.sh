#!/usr/bin/env bash
# Puts the secret keys into the radio server's settings without showing them on screen or in any chat.
# Run in Terminal:  ~/Documents/Textures/platform/server/setup/set-secrets.sh
# Press Enter on a question to keep the value that's already there.
set -euo pipefail
HOST="${1:-178.128.33.133}"
KEY="$HOME/.ssh/id_ed25519_textures"
ask() { local v; read -r -s -p "$1: " v; echo >&2; printf '%s' "$v"; }
echo "Paste each key and press Enter (nothing shows while you paste; that's normal)."
SR=$(ask "Supabase secret key (sb_secret_…) or service_role key")
AK=$(ask "R2 Access Key ID")
SK=$(ask "R2 Secret Access Key")
# Sent over the encrypted SSH connection as input, never as part of a command line.
printf '%s\n%s\n%s\n' "$SR" "$AK" "$SK" | ssh -i "$KEY" root@"$HOST" '
  read -r SR; read -r AK; read -r SK
  F=/etc/textures/relay.env
  set_line() { [ -z "$2" ] && return; grep -v "^$1=" "$F" > "$F.new"; printf "%s=%s\n" "$1" "$2" >> "$F.new"; chmod 640 "$F.new"; chown root:textures "$F.new" 2>/dev/null || true; mv "$F.new" "$F"; }
  set_line SUPABASE_SERVICE_KEY "$SR"
  set_line R2_ACCESS_KEY_ID "$AK"
  set_line R2_SECRET_ACCESS_KEY "$SK"
  systemctl restart textures-relay; sleep 2
  echo "Relay: $(systemctl is-active textures-relay)"
  for k in SUPABASE_SERVICE_KEY R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY; do
    if grep -q "^$k=..*" "$F"; then echo "  $k: set"; else echo "  $k: missing"; fi
  done'
echo "Done. Tell Claude it's done so it can check."
