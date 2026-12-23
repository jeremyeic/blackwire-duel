"""Plays Blackwire through its real interface: one function per kind of move, using taps and drags."""
def idle(p, ms=60, timeout=40000):
    p.wait_for_function('!__BW.playing', timeout=timeout)
    if ms: p.wait_for_timeout(ms)
def dismiss(p):
    for _ in range(6):
        hit = p.evaluate("""() => { for (const a of ['gateok','toastok','recapok']) { const b = document.querySelector(`[data-act=${a}]`); if (b) { b.click(); return a; } }
            const s = document.querySelector('.sheet [data-act=close].main'); if (s) { s.click(); return 'close'; } return null; }""")
        if not hit: return
        p.wait_for_timeout(30)
def center(p, sel):
    b = p.locator(sel).first.bounding_box(); assert b, sel
    return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
def lane(p, k):
    """the engine's name for a server -> a point on its lane"""
    return p.evaluate("""k => { const key = k === 'n' ? 'N' : 'RHX'.includes(k) ? k : 's' + __BW.S.sites[+k].no, L = __BW.WORLD.anchors().lanes[key]; return [L.x + (L.nx - L.x) * .5, (L.y + L.bottom) / 2]; }""", k)
def still(p, sel):
    """wait until a card has stopped moving"""
    a = None
    for _ in range(30):
        b = p.locator(sel).first.bounding_box()
        if a and abs(a['x'] - b['x']) + abs(a['y'] - b['y']) < .5: return b
        a = b; p.wait_for_timeout(50)
    return a
def drag(p, sel, to, hold=0):
    b = still(p, sel); x, y = b['x'] + min(26, b['width'] / 2), b['y'] + b['height'] / 2
    p.mouse.move(x, y); p.mouse.down(); p.mouse.move(x, y - 40, steps=4); p.wait_for_timeout(260)
    t = to() if callable(to) else to
    p.mouse.move(t[0], t[1], steps=6); p.wait_for_timeout(60 + hold); p.mouse.up()
def tap_lane(p, k):
    a = None
    for _ in range(30):                             # the camera may still be making room for a new lane
        b = lane(p, k)
        if a and abs(a[0] - b[0]) + abs(a[1] - b[1]) < .5: break
        a = b; p.wait_for_timeout(50)
    p.mouse.click(*b)
def tap_site(p, k):
    """touch a server's label (in the middle of its lane a firewall's name may hang, and a name opens that firewall)"""
    a = None
    for _ in range(30):
        b = p.evaluate("k => { const r = document.querySelector(`#pins .lane[data-lane='${k}'] .lb`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }", k)
        if a and abs(a[0] - b[0]) + abs(a[1] - b[1]) < .5: break
        a = b; p.wait_for_timeout(50)
    p.mouse.click(*b)
def explains(p):
    """DEEP=1: does this device explain an action first? (Then its sheet has the second touch, pressed by the page itself. A table device never explains.)"""
    return p.evaluate('() => !!(window.__deep && window.__BW.prefs.deep && !window.__BW.G.table)')
def move(p, a, by='tap'):
    """a: a legal action as the engine writes it"""
    t = a['t']; card = f'#hand .card[data-u="{a.get("u")}"]'
    if t in ('credit', 'draw', 'untag'): p.click(f'#acts [data-a={t}]')
    elif t in ('go', 'jack', 'fire', 'take', 'trash', 'leave'): p.click(f'#panel [data-a={t}]')
    elif t == 'end':
        p.click('[data-act=endturn]')
        if not explains(p): p.click('[data-act=endturn]')
    elif t == 'run':
        if by == 'drag': drag(p, '#runb', lambda: lane(p, a['k']))
        else: p.click('#runb'); tap_lane(p, a['k'])
    elif t == 'adv':
        u, no = p.evaluate("s=>[__BW.S.sites[+s].root.u, __BW.S.sites[+s].no]", a['s'])      # on the table a face-down card is marked by its place
        p.click(f'#pins .root[data-u="{u}"], #pins .root[data-at="s{no}:r"]', position={'x': 8, 'y': 12}); p.click('.insp [data-act=doadv]')
    elif t in ('rez', 'arm'):
        u = p.evaluate("a=>a.p==='r'?__BW.S.sites[+a.k].root.u:__BW.E.iceOf(__BW.S,a.k)[+a.p].u", a)
        p.locator(f'#pins [data-u="{u}"]').first.dispatch_event('click'); p.click(f'.insp [data-act={"dorez" if t == "rez" else "doarm"}]')
        if t == 'arm' and p.query_selector('.insp'): p.click('.insp [data-act=close]')
    elif t == 'trashc': p.click(f'#rigA [data-u="{a["u"]}"]'); p.click('.insp [data-act=dotrashc]')
    elif t == 'brk':
        if p.query_selector(f'[data-act=bpick][data-u="{a["u"]}"]'): p.click(f'[data-act=bpick][data-u="{a["u"]}"]')
        for s in p.query_selector_all('[data-act=bsub]:not([disabled])'):
            i = int(s.get_attribute('data-i'))
            if (s.get_attribute('aria-pressed') == 'true') != bool(a['m'] >> i & 1): p.click(f'[data-act=bsub][data-i="{i}"]')
        p.click('[data-act=dobrk]')
    else:                                           # a card from the hand
        k = a.get('to', a.get('k') if t == 'event' else None)
        if by == 'drag': drag(p, card, (lambda: lane(p, k)) if k is not None else (lambda: p.evaluate("(r=>[r.left+r.width/2,r.top+r.height*.4])(document.querySelector('#stage').getBoundingClientRect())")))
        else:
            still(p, card); p.locator(card).first.click(position={'x': 12, 'y': 40})
            if k is not None: p.click('.insp [data-act=choose]'); tap_lane(p, k)
            else: p.click('.insp [data-act=playcard]')
