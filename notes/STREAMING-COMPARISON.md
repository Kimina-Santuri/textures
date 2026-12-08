# Textures streaming options and costs

Prepared for Kimina and the collective, 1 December 2026. Prices in USD unless stated otherwise, before tax. The working brief is an audio-only Tuesday broadcast site with upcoming shows, posters, a live player, one or two recent mixes and a CMS.

## Recommended first version

Use **BUTT → Icecast on a small rented server → the Textures audio player**, with **Cloudflare R2 for recorded mixes** and **Supabase for the CMS and staff accounts**. This best fits the current combination of MP3 broadcasting, familiar desktop tools and a small website. Budget roughly **$6 per month for the example live server**, before optional services and maintenance.

There is also a credible Cloudflare-only media alternative: **Cloudflare Realtime SFU**, using WebRTC/Opus instead of MP3 for the live broadcast. It offers attractive delivery pricing and removes the need to administer a radio server, but requires more custom broadcasting, connection and player code. Prototype it if eliminating a monthly server and server maintenance is a priority.

The earlier discussion was incomplete: Cloudflare can carry audio-only live broadcasts through Realtime SFU. Cloudflare Stream, Realtime SFU, Containers and R2 are different products with different capabilities and bills.

These recommendations are based on documented capabilities and calculated costs. Neither broadcast path has been tested for Textures, and no account, server or deployment was created.

## Comparison

| Option | DJ connection | Live format | Work needed | Fit for Textures |
|---|---|---|---|---|
| Icecast on a small VM | BUTT connects directly | MP3 is suitable | Install, secure, monitor and maintain one server; build normal website player | Best first version for the current brief |
| Cloudflare Realtime SFU | Custom browser broadcaster, or a custom WHIP adapter for BUTT | Opus over WebRTC | Build signaling, permissions, reconnects, player and recording workflow | Best alternative to prototype if avoiding a VM matters |
| Icecast on Cloudflare Containers | BUTT connection needs protocol/routing verification | MP3 remains possible inside Icecast | Container image, Worker routing, lifecycle management and possibly paid TCP ingress | More moving parts than a small VM; not first choice |
| Cloudflare Stream | RTMPS/SRT video encoder, or WHIP for its WebRTC path | Video-oriented; not an MP3 Icecast endpoint | Different ingest/player workflow; pure-audio support requires confirmation | Poor match for this audio-only brief |
| Cloudflare R2 alone | Upload completed files | Finished MP3s | Storage integration | Useful for replays; not a live broadcaster |

The fit assessments are implementation judgments. Source details follow below.

## Icecast with BUTT

Icecast receives a source feed and sends it to listeners. Separate mountpoints can carry different streams or quality versions. A second lower-bitrate stream needs another encoder/feed or a transcoding process; Icecast does not automatically generate it. [Icecast basic setup](https://icecast.org/docs/icecast-latest/basic_setup/).

BUTT supports Icecast, MP3 encoding, automatic reconnection, TLS and simultaneous local recording with separate recording settings. Its WebRTC mode uses Opus. Its author cautions that WebRTC's low-latency behaviour can cause audible interruptions on unstable connections and recommends the buffered radio approach for music. That is guidance about this tool's workflow, not proof that every WebRTC music application will fail. [BUTT manual, sections 9–15](https://www.danielnoethen.de/butt/release/1.47.0/butt-1.47.0_manual.html).

Proposed operation:

1. Staff enter the show and poster in the CMS.
2. The DJ opens an imported BUTT configuration, selects the mixer/interface and connects.
3. The website offers the live feed at a stable HTTPS address.
4. BUTT records locally throughout the set. Keep recording independent of temporary broadcast disconnects.
5. Staff upload a finished MP3, preview it and publish it as a recent mix.

A Linux VM can run Icecast under a service manager, with startup on reboot, a listener limit, logging and a valid TLS certificate. Schedule updates outside show hours. One named person needs to own maintenance and troubleshooting. A hosted VM avoids making every listener dependent on the venue's power and upload capacity, although the DJ still needs a dependable connection to send the source feed.

DigitalOcean's listed Basic plans provide a clear reference: **$4/month for 512 MiB RAM and 500 GiB transfer**, or **$6/month for 1 GiB RAM and 1,000 GiB transfer**. The latter is a reasonable starting budget for a relay-only trial; it is not a measured listener-capacity guarantee. CPU, connection counts and network throughput still need load testing. [VM pricing](https://www.digitalocean.com/pricing/droplets).

Included bandwidth accrues with the VM's lifetime. Deleting and recreating it only for Tuesday does not retain the full monthly transfer allowance. Extra outgoing data is **$0.01/GiB**; incoming transfer is free. [Bandwidth billing](https://docs.digitalocean.com/platform/billing/bandwidth/).

Hetzner is another candidate, but its cost-optimized product page currently marks the entry models unavailable. Treat it as a procurement alternative rather than the basis for a guaranteed launch budget. [Availability](https://www.hetzner.com/cloud/cost-optimized/).

## Cloudflare Realtime SFU

Realtime SFU is a managed service for forwarding live media, including audio, between a publisher and subscribers. It supports a one-publisher broadcast topology. Cloudflare runs the media infrastructure; our application supplies identity, permission checks, stream discovery and signaling. A small backend can coordinate this while Supabase continues to hold the CMS content. [SFU overview](https://developers.cloudflare.com/realtime/sfu/), [application architecture](https://developers.cloudflare.com/realtime/sfu/concepts/architecture/).

Its audio codecs include **Opus**, not MP3. Media tracks expire after 30 seconds without media packets, so reconnect logic must restore publications and listeners' subscriptions after longer interruptions. [Codecs and timeouts](https://developers.cloudflare.com/realtime/sfu/platform/limits/).

For Textures, the simplest custom broadcaster would be an authenticated browser page with an audio-device selector, level meter and Go Live button. Listeners would use a receive-only player and would not need microphone access. These are application features we would build around the documented publish/subscribe flow. [Connection patterns](https://developers.cloudflare.com/realtime/sfu/get-started/connection-patterns/).

BUTT's WHIP support does **not** establish direct compatibility with the SFU's Connection API. Keeping BUTT would require verifying or implementing a WHIP adapter. Do not treat its WHIP URL as interchangeable with an Icecast mountpoint or assume an SFU app automatically supplies such a URL.

The current media rate is **$0.05 per GB after the first 1,000 GB each month**. SFU and TURN share this allowance. Ingest is free; any Workers, Durable Objects or recording services are billed separately. The allowance is shared with other usage on the account. [Realtime SFU pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/).

This could make live delivery cost $0 for a modest weekly audience, without guaranteeing that the whole application costs $0. The engineering work is the larger difference: connection recovery, music-quality stereo configuration, device selection, browser permissions and recording all need deliberate implementation. A browser broadcaster should disable speech processing where supported and verify actual stereo capture rather than accepting microphone defaults.

Phone testing is decisive: background and locked-screen playback, switching Wi-Fi/mobile data, browser resource use, and reconnection must be compared on the intended Android devices and an iPhone. Neither service's network footprint guarantees good results on a particular Kenyan connection.

For replays, keep a local master and generate an MP3 for R2. The SFU by itself is not a finished archive-and-CMS product. Its WebSocket adapter can move received audio to a recorder, but that introduces another process. Avoid uploading raw PCM from the DJ merely to obtain a server encoder: the adapter's documented 48 kHz stereo PCM ingest would require about 1.536 Mbps at 16-bit depth, before overhead, rather than a 128 kbps encoded feed. [Audio adapter](https://developers.cloudflare.com/realtime/sfu/features/media-transport-adapters/websocket-adapter/).

## Icecast on Cloudflare Containers

This remains Icecast, with Cloudflare supplying its compute environment. It is technically plausible but not a confirmed ready-made deployment for Textures.

Containers are reached through a Durable Object and Worker. HTTP traffic uses that route; raw TCP can use Spectrum and a Worker connection handler. Inbound TCP is currently public beta. It must not be assumed to behave like exposing a VM's public port. [Container architecture](https://developers.cloudflare.com/containers/concepts/architecture/).

Two ingress routes need different checks:

- **HTTP forwarding:** establish whether the actual BUTT/Icecast source handshake and continuous upload work through the Worker. Worker request bodies on Free/Pro domains have a **100 MB cap**. At 128 kbps, 100 MB of audio is about **104 minutes**, so a multi-hour feed is a significant compatibility risk. That is a calculated risk, not a reproduced cutoff. Paying for Workers alone does not change the domain's upload cap.
- **Raw TCP:** Spectrum-to-Worker support could avoid depending on the HTTP upload path, but adds another product and paid-zone requirements. Its complete price and compatibility need a separate quote/test. Do not represent it as included in the $5 Workers plan.

[Worker limits](https://developers.cloudflare.com/workers/platform/limits/), [TCP ingress requirements](https://developers.cloudflare.com/changelog/post/2026-11-19-inbound-tcp/).

Workers can stream responses without a fixed wall-clock maximum while connected; CPU limits are not a several-minute stream-duration limit. Runtime updates can nevertheless close long-lived connections, so reconnects are mandatory. [Worker duration limits](https://developers.cloudflare.com/workers/platform/limits/).

Containers also have no fixed maximum runtime, but host events can stop them. Their disks are ephemeral by default. A long show therefore requires lifecycle management, consistent routing to the same live instance, and durable recording elsewhere. Spreading listeners across fresh independent containers would not automatically share Icecast's live feed. [Container FAQ](https://developers.cloudflare.com/containers/faq/).

The minimum Workers Paid charge is **$5/month**. For the smallest Container, 256 MiB RAM and 2 GB disk, twelve running hours consume 3 GiB-hours of memory and 24 GB-hours of disk, within its included allocations. Network egress has its own regional allowance and overage rates; Workers and Durable Objects have separate usage meters. Consequently $5 is an illustrative floor for a small, correctly sleeping HTTP-compatible deployment, not an all-inclusive Icecast hosting quote. A continuously running container or recording worker changes the bill. [Container pricing](https://developers.cloudflare.com/containers/platform/pricing/), [Durable Object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

There is little initial benefit in accepting this integration work to save about $1 compared with the example VM. Reconsider if the collective already operates Cloudflare Containers or has another reason to consolidate compute there.

## Cloudflare Stream and RealtimeKit

Stream's RTMPS/SRT path documents video and AAC input with a combined bitrate requirement of 2–14 Mbps. It is not a direct receiver for BUTT's MP3/Icecast output. A poster-video broadcast would be a different workflow and would need validation. This does not prove every Cloudflare product requires video. [Stream input requirements](https://developers.cloudflare.com/stream/stream-live/start-stream-live/).

Stream also has WHIP/WHEP WebRTC delivery. Its documentation does not give a confirmed BUTT audio-only recipe, and that path currently lacks recording and HLS playback. It is distinct from Realtime SFU. [Stream WebRTC](https://developers.cloudflare.com/stream/webrtc/).

Stream delivery costs **$1 per 1,000 audience minutes**; recorded video storage is sold in **$5/month blocks of 1,000 minutes**. Lowering audio bitrate would not lower the audience-minute price. [Stream pricing](https://developers.cloudflare.com/stream/pricing/).

RealtimeKit is another separate product, oriented toward meeting applications. Its audio-only participant rate is **$0.0005/minute after 10,000 included monthly minutes**; recording/export has separate charges. It could support an audio event, but would add meeting/session machinery that the current radio brief does not request. [RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/platform/pricing/).

## Monthly cost examples

Assume **four Tuesday shows, three hours each, 128 kbps audio**, with the stated average simultaneous audience maintained throughout all twelve hours. Months with five Tuesdays or longer shows cost more. Fifteen percent traffic headroom is an illustrative planning margin, not a measured WebRTC overhead or a quality guarantee.

| Average listeners | Audio payload per month | Traffic with 15% headroom | Icecast VM example | Realtime SFU media | Stream delivery only |
|---:|---:|---:|---:|---:|---:|
| 50 | 34.56 GB | 39.74 GB | $6.00 | $0.00 | $36.00 |
| 100 | 69.12 GB | 79.49 GB | $6.00 | $0.00 | $72.00 |
| 500 | 345.60 GB | 397.44 GB | $6.00 | $0.00 | $360.00 |
| 1,000 | 691.20 GB | 794.88 GB | $6.00 | $0.00 | $720.00 |
| 2,000 | 1,382.40 GB | 1,589.76 GB | $10.81 | $29.49 | $1,440.00 |

The VM column is bandwidth arithmetic using the $6/1,000 GiB plan, kept for a full billing month; it is **not** a claim that this VM supports 2,000 live connections. SFU assumes its shared allowance is unused. Stream is a billing comparison, not confirmation of a suitable audio-only ingest path. Storage, domain, taxes, CMS, recording infrastructure and labour are excluded. Stream recording storage would add at least the published $5 block if used.

Calculations: `GB = listeners × hours × kbps × 0.00045`. For VM overages convert GB to GiB first; 1 GiB is 1,073,741,824 bytes. The companion COST-SCENARIOS.json stores the inputs and results.

At 128 kbps one listener consumes about **57.6 MB/hour** of audio payload. At 192 kbps it is 86.4 MB/hour; at 96 kbps it is 43.2 MB/hour. Free server delivery does not eliminate listeners' mobile-data costs. Select bitrate by listening tests with actual DJ material, not price alone.

## Cloudflare for the website and recorded mixes

R2 is useful with either live architecture. Its Standard tier includes **10 GB-month storage, one million Class A and ten million Class B operations per month**, with no egress charges. Usage beyond storage/request allowances is billed. Two three-hour MP3s at 192 kbps total about **518 MB**, before posters and overhead. [R2 pricing](https://developers.cloudflare.com/r2/pricing/).

Use a custom media domain for production rather than the rate-limited development r2.dev endpoint. Staff uploads can remain within the same CMS even if the database is Supabase and audio storage is R2. [R2 public access](https://developers.cloudflare.com/r2/buckets/public-buckets/).

For a VM setup, use Cloudflare DNS if desired, but keep the live hostname DNS-only and terminate TLS at the radio server unless a specific paid delivery route is selected. Cloudflare's ordinary CDN terms restrict using it as a general large-file/audio delivery service without the appropriate products. Do not budget an unlimited free proxy for Icecast based on R2's separate free-egress policy. [Application-service terms, CDN section](https://www.cloudflare.com/service-specific-terms-application-services/).

Supabase remains appropriate for staff identities, show records and publishing controls. Hosted Edge Functions are constrained to two seconds of CPU per worker and finite lifetimes, so live encoding and full-set conversion belong in another process. [Supabase limits](https://supabase.com/docs/guides/functions/limits).

## Decision and next checks

Choose **Icecast on a small VM** if the collective wants BUTT, a plain MP3 stream and a straightforward first release. Choose a **Realtime SFU prototype** if it prioritizes avoiding a VM and accepts an Opus live feed plus additional application development. MP3 replays are possible with either path. Containers and Stream do not currently offer a clearer first-version benefit for this brief.

Before deciding, confirm show duration, average/peak listeners, one-venue versus remote DJs, the budget and who owns broadcast operations. Then run a bounded trial:

1. Broadcast for longer than the longest planned show, using the actual mixer/interface and network. For a Cloudflare HTTP ingress trial, include the 100 MB boundary.
2. Verify stereo, bitrate and music quality. Check browser speech-processing controls if using browser capture.
3. Test Android and iPhone playback with screen lock, backgrounding, poor connectivity and Wi-Fi/mobile transitions.
4. Interrupt the source connection and restart the service; verify clear listener status and recovery. For SFU, include an interruption beyond its 30-second track timeout.
5. Test DJ handover and confirm there is only one permitted live publisher at a time.
6. Keep an independent local recording, then verify the CMS upload, preview and publish flow.
7. Load-test the expected audience and inspect actual usage and billing before making a capacity commitment.

No infrastructure should be provisioned until the client brief and the operating budget are agreed.
