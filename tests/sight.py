"""Who can see what, and what a finger hits.
  python tests/sight.py [--only cards,hidden,aim,full,read,advance,hints]
cards:   the line under a card says what the other side sees; own face-down cards carry the crossed-out eye
hidden:  "See their view" shows nothing that only one player knows, changes nothing, and goes back
aim:     a site is easy to hit with firewalls in front of it, awake or not, from both seats
full:    a table with five full sites: names keep to their lane, every upgrade and firewall opens what was touched
read:    a card found in Research, the Boardroom or the Archive opens its page when touched, and the run waits
advance: the button names the card it advances, or says that you pick one, and fits at 320 px
hints:   with suggestions on, one shows on every free move of yours, however many you have followed"""
import argparse, os, sys, json, threading, time
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import rules as R
HERE = os.path.dirname(os.path.abspath(__file__)); source = lambda f: open(os.path.join(HERE, f), encoding='utf-8').read()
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
 const ring=(x,y)=>[[0,0],[12,0],[-12,0],[0,12],[0,-12],[20,0],[-20,0],[0,20],[0,-20]].map(([a,b])=>at(x+a,y+b)); out.card=ring(cx,cy); out.roof=ring(L.x,L.top+14); out.gates=[...document.querySelectorAll('#pins .gate')].map(e=>{const own=(x,y)=>{const p=document.elementFromPoint(x,y);return !!p&&!!p.closest('#pins')&&(__BW.nameAt(x,y)||p.closest('#pins > *'))===e}, b=e.getBoundingClientRect(), n=e.querySelector('b').getBoundingClientRect(); let k=0; for(let i=1;i<8;i++) for(let j=1;j<8;j++) k+=own(b.left+b.width*i/8,b.top+b.height*j/8); return own(n.left+n.width/2,n.top+n.height/2)&&k>=14}); out.boxes=[...document.querySelectorAll('#pins .gate,#pins .root,#pins .upb')].map(e=>{const b=e.getBoundingClientRect();return [e.classList[0],b.left,b.top,b.width,b.height].map(v=>typeof v==='number'?Math.round(v):v)}); return out; }"""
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
    for z, s, file in (('phone', None, 'table_hidden.js'), ('mini', 'bmc', 'gateway_hidden.js'), ('sideways', 'bmc', 'gateway_hidden.js'), ('mini', None, 'table_hidden.js'), ('phone', 'e1', 'gateway_hidden.js'), ('sideways', 'e1', 'gateway_hidden.js')):
        w = f'hidden {z}, {name(s)}: '; pg = start(b, s, z); seats = {'A': 0, 'B': 0}; leaks = []; back = []
        for i in range(26):
            pg.evaluate(RANDOM, 3 + i % 4); pg.wait_for_timeout(60); pg.evaluate(GATE); pg.wait_for_timeout(120)
            if pg.evaluate("() => __BW.S.phase !== 'play'"):          # over already: go on with another game
                if pg.errs: break
                pg.context.close(); pg = start(b, s, z); continue
            was = pg.evaluate("() => { const X = __BW; return {n: X.G.moves.length, hand: document.querySelectorAll('#hand .card').length, who: X.S.cur, all: X.S[X.S.cur].hand.length, busy: !!X.S.run || X.S.pend.length > 0}; }")
            if was['busy'] or not was['hand']: continue
            pg.evaluate("() => document.querySelector('[data-act=menu]').click()"); pg.wait_for_timeout(60)
            if not pg.locator('.sheet [data-act=theirs]').count(): back.append('no button in the menu'); shut(pg); continue
            pg.evaluate("() => document.querySelector('.sheet [data-act=theirs]').click()"); pg.wait_for_timeout(500); seats[was['who']] += 1
            pg.evaluate("() => { const c = document.querySelector('#stage .cap, .cap'); if (c) c.dataset.own = 1; }")
            for l in pg.evaluate('([who, deep]) => {' + source(file) + '}', ['T', i % 3 == 0]):
                if 'says "' in l and 'nothing says which are armed' in l: continue      # the strip that explains this view
                if l not in leaks: leaks.append(l)
            pg.evaluate("() => { __BW.ui.sheet = null; document.querySelector('[data-act=myview]').click(); }"); pg.wait_for_timeout(450)
            now = pg.evaluate("() => ({n: __BW.G.moves.length, hand: document.querySelectorAll('#hand .card').length, on: !!__BW.ui.theirs})")
            if now['n'] != was['n'] or now['hand'] != was['all'] or now['on']: back.append((was, now))
        check(w + f'nothing private in {sum(seats.values())} looks', not leaks and min(seats.values()) >= 2, (seats, leaks[:6])); check(w + 'your own view comes back as it was', not back, back[:3]); check(w + 'no errors', not pg.errs, pg.errs); pg.context.close()
LABELS = """() => { const B = [...document.querySelectorAll('#pins .lane')].filter(e => e.style.display !== 'none').map(e => { const l = e.querySelector('.lb'), b = l.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(l); const r = g.getBoundingClientRect(), sm = l.querySelector('small'); return {n: l.firstChild.data, l: Math.max(r.left, b.left), r: Math.min(r.right, b.right), cut: Math.round(r.width - b.width), fs: parseFloat(getComputedStyle(l).fontSize), small: !!sm && getComputedStyle(sm).display !== 'none', w: Math.round(b.width)}; }).sort((a, b) => a.l - b.l);
  const over = []; for (let i = 1; i < B.length; i++) if (B[i].l < B[i - 1].r - 1) over.push([B[i - 1].n, B[i].n, Math.round(B[i - 1].r - B[i].l)]); return {over, cut: B.filter(x => x.cut > 1).map(x => [x.n, x.cut, x.w]), min: Math.min(...B.map(x => x.fs)), small: B.filter(x => x.small).length + '/' + B.length, h: Math.round(document.querySelector('#stage').getBoundingClientRect().height)}; }"""
def labels(b):
    """the servers' names never run into each other, however small a question makes the board (explaining on and off, and while choosing a server)"""
    import deep as D
    Q = "S.pend[0]&&!S.run&&['drag','hb','tao','kpi','sca','ant'].includes(S.pend[0].k)&&S.sites.length>1"; N = "S.turn>6&&!S.pend.length&&S.sites.length>2"; looks = 0
    for i, (z, s, want) in enumerate((('phone', 'e1', Q), ('se', 'e1', Q), ('mini', 'e1', Q), ('se', 'bmc', N), ('mini', None, N), ('phone', 'e1', N), ('sideways', 'bmc', N), ('se', 'e1', Q), ('mini', 'e1', Q))):
        pg = D.to(b, s, z, want, range(i * 40 + 1, i * 40 + 80)); out = []
        for st in ('on', 'off', 'place'):
            if st == 'place':
                if not pg.query_selector('#acts [data-act=runpick]'): continue
                pg.evaluate("() => { __BW.prefs.explain = false; __BW.deep.render(); document.querySelector('#acts [data-act=runpick]').click(); }")
            else: pg.evaluate("on => { __BW.prefs.explain = on; __BW.deep.render(); }", st == 'on')
            pg.wait_for_timeout(800); r = pg.evaluate(LABELS); looks += 1
            if r['over'] or r['min'] < 9 or any(c > 6 for _, c, _ in r['cut']): out.append((st, r))
        check(f'labels {z}, {name(s)}, {"a question open" if want is Q else "a full board"}: every name stays on its own lane', not out, out); pg.context.close()
def aim(b):
    for z, s in (('phone', None), ('phone', 'bmc'), ('mini', None), ('mini', 'bmc'), ('sideways', 'bmc')):
        for seat in 'AB':
            pg = start(b, s, z, 3)
            for awake in (False, True):
                if awake: pg.evaluate(WAKE); pg.wait_for_timeout(500); pg.evaluate(GATE); pg.wait_for_timeout(600)
                elif seat == 'B': ghost(pg)
                q = pg.evaluate(PROBE); hit = [x.split(':')[0] for x in q['card'] + q['roof']]; check(f'aim {z}, {name(s)}, seat {seat}, firewalls {"awake" if awake else "face-down"}: the site takes every touch, each firewall its own name and a fair part of itself, also behind a taller one', all(x == 'root' for x in hit) and len(q['gates']) == 3 and all(q['gates']), q)
            # and with real touches: the name of each firewall opens that firewall
            for i in range(3):
                q = pg.evaluate("i => { const e = document.querySelectorAll('#pins .gate')[i], b = e.querySelector('b').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height * .8, e.getAttribute('aria-label').split(' on Site')[0]]; }", i)
                pg.touchscreen.tap(q[0], q[1]); pg.wait_for_selector('.insp', timeout=4000); t = pg.inner_text('.insp'); check(f'aim {z}, {name(s)}, seat {seat}: touching the name “{q[2]}” opens it', q[2] in t, t[:120]); shut(pg)
            pg.context.close()
# a full table: five sites, each with firewalls, a card and, while they last, an upgrade; the longest names first
FILL = """ns=>{ const X=__BW,E=X.E,top=X.stack[X.stack.length-1], S0=X.S, used=new Set([...S0.A.hand,...S0.B.hand,...S0.B.deck,...S0.B.rig.map(x=>x.u),...S0.sites.flatMap(s=>[...s.ice,...s.ups,...(s.root?[s.root]:[])].map(x=>x.u))]);
 const all=[...new Set([...S0.A.deck,...S0.A.arch])].filter(u=>!used.has(u)), seen={}, L=k=>all.filter(u=>E.cardOf(u).k===k).sort((a,b)=>E.cardOf(b).n.length-E.cardOf(a).n.length);
 const fw=L('fw'), pr=[...L('project'),...L('asset')], up=L('upg'), o=(u,x)=>Object.assign({u,rez:true,arm:true,prog:0,cred:0,vir:0,t:0},x);
 const pick=[]; for(let i=0;i<ns;i++) pick.push({no:i+1,ice:[],ups:[],root:null}); let f=0; for(let j=0;j<3;j++) for(const s of pick) if(f<fw.length) s.ice.push(o(fw[f++])); pick.forEach((s,i)=>{ if(pr[i]!=null) s.root=o(pr[i],{rez:E.cardOf(pr[i]).k!=='project',prog:1}); if(up[i]!=null) s.ups.push(o(up[i])); });
 const gone=new Set([...fw.slice(0,f),...pr.slice(0,ns),...up.slice(0,ns)]);
 for(const S of [top,X.S]){ S.sites=JSON.parse(JSON.stringify(pick)); if(S.no!=null) S.no=Math.max(S.no,ns+1); S.A.deck=S.A.deck.filter(u=>!gone.has(u)); S.A.arch=S.A.arch.filter(u=>!gone.has(u)); }
 const M=E.legal(X.S); X.act(M.find(a=>a.t==='credit')||M[0]); X.flush(); return [f,up.length,X.S.sites.length]; }"""
LOOK = """()=>{ const B=e=>e.getBoundingClientRect(), nm=e=>e.getAttribute('aria-label'), own=(e,x,y)=>{const p=document.elementFromPoint(x,y);return !!p&&!!p.closest('#pins')&&(__BW.nameAt(x,y)||p.closest('#pins > *'))===e};
 const pins=[...document.querySelectorAll('#pins>.gate,#pins>.root')].filter(e=>e.querySelector('b')), names=pins.map(e=>({e,r:B(e.querySelector('b')),ln:e.dataset.ln})), cross=[]; for(let i=0;i<names.length;i++) for(let j=i+1;j<names.length;j++){ const a=names[i],b=names[j], w=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left), h=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top); if(w>2&&h>2) cross.push([nm(a.e),nm(b.e),Math.round(w),Math.round(h),a.ln===b.ln?'same':'other']); }
 const ups=[...document.querySelectorAll('#pins .upb')].map(e=>{ const b=B(e), pts=[], under=[]; for(let i=1;i<8;i++) for(let j=1;j<6;j++){ const x=b.left+b.width*i/8,y=b.top+b.height*j/6; if(document.elementFromPoint(x,y)?.closest('.upb')===e){ pts.push([x,y]); if(__BW.nameAt(x,y)) under.push([x,y]); } } return {n:nm(e),c:[b.left+b.width/2,b.top+b.height/2],pts:pts.length,under}; });
 const gates=pins.filter(e=>e.matches('.gate')).map(e=>{ const b=B(e),r=B(e.querySelector('b')); let k=0; for(let i=1;i<8;i++) for(let j=1;j<8;j++) k+=own(e,b.left+b.width*i/8,b.top+b.height*j/8); let nn=0; for(let i=1;i<6;i++) for(let j=1;j<4;j++) nn+=own(e,r.left+r.width*i/6,r.top+r.height*j/4); return {n:nm(e),k,name:nn}; });
 return {names:names.length,cross,off:names.filter(n=>n.r.left<0||n.r.right>innerWidth).map(n=>[nm(n.e),Math.round(n.r.left),Math.round(n.r.right)]),ups,gates}; }"""
FIRST = "() => { const X = __BW; for (let i = 0; i < 40 && (X.S.pend.length || !X.S.turn || X.S.cur !== 'A'); i++) { X.flush(); const g = document.querySelector('[data-act=gateok]'); if (g) g.click(); const L = X.E.legal(X.S); X.act(L.find(a => a.t === 'end') || L[0]); X.flush(); } }"
def full(b):
    for z, s in (('mini', 'bmc'), ('mini', 'e1'), ('phone', 'bmc'), ('phone', 'e1'), ('sideways', 'bmc')):
        pg = start(b, s, z); pg.evaluate(FIRST); n = pg.evaluate(FILL, 5); pg.wait_for_timeout(300); pg.evaluate(GATE); pg.wait_for_timeout(2400); q = pg.evaluate(LOOK); w = f'full {z}, {name(s)}: '; wrong = []; tried = 0
        check(w + 'five sites with firewalls and upgrades', n[2] == 5 and n[0] >= 8 and len(q['ups']) >= 2, n); check(w + 'no name over a name in the next lane, none off the screen', not [c for c in q['cross'] if c[4] == 'other'] and not q['off'], (q['cross'][:4], q['off'][:4])); check(w + 'every firewall and its name can be touched', all(g['k'] >= 14 and g['name'] >= 12 for g in q['gates']), q['gates'])
        for u in q['ups']:
            for x, y in [u['c']] + u['under'][:2] + u['under'][-1:]:
                pg.touchscreen.tap(x, y); tried += 1
                try: pg.wait_for_selector('.insp', timeout=3000); t = pg.inner_text('.insp')
                except Exception: t = '(nothing opened)'
                if u['n'].split(' in ')[0] not in t: wrong.append((u['n'], t[:60]))
                shut(pg)
        check(w + f'touching an upgrade opens it, also with a name beneath ({tried} touches)', not wrong and not pg.errs, (wrong[:4], pg.errs)); pg.context.close()
# the Ghost gets into one of the three central servers and looks at a card there
# With System Gateway cards a run on the Archive only stops at projects, so there the Syndicate draws until it has to throw cards away, a project first.
INTO = """k=>{ const X=__BW,E=X.E, proj=u=>E.cardOf(u).k==='project', bare=S=>k==='X'&&!S.A.arch.some(proj);
 for(let i=0;i<120;i++){ X.flush(); const g=document.querySelector('[data-act=gateok]'); if(g) g.click(); const S=X.S,L=E.legal(S),p=S.pend[0]; if(S.run&&S.run.k===k&&p&&p.k==='acc') return true; if(!L.length) return false; const out=L.find(a=>a.t==='disc'&&proj(a.u));
  X.act(out||(S.run||p?L.find(a=>['cont','go','pass','sub','fire','leave'].includes(a.t))||L[0]:S.cur==='B'?!bare(S)&&L.find(a=>a.t==='run'&&a.k===k&&!a.u)||L.find(a=>a.t==='credit')||L[0]:bare(S)&&L.find(a=>a.t==='draw')||L.find(a=>a.t==='end')||L.find(a=>a.t==='credit')||L[0])); } return false; }"""
AT = "() => { const S = __BW.S, R = S.run, p = S.pend[0]; return {n: __BW.G.moves.length, acc: !!p && p.k === 'acc', name: R && R.acc ? __BW.E.cardOf(R.acc[R.ai]).n : '', page: (document.querySelector('.about h2') || {}).innerText || '', about: !!document.querySelector('.about'), tap: document.querySelectorAll('#show [data-act]').length}; }"
def read(b):
    for z, s in (('phone', 'e1'), ('mini', 'bmc'), ('sideways', 'bmc'), ('phone', None), ('mini', None)):
        for k, place in (('R', 'Research'), ('H', 'the Boardroom'), ('X', 'the Archive')):
            w = f'read {z}, {name(s)}, {place}: '; pg = start(b, s, z)
            if s == 'e1': pg.evaluate(FIRST)
            ok = pg.evaluate(INTO, k); pg.wait_for_timeout(1500); q = pg.evaluate(AT); check(w + 'the Ghost finds a card', ok and q['acc'] and q['tap'] >= 1, q)
            if not (ok and q['acc']): pg.context.close(); continue
            for what, sel in (('the card', '#show .big h3'), ('Details', '#show .bread')):
                r = pg.locator(sel).bounding_box(); pg.touchscreen.tap(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); pg.wait_for_timeout(450); a = pg.evaluate(AT); check(w + f'touching {what} opens its page, the run waits', a['about'] and q['name'].lower() in a['page'].lower() and a['n'] == q['n'] and a['acc'], (q, a))
                pg.evaluate("() => { const c = document.querySelector('.sheet [data-act=close]'); if (c) c.click(); }"); pg.wait_for_timeout(350); a = pg.evaluate(AT); check(w + 'closing it goes back to the choice', not a['about'] and a['acc'] and pg.locator('#panel .btn').count() > 0, a)
            # the Syndicate, on a device of its own: a card on top of Research stays the Ghost's secret
            pg.evaluate("() => { const G = __BW.G; G.role = 'host'; G.hostSeat = G.mySeat = 'A'; G.joined = true; G.net = {internet: false, sound: false}; window.dispatchEvent(new Event('resize')); }"); pg.evaluate("() => { const g = __BW.G.gid, b = document.createElement('button'), h = document.createElement('button'); h.dataset.act = 'home'; document.body.append(h); h.click(); h.remove(); b.dataset.act = 'gopen'; b.dataset.g = g; document.body.append(b); b.click(); b.remove(); }"); pg.wait_for_timeout(900)
            t = pg.evaluate("() => [__BW.G.mySeat, document.querySelectorAll('#show [data-act]').length, document.querySelector('#show').innerHTML.length, document.querySelector('#panel').innerText]"); secret = k == 'R' and s is not None
            check(w + ('the Syndicate has nothing to touch, and no name' if secret else 'the Syndicate can read it too'), t[0] == 'A' and ((t[1] == 0 and q['name'] not in t[3]) if secret else t[1] >= 1), t); check(w + 'no errors', not pg.errs, pg.errs); pg.context.close()
def advance(b):
    LAB = "() => { const e = [...document.querySelectorAll('#acts .ab')].find(x => /^Advance/.test(x.innerText.trim())); return e && {t: e.innerText.replace(/\\s+/g, ' ').trim(), say: e.getAttribute('aria-label'), cut: [e, ...e.querySelectorAll('*')].some(x => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline'), n: __BW.E.legal(__BW.S).filter(a => a.t === 'adv').length}; }"
    for z in ('phone', 'mini', 'sideways'):
        for s in (None, 'bmc'):
            pg = start(b, s, z, 1); r = pg.evaluate(LAB); check(f'advance {z}, {name(s)}: the button says which card', bool(r) and ('Site 1' in r['t'] if r['n'] == 1 else 'pick a card' in r['t']) and not r['cut'], r); pg.context.close()
def hints(b):
    TIP = "() => { const X = __BW, t = document.querySelector('[data-act=tips]'); for (const q of ['gateok']) { const g = document.querySelector('[data-act=' + q + ']'); if (g) g.click(); } return {free: X.S.phase === 'play' && X.canAct() && !X.S.run && !X.S.pend.length && !X.playing && X.V === X.S && !X.ui.gate, tip: t && t.innerText.trim()}; }"
    for s, how in ((None, 'local'), ('b', 'local'), ('bmc', 'local'), ('b', 'solo'), ('e1', 'local'), ('e1', 'solo')):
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
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default='cards,hidden,aim,full,read,advance,hints,labels'); o = ap.parse_args()
    srv = ThreadingHTTPServer(('127.0.0.1', 0), R.H); threading.Thread(target=srv.serve_forever, daemon=True).start(); R.URL = R.LIVE or f'http://127.0.0.1:{srv.server_port}/index.html'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for part in o.only.split(','): globals()[part](b)
        b.close()
    print(f'{len(R.bad)} failed'); sys.exit(bool(R.bad))
