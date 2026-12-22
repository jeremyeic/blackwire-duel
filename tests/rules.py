#!/usr/bin/env python3
"""The rules screen: the short rules, the full guide, and the page about each card.
Run: <venv>/bin/python tests/rules.py [--only words,sums,cards,place,layout,bar] [--dump DIR]      LIVE=<address> checks the live page"""
import argparse, os, sys, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); LIVE = os.environ.get('LIVE'); bad = []
class H(SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(s, *a): pass
def check(name, ok, more=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else f'  {str(more)[:700]}'), flush=True)
    if not ok: bad.append(name)
SETS = [None, '', 'b', 'm', 'c', 'bm', 'bc', 'mc', 'bmc']                     # None: Blackwire's own decks; the rest: which expansions are on
SIZES = {'phone': (390, 844), 'se': (375, 667), 'mini': (320, 568), 'sideways': (844, 390), 'tablet': (820, 1180)}
def page(b, set=None, size='phone'):
    w, h = SIZES[size]; c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); pg = c.new_page(); pg.errs = []; pg.set_default_timeout(8000)
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.add_init_script("if(!localStorage.getItem('blackwire.prefs')) localStorage.setItem('blackwire.prefs', JSON.stringify(%s))" % ('{gfx:1,coach:false,fast:true,gw:false}' if set is None else "{gfx:1,coach:false,fast:true,gw:true,exp:'%s'}" % set))
    pg.goto(URL); pg.wait_for_function('() => window.__BW && document.querySelector("[data-act=rules]")'); return pg
def rules(pg, by='#home [data-act=rules]'): pg.click(by); pg.wait_for_selector('.sheet #r-guide', state='attached'); pg.wait_for_timeout(320)
OPEN = "() => document.querySelectorAll('.sheet details').forEach(d => { d.open = true; })"
name = lambda s: 'own decks' if s is None else 'Gateway' + (' +' + s if s else '')

def words(b, dump):
    """what's written: nothing half-made, the right sections for the cards in play, and the short rules first"""
    for s in SETS:
        pg = page(b, s); rules(pg); pg.evaluate(OPEN); t = pg.evaluate("() => document.querySelector('.sheet').innerText"); h = pg.evaluate("() => [...document.querySelectorAll('.sheet summary')].map(x => x.textContent)")
        odd = [w for w in ('undefined', 'NaN', '{', '}', '[object', ' .', ' ,', '..', 'null', ' and .') if w in t]
        check(f'words {name(s)}: nothing half-made', not odd and not pg.errs, (odd, pg.errs))
        check(f'words {name(s)}: short rules, then the guide, then the cards', h.index('Winning') == 0 and h.index('A run, step by step') < h.index('What the game is about') < h.index('Syndicate cards') < h.index('Symbols') if s is None else h.index('Winning') == 0 and h.index('End of a turn') < h.index('What the game is about') < h.index('Syndicate cards') < h.index('If you know Netrunner'), h)
        e = s or ''; want = {'Viruses': s is not None and ('b' in e or 'm' in e), 'Upgrades': s is not None, 'Characters': 'c' in e}
        check(f'words {name(s)}: sections fit the cards in play', all((k in h) == v for k, v in want.items()), h)
        if dump:
            os.makedirs(dump, exist_ok=True); open(os.path.join(dump, 'guide-' + ('own' if s is None else 'gw-s' + s) + '.txt'), 'w').write(t)
        pg.context.close()
def sums(b, dump):
    """every price in the guide is what the rules engine would charge; every card has its own text"""
    pg = page(b)
    r = pg.evaluate("""() => { const X = __BW, E = X.E, SG = E.SG, {NOTES, WHONOTES, breakSum} = X.guide, out = {bad: [], n: 0}, ids = Object.keys(E.C), u = id => E.UID.indexOf(id);
      out.missing = ids.filter(i => !NOTES[i] || !NOTES[i][0] || !NOTES[i][1]).concat(Object.keys(SG.WHO).filter(i => !WHONOTES[i] || !WHONOTES[i][1])); out.extra = Object.keys(NOTES).filter(i => !E.C[i]).concat(Object.keys(WHONOTES).filter(i => !SG.WHO[i]));
      const F = ids.filter(i => E.C[i].k === 'fw'), B = ids.filter(i => E.C[i].brk), same = (a, b, t) => { out.n++; if ((a && a.cost) !== b && !(a === null && b === null)) out.bad.push([t, a && a.cost, b]); };
      for (const b of B) for (const f of F) { if (!!E.C[b].g !== !!E.C[f].g) continue; const all = E.C[f].subs.length;
        if (!E.C[b].g) { for (let n = 1; n <= all; n++) same(breakSum(b, f, {lines: n}), E.breakCost({set: null}, u(b), u(f), n), b + f + n); continue; }
        for (const site of [0, 1]) for (const adv of [0, 3]) for (const more of [0, 2]) for (const ok of [false, true]) for (let n = 1; n <= all; n++) {
          const S = SG.newGame({gid: 'abcde', set: 'sbm'}), I = {u: u(f), rez: true, arm: true, prog: adv, t: 0}; S.flags.ok = ok; S.sites = [{no: 1, ice: site ? [I] : [], ups: [], root: null}]; if (!site) S.srv.R = [I];
          S.B.rig = [b, ...B.filter(x => E.C[x].g && x !== b).slice(0, more)].map(x => ({u: u(x), cred: 0, vir: 0, t: 0, host: null}));
          const str = E.C[f].str + (f === 'palisade' && site ? 2 : 0) + (f === 'pharos' && adv ? 5 : 0); same(breakSum(b, f, {str, lines: n, n: 1 + more, ok}), SG.breakCost(S, u(b), u(f), n), [b, f, site, adv, more, ok, n].join()); } }
      return out; }""")
    check('sums: every card and character has a text', not r['missing'] and not r['extra'], (r['missing'], r['extra'])); check(f'sums: {r["n"]} prices match the rules engine', not r['bad'] and r['n'] > 500, r['bad'][:6])
    if dump:
        t = pg.evaluate("() => { const E = __BW.E, {NOTES, WHONOTES} = __BW.guide, nm = t => t.replace(/\\{(\\w+)(\\|[^}]*)?\\}/g, (m, i) => (E.C[i] || E.SG.WHO[i]).n), row = (n, c, id) => `## ${c.n} [${id}]\\nHOW: ${nm(n[0])}\\nUSE: ${nm(n[1])}\\nAGAINST: ${nm(n[2] || '-')}\\n`; return [0, 1].map(g => Object.keys(NOTES).filter(i => !!E.C[i].g === !!g).map(i => row(NOTES[i], E.C[i], i)).join('\\n')).concat(Object.keys(WHONOTES).map(i => row(WHONOTES[i], E.SG.WHO[i], i)).join('\\n')); }")
        for f, x in zip(('cards-own', 'cards-gw', 'cards-characters'), t): open(os.path.join(dump, f + '.txt'), 'w').write(x)
    pg.context.close()
def cards(b, dump):
    """every card name and every card picture in the rules opens that card's page"""
    for s in (None, '', 'bmc'):
        pg = page(b, s); rules(pg); pg.evaluate(OPEN)
        r = pg.evaluate("""() => { const q = () => [...document.querySelectorAll('.sheet [data-act=cardref]')], E = __BW.E, n = q().length, seen = {}, bad = []; let names = 0;
          for (let i = 0; i < n; i++) { const el = q()[i], id = el.dataset.who || E.UID[+el.dataset.u], c = E.SG.WHO[id] || E.C[id], word = el.classList.contains('cl') ? el.textContent : null; if (word) names++; if (word && word !== c.n && word !== 'card name') bad.push(['name', word, id]);
            if (seen[id]) continue; seen[id] = 1; el.click(); const a = document.querySelector('.sheet.about'), t = a && a.innerText || ''; if (!a || a.querySelector('h2').textContent !== c.n || !t.includes('How it works') || t.length < 200 || /undefined|NaN|[{}]/.test(t)) bad.push(['page', id, t.slice(0, 80)]);
            const x = document.querySelector('.sheet.about [data-act=close]'); if (x) x.click(); if (!document.querySelector('.sheet #r-guide')) { bad.push(['back', id]); break; } }
          return {n, names, pages: Object.keys(seen).length, bad}; }""")
        want = pg.evaluate("g => g ? Object.keys(__BW.E.SG.C).length + Object.keys(__BW.E.SG.WHO).length : Object.keys(__BW.E.C0).length", s is not None)
        check(f'cards {name(s)}: {r["n"]} things to tap ({r["names"]} names in the text), {r["pages"]} card pages', not r['bad'] and not pg.errs and r['pages'] == want, (want, r['bad'][:6], pg.errs)); pg.context.close()
def place(b, dump):
    """a real tap on a card, then back: the same spot, the same parts open. From the home screen, in a game, and over the pass-the-phone screen."""
    at = lambda pg: pg.evaluate("() => { const s = document.querySelector('.sheet'); return [Math.round(s.scrollTop), [...s.querySelectorAll('details')].map((d, i) => d.open ? i : -1).filter(i => i >= 0)]; }")
    def there_and_back(pg, what):
        d = pg.locator('.sheet details.gd', has=pg.locator('summary', has_text='Advancing and scoring')); d.locator('summary').click(); a = d.locator('.cl').nth(2); a.scroll_into_view_if_needed(); pg.wait_for_timeout(150)
        was, w = at(pg), a.text_content(); a.tap(); pg.wait_for_selector('.sheet.about'); t = pg.locator('.about h2').text_content(); other = pg.locator('.about .cl')
        if other.count(): other.first.tap(); pg.wait_for_timeout(200)                     # a card named on the card's page: one tap back still returns to the rules
        pg.locator('.about [data-act=close].main').tap(); pg.wait_for_timeout(250); now = at(pg)
        check(f'place {what}: "{w}" opens, and closing it returns to the same spot', t == w and now == was and was[0] > 100 and not pg.errs, (w, t, was, now, pg.errs))
        d = pg.locator('.sheet details', has=pg.locator('summary', has_text='Ghost cards')); d.locator('summary').click(); c = d.locator('.card').last; c.scroll_into_view_if_needed(); was = at(pg); c.tap(); pg.wait_for_selector('.sheet.about'); pg.locator('.about .x').tap(); pg.wait_for_timeout(200)
        check(f'place {what}: the same for a card picture', at(pg) == was and not pg.errs, (was, at(pg), pg.errs)); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    for s in (None, 'bmc'):
        pg = page(b, s); rules(pg); there_and_back(pg, f'{name(s)}, home screen')
        pg.click('[data-act=local]'); pg.wait_for_selector('[data-act=gateok]'); pg.evaluate("() => document.querySelector('[data-act=menu]').click()"); rules(pg, '.sheet [data-act=rules]'); there_and_back(pg, f'{name(s)}, over the pass-the-phone screen')
        check(f'place {name(s)}: the pass-the-phone screen is still there after', pg.locator('[data-act=gateok]').count() == 1)
        pg.click('[data-act=gateok]'); pg.wait_for_timeout(300); rules(pg, '#top [data-act=rules]'); there_and_back(pg, f'{name(s)}, in a game, from the book in the top bar')
        pg.click('[data-act=menu]'); pg.click('.sheet [data-act=home]'); pg.wait_for_timeout(300); pg.evaluate("g => { __BW.prefs.gw = !g; __BW.prefs.exp = ''; }", s is not None); rules(pg)
        check(f'place {name(s)}: back home, the rules follow the cards chosen now', ('System Gateway cards' in pg.locator('.sheet').inner_text()) == (s is None))
        pg.evaluate("() => document.querySelector('.sheet .cl.demo').focus()"); pg.keyboard.press('Enter'); check(f'place {name(s)}: a card name also opens with the keyboard', pg.locator('.sheet.about').count() == 1); pg.context.close()
def layout(b, dump):
    """nothing sticks out sideways, and the bar on top gets you to each part"""
    WIDE = "() => { const s = document.querySelector('.sheet'), R = s.getBoundingClientRect().right + .5, o = []; if (s.scrollWidth > s.clientWidth) o.push('scrolls sideways'); s.querySelectorAll('*').forEach(e => { if (e.getBoundingClientRect().right > R && !e.closest('svg')) o.push(e.className + ': ' + e.textContent.slice(0, 40)); }); return o.slice(0, 5); }"
    for z in SIZES:
        for s in (None, 'bmc'):
            pg = page(b, s, z); rules(pg); pg.evaluate(OPEN); w = pg.evaluate(WIDE); check(f'layout {z}, {name(s)}: the rules fit', not w, w); pg.evaluate("() => document.querySelectorAll('.sheet details').forEach(d => { d.open = false; })")
            r = pg.evaluate("([wide, s]) => { const f = eval(wide), E = __BW.E, bad = [], b = document.createElement('button'); b.dataset.act = 'cardref'; const L = Object.keys(E.C).filter(i => !!E.C[i].g === s).concat(s ? Object.keys(E.SG.WHO) : []); for (const id of L) { delete b.dataset.who; delete b.dataset.u; if (E.SG.WHO[id]) b.dataset.who = id; else b.dataset.u = E.UID.indexOf(id); document.querySelector('.sheet').appendChild(b); b.click(); const o = f(); if (o.length) bad.push([id, o]); document.querySelector('.about .x').click(); } return bad; }", [WIDE, s is not None]); check(f'layout {z}, {name(s)}: every card page fits', not r, r[:3])
            miss = []
            for t, i in (('Cards', 'r-cards'), ('More', 'r-look'), ('Guide', 'r-guide')):
                pg.locator('.rj button', has_text=t).tap(); pg.wait_for_timeout(750); y = pg.evaluate("i => { const s = document.querySelector('.sheet'), a = document.getElementById(i).getBoundingClientRect(), n = document.querySelector('.rj').getBoundingClientRect(); return [a.top - n.bottom, s.scrollHeight - s.clientHeight - s.scrollTop]; }", i)
                if not (-2 <= y[0] <= 40 or y[1] < 8): miss.append((t, y))
            pg.locator('.rj button', has_text='Short').tap(); pg.wait_for_timeout(750); top = pg.evaluate("() => document.querySelector('.sheet').scrollTop"); check(f'layout {z}, {name(s)}: the bar jumps to each part', not miss and top < 2, (miss, top)); pg.context.close()
def bar(b, dump):
    """the book in the top bar: on the right, big enough to tap, nothing under or over it, and the rest of the bar still fits"""
    for z in list(SIZES) + ['old']:
        SIZES.setdefault('old', (375, 560))
        for s in (None, 'bmc'):
            pg = page(b, s, z); pg.click('[data-act=local]'); pg.wait_for_selector('[data-act=gateok]'); pg.click('[data-act=gateok]'); pg.wait_for_timeout(500)
            r = pg.evaluate("""() => { const q = document.querySelector('#top .rb'), a = q.getBoundingClientRect(), hit = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2), g = document.querySelector('#g').getBoundingClientRect(), o = []; document.querySelectorAll('#top .ib, #top .syncw, #rival .who > *').forEach(e => { if (e === q) return; const c = e.getBoundingClientRect(); if (c.width && c.right > a.left + .5 && c.left < a.right && c.bottom > a.top && c.top < a.bottom) o.push(e.className); if (c.right > g.right + .5) o.push('off ' + e.className); });
              const nm = document.querySelector('#rival .nm'); return {w: a.width, h: a.height, right: innerWidth - a.right, hit: !!hit && q.contains(hit), over: o, name: nm ? nm.getBoundingClientRect().width : 0}; }""")
            check(f'bar {z}, {name(s)}: the book is on the right and nothing is in its way', r['w'] >= 42 and r['h'] >= 42 and r['hit'] and not r['over'] and r['right'] < 16 and r['name'] > 40, r)
            if dump: pg.screenshot(path=os.path.join(dump, f'bar-{z}-{"own" if s is None else "gw"}.png'))
            pg.tap('#top .rb'); check(f'bar {z}, {name(s)}: it opens the rules', pg.locator('.sheet #r-guide').count() == 1 and not pg.errs, pg.errs); pg.context.close()
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default='words,sums,cards,place,layout,bar'); ap.add_argument('--dump'); o = ap.parse_args()
    srv = ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = LIVE or f'http://127.0.0.1:{srv.server_port}/index.html'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for part in o.only.split(','): globals()[part](b, o.dump)
        b.close()
    print(f'{len(bad)} failed'); sys.exit(bool(bad))
