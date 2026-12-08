#!/usr/bin/env bash
# Textures standby stream: keeps /standby playing so listeners stay connected when nobody is live.
# Icecast moves listeners of /live here when the DJ's connection drops, and back as soon as the DJ returns.
# /standby-lite is the same at the data saver's format, for /lite listeners if the data-saver encoder restarts.
#
# Plays STANDBY_FILE on a loop (a station ID, a jingle, a track or an old mix: any audio file ffmpeg reads), or
# silence if there's no file. Staff change it in the editor (Station → Off-air music): the relay writes the new file
# and standby.txt (the now-playing credit), and this script notices within a few seconds, with no restart.
# By hand: copy a file to /var/lib/textures/standby.mp3 (picked up the same way).
# Run by textures-standby.service with /etc/textures/relay.env (ICECAST_URL, STREAM_KBPS).
set -euo pipefail
: "${ICECAST_URL:?ICECAST_URL missing (see /etc/textures/relay.env)}"
FILE="${STANDBY_FILE:-/var/lib/textures/standby.mp3}"
INFO="${FILE%.mp3}.txt"
TARGET="${ICECAST_URL%/*}/standby"            # icecast://source:PASSWORD@127.0.0.1:8000/standby
TARGET_LITE="${ICECAST_URL%/*}/standby-lite"
ADMIN="http://${ICECAST_URL#icecast://}"; ADMIN="${ADMIN%/*}"
DEFAULT_TEXT="${STANDBY_TEXT:-Textures · back soon}"
CHECK_EVERY="${STANDBY_CHECK_SECONDS:-5}"

stamp() { stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null || echo 0; }
text() { if [[ -s "$INFO" ]]; then head -c 300 "$INFO"; else printf '%s' "$DEFAULT_TEXT"; fi; }
# Now-playing text once the mount is up (the source login may set metadata for its own mount).
set_meta() {
  local song; song="$(text)"
  for mount in /standby /standby-lite; do
    ( for _ in 1 2 3 4 5 6 7 8 9 10; do
        sleep 1
        curl -fsS -o /dev/null -G "$ADMIN/admin/metadata" --data-urlencode "mount=$mount" \
          --data-urlencode "mode=updinfo" --data-urlencode "charset=UTF-8" --data-urlencode "song=$song" && break
      done ) &
  done
}

# Two parts joined by a pipe, so the connection to Icecast never drops when the music changes:
#   reader:  plays the current file on a seamless loop as raw audio (or silence when there's no file); it's the only
#            part that restarts, when the file changes
#   encoder: turns that into the two MP3 streams and stays connected to Icecast the whole time
WORK="$(mktemp -d)"
PCM=(-f s16le -ar 44100 -ac 2)
reader() {
  while true; do
    if [[ -s "$FILE" ]]; then
      ffmpeg -hide_banner -loglevel error -nostdin -re -stream_loop -1 -i "$FILE" -map 0:a "${PCM[@]}" - &
    else
      ffmpeg -hide_banner -loglevel error -nostdin -re -f lavfi -i "anullsrc=r=44100:cl=stereo" "${PCM[@]}" - &
    fi
    local p=$!
    echo "$p" > "$WORK/reader"
    wait "$p" || sleep 1     # stopped for new music, or a file it couldn't read: go round again
  done
}
watcher() {
  local audio_at text_at; audio_at="$(stamp "$FILE")"; text_at="$(stamp "$INFO")"
  set_meta
  while sleep "$CHECK_EVERY"; do
    if [[ "$(stamp "$FILE")" != "$audio_at" ]]; then
      audio_at="$(stamp "$FILE")"; sleep 1
      [[ -f "$WORK/reader" ]] && kill "$(cat "$WORK/reader")" 2>/dev/null || true    # new music from the next second
    fi
    if [[ "$(stamp "$INFO")" != "$text_at" ]]; then text_at="$(stamp "$INFO")"; set_meta; fi
  done
}

# The parts run in the background and the script waits on them, so stopping the service (or a test) stops them all.
pids=()
stop() {
  trap - TERM INT EXIT
  [[ -f "$WORK/reader" ]] && kill "$(cat "$WORK/reader")" 2>/dev/null
  kill "${pids[@]}" 2>/dev/null
  rm -rf "$WORK"
  exit "${1:-0}"
}
trap 'stop 0' TERM INT
mkfifo "$WORK/pcm"
reader > "$WORK/pcm" & pids+=($!)
watcher & pids+=($!)
# Same format as the live stream (MP3, same bitrate, 44.1 kHz stereo), so players don't stall when moved across.
ffmpeg -hide_banner -loglevel warning -nostdin "${PCM[@]}" -i "$WORK/pcm" \
  -c:a libmp3lame -b:a "${STREAM_KBPS:-128}k" -ar 44100 -ac 2 \
  -content_type audio/mpeg -ice_name Textures -ice_description "Off air" -f mp3 "$TARGET" \
  -c:a libmp3lame -b:a "${LITE_KBPS:-64}k" -ar 32000 -ac 2 \
  -content_type audio/mpeg -ice_name "Textures (data saver)" -ice_description "Off air" -f mp3 "$TARGET_LITE" &
encoder=$!; pids+=("$encoder")
# If the encoder stops (Icecast restarting, say), stop everything and let systemd start the service again.
wait "$encoder" || code=$?
stop "${code:-1}"
