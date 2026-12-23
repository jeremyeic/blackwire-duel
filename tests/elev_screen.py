#!/usr/bin/env python3
"""Every question the Elevation decks can ask, on a phone screen: the rules engine finds a game that leads to each one, the page opens it.
  python tests/elev_screen.py [--out folder for pictures] [--size phone|mini|sideways|tablet] [--only kpi,score]
Checks that each has words, buttons that fit, nothing cut off, no errors, and that the other player's screen doesn't give a hidden one away."""
import argparse, json, os, re, subprocess, sys, tempfile, threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import rules as R
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
KINDS = 'deck deckB score mer merP ing ingP otb otbP humI humP humO bumi tprog sca padv kpi kpiS kpiI kpiP idio dro drag scr scrB magd'.split(); SIZES = {'phone': (390, 844), 'mini': (320, 568), 'sideways': (844, 390), 'tablet': (820, 1180)}
def find():
    rd = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read(); src = rd('src', 'blackwire.src.html').replace('/*@@INCLUDE gateway.js@@*/', rd('src', 'gateway.js')); sec = lambda n: re.search(r'/\*@@%s-BEGIN@@\*/(.*?)/\*@@%s-END@@\*/' % (n, n), src, re.S).group(1)
    code = "var self=this; var crypto={getRandomValues:a=>a};\n" + sec('ENGINE') + sec('PROTO') + r"""
const W={end:.08,arm:.03,rez:.6,run:1.6,adv:4,take:5,use:3,brk:2,op:2,event:2,go:3,jack:.3,credit:1}, want=new Set(KINDS), out={}; let s=77; const r=()=>(s=(s*16807+11)%2147483647)/2147483647;
for(let g=0;g<14000&&want.size;g++){ const G={gid:'e'+(1296+g).toString(36).padStart(4,'0'),set:'e1',moves:[]}; let st=[P.fresh(G)], S=st[0], n=0;
  while(S.phase==='play'&&n++<420){ const k=S.pend.length?(S.pend[0].k==='deck'&&S.pend[0].who==='B'?'deckB':S.pend[0].k):''; if(want.has(k)&&(E.legal(S).length>2||g>1500||/^(score|idio|dro|magd|drag|merP|kpi)$/.test(k)||k.startsWith('deck'))){ want.delete(k); out[k]={gid:G.gid,moves:G.moves.slice(),who:S.pend[0].who}; break; }      // one question a game: a game is known by its code
    const L=k==='deck'||k==='deckB'?E.legal(S).slice(k==='deck'&&g%2,k==='deck'&&g%2?2:2):E.legal(S); let t=0; for(const a of L) t+=a.t==='pick'&&a.i===L.length-1&&L.length>1&&!['deck','mull'].includes(k)?.35:W[a.t]||1; let x=r()*t, a=L[L.length-1]; for(const b of L){ x-=b.t==='pick'&&b.i===L.length-1&&L.length>1&&!['deck','mull'].includes(k)?.35:W[b.t]||1; if(x<=0){ a=b; break; } }
    const c=P.encode(a); G.moves.push(c); st=P.step(st.slice(-1),c); S=st[st.length-1]; } }
print('FOUND '+JSON.stringify(out));""".replace('KINDS', json.dumps(KINDS))
    f = tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8'); f.write(code); f.close(); r = subprocess.run([JSC, f.name], capture_output=True, text=True); os.unlink(f.name); m = re.search(r'^FOUND (.*)$', r.stdout, re.M)
    if not m: raise SystemExit((r.stdout + r.stderr)[-900:])
    return json.loads(m.group(1))
LOOK = r"""() => { const e = document.querySelector('#panel'), t = e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; return {t, off: [...document.querySelectorAll('#panel *')].filter(x => { const b = x.getBoundingClientRect(); return b.width && !x.closest('.opts') && (b.right > innerWidth + 1 || b.left < -1); }).map(x => x.className).slice(0, 3),
  cut: [...document.querySelectorAll('#panel .btn')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.innerText), low: [...document.querySelectorAll('#panel .btn')].filter(x => x.getBoundingClientRect().bottom > innerHeight + 1).length && !(e.scrollHeight > e.clientHeight), bad: /undefined|NaN|null|\[object/.test(t), kind: __BW.S.pend[0] && __BW.S.pend[0].k}; }"""
OPEN = "g => { const b = document.createElement('button'); b.dataset.act = 'gopen'; b.dataset.g = g; document.body.append(b); b.click(); b.remove(); }"
HOME = "() => { const b = document.createElement('button'); b.dataset.act = 'home'; document.body.append(b); b.click(); b.remove(); }"
GATE = "() => { const g = document.querySelector('[data-act=gateok]'); if (g) g.click(); }"
def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=''); ap.add_argument('--size', default='phone'); ap.add_argument('--only', default=''); o = ap.parse_args(); F = find(); only = o.only.split(',') if o.only else KINDS; fails = 0
    def check(what, ok, info=''):
        nonlocal fails; fails += not ok; print('PASS' if ok else 'FAIL', what, '' if ok else info, flush=True)
    check('the engine finds every question', not [k for k in KINDS if k not in F], [k for k in KINDS if k not in F]); w, h = SIZES[o.size]
    if o.out: os.makedirs(o.out, exist_ok=True)
    srv = ThreadingHTTPServer(('127.0.0.1', 0), R.H); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = R.LIVE or f'http://127.0.0.1:{srv.server_port}/index.html'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome'); c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if o.out else 1, has_touch=True, is_mobile=True); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.goto(url); pg.wait_for_selector('[data-act=cards]')
        pg.evaluate("() => { window.__old = 1; localStorage.setItem('blackwire.prefs', JSON.stringify({el: true, gw: true, exp: 'b', coach: false, seen: {primer: 1, cards: 1, elev: 1}})); location.reload(); }"); pg.wait_for_function("() => !window.__old && window.__BW && document.querySelector('[data-act=local]')"); pg.click('[data-act=local]'); pg.wait_for_timeout(200)
        # the same game twice: on a passed phone, and as the other player of an online game would have it
        pg.evaluate("""F => { const T = JSON.parse(JSON.stringify(__BW.G)); for (const k in F) { const f = F[k]; __BW.games[f.gid] = Object.assign({}, T, {gid: f.gid, moves: f.moves, created: 1, updated: 1}); const o = 'z' + f.gid.slice(1), other = f.who === 'A' ? 'B' : 'A'; } }""", F); pg.evaluate(HOME); pg.wait_for_timeout(200)
        for k in only:
            if k not in F: continue
            pg.evaluate(OPEN, F[k]['gid']); pg.wait_for_timeout(260); pg.evaluate(GATE); pg.wait_for_timeout(330); q = pg.evaluate(LOOK); check(f'{o.size} {k}: words and buttons', bool(q['t']) and not q['off'] and not q['cut'] and not q['low'] and not q['bad'] and q['kind'] == k.replace('deckB', 'deck'), q); print('     ', q['t'][:250])
            if o.out: pg.screenshot(path=os.path.join(o.out, k + '.png'))
            if k in ('score', 'mer', 'merP'):
                pg.evaluate("w => { const G = __BW.G; G.role = 'host'; G.hostSeat = G.mySeat = w; G.joined = true; G.net = {internet: false, sound: false}; }", 'B'); pg.evaluate(HOME); pg.wait_for_timeout(120); pg.evaluate(OPEN, F[k]['gid']); pg.wait_for_timeout(420); t = pg.evaluate("() => document.body.innerText.replace(/\\s+/g, ' ')")
                check(f'{o.size} {k}: the Ghost isn’t told there’s a question', not re.search(r'Score .{0,30}now|Install a firewall\?|Where does|is choosing', t) is not None, t[:300])
            pg.evaluate(HOME); pg.wait_for_timeout(90)
        check(f'{o.size}: no errors', not errs, errs[:4]); b.close()
    print(fails, 'failed'); sys.exit(1 if fails else 0)
if __name__ == '__main__': main()
