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
DOCS = REPO / 'docs'
PUBLIC = DOCS / 'preview'   # 2026-12-08: the five-design preview moved to /preview/; the working site is at the root.
SITE = PROJECT / 'site'
WEB = PROJECT / 'platform' / 'web'
REPO.mkdir(exist_ok=True)
if DOCS.exists():
    shutil.rmtree(DOCS)  # Generated output only; authoritative sources live in mockups/, site/ and platform/web/.
PUBLIC.mkdir(parents=True)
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
# The working site (site/ + the platform's website scripts) at the root of the Pages site.
for source in SITE.rglob('*'):
    if source.is_file() and source.name != '.DS_Store':
        target = DOCS / source.relative_to(SITE)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
for name in ('textures-api.js', 'go-live.js'):
    shutil.copy2(WEB / name, DOCS / name)
(DOCS / '.nojekyll').touch()
(DOCS / 'robots.txt').write_text('User-agent: *\nDisallow: /\n')
digest = hashlib.sha256()
for p in sorted(PUBLIC.rglob('*')):
    if p.is_file():
        digest.update(str(p.relative_to(PUBLIC)).encode())
        digest.update(p.read_bytes())
(PUBLIC / 'build.json').write_text(json.dumps({'build': digest.hexdigest(), 'preview': 'Textures'}, indent=2) + '\n')
# The editor at /admin/ (both on GitHub and on the domain); assets resolve from the site root (../).
def write_admin(admin):
    if admin.exists():
        shutil.rmtree(admin)
    (admin / 'fonts').mkdir(parents=True)
    shutil.copy2(SITE / 'fonts' / 'SpaceGrotesk-Bold.ttf', admin / 'fonts' / 'SpaceGrotesk-Bold.ttf')
    for name in ('site.css', 'admin.css', 'admin.js'):
        shutil.copy2(SITE / name, admin / name)
    for name in ('textures-api.js', 'go-live.js'):
        shutil.copy2(WEB / name, admin / name)
    (admin / 'index.html').write_text((SITE / 'admin.html').read_text().replace('<a class="wordmark" href="./">', '<a class="wordmark" href="../">'))
    (admin / 'config.js').write_text((SITE / 'config.js').read_text().replace("  timezone:", "  assetBase: '../',\n  timezone:", 1))
write_admin(DOCS / 'admin')
# The editor lives at /admin/; the old /admin.html address just forwards there.
(DOCS / 'admin.html').write_text('<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Textures · Staff</title><meta http-equiv="refresh" content="0; url=admin/"><a href="admin/">Staff sign in</a>\n')

# 2026-12-08: textures.co.ke serves the full site (user's choice), published from holding-site/ to
# Kimina-Santuri/textures-site. Keep its CNAME, .nojekyll and git folder; replace everything else.
DOMAIN_SITE = PROJECT / 'holding-site'
for item in DOMAIN_SITE.iterdir():
    if item.name in ('.git', 'CNAME', '.nojekyll'):
        continue
    shutil.rmtree(item) if item.is_dir() else item.unlink()
for source in DOCS.rglob('*'):
    rel = source.relative_to(DOCS)
    if source.is_file() and rel.parts[0] != 'preview' and source.name != '.DS_Store':
        target = DOMAIN_SITE / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
# Version tags on scripts and styles (?v=<content hash>): Cloudflare and phones keep these files for hours, so
# without a tag a new page can run with an old script (2026-12-08: that broke the photos and the live bar).
def tag_assets(root, skip=()):
    for page in root.rglob('*.html'):
        if any(part in skip for part in page.relative_to(root).parts):
            continue
        html = page.read_text()
        def tag(m):
            target = page.parent / m.group(2)
            if not target.exists():
                return m.group(0)
            v = hashlib.sha256(target.read_bytes()).hexdigest()[:10]
            return f'{m.group(1)}{m.group(2)}?v={v}"'
        html = re.sub(r'((?:src|href)=")([\w./-]+\.(?:js|css))"', tag, html)
        page.write_text(html)
# 2026-12-08: the five-design preview is no longer published (it held the old archive photos). It is still built
# above from mockups/ for the local record, then removed from docs/ here.
shutil.rmtree(PUBLIC, ignore_errors=True)
tag_assets(DOCS, skip=('preview',))
tag_assets(DOMAIN_SITE)
print('Built docs/ (site + admin/), docs/preview/ (five designs) and holding-site/ (the same site for textures.co.ke).')
