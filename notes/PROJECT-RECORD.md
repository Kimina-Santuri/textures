# Textures

## Project
Website for a collective of DJs and artists planning audio-only DJ broadcasts every Tuesday.
Working project name: **Textures**. Collective/client details and final brief pending.

## State
Five local mockup directions + streaming research. **Client preview published 2026-12-02:**
https://kimina-santuri.github.io/textures/ (public repo Kimina-Santuri/textures, Pages from main:/docs,
noindex). Update it by editing mockups/ and running Publish Textures.command (or prepare_github.py, commit
in github-preview/, push). No production/shared CMS or streaming server created.
Read [PROJECT-NOTES.md](PROJECT-NOTES.md) for the discussion and open questions, then
[STREAMING-COMPARISON.md](STREAMING-COMPARISON.md) for the researched options and costs.

## Agreed scope so far
- Upcoming shows with dates/times and posters.
- Featured show poster and audio-only live player.
- One or two recent mixes with playback.
- CMS for shows, posters and mixes.

## Working technical direction — not yet approved
Lightweight static website + Supabase for CMS/auth/data/storage; separate audio streaming server
(e.g. Icecast). MP3 encoding before live distribution; recorded sets compressed before publication.
No providers, budgets, bitrates or broadcast workflow selected.

## Working rules
- Follow /Users/mac/AGENTS.md: low-cost, phone-first, light on mobile data, easy for non-technical staff.
- Make locally; no hosting, deployment or paid services until requested.
- Do not use another project's Supabase tables or credentials.
- Add a dated handover here after future work, including verification and remaining gaps.

## Local mockups
- Double-click `Open Textures.command` to open a localhost-only preview at http://127.0.0.1:8197/.
- `mockups/index.html`: five active designs (Night radio, Poster club, Field notes, Local signal, Red earth); four archived routes retained.
- `mockups/live.html?look=night` (also print/field/signal/ground and archived blue/sun/commons/after): nine live-room styles; Home / Live room / Artists preserves the style.
- `mockups/admin.html`: sample CMS; content in localStorage, optional audio in IndexedDB.
- `mockups/README.md`: operating instructions and prototype limits.
- User expressly said **do not generate images**. Use existing local/site assets only. Seven images
  copied unchanged from kimina-website-main plus one supplied founder album cover; provenance in mockups/assets/SOURCES.md. Real event names
  and dates visible in archive artwork are placeholders, not confirmed Textures programming.
- No live connection or online authentication; on-air is a preview label. No automatic audio playback.

## Next step
**Paused 2026-12-02: waiting for the client's feedback on the published preview.** When it arrives: apply the
design feedback, pick the final direction, then set up the backend (user's plan): Supabase for the editor/data
(own project; never another project's tables), the stream (research recommends BUTT → Icecast on a small VM;
Cloudflare Realtime SFU as the alternative), R2 for recordings, real sign-in for staff. Collect the client brief
first (budget, who broadcasts, stream bitrate, hosting). See STREAMING-COMPARISON.md and COST-SCENARIOS.json.

## History
### 2026-12-01: planning folder created
Saved discussion and initial scope; implementation deferred pending more information from the collective/client.
Verified both planning files exist and project added to the home project index. No implementation or services created.

### 2026-12-01: Icecast and Cloudflare compared
User requested a thorough comparison. Saved STREAMING-COMPARISON.md and COST-SCENARIOS.json.
Primary-source research distinguishes VM-hosted Icecast, Cloudflare Realtime SFU, Containers hosting
Icecast, Stream, RealtimeKit and R2. Corrected earlier incomplete chat guidance: Realtime SFU explicitly
supports audio-only delivery; its shared SFU/TURN allowance is 1,000 GB/month, then $0.05/GB.
Recommended first version: BUTT → Icecast on a small VM (example $6/month) plus R2 recordings and
Supabase CMS. SFU is the main alternative to prototype; compatibility with BUTT WHIP is not established
by generic WHIP support and must not be claimed as plug-and-play. Cloudflare HTTP ingress body caps,
Container lifetime/ephemeral disk and separate pricing are recorded. Full cited report explains limits.
Verified report/JSON readback, source links in report, cost arithmetic and project-index update.
Pricing checked 2026-12-01; costs assume four three-hour shows at 128 kbps and are not capacity tests.
No paid accounts, deployment, actual audio playback, stream trial or implementation. Real network,
phone/background playback, stereo, reconnection, recording, handover and load/billing tests pending.

### 2026-12-01: three local website mockups and shared CMS
User asked to retain the research and build local mockups, then explicitly prohibited image generation.
Created buildless mockups/ with three distinct public directions: Night radio (charcoal/acid green,
photo-led), Poster club (white/red, serif programme), Blue hour (cobalt/peach, editorial blocks).
Each has featured show/player, upcoming shows and full artwork dialogs, two recent mixes and a small
collective introduction. All names/dates/programming are clearly marked illustrative. Existing local
photos, posters and release artwork copied unchanged with source paths. No generated images.

CMS: create/edit/remove shows and mixes, draft/publish, featured show, station copy, existing/custom
poster selection, optional local audio attachments. Browser-local only: localStorage for records and
IndexedDB for audio. Cross-tab storage events update public pages. Calendar files correctly convert
19:00–22:00 EAT to 16:00–19:00 UTC. Live stream unconnected, player can use user-selected local audio;
never autoplay. Added Open Textures.command and standard-library preview.py (127.0.0.1 only).

Verified: all JS syntax, Python compile, launcher shell syntax, HTML local references, CSS block balance
and SHA-256 of all seven copied image assets. 28 DOM/content-flow checks pass via scripts/check.mjs
using linkedom installed only under /private/tmp/textures-qa (not a site runtime dependency). Checks
cover all designs, required sections, dialogs, calendar output, publishing/drafts, new show, invalid time
rejection, station persistence, mix editor, escaping, unsafe image URL rejection and fixture reset.
Tests exposed and fixed station editor treating its settings object as a record array.

Not verified: actual rendered layouts/screenshots, real browsers/phones, native media/IndexedDB playback
or uploads. Session denied localhost socket binding and Brave headless startup; no alternate route used.
No audio played or defaults changed; no hosting, services, paid resources, commits or pushes.
Streaming comparison retained; mockups do not finalize a backend. Client brief and real content pending.

### 2026-12-01: substantially different design compositions
User liked the mockups but found too little variation and asked for much bolder layout/colour changes.
Replaced the shared public section layout with three independent template functions in mockups/designs.js,
keeping shared CMS data and working calendar/player/detail interactions in site.js.
- Night radio: near-black/acid green station console; vertical navigation spine, oversized sans headline,
  compact thumbnail/date schedule and separate listening/replay rail. Phone layout brings player forward.
- Poster club: coral/pink/pale-yellow street-poster direction; huge uppercase masthead, uneven rotated
  posters, tape details, hard black rules, horizontal listening strip and offset record sleeves.
- Blue hour: lavender/forest-green editorial listening room; centred serif opening, circular listening
  link, arched feature imagery, rounded player, staggered replay cards, expandable programme and soft
  collective panel. Archive precedes programme; hierarchy differs from both other compositions.

Rebuilt styles.css with separate layout rules and mobile treatments. Shared CMS unaffected, existing
local drafts retained. No imagery generated or modified; seven copied assets still match source SHA-256.
Verified JS syntax and 31 DOM/content-flow checks, including all three empty-programme/archive states;
CSS blocks balanced and secondary labels use at least 12px. Updated mockup README. Visual/browser/phone
QA remains unverified under the previously recorded environment restrictions. No playback, deployment,
services, commits or pushes. Refresh the same local preview and use the top design selector.

### 2026-12-01: two more styles and dedicated live pages
User approved the stronger variation and requested two additional styles plus dedicated livestream pages.
Added Field notes (white/black editorial journal, documentary lead, tabular programme) and Sunroom
(saffron/terracotta, full-bleed existing community photo, horizontal poster reel, fixed bottom player).
All five styles have their own live.html?look=... composition via live.js: transmission rack, poster
stage, quiet rounded listening room, broadcast desk and photographic Sunroom stage. Top navigation
preserves page + design; homepage tune-in links/player buttons navigate to the matching live page.

Live rooms share CMS show state and have inline native audio controls, local-file preview, honest
off-air/no-connection notice, upcoming schedule, recent mixes, details and calendar actions. Choosing
a file never autoplays; storage refresh keeps the loaded audio element and filename. Existing CMS
drafts retained; no storage schema change. No image generation or new imagery: the same seven source
assets remain byte-identical. Added extra.css for the new homes/listening pages.

Verified: all JS syntax; 80 DOM/content-flow checks cover all ten routes, draft/publication flow, route
preservation, off-air/no-source state, local selection without play, retained audio element during
CMS refresh, empty programmes/archives and image references. HTML local references, CSS block balance
and seven image SHA-256 comparisons pass. Updated README/project notes/home index.
Not verified: rendered screenshots, real browser/phone layout, actual audio/IndexedDB playback (same
previously recorded environment restrictions). No actual streaming, deployment, paid resources,
commits, pushes, audio playback or changes to other sites. User browser review pending.

### 2026-12-02: polish, artists and two further directions
User requested polish across all five designs, an artist section and further exploration, sharing
https://calotropis.xyz/. Reference access failed (DNS/web); do not claim its visual design was inspected.
Added original Commons (pale green, quiet community radio) and Afterimage (plum/pink, art-led serif)
home/live compositions. Seven styles now support Home / Live room / Artists navigation.
Added themed searchable artist directories, type filters, individual profiles, biographies, website
links and matching published sessions/replays. CMS manages artists, images and draft/publication.
Sample roster/membership is explicitly unconfirmed. Older browser drafts retain shows/mixes while
gaining example artist records. No production backend or membership assumptions.
Polished touch targets, responsive navigation and Sunroom safe-area spacing. Live audio retains its
element across CMS updates; active playback defers DOM refresh until pause/end. Replay and live
players pause one another; media errors have actionable feedback. No automatic playback.
Verified 162 DOM/content checks (seven home/live/artist routes, search/filter, profile route retention,
CMS publication/drafts, legacy migration, unsafe URL rejection, related sessions and audio event flow).
JS syntax, local references, CSS block balance and unchanged source-image hashes checked.
Actual browser rendering/phone layout/native audio and IndexedDB remain unverified under recorded
environment limits. No generated imagery, audio playback, hosting, paid services, commit or push.

### 2026-12-02: narrowed to three artist-led directions
User selected Night radio, Poster club and Field notes; rejected the other four as a fit. Clarified
identity: electronic music, experimental music, live performances and beats. Main selector now shows
only the selected three; old routes remain available without active selector entries.
Night radio now uses transmission-console language and a practice index; Poster club has a harder
DIY live-electronics/beat-session manifesto and black practice strip; Field notes opens with a large
editorial statement about the club, studio and experimental work. Artist directory language and type
follow that identity. Updated sample genres/descriptions/station copy. Exact old fixture strings are
upgraded on read while custom edits remain intact; no browser storage reset.
Verified 162 existing DOM/content checks and JS syntax/CSS block balance. Browser visual review remains
pending. Existing imagery only; no playback, hosting, backend change, commit or push.

### 2026-12-02: two minimal directions and a persistent public player
User requested two further directions: minimal, creative, African, retaining the electronic /
experimental / live-performance / beats focus; also a floating or bottom player on every design.
Added Local signal (off-white/black/electric blue, typographic opening and abstract CSS signal bars)
and Red earth (rust/cream, bold type, existing live-performance photo, asymmetric programme).
Both are Nairobi-rooted, artist-led directions; no invented cultural symbols or generated images.
Five designs in main selector; nine total routes retained including archived styles. New home/live
layouts and existing themed artist directories/profiles work with the same browser-local CMS.
Added fixed responsive bottom player to all public designs/pages. Public navigation uses history
and rerenders only page content, preserving audio DOM nodes/source/time across home, live, artist,
profile and design changes. Popstate supported; ordinary links remain usable for new tabs/reload.
Replay playback is now in the bottom player, not a modal. Live controls select local files and expose
native controls in that same dock. No autoplay, remote stream or file upload. CMS is a separate staff
page; entering it, reloading or opening a new tab creates a separate document/player session.
Verified 222 DOM/content checks including nine-design navigation continuity, artist filtering, draft
visibility, media error events and legacy draft migration. JS syntax, HTML refs, CSS block balance
and seven source-image SHA-256 comparisons pass. These simulate DOM/media events, not real playback.
Actual Brave/phone rendering, native media/IndexedDB playback and real streaming remain unverified.
No hosting, paid resources, audio playback, generated images, commits or pushes.

### 2026-12-02: founder album cover as visual reference
User supplied /Users/mac/Downloads/a1133130483_10.jpg after remote image retrieval failed. Visually
reviewed supplied artwork: layered water blues, wood/black central form, angular lettering/shapes,
coral/violet/white birds. Borrowed palette and compositional cues without copying its lettering.
Added album-direction.css across all public routes: Night radio deep-water blue/coral; Poster club
coral/blue overprint and wood-paper/violet accents; Field notes restrained blue/wood/violet axis;
Local signal blue geometric silhouette with coral interruption; Red earth wood-brown/coral plus
unchanged supplied cover as its home opening image. No title/artist credits inferred.
Persistent player and CMS drafts preserved; archived directions retained. No image generation or
image transformation. Added exact local/remote provenance in assets/SOURCES.md.
Verified existing 222 DOM/content checks; JS syntax, HTML refs, CSS block balance and all eight
asset/source SHA-256 comparisons. Real browser visual/phone/native-audio checks remain pending.
Local files only; no playback, hosting, paid resources, commit or push.

### 2026-12-02: palette corrections from user review
User requested: Night radio no green; Poster club black text except highlights; Field notes
monochrome; Red earth browns/greens/reds with no blues. Updated final palette layer accordingly,
including hard-coded legacy console surfaces, live controls, artist pages and persistent dock.
Poster club keeps coloured backgrounds with black body/metadata/button text; selected headline
phrases retain colour. Field notes uses neutral greys and CSS grayscale display of images. Red earth
uses wood/clay/olive, olive player and CSS sepia display of existing images to suppress blue tones.
Original image files remain unchanged; Local signal retained. Preview toolbar neutralised.
Verified 222 existing DOM/content checks; CSS blocks balanced. Real browser visual/native media
verification remains pending. No generated images, deployment, audio playback, commit or push.

### 2026-12-02: original image colours and Ngome Notes typography
User explicitly superseded all image styling: no filters, leave images as-is. Removed CSS image
filters (grayscale/sepia) and blend modes from all styles, including archived routes. Image files
remain byte-identical. Field notes UI stays monochrome and Red earth UI earthy; images retain
original colours even where artwork includes blue.
Inspected Ngome read-only: NotesView.swift:495 uses prose editor; MarkdownEditor.swift:90 selects
New York with Georgia fallback. Added typography.css on public pages and CMS using that serif
stack for site text; Night radio instead uses locally bundled JetBrains Mono Regular (OFL included)
for robotic console typography. No Apple font redistribution, CDN or Ngome changes. Adjusted
Night headline size/tracking for monospace. Typography follows design switches and bottom player.
Verified 222 existing DOM/content checks; JS syntax, CSS balance, no filter/blend declarations,
all eight unchanged source image hashes and all four page font stylesheet links. Actual browser
font rendering, visual layouts, phone and native audio remain unverified. No generated images,
playback, deployment, paid resources, commit or push.

### 2026-12-02: distinct typography and floating-player placements
User refined the font request: different typefaces to match each direction, replacement robotic
font on Night, and experiment with floating-player placements. Checked original Field masthead:
it inherited Arial/Helvetica from body (bold, tight tracking), now restored on Field notes.
Typography: Night Kubeon Mono Bold headings/logo + readable sans body; Poster Futura Book body /
Bold Condensed headings; Local signal Space Grotesk Bold headings + sans body; Red earth Georgia.
Reused local downloaded/project font files with provenance in assets/SOURCES.md. Local prototype
only; Kubeon/Futura web redistribution rights have not been established. No font CDN/network.
Player-layouts.css preserves the same persistent audio nodes: Night lower-right console; Poster
lower-left paper slip; Field full-width ruled footer; Signal centred floating capsule; Red earth
right-side olive panel with reserved desktop space (bottom bar on smaller screens). Phone variants
remain bottom-accessible with safe-area spacing. Image filters remain absent; colours preserved.
Verified 222 existing DOM checks, including audio-node continuity across navigation and designs;
JS syntax, CSS block balance, local font/HTML refs and original image SHA-256 comparisons pass.
Real browser layout/font appearance and native audio remain pending user review. No playback,
image generation, deployment, paid resources, commit or push.

### 2026-12-02: cleaner Night type and Red earth listening column
User rejected Night's Kubeon font, requested a rethink of Red earth typography and a long player
column with relevant information/low-cost animation. Night now uses local Space Grotesk Bold
headings plus monospaced technical labels; Red earth Futura Heavy headings with Avenir Next/Avenir
body and local Futura fallback. Original image colours and all other design palettes retained.
Red earth desktop (>1150px) dock fills the right edge with native audio, featured published session,
date/time/genres, following session, honest no-broadcast/local-file state and planned data usage.
Small-screen bottom player retained. Short-height desktop rail scrolls and trims secondary info.
Nine-bar decorative pulse uses transform-only CSS, enabled by media playing events, disabled on
pause/end/buffering/error/empty, hidden document, other designs and prefers-reduced-motion. No
Web Audio analyser, canvas, JavaScript frame loop/timer, remote request or measured-level claim.
Verified 225 DOM checks including published column info, playback/buffering/pause state and visibility;
all existing cross-page media-node continuity checks pass. JS syntax, CSS blocks/font refs, no image
filters and eight source-image hashes pass. Actual browser rendering/font fit/native playback and
phone layout remain pending. No audio playback, generated images, hosting, commit or push.

### 2026-12-02: prominent live players and ambient/audio-reactive rooms
User requested low-cost constant slow background movement that also reacts to audio, across all
designs, with player-led live rooms and square posters on either side. Added listening-room.js/css,
loaded last to supply live-room compositions for all nine current/archived designs. Desktop has
featured/following square artwork frames (contain, no crop/filter) flanking central show information,
large real play/pause button and native inline controls. Phone puts the player first and square
posters below. Queue/replays remain. Red earth's tall rail remains on home/artists; live uses compact
dock to give the central player full focus. The same media node moves to the centre on live routes
and back to the persistent dock on departure; navigation never recreates its media source.
Three CSS shapes drift with JS transform variables at <=12.5 updates/sec. Styles have different
geometry within their existing palettes. Web Audio context/analyser created lazily on user-initiated
playback; FFT 256, reusable one source graph/media element. Analysis adds energy-responsive scaling
to ambient drift. Native media is only captured after context is running; unsupported/blocked APIs
keep ambient fallback. No microphone, canvas, WebGL, external assets, automatic audio or streaming.
Hidden tab/outside-live/reduced-motion stops animation scheduling. Reduced motion gives static art.
Verified 237 DOM/content checks, including nine player/poster layouts, retained media nodes, analyser
sampling/reuse with a fake AudioContext, no-API fallback and hidden/non-live stop. All prior CMS,
artist, calendar and playback-event checks pass. JS syntax, CSS balance, local refs, no image filters
and eight original image hashes verified. Actual audio output/reactivity, CPU/GPU usage, browser
rendering, phone native playback and live-stream CORS remain unverified; no playback was performed.
No image generation, hosting, paid services, commit or push.

### 2026-12-02: one livestream poster, varied side
User corrected the live-room composition: one actual/current livestream poster beside the player,
not posters on both sides. Removed following-session artwork from the stage. Night/Field/Red earth
place the featured poster right; Poster club/Local signal left (archived styles also one poster).
Mobile keeps prominent player first, single square poster below. No crop/filter; ambient/audio
reactivity and media-node continuity retained. Verified 237 DOM checks, now asserting one featured
poster and per-design side. JS syntax/CSS balance verified; real browser/audio review still pending.
No playback, images generated, deployment, commit or push.

### 2026-12-02: wide live panel, visible motion and Night footer player
User asked for a prominent landscape live section, reported motion was not visible, and requested
Night's player at the bottom stopping at the left navigation. Added bordered landscape panel with
more compact horizontal main controls and a single square poster; stacks below 850px. Increased
motion-layer opacity, stroke weight, travel (45/34px) and slow oscillation, and put its z-index at 0
with content explicitly above at 1. No image filters. Added Pause/Enable motion button: device
reduced-motion preference is respected by default, with optional explicit session override.
Night player is now a flush bottom bar. Home left inset matches actual sidebar: 180px / 145px,
including centred wide-screen shell offset; no inset on pages without sidebar or mobile. Existing
media nodes and audio continuity preserved.
Verified 239 DOM checks including motion toggle and elapsed-time idle drift without playback;
existing analyser, visibility, no-API and continuity checks pass. JS syntax, CSS balance, no filters
and eight image-source hashes pass. Actual visual motion/browser/phone/native-audio checks remain
pending; visibility improvement is based on CSS review, not a rendered screenshot. No playback,
generated images, deployment, commit or push.

### 2026-12-02: consistent Textures wordmark and monogram
User asked to retain the same textures* and t* logo designs across all directions. Unified logo
font (original bold Arial/Helvetica), lowercase form, weight, tracking, star proportions/alignment
independently of each design's editorial typeface. Removed dot variants from Local signal/Red earth;
Poster club no longer uppercases or hides the star. Applies to public home/live/artists, archived
styles and staff CMS. Added matching t* monogram to each persistent player's identity; Night sidebar
monogram follows the same geometry. Logo sizes and theme colours still follow layout/context.
Verified 239 existing DOM checks; changed JS syntax and typography CSS balance pass. Actual rendered
logo/font/phone fit remains pending. No images generated, playback, deployment, commit or push.

### 2026-12-02: larger livestream poster and different default image
User requested a poster almost as large as the landscape live panel and another image. Enlarged
poster half to stretch through most of panel height, removed inset/margin sizing cap, retains
contain (no cropping/filter), and keeps per-design left/right placement. Mobile artwork uses full
available width below player. Changed initial featured example poster to existing poster-mist.png;
read migration replaces only original s1/title/artwork combination, preserving custom show artwork.
Unified wordmark/monogram work from the preceding request retained. Verified 239 existing DOM checks,
shared JS syntax and CSS balance. Actual visual browser/phone fit remains pending. No generated
images, audio playback, deployment, commit or push.

### 2026-12-02: GitHub preview authorised, prepared; publication blocked by network
User requested updated AGENTS and hosting on their GitHub with a simple client URL. This authorises
this project's preview publication, superseding local-only for that scope. No backend/stream scope.
Prepared separate git repo github-preview/ (main; initial commit 5765958), generated docs/ static
site, .nojekyll, robots/noindex, public README/AGENTS and build fingerprint. Planned remote is
Kimina-Santuri/textures, URL https://kimina-santuri.github.io/textures/; neither exists/was verified
from this session. gh cannot reach api.github.com; auth status cannot validate stored credentials.
Do not state tokens definitely expired solely from that offline output. No approval escalation used.
Publisher Publish Textures.command regenerates clean docs, validates normal-host gh login/account,
creates public repo (refuses unrelated existing repo), pushes, configures main:/docs Pages and verifies
matching build.json before reporting publication. PUBLISHING.md has full restart instructions.
Public package omits research/history/local paths, browser records/audio, private font binaries and
unused font files. Space Grotesk Bold with OFL included; Futura uses system fallbacks only in public
copy. Original local font choices retained. Demo editor is browser-local, no stream or shared CMS.
Verified 239 DOM checks against each of local/public copies; publisher zsh syntax; public references,
font allowlist and no absolute user paths. Git repo clean after initial commit. Real GitHub creation,
push, Pages, external URL and browser/native playback still unverified. No remote changes, generated
images, paid resources or actual audio playback. Next action: run Publish Textures.command on host.

### 2026-12-02: design review and housekeeping (first rendered review)
User asked for a design review and any housekeeping. First session to see the designs rendered: headless
Brave hangs here, so `scripts/snap.swift` (new) renders pages off-screen in WebKit and saves a PNG of the page
only. Rendered all five active designs, home and live room, at 1440 and 390 px, plus artists and the editor.
Findings (not changed; for the user to decide):
- Night radio, Poster club and Field notes are strong and clearly distinct; Local signal is clean but
  generic (the octagon graphic carries little identity); Red earth is warm and characterful but its right
  listening column has a large empty middle on desktop.
- Live rooms share one skeleton in all designs (mostly recoloured), much less distinct than the homes.
  The ambient motion lines/rings sit behind the text and cross paragraphs (faint, but visible).
- Field notes home crops the featured poster (top and bottom cut, object-fit cover), unlike the live room's
  uncropped poster. Night radio phone: "Every Tuesday / EAT" wraps into a narrow column beside the heading.
  Persistent player text truncates on phones ("no broadcast co…").
- Placeholder content repeats the same poster across the featured show and schedule (and twice on Poster
  club's wall); fine for layout, but the client should see varied example posters.
- `assets/poster-mist.png` (the default featured poster) contains a carousel "›" arrow from a social-media
  screenshot, visible on its right edge everywhere it's shown. Assets are kept unchanged, so not edited.
- Weight for phones/mobile data: every page loads all nine stylesheets (~170 KB, including archived designs)
  and all scripts (~95 KB); poster-mist.png is 1.3 MB and dj-mist.jpg 860 KB. Fine for a mockup; production
  should load one design's CSS and web-sized images.
Housekeeping: moved mockups/__pycache__ to the Trash; rewrote mockups/README.md (it still described seven
current designs, old file layout and 80/162 check counts) for the five active + four archived designs, the
real file roles, the check and visual-QA commands. Regenerated github-preview/docs: identical to the
committed preview (no git changes). 239 checks pass on mockups/ and on the public copy. Not published; no
design files, assets or remote changes.

### 2026-12-02: review fixes, distinct live rooms, preview published
User: "fix all that and publish a preview to github". Backup: .backup-before-review-fixes-20261202-1405.
- Live rooms: kept the user-requested shared player-led room (prominent player, ambient motion, one big
  poster on alternating sides) and added per-design extras in listening-room.js + new `refinements.css`
  (loaded last on index/live/artists; remove the link to undo): Night radio console readout, monitor-framed
  poster with scanlines, accent-bordered console player, uppercase title and a 40-bar level meter driven by
  the existing --react variable (panel padded so it runs under the caption); Poster club "LISTEN TOGETHER."
  headline, taped poster with hard shadow, cream sticker player; Field notes open spread (thick top rule, no
  box), large title, Date/Time/Format/Data facts table, "Fig. 1" caption, unboxed player.
- Ambient motion masked to the poster side (vertical mask when stacked), so it no longer runs behind text;
  Field bands lost their grey fill.
- Field notes home poster: object-fit contain (no crop). Night phone schedule note under its heading
  (overrode a 10ch right-aligned phone rule). Phone player status wraps instead of truncating.
- Images: poster-mist.png arrow painted out (with the user's approval), 32-level grayscale, 1.3 MB → 0.5 MB;
  dj-mist.jpg resized 1200×1600 (860 → 370 KB); added poster-zahabu-sundowner.jpeg (unchanged copy) as show
  s2's poster with a read migration for untouched s2 drafts and an editor artwork option. SOURCES.md and the
  generated public CREDITS text updated. Images already lazy-load.
- Retracted: the Red earth "empty column" finding was an artifact of full-page capture (column uses 100dvh);
  at 1440×900 it is fine.
- Not changed: all nine stylesheets still load on every page (production should load one design's CSS);
  Poster club's floating player can cover the poster's lower-left at short desktop heights on the live room.
Published: committed fd0aa4c in github-preview/, created public Kimina-Santuri/textures, pushed main,
enabled Pages main:/docs; live build.json matched the local build after ~25 s; rendered the live site
(print live room, night home on phone) from GitHub; noindex meta + robots.txt present. Public copy uses
system-font fallbacks (no Futura/Kubeon binaries), so Poster club headings differ from the local mockups.
239 checks pass on mockups/ and the public copy. Not verified: real phones, native audio playback.

### 2026-12-02: gallery section (local; preview not yet updated)
User asked for a gallery section. Added to every home page (inserted by site.js just before #collective; nav
"Gallery" link in links() and the Signal/Red earth nav), styled per design in gallery.css: Night radio monitor
tiles with mono numbers, Poster club taped/tilted prints on a cream band, Field notes contact sheet with plate
numbers, Local signal rounded grid, Red earth 2×2 lead photo. Even 3-column grid (nine photos = 3×3); phones 2
columns with the first photo full width. Full-size viewer (gallery.js): whole photo, caption, place, date,
credit, n / 9, previous/next and arrow keys, native Esc. Not on live rooms or artist pages.
Data: `gallery` records {id, image, thumb, caption, place, date, credit, published} in shared.js with a read
migration for older drafts. Editor → Gallery tab: caption (required), where, date, photo credit, archive
photo or upload (≤2 MB; a new photo drops the archive thumbnail), Move up/down (saved order; refuses with
unsaved edits), draft/publish/remove. Nine photos from kimina-website-main uploads (The Mist, Moov Sunday
Service, Bwaku Crew), resized only (1400 px + 640 px thumbnails, ≈60 KB each, lazy-loaded): see SOURCES.md.
Fixed on the way: `safeImage` only allowed files directly in assets/, so gallery paths silently fell back to the
default image; it now allows assets/gallery/ (no other subfolders or "..", tested). prepare_github.py copied
only top-level images; it now copies assets/gallery/.
`scripts/snap.swift` gained optional element crop and a pre-capture script (used to check the viewer).
Verified: 279 checks (+40: gallery in all nine designs, nav links, lazy/alt/real paths, viewer stepping and
close, path safety, editor migration, drafts hidden, escaping, credit display, reordering, caption required)
on mockups/ and the public copy; rendered every gallery at 1440 and 390, the viewer (desktop/phone) and the
editor tab. github-preview/docs regenerated but NOT committed or pushed: publishing needs the user's go-ahead
(the push was blocked as not requested this time). Not verified: real phones, uploads in a real browser.

### 2026-12-02: textures* star drawn as SVG (iPhone emoji fix)
User: on iPhone the asterisk showed as a green emoji. Cause: the star was the character ✳ (U+2733), which iOS
renders with Apple Color Emoji. Replaced all 15 uses (wordmarks, t* monograms, Night emblem, archived designs'
decorative stars, editor) with an inline SVG eight-spoke star (`.tx-star`, currentColor, 1em box, stroke 1.8 to
match the original thin glyph); sizing/position rules in typography.css. Rendered Poster club/Field mastheads,
Night wordmark, player monogram and editor logo: same size/position/weight as before. 279 checks on mockups/ and
the public copy; no ✳ left in the public files. Backup: .backup-before-star-svg-*. Not yet seen on a real iPhone.
Published after the user's go-ahead (see next entry).

### 2026-12-02: gallery + star fix published
User: "go ahead and publish". Committed 0fab868 in github-preview/ and pushed to Kimina-Santuri/textures main; the
live build.json matched after ~20 s. Verified live: gallery thumbnails served (image/jpeg, byte-identical to the
published copy), shared.js has the assets/gallery/ path fix, no ✳ left in live scripts, rendered the live Night
home (SVG star in wordmark and player) and the deployed files' gallery with photos. Capturing the live gallery
directly with snap.swift showed empty tiles: its fixed wait is too short over the network (SNAP_WAIT env added;
live pages can also time out), not a site fault. Not checked on a real iPhone.

### 2026-12-03: platform skeleton (backend parts any design plugs into)
User: wait for client feedback, domain, Cloudflare and admin accounts; meanwhile build a skeleton of the agreed
architecture (Icecast + a relay on the radio server connected to the CMS for admins). New `platform/` folder,
separate from mockups/ (mockups unchanged). Nothing deployed; no accounts; placeholders only. See platform/README.md.
- `web/textures-api.js`: the one interface designs use (load/save/remove/saveStation/live/signIn/onChange),
  same data shape as the mockups. Local mode (browser storage, shares the mockups' key) until `web/config.js`
  has supabaseUrl + anon key; then Supabase REST/Auth over fetch (no SDK/build). Column mapping (show_date,
  start_time/end_time, photo_date, audio_url).
- `supabase/migrations/001_textures_init.sql`: profiles + roles (null/editor/broadcaster/admin; trigger blocks
  self-promotion), station/shows/mixes/artists/gallery/broadcasts, RLS (public reads published; staff write;
  broadcast log staff-only), one-featured-show index, time/website checks, public `images` bucket with staff
  upload policies, first-admin SQL. Removed a needless pgcrypto extension (gen_random_uuid is core).
- `web/go-live.html/js`: input picker, L/R meters, checks (stereo, echo/noise/gain off, sample rate), title,
  WebM/Opus (or Safari MP4/AAC) at 192 kbps. No relayUrl = sound check (records a clip to listen back, no autoplay);
  with relayUrl = broadcast via WebSocket (token in Sec-WebSocket-Protocol), "N s behind" warning when upload lags.
- `server/relay/relay.mjs` (+ `r2.mjs`, `ws` 8.18.3): verifies the Supabase access token + profile role, one
  broadcaster at a time, ffmpeg → 128 kbps MP3 to Icecast + 192 kbps recording, station.live flag, broadcasts
  log, R2 upload (own SigV4) → draft mix, GET /status (CORS-limited), POST /stop (admin), /health; local mode with
  DEV_TOKEN; OUTPUT_FILE for tests.
- `server/setup/`: icecast.xml template (127.0.0.1, /live, burst, CORS), Caddyfile (stream./relay. HTTPS, DNS-only
  in Cloudflare), hardened systemd unit, setup-ubuntu.sh for Ubuntu 24.04 (icecast2, ffmpeg, Node 22, Caddy, ufw,
  unattended upgrades, generated passwords). Not run.
Verified: `platform/tests/run-all.sh`: 16 API checks (both modes, fake Supabase/relay, mapping round trip), 17
relay checks (wrong token, one at a time, stereo MP3 at ~128 kbps, recording ~192 kbps, dropped connection keeps the
recording, Safari MP4/AAC, admin-only stop, SigV4 format), 19 database checks in PGlite with auth/storage stand-ins
(run twice, anon/no-role/editor/admin rules, self-promotion blocked, constraints, image bucket). Script bash -n and
icecast XML valid; Go live page rendered (desktop/phone). NOT verified: real Supabase/R2/Icecast/VM, the Caddy
template (caddy not installed), browser capture on real hardware, BUTT TLS via Caddy, SigV4 against real R2.

### 2026-12-08: ready for a livestream trial before the domain
User: the client wants to pay and test the livestream today; be ready for when they pay for the server and domain.
- New `TEST-DAY.md`: what the client buys (DigitalOcean $6 Basic, Ubuntu 24.04, London/Frankfurt; domain + free
  Cloudflare), the SSH key to paste, trial steps, BUTT settings, phone checks, then the domain stage.
- `server/setup/setup-ubuntu.sh`: **TRIAL=1 mode** (no domain: Icecast on 0.0.0.0:8000, firewall opens 8000, Caddy
  not configured, prints BUTT settings for the IP). A later run with DOMAIN switches to HTTPS and closes 8000.
  Passwords are now kept in `/etc/textures/passwords` (root only) and reused, so a re-run no longer breaks the relay
  (it used to make new Icecast passwords while relay.env kept the old one). Icecast restarts instead of
  `enable --now` so a changed config applies. Template: `{{STREAM_HOST}}`, `{{BIND}}`.
- New `server/setup/send-to-server.sh IP` (rsync without node_modules, then runs the setup over SSH; DOMAIN=… for
  the full run). New key `~/.ssh/id_ed25519_textures` (no passphrase), public key in TEST-DAY.md.
- Icecast 2.4.4 installed on this Mac with Homebrew for rehearsals.
Verified: both rendered configs pass xmllint; the trial config ran locally (port 18000, brew paths): ffmpeg as a
BUTT-like source → 128 kbps stereo MP3 to a listener, status-json listener count 1, wrong password 401. bash -n on
both scripts. Platform tests 16 API + 17 relay pass; the database test printed nothing (PGlite scratch install gone;
reinstall per platform/README.md to run it). NOT verified: the script on a real Ubuntu VM, BUTT itself, phones,
mobile data, HTTPS stage.

### 2026-12-08: AzuraCast looked at; decision: our own stack
Researched AzuraCast (AGPL, Docker, 0.24.1 Nov 2026 per changelog, "beta", 2 GB RAM minimum, DJ accounts, auto
recording, AutoDJ, now-playing API, Let's Encrypt button). **User decided: our own stack, money on a bigger server and
the custom CMS with Go live.** TEST-DAY.md and platform/README.md now say DigitalOcean 2 GB (~$12; 2 GB/2 CPU ~$18
for headroom; price to check at checkout). Supabase project and R2 bucket can be made before the domain.

### 2026-12-08: ideas from AzuraCast built (our own code): standby, limiter, now-playing
AzuraCast is AGPL: ideas only, no code. Built:
- **Standby fallback:** Icecast `/live` has `fallback-mount /standby` + `fallback-override`; hidden `/standby` mount
  fed by `server/setup/standby.sh` (ffmpeg loops `/var/lib/textures/standby.mp3`, or silence; same MP3 format as
  live; sets "Textures · back soon") as `textures-standby.service` (reads relay.env). Sources limit 3. Setup script
  installs/restarts it; relay restarts instead of `enable --now`.
- **Safety limiter** in the relay's ffmpeg on stream and recording: `alimiter` at `LIMIT_DB` (default -1 dBFS,
  `off` to skip), no auto-level. Doesn't apply to BUTT (straight to Icecast).
- **Now-playing text** "show title · DJ name" via Icecast `/admin/metadata` with the source login from ICECAST_URL,
  retried until the mount is up. Local-mode user is named "Local DJ".
- New `tests/icecast.test.mjs` (real Icecast from the template, random port, nothing played; skips without
  Icecast). run-all.sh now runs it, skips the database test with a message when PGlite is missing (before, a missing
  PGlite silently stopped the runner before the syntax step), and checks every setup script.
Verified: run-all: 16 API, 17 relay, 9 Icecast (standby on air with its title; listener on /live before anyone is live
gets standby; "Test session · Local DJ" while live; listener connection survives; tone timeline
S×13 → L×17 → S×8; clipped input peak 0 dBFS → recording -1.3 dBFS), 19 database (PGlite reinstalled), syntax ok.
Note: hidden mounts don't appear in status-json (relay's listener count = /live only). NOT verified: on the real
server, with real players switching (phones, VLC), with BUTT; no standby audio from the client yet.

### 2026-12-08: data saver, cached status, BUTT shows, listener numbers (AzuraCast ideas 2, 5, 6)
- `/lite` 64 kbps / 32 kHz MP3: `server/setup/lite.sh` + `textures-lite.service` re-encode /live (so it carries Go
  live, BUTT and standby); `-icy 0`. `/lite` falls back to hidden `/standby-lite` (standby.sh now outputs both).
  Sources limit 5. API `live()` returns `liteUrl` (config `liteUrl` or streamUrl …/live → …/lite).
- Relay polls Icecast every `POLL_MS` (5 s): `/status` is a cached snapshot {live, source browser|butt, since, title,
  dj, listeners} with `Cache-Control: public, max-age` + ETag/304; API no longer forces no-store. Only entries with
  `stream_start` count (Icecast keeps stale mount stats after a source leaves). Listeners = /live + /lite − the
  data-saver encoder.
- BUTT shows detected (seen twice, `BUTT_GRACE_MS` after our own show): logged as broadcasts `source='butt'`; Go live
  refused (4409) while BUTT is on air. Peak/average listeners per show saved (`peak_listeners`, `avg_listeners`).
- **Migration `supabase/migrations/002_listener_stats.sql` must be run after 001** (else the relay's end-of-show
  PATCH fails). API `broadcasts(limit)` for staff (show history with listener numbers).
- Dropped: copying now-playing text to /lite (seemed to trigger the hold below; it didn't fully explain it).
- **Known quirk (macOS Icecast 2.4.4, race):** after a show ends with the data-saver encoder listening, /live is
  sometimes held ~10 s (source timeout); the /lite encoder then dies and restarts (systemd), its listeners wait on
  /standby-lite. Measured 1.0 / 11.1 / 10.8 s in three runs. Check on Ubuntu (TEST-DAY.md).
Verified: run-all: 18 API, 17 relay, 22 Icecast (×3 runs), 21 database, syntax. NOT verified: real server, real
players/phones on /lite, BUTT, real Supabase PATCH with the new columns.

### 2026-12-08: Textures Supabase project live and connected
- Project ref `eibfoflucsofrsxzceev` (new account, Textures only), URL https://eibfoflucsofrsxzceev.supabase.co.
  User ran 001 + 002 (`platform/supabase/setup-all.sql`) in the SQL editor: verified 7 tables with RLS, station row,
  `images` bucket, listener columns. No users yet (user to create their login, then make it admin).
- Supabase MCP connected (user scope, `project_ref` limits it to this project; user signed in, not read-only).
  The home rule says the user runs migrations: ask before applying any.
- `platform/web/config.js` written with the URL + legacy anon key (public values; our fetch code needs a JWT key).
- Supabase Advisors: 4 functions without fixed search_path, 2 trigger functions callable over RPC. Fix written as
  `supabase/migrations/003_hardening.sql` (staff_role stays callable on purpose). **Applied by Claude via MCP with the user's OK** (2026-12-08); Advisors now show only the intended staff_role notice.
  Database test now runs 001–003 (22 checks pass).

### 2026-12-08: Textures Cloudflare account connected
- New Cloudflare account "Kiminatextures@zohomail.com's Account" (id 97667d1e036d897fc3bff1aea4176567); kimina@santuri.org
  invited as Administrator and accepted; wrangler re-logged in (same user) and now lists both accounts. Use
  `CLOUDFLARE_ACCOUNT_ID=97667d1e036d897fc3bff1aea4176567` for Textures commands (outside the ZAHABU folder).
- R2 enabled by the user; bucket `textures-recordings` created 2026-12-08 13:11 UTC (verified in bucket list). Earlier: R2 had to be enabled in the dashboard first (code 10042; needs
  a payment method even for the free 10 GB tier).
- Still to do: bucket-limited R2 API token (user, dashboard; secret goes straight into /etc/textures/relay.env, not chat), public address media.DOMAIN once the domain is in.
- 2026-12-08: user created the bucket-limited R2 token and saved it in their password manager (not shared in chat).

### 2026-12-08: admin, table privileges (004)
- kimina@santuri.org made admin (verified role = admin).
- Visitor test with the anon key found every table refused ("permission denied"): new Supabase projects don't
  grant table privileges to anon/authenticated for SQL-editor tables (the PGlite test granted them by hand, hiding it).
  `supabase/migrations/004_grants.sql` written; database test now relies on it (22 pass); **applied via MCP**
  (user said go ahead while asking about DigitalOcean). Re-checked as a visitor: station and published shows
  readable; adding a show and editing the station refused (401); profiles and broadcasts refused.
  NOT yet checked: signed-in admin editing through the API (needs the user's password in a browser).

### 2026-12-08: domain textures.co.ke
- Registered today via Safaricom (registrar Safaricom Limited, expires 2027-12-08). User added it to the Textures
  Cloudflare account and set Cloudflare's nameservers at Safaricom. At 16:40 EAT the .co.ke registry
  (mzizi.kenic.or.ke) still answered NXDOMAIN: the new domain isn't in the .co.ke zone yet (normal for a same-day
  .co.ke; wait for KeNIC). Check with `dig +norecurse NS textures.co.ke @mzizi.kenic.or.ke`.
- Planned records: stream + relay → server IP (DNS only), media → R2 custom domain. Site origin for the relay:
  https://textures.co.ke (and www).

### 2026-12-08: GitHub, holding page, textures.co.ke on Pages
- User chose: textures.co.ke shows a **simple holding page**; the **whole project goes in the public preview repo**.
- `holding-site/` (index.html, Space Grotesk + OFL, CNAME, .nojekyll): textures* mark, line, "Tuesdays 19:00–22:00 EAT",
  live player (status from https://relay.textures.co.ke/status every 30 s while visible, play button only, data saver
  → /lite, saved in localStorage). Published as new public repo **Kimina-Santuri/textures-site**, Pages main:/,
  custom domain textures.co.ke set (GitHub). Not visually checked (screen capture permission off, headless Brave hangs).
- Kimina-Santuri/textures (public) now also holds `platform/`, `notes/` (incl. PROJECT-RECORD.md = this file), `scripts/`,
  `holding-site/` copy (commit 1f4c6eb). Fonts other than Space Grotesk stay out (licences). Repo AGENTS/README updated.
  The preview stays at kimina-santuri.github.io/textures (no custom domain on that repo).
- Cloudflare zone textures.co.ke: **pending** (nameservers cash/naya.ns.cloudflare.com). The Cloudflare login only has
  zone read, so the user adds DNS records in the dashboard: A @ → 185.199.108.153/.109/.110/.111 (DNS only) and
  CNAME www → kimina-santuri.github.io (DNS only); stream/relay A → server IP later.
- DigitalOcean payment: no M-Pesa; cards (no prepaid/virtual), PayPal ($5 authorisation, prepayment), Google/Apple Pay.
- 2026-12-08 17:06: user added the Pages DNS records; verified at cash.ns.cloudflare.com (4 A + www CNAME). Zone still pending; KeNIC still NXDOMAIN. Pages built, cname textures.co.ke, HTTPS not yet enforceable.
- 2026-12-08 17:15: first droplet 64.23.195.194 was sfo3 (268 ms from Nairobi), 2 CPU/~6 GB/30 GB. User chose to recreate in London at 2 GB/1 CPU before setup; nothing was installed on it; its host key removed from known_hosts.

### 2026-12-08: radio server live (trial mode), London
- Droplet **178.128.33.133**, lon1, 2 GB / 1 CPU / 48 GB, Ubuntu 24.04.5 (~166 ms from Nairobi). Setup script now waits
  for cloud-init and the apt lock (first run failed on a fresh droplet's own apt-get).
- `send-to-server.sh 178.128.33.133` (TRIAL=1): icecast2, textures-relay, textures-standby, textures-lite, caddy all
  active; ufw allows SSH, 80, 443, 8000. Verified from the Mac: /live serves standby (MP3 128k 44.1 stereo), /lite
  64k 32 kHz; a 15 s quiet BUTT-style ffmpeg source to /live was accepted and a listener received it. Passwords
  are only in /etc/textures/passwords on the server (not in chat or this record).
- Domain: registry whois shows naya/cash.ns.cloudflare.com (updated 13:46 UTC) but KeNIC's zone still NXDOMAIN at
  ~17:30 EAT: waiting for KeNIC to publish. Then: stream/relay A records → 178.128.33.133 (DNS only), DOMAIN run.

## 2026-12-08 (evening): working test site on the GitHub URL

- **Live at https://kimina-santuri.github.io/textures/** (noindex): new black-and-white site from design 1
  ("Night radio"), NTS-inspired ideas only (sticky black live bar with play / ON AIR / now playing / data saver,
  bold uppercase Space Grotesk, greyscale images, rules, schedule list). Source: `site/` (+ `platform/web/`
  textures-api.js and go-live.js). `scripts/prepare_github.py` now builds the site at docs/ and the five-design
  preview at docs/preview/ (it no longer writes README/AGENTS; the repo's own README describes the layout).
  Commits 01b05f8 and the README commit after it.
- **Editor** at /admin.html: sign in / create account with a personal email; no access until an admin picks a role
  in Staff. Tabs: Shows, Mixes, Artists, Gallery (image upload to the Supabase `images` bucket), Station, Go live
  (broadcaster/admin), History, Staff (admin). API additions: signUp, me, staff, setRole, uploadImage.
- **Server** now on HTTPS without the domain: `DOMAIN=178-128-33-133.sslip.io SITE_ORIGINS=https://kimina-santuri.github.io
  KEEP_PORT_8000=1 ./send-to-server.sh 178.128.33.133`. Caddy certificates for stream./relay.178-128-33-133.sslip.io;
  port 8000 kept for BUTT; relay ALLOWED_ORIGINS set (setup now rewrites it on reruns); SUPABASE_URL and
  R2_ACCOUNT_ID set. **Still missing on the server: SUPABASE_SERVICE_ROLE_KEY and the R2 keys** (relay runs in
  supabase mode but can't verify staff or upload recordings until they're in /etc/textures/relay.env).
- Example content seeded in Supabase (3 shows, 2 mixes, 3 artists, 8 photos, station text), all marked as examples.
- **Migration 005_profile_email.sql written and tested (24 DB checks) but NOT applied**: the auto-mode check refused
  applying it via MCP. Until it runs, Staff shows names without emails. User to run it in the SQL editor.
- Not done: public r2.dev address for recordings (refused as making the bucket public; user's call). Supabase Auth
  Site URL / redirect still default; email confirmation is on (built-in mailer ~2 emails/hour).
- Verified: page test against the real database (all sections render, live bar reads relay status), off-screen
  WebKit screenshots at 1280 and 390, all four Pages URLs 200. Not verified: a real sign-up, upload or Go live from
  the GitHub URL.

## 2026-12-08 (later): server switched to textures.co.ke

- Domain live via Cloudflare (holding page at textures.co.ke, www redirects). stream/relay A records → 178.128.33.133,
  DNS only. Ran `DOMAIN=textures.co.ke SITE_ORIGINS=https://textures.co.ke,https://www.textures.co.ke,https://kimina-santuri.github.io
  KEEP_PORT_8000=1 ./send-to-server.sh 178.128.33.133`: Caddy certificates issued for stream./relay.textures.co.ke;
  the sslip.io names are no longer served. R2_PUBLIC_BASE set to https://media.textures.co.ke (custom domain not yet
  connected to the bucket). Verified: relay health (supabase mode), CORS for the GitHub site, /live 128k, /lite 64k,
  BUTT port 8000. site/config.js and the GitHub test site now use the textures.co.ke addresses (pushed).
- This Mac resolved textures.co.ke to IPv6 only and couldn't connect over it; IPv4 works. Public resolvers (1.1.1.1)
  were still catching up on stream./relay. records at the time of the switch.

## 2026-12-08 (later still): editor on the domain, photo-strip background

- Editor also at **https://textures.co.ke/admin/** (holding-site/admin/, built by prepare_github.py, pushed to
  textures-site). Its config adds assetBase so example images load from the GitHub site. Holding page stays at /.
- User's `images/` (17 phone photos, 52 MB, no GPS) → `site/assets/bg/bg-01..17.jpg` (600×800, q68, no EXIF, 1.1 MB).
  Hero behind the header: 3/5/7 greyscale strips (phone/tablet/desktop) of different widths; every 2.6 s one stretches
  ×3.2 with a spring curve, snaps back and crossfades to the next photo (preloaded only then). Still with Data saver,
  phone data-saving mode or reduced motion; pauses when the tab is hidden. Originals in images/ are not published.
- Screenshots checked at 1280 and 390 (static frame; the movement itself not watched).

## 2026-12-08 (evening): server keys

- Relay accepts either Supabase key type (legacy service_role JWT, or sb_secret_ sent only as apikey). The env name
  is **SUPABASE_SERVICE_KEY** (not ..._ROLE_KEY). `platform/server/setup/set-secrets.sh` asks for the Supabase key
  and the R2 keys with hidden input and writes them over SSH stdin; Enter skips a value.
- Relay now runs a startup self-check and logs `check: Supabase key accepted / REJECTED` and the R2 result (one tiny
  test upload to checks/relay-check.txt). Read with `journalctl -u textures-relay | grep check:`.
- 18:14 EAT: **Supabase key accepted; R2 keys not set** (recordings stay on the server until they're added).
- 18:17 EAT: relay check **Supabase key accepted, R2 keys accepted (test upload worked)**. Supabase: migration 005
  applied by the user (email column present, 1 profile, admin, email filled); Confirm email OFF for the test
  (turn back on before going public); sign-ups open. Site URL set by the user (not checkable from here).
  Next: real sign-up / role / upload / Go live / BUTT test from textures.co.ke/admin/.

## 2026-12-08 (night): full site on textures.co.ke, home page trimmed

- User chose to put the full site on textures.co.ke (replacing the holding page; old page backed up only in git
  history of textures-site, commit 096208a). prepare_github.py now fills holding-site/ with the same site as docs/
  (minus preview/), keeping CNAME/.nojekyll. Editor at /admin/ on both addresses (assetBase '../'); footer "Staff" → admin/.
- User asked to remove everything from "Next show" to the gallery: those sections are taken out of site/index.html
  (site.js guards each one, so putting a section back is just restoring its <section> line; previous index.html in
  git history). Nav shows About only; the photo header fills the first screen (100svh). Content stays in Supabase and
  the editor still manages shows, mixes, artists and gallery.
- **Broken photos/live bar after the trim (fixed):** Cloudflare (proxied textures.co.ke) caches .js/.css for 4 h
  (cache-control max-age=14400), so the new index.html ran with the previous site.js, which crashed on the removed
  gallery viewer before building the strips. Reproduced in a DOM test. Fix: prepare_github.py tags every script and
  style link with ?v=<content hash> (docs/ and holding-site/, not preview/). Verified on the live domain: 3 strips with
  photos, About filled, live bar running. Cloudflare purge isn't possible with the current token (zone read only).
- **User confirmed 18:3x EAT: textures.co.ke working, photos showing and music streaming.** Still to try: staff
  sign-up + roles, Go live from the editor, History/draft mix after a show, BUTT on the domain.

## 2026-12-08 (night, during the first live show)

- **First show live from the editor's Go live at 18:36 EAT** (kimina@santuri.org, "Textures 8 Dec"); user plans to run
  it until midnight. **Do not restart textures-relay until the show ends** (a restart cuts the broadcast).
- media.textures.co.ke connected to the R2 bucket (wrangler r2 bucket domain add, at the user's request); the relay's
  check file loads there (200), so recordings become playable once uploaded.
- Now-playing name changed to **"TEXTURES · 8 DEC · title"** (never the sign-in email; display_name only for dj).
  New relay.mjs is copied to /opt/textures/relay but **not yet running**: restart the relay after the show. The site
  (live bar and live page) formats the name the same way already, so it's right on the site now.
- New **live page** (`site/live.html`, live.css, live.js): black stage with big play, show name, listener count
  (relay status every 10 s; Icecast /live + /lite − 1 for the lite encoder), on-air time, data saver, stream retry
  on dropped connections, then the gallery from the editor with a photo viewer. Linked from the home nav ("Live")
  and the live bar. Tested against the real show (Live now, TEXTURES · 8 DEC, 8 photos) and at phone size; published.
- Live page revised at the user's request: gallery removed; big white pill "LISTEN LIVE" button (full width on phones,
  soft pulse until pressed, outlined "Pause" while playing); black footer. Published to both addresses.
- Gallery content (Supabase) replaced at the user's request: the 8 example archive photos (g1–g8) deleted; the 17
  provided photos added as bg-01..bg-17 (assets/bg/, captions "Textures, 24 November" / "Textures, 8 December",
  place Nairobi, published). Example shows/mixes/artists (archive posters, Kimina photo) are still in the database
  but not shown on any page; archive images still sit in the published assets/ folder (reachable by direct URL).
- Later the same evening, at the user's request: gallery captions/places blanked (editor caption now optional);
  example shows/mixes/artists unpublished with their images cleared; the old archive images removed from site/assets
  (moved to the scratchpad, still in git history and in docs/preview/ of the GitHub repo) and 404 on both addresses.
  Big "LISTEN LIVE" button added to the home header (mirrors the live bar's play, shows Live now / Off air note);
  the button style lives in site.css. Photo strips moved to shared `site/strips.js` and added behind the live page's
  stage (darker, brightness .5). Published to both addresses; checked at 390 and 1280 and against the real show.

## 2026-12-08 (night): clean-up, gallery page, livestream poster

- Deleted at the user's request: example shows (s1–s3), mixes (m1–m2), artists (kimina, guest, residents). Database now
  holds only the 17 gallery photos, station text, tonight's broadcast (and any live poster row). The five-design
  preview is no longer published (prepare_github.py builds then removes docs/preview/; GitHub /preview/ is 404; files
  stay in mockups/ and git history). Old /admin.html forwards to /admin/.
- **Gallery page** `site/gallery.html` (gallery.css, gallery.js): black page, photos from the editor's Gallery tab in
  rows (3 on computers, 2 on phones) of different widths; hovering a photo stretches it with a spring; tap opens a
  full-screen viewer (arrows, keys, swipe). Linked from home and live page navs.
- **Livestream poster**: editor → Go live tab → "Poster for today's livestream" (upload or https link). Saved as a
  published show row `live-YYYY-MM-DD` (00:00–23:59, today in EAT); Remove deletes it. live.js checks every 60 s and
  shows the poster beside the player (computers) or above the title (phones), greyscale. Layout checked with a test
  poster at 390 and 1280; the save path itself not yet used for real.
- Editor thumbnails now recognise assets/bg/ photos.
- Gallery page photos now in their original colours (user: "the clients are super happy"); header strips, live page and poster stay black and white.
- **Drop during the first show (20:22:38 EAT):** the browser's audio upload stopped mid-stream (ffmpeg "File ended
  prematurely", encoder exit 224; broadcast marked failed). Listeners were held on the standby loop (Icecast fallback
  moved all 7 to /standby and back). User went live again at 20:23:23, stopped/restarted at 20:23:54, live again from
  20:23:58. Off-air gap ≈ 45 s, then a 6 s blip. Server was healthy (load 0.4). Cause on the sending side (laptop
  connection or browser tab); the relay doesn't log WebSocket close codes yet. The 1 h 46 min recording uploaded
  (media.textures.co.ke/recordings/textures-2026-12-08T15-36-32-710Z.mp3) and draft mixes were created for both
  ended sessions. Note: server clock is UTC (journalctl --since uses UTC).
- Ideas for after the show: Go live auto-reconnect (resume within the same broadcast for short drops), log close
  codes, merge split sessions in History.

## 2026-12-08 (night): Go live auto-reconnect, READY BUT NOT DEPLOYED (deploy after the show)

- Relay (`server/relay/relay.mjs`): a dropped browser connection no longer ends the show. It is **held for RESUME_MS
  (default 120 s)**: the encoder stops (listeners fall back to standby), status stays live with `reconnecting: true`,
  and a reconnection from the same person carries on the same broadcast (same since, stats, broadcast row). Each part
  records to `<name>-partN.mp3`; on finish the parts are appended to the first file (one recording, one draft mix).
  A `resume=1` reconnection from the same person takes over a show the server still thinks is live. Heartbeat: ping
  every 15 s, terminate after ~30 s silence. If the encoder fails within 15 s of a resume (Icecast still releasing
  /live), the browser is told to retry. A held show nobody reconnects to ends as 'ended' with its recording. Close
  codes are logged ("connection lost (browser closed 1006)").
- Go live (`web/go-live.js`): on an unexpected close, reconnects after 1, 2, 3, 5 s then every 10 s for up to ~110 s,
  immediately when the computer comes back online; fresh MediaRecorder per connection; status says "Connection lost.
  Listeners hear the standby loop. Reconnecting…" then "Reconnected. You're live again." Stop works while reconnecting.
  Screen Wake Lock while live. Refusals (44xx/45xx) and normal ends (1000) don't retry.
- Site: live page sub-line and the home live bar say "back in a moment" while reconnecting.
- Tests: relay 24 (new: hold, resume, joined recording, no part files left, takeover, hold expiry), Icecast 22 (name
  format updated), API 18, DB 24: all pass. Not yet tried on a real laptop/network drop.
- **Deploy after the show:** (1) copy relay.mjs to /opt/textures/relay and /root/textures-server/relay, chown, restart
  textures-relay, check `check:` lines; (2) `python3 scripts/prepare_github.py`, push holding-site and github-preview
  (rsync holding-site/, docs, platform); (3) reload the editor before the next show. Backups of the pre-change files:
  scratchpad relay.mjs.before-resume and go-live.js.before-resume.

## 2026-12-08 (22:20 EAT): standby loop is now Kimina's "Haze"

- The standby stream (what listeners hear when nobody is live or the DJ drops) was silence; it now loops
  `~/Desktop/Crates/Breakbeat/Kimina - Haze(Original Mix).wav`, the user's choice, as a 192 kbps MP3 at
  `/var/lib/textures/standby.mp3` (textures:textures). Only `textures-standby` was restarted (the relay was not; the
  show carried on). Verified: /standby audio measures -18 dB mean (music, not silence). To change it: copy another
  file to that path and `systemctl restart textures-standby`. Now-playing text on standby is still "Textures · back soon".

## 2026-12-09 (00:38 EAT): auto-reconnect DEPLOYED; first show's numbers

- Show off air at 22:19 EAT. relay.mjs deployed to /opt/textures/relay and /root/textures-server/relay (backup of the
  old one in /root/relay.mjs.bak-*), textures-relay restarted; self-check: Supabase key + R2 keys accepted. Site and
  editor published (holding-site b0f3d53, textures bc14599). Not yet tried with a real Wi-Fi drop.
- First show (8 Dec, 18:36–22:19 EAT, 3 h 43 min on air, one drop at 20:22): broadcasts rows peak 8 / avg 3, peak 6
  (30 s test), peak 7 / avg 3. Icecast log 15:30–19:40 UTC (encoder excluded; listeners all reach Icecast via Caddy
  as 127.0.0.1, so no unique-person count): 152 connections, 29 lasting 1+ min, 9 lasting 10+ min, 4 over an hour,
  ~12 listening hours in all, longest 2.3 h, nobody on data saver. Three recordings on R2 and three draft mixes
  (one is the 30 s segment). Caddy keeps no access log. Bots probe paths like /lab/.env (404, harmless).

## 2026-12-09: 8 Dec show joined into one mix

- Deleted the 30 s mix (bf8e385d) and the second-part mix (32208c72). The kept mix 807d544f ("Textures 8 Dec",
  Basthma x Luko x Jone, published) now plays `recordings/textures-2026-12-08-full.mp3` (both parts joined with
  ffmpeg concat -c copy, 12,950 s = 3 hr 36 min; join point decodes cleanly). All three broadcasts rows point at
  807d544f. Uploaded with r2.mjs putObject via `systemd-run -p EnvironmentFile=/etc/textures/relay.env` (keys never
  read). The separate part files are still on R2 and in /var/lib/textures/recordings as a backup.

## 2026-12-09: 8 Dec mix crossfaded; backups deleted

- Rebuilt the joined recording with a 4 s triangular crossfade at the drop (acrossfade, re-encoded 192 kbps, 12,946 s),
  uploaded as `recordings/textures-2026-12-08.mp3`; mix 807d544f and all three 8 Dec broadcasts rows point at it.
- Deleted from R2 (wrangler r2 object delete --remote): the three segment files and textures-2026-12-08-full.mp3
  (all 404 now). Deleted every 8 Dec file from /var/lib/textures/recordings (now empty). The R2 file is the only copy.

## 2026-12-09 (early hours): Mixes + Artists pages, tracks and artist links, Recordings (join), off-air music

- **Public site:** `mixes.html` (every published mix/track, newest first; All/Mixes/Tracks filter when both exist) and
  `artists.html` (grid; `artists.html?a=<id>` = profile with bio, website and their songs & mixes). Shared
  `player.js` (bottom bar: play/pause, scrub, time, download, lock-screen controls; preload none) + `media.css`.
  Menus on every page: Home/Live/Mixes/Artists/Gallery. Live bar and live page credit the off-air music.
- **Editor:** "Mixes & tracks" tab (type mix/track, artist profile ticks, artist text auto-filled, Upload audio with
  progress + preview player, notes). Artist form has "Songs & mixes on X's page" (link existing, remove, upload a new
  track or mix pre-linked; saving returns to the artist). New **Recordings** tab: a night's recordings with players,
  tick + reorder, in-browser "Preview the joins" (last 8 s into first 8 s with the chosen crossfade), "Join into one
  mix" (straight or 2/4/8 s crossfade, optional removal of the separate DRAFT mixes) → draft mix. Station tab:
  **Off-air music** (upload or pick a site mix/track, title/artist/link credits).
- **Relay** (`server/relay/media.mjs`, deployed with relay.mjs): POST /upload (staff; non-MP3 → MP3 256k; R2
  `uploads/`), POST /stitch + GET /stitch/<job> (staff, refused while on air, one at a time, nice'd; R2
  `recordings/textures-DATE-joined-*.mp3`, draft mix, broadcasts re-pointed), GET/POST /standby (credits in
  /var/lib/textures/standby.json, player text in standby.txt; /status carries `offair` when off air).
  STANDBY_FILE=/var/lib/textures/standby.mp3 added to relay.env. putObject reads the whole file into RAM (droplet
  2 GB): very large uploads are a risk.
- **standby.sh rewritten:** reader (seamless loop → raw PCM) | FIFO | encoder that stays connected to Icecast; a new
  file restarts only the reader, new credits only re-send metadata (checked every 5 s). The old way (restarting
  ffmpeg) was refused by Icecast for ~10 s ("Mountpoint in use"). Deployed; off-air credit "Textures · off air ·
  Haze · Kimina" verified in the stream; Haze also stored at media.textures.co.ke/uploads/2026-12-09-kimina-haze.mp3.
- **Migration 006** (mixes.kind, artist_ids, description) written; **the user must run it** in the SQL editor
  before saving mixes in the editor (saves fail until then). setup-all.sql rebuilt from 001–006.
- Tests 105 pass (API 18, relay 39, Icecast 24, DB 24). Screenshots checked: Mixes desktop/phone with the player,
  editor mix form and artist panel (local test copy). Not tried for real: an upload and a join from the editor
  (needs 006 + a sign-in), the Recordings tab with real data, the in-browser join preview.
- Pushed: textures-site c0fb5e3, textures 6d42061. Editorial section: only discussed, not built.
- 2026-12-09: **migration 006 run by the user**; verified: mixes.kind (default 'mix'), artist_ids (text[]), description
  and the kind check exist; "Textures 8 Dec" reads as kind mix, no artist links yet.

## 2026-12-09 (02:20 EAT): off-air rotation, Basthma's album "Ngamani" + Haze, shuffled

- The off-air music is now a **rotation** (user: shuffled; tracks from the founder's new album, rights cleared by the
  user). `server/relay/standby-store.mjs`: /var/lib/textures/standby/{playlist.json, playlist.txt (file TAB credit TAB
  id), shuffle, <id>.mp3}. `standby.sh` plays the list (new shuffle each round, never the last track first; or in
  order), sets each track's credit "Textures · off air · Title · Artist" as it starts, notes it in
  /run/textures-standby/now.txt (unit: RuntimeDirectory=textures-standby, mode 0755), and follows list changes
  within ~5 s without dropping the Icecast connection. Old single-file mode (standby.mp3 + standby.txt) still works
  when there's no playlist. Relay: GET /standby {shuffle, tracks, now}, POST /standby/tracks (add from storage),
  POST /standby (order, credits, shuffle; missing tracks removed with their files); /status `offair` follows the
  track playing.
- Editor Station → Off-air music: list with title/artist/album/link per track, ↑↓, Remove (confirmed on save),
  Shuffle, Save rotation; Add: upload several files at once ("Title - Artist" names fill credits) or pick a site mix.
- Loaded 13 tracks (37 min): Ngamani 01–12 (album Ngamani; credits tidied: Mphilo not "Mpphilo", Iyanah Kiragu,
  "Be My Self", track 12 credited "Basthma feat. Xtatic": ASK the user if that's right) + Haze (Kimina). Copies in R2
  under uploads/ngamani-NN-*.mp3 for editor previews. Source files stay in ~/Documents/Textures/offair/Final (not in git).
- Verified on the server: shuffle started with Ngamani Outro, then Motion; credit changed on /status at once and in
  the stream's ICY title within a few seconds; audio -11 dB mean. Tests 109 (API 18, relay 40, Icecast 27, DB 24).
  Pushed textures-site 7e6ba96, textures 8eec82e.
- 2026-12-09 (later): track 12 credited **"Basthma x Xtatic"** (user: Xtatic is right, it's a collab). standby.sh now
  tells a credit edit from a track change (compares file+id list and the shuffle setting's content): credit edits
  update the playing track's text without skipping it (verified on the server); only new/removed tracks or a shuffle
  change start a fresh round. Fixed on the way: `x="$(cat missing)"` killed the watcher under `set -e` (now `|| true`).
- **OFF AIR buttons:** the home "Listen live" pill and the live page button say "Off air" when nobody is live
  (pressing still plays the off-air rotation); the live page hides the empty listener count off air. Tests 110
  (Icecast 28). Pushed textures-site 5068bb2, textures 4457f68; live on textures.co.ke.

## 2026-12-09 (morning): mix covers, Make mono, BUTT guide

- **Covers:** the mixes `artwork` field already existed; editor label now "Cover image (square works best…)". Covers
  show in full colour (user asked: no grayscale) at 72 px in the Mixes/Artists lists (52 px on phones, next to the
  play button), in the bottom player bar and on phone lock screens (mediaSession artwork). Home mix tiles
  (`.pic.cover`) also in colour. Artist photos stay black and white.
- **Make mono:** relay `POST /mono {url}` (staff, refused on air, one audio job at a time, same job feed as
  `/stitch/<job>`): mono copy with `pan=mono|c0=0.5*c0+0.5*c1`, 128 kbps, stored next to the original as
  `…-mono-xxxx.mp3`; the stereo file is kept. Editor: "Make mono" button by every audio field; the new address goes
  into the form and only takes effect on Save. Tests: relay 43 (mono length/channels, already-mono refused,
  storage/staff only). Deployed (relay restarted while off air).
- **BUTT guide** in the Go live tab (collapsible): server stream.textures.co.ke port 8000 TLS off, mount `live`,
  user `source`, password from an admin (never in the page), MP3 128k stereo 44.1 kHz, song name for the show title,
  BUTT shows aren't recorded by the server (use BUTT's Record, then upload).
- Pushed: textures-site f991055, textures f150cb3.
- **8 Dec mix was left-only:** the right channel is silent through the whole recording (~-96 dB), so the live show
  also went out in one ear (likely the mixer in one sound-card input / a mono cable). The site now plays
  `recordings/textures-2026-12-08-mono.mp3` (left channel only, `pan=mono|c0=c0`, 128k, 207 MB; mixes row updated
  via SQL). Stereo original `textures-2026-12-08.mp3` kept in R2 (311 MB) until the user OKs deleting it.
- **Make mono** now samples 5 × 20 s with astats: one side < -70 dB and the other > -60 dB → keeps the side with
  sound at full level (`job.side` left/right), else mixes evenly. Relay tests 44. Deployed.
- **Go live channels:** new "Channels" select (Stereo / Left input on both sides / Right input on both sides, kept in
  localStorage `textures.golive.channels`, locked while live). Non-stereo goes through Web Audio (splitter →
  merger → MediaStreamDestination) into MediaRecorder; Stereo still sends the raw input. Warning after 4 s when one
  meter has sound and the other none, with a one-click fix (takes effect on the next connect if already live).
  Verified in hidden WebKit with a fake left-only input (warning shown, fix applied, both sides carry the tone into
  the recorder). Note: meters use requestAnimationFrame, which doesn't run in off-screen/background windows (test
  stubs it). Not tried with a real sound card. Pushed: textures-site a9d6499, textures 108a474.

## 2026-12-09 (afternoon): the Journal (editorial)

- **Migration 007_journal.sql written, NOT yet run** (user runs it in the SQL editor): table `posts` (title, kind
  article|interview|review|notes|news, author, post_date, cover, cover_credit, excerpt ≤600, body ≤100k, mix_ids,
  artist_ids, published, position, updated_at), touch trigger, same RLS as other content, grants. setup-all.sql
  rebuilt from 001–007. Until it runs, the API treats a missing `posts` table as empty (site keeps loading) and the
  editor's save says "run migration 007".
- **site/journal-render.js**: shared plain-text format → safe HTML (escape first; ## / ### headings, > pull quotes,
  - lists, ![caption](https image) figures, **bold**, *italic*, [links](https or site pages), "Q:" interview lines).
  Tests: platform/tests/journal.test.mjs (9, incl. script/onerror/javascript:/data:/http images refused), in run-all.
- **journal.html / journal.js / journal.css**: list (lead piece large, grid cards, kind filter when >1 kind), piece
  view `journal.html?p=<id>` (kind · date, headline, standfirst, author + reading time, Share = phone share sheet or
  copy link, colour cover + credit, serif body 680px, "In this piece" artist chips, Listen = linked mixes with the
  shared player, More from the journal). Journal in every page menu. Artist profiles list "In the journal".
- **Editor Journal tab** (all staff roles): type, headline, author (defaults to your name), date, standfirst, cover +
  credit, writing box with Heading/B/I/Quote/List/Link/Q:/Add image (uploads to Supabase images, inserts on its own
  line with a caption)/Preview (same renderer), mix and artist picks, Published.
- Tests: API 19, relay 44, Icecast 28, journal 9, DB 26. Screenshots (local seed): list + piece at 1280 and 390,
  editor with preview. Live textures.co.ke/journal.html shows the "on their way" state (verified).
- Pushed: textures-site db6fab0, textures 7aa55b6. Not tried: real saves (needs 007), a real image upload in the
  writing box, Share on a phone.
- **2026-12-09 later:** user ran migration 007 (verified: 14 columns, RLS, 4 policies; anon sees no drafts and can't
  insert, checked with a temporary draft row, then deleted). Stereo 8 Dec original deleted from R2 after pointing
  the three 8 Dec broadcasts' recording_url at `textures-2026-12-08-mono.mp3` (nothing else referenced it). Editor
  centred: `.pane` max 980px with auto margins; tabs centred with auto margins on first/last (still scroll from
  the first on phones). Pushed (textures-site, textures).
- **Journal hidden until first publish (user, 2026-12-09):** menu links carry `class="nav-journal"`, hidden by
  site.css until `.on`; TexturesAPI.load() (public) adds `.on` when any published post exists. Every menu page calls
  load(), so the link appears everywhere on first publish with no deploy. journal.html still reachable by address
  ("on their way"). Editor Journal tab unchanged. Pushed textures-site 573a687, textures 1edc89d.
- **8 Dec cover + featured mix (2026-12-09):** cover = the night's Go live poster (show 2026-12-08), cropped square
  around the DJ (sips, offset 420), 1200 px, ~400 KB, at R2 `covers/textures-2026-12-08.jpg`; mixes.artwork set via
  SQL. Mixes page: the newest mix/track with a cover and audio leads as `.mfeat` (square colour cover | "Latest mix",
  big title, artists, date · length, 88 px round play button, Download, notes); stacked on phones. It's left out of
  the list below. `TexturesPlayer.feature()` in player.js. Verified on textures.co.ke (phone). Pushed textures-site
  a13ba59, textures 20c9571.

## 2026-12-09 (late afternoon): latest mix on the home page; Mixes page feature halved and tiles

- Home (`site/index.html`, `site.js`, `site.css`): a "Latest mix" block above About, using `TexturesPlayer.feature` (newest mix with cover + audio). Its play button plays through the live bar's single audio element, so live and a mix never overlap. The home version stays large.
- Mixes page: the featured mix is about half the height (cover column 1/4 width on desktop, 2:1 banner on phones, smaller type and button; `#feature` rules in `media.css`). Every other mix is now a square tile in a grid like the Gallery (`TexturesPlayer.tiles`, `.mtiles/.mtile`), sorted newest first by date; the cover fills the tile with title, artists, date and a round play button over a dark fade; no cover shows a small "Mix/Track" label on black.
- Verified: screenshots at 1280 and 390 with real data (home, Mixes) and with six sample mixes (tiles); tests 19/44/28/9/26 pass; pushed (textures-site 24ba8fc, textures 8e7b64f) and live on textures.co.ke.
- Not verified: on a real phone.

## 2026-12-09 (evening): home latest mix smaller, black and white, with a progress bar

- `site/site.css` `#latest` rules: cover column 1/3 on desktop, 2:1 banner on phones, smaller type and button; cover `grayscale(1)`.
- `site/site.js`: `.hprog` progress bar under the buttons, shown while the latest mix is loaded in the live bar's audio; times, tap/drag to seek (pointer capture), arrow keys ±30 s / ±5 min, ARIA slider. Mixes now pause and resume where they were (the bar's button and the mix button); the live stream still restarts at "now".
- Verified in screenshots at 1280/390 while playing (time advancing, total 3:35:46); tests pass; pushed (textures-site f037b3b, textures ad2ce2f). Not verified: seeking by hand on a phone.
- Housekeeping: the old `textures-radio` repo (3 Dec trial) archived on GitHub and its local copy binned.

## 2026-12-09 (evening): editor Overview tab, site numbers (migration 008), hourly listener peaks

- Housekeeping first (user): push2-traktor and ngome fixes pushed; data-moshing, PicoProjects, santuri-gear-photos and ZAHABU's code-of-conduct moved to ~/Documents/Archive; app caches cleared; old repos archived.
- `platform/supabase/migrations/008_stats.sql`: `site_stats(day, kind, key, count)` daily totals only (visit, view, play, download, ref, device, peak); `count_hit(kind, key)` for anon (adds one, can't read); staff read; `listener_peak(n)` service role only (greatest per Nairobi hour). setup-all.sql rebuilt 001–008. **The user must run 008 in the SQL editor**; until then counts fail silently and Overview shows a "run migration 008" note.
- `platform/web/textures-api.js`: `count()` (fire-and-forget, keepalive) and `stats(days)`; public pages count a view each, and once per browser per day (localStorage `textures.seen`) a visit, phone/computer and referrer site. Downloads counted by a click listener. Plays counted in player.js (mix), site.js (mix / live / off-air via the bar), live.js.
- Relay `notePeak()`: while on air, writes the hour's peak listeners only when an hour starts or its peak rises. Off-air listeners are on the hidden /standby mount and aren't visible in Icecast's public status, so they aren't counted. Deployed while off air; relay active.
- `site/admin.js` Overview tab (first tab, default): tiles (on air/listeners now, visitors today, 7-day visitors and plays with week-on-week change, best show peak), visitors per day (30-day bars), most visited pages, referrers, phone vs computer, most played (with downloads), live/off-air presses, listeners by hour on air, shows summary + last six, journal reads, content counts, privacy note.
- Verified: local editor with sample numbers at 1280 and 390; DB tests now 28 (008 twice; anon counts but can't read/insert/peak; staff read; peak keeps the max); all suites pass; pushed (textures-site 261dc0f, textures f20e8b5).
- Not verified: real counts in production (needs 008), a real show's hourly peaks.

## 2026-12-09 (night): keeping the numbers for funding applications

- User ran migration 008. Verified in production: an anonymous `count_hit` returns 204 and adds a row, anon can't read `site_stats`; the test row was deleted.
- Overview tab: **Funding report** opens a printable page (Print → Save as PDF): at a glance (visitors, pages, plays, downloads, shows, hours broadcast, most listeners, average peak, content counts, phone share), month by month, every live show, most played mixes, referrers, pages, and a "how these numbers are counted" method note. **Download numbers (CSV)** saves two files: every daily total and every show. `api.stats('all')` pages through everything.
- Server copy: `relay/export-stats.mjs` + `setup/textures-stats-export.{service,timer}` (daily 00:30 UTC) write `/var/lib/textures/reports/textures-daily-numbers.csv`, `textures-shows.csv` and `monthly/<YYYY-MM>-*.csv`. Installed and the timer is enabled; the first run failed with 403 because the service role had no SELECT on `site_stats` → **migration 009** (one grant; also added to 008) for the user to run. Then run `systemctl start textures-stats-export.service` to check.
- Verified: report and CSV with sample numbers in the local editor; tests pass (DB 28); pushed (textures-site 835c3ca, textures 4a2a608).
- 2026-12-09 later: user ran 009. Server copy run by hand: files written (`textures-daily-numbers.csv`, `textures-shows.csv`, `monthly/2026-12-*`); shows file has the three 8 Dec sessions (peaks 8, 6, 7). Next timer run 2026-12-10 00:30 UTC. End-to-end check: one load of textures.co.ke in the test browser added visit, view home, device computer, ref direct; those test counts were removed afterwards.

## 2026-12-09 (close): status set to working by the user

- **User decision: everything built so far is marked as working.** Untried-by-hand items (Go live channel fix on a real sound card, Journal save/upload/Share on a phone, home progress bar on a phone, hourly peaks from a real show) are no longer open items; fix them if a problem is reported.
- **Deferred until the client pays for email accounts:** authentication email (custom SMTP, sign-up confirmation, password reset), newsletters, anything else that sends email. Circle back then.
- Confirm email: **switched on by the user 2026-12-09.** (Earlier note:) the user asked for it back on. The Supabase MCP has no Auth-settings tool and there's no CLI login on this Mac, so the user switches it in the dashboard (Authentication → Sign In / Providers → Email → Confirm email). With Supabase's built-in mailer, confirmation emails only reach the project's team members' addresses and are heavily rate-limited, so new staff sign-ups may not get a link until custom SMTP is set up; the two existing admins are already confirmed and unaffected.
- Staff: the user's profile display name set to "Kimina" (profiles.display_name).

## 2026-12-09 (night): Cloudflare numbers on the Overview

- textures.co.ke is a Cloudflare zone in the Textures account (zone `8331108b3b8776462e87bac105a51327`, free plan); Cloudflare has data from 8 Dec 2026. The website is proxied; stream./relay. are DNS-only, so **Cloudflare counts the website only, not the radio stream**.
- **Migration 010_cloudflare_daily.sql** (table `cf_daily`: day, requests, page_views, uniques, bytes, cached, threats, countries jsonb; staff read, service_role writes, anon nothing). setup-all.sql has a 010 section. **The user runs it in the SQL editor.**
- **Hourly copy** `server/relay/cf-stats.mjs` + `setup/textures-cf-stats.{service,timer}` (installed and enabled on the server 2026-12-09; the relay was not restarted). First run with fewer than 30 saved days fetches the year Cloudflare keeps (~364 days), later runs the last 7. Needs `CF_ANALYTICS_TOKEN` in relay.env: **`setup/set-cloudflare-token.sh`** (run by the user in Terminal; hidden input over SSH; doesn't restart the relay; runs the copy once and prints the result). Without the token the job logs "No CF_ANALYTICS_TOKEN yet" and exits 0.
- Editor Overview: "Textures' own count" (visitors, pages, phones, plays, downloads, chart) and "Cloudflare · all traffic" (unique visitors per day added up, page views, requests, % from cache, data served, threats, chart) side by side (stacked under 860 px); Cloudflare countries card in the grid. Funding report: Cloudflare tiles, a Cloudflare column in month by month, "Where the audience is" countries table, method note. CSV: a third file `textures-cloudflare-<date>.csv`. API `cloudflare(days)` (empty on any error, so the page works before 010).
- Tests: new `tests/cf-stats.test.mjs` (4: no token, first run a year + saves + drops odd country codes + never prints keys, later runs a week, Cloudflare failure writes nothing); DB 30 (010 twice; anon refused; staff read; staff can't write). All suites pass. Rendered locally with real textures.co.ke Cloudflare days and sample site numbers at 1300 px. Pushed holding-site 00610cd, textures feaf9b4.
- 2026-12-09 21:2x EAT: user ran 010 and set the token (set-cloudflare-token.sh). Verified: token in relay.env, copy job saved 2 days (8 Dec: 283 unique / 454 page views / 3,018 requests; 9 Dec so far: 136 / 153 / 2,613, 22 threats), RLS on. Hourly timer keeps it current.

## 2026-12-12: count limits for the site numbers (migration 011, commit 6c37dbe)

- From the all-projects security check: anyone could call `count_hit` over and over and inflate the visits/plays/downloads in the funding report. Migration 011 gives each connection (`cf-connecting-ip`, falling back to the first `x-forwarded-for`) 500 counts and 50 visits per Nairobi day; extra calls do nothing. Only md5(address | day | salt) is kept in `hit_allowance` (RLS on, no grants; salt in `hit_salt`); earlier days are deleted. No address: counted as before.
- Verified: `node platform/tests/schema.test.mjs` 32 checks pass (new: limits, other connection unaffected, cf-connecting-ip preferred over a fake x-forwarded-for, tables unreadable by anon and staff).
- **To do (user):** run 011 in the Supabase SQL editor. Then check live: a few counts from one browser create rows in `hit_allowance`, and a fake `X-Forwarded-For` doesn't create extra rows.
