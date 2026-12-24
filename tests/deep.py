"""The switch "Explain everything": what an action does before it's taken, and every step of a run.
  python tests/deep.py [--only words,true,taps,cards,fit,leaks,page] [--sizes mini,sideways,se,phone]
words:  whole games in every set: each action, server, step and question has a text, without holes in it, short enough for the panel
true:   what the texts promise is what happens: credits, cards, actions left, the price of cutting, damage that would lose the game
taps:   with the switch on the first touch explains and the second acts; with it off nothing changes; dragging a run asks first too
cards:  every button under a card has its line, in the hand too; an action that isn't possible says why
fit:    on small screens and sideways the buttons, the breakers and the lines of the firewall stay on screen and in reach, no text is cut off
leaks:  the side that isn't choosing reads nothing it doesn't know, not even that there is something to choose
page:   a touch on the big card opens its page, and closing it goes back to the card; a page doesn't outlive the pass-the-phone screen"""
import argparse, re, sys, threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import rules as R, sight as X
check, name, start = R.check, R.name, X.start
SRC = lambda f: X.source('../src/' + f)
ON = "() => { __BW.prefs.deep = true; __BW.prefs.coach = false; __BW.deep.render(); }"
GATE = X.GATE
# one move further, mostly as the computer would play it, sometimes anything at all
JS = """() => { const X = __BW, E = X.E, D = X.deep; let s = 7; const T = window.T = {};
 T.seed = n => { s = n; }; T.rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
 T.ready = () => { X.flush(); const g = document.querySelector('[data-act=gateok]'); if (g) g.click(); return X.S.phase === 'play'; };
 T.move = wild => { const S = X.S, L = E.legal(S); let m = null; if (T.rnd() >= wild) try { m = X.AI.choose(S, E.actor(S), 2, T.rnd); } catch (e) {} if (!m) { const k = L.filter(a => a.t === 'install' || a.t === 'run' || a.t === 'op' || a.t === 'event' || a.t === 'use'), l = k.length && T.rnd() < .6 ? k : L; m = l[Math.floor(T.rnd() * l.length)]; } if (X.act(m)) return m; X.act(L[0]); return L[0]; };
 T.plain = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
 T.holes = t => /undefined|NaN|\\[object|null|\\u2014|\\{|\\}|  \\.|\\.\\.(?!\\.)|Infinity|\\b-\\d/.exec(t);
 // every text there is at this moment
 T.texts = () => { const S = X.S, out = []; if (!S.pend.length) { for (const a of D.actList()) { const y = D.actWhy(a); out.push([a, [...y.p, ...y.now, y.no, y.go.t, y.go.s].filter(Boolean)]); } if (S.cur === 'B') for (const k of E.servers(S)) { const y = D.actWhy('run', k); out.push(['run ' + k, [y.t, ...y.p, ...y.list, ...y.now].filter(Boolean)]); } for (const u of S[S.cur].hand) out.push(['card ' + E.cardOf(u).k, [D.cardWhy(E.cardOf(u))]]); }
   else { const y = D.stepWhy(); if (y) out.push(['? ' + S.pend[0].k, [y.s, ...y.sec.flat()], T.plain(D.LK(y.s)).length]); } return out; };
}"""
SETS = (None, 'bmc', 'e1')
def go(b, s, z): pg = start(b, s, z); pg.evaluate(ON); pg.evaluate(JS); return pg
def words(b):
    seen = {'act': set(), 'ask': set()}
    for s in SETS:
        w = f'words {name(s)}: '; pg = go(b, s, 'phone'); bad, long = [], []
        for seed in range(1, 13):
            r = pg.evaluate("""async seed => { const X = __BW, D = X.deep, T = window.T, r = {bad: [], long: [], act: [], ask: [], over: false}; T.seed(seed * 7919);
              for (let i = 0; i < 420; i++) { if (!T.ready()) { r.over = true; break; } const S = X.S; if (S.pend.length) r.ask.push(S.pend[0].k); let l = [];
                try { l = T.texts(); } catch (e) { r.bad.push((S.pend[0] ? '? ' + S.pend[0].k : 'turn') + ': ' + e.message); }
                for (const [k, t, n] of l) { for (const x of t) { const h = D.LK(x), p = T.plain(h); if (typeof x !== 'string' || !p.trim() || T.holes(p)) r.bad.push(k + ': ' + p.slice(0, 160)); } if (n > 210) r.long.push(k + ' ' + n + ': ' + t[0]); }
                r.act.push(T.move(seed % 3 ? .3 : .9).t); if (i % 60 === 0) await new Promise(q => setTimeout(q, 0)); }
              r.act = [...new Set(r.act)]; r.ask = [...new Set(r.ask)]; return r; }""", seed)
            bad += r['bad']; long += r['long']; seen['act'] |= set(r['act']); seen['ask'] |= set(r['ask'])
            if r['over']: pg.context.close(); pg = go(b, s, 'phone')
        check(w + 'every moment has a text without holes', not bad, sorted(set(bad))[:6]); check(w + 'the text in the panel is short', not long, sorted(set(long))[:4]); check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
    kinds = set(re.findall(r"ask\(S,'(\w+)'", SRC('gateway.js'))) | set(re.findall(r"case '(\w+)': return \[", SRC('gateway.js')[SRC('gateway.js').index('function opts('):][:9000])); pg = go(b, 'e1', 'phone')
    have = set(pg.evaluate("() => Object.keys(__BW.deep.QWHY)")) | {'jack', 'enc', 'acc', 'disc'}; check('words: every question the rules can ask has its text', not kinds - have, sorted(kinds - have))
    # which questions come up depends on the shuffle: play on until most of them have
    for i in range(40):
        rest = have - seen['ask']
        if len(rest) <= 14: break
        x = go(b, ('e1', 'bmc')[i % 2], 'phone'); r = x.evaluate("async seed => { const X = __BW, T = window.T, D = X.deep, r = {ask: [], bad: []}; T.seed(seed); for (let i = 0; i < 420 && T.ready(); i++) { const p = X.S.pend[0]; if (p) { r.ask.push(p.k); try { for (const [k, t] of T.texts()) for (const q of t) { const h = T.plain(D.LK(q)); if (T.holes(h)) r.bad.push(k + ': ' + h.slice(0, 160)); } } catch (e) { r.bad.push(p.k + ': ' + e.message); } } T.move(.4); if (i % 60 === 0) await new Promise(q => setTimeout(q, 0)); } return r; }", 77 + i * 1013); seen['ask'] |= set(r['ask']); r['bad'] and check('words: more games', False, sorted(set(r['bad']))[:4]); x.context.close()
    # the questions these games didn't come to: their texts on their own
    rest = sorted(have - seen['ask']); r = pg.evaluate("""async ks => { const X = __BW, D = X.deep, T = window.T, out = []; T.seed(5); for (let i = 0; i < 60 && T.ready(); i++) T.move(.3); for (const k of ks) { try { const pd = {k, who: 'A', no: -1, src: 'Key Performance Indicators'}, t = D.QWHY[k] ? D.QWHY[k](pd) : 'x', p = T.plain(D.LK(t)); if (!p || T.holes(p) || p.length > 210) out.push(k + ': ' + p); } catch (e) { out.push(k + ': ' + e.message); } } return out; }""", rest)
    print('   actions played:', ' '.join(sorted(seen['act']))); print('   questions met:', len(seen['ask']), ' not met:', ' '.join(rest)); check('words: the questions that didn’t come up', not r, r); check('words: most questions came up in play', len(rest) <= 14, rest); pg.context.close()
def true(b):
    for s in SETS:
        w = f'true {name(s)}: '; pg = go(b, s, 'phone'); tot = {}; bad = []
        for seed in range(1, 11):
            r = pg.evaluate("""async seed => { const X = __BW, E = X.E, D = X.deep, T = window.T, bad = [], n = {}; T.seed(seed * 104729); const hit = k => n[k] = (n[k] || 0) + 1; let over = false;
              const num = (l, re) => { for (const t of l) { const m = re.exec(T.plain(t)); if (m) return +m[1]; } return null; };
              for (let i = 0; i < 420; i++) { if (!T.ready()) { over = true; break; } const S = X.S, w = S.cur, pd = S.pend[0]; let say = null, f = null, k = null;
                if (!S.pend.length) { const all = {}; for (const a of ['credit', 'draw', 'untag', 'purge']) if (D.actList().includes(a)) all[a] = D.actWhy(a); const m = T.rnd() < .25 ? Object.keys(all).filter(a => !all[a].no)[Math.floor(T.rnd() * 9)] : null;
                  if (m && X.act({t: m})) { X.flush(); const N = X.S, y = all[m].now, L = num(y, /(\\d+) actions? left/); hit(m); const q = N.phase === 'play' && !N.pend.length && N.cur === w;
                    if (m === 'credit' && num(y, /this makes (\\d+)/) !== N[w].cred && q) bad.push('credit: ' + y + ' / ' + N[w].cred); if (m === 'draw' && q && num(y, /this makes (\\d+)/) !== N[w].hand.length) bad.push('draw: ' + y + ' / ' + N[w].hand.length); if (q && (L || 0) !== N.clicks) bad.push(m + ' actions: ' + y + ' / ' + N.clicks); continue; } }
                else if (pd.k === 'enc') { const I = E.iceOf(S, S.run.k)[S.run.pos - 1], subs = E.cardOf(I.u).subs, cut = S.set ? S.run.cut : 0, L = E.legal(S), brk = L.filter(a => a.t === 'brk'), fire = L.find(a => a.t === 'fire');
                  if (brk.length && T.rnd() < .6) { const a = brk[Math.floor(T.rnd() * brk.length)], bits = a.m.toString(2).split('1').length - 1, x = D.sumNow(a.u, I.u, bits), av = E.avail(S), d = D.fireSum(subs, cut | a.m); if (X.act(a)) { X.flush(); const N = X.S; hit('cut'); const l = N.log.filter(q => q.v > S.v && /cut/.test(q.t)).map(q => q.t).join(' '), c = /for (\\d+) credit/.exec(l); if (c && +c[1] !== x.all) bad.push('cut: ' + x.w + ' / ' + l); if (x.all !== E.breakCost(S, a.u, I.u, bits) || x.strong + x.cut !== x.all) bad.push('sum: ' + x.w); if (d > S.B.hand.length) { hit('deadly'); if (N.phase === 'play') bad.push('not deadly: ' + JSON.stringify(subs) + ' cut ' + (cut | a.m)); } } continue; }
                  if (fire && T.rnd() < .8) { const d = D.fireSum(subs, cut), h = S.B.hand.length; if (X.act(fire)) { X.flush(); const N = X.S; hit('fire'); if (d > h) { hit('deadly'); if (N.phase === 'play' && !N.pend.length) bad.push('not deadly: ' + JSON.stringify(subs) + ' cut ' + cut + ' d' + d + ' h' + h); } } continue; } }
                T.move(.3); if (i % 60 === 0) await new Promise(q => setTimeout(q, 0)); } return {bad, n, over}; }""", seed)
            bad += r['bad']
            for k, v in r['n'].items(): tot[k] = tot.get(k, 0) + v
            if r['over']: pg.context.close(); pg = go(b, s, 'phone')
        check(w + 'what they promise is what happens', not bad, sorted(set(bad))[:5]); check(w + 'and it was tried often enough', tot.get('credit', 0) > 15 and tot.get('draw', 0) > 15 and tot.get('cut', 0) > 8 and tot.get('fire', 0) > 8, tot); print('  ', tot); check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
TO = "([k, seed]) => { const X = __BW, T = window.T, W = new Function('S', 'E', 'return ' + k); T.seed(seed); for (let i = 0; i < 600; i++) { if (!T.ready()) return false; if (W(X.S, X.E)) return true; T.move(.12); } return false; }"
def to(b, s, z, want, seeds=(3, 11, 29, 71, 303, 9001, 17, 23, 99, 1234)):
    for q in seeds:
        pg = go(b, s, z)
        if pg.evaluate(TO, [want, q]): pg.wait_for_timeout(1300); pg.evaluate(GATE); pg.wait_for_timeout(300); return pg
        pg.context.close()
    raise SystemExit('never came to: ' + want)
moves = lambda pg: pg.evaluate("() => __BW.G.moves.length")
SYN = "S.turn>2&&S.cur==='A'&&!S.pend.length&&S.clicks>1&&E.legal(S).some(a=>a.t==='adv')"; GH = "S.turn>3&&S.cur==='B'&&!S.pend.length&&S.clicks>1&&S.sites.some(x=>x.ice.length)&&S.B.cred>1"
def taps(b):
    for z, s in (('phone', None), ('mini', 'bmc'), ('sideways', 'e1')):
        for who, want, acts in (('A', SYN, ('credit', 'draw', 'adv', 'end')), ('B', GH, ('credit', 'draw', 'run', 'end'))):
            w = f'taps {z}, {name(s)}, {who}: '; pg = to(b, s, z, want)
            for a in acts:
                sel = {'credit': '[data-act=do][data-a=credit]', 'draw': '[data-act=do][data-a=draw]', 'adv': '[data-act=advpick]', 'run': '[data-act=runpick]', 'end': '[data-act=endturn]'}[a]; n = moves(pg)
                pg.click('#acts ' + sel); pg.wait_for_timeout(350); t = pg.inner_text('.sheet'); check(w + a + ': the first touch explains and does nothing', moves(pg) == n and 'Right now' in t, t[:80])
                r = pg.evaluate("() => { const b = document.querySelector('.sheet .whyb').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight + 14; }"); check(w + a + ': its button is on screen', r)
                pg.click('.sheet .whyb .btn:last-child'); pg.wait_for_timeout(500)
                if a == 'run':
                    k = pg.evaluate("() => 's' + __BW.S.sites.find(x => x.ice.length).no"); pg.evaluate("k => document.querySelector('.lane[data-lane=\"' + k + '\"]').click()", k); pg.wait_for_timeout(400); t = pg.inner_text('.sheet'); check(w + 'run: the server is explained before it starts', moves(pg) == n and 'in the way' in t and 'Right now' in t, t[:120]); pg.click('.sheet .whyb .btn:last-child'); pg.wait_for_timeout(500)
                elif a == 'adv' and pg.evaluate("() => !!__BW.ui.place"): pg.evaluate("() => { const e = document.querySelector('#pins .hot, #pins .t, .lane.t'); e && e.click(); }"); pg.wait_for_timeout(500)
                check(w + a + ': the second touch does it', moves(pg) == n + 1, (n, moves(pg))); 
                if a == acts[-1]: break
                if a == 'run' or pg.evaluate("() => __BW.S.pend.length || __BW.S.clicks < 1"): pg.context.close(); pg = to(b, s, z, want); continue
                pg.evaluate("() => __BW.flush()"); pg.wait_for_timeout(500)
                if pg.evaluate("() => __BW.S.clicks < 2"): pg.context.close(); pg = to(b, s, z, want)
            check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
    for s in ('bmc', 'e1'):                                    # clearing viruses takes a whole turn, so it has a check of its own: from the bar, and from the virus itself
        for how in ('bar', 'card'):
            pg = to(b, s, 'mini' if s == 'e1' else 'phone', "S.cur==='A'&&!S.pend.length&&E.legal(S).some(a=>a.t==='purge')", range(3, 40)); n = moves(pg)
            if how == 'bar': pg.click('#acts [data-act=askpurge]')
            else: pg.evaluate("() => { const x = __BW.S.B.rig.find(x => x.vir); document.querySelector('.rig [data-u=\"' + x.u + '\"]').click(); }"); pg.wait_for_selector('.insp [data-act=askpurge]'); pg.click('.insp [data-act=askpurge]')
            pg.wait_for_timeout(350); t = pg.inner_text('.sheet'); w = f'taps {name(s)}, clearing viruses from the {how}: '; check(w + 'the first touch explains', moves(pg) == n and 'Right now' in t and 'counter' in t, t[:120]); pg.click('.sheet .whyb .btn:last-child'); pg.wait_for_timeout(500)
            check(w + 'the second does it', moves(pg) == n + 1 and pg.evaluate("() => (__BW.S.fx || []).some(f => f.k === 'purge') || __BW.S.log.slice(-6).some(l => /virus/.test(l.t))") and not pg.errs, (n, moves(pg), pg.errs)); pg.context.close()
    pg = to(b, 'bmc', 'phone', GH); n = moves(pg); pg.click('[data-act=deepall]'); pg.wait_for_selector('.sheet .dl'); pg.click('.sheet .dl[data-a=draw]'); pg.wait_for_timeout(300); check('taps: the list leads to an action', 'Draw a card' in pg.inner_text('.sheet')); pg.click('.sheet .whyb [data-act=close]'); pg.wait_for_timeout(300); check('taps: and back to the list', pg.locator('.sheet .dl').count() > 3 and moves(pg) == n)
    a, c = pg.locator('.sheet [data-act=deepoff]'), None; a.click(); pg.wait_for_timeout(300); check('taps: “Stop explaining” switches it off', not pg.evaluate("() => __BW.prefs.deep") and not pg.locator('.sheet').count()); pg.click('#acts [data-act=do][data-a=credit]'); pg.wait_for_timeout(400); check('taps: with it off the first touch acts', moves(pg) == n + 1)
    pg.click('[data-act=menu]'); pg.wait_for_timeout(200); pg.click('.sheet [data-act=settings]'); pg.wait_for_timeout(300); check('taps: the settings have the switch', 'Explain everything' in pg.inner_text('.sheet')); pg.context.close()
    pg = to(b, None, 'phone', GH); n = moves(pg); p = pg.evaluate("() => { const r = document.querySelector('#acts [data-act=runpick]').getBoundingClientRect(), l = document.querySelector('.lane[data-lane=H] .lb').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, l.x + l.width / 2, l.y + l.height / 2]; }")
    pg.mouse.move(p[0], p[1]); pg.mouse.down(); [pg.mouse.move(p[0] + (p[2] - p[0]) * i / 12, p[1] + (p[3] - p[1]) * i / 12) for i in range(1, 13)]; pg.wait_for_timeout(200); pg.mouse.up(); pg.wait_for_timeout(500); t = pg.inner_text('.sheet') if pg.locator('.sheet').count() else ''; check('taps: a run dragged to the Boardroom asks first', moves(pg) == n and 'Run on the Boardroom' in t or 'Run on Boardroom' in t, t[:90]); pg.context.close()
FIT = """() => { const W = innerWidth, H = innerHeight, out = [], r = e => e.getBoundingClientRect(), P = document.querySelector('#panel'); if (!P) return ['no panel']; const seen = e => { const q = r(e), x = q.left + q.width / 2, y = q.top + q.height / 2; const t = document.elementFromPoint(x, y); return q.left >= -1 && q.right <= W + 1 && q.top >= -1 && q.bottom <= H + 1 && !!t && (e.contains(t) || t.contains(e)); };
 for (const e of P.querySelectorAll('.bs .btn')) if (!seen(e)) out.push('button: ' + e.innerText); const d = P.querySelector('.deep'); if (!d) out.push('no text'); else { const q = r(d), bs = P.querySelector('.bs'), top = bs ? r(bs).top : H; if (q.bottom > top + 3) out.push('text under the buttons by ' + Math.round(q.bottom - top)); }
 for (const e of P.querySelectorAll('.brk')) { const q = r(e), bs = P.querySelector('.bs'); if (bs && q.bottom - r(bs).top > q.height / 2) out.push('breaker under the buttons: ' + e.innerText.replace(/\\n/g, ' ')); }
 for (const e of P.querySelectorAll('.pp')) if (e.offsetParent && e.scrollHeight > e.clientHeight + 3 && !(__BW.S.pend[0].k === 'acc' && __BW.deep.LK(__BW.deep.stepWhy().sec.flat().join(' ')).includes(e.innerHTML.slice(0, 40)))) out.push('cut off: ' + e.innerText.slice(0, 90)); if (P.scrollWidth > P.clientWidth + 1) out.push('too wide');
 for (const e of document.querySelectorAll('#pins .srt, .srt')) if (e.offsetParent !== null && !seen(e)) out.push('line of the firewall: ' + e.innerText.replace(/\\n/g, ' ')); return out; }"""
def cards(b):
    for s in SETS:
        w = f'cards {name(s)}: '; seen = {}; bad = []; pg = go(b, s, 'phone')
        for seed in range(1, 9):
            r = pg.evaluate("""async seed => { const X = __BW, E = X.E, D = X.deep, T = window.T, seen = {}, bad = []; T.seed(seed * 3571); let over = false;
              for (let i = 0; i < 300; i++) { if (!T.ready()) { over = true; break; } if (!X.S.pend.length && !X.S.run && T.rnd() < .5) { D.render(); const n = X.G.moves.length;
                  for (const e of [...document.querySelectorAll('#g [data-act=card], #pins [data-act=card], #hand .card')].map(e => [e, e.closest('#hand')])) { if (!e[0].isConnected || e[1] && (e[0].classList.contains('gone') || !X.S[X.S.cur].hand.includes(+e[0].dataset.u))) continue; e[0].click(); const I = document.querySelector('.insp'); if (!I) continue; const acts = [...I.querySelectorAll('.bs .btn')], box = I.querySelector('.deepb'), t = box ? box.innerText : '';
                    if (e[1]) { seen.hand = (seen.hand || 0) + 1; if (!t.trim() || T.holes(t)) bad.push('hand: ' + I.innerText.slice(0, 90)); }
                    else if (acts.length) { for (const a of acts) { const k = a.dataset.act || 'no'; seen[k] = (seen[k] || 0) + 1; } if (!box || box.querySelectorAll('li').length < new Set(acts.map(a => a.dataset.act || 'doadv')).size || T.holes(t)) bad.push(acts.map(a => a.dataset.act + ' ' + a.innerText).join(', ') + ' / ' + t.slice(0, 120)); }
                    const c = document.querySelector('#layer [data-act=close]'); if (c) c.click(); X.ui.sheet = null; } if (X.G.moves.length !== n) bad.push('a move was made'); }
                T.move(.3); if (i % 20 === 0) await new Promise(q => setTimeout(q, 0)); } return {seen, bad, over}; }""", seed)
            bad += r['bad']
            for k, v in r['seen'].items(): seen[k] = seen.get(k, 0) + v
            if r['over']: pg.context.close(); pg = go(b, s, 'phone')
        print('  ', seen); check(w + 'every button under a card is explained', not bad and seen.get('hand', 0) > 50 and seen.get('dorun', 0) > 10 and seen.get('doarm', 0) > 10, (seen, sorted(set(bad))[:5])); check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
    # a firewall of your own, up close, on small screens: the card stays readable and opens its page wherever it's touched, the buttons stay too
    for z, s in (('mini', None), ('mini', 'bmc'), ('se', 'e1'), ('sideways', 'bmc')):
        pg = to(b, s, z, "S.turn>2&&S.cur==='A'&&!S.pend.length&&S.sites.concat([]).length>0&&(S.sites.some(x=>x.ice.some(i=>!i.rez)))"); pg.evaluate("() => { const g = [...document.querySelectorAll('#pins .gate')].find(e => e.querySelector('i')); g.click(); }"); pg.wait_for_timeout(500)
        r = pg.evaluate("() => { const q = s => document.querySelector('.insp ' + s).getBoundingClientRect(), c = q('.big'), b = q('.bs'), at = y => { const e = document.elementFromPoint(c.left + c.width / 2, c.top + c.height * y); return !!e && !!e.closest('.big[data-act=cardref]'); }; return {h: Math.round(c.height), d: at(.25) && at(.5) && at(.8), b: b.bottom <= innerHeight && b.top > 0}; }")
        check(f'cards {z}, {name(s)}: up close the card stays readable', r['h'] >= 180 and r['d'] and r['b'], r); pg.context.close()
    # an action that isn't possible: the button is dim, a touch says why, and nothing moves
    for z, s in (('mini', None), ('sideways', 'bmc')):
        for what, want, poke, sel in (('advance with nothing to advance', "S.turn<3&&S.cur==='A'&&!S.pend.length&&!E.legal(S).some(a=>a.t==='adv')", '', '[data-act=advpick]'), ('draw from an empty deck', GH, '__BW.S.B.deck.length = 0', '[data-act=do][data-a=draw]'), ('lose a tag without credits', GH, '__BW.S.B.tags = 1; __BW.S.B.cred = 1', '[data-act=do][data-a=untag]')):
            pg = to(b, s, z, want, range(3, 40)); pg.evaluate('() => { ' + poke + "; __BW.deep.render(); }"); pg.wait_for_timeout(250); n = moves(pg); dim = pg.evaluate("q => +getComputedStyle(document.querySelector('#acts ' + q)).opacity", sel); pg.click('#acts ' + sel); pg.wait_for_timeout(350); t = pg.inner_text('.sheet'); off = pg.evaluate("() => document.querySelector('.sheet .whyb .btn:last-child').disabled")
            check(f'cards {z}, {name(s)}: {what}: dim, and it says why', dim < .6 and off and 'not possible now' in t and moves(pg) == n and len(pg.locator('.sheet .whyb + .dimt').inner_text()) > 12 and not pg.errs, (dim, off, t[:200], pg.errs)); pg.context.close()
def fit(b):
    for z in SIZES:
        for s in SETS:
            w = f'fit {z}, {name(s)}: '; bad = {}; n = 0; pg = go(b, s, z)
            for seed in (5, 41):
                pg.evaluate("n => window.T.seed(n * 31337)", seed)
                for _ in range(22):
                    ok = pg.evaluate("() => { const X = __BW, T = window.T; for (let i = 0; i < 160; i++) { if (!T.ready()) return false; T.move(.2); X.flush(); const g = document.querySelector('[data-act=gateok]'); if (g) g.click(); const p = X.S.pend[0]; if (X.S.phase === 'play' && p && (p.k === 'enc' || p.k === 'jack' || p.k === 'acc' || T.rnd() < .5) && !['who', 'deck', 'mull', 'disc'].includes(p.k)) return true; } return null; }")
                    if not ok: break
                    pg.wait_for_timeout(950); k = pg.evaluate("() => (__BW.S.pend[0] || {}).k"); n += 1
                    for x in pg.evaluate(FIT): bad.setdefault(f'{k}: {x}', 0); bad[f'{k}: {x}'] += 1
                    if n % 9 == 0 and k and pg.locator('.deep:not([disabled])').count(): pg.click('.deep'); pg.wait_for_timeout(250); (pg.locator('.sheet').count() and pg.evaluate("() => document.querySelector('.sheet').scrollWidth <= document.querySelector('.sheet').clientWidth + 1")) or bad.setdefault('page: ' + str(k), 1); X.shut(pg)
                if ok is False: pg.context.close(); pg = go(b, s, z)
            check(w + f'everything in reach in {n} moments', not bad and n > 20, (n, sorted(bad.items(), key=lambda q: -q[1])[:7])); check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
LEAK = """async seed => { const X = __BW, E = X.E, D = X.deep, T = window.T, bad = [], n = {}; T.seed(seed * 65537); let over = false; const esc = t => t.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
 for (let i = 0; i < 420; i++) { if (!T.ready()) { over = true; break; } const S = X.S, pd = S.pend[0]; if (pd) { const me = E.actor(S), w = me === 'A' ? 'B' : 'A', G = X.G, was = G.ai; let y = null; G.ai = {seat: me, lvl: 2}; try { y = D.stepWhy(); } catch (e) { bad.push(pd.k + ': ' + e.message); } G.ai = was; n[pd.k] = (n[pd.k] || 0) + 1;
   if (y) { const t = T.plain(D.LK([y.s, ...y.sec.flat()].join(' '))), spots = E.servers(S).flatMap(k => [...E.iceOf(S, k), ...((E.site(S, k) || {}).root ? [E.site(S, k).root] : []), ...E.upsOf(S, k)]), down = spots.filter(o => !o.rez).map(o => o.u), R = S.run, acc = R && R.acc ? R.acc[R.ai] : -1, deckLook = !!S.set && acc >= 0 && S.A.deck.includes(acc);      // (with Blackwire's own decks both sides are told what lies on top)
     const hid = (w === 'A' ? [...S.B.hand, ...S.B.deck, ...S.A.deck] : [...S.A.hand, ...S.A.deck, ...S.B.deck, ...down, ...E.fd(S)]).filter(u => u !== acc || deckLook && w === 'A'), open = new Set([...S.A.arch.filter(u => !E.fd(S).includes(u)), ...S.B.heap, ...S.A.scored, ...S.B.scored, ...S.B.rig.map(x => x.u), ...spots.filter(o => o.rez).map(o => o.u), ...(w === 'A' ? [...S.A.hand, ...down, ...E.fd(S)] : S.B.hand), ...(acc >= 0 && !(deckLook && w === 'A') ? [acc] : [])].map(u => E.cardOf(u).n));
     for (const c of new Set(hid.map(u => E.cardOf(u).n))) if (!open.has(c) && new RegExp('(^|[^\\\\p{L}])' + esc(c) + '($|[^\\\\p{L}])', 'u').test(t)) bad.push(pd.k + ' names ' + c + ': ' + t.slice(0, 120));
     if (!['jack', 'enc', 'acc', 'disc'].includes(pd.k) && t.trim() !== 'Nothing for you to do: the game goes on as soon as they’ve chosen.') bad.push(pd.k + ' says ' + t.slice(0, 120)); if (['score', 'mer', 'merP'].includes(pd.k)) bad.push(pd.k + ' shows that there is something to choose'); } }
  if (pd && E.actor(S) === 'B') { const was = X.ui.gate; X.ui.gate = 'B'; let y = null; try { y = D.stepWhy(); } catch (e) { bad.push('B looking on, ' + pd.k + ': ' + e.message); } X.ui.gate = was; if (y && /your firewalls work by|They pay to cut|Their breakers|What the Ghost has|is their secret|They can go on or leave|What they found|The Ghost holds \\d/.test(T.plain(y.s + y.sec.flat().join(' ')))) bad.push('the Ghost reads the Syndicate’s text, ' + pd.k + ': ' + y.s.slice(0, 120)); n.voice = (n.voice || 0) + 1; }
  { const w = E.actor(S), t = T.texts().map(q => q[1].map(x => T.plain(D.LK(x))).join(' ')).join(' ').replace(/and play Kill Switch/g, ''), spots = E.servers(S).flatMap(k => [...E.iceOf(S, k), ...((E.site(S, k) || {}).root ? [E.site(S, k).root] : []), ...E.upsOf(S, k)]), down = spots.filter(o => !o.rez).map(o => o.u), R = S.run, acc = R && R.acc ? R.acc[R.ai] : -1, mine = pd ? E.opts(S, pd).map(o => o.u).filter(u => u != null) : [];
    const hid = (w === 'A' ? [...S.B.hand, ...S.B.deck, ...S.A.deck] : [...S.A.hand, ...S.A.deck, ...S.B.deck, ...down, ...E.fd(S)]).filter(u => u !== acc && !mine.includes(u)), open = new Set([...S.A.arch.filter(u => !E.fd(S).includes(u)), ...S.B.heap, ...S.A.scored, ...S.B.scored, ...S.B.rig.map(x => x.u), ...spots.filter(o => o.rez).map(o => o.u), ...(w === 'A' ? [...S.A.hand, ...down, ...E.fd(S)] : S.B.hand), acc, ...mine].filter(u => u >= 0).map(u => E.cardOf(u).n)); n.own = (n.own || 0) + 1;
    for (const c of new Set(hid.map(u => E.cardOf(u).n))) if (!open.has(c) && !(D.qCard && pd && D.qCard(pd) && (E.C[D.qCard(pd)] || {}).n === c) && new RegExp('(^|[^\\p{L}])' + esc(c) + '($|[^\\p{L}])', 'u').test(t)) bad.push('own ' + w + (pd ? ' ' + pd.k : '') + ' names ' + c + ': ' + t.slice(Math.max(0, t.indexOf(c) - 70), t.indexOf(c) + 50)); }
  T.move(.3); if (i % 60 === 0) await new Promise(q => setTimeout(q, 0)); } return {bad, n, over}; }"""
# a project scored and taken back at once: its announcement goes with it (with the switch on or off)
SCORES = "S.cur==='A'&&!S.pend.length&&S.clicks>1&&E.legal(S).some(a=>a.t==='adv'&&a.p==null&&(x=>x&&E.cardOf(x.u).k==='project'&&(x.prog||0)+1>=E.cardOf(x.u).req)((S.sites[+a.s]||{}).root))"
SCORE = """async () => { const X = __BW, E = X.E, S = X.S, a = E.legal(S).find(a => { const x = a.t === 'adv' && a.p == null && (S.sites[+a.s] || {}).root; return x && E.cardOf(x.u).k === 'project' && (x.prog || 0) + 1 >= E.cardOf(x.u).req; }), n = E.cardOf(S.sites[+a.s].root.u).n;
  const up = () => [...document.querySelectorAll('#fx > *')].some(e => e.textContent.includes(n)), wait = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms; ) { if (f()) return true; await new Promise(r => setTimeout(r, 25)); } return false; };
  await wait(() => !X.playing && X.canAct(), 8000); const did = X.act(a) && X.S.A.scored.length === S.A.scored.length + 1, shown = await wait(up, 6000), can = X.canUndo(); X.act({t: 'undo'}); await wait(() => (X.V.fx || []).some(f => f.k === 'undo'), 3000); await new Promise(r => setTimeout(r, 60)); return {n, did, shown, can, still: up(), back: X.S.A.scored.length === S.A.scored.length}; }"""
def leaks(b):
    for z, s in (('phone', None), ('mini', 'bmc'), ('se', 'e1')):
        for go_ in range(6):                                       # some scores show something new and so can't be taken back: then another table
            pg = to(b, s, z, SCORES, range(go_ * 40 + 1, go_ * 40 + 40)); r = pg.evaluate(SCORE)
            if r['can'] or not r['did']: break
            pg.context.close()
        check(f"leaks {z}, {name(s)}: a score taken back takes its announcement along", r['did'] and r['shown'] and r['can'] and r['back'] and not r['still'], r); pg.context.close()
    for s in SETS:
        w = f'leaks {name(s)}: '; pg = go(b, s, 'phone'); bad = []; tot = {}
        for seed in range(1, 13):
            r = pg.evaluate(LEAK, seed); bad += r['bad']
            for k, v in r['n'].items(): tot[k] = tot.get(k, 0) + v
            if r['over']: pg.context.close(); pg = go(b, s, 'phone')
        check(w + f'the other side learns nothing ({sum(tot.values())} moments, {len(tot)} kinds)', not bad and tot.get('acc', 0) > 20, (tot, sorted(set(bad))[:6])); check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
def page(b):
    for z, s in (('phone', None), ('mini', 'bmc'), ('sideways', 'e1')):
        for deep in (False, True):
            w = f'page {z}, {name(s)}{", explaining" if deep else ""}: '; pg = to(b, s, z, "S.turn>5&&S.cur==='B'&&!S.pend.length&&S.B.hand.length>0&&S.B.rig.length>0&&S.sites.some(x=>x.ice.some(i=>!i.rez))&&S.B.heap.length>0"); pg.evaluate("d => { __BW.prefs.deep = d; __BW.deep.render(); }", deep); pg.wait_for_timeout(200)
            for what, sel in (('a card in your hand', '#hand .card'), ('a card in your rig', '.rig .rc, [data-act=rig], [data-rig]')):
                pg.evaluate("q => document.querySelector(q).click()", sel); pg.wait_for_selector('.insp .big'); pg.wait_for_timeout(350); nme = pg.inner_text('.insp .big h3'); n = moves(pg); pg.evaluate("() => document.querySelector('.insp .big .ba').click()"); pg.wait_for_timeout(350); t = pg.inner_text('.sheet') if pg.locator('.sheet').count() else ''
                check(w + what + ': a touch opens its page', nme in t and len(t) > len(nme) + 120 and moves(pg) == n, t[:100]); check(w + what + ': “Back to the card”', 'Back to the card' in t, t[-60:]); X.shut(pg); check(w + what + ': closing goes back to it', pg.locator('.insp .big').count() == 1 and pg.inner_text('.insp .big h3') == nme); X.shut(pg); check(w + what + ': and then to the board', not pg.locator('.insp, .sheet').count())
            g = pg.locator('#pins .gate').first; r = pg.evaluate("() => { const e = [...document.querySelectorAll('#pins .gate, #pins .root')].find(x => /^Face-down/.test(x.getAttribute('aria-label') || '')); if (!e) return null; e.click(); return true; }"); pg.wait_for_timeout(400)
            if r: check(w + 'a card back has no page', not pg.locator('.insp [data-act=cardref]').count()); X.shut(pg)
            # a page lying over your own card is gone when the phone is passed on
            pg.evaluate("() => document.querySelector('#hand .card').click()"); pg.wait_for_selector('.insp .big'); pg.evaluate("() => document.querySelector('.insp .big .ba').click()"); pg.wait_for_timeout(200)
            pg.evaluate("() => { const X = __BW; for (let i = 0; i < 6 && X.S.cur === 'B'; i++) { const L = X.E.legal(X.S); X.act(L.find(a => a.t === 'end') || L[0]); } X.flush(); }"); pg.wait_for_timeout(700); check(w + 'a page doesn’t outlive the pass-the-phone screen', pg.locator('[data-act=gateok]').count() == 1 and not pg.locator('.sheet, .insp').count(), pg.evaluate("() => ({gate: __BW.ui.gate, sheet: __BW.ui.sheet && __BW.ui.sheet.k})")); check(w + 'no errors', not pg.errs, pg.errs[:3]); pg.context.close()
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default='words,true,taps,cards,fit,leaks,page'); ap.add_argument('--sizes', default='mini,sideways,se,phone'); o = ap.parse_args(); SIZES = o.sizes.split(',')
    srv = ThreadingHTTPServer(('127.0.0.1', 0), R.H); threading.Thread(target=srv.serve_forever, daemon=True).start(); R.URL = R.LIVE or f'http://127.0.0.1:{srv.server_port}/index.html'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for part in o.only.split(','): globals()[part](b)
        b.close()
    print(len(R.bad), 'failed'); sys.exit(1 if R.bad else 0)
