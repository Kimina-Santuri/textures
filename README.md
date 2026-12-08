# Textures

Test site for Textures, a Tuesday radio collective in Nairobi: https://kimina-santuri.github.io/textures/ (noindex).

- `docs/`: the working site (black and white, live bar, schedule, mixes, artists, gallery) and the staff editor
  (`docs/admin.html`: staff sign up with their own email; an admin gives roles). Content lives in Supabase; the
  live stream and Go live run on the Textures radio server. Built by `scripts/prepare_github.py` from `site/` and
  `platform/web/` in the local project: edit those, not `docs/`.
- `docs/preview/`: the earlier five-design preview (its demo editor saves only in the visitor's browser).
- `platform/`: radio server, relay, Supabase migrations and tests. `holding-site/`: the textures.co.ke holding page.

`docs/config.js` holds public values only (the Supabase anon key is public by design; row-level security protects
the data). No service keys, passwords or commercial fonts are in this repo.
