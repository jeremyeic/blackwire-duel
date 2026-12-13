#!/usr/bin/env python3
"""Build the standalone site from the single source file.
Writes the site next to this script (GitHub Pages serves the repo root): index.html, sw.js, manifest.webmanifest, icons, README.md.
The cache name in sw.js changes on every build so phones pick up new versions. Icons need Pillow."""
import hashlib, json, os, time
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src', 'blackwire.src.html')
OUT = ROOT

src = open(SRC, encoding='utf-8').read()
for name in ('ENGINE', 'PROTO', 'NET', 'UI'):
    assert f'/*@@{name}-BEGIN@@*/' in src and f'/*@@{name}-END@@*/' in src, f'missing {name} markers'
digest = hashlib.sha256(src.encode()).hexdigest()[:8]
version = os.environ.get('BW_VERSION') or time.strftime('%Y%m%d-%H%M') + '-' + digest
html = src.replace('@@VERSION@@', version)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)

LIB = 'https://cdn.jsdelivr.net/npm/ggwave@0.4.0/ggwave.js'
sw = f"""// Blackwire service worker. Pages: network first (so updates arrive), everything else: cache first.
const CACHE = 'blackwire-{version}';
const LIB = '{LIB}';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => {{
  e.waitUntil(caches.open(CACHE).then(async c => {{
    await c.addAll(CORE);
    try {{ const r = await fetch(LIB, {{mode: 'cors'}}); if (r.ok) await c.put(LIB, r); }} catch (_) {{}}
  }}).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', e => {{
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
}});
self.addEventListener('fetch', e => {{
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('ntfy.sh') || url.hostname.startsWith('game-relay.')) return;   // live relay and alerts: never cache
  if (req.mode === 'navigate') {{
    e.respondWith(fetch(req).then(r => {{ if (r.ok) {{ const copy = r.clone(); caches.open(CACHE).then(c => c.put('index.html', copy)); }} return r; }})
      .catch(() => caches.match('index.html', {{ignoreSearch: true}})));
    return;
  }}
  e.respondWith(caches.open(CACHE).then(async c => {{
    const hit = await c.match(req, {{ignoreSearch: url.origin === location.origin}});
    if (hit) return hit;
    try {{ const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }}
    catch (_) {{ return url.origin === location.origin ? c.match('index.html') : Response.error(); }}
  }}));
}});
"""
open(os.path.join(OUT, 'sw.js'), 'w').write(sw)

manifest = {
    "name": "Blackwire", "short_name": "Blackwire",
    "description": "A two-player cyberpunk card duel: the Syndicate guards its servers, the Ghost breaks in. One phone, two phones online, or by sound.",
    "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait",
    "background_color": "#0a0e18", "theme_color": "#0a0e18",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}
open(os.path.join(OUT, 'manifest.webmanifest'), 'w').write(json.dumps(manifest, indent=2) + '\n')

# Original icon: a cyan ghost mask over an amber firewall grid on near-black, with a neon glow.
def icon(size):
    S = 1024
    im = Image.new('RGB', (S, S), (10, 14, 24))
    d = ImageDraw.Draw(im)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=(int(10 + 17 * t), int(14 + 6 * t), int(24 + 46 * t)))
    for k in range(0, S, 64):  # faint grid
        d.line([(k, 0), (k, S)], fill=(22, 34, 58), width=2); d.line([(0, k), (S, k)], fill=(22, 34, 58), width=2)
    # amber firewall bricks in the lower third
    for row in range(3):
        y0 = int(S * (0.70 + row * 0.085)); off = 0 if row % 2 == 0 else 70
        for x in range(-140 + off, S, 140):
            d.rounded_rectangle([x + 8, y0, x + 132, y0 + int(S * 0.07)], radius=10, outline=(255, 182, 72), width=10)
    from PIL import ImageChops
    cx = S * 0.5
    def hood(dr, col, w, fill=None):
        # an original hooded figure with a glowing visor
        top, half = S * 0.14, S * 0.25
        dr.pieslice([cx - half, top, cx + half, top + 2 * half], 180, 360, fill=fill, outline=col, width=w)
        dr.polygon([(cx - half, top + half), (cx + half, top + half), (cx + half * 1.18, S * 0.70), (cx - half * 1.18, S * 0.70)], fill=fill)
        dr.line([(cx - half, top + half), (cx - half * 1.18, S * 0.70), (cx + half * 1.18, S * 0.70), (cx + half, top + half)], fill=col, width=w, joint='curve')
    def face(dr, col):
        fw = S * 0.15
        dr.rounded_rectangle([cx - fw, S * 0.30, cx + fw, S * 0.60], radius=int(S * 0.08), fill=(2, 10, 16), outline=col, width=8)
        dr.polygon([(cx - fw * 0.92, S * 0.41), (cx + fw * 0.92, S * 0.41), (cx + fw * 0.78, S * 0.47), (cx - fw * 0.78, S * 0.47)], fill=col)
    glow = Image.new('RGB', (S, S), (0, 0, 0)); g = ImageDraw.Draw(glow)
    hood(g, (62, 230, 255), 46); face(g, (62, 230, 255))
    glow = glow.filter(ImageFilter.GaussianBlur(28))
    im = ImageChops.add(im, glow)
    d = ImageDraw.Draw(im)
    hood(d, (159, 243, 255), 20, fill=(7, 24, 34)); face(d, (159, 243, 255))
    return im.resize((size, size), Image.LANCZOS)
for name, size in (('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180)):
    icon(size).save(os.path.join(OUT, name), optimize=True)

readme = f"""# Blackwire

A two-player cyberpunk card duel for phones. One player is the **Syndicate**, a corporation guarding secret
projects behind firewalls. The other is the **Ghost**, a hacker who breaks in to steal them. First to 7 points wins.
The Syndicate can also win by flatlining the Ghost with damage; the Ghost wins if the Syndicate runs out of cards.

**Play:** https://jeremyeic.github.io/blackwire-duel/

Blackwire is an original game (names, cards, text and art) in the asymmetric "corporation vs. hacker" card-game genre.

## Ways to play
- **One phone:** pass and play, with a pass-the-phone screen that hides each side's cards.
- **Two phones online:** one phone taps *Host online* and shares the 5-character code; the other taps *Join online*.
  Moves travel through the game relay, a small Cloudflare Worker (`relay/` in the Games folder). No accounts.
- **Two phones by sound:** *Host by sound* / *Join by sound*. Moves are sent as short chirps from speaker to
  microphone using [ggwave](https://github.com/ggerganov/ggwave). No internet needed. Ultrasonic by default (near-silent); audible modes if ultrasonic misses.
  When sound is on, a small ↻ button in the top bar re-chirps the last move.
- **Game check:** the Connection menu shows a 4-letter code for the current game state. Both phones should match.
- **Turn alerts:** turn on in Connection (or Options on the home screen), subscribe to the shown topic in the free
  [ntfy app](https://ntfy.sh), and the other phone pushes a notification when it passes the turn to you (not when you
  already have the game open in front of you). Tapping it reopens that game in the browser and catches up on every move.
- Switch modes anytime from the menu: internet or sound on/off, one phone (the other watches live) and back, or
  upgrade a pass-and-play game to two phones.

## How sync works
Both phones build the same game from a seed derived from the game code, then replay the same short move codes.
Each move message (at most 16 characters) carries the game code, the move number and a checksum of the
resulting state, so a phone that falls out of step shows a warning and can ask for a resend. A phone that opens
an online game asks the other for any moves it missed.

The relay (https://game-relay.jeremyeichhorn.workers.dev) keeps a game's moves for 30 days after its last one, with no
daily limit. Turn alerts still go through ntfy.sh, which allows about 250 a day per network. If the phones ever
disagree, tap *Resend everything* in the Connection menu.

## Development
Everything lives in one file, `src/blackwire.src.html`, split into marked sections
(`/*@@ENGINE-BEGIN@@*/` ... `/*@@UI-END@@*/`). `python3 build.py` (needs Pillow) writes the site files next to it.
Tests: `python3 tests/run_engine.py` (rules engine, macOS jsc) and `tests/e2e.py` (Playwright, two simulated phones).

Build: {version}
"""
open(os.path.join(OUT, 'README.md'), 'w').write(readme)
print('built', version, {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT)) if os.path.isfile(os.path.join(OUT, f))})
