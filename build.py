#!/usr/bin/env python3
"""Build the standalone site from the files in src/.
Writes the site next to this script (GitHub Pages serves the repo root): index.html, sw.js, manifest.webmanifest, icons, README.md.
The cache name in sw.js changes on every build so phones pick up new versions. Icons need Pillow."""
import hashlib, json, os, re, time
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src', 'blackwire.src.html')
OUT = ROOT

src = open(SRC, encoding='utf-8').read()
for name in ('ENGINE', 'PROTO', 'NET', 'UI'):
    assert f'/*@@{name}-BEGIN@@*/' in src and f'/*@@{name}-END@@*/' in src, f'missing {name} markers'

# Fold the files in src/ into the one page (the iPhone app copies index.html alone, so nothing may stay outside it).
def include(m):
    text = open(os.path.join(ROOT, 'src', m.group(1)), encoding='utf-8').read()
    assert '</script' not in text.lower(), m.group(1)
    return text
src = re.sub(r'/\*@@INCLUDE ([\w.-]+)@@\*/', include, src)

# three.js ships as a module; turn its export list into one global, THREE, so the page needs no module loading.
three = open(os.path.join(ROOT, 'src', 'vendor', 'three.module.min.js'), encoding='utf-8').read()
m = re.search(r'export\{([^}]*)\};?\s*$', three)
names = [n.strip().split(' as ') for n in m.group(1).split(',') if n.strip()]
three = "(function(){'use strict';" + three[:m.start()] + '\nself.THREE={' + ','.join(f'{n[-1]}:{n[0]}' for n in names) + '};})();'
assert '</script' not in three.lower()
digest = hashlib.sha256((src + three).encode()).hexdigest()[:8]
version = os.environ.get('BW_VERSION') or time.strftime('%Y%m%d-%H%M') + '-' + digest
html = src.replace('@@VERSION@@', version).replace('/*@@THREE@@*/', three)
assert '/*@@INCLUDE' not in html and '/*@@THREE' not in html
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
    "description": "A night heist in a card duel: the Syndicate guards its servers, the Ghost breaks in. Alone, on one phone, on two phones online, or by sound.",
    "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any",
    "background_color": "#0a0a0c", "theme_color": "#0a0a0c",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}
open(os.path.join(OUT, 'manifest.webmanifest'), 'w').write(json.dumps(manifest, indent=2) + '\n')

# The icon is a picture of the game's own city (src/icon.png, 1024 px); this only makes the sizes.
art = Image.open(os.path.join(ROOT, 'src', 'icon.png')).convert('RGB')
def icon(size):
    return art.resize((size, size), Image.LANCZOS)
for name, size in (('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180)):
    icon(size).save(os.path.join(OUT, name), optimize=True)

readme = f"""# Blackwire

A two-player cyberpunk card duel for phones. One player is the **Syndicate**, a corporation guarding secret
projects behind firewalls. The other is the **Ghost**, a hacker who breaks in to steal them. First to 7 points wins.
The Syndicate can also win by flatlining the Ghost with damage; the Ghost wins if the Syndicate runs out of cards.

**Play:** https://jeremyeic.github.io/blackwire-duel/

Blackwire is a fan-made game in the asymmetric "corporation vs. hacker" card-game genre, with its own art, rules text and two decks.

## Cards
*Cards* on the home screen picks what the next game is played with:
- **Blackwire's own decks**, the ones it started with.
- **System Gateway**, the starter set by [Null Signal Games](https://nullsignal.games) for their continuation of Netrunner: two
  starter decks, and three expansions to switch on or off: *booster packs*, *the rest of the set* and *characters* with their powers.
- **Elevation**, a later set from the same makers: eleven ready-made decks, six for the Syndicate and five for the Ghost.

The System Gateway and Elevation card names and effects are Null Signal Games' work. This is an unofficial fan project: Null Signal Games
didn't make, check or approve it. None of their art, card frames, logos or rules wording is used; the pictures and the text
here are this game's own. A few steps are simplified to suit a phone, so the printed rules are the real ones.

The table is a 3D city at night: every server is a tower with a wire running into it, firewalls are gates on the wire,
and a run flies you down it. Drag cards onto the board and pull the wire from *Run* to a server, or tap instead.

New to the game? *Explain everything* tells you what each action does, and what is going on at every step of a run. It costs no extra
touches, and it never picks or plays anything for you. To read about an action first, touch *What can I do?* on the board. It is on
until you switch it off in the settings.

## Ways to play
- **Lessons:** two short played-through lessons, one for each side.
- **Against the computer:** three levels, as either side. It only knows what a player in its seat would know.
- **One phone:** pass and play, with a pass-the-phone screen that hides each side's cards.
- **Two phones online:** one phone taps *Host online* and shares the 5-character code; the other taps *Join online*.
- **A spare device as the table:** *Use this device as the table* shows the city to both players without hands or face-down cards, and the player to move can play on it.
  Moves travel through the game relay, a small Cloudflare Worker (`relay/` in the Games folder). No accounts.
- **Two phones by sound:** *By sound* on the home screen. Moves are sent as short chirps from speaker to
  microphone using [ggwave](https://github.com/ggerganov/ggwave). No internet needed. Ultrasonic by default (near-silent); audible modes if ultrasonic misses.
  When sound is on, a small button in the top bar re-chirps the last move.
- **Game check:** the Connection menu shows a 4-letter code for the current game state. Both phones should match.
- **Turn alerts:** turn on in Connection or Settings, subscribe to the shown topic in the free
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
`python3 build.py` (needs Pillow) folds everything in `src/` into the single page `index.html`:

| File | What it holds |
| --- | --- |
| `src/blackwire.src.html` | page frame, rules engine, move codes, internet, sound and nearby links (marked sections) |
| `src/world.js` | the 3D city: towers, gates, runs, weather, camera (three.js, in `src/vendor`) |
| `src/art.js` | card pictures, drawn in code |
| `src/sfx.js` | sound effects and music, made in code |
| `src/ai.js` | the computer player |
| `src/coach.js` | the suggestions: what to do now, why, and the rest of the turn |
| `src/gateway.js` | the System Gateway cards and their rules |
| `src/guide.js`, `src/deep.js` | the rules and the pages of the cards, and the texts of *Explain everything* |
| `src/uig.js` | the Cards menu, choices and playback for those cards |
| `src/ai2.js` | the computer player for those cards |
| `src/art2a.js`, `src/art2b.js` | their pictures, drawn in code |
| `src/ui1.js` to `src/ui5.js` | state and camera, drawing, playback, sheets and dragging, saved games and links |
| `src/style.css`, `src/icon.png` | looks, app icon |

Tests: `python3 tests/run_engine.py` (rules, macOS jsc), `python3 tests/run_ai.py` (the computer player) and
`python3 tests/e2e.py` (Playwright and Chrome: two simulated phones, played by taps and drags through `tests/ui.py`).
For the System Gateway cards: `tests/run_gateway.py` (random games, and every card against its rules), `tests/run_ai2.py` and `tests/e2e_gateway.py`.
For the suggestions: `tests/run_coach.py` (whole games that follow them) and `tests/coachui.py` (on the screen).
For *Explain everything*: `tests/deep.py`. The other browser tests play with it off, or with it on when `DEEP=1` is in the environment.

Build: {version}
"""
open(os.path.join(OUT, 'README.md'), 'w').write(readme)
print('built', version, {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT)) if os.path.isfile(os.path.join(OUT, f))})
