#!/usr/bin/env python3
"""Create a clean, reproducible Pages repository without publishing local notes."""
from pathlib import Path
import hashlib
import json
import re
import shutil

PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / 'mockups'
REPO = PROJECT / 'github-preview'
PUBLIC = REPO / 'docs'
REPO.mkdir(exist_ok=True)
if PUBLIC.exists():
    shutil.rmtree(PUBLIC)  # Generated output only; authoritative sources live in mockups/.
PUBLIC.mkdir()
for pattern in ('*.html', '*.css', '*.js'):
    for source in SOURCE.glob(pattern):
        shutil.copy2(source, PUBLIC / source.name)
assets = PUBLIC / 'assets'
assets.mkdir()
for source in (SOURCE / 'assets').iterdir():
    if source.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp'):
        shutil.copy2(source, assets / source.name)
# Gallery photographs (web-sized copies and thumbnails).
(assets / 'gallery').mkdir()
for source in (SOURCE / 'assets' / 'gallery').glob('*.jpg'):
    shutil.copy2(source, assets / 'gallery' / source.name)
fonts = assets / 'fonts'
fonts.mkdir()
shutil.copy2(SOURCE / 'assets/fonts/SpaceGrotesk-Bold.ttf', fonts / 'SpaceGrotesk-Bold.ttf')
license_text = (SOURCE / 'assets/fonts/JetBrainsMono-OFL.txt').read_text()
license_text = license_text.replace('Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)', 'Copyright 2020 The Space Grotesk Project Authors (https://github.com/floriankarsten/space-grotesk)', 1)
(fonts / 'SpaceGrotesk-OFL.txt').write_text(license_text)
# Keep commercial/demo fonts local. System font fallbacks retain the intended character.
p = PUBLIC / 'typography.css'
css = p.read_text()
css = re.sub(r'@font-face\{[^{}]*\}', lambda m: m.group() if "font-family:'Textures Space'" in m.group() else '', css)
css = css.replace("'Textures Futura Heavy'", "'Textures Space'").replace("'Textures Futura Condensed'", "'Arial Narrow'").replace("'Textures Futura'", "Futura")
p.write_text(css)
for p in PUBLIC.glob('*.html'):
    html = p.read_text().replace('</head>', '  <meta name="robots" content="noindex,nofollow">\n</head>')
    html = html.replace('/ local design studies', '/ design preview').replace('Try the CMS', 'Demo editor')
    p.write_text(html)
(PUBLIC / '.nojekyll').touch()
(PUBLIC / 'robots.txt').write_text('User-agent: *\nDisallow: /\n')
(assets / 'CREDITS.md').write_text('''# Preview assets

Existing Kimina website archive images (posters, and event photographs in gallery/) and the supplied founder album cover are used as design placeholders. Names, dates and affiliations are illustrative. Images keep their original colours; two were resized for phones and one had a stray carousel arrow removed. Final artist credits and programming await confirmation.

Space Grotesk Bold: copyright 2020 The Space Grotesk Project Authors, SIL Open Font License 1.1; see fonts/SpaceGrotesk-OFL.txt. Project: https://github.com/floriankarsten/space-grotesk

Other text requests system fonts. Local commercial/demo font binaries are excluded.
''')
(REPO / 'README.md').write_text('''# Textures design preview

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
''')
(REPO / 'AGENTS.md').write_text('''# Textures GitHub preview

Generated client design preview. Authoritative source and full handover are in the local Textures project.
Keep this repo limited to docs/, README.md, AGENTS.md and .gitignore. Never add local planning notes,
credentials, browser storage or downloaded commercial/demo fonts. Images remain unfiltered.
Pages publishes main:/docs. No production stream or shared CMS. Only commit/push when authorised.
''')
(REPO / '.gitignore').write_text('.DS_Store\n.env*\n.claude/\nnode_modules/\n__pycache__/\n')
digest = hashlib.sha256()
for p in sorted(PUBLIC.rglob('*')):
    if p.is_file():
        digest.update(str(p.relative_to(PUBLIC)).encode())
        digest.update(p.read_bytes())
(PUBLIC / 'build.json').write_text(json.dumps({'build': digest.hexdigest(), 'preview': 'Textures'}, indent=2) + '\n')
print(f'Prepared {REPO} (Pages source: docs/)')
