# Textures

Radio site and platform for Textures, a Tuesday electronic and experimental music collective in Nairobi.
The live site is https://textures.co.ke (holding page, repo Kimina-Santuri/textures-site).

| Folder | What |
|---|---|
| `docs/` | Client design preview (GitHub Pages) |
| `platform/` | Website API, Go live, Supabase database, radio relay and server setup, tests |
| `holding-site/` | The textures.co.ke holding page |
| `notes/` | Project record, test-day runbook, streaming research and costs |

## Design preview

Five design directions for an electronic and experimental music collective in Nairobi.

Intended preview URL: https://kimina-santuri.github.io/textures/

GitHub Pages source: main branch, /docs. No build or runtime dependencies. .nojekyll disables Jekyll.

Home, Live room and Artists keep the selected design. Public-page navigation retains loaded audio.
No stream is connected. No audio autoplays. The demo editor saves only in each visitor's browser;
it does not publish edits to GitHub or share them with other viewers. Local audio is never uploaded.

All programme/roster information is illustrative. This is a design preview, not the production site.
The generated docs folder excludes local planning notes, absolute file paths and commercial/demo
font binaries. System font fallbacks are used where the local mockups use downloaded Futura fonts.
Space Grotesk is bundled with its OFL licence. No analytics or backend credentials.

Generated from the local Textures mockups; edit the source project rather than docs. The Pages URL
above is the intended address and is not a claim that deployment has completed.
