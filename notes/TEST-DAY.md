# Textures: livestream test day

Two stages. **The stream test doesn't need the domain**: as soon as the server is paid for, BUTT → Icecast
runs on the server's IP address (plain http, port 8000). The domain adds HTTPS, the website player and Go live.

## 1. What the client pays for

| What | Choice | Cost |
|---|---|---|
| Radio server | DigitalOcean Droplet, **Basic, Regular, 2 GB RAM / 1 CPU / 50 GB disk / 2 TB transfer, ~$12/month** (check the price at checkout), **Ubuntu 24.04 LTS**, region **London** or **Frankfurt** (no Africa region; both reach Nairobi well). The 2 GB / 2 CPU size (~$18) if they want more headroom | ~$12/month |
| Domain | Any registrar; then add it to **Cloudflare (free)** for DNS | ~$10–15/year for .com |

Decided 2026-12-08: our own stack (Icecast + relay + custom editor with Go live), not AzuraCast; the money goes on
a bigger server. 2 TB transfer ≈ 36,000 listener-hours at 128 kbps; 2 GB leaves room for ffmpeg (stream + recording)
and recordings waiting to upload.

**Account:** best if the client owns the DigitalOcean account (their card) and invites Kimina as a team member.
When creating the Droplet, choose **SSH key** (not password) and paste this key (Kimina's Mac, made for Textures):

```
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIEHR/T2EN8Uep8t7PYKqX7ROLYCpMgQOyv4fin3k4m2G textures-radio-server
```

Then send Kimina the Droplet's **IPv4 address**. Nothing else is needed for the trial.

## 2. Trial (today, no domain)

On Kimina's Mac (about 5 minutes):

```sh
cd ~/Documents/Textures/platform/server/setup
./send-to-server.sh SERVER_IP
```

It copies the server folder, installs Icecast, ffmpeg, Node and Caddy, opens the firewall for SSH, web and port
8000, and prints the **BUTT source password** (also kept on the server in `/etc/textures/passwords`).

### The DJ's laptop: BUTT (free, Mac/Windows/Linux)

Download from danielnoethen.de/butt. Settings → Main → Server → Add:

| Field | Value |
|---|---|
| Type | Icecast |
| Address | SERVER_IP |
| Port | 8000 |
| Password | the source password |
| Icecast mountpoint | live |
| Icecast user | source |
| TLS | off (trial only) |

Settings → Audio: MP3, 128 kbps, stereo, 44100 Hz; pick the mixer or sound card as the input. Press ▶.
Keep exactly that format: it matches the standby loop, so listeners switch between them without stalling.
BUTT goes straight to Icecast, so the relay's safety limiter and "show · DJ" text don't apply to it: watch the
level, and type the show name in BUTT's Settings → Stream → song name (or "Update song name").

### Listen

- Phone (browser or VLC): `http://SERVER_IP:8000/live`; data saver (64 kbps, half the data): `http://SERVER_IP:8000/lite`
- Who's listening: `http://SERVER_IP:8000/` (admin pages: user `admin`, admin password from the setup)
- The website preview (GitHub Pages) **can't** play the trial stream: it's HTTPS and browsers block plain-http
  audio inside HTTPS pages. The site player waits for the domain.

### Standby (listeners stay connected)

When nobody is live, the stream plays a standby loop instead of ending: a listener who tunes in early, or whose DJ
drops out, stays connected and moves to the show automatically when the DJ connects. Players show
"Textures · back soon". The loop is **silence** until the collective gives us audio for it (a station ID, a
jingle, an old mix). Copy that file to the server as `/var/lib/textures/standby.mp3`, then
`systemctl restart textures-standby`.

### Known quirk to check on the server

On this Mac's Icecast, when a show ends, `/live` is sometimes held for up to ~10 s (a timing race while the
data-saver encoder listens). Listeners are kept on standby, the data-saver encoder restarts by itself, and a BUTT
DJ starting in that window is refused until it frees (BUTT retries on its own). See whether the Ubuntu server does
the same: end a show, start BUTT straight away, and note how long it takes to connect.

### Checks during the trial

- [ ] Plays on an Android phone **on mobile data** (Safaricom/Airtel), not just Wi-Fi
- [ ] Plays on an iPhone; keeps playing with the screen locked
- [ ] Left/right are the right way round (pan a track hard left)
- [ ] Levels: no clipping on the mixer's master; BUTT's meter stays out of the red
- [ ] Delay between mixer and phone (expect ~5–15 s, normal for radio streams)
- [ ] DJ's Wi-Fi off for ~10 s, then on: BUTT reconnects by itself; listeners hear standby, then the show again
      without pressing anything
- [ ] Tune in on a phone **before** the DJ starts: standby plays, then the show starts on its own
- [ ] Two or three phones at once; listener count on the status page
- [ ] DJ's upload speed: test at fast.com before the show; 128 kbps needs ~0.3 Mbps steady upload
- [ ] Leave it running 30+ minutes for drop-outs

## 3. When the domain is ready

1. Add the domain to Cloudflare. DNS → add `A stream SERVER_IP` and `A relay SERVER_IP`, both **DNS only**
   (grey cloud).
2. On Kimina's Mac: `DOMAIN=thedomain.com ./send-to-server.sh SERVER_IP`
   Same passwords; port 8000 closes; HTTPS certificates are fetched automatically.
3. BUTT: address `stream.thedomain.com`, port **443**, TLS **on**; listeners use `https://stream.thedomain.com/live`.
4. Then the rest of `platform/README.md` → Setup checklist: Supabase (editor, staff sign-in), R2 (recordings),
   the website player and **Go live from the editor** (the main way to broadcast; BUTT stays as the backup).

**Can start today, no domain needed:** a free Supabase project for Textures (supabase.com, the client's or
Kimina's account) and an R2 bucket in the Cloudflare account. With those ready, the editor's Go live works the
moment the domain's DNS is in.

## Verified before test day (2026-12-08)

- The trial Icecast config was run on Kimina's Mac with Icecast 2.4.4 (the same version Ubuntu 24.04 installs):
  a test tone sent the way BUTT sends it came back as a 128 kbps stereo MP3 stream; the status page counted the
  listener; a wrong source password was refused (401). Platform tests: 16 API + 17 relay checks pass.
- **Not verified:** the setup script on a real Ubuntu server (first real run is on test day), BUTT itself,
  phones on mobile data, the HTTPS stage.
