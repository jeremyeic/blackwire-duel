#!/usr/bin/env python3
"""The Gateway decks in the browser: whole games by real taps, two devices, a table, saved games, rematches, and what each screen gives away.
Run: <venv>/bin/python tests/e2e_gateway.py [--only name] [--shots DIR]      SEED and STEPS from the environment"""
import json, os, random, subprocess, sys, tempfile, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e, ui
from e2e import Phone, new_ctx, check, no_errors, bar, dismiss, wait_moves, URL, PHONE
from playwright.sync_api import sync_playwright
SEED = int(os.environ.get('SEED', 1)); STEPS = int(os.environ.get('STEPS', 140)); HID = open(os.path.join(e2e.ROOT, 'tests', 'gateway_hidden.js')).read()
used = {}                                                    # kinds of moves made through the page

def prefs(ph, **kw):
    if kw.get('exp') == 'e1': kw.update(el=True, exp='b')
    ph.page.goto(URL); ph.ev("p => localStorage.setItem('blackwire.prefs', JSON.stringify(Object.assign({fast:true,gfx:1,coach:false,gw:true,exp:'bmc',explain:%s}, p)))" % ('true' if e2e.DEEP else 'false'), kw); ph.page.goto(URL)
def setof(exp): return 'e1' if exp == 'e1' else 's' + exp
WAITS = [0]                                                   # DEEP=1: scans of a screen that only waits, with an explanation on it
def leaks(ph, who, deep=False):
    if e2e.DEEP and ph.ev("() => !!window.__BW.V && !window.__BW.canAct() && !!document.querySelector('.deep')"): WAITS[0] += 1
    return ph.ev('([who, deep]) => { %s }' % HID, [who, deep])

def gmove(p, a):
    """One legal move by real taps. The Gateway's own moves here, the others as in the classic game."""
    t = a['t']; used[t + ('+' if a.get('p') is not None else '')] = 1; card = f'#hand .card[data-u="{a.get("u")}"]'
    def spot(o, at): p.locator(f'#pins [data-u="{o}"], #pins [data-at="{at}"]').first.dispatch_event('click')
    def lanekey(k): return p.evaluate("k => 'RHX'.includes(k) ? k : 's' + __BW.S.sites[+k].no", k)
    def one(a):
        i = p.evaluate("a => __BW.ui.sheet.list.findIndex(x => JSON.stringify(x.a) === JSON.stringify(a))", a); assert i >= 0, 'not in the list: %s' % a; p.click(f'#layer [data-act=one][data-i="{i}"]')
    if t == 'pick':
        if p.query_selector(f'[data-act=pickc][data-i="{a["i"]}"]'): p.click(f'[data-act=pickc][data-i="{a["i"]}"]')
        p.click(f'[data-act=pick][data-i="{a["i"]}"]')
    elif t in ('weak', 'carn'): p.click(f'#panel [data-a={t}]')
    elif t == 'cut':
        left = p.evaluate("() => { const S=__BW.S, I=__BW.E.iceOf(S,S.run.k)[S.run.pos-1]; return __BW.E.cardOf(I.u).subs.filter((x,i)=>!(S.run.cut&(1<<i))).length; }")
        p.click('[data-act=cutby]' + (f'[data-u="{a["u"]}"]' if a.get('u') is not None else ':not([data-u])'))
        if left > 1: p.click(f'[data-act=bsub][data-i="{a["i"]}"]')
    elif t == 'purge':
        p.click('[data-act=askpurge]')
        p.click('.sheet .whyb .btn:last-child' if ui.explains(p) else '[data-act=confirmok]')
    elif t in ('use', 'trashc'):
        q = p.evaluate("u => { const S=__BW.S; for(const k of __BW.E.servers(S)){ const s=__BW.E.site(S,k); if(s&&s.root&&s.root.u===u) return k; } return null; }", a['u'])
        if q is None: p.locator(f'#g [data-act=card][data-u="{a["u"]}"]').first.dispatch_event('click')
        else: spot(a['u'], 's:r')
        p.click('.insp [data-act=%s]' % ('douse' if t == 'use' else 'dotrashc'))
        if a.get('k'): ui.tap_lane(p, a['k'])
    elif t in ('adv', 'rez', 'arm'):
        k = a['s'] if t == 'adv' else a['k']; q = a.get('p') or 'r'
        u = p.evaluate("([k,q]) => { const E=__BW.E, S=__BW.S; return q==='r'?E.site(S,k).root.u:q[0]==='u'?E.upsOf(S,k)[+q.slice(1)].u:E.iceOf(S,k)[+q].u; }", [k, q])
        spot(u, f'{lanekey(k)}:{q}'); p.click('.insp [data-act=%s]' % {'adv': 'doadv', 'rez': 'dorez', 'arm': 'doarm'}[t])
        if t == 'arm' and p.query_selector('.insp'): p.click('.insp [data-act=close]')
    elif t == 'op' and p.evaluate('u => __BW.S.A.arch.includes(u)', a['u']):      # Petty Cash, from the Archive
        ui.tap_site(p, 'X'); p.locator(f'#layer [data-u="{a["u"]}"]').first.click(); p.click('.insp [data-act=playarch]')
    elif t == 'op' or t == 'install' and a.get('p') is not None or t == 'install' and a.get('to') is None:
        ui.still(p, card); p.locator(card).first.click(position={'x': 12, 'y': 40}); p.click('.insp [data-act=playcard]')
        if p.evaluate("() => !!(__BW.ui.sheet && __BW.ui.sheet.k === 'one')"): one(a)
    elif t == 'install':
        ui.still(p, card); p.locator(card).first.click(position={'x': 12, 'y': 40}); p.click('.insp [data-act=choose]'); ui.tap_lane(p, a['to'])
    elif t == 'event' and a.get('k'):
        ui.still(p, card); p.locator(card).first.click(position={'x': 12, 'y': 40}); p.click('.insp [data-act=choose]'); ui.tap_lane(p, a['k'])
    else: ui.move(p, a, 'tap')

W = {'credit': 1, 'draw': 1.2, 'end': .1, 'arm': .15, 'rez': .5, 'install': 4, 'adv': 4, 'run': 3, 'op': 3, 'event': 3, 'use': 3, 'go': 5, 'jack': .5, 'brk': 3, 'cut': 2, 'take': 9, 'trash': 4, 'carn': 3, 'pick': 2, 'purge': .3}
def choose(ph, rng, table=False):
    L = ph.ev('t => window.__BW.canAct() ? window.__BW.E.legal(window.__BW.S).filter(a => !t || window.__BW.tableMay(a)) : []', table)
    if not L: return None
    if any(a['t'] == 'take' for a in L): L = [a for a in L if a['t'] != 'carn']      # a project is stolen: there's no button to trash it with Carnivore
    by = {}
    for a in L: by.setdefault(a['t'], []).append(a)
    k = rng.choices(list(by), weights=[W.get(t, 1) for t in by])[0]; return rng.choice(by[k])
def do(ph, a, label):
    ui.idle(ph.page); bar(ph); n = ph.moves()
    try: gmove(ph.page, a)
    except Exception as e: ph.shot('fail-' + label); check(label + ': by taps: ' + json.dumps(a), False, str(e)[:500]); return False
    return check(label + ': move registered', True) if False else (wait_moves(ph, n + 1, 6) or check(label + ': move registered ' + json.dumps(a), False, ph.ev('() => JSON.stringify(window.__BW.S.pend)')))

TAPS = ('bmc', '', 'c', 'bm')
def t_tapse(browser):
    global TAPS; was = TAPS; TAPS = ('e1', 'e1', 'e1')
    try: t_taps(browser)
    finally: TAPS = was
def t_taps(browser):
    """Whole games on one device, by taps only, with the pass-the-phone screens on."""
    for g, exp in enumerate(TAPS):
        ph = Phone(new_ctx(browser), 'taps ' + exp); prefs(ph, exp=exp); rng = random.Random(SEED * 100 + g); ph.click('[data-act=local]'); time.sleep(.3); n = 0; found = []; gates = 0
        check(f'taps [{exp}]: the switches decide the cards', ph.ev('() => window.__BW.S.set') == setof(exp), ph.ev('() => window.__BW.S.set'))
        while n < 420 and ph.ev('() => window.__BW.S.phase') != 'over':
            ui.idle(ph.page, 0)
            if ph.ev('() => !!window.__BW.ui.gate'):
                gates += 1; hand = ph.ev("() => { const W=innerWidth, H=innerHeight; for (const x of [.1,.3,.5,.7,.9]) for (const y of [.02,.2,.5,.8,.98]) { const e=document.elementFromPoint(W*x,H*y); if (!e || !e.closest('.gatec')) return e ? e.outerHTML.slice(0,80) : 'nothing'; } return ''; }"); names = ph.ev("() => { const S=window.__BW.S, E=window.__BW.E; const t=document.querySelector('.gatec').innerText; return [...S.A.hand, ...S.B.hand].map(u=>E.cardOf(u).n).filter(n=>t.includes(n) && !S.log.some(l=>l.t.includes(n))); }")
                if hand or names: found.append(('a hand behind the pass screen', hand, names))
            dismiss(ph); who = ph.ev('() => window.__BW.E.actor(window.__BW.S)'); a = choose(ph, rng)
            if a is None: time.sleep(.1); n += 1; continue
            for f in leaks(ph, who, n % 12 == 5):
                if f not in found: found.append(f)
            if not do(ph, a, f'taps [{exp}]'): break
            n += 1
        over = ph.ev('() => window.__BW.S.phase') == 'over'; check(f'taps [{exp}]: a whole game by taps ({n} moves, {gates} hand-overs)', over); check(f'taps [{exp}]: nothing of the other side on screen', not found, found[:6])
        if over: ui.idle(ph.page, 900); ph.shot('g-over-' + (exp or 'base')); check(f'taps [{exp}]: the last screen names the winner', ph.ev('() => window.__BW.S.names[window.__BW.S.winner.who]') in ph.page.locator('.over h2').inner_text())
        no_errors(f'taps [{exp}]', ph); ph.ctx.close()

def in_step(ps): return len({p.hash() for p in ps}) == 1
def play(ps, rng, steps, label, table=None, found=None):
    """ps: the players' devices by seat; table: a third one that also makes open moves"""
    al = list(ps.values()) + ([table] if table else []); by = {'table': 0, 'players': 0}
    for i in range(steps):
        if al[0].ev('() => window.__BW.S.phase') == 'over': break
        for p in al: ui.idle(p.page, 0); dismiss(p)
        if found is not None:
            for who, p in list(ps.items()) + ([('T', table)] if table else []):
                for f in leaks(p, who, i % 9 == 4):
                    if (who, f) not in found: found.append((who, f)); p.shot('leak-%s-%d' % (who, len(found)))
        me = next((p for p in ps.values() if p.ev('() => window.__BW.canAct()')), None); src = 'players'; a = None
        if table and rng.random() < .5:
            a = choose(table, rng, True)
            if a: me, src = table, 'table'
        if a is None: a = choose(me, rng) if me else None
        if a is None: time.sleep(.2); continue
        n = al[0].moves()
        if not do(me, a, label): return None
        by[src] += 1
        if not all(wait_moves(p, n + 1, 15) for p in al): check(label + ': everyone gets move %d' % (n + 1), False, [p.moves() for p in al]); return None
        if not in_step(al):
            time.sleep(.5)
            if not in_step(al): check(label + ': in step after move %d' % n, False, a); return None
        if rng.random() < .04 and me.ev('() => window.__BW.canUndo()'):
            ui.idle(me.page); dismiss(me)
            if not me.page.locator('[data-act=undo]').count() and me.name.startswith('old'): continue             # the version before this one had no button while it waited
            if not me.page.locator('[data-act=undo]').count(): me.shot('no-undo'); check(label + ': Take back is on screen when it is allowed', False, (me.name, json.dumps(a), me.ev('() => JSON.stringify({pend: window.__BW.S.pend, cur: window.__BW.S.cur, sheet: window.__BW.ui.sheet, place: !!window.__BW.ui.place, run: !!window.__BW.S.run, cls: document.body.className, tq: window.__BW.ui.toastQ, inv: !!window.__BW.ui.invite, can: window.__BW.canUndo()})'))); continue
            me.page.locator('[data-act=undo]').last.click(); me.click('[data-act=undook]')
            check(label + ': a take-back reaches everyone', all(wait_moves(p, n + 2, 12) for p in al) and in_step(al))
    return by

def host(ph, name, seat='A'):
    ph.page.fill('#myname', name); ph.click(f'[data-act=hseat][data-s="{seat}"]'); ph.click('[data-act=hostnet]'); time.sleep(.3); bar(ph); return ph.ev('() => window.__BW.G.gid')
def join(ph, name, code, wait=True):
    ph.page.fill('#myname', name); ph.click('[data-act=joinnet]'); ph.page.fill('#jcode', code); ph.click('[data-act=joingo]')
    if wait: ph.page.wait_for_function('() => window.__BW.G && window.__BW.G.mySeat', timeout=15000)

def t_two(browser):
    """Two devices: the guest takes the host's cards whatever its own switches say; then a table joins, and a rematch changes the cards."""
    A = Phone(new_ctx(browser), 'A'); B = Phone(new_ctx(browser), 'B'); T = Phone(new_ctx(browser), 'T'); rng = random.Random(SEED + 40); prefs(A, exp='bmc'); prefs(B, gw=False, exp=''); prefs(T, gw=False)
    code = host(A, 'Ana'); join(B, 'Ben', code); A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000); B.page.wait_for_function('() => window.__BW.G.known !== false', timeout=10000)
    check('two: the guest plays with the host’s cards', B.ev('() => window.__BW.S.set') == 'sbmc' and in_step((A, B)), (B.ev('() => window.__BW.S.set'), A.hash(), B.hash()))
    check('two: the guest’s own switches stay as they were', B.ev("() => JSON.parse(localStorage.getItem('blackwire.prefs')).gw") is False)
    found = []; ps = {'A': A, 'B': B}; ok = play(ps, rng, 30, 'two', None, found); check('two: 30 moves in step', ok)
    # a saved game opens again with its own cards, with the switches changed meanwhile
    h = A.hash(); A.ev("() => { const p = JSON.parse(localStorage.getItem('blackwire.prefs')); p.gw = false; localStorage.setItem('blackwire.prefs', JSON.stringify(p)); }"); A.page.reload(); A.page.wait_for_function('() => window.__BW && window.__BW.G && window.__BW.S', timeout=15000); time.sleep(.6)
    check('two: a reopened game keeps its cards', A.hash() == h and A.ev('() => window.__BW.S.set') == 'sbmc', (A.hash(), h))
    if A.ev('() => window.__BW.S.phase') == 'over': return check('two: the game lasts long enough to test (try another SEED)', False)
    T.page.set_viewport_size({'width': 820, 'height': 1180}); T.click('[data-act=astable]'); T.page.fill('#jcode', code); T.click('[data-act=joingo]'); T.page.wait_for_function('n => window.__BW.G && window.__BW.G.moves.length >= n && window.__BW.G.known !== false', arg=A.moves(), timeout=20000); time.sleep(.4)
    check('two: the table catches up with the right cards', in_step((A, B, T)), [p.hash() for p in (A, B, T)])
    ok = play(ps, rng, STEPS, 'two+table', T, found); check('two: moves from the table and the players', ok, ok); both = ok or {}; check('two: no screen shows what it must not', not found, found[:8])
    if A.ev('() => window.__BW.S.phase') == 'over': ui.idle(A.page, 700)
    # a rematch with other cards
    A.ev("() => { const X = window.__BW; if (X.S.phase !== 'over') return; }"); bar(A)
    if A.ev('() => window.__BW.S.phase') == 'over' and A.visible('.over [data-act=rematch]'): A.click('.over [data-act=rematch]') if not A.page.locator('.over [data-act=askrematch]').count() else A.click('.over [data-act=askrematch]')
    else: A.click('[data-act=menu]'); A.click('[data-act=askrematch]')
    if A.page.locator('.sheet [data-act=cardexp]').count():
        A.click('.sheet [data-act=cardexp][data-k="m"]'); A.click('.sheet [data-act=confirmok]')
        for p in (B, T): p.page.wait_for_selector('[data-act=invjoin]', timeout=15000); p.click('[data-act=invjoin]')
        B.page.wait_for_function('() => window.__BW.S && window.__BW.S.set === "sbc" && window.__BW.G.known !== false', timeout=15000)
        time.sleep(.5); check('two: a rematch with other cards reaches the guest', A.ev('() => window.__BW.S.set') == 'sbc' and in_step((A, B)), (A.ev('() => window.__BW.S.set'), B.ev('() => window.__BW.S.set')))
        for p in (A, B): bar(p)
        seats = {p.ev('() => window.__BW.G.mySeat'): p for p in (A, B)}; check('two: sides are swapped', seats.get('A') is B, list(seats)); T.page.wait_for_function('() => window.__BW.S && window.__BW.S.set === "sbc"', timeout=15000); bar(T); found = []; ok = play(seats, rng, STEPS, 'rematch', T, found); check('two: the rematch plays in step, with the table', ok, ok); check('two: no screen shows what it must not in the rematch', not found, found[:8])
        n = {k: both.get(k, 0) + (ok or {}).get(k, 0) for k in ('table', 'players')}; check('two: moves came from the table and the players', min(n.values()) > 10, n)
    else: check('two: the rematch offers the cards', False)
    no_errors('two', A, B, T); [p.ctx.close() for p in (A, B, T)]

def t_twoe(browser):
    """Elevation on two devices and a table: each picks a deck on their own device, the guest's own switches don't matter, a rematch goes back to other cards."""
    A = Phone(new_ctx(browser), 'A'); B = Phone(new_ctx(browser), 'B'); T = Phone(new_ctx(browser), 'T'); rng = random.Random(SEED + 60); prefs(A, exp='e1'); prefs(B, gw=False, exp=''); prefs(T, gw=False)
    code = host(A, 'Ana'); join(B, 'Ben', code); A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000); B.page.wait_for_function('() => window.__BW.G.known !== false', timeout=10000); bar(B)
    check('twoe: the guest plays with the host’s cards', B.ev('() => window.__BW.S.set') == 'e1' and in_step((A, B)), (B.ev('() => window.__BW.S.set'), A.hash(), B.hash())); check('twoe: the guest’s own switches stay as they were', B.ev("() => JSON.parse(localStorage.getItem('blackwire.prefs')).el") is None)
    check('twoe: the host picks first, the guest waits', A.page.locator('.whoc.deck').count() == 6 and B.page.locator('.whoc.deck').count() == 0, (A.page.locator('.whoc.deck').count(), B.page.locator('.whoc.deck').count())); A.shot('deck-host'); B.shot('deck-guest')
    ui.idle(A.page); A.page.locator('.whoc.deck').nth(1).click(); wait_moves(B, 1, 10); ui.idle(B.page, 200); B.page.wait_for_selector('.whoc.deck', timeout=8000); check('twoe: the guest reads the host’s deck and picks one', B.page.locator('.whoc.deck').count() == 5 and B.ev('() => window.__BW.P && window.__BW.E.SG.deckById("A", window.__BW.S.A.dk).n') in B.page.locator('#panel').inner_text(), B.page.locator('#panel').inner_text()[:200]); B.page.locator('.whoc.deck').nth(2).click(); wait_moves(A, 2, 10); time.sleep(.3); check('twoe: both decks are dealt alike', in_step((A, B)))
    found = []; ps = {'A': A, 'B': B}; ok = play(ps, rng, 40, 'twoe', None, found); check('twoe: 40 moves in step', ok)
    h = A.hash(); A.page.reload(); A.page.wait_for_function('() => window.__BW && window.__BW.G && window.__BW.S', timeout=15000); time.sleep(.6); check('twoe: a reopened game keeps its cards', A.hash() == h and A.ev('() => window.__BW.S.set') == 'e1')
    if A.ev('() => window.__BW.S.phase') == 'over': return check('twoe: the game lasts long enough to test (try another SEED)', False)
    T.page.set_viewport_size({'width': 820, 'height': 1180}); T.click('[data-act=astable]'); T.page.fill('#jcode', code); T.click('[data-act=joingo]'); T.page.wait_for_function('n => window.__BW.G && window.__BW.G.moves.length >= n && window.__BW.G.known !== false', arg=A.moves(), timeout=20000); time.sleep(.4)
    check('twoe: the table catches up with the right cards', in_step((A, B, T)), [p.hash() for p in (A, B, T)]); ok = play(ps, rng, STEPS, 'twoe+table', T, found); check('twoe: moves from the table and the players', ok, ok); check('twoe: no screen shows what it must not', not found, found[:8]); T.shot('table-e1')
    bar(A)
    if A.ev('() => window.__BW.S.phase') == 'over': ui.idle(A.page, 700); A.click('.over [data-act=closeover]'); time.sleep(.4)      # the last screen's own button starts the same game again at once
    A.click('[data-act=menu]'); A.click('[data-act=askrematch]'); time.sleep(.3)
    if check('twoe: the rematch offers the cards', A.page.locator('.sheet [data-act=cardset][data-k="1"]').count() == 1):
        A.click('.sheet [data-act=cardset][data-k="1"]'); A.click('.sheet [data-act=confirmok]')
        for p in (B, T): p.page.wait_for_selector('[data-act=invjoin]', timeout=15000); p.click('[data-act=invjoin]')
        B.page.wait_for_function('() => window.__BW.S && /^s/.test(window.__BW.S.set || "") && window.__BW.G.known !== false', timeout=15000); time.sleep(.5); check('twoe: a rematch with other cards reaches everyone', in_step((A, B, T)), [p.ev('() => window.__BW.S.set') for p in (A, B, T)])
    no_errors('twoe', A, B, T); [p.ctx.close() for p in (A, B, T)]

def t_mix(browser):
    """A classic host and a guest whose switches are on: the game stays classic. And an alert link carries the cards."""
    e2e.RELAY.alerts.clear(); A = Phone(new_ctx(browser), 'A'); B = Phone(new_ctx(browser), 'B'); prefs(A, gw=False); prefs(B, exp='b'); code = host(A, 'Ana'); join(B, 'Ben', code); B.page.wait_for_function('() => window.__BW.G.known !== false', timeout=10000); A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000)
    check('mix: a classic host means a classic game', B.ev('() => window.__BW.S.set') is None and in_step((A, B)), B.ev('() => window.__BW.S.set')); no_errors('mix classic', A, B); [p.ctx.close() for p in (A, B)]
    A = Phone(new_ctx(browser), 'A'); B = Phone(new_ctx(browser), 'B'); prefs(A, exp='bc'); prefs(B); rng = random.Random(3); code = host(A, 'Ana'); join(B, 'Ben', code); A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000); bar(B); B.click('[data-act=link]'); B.click('[data-act=talert]'); dismiss(B); B.click('.scrim [data-act=close]')
    A.page.wait_for_function('() => window.__BW.G.alertIds && window.__BW.G.alertIds.B', timeout=10000); ps = {'A': A, 'B': B}
    play(ps, rng, 2, 'mix')
    B.ev('() => window.__hide(true)'); A.page.wait_for_function('() => !window.__BW.NET.here("B")', timeout=10000); e2e.RELAY.alerts.clear(); n = 0
    while A.ev('() => window.__BW.E.actor(window.__BW.S)') == 'B' and n < 80: a = choose(B, rng); do(B, a, 'mix'); wait_moves(A, B.moves(), 10); n += 1
    while A.ev('() => window.__BW.E.actor(window.__BW.S)') == 'A' and n < 160: dismiss(A); a = choose(A, rng); do(A, a, 'mix') if a else time.sleep(.1); n += 1
    t0 = time.time()
    while not e2e.RELAY.alerts and time.time() - t0 < 10: time.sleep(.1)
    al = e2e.RELAY.alerts[-1] if e2e.RELAY.alerts else None
    if check('mix: an alert went out', al):
        C = Phone(new_ctx(browser), 'C'); C.page.goto(al['click']); wait_moves(C, A.moves(), 15); time.sleep(.4); check('mix: its link opens the game with the right cards', C.hash() == A.hash() and C.ev('() => window.__BW.S.set') == 'sbc', (al['click'], C.ev('() => window.__BW.S && window.__BW.S.set'), C.hash(), A.hash()))
        no_errors('mix link', C); C.ctx.close()
    no_errors('mix', A, B); [p.ctx.close() for p in (A, B)]

def t_old(browser):
    """Online games saved by the version before this one (no word about cards in them) go on on both devices."""
    A = Phone(new_ctx(browser), 'A'); B = Phone(new_ctx(browser), 'B'); prefs(A, gw=False); prefs(B, gw=False); rng = random.Random(8); code = host(A, 'Ana'); join(B, 'Ben', code); A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000); play({'A': A, 'B': B}, rng, 5, 'old')
    for p in (A, B):
        p.page.goto('about:blank'); p.page.goto(URL.rstrip('/') + '/icon-192.png'); p.ev("() => { const g = JSON.parse(localStorage.getItem('blackwire.games')); for (const x of Object.values(g)) { delete x.known; delete x.set; } localStorage.setItem('blackwire.games', JSON.stringify(g)); const q = JSON.parse(localStorage.getItem('blackwire.prefs')); delete q.gw; delete q.exp; localStorage.setItem('blackwire.prefs', JSON.stringify(q)); }")
        time.sleep(.6); p.errors.clear(); p.page.goto(URL); p.page.wait_for_function('() => window.__BW && window.__BW.S', timeout=15000)
    time.sleep(.5); check('old: both reopen the game with Blackwire’s own decks', A.ev('() => window.__BW.S.set') is None and in_step((A, B))); ok = play({'A': A, 'B': B}, rng, 12, 'old'); check('old: and go on playing in step', ok); no_errors('old', A, B); [p.ctx.close() for p in (A, B)]
    N = Phone(new_ctx(browser), 'new'); N.page.goto(URL); N.ev("() => localStorage.setItem('blackwire.prefs', JSON.stringify({fast: true, gfx: 1}))"); N.page.goto(URL); check('old: the home screen says what is new', 'Elevation' in N.page.locator('[data-act=cards]').inner_text()); N.click('[data-act=local]'); check('old: System Gateway with its boosters is the default', N.ev('() => window.__BW.S.set') == 'sb', N.ev('() => window.__BW.S.set')); N.ctx.close()
    for say, saved, want in (('a choice for Blackwire’s own decks', {'gw': False}, None), ('a choice for the starter decks alone', {'gw': True}, 's'), ('a choice of everything', {'gw': True, 'exp': 'bmc'}, 'sbmc')):
        N = Phone(new_ctx(browser), 'new'); N.page.goto(URL); N.ev("p => localStorage.setItem('blackwire.prefs', JSON.stringify(Object.assign({fast: true, gfx: 1}, p)))", saved); N.page.goto(URL); N.click('[data-act=local]'); check('old: ' + say + ' stays', N.ev('() => window.__BW.S.set') == want, N.ev('() => window.__BW.S.set')); N.ctx.close()

def old_version(browser):
    """Serve the version before this one; returns a maker of phones that run it, and the server to shut down."""
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); d = tempfile.mkdtemp(); ref = os.environ.get('OLD', '3cb41f5'); repo = os.environ.get('OLDREPO', root)
    for f in ('index.html', 'icon-192.png', 'manifest.webmanifest', 'ggwave.js'):
        r = subprocess.run(['git', '-C', repo, 'show', f'{ref}:{f}'], capture_output=True)
        if r.returncode == 0: open(os.path.join(d, f), 'wb').write(r.stdout)
    check('mixed: the old version is there to test with', os.path.exists(os.path.join(d, 'index.html')))
    class Q(SimpleHTTPRequestHandler):
        def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
        def log_message(s, *a): pass
    srv = ThreadingHTTPServer(('127.0.0.1', 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start(); OLDURL = 'http://127.0.0.1:%d/' % srv.server_address[1]
    def old(name):
        ph = Phone(new_ctx(browser), name); ph.page.goto(OLDURL); ph.ev("() => localStorage.setItem('blackwire.prefs', JSON.stringify({fast: true, gfx: 1, coach: false}))"); ph.page.goto(OLDURL); return ph
    return old, srv

NEWSET = 'bm'
def t_mixede(browser):
    global NEWSET; NEWSET = 'e1'
    try: t_mixed(browser)
    finally: NEWSET = 'bm'
def t_latee(browser):
    global NEWSET; NEWSET = 'e1'
    try: t_late(browser)
    finally: NEWSET = 'bm'
def t_mixed(browser):
    """The version before this one (OLD=ref, default the live one when this was written) beside this one. With Blackwire's own decks the two play
    together, whoever hosts. A System Gateway game it can't play: it must keep waiting for the invite, never deal another deck or say the devices disagree."""
    old, srv = old_version(browser)
    text = lambda p: p.page.locator('body').inner_text()
    for kind in ('player', 'table'):
        A = Phone(new_ctx(browser), 'A'); prefs(A, exp=NEWSET); O = old('old ' + kind); code = host(A, 'Ana', 'B')      # the host is the Ghost, who moves first: moves are waiting when the old copy looks
        a = choose(A, random.Random(3)); do(A, a, 'mixed') if a else None
        if kind == 'table': O.click('[data-act=astable]'); O.page.fill('#jcode', code); O.click('[data-act=joingo]')
        else: join(O, 'Ben', code, False)
        time.sleep(4.5); t = text(O); O.shot('old-' + kind)
        check(f'mixed: an old {kind} keeps waiting', ('invite' in t or 'Looking for game' in t or 'Nothing has been sent' in t) and 'disagree' not in t, t[:400]); check(f'mixed: the host is not told an old {kind} joined', not A.ev('() => window.__BW.G.joined'))
        A.click('[data-act=link]'); check('mixed: the host reads what these cards need', 'newest Blackwire on both devices' in text(A)); A.shot('host-note'); no_errors('mixed ' + kind, A, O); [p.ctx.close() for p in (A, O)]
    for hosts in ('old', 'new'):
        N = Phone(new_ctx(browser), 'new'); prefs(N, gw=hosts == 'old'); O = old('old'); h, g = (O, N) if hosts == 'old' else (N, O)
        code = host(h, 'Ana'); join(g, 'Ben', code); h.page.wait_for_function('() => window.__BW.G.joined', timeout=10000); ok = play({'A': h, 'B': g}, random.Random(5), 45, f'{hosts} hosts'); check(f'mixed: {hosts} hosts, 45 moves in step', ok); no_errors(f'mixed, {hosts} hosts', N, O); [p.ctx.close() for p in (N, O)]
    srv.shutdown()

def t_late(browser):
    """An old copy looks at a System Gateway game that is well under way and goes on: it gets every move and must still only wait."""
    old, srv = old_version(browser); A = Phone(new_ctx(browser), 'A'); B = Phone(new_ctx(browser), 'B'); prefs(A, exp=NEWSET); prefs(B, gw=False); rng = random.Random(6); code = host(A, 'Ana'); join(B, 'Ben', code); A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000)
    check('late: 16 moves first', play({'A': A, 'B': B}, rng, 16, 'late')); O = {}
    for kind in ('player', 'table'):
        O[kind] = old('old ' + kind); O[kind].click('[data-act=astable]') if kind == 'table' else None
        if kind == 'table': O[kind].page.fill('#jcode', code); O[kind].click('[data-act=joingo]')
        else: join(O[kind], 'Cy', code, False)
    time.sleep(4); check('late: 12 more moves with the old copies looking on', play({'A': A, 'B': B}, rng, 12, 'late')); time.sleep(4)
    for kind, p in O.items():
        t = p.page.locator('body').inner_text(); p.shot('late-' + kind); w = p.ev('() => window.__BW.G && [window.__BW.G.moves.length, window.__BW.G.mySeat, window.__BW.G.warn]')
        check(f'late: the old {kind} only waits', ('invite' in t or 'Looking for game' in t or 'Nothing has' in t) and 'disagree' not in t and not (w and w[1]), (w, t[:300]))
    check('late: the two players are still in step', in_step((A, B))); no_errors('late', A, B, *O.values()); [p.ctx.close() for p in (A, B, *O.values())]; srv.shutdown()

def t_solo(browser, seat, exp, level):
    """Against the computer, by taps."""
    ph = Phone(new_ctx(browser), 'solo ' + seat); prefs(ph, exp=exp); rng = random.Random(SEED); ph.click(f'[data-act=hseat][data-s="{seat}"]'); ph.click('[data-act=solosheet]'); ph.click(f'[data-act=solo][data-l="{level}"]')
    ph.page.wait_for_function('() => window.__BW.G && window.__BW.G.ai && window.__BW.S', timeout=8000); me = ph.ev('() => window.__BW.E.opp(window.__BW.G.ai.seat)'); n = 0; found = []; t0 = time.time(); label = f'solo as {me} [{exp}], level {level}'
    check(label + ': the side and the cards are the ones chosen', me == seat and ph.ev('() => window.__BW.S.set') == setof(exp))
    while time.time() - t0 < 300 and ph.ev('() => window.__BW.S.phase') != 'over':
        dismiss(ph); a = choose(ph, rng) if not ph.ev('() => window.__BW.playing') else None
        if a is None: time.sleep(.05); continue
        for f in leaks(ph, me, n % 15 == 7):
            if f not in found: found.append(f)
        if not do(ph, a, label): break
        n += 1
    check(f'{label}: finishes ({n} moves by taps)', ph.ev('() => window.__BW.S.phase') == 'over', ph.ev('() => JSON.stringify([window.__BW.S.turn, window.__BW.S.cur, window.__BW.S.pend])')); check(label + ': nothing of the computer’s hand on screen', not found, found[:6]); no_errors(label, ph); ph.ctx.close()

TESTS = [('taps', t_taps), ('two', t_two), ('mix', t_mix), ('old', t_old), ('mixed', t_mixed), ('late', t_late), ('soloA', lambda b: t_solo(b, 'A', 'bmc', 3)), ('soloB', lambda b: t_solo(b, 'B', 'bmc', 3)), ('solo1', lambda b: t_solo(b, 'B', '', 1)),
         ('tapse', t_tapse), ('twoe', t_twoe), ('mixede', t_mixede), ('latee', t_latee), ('soloAe', lambda b: t_solo(b, 'A', 'e1', 3)), ('soloBe', lambda b: t_solo(b, 'B', 'e1', 3))]
if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=e2e.GPU)
        for name, fn in TESTS:
            if e2e.ONLY and name not in e2e.ONLY.split(','): continue
            print('==', name, flush=True)
            try: fn(browser)
            except Exception as e:
                import traceback; traceback.print_exc(); check(name + ': ran without exceptions', False, str(e)[:400])
        browser.close()
    if e2e.DEEP and {'two', 'twoe'} & set((e2e.ONLY or 'two').split(',')): check('explaining: the screen that waits had an explanation on it, and was read for secrets (%d times)' % WAITS[0], WAITS[0] > 3, WAITS[0])
    fails = [r for r in e2e.results if not r[1]]; print('\nmoves made by taps:', ' '.join(sorted(used))); print('%d checks, %d failed' % (len(e2e.results), len(fails)))
    for f in fails: print('  FAIL', f[0], str(f[2])[:600])
    sys.exit(1 if fails else 0)
