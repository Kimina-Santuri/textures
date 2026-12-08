#!/usr/bin/env bash
# Textures standby stream: keeps /standby playing so listeners stay connected when nobody is live.
# Icecast moves listeners of /live here when the DJ's connection drops, and back as soon as the DJ returns.
# /standby-lite is the same at the data saver's format, for /lite listeners if the data-saver encoder restarts.
#
# Plays the off-air rotation: the tracks in STANDBY_DIR/playlist.txt (set in the editor: Station → Off-air music),
# shuffled each round (or in order), with each track's credit sent as the now-playing text when it starts. The
# track playing is noted in STANDBY_NOW so the website can credit it. A changed list is picked up within seconds,
# without restarting and without a break in the stream.
# Older single-file setup: with no playlist, STANDBY_FILE loops (credit from standby.txt). With neither: silence.
# Run by textures-standby.service with /etc/textures/relay.env (ICECAST_URL, STREAM_KBPS).
set -euo pipefail
: "${ICECAST_URL:?ICECAST_URL missing (see /etc/textures/relay.env)}"
DIR="${STANDBY_DIR:-/var/lib/textures/standby}"
LIST="$DIR/playlist.txt"
SHUF="$DIR/shuffle"
NOW="${STANDBY_NOW:-/run/textures-standby/now.txt}"
FILE="${STANDBY_FILE:-/var/lib/textures/standby.mp3}"
INFO="${FILE%.mp3}.txt"
TARGET="${ICECAST_URL%/*}/standby"            # icecast://source:PASSWORD@127.0.0.1:8000/standby
TARGET_LITE="${ICECAST_URL%/*}/standby-lite"
ADMIN="http://${ICECAST_URL#icecast://}"; ADMIN="${ADMIN%/*}"
DEFAULT_TEXT="${STANDBY_TEXT:-Textures · back soon}"
CHECK_EVERY="${STANDBY_CHECK_SECONDS:-5}"

stamp() { stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null || echo 0; }
legacy_text() { if [[ -s "$INFO" ]]; then head -c 300 "$INFO"; else printf '%s' "$DEFAULT_TEXT"; fi; }
# Now-playing text for both mounts (retries until the mount is up; runs in the background).
set_meta() {
  local song="$1"
  for mount in /standby /standby-lite; do
    ( for _ in 1 2 3 4 5 6 7 8 9 10; do
        curl -fsS -o /dev/null -G "$ADMIN/admin/metadata" --data-urlencode "mount=$mount" \
          --data-urlencode "mode=updinfo" --data-urlencode "charset=UTF-8" --data-urlencode "song=$song" 2>/dev/null && break
        sleep 1
      done ) &
  done
}
note_now() { mkdir -p "$(dirname "$NOW")" 2>/dev/null || true; printf '%s\t%s\n' "$1" "$2" > "$NOW" 2>/dev/null || true; }

WORK="$(mktemp -d)"
PCM=(-f s16le -ar 44100 -ac 2)
play() {   # one ffmpeg into the pipe; its pid is noted so the watcher can cut it short
  ffmpeg -hide_banner -loglevel error -nostdin -re "$@" -map 0:a "${PCM[@]}" - &
  local p=$!
  echo "$p" > "$WORK/reader"
  wait "$p" || true
}
reader() {
  local last="" round line file credit id
  while true; do
    rm -f "$WORK/reload"
    if [[ -s "$LIST" ]]; then
      round=()
      if [[ "$(head -c 3 "$SHUF" 2>/dev/null)" == "off" ]]; then
        while IFS= read -r line; do [[ -n "$line" ]] && round+=("$line"); done < "$LIST"
      else
        while IFS= read -r line; do [[ -n "$line" ]] && round+=("$line"); done < <(awk -v seed="$RANDOM$$" 'BEGIN{srand(seed)} NF{print rand()"\t"$0}' "$LIST" | sort -n | cut -f2-)
        # Don't start a new round with the track that just played.
        if (( ${#round[@]} > 1 )) && [[ "$(cut -f3 <<<"${round[0]}")" == "$last" ]]; then round=("${round[@]:1}" "${round[0]}"); fi
      fi
      if (( ${#round[@]} == 0 )); then sleep 1; continue; fi
      for line in "${round[@]}"; do
        [[ -f "$WORK/reload" ]] && break
        IFS=$'\t' read -r file credit id <<<"$line"
        [[ -s "$file" ]] || continue
        credit="$(awk -F'\t' -v id="$id" '$3 == id { print $2; exit }' "$LIST" 2>/dev/null || true)"; credit="${credit:-Textures · off air}"
        note_now "$id" "$credit"
        set_meta "$credit"
        play -i "$file"
        last="$id"
      done
      sleep 0.2
    elif [[ -s "$FILE" ]]; then
      note_now "" "$(legacy_text)"; set_meta "$(legacy_text)"
      play -stream_loop -1 -i "$FILE"
    else
      note_now "" "$DEFAULT_TEXT"; set_meta "$DEFAULT_TEXT"
      play -f lavfi -t 60 -i "anullsrc=r=44100:cl=stereo"
    fi
  done
}
shuf_state() { cat "$SHUF" 2>/dev/null || true; }
tracks_of() { { cut -f1,3 "$LIST" 2>/dev/null || true; } | sort | cksum; }
watcher() {   # new tracks or shuffle setting: cut the current track and start a fresh round; new credits: just the text
  local list_at shuf_at file_at info_at set_at id credit
  list_at="$(stamp "$LIST")"; shuf_at="$(shuf_state)"; file_at="$(stamp "$FILE")"; info_at="$(stamp "$INFO")"; set_at="$(tracks_of)"
  while sleep "$CHECK_EVERY"; do
    if [[ "$(stamp "$LIST")" != "$list_at" || "$(shuf_state)" != "$shuf_at" || "$(stamp "$FILE")" != "$file_at" ]]; then
      list_at="$(stamp "$LIST")"; file_at="$(stamp "$FILE")"
      sleep 1
      if [[ "$(tracks_of)" == "$set_at" && "$(shuf_state)" == "$shuf_at" && -s "$LIST" ]]; then
        # Same tracks, new credits: update the one playing now.
        id="$(cut -f1 "$NOW" 2>/dev/null || true)"
        credit="$(awk -F'\t' -v id="$id" '$3 == id { print $2; exit }' "$LIST" 2>/dev/null || true)"
        if [[ -n "$id" && -n "$credit" ]]; then note_now "$id" "$credit"; set_meta "$credit"; fi
      else
        set_at="$(tracks_of)"; shuf_at="$(shuf_state)"
        touch "$WORK/reload"
        [[ -f "$WORK/reader" ]] && kill "$(cat "$WORK/reader")" 2>/dev/null || true
      fi
    fi
    if [[ "$(stamp "$INFO")" != "$info_at" ]]; then info_at="$(stamp "$INFO")"; [[ -s "$LIST" ]] || set_meta "$(legacy_text)"; fi
  done
}

# Two parts joined by a pipe, so the connection to Icecast never drops when the music changes: the reader (the only
# part that restarts) and the encoder, which stays connected the whole time.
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
