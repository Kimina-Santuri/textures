# Textures platform (skeleton)

The working parts behind whichever design the client chooses: content, staff sign-in, the live stream,
Go live from the editor, recordings and on-air status. Built 2026-12-03 while waiting for the client's
feedback, the domain and the accounts. **Nothing is deployed and no accounts exist yet**; every address
and key is a placeholder in a config file.

```
Admin's laptop (editor, signed in)            Radio server (2 GB VM, ~$12)                       Listeners
 sound card → Go live page ──WebSocket──►  relay (checks sign-in, one at a time) ──► Icecast ──► MP3 on any phone
 DJ at a venue with BUTT (backup) ─────────────────────────────────────────────────►    ▲
                                            relay records the show → R2 → draft mix   │ website player
Website (any design) ◄── TexturesAPI ──► Supabase (content, staff roles, images)       │ + "On air" from /status
```

## What's here

| Part | File | Works today | Needs later |
|---|---|---|---|
| Content interface every design uses | `web/textures-api.js` | Local mode: browser storage (same data as the mockups) | `web/config.js` with the Supabase URL + anon key |
| Database: tables, staff roles, access rules, image bucket | `supabase/migrations/001_textures_init.sql` | Tested in PGlite (real Postgres) | Run once in Textures' own Supabase project |
| Go live page (sound card, L/R meters, stereo and processing checks) | `web/go-live.html`, `web/go-live.js` | Sound-check mode: records a test clip to listen back to | Relay address in config, a broadcaster account |
| Relay: browser audio → Icecast, recording, status, admin stop | `server/relay/` | Tested end to end (output to a file) | The server, Icecast, Supabase service key, R2 keys |
| Recording upload to R2 + draft mix | `server/relay/r2.mjs` | Request signing tested | An R2 bucket and API token |
| Server setup (Icecast, Caddy HTTPS, service, firewall; `TRIAL=1` without a domain) | `server/setup/` | Icecast config tested on a real local Icecast 2.4.4 | An Ubuntu VM (and later the domain) |
| Standby loop: listeners stay connected when nobody is live (Icecast fallback) | `server/setup/standby.sh`, `textures-standby.service` | Tested: standby → live → standby on one connection | Audio for the loop (silence until then) |
| Safety limiter (-1 dBFS) and "show · DJ" now-playing text for Go live | `server/relay/relay.mjs` (`LIMIT_DB`) | Tested with real Icecast | — |

## How a design plugs in

A design loads three scripts and reads the same shape the mockups already use:

```html
<script src="config.js"></script>          <!-- optional; without it: local mode -->
<script src="textures-api.js"></script>
<script>
  const data = await TexturesAPI.load();   // {station, shows, mixes, artists, gallery}, published only
  render(data);                            // the design's own templates
  TexturesAPI.onChange(async () => render(await TexturesAPI.load()));
  const live = await TexturesAPI.live();   // {live, since, title, listeners, streamUrl}: show "On air", play streamUrl
</script>
```

The editor uses `TexturesAPI.signIn()`, `load({drafts: true})`, `save(kind, record)`, `remove(kind, id)` and
`saveStation()`. The Go live panel mounts anywhere with `TexturesGoLive.mount(element)` and takes the design's
colours through its class names.

## Setup checklist (when the client is ready)

1. **Domain**: buy it; add it to Cloudflare (free plan) for DNS.
2. **Supabase**: create a project just for Textures (free tier to start). SQL editor → run
   `supabase/migrations/001_textures_init.sql`. Copy the URL and anon key into `web/config.js`.
3. **Admin accounts**: each person signs up on the site. Make the first admin with the SQL at the end of the
   migration; admins then grant `editor` / `broadcaster` / `admin` to others. No role = no access.
4. **R2**: create a bucket (e.g. `textures-recordings`), connect `media.DOMAIN` as its public address, and make an
   API token limited to that bucket (Object Read & Write).
5. **Server**: create an Ubuntu 24.04 VM (DigitalOcean Basic 2 GB, ~$12, decided 2026-12-08; London/Frankfurt).
   No domain yet? `TRIAL=1` (see TEST-DAY.md) runs BUTT → Icecast on the IP first.
   In Cloudflare DNS point `stream.DOMAIN` and `relay.DOMAIN` at it, **DNS only** (grey cloud).
6. Copy `server/` to the VM and run `server/setup/setup-ubuntu.sh` (see its header). Save the printed passwords.
7. Fill `/etc/textures/relay.env` (Supabase service key, R2 keys) and restart the relay.
8. Put `streamUrl`, `relayUrl` and `mediaUrl` in `web/config.js`.
9. **Trial show**: Go live from the browser and from BUTT; check phone playback, pull the network cable for a moment,
   check the recording lands in Recent mixes as a draft. Then load-test a little before announcing.

## Run the tests

```sh
cd ~/Documents/Textures/platform
./tests/run-all.sh
```

Needs Node 20+ and ffmpeg. The Icecast test needs `brew install icecast` (skips without it). The database test also needs PGlite in a scratch folder:
`npm install --prefix /private/tmp/textures-qa @electric-sql/pglite` (test-only; not part of the site). The relay
test sends a synthetic tone and writes the stream to a file: no Icecast, no accounts, nothing is played.

## Try the Go live page locally

```sh
cd ~/Documents/Textures/platform/web && python3 -m http.server 8300 --bind 127.0.0.1
# then open http://127.0.0.1:8300/go-live.html (sound inputs need localhost or https)
```

Pick your interface or DJM, watch the L/R meters and the checks (stereo, processing off), record a test clip and
listen back. To test the full chain locally, start the relay with
`DEV_TOKEN=local-dev OUTPUT_FILE=/tmp/live.mp3 node server/relay/relay.mjs` and set `relayUrl` in config.js to
`http://127.0.0.1:8787` (local mode sign-in sends `local-dev`).

## Decisions and limits

- **Why Icecast + relay**: listeners get a buffered MP3 stream any phone plays; a weak upload makes the broadcaster
  fall behind (the page warns after ~3 s) instead of lowering quality. BUTT still works as a backup.
- **Security**: the service key, Icecast passwords and R2 secrets live only in `/etc/textures/relay.env` on the
  server. The website only ever has the public anon key; row-level security decides what each person can do.
  The Go live token travels in the WebSocket protocol header, not the address, so it stays out of logs.
- **Formats**: Chrome/Edge/Firefox send WebM/Opus, Safari MP4/AAC; the relay accepts both (tested).
- **Not yet verified**: anything against real Supabase, R2, Icecast or a VM; the Caddy template; browser capture on
  real hardware (needs a person at the laptop); BUTT over TLS through Caddy (fallback: open Icecast's port 8000 for
  sources only).
