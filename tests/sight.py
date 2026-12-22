"""Who can see what, and what a finger hits.
  python tests/sight.py [--only cards,hidden,aim,advance,hints]
cards:   the line under a card says what the other side sees; own face-down cards carry the crossed-out eye
hidden:  "See their view" shows nothing that only one player knows, changes nothing, and goes back
aim:     a site is easy to hit with firewalls in front of it, awake or not, from both seats
advance: the button names the card it advances, or says that you pick one, and fits at 320 px
hints:   with suggestions on, one shows on every free move of yours, however many you have followed"""
import argparse, os, sys, json, threading, time
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import rules as R
HERE = os.path.dirname(os.path.abspath(__file__)); read = lambda f: open(os.path.join(HERE, f), encoding='utf-8').read()
check, page, name = R.check, R.page, R.name
# play a pass-the-phone game until one site holds a project and has n firewalls
PLAY = """async ([n,who]) => { const X=__BW,E=X.E; const wait=ms=>new Promise(r=>setTimeout(r,ms));
 for(let i=0;i<260;i++){ X.flush(); if(X.ui.gate){ const g=document.querySelector('[data-act=gateok]'); if(g) g.click(); }
  const S=X.S, L=E.legal(S); if(!L.length) break; const st=S.sites[0], done=st&&st.root&&st.ice.length>=n; if(done&&S.cur===(who||'A')&&!S.pend.length) return {site:st,turn:S.turn};
  let a; if(S.pend.length) a=L[0]; else if(S.cur==='A'){ const ins=L.filter(x=>x.t==='install'); a=ins.find(x=>E.cardOf(x.u).k==='fw'&&st&&String(x.to)==='0')||(!st||!st.root?ins.find(x=>E.cardOf(x.u).k==='project'&&x.to==='n'):null)||(S.A.hand.length<5?L.find(x=>x.t==='draw'):null)||L.find(x=>x.t==='credit')||L.find(x=>x.t==='end'); }
  else a=L.find(x=>x.t==='credit')||L.find(x=>x.t==='end')||L[0]; if(!X.act(a)) { const e=L.find(x=>x.t==='end')||L[0]; X.act(e); } }
 return null; }"""
# where nine touches around the site's card and its building land
PROBE = """()=>{ const A=__BW.WORLD.anchors(), out={}; const at=(x,y)=>{const e=document.elementFromPoint(x,y), p=e&&e.closest('#pins > *'); return !p?'-':p.classList[0]+(p.dataset.lane?':'+p.dataset.lane:'')}; const root=document.querySelector('#pins .root'), r=root.getBoundingClientRect(), L=A.lanes.s1; const cx=r.left+r.width/2, cy=r.top+r.height/2;
 const ring=(x,y)=>[[0,0],[12,0],[-12,0],[0,12],[0,-12],[20,0],[-20,0],[0,20],[0,-20]].map(([a,b])=>at(x+a,y+b)); out.card=ring(cx,cy); out.roof=ring(L.x,L.top+14); out.gates=[...document.querySelectorAll('#pins .gate')].map(e=>{const b=e.getBoundingClientRect(),p=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return !!p&&p.closest('#pins > *')===e}); out.boxes=[...document.querySelectorAll('#pins .gate,#pins .root,#pins .upb')].map(e=>{const b=e.getBoundingClientRect();return [e.classList[0],b.left,b.top,b.width,b.height].map(v=>typeof v==='number'?Math.round(v):v)}); return out; }"""
WAKE = """()=>{const X=__BW,E=X.E,top=X.stack[X.stack.length-1]; for(const S of [top,X.S]) for(const k of E.servers(S)) for(const I of E.iceOf(S,k)) I.rez=true; const S=X.S,L=E.legal(S); X.act(L.find(a=>a.t==='credit')||L[0]); X.flush(); }"""
GATE = "() => { const g = document.querySelector('[data-act=gateok]'); if (g) g.click(); }"
RANDOM = """n => { const X = __BW; let s = X.S.turn * 7919 + n; const rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
  for (let i = 0; i < n || i < n + 60 && (X.S.run || X.S.pend.length); i++) { X.flush(); const g = document.querySelector('[data-act=gateok]'); if (g) g.click(); if (X.S.phase !== 'play') return; const L = X.E.legal(X.S), k = L.filter(a => a.t === 'install' || a.t === 'run'), l = k.length && rnd() < .6 ? k : L; X.act(l[Math.floor(rnd() * l.length)]) || X.act(L[0]); } X.flush(); }"""
def start(b, s, z, n=None):
    pg = page(b, s, z); pg.click('[data-act=local]'); pg.wait_for_selector('[data-act=gateok]')
    if n is not None and not pg.evaluate(PLAY, [n]): raise SystemExit('no board')
    pg.wait_for_timeout(900); pg.evaluate(GATE); pg.wait_for_timeout(300); return pg
def ghost(pg):
    pg.evaluate("() => { const X = __BW; for (let i = 0; i < 9 && X.S.cur === 'A'; i++) { const L = X.E.legal(X.S); X.act(L.find(a => a.t === 'end') || L.find(a => a.t === 'credit') || L[0]); X.flush(); } }"); pg.wait_for_timeout(300); pg.evaluate(GATE); pg.wait_for_timeout(1300)
def shut(pg): pg.evaluate("() => { const c = document.querySelector('.insp [data-act=close], .sheet [data-act=close]'); if (c) c.click(); }"); pg.wait_for_timeout(350)
def line(pg): return pg.inner_text('.insp .eyes')
def cards(b):
    for z, s in (('phone', None), ('mini', 'bmc'), ('sideways', None)):
        w = f'cards {z}, {name(s)}: '; pg = start(b, s, z, 2)
        n = pg.evaluate("() => ({down: document.querySelectorAll('#pins .gate b .ic, #pins .root b .ic').length, all: document.querySelectorAll('#pins .gate, #pins .root').length})"); check(w + 'face-down cards carry the crossed-out eye', n['down'] == n['all'] == 3, n)
        pg.locator('#pins .root').first.click(); pg.wait_for_selector('.insp'); t = line(pg); check(w + 'a face-down project', 'The Ghost sees a face-down card here' in t and 'Not which one' in t, t)
        r = pg.evaluate("() => { const e = document.querySelector('.insp .where').getBoundingClientRect(), b = [...document.querySelectorAll('.insp .btn')].map(x => x.getBoundingClientRect()); return {in: e.left >= 0 && e.right <= innerWidth && e.bottom <= innerHeight, over: b.some(x => x.top < e.bottom - 1 && x.bottom > e.top + 1 && x.left < e.right && x.right > e.left)}; }"); check(w + 'the line is on screen and clear of the buttons', r['in'] and not r['over'], r)
        shut(pg); pg.locator('#pins .gate').first.click(); pg.wait_for_selector('.insp'); t = line(pg); check(w + 'a face-down firewall', 'whether it’s armed' in t, t); shut(pg)
        u = pg.evaluate('() => __BW.S.A.hand[0]'); pg.evaluate("u => { const e = document.querySelector('#hand [data-u=\"' + u + '\"]'); e && e.click(); }", u); pg.wait_for_timeout(400)
        if pg.locator('.insp .eyes').count(): t = line(pg); check(w + 'a card in your hand', 'Only you see this card' in t, t)
        else: check(w + 'a card in your hand opens', False)
        shut(pg); pg.evaluate(WAKE); pg.wait_for_timeout(500); pg.evaluate(GATE); pg.wait_for_timeout(900); pg.locator('#pins .gate').first.click(); pg.wait_for_selector('.insp'); t = line(pg); check(w + 'an active firewall', t.strip() == 'You both see this card.', t); shut(pg)
        ghost(pg); pg.locator('#pins .root').first.click(); pg.wait_for_selector('.insp'); t = line(pg); check(w + 'the Ghost reads that only the Syndicate knows', t.strip() == 'Only the Syndicate knows what this is.', t); shut(pg)
        n = pg.evaluate("() => document.querySelectorAll('#pins .gate b .ic, #pins .root b .ic').length"); check(w + 'no marks in the Ghost’s view', n == 0, n); check(w + 'no errors', not pg.errs, pg.errs); pg.context.close()
def hidden(b):
    for z, s, file in (('phone', None, 'table_hidden.js'), ('mini', 'bmc', 'gateway_hidden.js'), ('sideways', 'bmc', 'gateway_hidden.js'), ('mini', None, 'table_hidden.js')):
        w = f'hidden {z}, {name(s)}: '; pg = start(b, s, z); seats = {'A': 0, 'B': 0}; leaks = []; back = []
        for i in range(26):
            pg.evaluate(RANDOM, 3 + i % 4); pg.wait_for_timeout(60); pg.evaluate(GATE); pg.wait_for_timeout(120)
            if pg.evaluate("() => __BW.S.phase !== 'play'"): break
            was = pg.evaluate("() => { const X = __BW; return {n: X.G.moves.length, hand: document.querySelectorAll('#hand .card').length, who: X.S.cur, all: X.S[X.S.cur].hand.length, busy: !!X.S.run || X.S.pend.length > 0}; }")
            if was['busy'] or not was['hand']: continue
            pg.evaluate("() => document.querySelector('[data-act=menu]').click()"); pg.wait_for_timeout(60)
            if not pg.locator('.sheet [data-act=theirs]').count(): back.append('no button in the menu'); shut(pg); continue
            pg.evaluate("() => document.querySelector('.sheet [data-act=theirs]').click()"); pg.wait_for_timeout(500); seats[was['who']] += 1
            pg.evaluate("() => { const c = document.querySelector('#stage .cap, .cap'); if (c) c.dataset.own = 1; }")
            for l in pg.evaluate('([who, deep]) => {' + read(file) + '}', ['T', i % 3 == 0]):
                if 'says "' in l and 'nothing says which are armed' in l: continue      # the strip that explains this view
                if l not in leaks: leaks.append(l)
            pg.evaluate("() => { __BW.ui.sheet = null; document.querySelector('[data-act=myview]').click(); }"); pg.wait_for_timeout(450)
            now = pg.evaluate("() => ({n: __BW.G.moves.length, hand: document.querySelectorAll('#hand .card').length, on: !!__BW.ui.theirs})")
            if now['n'] != was['n'] or now['hand'] != was['all'] or now['on']: back.append((was, now))
        check(w + f'nothing private in {sum(seats.values())} looks', not leaks and min(seats.values()) >= 2, (seats, leaks[:6])); check(w + 'your own view comes back as it was', not back, back[:3]); check(w + 'no errors', not pg.errs, pg.errs); pg.context.close()
def aim(b):
    for z, s in (('phone', None), ('phone', 'bmc'), ('mini', None), ('mini', 'bmc'), ('sideways', 'bmc')):
        for seat in 'AB':
            pg = start(b, s, z, 3)
            for awake in (False, True):
                if awake: pg.evaluate(WAKE); pg.wait_for_timeout(500); pg.evaluate(GATE); pg.wait_for_timeout(600)
                elif seat == 'B': ghost(pg)
                q = pg.evaluate(PROBE); hit = [x.split(':')[0] for x in q['card'] + q['roof']]; check(f'aim {z}, {name(s)}, seat {seat}, firewalls {"awake" if awake else "face-down"}: the site takes every touch, each firewall its own middle', all(x == 'root' for x in hit) and len(q['gates']) == 3 and all(q['gates']), q)
            pg.context.close()
def advance(b):
    LAB = "() => { const e = [...document.querySelectorAll('#acts .ab')].find(x => /^Advance/.test(x.innerText.trim())); return e && {t: e.innerText.replace(/\\s+/g, ' ').trim(), say: e.getAttribute('aria-label'), cut: [e, ...e.querySelectorAll('*')].some(x => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline'), n: __BW.E.legal(__BW.S).filter(a => a.t === 'adv').length}; }"
    for z in ('phone', 'mini', 'sideways'):
        for s in (None, 'bmc'):
            pg = start(b, s, z, 1); r = pg.evaluate(LAB); check(f'advance {z}, {name(s)}: the button says which card', bool(r) and ('Site 1' in r['t'] if r['n'] == 1 else 'pick a card' in r['t']) and not r['cut'], r); pg.context.close()
def hints(b):
    TIP = "() => { const X = __BW, t = document.querySelector('[data-act=tips]'); for (const q of ['gateok']) { const g = document.querySelector('[data-act=' + q + ']'); if (g) g.click(); } return {free: X.S.phase === 'play' && X.canAct() && !X.S.run && !X.S.pend.length && !X.playing && X.V === X.S && !X.ui.gate, tip: t && t.innerText.trim()}; }"
    for s, how in ((None, 'local'), ('b', 'local'), ('bmc', 'local'), ('b', 'solo')):
        pg = page(b, s, 'phone'); pg.evaluate("() => { const p = JSON.parse(localStorage.getItem('blackwire.prefs')); p.coach = true; p.seen = {primer: 1}; localStorage.setItem('blackwire.prefs', JSON.stringify(p)); }"); pg.evaluate("() => { window.__old = 1; location.reload(); }"); pg.wait_for_function('() => !window.__old && window.__BW && document.querySelector("[data-act=local]")')
        if how == 'local': pg.click('[data-act=local]')
        else: pg.click('[data-act=solosheet]'); pg.wait_for_selector('.sheet'); pg.locator('.sheet [data-act=solo]').first.click()
        got = 0; none = []; end = time.time() + 50
        while time.time() < end and got + len(none) < 18:
            pg.wait_for_timeout(120); r = pg.evaluate(TIP)
            if r['free']:
                for _ in range(30):
                    if r['tip'] or not r['free']: break
                    pg.wait_for_timeout(120); r = pg.evaluate(TIP)
                if r['tip']: got += 1; pg.evaluate("() => document.querySelector('[data-act=tips]').click()"); pg.wait_for_timeout(60); pg.evaluate("() => { const g = document.querySelector('[data-act=hintgo]'); if (g) g.click(); }"); continue
                if r['free']: none.append(pg.evaluate("() => [__BW.S.turn, __BW.S.cur, __BW.S.clicks]"))
            if pg.evaluate("() => __BW.S.phase !== 'play'"): break
            pg.evaluate("() => { const X = __BW; if (X.canAct() && !X.playing && (X.S.run || X.S.pend.length || !document.querySelector('[data-act=tips]'))) { const L = X.E.legal(X.S); if (X.S.run || X.S.pend.length) X.act(L[0]); } }")
        check(f'hints {name(s)}, {how}: one on every free move ({got} followed)', got >= 8 and not none and not pg.errs, (got, none, pg.errs)); pg.context.close()
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default='cards,hidden,aim,advance,hints'); o = ap.parse_args()
    srv = ThreadingHTTPServer(('127.0.0.1', 0), R.H); threading.Thread(target=srv.serve_forever, daemon=True).start(); R.URL = R.LIVE or f'http://127.0.0.1:{srv.server_port}/index.html'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for part in o.only.split(','): globals()[part](b)
        b.close()
    print(f'{len(R.bad)} failed'); sys.exit(bool(R.bad))
