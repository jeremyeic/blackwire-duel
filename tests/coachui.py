"""The suggestions on the screen.
  python tests/coachui.py [--only turn,run,tap,off,speed] [--sizes phone,mini,sideways]
turn:  a line with a reason on a free move, clear of everything on the board; its page shows the rest of the turn; "Do it" does that one step, and then the next one is suggested
run:   at every step of a run one button is lit, the one the page names, everything stays in reach, and "Do it" does it
tap:   a finger on a button while the game is thinking: nothing is redrawn under it, and the touch counts
off:   with suggestions off, on the table and on the other player's turn there is none
speed: thinking never holds up the picture, on a phone four times slower than this computer"""
import argparse, sys, threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import rules as R, deep as D
check, name = R.check, R.name; SETS = (None, 'bmc', 'e1')
ON = "() => { const X = __BW; X.prefs.coach = true; X.prefs.seen.primer = 1; X.deep.render(); }"
RUN = lambda k: "S.cur==='B'&&S.run&&S.pend.length&&S.pend[0].k==='%s'&&E.legal(S).length>1" % k
READY = "() => __BW.hints && __BW.hints.ready"
SAME = "x => { const m = __BW.G.moves; return m[m.length - 1] === __BW.P.encode(x); }"
def ready(pg):
    try: pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(150); return True
    except Exception: return False
def do(pg): pg.locator('.sheet [data-act=hintgo]').first.click(); pg.wait_for_timeout(250)
def turn(b):
    for z in SIZES:
        for s in SETS:
            for who, want in (('Syndicate', D.SYN), ('Ghost', D.GH)):
                w = f'turn {z}, {name(s)}, {who}: '; pg = D.to(b, s, z, want); pg.evaluate(ON); ok = ready(pg); check(w + 'a suggestion', ok and pg.locator('#say .tip[data-act=tips]').count() == 1)
                if not ok: pg.context.close(); continue
                r = pg.evaluate("""() => { const t = document.querySelector('#say .tip[data-act=tips]'), b = t.getBoundingClientRect(), sm = t.querySelector('small'), hit = [...document.querySelectorAll('#pins > *')].filter(e => { const q = e.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; return !e.classList.contains('lane') && q.width && x > b.left && x < b.right && y > b.top && y < b.bottom; }).map(e => e.className + ' ' + e.innerText);
                  return {t: t.innerText, small: sm && sm.offsetHeight ? sm.innerText : '', cut: sm && sm.offsetHeight ? sm.scrollHeight > sm.clientHeight + 2 : false, wide: t.scrollWidth > t.clientWidth + 1 || b.right > innerWidth || b.left < 0, hit, h: __BW.hints}; }""")
                h = r['h']; check(w + 'it covers nothing on the board', not r['hit'] and not r['wide'], r); check(w + 'it names the first idea' + (' and why' if z != 'mini' else ''), h['list'][0]['label'] in r['t'] and (z == 'mini' or len(r['small']) > 12) and not r['cut'], (r['t'], r['small'], r['cut']))
                pg.click('#say .tip[data-act=tips]'); pg.wait_for_timeout(350); t = pg.inner_text('.sheet'); wide = pg.evaluate("() => { const e = document.querySelector('.sheet'); return e.scrollWidth > e.clientWidth + 1; }")
                check(w + 'the page has the reason and every step', not wide and all(x['why'] in t for x in h['list']) and all(x['label'] in t for x in h['plan']) and (not h['aim'] or h['aim'] in t), (wide, t, h)); n = D.moves(pg); do(pg)
                check(w + '"Do it" does that step and no other', D.moves(pg) == n + 1 and pg.evaluate(SAME, h['list'][0]['a']), pg.evaluate("() => __BW.G.moves.slice(-2)"))
                if len(h['plan']) > 1: pg.wait_for_timeout(900); ok = ready(pg); g = pg.evaluate("() => __BW.hints && __BW.hints.list[0].label"); check(w + 'then the next step of the plan is suggested', ok and g == h['plan'][1]['label'], (g, h['plan']))
                check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
def run(b):
    for z in SIZES:
        for s in SETS:
            for k in ('jack', 'enc', 'acc'):
                w = f'run {z}, {name(s)}, {k}: '
                try: pg = D.to(b, s, z, RUN(k))
                except SystemExit as e: check(w + 'found', False, e); continue
                for lvl in (False, True):
                    pg.evaluate("on => { __BW.prefs.explain = on; }", lvl); pg.evaluate(ON); ok = ready(pg); check(w + f'a suggestion{" with everything explained" if lvl else ""}', ok and pg.locator('#panel .try').count() == 1)
                    if not ok: continue
                    r = pg.evaluate("""() => { const t = document.querySelector('#panel .try'), lit = [...document.querySelectorAll('#panel [data-try]')], a = __BW.hints.list[0].a, box = e => e.getBoundingClientRect(), over = (p, q) => p.right > q.left + 1 && q.right > p.left + 1 && p.bottom > q.top + 1 && q.bottom > p.top + 1, tb = box(t), sp = t.querySelector('span'), txt = [...document.querySelectorAll('#panel .path > *, #panel > .pt > *')].filter(e => e.offsetWidth && over(box(e), tb) && box(e).left < box(document.querySelector('#panel')).right).map(e => e.innerText);
                      return {why: t.innerText.trim(), n: lit.length, act: lit[0] && lit[0].dataset.act, a: lit[0] && lit[0].dataset.a, t: a.t, txt, cut: innerWidth < innerHeight && sp.innerText === 'Why?' && sp.scrollWidth > sp.clientWidth + 1, tall: tb.height, wide: tb.width, out: tb.right > innerWidth || tb.left < 0 || tb.bottom > innerHeight + 1}; }""")
                    good = r['n'] == 1 and (r['act'] == 'dobrk' if r['t'] == 'brk' else r['a'] == r['t']) or r['n'] == 0 and r['t'] in ('brk', 'cut', 'weak') and (z == 'sideways' or r['why'].startswith('Try:'))
                    check(w + 'the right button is lit', good, r); check(w + 'the small button is whole and clear', not r['cut'] and not r['out'] and not r['txt'] and r['tall'] >= 40 and r['wide'] >= 40, r); bad = lvl and pg.evaluate(D.FIT); check(w + 'everything in reach', not bad, bad)
                h = pg.evaluate("() => __BW.hints"); pg.click('#panel .try'); pg.wait_for_timeout(350); t = pg.inner_text('.sheet'); check(w + 'the page says why', h and h['list'][0]['why'] in t and h['list'][0]['label'] in t, t); n = D.moves(pg); do(pg); check(w + '"Do it" does it', D.moves(pg) == n + 1 and pg.evaluate(SAME, h['list'][0]['a'])); check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
    # a cut of some of the lines says which
    PART = "S.cur==='B'&&S.run&&S.pend.length&&S.pend[0].k==='enc'&&(f=>f.subs.length>1&&E.legal(S).some(a=>a.t==='brk'&&a.m!==(1<<f.subs.length)-1))(E.cardOf(E.iceOf(S,S.run.k)[S.run.pos-1].u))"
    pg = D.to(b, 'e1', SIZES[0], PART); pg.evaluate(ON); ready(pg); r = pg.evaluate("() => { const X = __BW, S = X.S, f = X.E.cardOf(X.E.iceOf(S, S.run.k)[S.run.pos - 1].u), a = X.E.legal(S).find(a => a.t === 'brk' && a.m === 1), h = X.hints; if (!a) return null; h.list = [{a, label: 'part', why: 'Why.'}]; document.querySelector('#panel .try').click(); return f.subs[0]; }"); pg.wait_for_timeout(300)
    if r: t = pg.inner_text('.sheet'); check('run: a cut of one line says which one', 'Cut this: ' in t and len(t.split('Cut this: ')[1].split('.')[0]) > 4, (r, t[:200]))
    pg.context.close()
def tap(b):
    pg = D.to(b, 'e1', 'phone', RUN('jack')); pg.evaluate("() => { window.__n = 0; new MutationObserver(() => window.__n++).observe(document.querySelector('#panel'), {childList: true}); }"); box = pg.locator('#panel [data-a=jack]').bounding_box(); pg.mouse.move(box['x'] + 30, box['y'] + 20); pg.evaluate(ON); pg.mouse.down(); k = pg.evaluate("() => window.__n"); pg.wait_for_timeout(2500)
    j = pg.evaluate("() => window.__n"); n = D.moves(pg); pg.mouse.up(); pg.wait_for_timeout(300); check('tap: nothing is redrawn under a finger, and the touch counts', j == k and D.moves(pg) == n + 1 and not pg.errs, (k, j, n, D.moves(pg), pg.errs)); pg.context.close()
    # "See the board" before the suggestion is there: the run stays out of the way until it's asked for
    pg = D.to(b, 'e1', 'phone', RUN('jack')); pg.evaluate("() => { const X = __BW; X.prefs.coach = true; X.deep.render(); document.querySelector('[data-act=peek]').click(); }"); pg.wait_for_timeout(3000); r = pg.evaluate("() => ({panel: document.querySelector('#panel').innerHTML.length, hint: !!__BW.hints})"); check('tap: the board stays in view when a suggestion arrives', r['panel'] == 0 and r['hint'], r)
    pg.click('[data-act=unpeek]'); pg.wait_for_timeout(400); check('tap: and back in the run it is there', pg.locator('#panel .try').count() == 1 and not pg.errs, pg.errs); pg.context.close()
def off(b):
    pg = D.to(b, 'e1', 'phone', RUN('jack')); pg.evaluate("() => { __BW.prefs.coach = false; __BW.deep.render(); }"); pg.wait_for_timeout(1500); n = "() => document.querySelectorAll('[data-act=tips],[data-try]').length"; check('off: none during a run', pg.evaluate(n) == 0); pg.evaluate(ON); ready(pg); check('off: there again when switched on', pg.evaluate(n) == 2, pg.evaluate(n))
    pg.evaluate("() => { __BW.G.table = true; __BW.deep.render(); }"); pg.wait_for_timeout(1500); check('off: none on the table', pg.evaluate(n) == 0, pg.evaluate(n)); pg.evaluate("() => { __BW.G.table = false; __BW.G.ai = {seat: 'B', lvl: 2}; __BW.deep.render(); }"); pg.wait_for_timeout(200); check('off: none for the other side', pg.evaluate(n) == 0, pg.evaluate(n)); pg.context.close()
def speed(b):
    for s in SETS:
        for who, want in (('Syndicate', D.SYN), ('Ghost', D.GH)):
            pg = D.to(b, s, 'phone', want); c = pg.context.new_cdp_session(pg); c.send('Emulation.setCPUThrottlingRate', {'rate': 4})
            r = pg.evaluate("""async () => { const X = __BW, w = ms => new Promise(r => setTimeout(r, ms)), was = X.prefs.coach; X.prefs.coach = true; X.prefs.seen.primer = 1; const it = COACH.steps(X.S, X.E.actor(X.S)); let one = 0; for (;;) { const t = performance.now(), q = it.next(); one = Math.max(one, performance.now() - t); if (q.done) break; } await w(300);
              const t0 = performance.now(); let first = 0, all = 0; X.deep.render(); while (performance.now() - t0 < 25000) { await w(16); if (X.hints && !first) first = performance.now() - t0; if (X.hints && X.hints.ready) { all = performance.now() - t0; break; } } return {one, first, all}; }""")
            print('  ', name(s), who, {k: round(v) for k, v in r.items()}, flush=True); check(f'speed {name(s)}, {who}: a first idea within three seconds, the plan within ten, no step long enough to notice', 0 < r['first'] < 3000 and 0 < r['all'] < 10000 and r['one'] < 60 and not pg.errs, (r, pg.errs)); pg.context.close()
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default='turn,run,tap,off,speed'); ap.add_argument('--sizes', default='phone,mini,sideways'); o = ap.parse_args(); SIZES = o.sizes.split(',')
    srv = ThreadingHTTPServer(('127.0.0.1', 0), R.H); threading.Thread(target=srv.serve_forever, daemon=True).start(); R.URL = R.LIVE or f'http://127.0.0.1:{srv.server_port}/index.html'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for part in o.only.split(','): globals()[part](b)
        b.close()
    print(f'{len(R.bad)} failed'); sys.exit(bool(R.bad))
