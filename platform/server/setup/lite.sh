#!/usr/bin/env bash
# Textures data-saver stream: /lite is /live re-encoded at 64 kbps (half the mobile data).
# It listens to /live like any player, so it carries whatever is on air: Go live, BUTT, or the standby loop.
# Run by textures-lite.service with /etc/textures/relay.env (ICECAST_URL, LITE_KBPS).
set -euo pipefail
: "${ICECAST_URL:?ICECAST_URL missing (see /etc/textures/relay.env)}"
REST="${ICECAST_URL#icecast://}"              # source:PASSWORD@127.0.0.1:8000/live
SOURCE="http://${REST#*@}"                     # http://127.0.0.1:8000/live (no login needed to listen)
TARGET="${ICECAST_URL%/*}/lite"

# 32 kHz suits 64 kbps MP3 (cleaner than squeezing 44.1 kHz); MP3 plays on every phone.
exec ffmpeg -hide_banner -loglevel warning -nostdin \
  -icy 0 -reconnect 1 -reconnect_streamed 1 -reconnect_on_network_error 1 -reconnect_delay_max 5 -i "$SOURCE" \
  -map 0:a -c:a libmp3lame -b:a "${LITE_KBPS:-64}k" -ar 32000 -ac 2 \
  -content_type audio/mpeg -ice_name "Textures (data saver)" -ice_description "Textures at ${LITE_KBPS:-64} kbps" \
  -f mp3 "$TARGET"
