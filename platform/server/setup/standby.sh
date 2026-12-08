#!/usr/bin/env bash
# Textures standby stream: keeps /standby playing so listeners stay connected when nobody is live.
# Icecast moves listeners of /live here when the DJ's connection drops, and back as soon as the DJ returns.
# /standby-lite is the same at the data saver's format, for /lite listeners if the data-saver encoder restarts.
#
# Plays STANDBY_FILE on a loop (a station ID, a jingle or an old mix: any audio file ffmpeg reads), or silence if
# there's no file. To change it: copy a file to /var/lib/textures/standby.mp3, then
#   systemctl restart textures-standby
# Run by textures-standby.service with /etc/textures/relay.env (ICECAST_URL, STREAM_KBPS).
set -euo pipefail
: "${ICECAST_URL:?ICECAST_URL missing (see /etc/textures/relay.env)}"
FILE="${STANDBY_FILE:-/var/lib/textures/standby.mp3}"
TARGET="${ICECAST_URL%/*}/standby"            # icecast://source:PASSWORD@127.0.0.1:8000/standby
TARGET_LITE="${ICECAST_URL%/*}/standby-lite"
ADMIN="http://${ICECAST_URL#icecast://}"; ADMIN="${ADMIN%/*}"
TEXT="${STANDBY_TEXT:-Textures · back soon}"

if [[ -s "$FILE" ]]; then
  input=(-re -stream_loop -1 -i "$FILE")
else
  input=(-re -f lavfi -i "anullsrc=r=44100:cl=stereo")
fi

# Same format as the live stream (MP3, same bitrate, 44.1 kHz stereo), so players don't stall when moved across.
# Now-playing text once the mount is up (the source login may set metadata for its own mount).
for mount in /standby /standby-lite; do
  ( for _ in 1 2 3 4 5 6 7 8 9 10; do
      sleep 1
      curl -fsS -o /dev/null -G "$ADMIN/admin/metadata" --data-urlencode "mount=$mount" \
        --data-urlencode "mode=updinfo" --data-urlencode "charset=UTF-8" --data-urlencode "song=$TEXT" && break
    done ) &
done

exec ffmpeg -hide_banner -loglevel warning -nostdin "${input[@]}" -map 0:a \
  -c:a libmp3lame -b:a "${STREAM_KBPS:-128}k" -ar 44100 -ac 2 \
  -content_type audio/mpeg -ice_name Textures -ice_description "Back soon" -f mp3 "$TARGET" \
  -map 0:a -c:a libmp3lame -b:a "${LITE_KBPS:-64}k" -ar 32000 -ac 2 \
  -content_type audio/mpeg -ice_name "Textures (data saver)" -ice_description "Back soon" -f mp3 "$TARGET_LITE"
