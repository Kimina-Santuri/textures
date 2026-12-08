# GitHub client preview

The user authorised publishing this preview to their GitHub on 2026-12-02. This is an exception to
the local-only rule for this project preview, not authorisation to deploy a backend or streaming server.

## Current state

Clean local repository: `github-preview/`, branch `main`, Pages source `docs/`.
Intended GitHub repository: `Kimina-Santuri/textures` (public, for free GitHub Pages).
Intended URL: https://kimina-santuri.github.io/textures/
**Published 2026-12-02** (repo created, main pushed, Pages main:/docs enabled, live build verified).
To update: edit mockups/, then double-click Publish Textures.command (it regenerates docs/, commits,
pushes and waits for the new build).

## Publish from this Mac

Double-click **Publish Textures.command** in this folder. It prepares the clean public files,
checks/signs into GitHub if needed, selects Kimina-Santuri, commits the generated preview, creates the
repository, pushes main, enables Pages at main:/docs, and waits for the deployed build fingerprint.
It opens the preview only after the matching build.json is reachable. If Pages takes longer than
three minutes, it reports the URL/settings without claiming success. The same command updates later
versions. An unrelated existing textures repository is not silently adopted or overwritten.

Requires the installed `gh`, `git`, `python3`, and normal network access. No paid services or custom
DNS are required. The website is public; no search-indexing is requested (noindex + robots.txt).

## Files and content

Authoritative design source remains `mockups/`. `scripts/prepare_github.py` regenerates only
`github-preview/docs/` and the preview repo's README/AGENTS/.gitignore; edit source, not generated docs.
Planning/research, absolute local paths, local launcher, tests, browser drafts/audio, commercial/demo
font binaries and secrets are excluded. The source images are unchanged. Space Grotesk is bundled
with its SIL OFL licence. Downloaded Futura binaries are replaced by system-family fallbacks in the
public copy; other devices may therefore differ slightly in typography from the local mockups.

This is a design preview with example programming/roster. No live stream or shared CMS is connected.
The demo editor changes only the visitor's own browser; it does not publish to GitHub or other viewers.
No actual audio is uploaded. No analytics, third-party scripts or generated images.

## Validation

239 DOM/content checks pass on both local and public copies. The same harness accepts
TEXTURES_SITE_ROOT pointing at the public docs directory. HTML/CSS references and allowed fonts
verified. Shell publisher syntax checked. build.json fingerprints the public tree for verification.
Real GitHub auth/repository/Pages operations, deployment, browser/phone rendering and native audio
remain unverified because GitHub cannot be reached from this agent session.

GitHub documentation: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
Space Grotesk licence: https://github.com/floriankarsten/space-grotesk/blob/master/OFL.txt
