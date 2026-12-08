# Textures — initial project notes

Recorded 2026-12-01. Planning only; revisit after the collective/client provides more information.

## Purpose and scope
A website for a collective of DJs and artists who want to stream DJ sets every Tuesday.
The user clarified that the intended site is simple and **audio only**, rather than a video platform.

Requested content:
- Upcoming shows: date, time, lineup/details and poster.
- Featured/current show: poster plus custom audio streaming player.
- One or two recent mixes, available to play after the broadcast.
- CMS to manage the content without editing code.

Artist directories, chat, newsletters, ticketing and large archives are not currently in the requested scope.
Textures is the working project title; public branding and collective name are not confirmed.

## Relationship to existing projects
Use the familiar lightweight website + CMS approach from the Kimina and ZAHABU sites as a starting point.
The user is interested in a custom streaming setup rather than relying on an embedded third-party platform.
Keep the design and operating workflow simple, affordable and practical on phones and costly/patchy mobile data.
No existing project code, account or database has been selected for reuse.

## Research update on 1 December 2026

Read [STREAMING-COMPARISON.md](STREAMING-COMPARISON.md) for the detailed comparison and
[COST-SCENARIOS.json](COST-SCENARIOS.json) for the illustrative calculations.

Working recommendation: BUTT → Icecast on a small rented server for live MP3, Cloudflare R2 for
finished recordings, and Supabase for CMS/auth/data. Cloudflare Realtime SFU is a genuine audio-only
alternative using WebRTC/Opus, with more custom application work. No final stack selected.
Cloudflare Stream, Containers, Realtime SFU and R2 have different capabilities and prices; the comparison
supersedes the earlier generic suggestion that Cloudflare only helps with website/replay hosting.

## Local design studies

Five local mockups with matching dedicated live pages are now available in [mockups](mockups/README.md). Double-click
[Open Textures.command](Open%20Textures.command) to launch them on this Mac. Use the top selector
for Night radio, Poster club, Blue hour, Field notes and Sunroom, and Try the CMS for the shared sample editor.
Use Home / Live room to switch pages while keeping the chosen style.
The second design pass gives each a separate composition: radio console, coral poster wall and
lavender editorial listening room, respectively. Added styles are a monochrome Field notes journal
and a photographic saffron/terracotta Sunroom. Each has a dedicated audio listening room. CMS drafts
and shared content are retained.

The user asked to retain the streaming recommendation as research while exploring designs; no final
hosting choice has been made. The user also explicitly prohibited image generation. Existing imagery
is copied unchanged from Kimina's website and labelled as placeholder archive material. Dates and
programming are examples; the CMS and audio storage are browser-local prototypes.

## Proposed architecture
The website, CMS and audio infrastructure can appear as one system to staff, even though their jobs differ.

| Component | Proposed role |
|---|---|
| Static website | Posters, upcoming shows, live player, recent-mix players |
| Supabase Auth + database | Staff access, show details, schedules and publication state |
| Supabase Storage | Posters and processed recordings; delivery of published files |
| Icecast or equivalent | Receive encoded live audio and distribute it to listeners |
| DJ computer or audio worker | Encode live audio to MP3 and process recorded sets |

This is a working direction, not a final stack or a commitment to hosting costs.

### Live audio
Mixer/audio interface → encoder → streaming server → website audio player.

Encoding on the broadcasting computer compresses the audio before upload, reducing the broadcaster's
upload bandwidth. Icecast distributes the already encoded audio; it does not itself replace the encoder.
A separate server-side encoder is also possible, but sending uncompressed audio to it would use more upload data.
Choose the actual source/encoder and connection workflow after learning where and how the DJs broadcast.
The public player should require a deliberate Play action rather than autoplay.

### Recorded mixes
Recording → MP3 processing → upload finished file → review/publish through CMS.

Initial processing could run on Kimina's Mac. A processing worker on the audio server could later automate
conversion after an upload. A CMS-integrated upload/process/publish flow was discussed as possible, not built.
Only expose the published recording after processing succeeds. Keeping one or two mixes on the site does not
yet define whether older files are deleted, retained privately or archived elsewhere; ask before deletion.

### Compression
The user asked about custom MP3 compression before live distribution and before recordings are added.
This means configurable encoding settings (bitrate, stereo settings, optional loudness normalisation),
not creating a new audio codec. No settings have been chosen. Loudness processing is a separate choice from
MP3 file-size compression. Avoid unnecessary repeated lossy encoding of existing MP3 recordings.

## What Supabase can and cannot cover
Supabase can support staff login, CMS records, posters and storage/delivery of finished MP3 files.
Hosted Edge Functions are not a suitable place to run continuous live encoding or full-length mix conversion.
Documentation checked 2026-12-01 lists 2 seconds of CPU time per worker, 256 MB memory and wall-clock limits
of 150 seconds (Free) / 400 seconds (paid). Recheck these limits when implementing.
Use a separate audio process/server for sustained encoding and broadcast distribution. Static site hosting
alone does not provide an Icecast server. Supabase Realtime was not proposed as the audio transport.

## Bandwidth example — not a cost estimate
At 128 kbps, audio payload is approximately 57.6 MB per listener per hour (decimal units), excluding overhead.
50 listeners for a two-hour show would therefore use roughly 5.76 GB of outgoing stream data.
A two-hour recording at that bitrate is approximately 115 MB before metadata/overhead.
No listener count, duration, bitrate, hosting provider or budget has been confirmed. Free tiers must be checked
against both file upload limits and storage/egress allowances; compression does not make distribution free.

## Alternatives mentioned
Third-party stream platforms were initially suggested, then the user clarified the custom audio-only scope.
YouTube embedding was discussed in the earlier video assumption. Mixcloud does not currently permit embedding
its live broadcast player on external sites, though recorded uploads can be embedded. These are background
options, not the selected plan.

## Information to collect
- Collective/client name, contact, branding, references and supplied assets.
- Tuesday broadcast times, timezone, duration and frequency of guest artists.
- One shared venue/computer, or DJs connecting from separate locations? Who handles handovers?
- Available mixer/interface/computer and expected upload connection.
- Expected simultaneous audience and desired listening quality/data usage.
- Available monthly budget, domain, hosting and any existing streaming infrastructure/accounts.
- Who manages the CMS and starts/stops broadcasts? How many staff accounts?
- Live-only between shows, silence/offline message, or playback of a previous mix?
- How recordings are captured, approved, processed and selected as the one/two recent mixes.
- Retention of original and older recordings, and intended permissions/rights arrangements for broadcasts.
- Any requirements for listener statistics or support/donation links; these are not assumed scope.

## Resume checklist
1. Read this document and AGENTS.md.
2. Incorporate the client brief; separate confirmed requirements from suggestions.
3. Confirm broadcasting workflow, audience and budget before selecting infrastructure.
4. Agree the simple page layout and CMS fields.
5. Build locally first. Do not provision or deploy services without a request.

## Reference links
Checked during the discussion on 2026-12-01; verify again at implementation.
- Icecast basic setup: https://icecast.org/docs/icecast-latest/basic_setup/
- Supabase Edge Function limits: https://supabase.com/docs/guides/functions/limits
- Supabase Storage overview: https://supabase.com/docs/guides/storage
- Supabase file serving: https://supabase.com/docs/guides/storage/serving/downloads
- Mixcloud live embedding: https://help.mixcloud.com/hc/en-us/articles/31906787439132-Can-I-embed-my-live-stream-on-external-sites
- YouTube embeds: https://support.google.com/youtube/answer/171780?hl=en
