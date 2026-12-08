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
