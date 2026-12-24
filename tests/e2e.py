#!/usr/bin/env python3
"""End-to-end tests with Playwright (Python) driving the installed Google Chrome at phone size.
Two browser contexts = two phones. tests/mock_relay.py stands in for the game relay (POST + WebSocket) and for ntfy.sh (JSON alerts).
Run: <venv>/bin/python tests/e2e.py [--only name] [--shots DIR]
"""
import json, os, random, struct, sys, tempfile, threading, time, shutil, urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = None
if '--shots' in sys.argv: SHOTS = sys.argv[sys.argv.index('--shots') + 1]; os.makedirs(SHOTS, exist_ok=True)
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
PHONE = {'width': 390, 'height': 844}
results = []

# ---------------- mock game relay (moves) + ntfy alerts: tests/mock_relay.py ----------------
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mock_relay import RELAY, serve_relay
import ui
GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']      # the 3D city is slow without it

def serve(handler, port):
    s = ThreadingHTTPServer(('127.0.0.1', port), handler); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
# free ports picked by the system (fixed ones clash with other local servers); SITE_PORT / RELAY_PORT to pin them
_site = serve(partial(Quiet, directory=ROOT), int(os.environ.get('SITE_PORT') or 0)); _relay = serve_relay(int(os.environ.get('RELAY_PORT') or 0))
SITE_PORT, RELAY_PORT = _site.server_address[1], _relay.server_address[1]
# LIVE=https://jeremyeic.github.io/blackwire-duel/ plays the published site through the real game relay (alerts stay mocked)
LIVE = os.environ.get('LIVE')
URL = LIVE or 'http://127.0.0.1:%d/' % SITE_PORT
INIT = """(() => { const R='http://127.0.0.1:%d'; window.__RELAY=R;
  const of=window.fetch; window.fetch=(u,o)=>of(typeof u==='string'?u.replace('https://ntfy.sh',R):u,o);
  window.__hide=h=>{ Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'}); Object.defineProperty(document,'hidden',{configurable:true,get:()=>!!h}); document.dispatchEvent(new Event('visibilitychange')); };
  window.__flashes=0; try{ if(!localStorage.getItem('blackwire.prefs')) localStorage.setItem('blackwire.prefs', JSON.stringify({fast:true,gfx:1,gw:false})); }catch(e){} const watch=()=>new MutationObserver(ms=>{ for(const m of ms) for(const n of m.addedNodes) if(n.classList&&n.classList.contains('ban')) window.__flashes++; }).observe(document.documentElement,{childList:true,subtree:true});
  if(document.documentElement) watch(); else document.addEventListener('readystatechange', watch, {once:true});
})();""" % RELAY_PORT
# DEEP=1: "Explain everything" is on, and whatever it explains first is then done
DEEP = os.environ.get('DEEP')
if DEEP: INIT = INIT.replace("gw:false}", "gw:false,deep:true}") + "window.__deep=true; setInterval(()=>{ const s=window.__BW&&window.__BW.ui.sheet; if(s&&s.k==='why'){ const b=document.querySelector('.sheet .whyb .btn:last-child'); if(b) b.click(); } },40);"
if LIVE: INIT = INIT.replace(" window.__RELAY=R;", "").replace("window.fetch=(u,o)=>of(typeof u==='string'?u.replace('https://ntfy.sh',R):u,o);", "")
def _fake_ntfy(route, request):
    """LIVE: turn alerts (to the relay's /alert) are caught here instead of reaching ntfy.sh (an https page can't reach the local mock)."""
    if request.method == 'POST':
        try: RELAY.alerts.append(json.loads(request.post_data or '{}'))
        except ValueError: pass
    route.fulfill(status=200, body='{}', headers={'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json'})

# ---------------- helpers ----------------
class Phone:
    def __init__(self, ctx, name):
        self.ctx = ctx; self.name = name; self.errors = []
        self.page = ctx.pages[0] if ctx.pages else ctx.new_page()
        self.page.on('console', lambda m: m.type == 'error' and self.errors.append(m.text))
        self.page.on('pageerror', lambda e: self.errors.append('pageerror: ' + str(e)))
    def ev(self, js, arg=None): return self.page.evaluate(js, arg) if arg is not None else self.page.evaluate(js)
    def click(self, sel, timeout=5000): self.page.locator(sel).first.click(timeout=timeout)
    def visible(self, sel): return self.page.locator(sel).first.is_visible()
    def moves(self): return self.ev('() => window.__BW.G ? window.__BW.G.moves.length : -1')
    def hash(self): return self.ev('() => window.__BW.S ? window.__BW.P.stateHash(window.__BW.S) : null')
    def shot(self, n):
        if SHOTS: self.page.screenshot(path=os.path.join(SHOTS, n + '.png'))

def new_ctx(browser, **kw):
    ctx = browser.new_context(viewport=PHONE, device_scale_factor=2, service_workers='block', permissions=['microphone', 'clipboard-read', 'clipboard-write'], **kw)
    ctx.add_init_script(INIT)
    if LIVE: ctx.route('https://ntfy.sh/**', _fake_ntfy); ctx.route('https://game-relay.jeremyeichhorn.workers.dev/alert', _fake_ntfy)
    return ctx

def dismiss(ph): ui.dismiss(ph.page)
def bar(ph):
    """Let the last move play out and put away whatever is open, so the top bar is reachable."""
    ui.idle(ph.page); dismiss(ph)
    for _ in range(4):
        if ph.page.locator('#layer .scrim, #layer .insp').count(): ph.page.keyboard.press('Escape'); time.sleep(0.15)
        if ph.page.locator('#layer [data-act=closeover]').count(): ph.click('#layer [data-act=closeover]')
def choose(ph, rng):
    ui.idle(ph.page, 0)
    L = ph.ev('() => window.__BW.canAct() ? window.__BW.E.legal(window.__BW.S) : []')
    if not L: return None
    w = [0.05 if a['t'] == 'end' else 0.03 if a['t'] == 'arm' else 0.4 if a['t'] == 'rez' else 2 if a['t'] in ('run', 'adv') else 5 if a['t'] == 'take' else 1 for a in L]
    return rng.choices(L, weights=w)[0]

BY = random.Random(99)
def ui_do(ph, a):
    """Perform one move through the real interface: taps and drags in turn."""
    ui.idle(ph.page); bar(ph)
    if ph.ev('() => !!window.__BW.ui.peek'): ph.click('[data-act=unpeek]')
    ui.move(ph.page, a, BY.choice(['tap', 'drag']))

def wait_moves(ph, n, timeout=15):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if ph.moves() >= n: return True
        time.sleep(0.05)
    return False

def check(name, cond, detail=''):
    results.append((name, bool(cond), detail)); print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    return cond

def no_errors(name, *phones):
    errs = [p.name + ': ' + e for p in phones for e in p.errors]
    check(name + ': no console errors', not errs, errs[:5])

def host_online(ph, name, seat='A'):
    ph.page.goto(URL); ph.page.fill('#myname', name)
    ph.click('[data-act=hseat][data-s="%s"]' % seat)
    ph.click('[data-act=hostnet]'); dismiss_primer(ph)
    return ph.ev('() => window.__BW.G.gid')
def dismiss_primer(ph): time.sleep(0.3); bar(ph)
def join_online(ph, name, code):
    ph.page.goto(URL); ph.page.fill('#myname', name); ph.click('[data-act=joinnet]'); ph.page.fill('#jcode', code); ph.click('[data-act=joingo]')
    ph.page.wait_for_function('() => window.__BW.G && window.__BW.G.mySeat', timeout=15000)

def play_two(A, B, rng, steps, undo_at=(), label='online'):
    """Play moves on whichever phone holds the acting seat, checking both stay in step."""
    phones = {'A': A, 'B': B}; mism = 0; due = sorted(undo_at); took = 0      # undo_at: from this move on, at the first take-back that is allowed
    for i in range(steps + (25 if undo_at else 0)):      # a few more if no take-back was allowed yet: that depends on the cards
        if i >= steps and took: break
        over = A.ev('() => window.__BW.S.phase') == 'over'
        if over: break
        seat = A.ev('() => { const S=window.__BW.S, a=window.__BW.E.actor(S), G=window.__BW.G; return G.oneSeat ? G.oneSeat : a; }')
        me = A if A.ev('() => window.__BW.G.mySeat') == seat else B
        other = B if me is A else A
        if due and i >= due[0] and me.ev('() => window.__BW.canUndo()'):
            n0 = me.moves(); dismiss(me); due.pop(0); took += 1
            try: me.page.locator('[data-act=undo]').last.click(timeout=5000); me.click('[data-act=undook]')
            except Exception as e:
                me.shot('fail-undo-%d' % n0); print('UNDO STATE', me.ev('() => JSON.stringify({pend:window.__BW.S.pend, sheet:window.__BW.ui.sheet, gate:window.__BW.ui.gate, toast:window.__BW.ui.toastQ, top:(()=>{const b=document.querySelector("[data-act=undo]").getBoundingClientRect(); const el=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2); return el&&el.outerHTML.slice(0,200);})()})')); raise
            wait_moves(other, n0 + 1); time.sleep(0.2)
            if not check(label + ': take-back syncs at move %d' % n0, A.hash() == B.hash(), (A.hash(), B.hash())): mism += 1
            continue
        a = choose(me, rng)
        if a is None: time.sleep(0.2); continue
        n0 = me.moves()
        try: ui_do(me, a)
        except Exception as e:
            me.shot('fail-%s-%d' % (label, i)); check(label + ': UI move %s' % json.dumps(a), False, str(e)[:300]); return False
        if not wait_moves(me, n0 + 1, 6): check(label + ': move registered %s' % json.dumps(a), False); return False
        if not wait_moves(other, n0 + 1, 15): check(label + ': other phone got move %d' % (n0 + 1), False); return False
        if A.hash() != B.hash():
            time.sleep(0.5)
            if A.hash() != B.hash(): mism += 1; check(label + ': hashes match after move %d' % n0, False, (A.hash(), B.hash()))
    if undo_at: check(label + ': a take-back was allowed and made' + ('' if took else ' (the game was over after %d moves of this stretch)' % i), took > 0 or over and i < undo_at[0] + 20, (i, over))
    return mism == 0

# ---------------- tests ----------------
def t_onephone_full(browser):
    ctx = new_ctx(browser); ph = Phone(ctx, 'solo'); rng = random.Random(7)
    ph.page.goto(URL); check('home loads', ph.page.locator('h1').text_content().strip().upper() == 'BLACKWIRE')
    ph.shot('home'); ph.click('[data-act=local]'); dismiss_primer(ph)
    games = 0
    for g in range(2):
        n = 0
        while ph.ev('() => window.__BW.S.phase') != 'over' and n < 900:
            a = choose(ph, rng)
            if a is None: dismiss(ph); n += 1; continue
            m0 = ph.moves()
            try: ui_do(ph, a)
            except Exception as e: ph.shot('fail-solo'); check('one phone: UI move ' + json.dumps(a), False, str(e)[:300]); break
            if not wait_moves(ph, m0 + 1, 5): check('one phone: move registered ' + json.dumps(a), False); break
            if n == 25: ph.shot('solo-mid')
            n += 1
        over = ph.ev('() => window.__BW.S.phase') == 'over'
        check('one phone: game %d finishes (%d moves)' % (g + 1, n), over)
        if over:
            games += 1; ui.idle(ph.page, 800); ph.shot('solo-over-%d' % g)
            w = ph.ev('() => { const S=window.__BW.S; return {w:S.winner, A:S.A.pts, B:S.B.pts, hand:S.B.hand.length, deck:S.A.deck.length}; }')
            ok = (w['w']['how'] == 'points' and ((w['w']['who'] == 'A' and w['A'] >= 7) or (w['w']['who'] == 'B' and w['B'] >= 7))) or (w['w']['how'] == 'flatline' and w['w']['who'] == 'A') or (w['w']['how'] == 'drain' and w['w']['who'] == 'B' and w['deck'] == 0)
            check('one phone: winner is consistent with the end state', ok, w)
            ph.page.wait_for_selector('.over h2', timeout=8000); title = ph.page.locator('.over h2').inner_text()
            check('one phone: final screen names the winner', ph.ev('() => window.__BW.S.names[window.__BW.S.winner.who]') in title, title)
            ph.click('[data-act=rematch][data-swap="1"]'); dismiss(ph)
            sw = ph.ev('() => window.__BW.S.phase === "play" && window.__BW.G.moves.length === 0')
            check('one phone: rematch starts a fresh game', sw)
    no_errors('one phone', ph); ctx.close()

def t_gate(browser):
    """The pass-the-phone screen: sheets without cards open over it, and a sheet with cards doesn't stay open under it."""
    A = Phone(new_ctx(browser), 'gate'); A.page.goto(URL); A.click('[data-act=local]'); ui.idle(A.page, 300)
    A.click('.gatec [data-act=players]'); A.page.fill('#rnA', 'Ana'); A.click('[data-act=rename]'); check('gate: names can be changed from it', 'Ana' in A.page.inner_text('.gatec'), A.page.inner_text('.gatec')); A.click('[data-act=gateok]')
    def pass_with(js):
        ui.idle(A.page); dismiss(A); n = A.moves(); A.ev("""js => { const X = window.__BW; const w = X.E.actor(X.S); X.act({t: 'end'}); while (X.E.actor(X.S) === w) X.act(X.E.legal(X.S)[0]); eval(js); }""", js); wait_moves(A, n + 1)
        A.page.wait_for_function('() => !window.__BW.playing && document.querySelector(".gatec")', timeout=10000); time.sleep(.3)
    pass_with("document.querySelector('#g [data-act=menu]').click()")
    A.click('.sheet [data-act=settings]'); check('gate: a menu opened as the turn passes stays usable', A.visible('.sheet [data-act=gfx]')); A.page.keyboard.press('Escape'); A.page.keyboard.press('Escape'); A.click('[data-act=gateok]')
    pass_with("document.querySelector('[data-act=stripinfo][data-w=B]').click()")
    check('gate: a sheet with cards closes when the phone is passed', not A.page.locator('.sheet').count())
    no_errors('gate', A); A.ctx.close()

def t_aim(browser):
    """A card dropped where a server stood when it was picked up goes to that server: the city must not slide away under it."""
    lanes = "() => Object.fromEntries(Object.entries(window.__BW.WORLD.anchors().lanes).map(([k, L]) => [k, [L.x, L.bottom - (L.bottom - L.y) * .5]]))"
    for size in ({'width': 393, 'height': 852}, {'width': 440, 'height': 796}, {'width': 1180, 'height': 820}):
        A = Phone(new_ctx(browser), 'aim'); p = A.page; p.set_viewport_size(size); bad = []
        for _ in range(12):                                    # deal again until there is a firewall in the opening hand to drag
            p.goto(URL); A.ev("() => { localStorage.removeItem('blackwire.cur'); }"); p.goto(URL); A.click('[data-act=local]'); time.sleep(.3); dismiss(A); ui.idle(p, 900)
            if A.ev("() => window.__BW.S.A.hand.some(u => window.__BW.E.cardOf(u).k === 'fw')"): break
        for k in 'RHX':
            fw = A.ev("() => window.__BW.S.A.hand.find(u => window.__BW.E.cardOf(u).k === 'fw')")
            if fw is None: break
            b = ui.still(p, f'#hand .card[data-u="{fw}"]'); at = A.ev(lanes)[k]; x, y = b['x'] + 20, b['y'] + b['height'] / 2
            p.mouse.move(x, y); p.mouse.down(); p.mouse.move(x, y - 40, steps=3); p.mouse.move(at[0], at[1], steps=3); p.mouse.up(); ui.idle(p, 300)
            got = A.ev("() => window.__BW.E.CENTRAL.find(k => window.__BW.E.iceOf(window.__BW.S, k).some(I => I.u === %d))" % fw)
            if got != k: bad.append((k, got))
            A.ev("() => { document.querySelectorAll('[data-act=toastok]').forEach(b => b.click()); }")
        check(f"aim: a quick drop lands where it was aimed ({size['width']} wide)", not bad and A.moves() > 0, bad); no_errors('aim', A); A.ctx.close()

def t_online(browser):
    RELAY.alerts.clear()
    A = Phone(new_ctx(browser), 'A'); B = Phone(new_ctx(browser), 'B'); rng = random.Random(11)
    code = host_online(A, 'Ana')
    A.shot('online-host')
    join_online(B, 'Ben', code)
    check('online: guest joins as the Ghost', B.ev('() => window.__BW.G.mySeat') == 'B')
    A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000)
    check('online: host sees guest name', A.ev('() => window.__BW.G.names.B') == 'Ben')
    # one-phone mode comes after 20 moves: a random game can end as early as move ~40, before a later switch
    ok = play_two(A, B, rng, 20, undo_at=(5, 17))
    check('online: 20 moves in step', ok)
    A.shot('online-A'); B.shot('online-B')
    # game check code shown in the connection sheet matches
    bar(A); bar(B); A.click('[data-act=link]'); B.click('[data-act=link]')
    ha = A.page.locator('#shash').inner_text(); hb = B.page.locator('#shash').inner_text()
    check('online: game check codes match', ha == hb and len(ha) == 4, (ha, hb))
    A.shot('online-link'); A.click('.scrim [data-act=close]'); B.click('.scrim [data-act=close]')
    # switch to one phone on A, B watches
    bar(A); A.click('[data-act=menu]'); A.click('[data-act=onephone]')
    B.page.wait_for_function('() => window.__BW.G.oneSeat === "A"', timeout=10000)
    check('online: other phone shows watching live', 'playing both sides' in B.page.locator('#acts').inner_text())
    B.shot('watching')
    n0 = A.moves(); i = 0
    while i < 8 and A.ev('() => window.__BW.S.phase') == 'play':
        a = choose(A, rng); m0 = A.moves(); ui_do(A, a); wait_moves(A, m0 + 1, 5); i += 1
    wait_moves(B, A.moves(), 15); time.sleep(0.3)
    check('online: watcher follows one-phone moves', A.hash() == B.hash() and A.moves() > n0, (A.moves(), B.moves()))
    bar(A); A.click('[data-act=menu]'); A.click('[data-act=twophones]')
    B.page.wait_for_function('() => !window.__BW.G.oneSeat', timeout=10000)
    check('online: back to two phones', True)
    ok = play_two(A, B, rng, 40, undo_at=(10,)); check('online: 40 more moves in step', ok)
    check('online: turn flash fired on the receiving phone', A.ev('() => window.__flashes') + B.ev('() => window.__flashes') > 0)
    ok = play_two(A, B, rng, 400)
    check('online: plays to the end in step', ok and A.ev('() => window.__BW.S.phase') == 'over', A.ev('() => window.__BW.S.phase'))
    ui.idle(A.page, 800); ui.idle(B.page, 800); A.shot('online-over-A'); B.shot('online-over-B')
    check('online: both phones agree on the winner', A.ev('() => JSON.stringify(window.__BW.S.winner)') == B.ev('() => JSON.stringify(window.__BW.S.winner)'))
    no_errors('online', A, B); A.ctx.close(); B.ctx.close()

def t_upgrade(browser):
    A = Phone(new_ctx(browser), 'A2'); B = Phone(new_ctx(browser), 'B2'); rng = random.Random(5)
    A.page.goto(URL); A.page.fill('#myname', 'Ana'); A.click('[data-act=local]'); dismiss(A); dismiss_primer(A)
    for _ in range(12):
        a = choose(A, rng); m0 = A.moves(); ui_do(A, a); wait_moves(A, m0 + 1, 5)
    bar(A); A.click('[data-act=menu]'); A.click('[data-act=upgrade]'); A.click('[data-act=upseat][data-s="A"]'); A.click('[data-act=upgo]')
    code = A.ev('() => window.__BW.G.gid')
    # the game already has moves, so the second phone asks which player it is; the guest side is still open
    B.page.goto(URL); B.page.fill('#myname', 'Ben'); B.click('[data-act=joinnet]'); B.page.fill('#jcode', code); B.click('[data-act=joingo]')
    B.page.wait_for_selector('[data-act=seatpick]', timeout=20000)
    labels = B.page.locator('[data-act=seatpick]').all_inner_texts()
    check('upgrade: the second phone offers the open side under its own name', any('Join as Ben' in l for l in labels), labels)
    B.page.locator('[data-act=seatpick][data-s=B]').click()
    B.page.wait_for_function('() => window.__BW.G.mySeat', timeout=10000)
    A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000)
    check('upgrade: the host learns the guest name', A.ev('() => window.__BW.G.names.B') == 'Ben')
    ok = wait_moves(B, A.moves(), 15); time.sleep(0.3)
    check('upgrade: second phone catches up on every move', ok and A.hash() == B.hash(), (A.moves(), B.moves()))
    check('upgrade: guest got the other seat', B.ev('() => window.__BW.G.mySeat') == 'B')
    ok = play_two(A, B, rng, 20, label='upgrade')
    check('upgrade: keeps playing in step', ok)
    no_errors('upgrade', A, B); A.ctx.close(); B.ctx.close()

def t_alerts(browser):
    RELAY.alerts.clear()
    A = Phone(new_ctx(browser), 'A3'); B = Phone(new_ctx(browser), 'B3'); rng = random.Random(3)
    code = host_online(A, 'Ana'); join_online(B, 'Ben', code)
    A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000)
    bar(B); B.click('[data-act=link]'); B.click('[data-act=talert]')
    check('alerts: topic shown with copy and test buttons', B.visible('[data-act=acopy]') and B.visible('[data-act=atest]'))
    B.shot('alerts-on'); dismiss(B); B.click('.scrim [data-act=close]')
    A.page.wait_for_function('() => window.__BW.G.alertIds && window.__BW.G.alertIds.B', timeout=10000)
    check('alerts: host learned the guest alert topic', True)
    # B has the game open in front of it: no push when the turn passes to B
    A.page.wait_for_function('() => window.__BW.NET.here("B")', timeout=20000)
    RELAY.alerts.clear(); dismiss(A)
    while A.ev('() => window.__BW.E.actor(window.__BW.S)') == 'A':
        a = choose(A, rng); m0 = A.moves(); ui_do(A, a); wait_moves(A, m0 + 1, 5)
    wait_moves(B, A.moves(), 10); time.sleep(1.5)
    check('alerts: no push while the other phone is looking at the game', not RELAY.alerts, RELAY.alerts)
    # B plays back to A, then puts the phone away (page hidden)
    while B.ev('() => window.__BW.E.actor(window.__BW.S)') == 'B':
        dismiss(B); a = choose(B, rng); m0 = B.moves(); ui_do(B, a); wait_moves(B, m0 + 1, 5); wait_moves(A, m0 + 1, 10)
    B.ev('() => window.__hide(true)')
    A.page.wait_for_function('() => !window.__BW.NET.here("B")', timeout=10000)
    check('alerts: a hidden phone counts as away', True)
    RELAY.alerts.clear(); dismiss(A)
    # A plays until the turn passes to B
    while A.ev('() => window.__BW.E.actor(window.__BW.S)') == 'A':
        a = choose(A, rng); m0 = A.moves(); ui_do(A, a); wait_moves(A, m0 + 1, 5)
    t0 = time.time()
    while not RELAY.alerts and time.time() - t0 < 10: time.sleep(0.1)
    check('alerts: a push was sent when the turn passed', bool(RELAY.alerts))
    if not RELAY.alerts: return
    al = RELAY.alerts[-1]; click = al['click']
    check('alerts: push goes to the guest topic with a game link', al['topic'].startswith('blackwire-turn-') and ('g=' + code) in click and 's=B' in click and 'h=A' in click, al)
    check('alerts: message carries the game check code', 'check ' in al['message'], al['message'])
    wait_moves(B, A.moves(), 10)
    # open the link in a brand-new browser with nothing saved
    C = Phone(new_ctx(browser), 'C3')
    C.page.goto(click)
    ok = wait_moves(C, A.moves(), 15); time.sleep(0.3)
    check('alerts: fresh browser rebuilds the game from the link', ok and C.hash() == A.hash() and C.ev('() => window.__BW.G.mySeat') == 'B', (C.moves(), A.moves()))
    check('alerts: quiet catch-up (no recap, no flash)', C.ev('() => !window.__BW.ui.recap && window.__flashes === 0'))
    check('alerts: link cleaned from the address bar', '?' not in C.page.url)
    C.shot('alert-link')
    a = choose(C, rng); m0 = C.moves(); ui_do(C, a); wait_moves(C, m0 + 1, 5)
    ok = wait_moves(A, m0 + 1, 15); time.sleep(0.2)
    check('alerts: move from the link copy reaches the host', ok and A.hash() == C.hash())
    B.page.reload(); B.page.wait_for_function('() => window.__BW.G', timeout=10000)
    ok = wait_moves(B, m0 + 1, 15); time.sleep(0.2)
    check('alerts: original copy catches up when reopened', ok and B.hash() == A.hash(), (B.moves(), A.moves()))
    # relay expiry: clear it, then a fresh copy must recover through a catch-up request answered by the host
    urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/__clear' % RELAY_PORT, data=b'', method='POST')).read()
    D = Phone(new_ctx(browser), 'D3'); D.page.goto(click)
    ok = wait_moves(D, A.moves(), 20); time.sleep(0.3)
    check('alerts: after relay expiry a new copy recovers via catch-up request', ok and D.hash() == A.hash(), (D.moves(), A.moves()))
    no_errors('alerts', A, B, C, D)
    for p in (A, B, C, D): p.ctx.close()

def t_relay(browser):
    """The game relay: a dropped connection comes back by itself and fetches only what it missed; a relay that has
    forgotten the game (as on the switch from ntfy.sh, or after 30 quiet days) is refilled by the phone that reopens."""
    A = Phone(new_ctx(browser), 'A4'); B = Phone(new_ctx(browser), 'B4'); rng = random.Random(21)
    code = host_online(A, 'Ana'); join_online(B, 'Ben', code)
    A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000)
    ok = play_two(A, B, rng, 6, label='relay'); check('relay: first moves in step', ok)
    topic = A.ev('() => window.__BW.NET.topicOf(window.__BW.G.gid)')
    if not LIVE: check('relay: both phones hold a socket', len(RELAY.sockets(topic)) == 2, len(RELAY.sockets(topic)))
    if not LIVE: RELAY.drop(topic)
    A.page.wait_for_function('() => window.__BW.NET.status === "online"', timeout=15000)
    B.page.wait_for_function('() => window.__BW.NET.status === "online"', timeout=15000)
    if not LIVE: check('relay: both reconnect after a dropped connection', len(RELAY.sockets(topic)) == 2)
    ok = play_two(A, B, rng, 6, label='relay'); check('relay: moves flow again after reconnecting', ok)
    # the relay forgets the game; B closes and reopens it: A answers B's catch-up request
    RELAY.clear(); n = A.moves()
    B.page.reload(); B.page.wait_for_function('() => window.__BW.G && window.__BW.NET.status === "online"', timeout=15000); dismiss(B)
    ok = play_two(A, B, rng, 4, label='relay'); check('relay: play continues after the relay forgot the game', ok and A.moves() > n)
    check('relay: a reload on the same game in step', A.hash() == B.hash())
    check('relay: messages reached the relay as one game topic', topic.startswith('blackwire-' + code + '-'), topic)
    no_errors('relay', A, B); A.ctx.close(); B.ctx.close()

HIDDEN = open(os.path.join(ROOT, 'tests', 'table_hidden.js'), encoding='utf-8').read()
def t_table(browser):
    """A third device as the table: it follows and plays the open moves of whoever's turn it is, and shows nothing private."""
    A = Phone(new_ctx(browser), 'A7'); B = Phone(new_ctx(browser), 'B7'); T = Phone(new_ctx(browser), 'T7'); rng = random.Random(int(os.environ.get('SEED', 5)))
    code = host_online(A, 'Ana'); join_online(B, 'Ben', code)
    A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000); play_two(A, B, rng, 4, label='table')
    T.page.set_viewport_size({'width': 820, 'height': 1180}); T.page.goto(URL); T.click('[data-act=astable]'); T.page.fill('#jcode', code); T.click('[data-act=joingo]')
    T.page.wait_for_function('() => window.__BW.G && window.__BW.G.hostSeat && window.__BW.G.joined', timeout=15000); T.page.wait_for_function('n => window.__BW.G.moves.length >= n', arg=A.moves(), timeout=15000)
    check('table: it catches up and names both players', T.hash() == A.hash() and T.ev('() => window.__BW.G.names') == {'A': 'Ana', 'B': 'Ben'}, T.ev('() => window.__BW.G.names'))
    check('table: it takes no seat', T.ev('() => window.__BW.G.mySeat') is None and B.ev('() => window.__BW.G.names.B') == 'Ben')
    leaks = []; by = {'table': 0, 'phone': 0}; undone = 0; seen = 0; shots = {}
    for i in range(int(os.environ.get('STEPS', 110))):
        if A.ev('() => window.__BW.S.phase') == 'over': break
        ui.idle(T.page, 0); dismiss(T); found = T.ev('() => { %s }' % HIDDEN); seen += 1
        for f in found:
            if f not in leaks: leaks.append(f)
        kind = T.ev("() => { const S = window.__BW.S, p = S.pend[0]; return p ? p.k : S.sites.length > 1 ? 'board' : ''; }")
        if SHOTS and kind and shots.get(kind, 0) < 1 and i > 12:
            shots[kind] = 1
            for w, h in ((820, 1180), (1180, 820), (393, 852)):
                T.page.set_viewport_size({'width': w, 'height': h}); time.sleep(1.2); T.shot('table-%s-%dx%d' % (kind, w, h))
            T.page.set_viewport_size({'width': 820, 'height': 1180}); time.sleep(.8)
        n0 = A.moves(); open_moves = T.ev('() => window.__BW.canAct() ? window.__BW.E.legal(window.__BW.S).filter(a => window.__BW.tableMay(a)) : []')
        if open_moves and rng.random() < .5:
            w = [0.1 if a['t'] == 'end' else 3 if a['t'] in ('run', 'adv') else 1 for a in open_moves]; a = rng.choices(open_moves, weights=w)[0]
            try: ui_do(T, a); by['table'] += 1
            except Exception as e: T.shot('fail-table'); check('table: plays %s' % json.dumps(a), False, str(e)[:300]); break
            who = T
        else:
            me = A if A.ev('() => window.__BW.canAct()') else B; a = choose(me, rng)
            if a is None: time.sleep(.2); continue
            try: ui_do(me, a); by['phone'] += 1
            except Exception as e: me.shot('fail-table-phone'); check('table: a phone plays %s' % json.dumps(a), False, str(e)[:300]); break
            who = me
        if not all(wait_moves(p, n0 + 1, 12) for p in (A, B, T)): check('table: everyone gets move %d' % (n0 + 1), False, (a, [p.moves() for p in (A, B, T)])); break
        if len({p.hash() for p in (A, B, T)}) != 1: check('table: in step after move %d' % n0, False, a); break
        if who is T and undone < 3 and T.ev('() => window.__BW.canUndo()'):
            undone += 1; ui.idle(T.page); dismiss(T); T.page.locator('[data-act=undo]').last.click(); T.click('[data-act=undook]')
            check('table: a take-back made on it reaches everyone', all(wait_moves(p, n0 + 2, 12) for p in (A, B, T)) and len({p.hash() for p in (A, B, T)}) == 1)
        if who is not T: check('table: no take-back for a move made on a phone', False) if T.ev('() => window.__BW.canUndo()') else None
    print('     moves', by, 'scans', seen)
    check('table: a take-back was allowed on it', undone > 0)
    check('table: moves were made on it and on the phones', by['table'] > 5 and by['phone'] > 5, by)
    check('table: nothing private on it, in %d looks' % seen, not leaks, leaks[:6])
    check('table: a move that needs a hand is refused', T.ev("() => { const X = window.__BW, S = X.S; if (S.phase !== 'play') return true; const n = X.G.moves.length, a = X.E.legal(S).find(a => !X.tableMay(a)); return !a || X.act(a) === false && X.G.moves.length === n; }"))
    dismiss(T); bar(T); T.click('[data-act=menu]'); t = T.page.inner_text('.sheet'); check('table: its menu has no player actions', 'New game' not in t and 'phone' not in t.lower(), t); T.shot('table-menu')
    no_errors('table', A, B, T)
    for p in (A, B, T): p.ctx.close()

def t_seat(browser):
    """A phone that enters the code of a game already under way asks which player it is and takes over that side
    (no new name, no new guest); a fresh invite still joins without asking; it also works after the relay forgot the game."""
    A = Phone(new_ctx(browser), 'A6'); B = Phone(new_ctx(browser), 'B6'); rng = random.Random(33)
    code = host_online(A, 'Ana'); join_online(B, 'Ben', code)
    check('seat: a fresh invite joins as the guest without asking', B.ev('() => window.__BW.G.mySeat') == 'B' and not B.visible('[data-act=seatpick]'))
    A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000)
    ok = play_two(A, B, rng, 5, label='seat'); check('seat: first moves in step', ok)
    names = lambda ph: ph.ev('() => window.__BW.G.names')
    def join_code(ph, name):
        ph.page.goto(URL); ph.page.fill('#myname', name); ph.click('[data-act=joinnet]'); ph.page.fill('#jcode', code); ph.click('[data-act=joingo]')
        ph.page.wait_for_selector('[data-act=seatpick]', timeout=20000)
        return ph.page.locator('[data-act=seatpick]').all_inner_texts()
    # a new phone with another name takes over Ana's side
    C = Phone(new_ctx(browser), 'C6'); labels = join_code(C, 'Cyd')
    check('seat: the picker names both players', any('Ana' in l for l in labels) and any('Ben' in l for l in labels), labels)
    time.sleep(1); C.shot('seat-picker')
    C.page.locator('[data-act=seatpick][data-s=A]').click()
    C.page.wait_for_function('() => window.__BW.G.mySeat === "A"', timeout=10000)
    wait_moves(C, A.moves()); time.sleep(0.6)
    check('seat: the new phone is in step', C.hash() == A.hash(), (C.hash(), A.hash()))
    check('seat: the new phone holds the host seat', C.ev('() => window.__BW.G.role') == 'host')
    check('seat: names unchanged on every phone', names(A) == names(B) == names(C) == {'A': 'Ana', 'B': 'Ben'}, (names(A), names(B), names(C)))
    errs = A.errors[:]; A.ctx.close()          # the old phone is gone: play on with the new one
    ok = play_two(C, B, rng, 4, label='seat-new'); check('seat: the new phone and the guest play on', ok)
    if not LIVE:
        # the relay forgets the game; one more phone takes over Ben's side while the others are open
        RELAY.clear()
        D = Phone(new_ctx(browser), 'D6'); labels = join_code(D, 'Dee')
        check('seat: after the relay forgot, the picker still names both players', any('Ana' in l for l in labels) and any('Ben' in l for l in labels), labels)
        D.page.locator('[data-act=seatpick][data-s=B]').click()
        D.page.wait_for_function('() => window.__BW.G.mySeat === "B"', timeout=10000)
        wait_moves(D, C.moves()); time.sleep(0.6)
        check('seat: that phone catches up on every move', D.hash() == C.hash() and D.moves() == C.moves(), (D.moves(), C.moves()))
        errs += B.errors; B.ctx.close()
        ok = play_two(C, D, rng, 4, label='seat-forgot'); check('seat: play goes on with two replacement phones', ok)
        check('seat: names still unchanged', names(C) == names(D) == {'A': 'Ana', 'B': 'Ben'}, (names(C), names(D)))
        no_errors('seat', C, D); D.ctx.close()
    else: errs += B.errors; B.ctx.close(); no_errors('seat', C)
    check('seat: no console errors on the old phones', not errs, errs[:5])
    C.ctx.close()

def t_fixes(browser):
    """Bugs found in the old screens on 2026-12-21; the new ones must not have them."""
    step = lambda ph, a: ph.ev('a => window.__BW.act(a)', a)
    menu = lambda ph, *acts: ph.ev("acts => { for (const a of ['menu', ...acts]) document.querySelector(`[data-act=${a}]`).click(); }", list(acts))
    def until(ph, js, secs=12):
        try: ph.page.wait_for_function('() => { ' + js + ' }', timeout=secs * 1000); return True
        except Exception: return False
    ph = Phone(new_ctx(browser), 'F1'); ph.page.goto(URL); ph.page.fill('#myname', 'Zed')
    ph.ev("() => { document.querySelector('[data-act=settings]').click(); document.querySelector('[data-act=talert]').click(); document.querySelector('[data-act=talert]').click(); }"); ph.page.keyboard.press('Escape')
    check('fixes: a name being typed survives turning alerts on', ph.page.input_value('#myname') == 'Zed')
    ph.click('[data-act=local]'); time.sleep(.3); ph.ev("() => { const X = window.__BW; document.querySelector('[data-act=gateok]').click(); while (X.S.cur === 'A') X.act(X.S.pend.length ? X.E.legal(X.S)[0] : {t: 'credit'}); document.querySelector('[data-act=menu]').click(); document.querySelector('.sheet [data-act=home]').click(); }"); time.sleep(1.5)
    check('fixes: leaving right after a turn change is quiet', not ph.errors and ph.visible('#myname'), ph.errors); ph.ctx.close()
    A = Phone(new_ctx(browser), 'FA'); B = Phone(new_ctx(browser), 'FB')
    code = host_online(A, 'Ana'); join_online(B, 'Ben', code); A.page.wait_for_function('() => window.__BW.G.joined', timeout=10000); dismiss(A); dismiss(B)
    fw = A.ev('() => { const X = window.__BW; return X.S.A.hand.find(u => X.E.cardOf(u).k === "fw"); }')
    if fw is not None:
        step(A, {'t': 'install', 'u': fw, 'to': 'R'}); step(A, {'t': 'arm', 'k': 'R', 'p': '0'}); ui.idle(A.page, 200); dismiss(A)
        A.click('[data-act=undo]'); t = A.page.locator('.sheet').inner_text(); check('fixes: taking back a hold says so, not the move before it', 'hold' in t.lower() and 'install' not in t.lower(), t[:160]); A.click('.sheet [data-act=close]')
    wait_moves(B, A.moves()); ui.idle(B.page, 200); dismiss(B)
    menu(B, 'rules'); B.ev("() => { document.querySelectorAll('.sheet details').forEach((d, i) => { d.open = i < 2; }); document.querySelector('.sheet').scrollTop = 120; }"); s0 = B.ev("() => document.querySelector('.sheet').scrollTop")
    n = B.moves(); step(A, {'t': 'credit'}); wait_moves(B, n + 1); time.sleep(.8)
    now = B.ev("() => { const s = document.querySelector('.sheet'); return s && [s.scrollTop, [...s.querySelectorAll('details')].filter(d => d.open).length]; }")
    check('fixes: the rules stay where they were when the other player moves', now == [s0, 2] and s0 > 0, (now, s0)); B.page.keyboard.press('Escape')
    menu(A, 'onephone'); ok = until(B, 'return window.__BW.G.oneSeat === "A"'); menu(A, 'twophones'); ok = ok and until(B, 'return !window.__BW.G.oneSeat')
    B.page.reload(); until(B, 'return window.__BW.G && window.__BW.NET.status === "online"'); time.sleep(1)
    check('fixes: reopening shows no old "Watching live" notice', ok and 'Watching live' not in B.page.inner_text('#layer'), B.page.inner_text('#layer')[:120])
    if not LIVE:                                       # both tap New game at the same moment
        for p in (A, B): dismiss(p); menu(p, 'askrematch')
        RELAY.lag = .6
        for p in (A, B): p.ev("() => { document.querySelector('[data-act=confirmok]').click(); }")
        RELAY.lag = 0; same = False; t0 = time.time(); g = None
        while not same and time.time() - t0 < 20:
            g = [p.ev('() => { const G = window.__BW.G; return [G.gid, G.mySeat, !!(G.joined || G.role === "join")]; }') for p in (A, B)]
            same = g[0][0] == g[1][0] != code and {g[0][1], g[1][1]} == {'A', 'B'} and g[0][2] and g[1][2]; time.sleep(.2)
        check('fixes: two rematches at the same moment become one game', same, g)
    no_errors('fixes', A, B); A.ctx.close(); B.ctx.close()

def t_reopen(pw):
    d = tempfile.mkdtemp(prefix='bw-persist-'); rng = random.Random(9)
    ctx = pw.chromium.launch_persistent_context(d, channel='chrome', headless=True, viewport=PHONE, service_workers='block', args=GPU)
    ctx.add_init_script(INIT); ph = Phone(ctx, 'persist')
    ph.page.goto(URL); ph.click('[data-act=local]'); dismiss_primer(ph)
    for _ in range(15):
        a = choose(ph, rng); m0 = ph.moves(); ui_do(ph, a); wait_moves(ph, m0 + 1, 5)
    h = ph.hash(); n = ph.moves(); gid = ph.ev('() => window.__BW.G.gid'); ctx.close()
    ctx = pw.chromium.launch_persistent_context(d, channel='chrome', headless=True, viewport=PHONE, service_workers='block', args=GPU)
    ctx.add_init_script(INIT); ph = Phone(ctx, 'persist2'); ph.page.goto(URL)
    ph.page.wait_for_function('() => window.__BW.G', timeout=8000)
    check('reopen: game restored after closing the browser', ph.hash() == h and ph.moves() == n)
    dismiss(ph)
    try: bar(ph); ph.click('[data-act=menu]'); ph.click('[data-act=home]')
    except Exception:
        ph.shot('fail-reopen'); print('REOPEN STATE', ph.ev('() => JSON.stringify({pend:window.__BW.S.pend, sheet:window.__BW.ui.sheet, gate:window.__BW.ui.gate, top:(()=>{const b=document.querySelector("[data-act=menu]").getBoundingClientRect(); const el=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2); return el&&el.outerHTML.slice(0,200);})()})')); raise
    check('reopen: home lists the saved game', ph.page.locator('[data-act=gopen][data-g="%s"]' % gid).count() >= 1)
    ph.shot('home-saved')
    ph.click('[data-act=gopen][data-g="%s"]' % gid); dismiss(ph)
    check('reopen: open from the list', ph.hash() == h)
    no_errors('reopen', ph); ctx.close(); shutil.rmtree(d, ignore_errors=True)

def t_offline(browser):
    ctx = browser.new_context(viewport=PHONE); ph = Phone(ctx, 'sw')
    ph.page.goto(URL); ph.page.wait_for_function('() => navigator.serviceWorker && navigator.serviceWorker.controller || new Promise(r=>navigator.serviceWorker.ready.then(()=>r(false)))', timeout=10000)
    ph.page.reload(); time.sleep(1)
    ctx.set_offline(True); ph.page.reload()
    check('offline: page loads from the service worker cache', ph.page.locator('h1').text_content().strip().upper() == 'BLACKWIRE')
    check('offline: sound library cached', ph.ev('() => typeof ggwave_factory === "function"'))
    ctx.close()

# ---- sound: real ggwave chirps fed to a fake microphone ----
def wav_write(path, samples, rate=48000):
    data = b''.join(struct.pack('<h', max(-32767, min(32767, int(s * 32767)))) for s in samples)
    with open(path, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16) + b'data' + struct.pack('<I', len(data)) + data)
def chirp_wav(page, texts, path, proto):
    out = []
    for t in texts:
        f = page.evaluate("""async ([t,proto]) => { const gg=await ggwave_factory(); const p=gg.getDefaultParameters(); p.sampleRateInp=48000; p.sampleRateOut=48000;
          const inst=gg.init(p); const w=gg.encode(inst,t,gg.ProtocolId[proto],50); return Array.from(new Float32Array(w.buffer.slice(w.byteOffset,w.byteOffset+w.byteLength))); }""", [t, proto])
        out += [0.0] * 24000 + f
    out += [0.0] * 48000
    wav_write(path, out)
def snd_ctx(pw, d, wav):
    args = GPU + ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav, '--autoplay-policy=no-user-gesture-required']
    ctx = pw.chromium.launch_persistent_context(d, channel='chrome', headless=True, viewport=PHONE, args=args, service_workers='block', permissions=['microphone'])
    ctx.add_init_script(INIT); return ctx
def t_sound(pw, proto='GGWAVE_PROTOCOL_ULTRASOUND_FAST'):
    tmp = tempfile.mkdtemp(prefix='bw-snd-'); dA = os.path.join(tmp, 'A'); dB = os.path.join(tmp, 'B')
    silence = os.path.join(tmp, 'silence.wav'); wav_write(silence, [0.0] * 48000)
    A = Phone(snd_ctx(pw, dA, silence), 'sndA'); A.page.goto(URL); A.page.fill('#myname', 'Ana')
    A.ev('(p) => window.__BW.SND.setOpt("proto", p)', proto)
    A.click('[data-act=hseat][data-s=A]'); A.click('[data-act=soundsheet]'); A.click('[data-act=hostsnd]')
    try: A.page.wait_for_function('() => window.__BW.G && window.__BW.SND.started', timeout=15000)
    except Exception:
        print('SND STATE', A.ev('() => ({G:!!window.__BW.G, started:window.__BW.SND.started, err:window.__BW.SND.err, diag:window.__BW.SND.diag()})'), A.errors); raise
    dismiss_primer(A)
    rng = random.Random(21)
    while A.ev('() => window.__BW.E.actor(window.__BW.S)') == 'A':
        a = choose(A, rng); m0 = A.moves(); ui_do(A, a); wait_moves(A, m0 + 1, 5)
    nA = A.moves()
    A.page.wait_for_function('() => (window.__sndLog||[]).length >= 2 && !window.__BW.SND.sending && !window.__BW.SND.queued', timeout=30000)
    texts = A.ev('() => window.__sndLog'); hA = A.hash()
    check('sound: host chirped invite and moves', any(t.startswith('N') for t in texts) and sum(t.count('\nM') + t.startswith('M') for t in texts) >= nA, texts)
    wav = os.path.join(tmp, 'toB.wav'); chirp_wav(A.page, texts, wav, proto); A.ctx.close()
    B = Phone(snd_ctx(pw, dB, wav), 'sndB'); B.page.goto(URL); B.page.fill('#myname', 'Ben')
    B.ev('(p) => window.__BW.SND.setOpt("proto", p)', proto)
    B.click('[data-act=soundsheet]'); B.click('[data-act=joinsnd]')
    try:
        B.page.wait_for_function('() => window.__BW.G && window.__BW.G.moves.length >= ' + str(nA), timeout=90000)
        got = True
    except Exception: got = False
    check('sound: guest joins by sound and receives all moves (%s)' % proto, got and B.hash() == hA, (B.moves(), B.ev('() => window.__BW.SND.diag()')))
    if not got: B.ctx.close(); return False
    B.shot('sound-joined')
    bar(B); m0 = B.moves(); B.click('#acts [data-a="credit"]'); wait_moves(B, m0 + 1, 5)
    B.page.wait_for_function('() => (window.__sndLog||[]).length >= 1 && !window.__BW.SND.sending && !window.__BW.SND.queued', timeout=30000)
    btexts = B.ev('() => window.__sndLog'); hB = B.hash()
    check('sound: quick-resend button shown while sound is on', B.visible('[data-act=qresend]'))
    wav2 = os.path.join(tmp, 'toA.wav'); chirp_wav(B.page, btexts, wav2, proto); no_errors('sound guest', B); B.ctx.close()
    A = Phone(snd_ctx(pw, dA, wav2), 'sndA2'); A.page.goto(URL); A.page.wait_for_function('() => window.__BW.G', timeout=8000)
    bar(A); A.click('[data-act=soundon]')
    try: A.page.wait_for_function('() => window.__BW.G.moves.length >= ' + str(nA + 1), timeout=60000); ok = True
    except Exception: ok = False
    check('sound: host hears the guest reply and move', ok and A.hash() == hB, (A.moves(), A.ev('() => window.__BW.SND.diag()')))
    check('sound: host learned guest name by sound', A.ev('() => window.__BW.G.names.B') == 'Ben')
    no_errors('sound host', A); A.ctx.close(); shutil.rmtree(tmp, ignore_errors=True)
    return ok

TESTS = [('onephone', lambda pw, b: t_onephone_full(b)), ('gate', lambda pw, b: t_gate(b)), ('aim', lambda pw, b: t_aim(b)), ('online', lambda pw, b: t_online(b)), ('upgrade', lambda pw, b: t_upgrade(b)),
         ('alerts', lambda pw, b: t_alerts(b)), ('relay', lambda pw, b: t_relay(b)), ('seat', lambda pw, b: t_seat(b)), ('fixes', lambda pw, b: t_fixes(b)), ('table', lambda pw, b: t_table(b)), ('reopen', lambda pw, b: t_reopen(pw)), ('offline', lambda pw, b: t_offline(b)),
         ('sound', lambda pw, b: t_sound(pw) or t_sound(pw, 'GGWAVE_PROTOCOL_AUDIBLE_FAST'))]
if __name__ == '__main__':
  with sync_playwright() as pw:
      browser = pw.chromium.launch(channel='chrome', headless=True, args=GPU)
      for name, fn in TESTS:
          if ONLY and name not in ONLY.split(','): continue
          print('==', name)
          try: fn(pw, browser)
          except Exception as e:
              import traceback; traceback.print_exc(); check(name + ': ran without exceptions', False, str(e)[:400])
      browser.close()
  fails = [r for r in results if not r[1]]
  print('\n%d checks, %d failed' % (len(results), len(fails)))
  for f in fails: print('  FAIL', f[0], f[2] if f[2] else '')
  sys.exit(1 if fails else 0)
