#!/usr/bin/env python3
"""The rules screen: the short rules, the full guide, and the page about each card.
Run: <venv>/bin/python tests/rules.py [--only words,own,sums,numbers,cards,pages,place,layout,bar] [--dump DIR]      LIVE=<address> checks the live page"""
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
SETS = [None, '', 'b', 'm', 'c', 'bm', 'bc', 'mc', 'bmc', 'e1']               # None: Blackwire's own decks; 'e1': the Elevation decks; the rest: which expansions are on
SIZES = {'phone': (390, 844), 'se': (375, 667), 'mini': (320, 568), 'sideways': (844, 390), 'tablet': (820, 1180)}
def page(b, set=None, size='phone'):
    w, h = SIZES[size]; c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); pg = c.new_page(); pg.errs = []; pg.set_default_timeout(25000)
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.add_init_script("if(!localStorage.getItem('blackwire.prefs')) localStorage.setItem('blackwire.prefs', JSON.stringify(%s))" % ('{gfx:1,coach:false,fast:true,gw:false}' if set is None else "{gfx:1,coach:false,fast:true,gw:true,exp:'b',el:true}" if set == 'e1' else "{gfx:1,coach:false,fast:true,gw:true,exp:'%s'}" % set))
    pg.add_init_script("{ const p = JSON.parse(localStorage.getItem('blackwire.prefs')); if (p.explain === undefined) { p.explain = %s; localStorage.setItem('blackwire.prefs', JSON.stringify(p)); } }" % ('true' if os.environ.get('DEEP') else 'false'))
    pg.goto(URL); pg.wait_for_function('() => window.__BW && document.querySelector("[data-act=rules]")'); return pg
def rules(pg, by='#home [data-act=rules]'): pg.click(by); pg.wait_for_selector('.sheet #r-guide', state='attached'); pg.wait_for_timeout(320)
OPEN = "() => document.querySelectorAll('.sheet details').forEach(d => { d.open = true; })"
name = lambda s: 'own decks' if s is None else 'Elevation' if s == 'e1' else 'Gateway' + (' +' + s if s else '')

def words(b, dump):
    """what's written: nothing half-made, the right sections for the cards in play, and the short rules first"""
    for s in SETS:
        pg = page(b, s); rules(pg); pg.evaluate(OPEN); t = pg.evaluate("() => document.querySelector('.sheet').innerText"); h = pg.evaluate("() => [...document.querySelectorAll('.sheet summary')].map(x => x.textContent)")
        odd = [w for w in ('undefined', 'NaN', '{', '}', '[object', ' .', ' ,', '..', 'null', ' and .') if w in t]
        check(f'words {name(s)}: nothing half-made', not odd and not pg.errs, (odd, pg.errs))
        check(f'words {name(s)}: short rules, then the guide, then the cards', h.index('Winning') == 0 and h.index('A run, step by step') < h.index('What the game is about') < h.index('Syndicate cards') < h.index('Symbols') if s is None else h.index('Winning') == 0 and h.index('End of a turn') < h.index('What the game is about') < h.index('Syndicate cards') < h.index('If you know Netrunner'), h)
        el = s == 'e1'; e = '' if el else s or ''; want = {'Viruses': el or 'b' in e or 'm' in e, 'Upgrades': s is not None, 'Characters': 'c' in e, **{k: el for k in ('The ready-made decks', 'Projects you score yourself', 'Lasting damage', 'Credits that come back each turn')}}
        check(f'words {name(s)}: sections fit the cards in play', all((k in h) == v for k, v in want.items()), h)
        if dump:
            os.makedirs(dump, exist_ok=True); open(os.path.join(dump, 'guide-' + ('own' if s is None else 'elevation' if el else 'gw-s' + s) + '.txt'), 'w').write(t)
        pg.context.close()
def own(b, dump):
    """the guide and the card texts keep to this game's own words, and name no card that isn't in play"""
    pg = page(b)
    r = pg.evaluate("""sets => { const X = __BW, E = X.E, SG = E.SG, {NOTES, WHONOTES, guideParts, inSet} = X.guide, bad = [], out = []; let n = 0;
      const plain = h => h.replace(/<svg.*?<\\/svg>/gs, ' ').replace(/<[^>]*>/g, ' '), no = /[\u2013\u2014]|\\b(corp|runner|ice|hq|r&d|agendas?|rez|rezzed|clicks?|clicked|net damage|brain damage|core damage|subroutines?|icebreakers?|hosted|virus counters? token|archives|remote server)\\b/i;
      const look = (w, h) => { n++; const m = plain(h).match(no); if (m) bad.push([w, m[0]]); };
      for (const s of sets) { const g = guideParts(s), e = SG.isE(s), ids = new Set(s ? [...inSet(s, 'A'), ...inSet(s, 'B'), ...(e ? ['A', 'B'].flatMap(w => SG.DECKS[w].map(d => d.who)) : s.includes('c') ? Object.keys(SG.WHO).filter(i => !SG.WHO[i].e) : [])] : Object.keys(E.C0));
        for (const [t, L] of g) for (const p of L.filter(Boolean)) { look(p[0], p[0] + ' ' + p[1]); for (const m of p[1].matchAll(/\\{(\\w+)/g)) if (!ids.has(m[1])) out.push([s, p[0], m[1]]); } }
      for (const N of [NOTES, WHONOTES]) for (const [i, L] of Object.entries(N)) { look(i, L.join(' ')); if (E.C[i] && !E.C[i].e || SG.WHO[i] && !SG.WHO[i].e) for (const m of L.join(' ').matchAll(/\\{(\\w+)/g)) if ((E.C[m[1]] || SG.WHO[m[1]]).e) out.push(['a card from another set', i, m[1]]); }
      return {bad, out, n}; }""", [None] + ['s' + s for s in SETS if s not in (None, 'e1')] + ['e1'])
    check(f'own: {r["n"]} texts in the game\'s own words, no long dashes', not r['bad'] and r['n'] > 200, r['bad'][:8]); check('own: only cards that are in play are named', not r['out'], r['out'][:8]); pg.context.close()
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
          const str = E.C[f].str + (f === 'palisade' && site ? 2 : 0) + (f === 'pharos' && adv ? 5 : 0) + (f === 'scatter' ? 4 : 0); same(breakSum(b, f, {str, lines: n, n: 1 + more, ok}), SG.breakCost(S, u(b), u(f), n), [b, f, site, adv, more, ok, n].join()); } }
      // the Elevation cards that change a sum: company for Scatter Field, Chromatophores on the firewall, GAMEDRAGON Pro on the breaker, before and after it has paid for strength once
      for (const b of B) for (const f of F) { if (!E.C[b].g || !E.C[f].g) continue; const all = E.C[f].subs.length, up = E.C[b].boost[1];
        for (const two of [0, 1]) for (const any of [false, true]) for (const plus of [0, 1, 1 + 2 * (up === 'n' ? 1 : up)]) { const S = SG.newGame({gid: 'abcde', set: 'e1'}), I = x => ({u: u(x), rez: true, arm: true, prog: 0, t: 0}), R = (x, h) => ({u: u(x), cred: 0, vir: 0, t: 0, host: h == null ? null : h});
          S.srv.R = two ? [I(f === 'kess' ? 'fly' : 'kess'), I(f)] : [I(f)]; S.B.rig = [R(b), ...(any ? [R('chroma', u(f))] : []), ...(plus ? [R('dragon', u(b))] : [])]; if (plus > 1) S.run = {k: 'R', pos: two + 1, weak: 0, bst: {[u(b)]: plus - 1}};
          same(breakSum(b, f, {str: E.C[f].str + (f === 'scatter' && !two ? 4 : 0), any, plus}), SG.breakCost(S, u(b), u(f), all), [b, f, 'two' + two, 'any' + any, 'plus' + plus].join()); } }
      return out; }""")
    check('sums: every card and character has a text', not r['missing'] and not r['extra'], (r['missing'], r['extra'])); check(f'sums: {r["n"]} prices match the rules engine', not r['bad'] and r['n'] > 1500, r['bad'][:6])
    if dump:
        t = pg.evaluate("() => { const E = __BW.E, {NOTES, WHONOTES} = __BW.guide, nm = t => t.replace(/\\{(\\w+)(\\|[^}]*)?\\}/g, (m, i) => (E.C[i] || E.SG.WHO[i]).n), row = (n, c, id) => `## ${c.n} [${id}]\\nHOW: ${nm(n[0])}\\nUSE: ${nm(n[1])}\\nAGAINST: ${nm(n[2] || '-')}\\n`; return [0, 1].map(g => Object.keys(NOTES).filter(i => !!E.C[i].g === !!g).map(i => row(NOTES[i], E.C[i], i)).join('\\n')).concat(Object.keys(WHONOTES).map(i => row(WHONOTES[i], E.SG.WHO[i], i)).join('\\n')); }")
        for f, x in zip(('cards-own', 'cards-gw', 'cards-characters'), t): open(os.path.join(dump, f + '.txt'), 'w').write(x)
    pg.context.close()
def numbers(b, dump):
    """what the Elevation texts say happens is what happens: each card is played in the rules engine, and its number has to be in the text"""
    pg = page(b)
    r = pg.evaluate("""() => { const X = __BW, E = X.E, SG = E.SG, {NOTES, guideParts} = X.guide, bad = []; let n = 0; const u = (id, k = 0) => E.UID.map((x, i) => x === id ? i : -1).filter(i => i >= 0)[k], plain = t => t.replace(/\\{(\\w+)\\}/g, (m, i) => (E.C[i] || SG.WHO[i]).n).replace(/<[^>]*>/g, ' ').replace(/ +/g, ' ');
      const guide = plain(guideParts('e1').flatMap(([t, L]) => L.filter(Boolean).map(x => x[1])).join(' ')), says = (id, ...L) => { const t = id ? plain(NOTES[id].join(' ')) : guide; for (const x of L) { n++; if (!t.includes(x)) bad.push([id || 'guide', x]); } };
      const go = (S, ...L) => { for (const a of L) S = SG.apply(S, a); return S; }, rig = (id, o) => Object.assign({u: u(id), cred: E.C[id].refill || 0, vir: 0, t: 0, host: null}, o), at = (id, o) => Object.assign({u: u(id), rez: true, arm: true, prog: 0, cred: 0, t: 0}, o), site = (root, ups = [], ice = []) => ({no: 1, root, ups, ice});
      const pick = (S, f) => go(S, {t: 'pick', i: SG.opts(S, S.pend[0]).findIndex(f)});
      const fill = (...ids) => E.UID.map((x, i) => ids.includes(x) ? i : -1).filter(i => i >= 0);
      const start = (w, cred = 20) => { let S = go(SG.newGame({gid: 'abcde', set: 'e1'}), {t: 'pick', i: 0}, {t: 'pick', i: 0}, {t: 'pick', i: 0}, {t: 'pick', i: 0}); if (w === 'B') S = go(S, {t: 'end'}); while (S.pend.length) S = go(S, SG.legal(S)[0]); S[w].cred = cred; S.A.hand = []; S.B.hand = []; S.A.deck = fill('hedge', 'seamless', 'subsidy'); S.B.deck = fill('gamble', 'comm'); return S; };      // the decks hold nothing that is put on the table below
      let S, T, c;
      S = start('A'); S.A.hand = [u('petty')]; T = go(S, {t: 'op', u: u('petty')}); c = T.A.cred - 20; says('petty', `you end up ${c} richer`); if (T.clicks !== 2) bad.push('petty: first time'); T.flags.did = false; S = go(T, {t: 'op', u: u('petty')}); says('petty', `${S.A.cred - 20} credits richer, for ${3 - S.clicks} action in all`); if (!S.A.gone.includes(u('petty'))) bad.push('petty: gone');
      S = start('A'); S.sites = [site(at('humres'))]; T = go(S, {t: 'use', u: u('humres')}); says('humres', `takes ${3 - T.clicks} actions`, `gain ${T.A.cred - 20} credits and draw ${T.A.hand.length} cards`, `up to ${T.pend[0].n} cards`);
      S = start('B'); S.sites = [site(at('idio', {prog: 2}))]; S.B.cred = 9; S.A.cred = 5; S = go(S, {t: 'end'}); T = pick(S, o => o.id === 'yes'); says('idio', `You get ${T.A.cred - 5} back and the Ghost loses ${9 - T.B.cred}`);
      S = start('A'); S.sites = [site(at('bank', {prog: 2, rez: false}))]; S = go(S, {t: 'adv', s: '0'}); if (S.pend[0].k !== 'score') bad.push('bank: not asked when full'); S = go(pick(S, o => o.no), {t: 'adv', s: '0'}); S = go(pick(S, o => o.no), {t: 'adv', s: '0'}); T = pick(S, o => o.id === 'score'); c = T.A.ctr[u('bank')]; says('', `With 5 advances you score it: ${T.A.pts} points and ${c} counters`, `Scored with 5 advances ${c} counters`); if (T.pend[0].k !== 'otb') bad.push('bank: no counter used in the same turn');
      S = start('A'); S.srv.R = [at('kess'), at('fly', {})]; S.ups.X = [at('mercia', {rez: false})]; S.A.hand = [u('bumi')]; S.clicks = 1; S = go(S, {t: 'credit'}); c = S.A.cred; T = pick(S, o => o.u === u('bumi')); says('mercia', `it wakes up at that moment, for ${c - T.A.cred}`); c = T.A.cred; T = pick(T, o => o.k === 'R'); says('mercia', `In front of a server that has 2, you pay ${c - T.A.cred} in place of 2`); if (!T.ups.R.some(x => x.u === u('mercia'))) bad.push('mercia: didn’t move');
      S = start('B'); S.sites = [site(at('regolith', {cred: 15}), [at('mahkota', {rez: false})], [at('bumi', {rez: false})])]; S.A.cred = 20; S.B.hand = S.B.deck.splice(0, 4); const own = E.C.regolith.trash; T = go(S, {t: 'run', k: '0'}); says('mahkota', `{bumi} costs you ${20 - T.A.cred - E.C.mahkota.rez}`.replace('{bumi}', E.C.bumi.n)); while (T.pend[0].k !== 'acc') T = go(T, SG.legal(T).find(a => a.t === 'go') || SG.legal(T)[0]); c = SG.trashCost(T, u('regolith')); says('mahkota', `costs the Ghost ${c} to trash, not ${own}`); says('', `it costs ${c}, and you pay ${c - E.C.azimat.refill} yourself`);
      T.B.rig = [rig('azimat')]; T.B.cred = 9; S = go(T, {t: 'trash'}); if (9 - S.B.cred !== c - 2) bad.push('azimat with mahkota'); for (const [id, w] of [['spin', 'it’s free'], ['regolith', 'you pay 1 yourself']]) { S = start('B', 9); S.sites = [site(at(id, {cred: 3}))]; S.B.rig = [rig('azimat')]; T = go(S, {t: 'run', k: '0'}, {t: 'trash'}); c = 9 - T.B.cred; says('azimat', `${E.C[id].n} costs ${E.C[id].trash}, so ${w}`); if (c !== (id === 'spin' ? 0 : 1)) bad.push('azimat ' + id); }
      for (const k of [0, 1, 2]) { S = start('B'); S.B.rig = ['unity', 'echelon'].slice(0, k).map(i => rig(i)); c = SG.priceB(S, u('princ')); says('princ', ['costs %% to install', '%% with one', '%% with two'][k].replace('%%', c)); }
      S = start('B'); S.B.hand = [u('hustle')]; S = go(S, {t: 'install', u: u('hustle')}); S.clicks = 9; for (c = 0; SG.rigHas(S, 'hustle'); c++) S = go(S, {t: 'run', k: 'X'}); says('hustle', `takes ${c} runs and leaves you ${S.B.cred - 20} richer`); if (S.B.hand.length !== 1) bad.push('hustle: no card');
      for (const k of [4, 3]) { S = start('B'); S.clicks = k; S.B.hand = [u('ritual')]; T = go(S, {t: 'event', u: u('ritual')}); says('ritual', `${T.B.hand.length} if it’s the ${k === 4 ? 'first' : 'second'}`); if (T.clicks !== k - 1) bad.push('ritual: actions'); } S = start('B'); S.clicks = 1; S.B.hand = [u('ritual')]; if (SG.legal(S).some(a => a.t === 'event')) bad.push('ritual: last action');
      S = start('B'); S.B.heap = [u('ferment')]; S.B.hand = [u('scrounge')]; T = go(S, {t: 'event', u: u('scrounge')}); says('scrounge', `takes ${4 - T.clicks} actions and costs ${20 - T.B.cred - E.C.ferment.cost} credit`);
      S = start('B'); S.B.rig = [rig('drone', {pow: E.C.drone.pow})]; S = pick(go(S, {t: 'run', k: 'R'}), o => o.id === 'yes'); says('drone', `comes with ${E.C.drone.pow} counters`, 'spend 1 to see 1 more card'); if (S.run.nc !== 2 || S.B.rig[0].pow !== 1) bad.push('drone: ' + S.run.nc);
      S = start('B'); S.sites = [site(null, [], [at('palisade'), at('palisade', {u: u('palisade', 1)})])]; S.B.rig = [rig('princ'), rig('dragon', {host: u('princ')})]; T = go(S, {t: 'run', k: '0'}, {t: 'brk', u: u('princ'), m: 1}); c = 20 - T.B.cred; S = go(T, {t: 'go'}, {t: 'brk', u: u('princ'), m: 1}); says('dragon', `the first costs ${c} and the second ${T.B.cred - S.B.cred}`);
      for (const k of [1, 2, 3]) { S = start('B'); S.B.core = k; says('', `${k} lasting damage ${SG.handMax(S, 'B')} cards at the end`); } S = start('B'); S.B.core = 6; T = go(S, {t: 'end'}); if (!T.winner || T.winner.how !== 'flatline') bad.push('lasting damage: below 0');
      S = start('B'); S.sites = [site(at('offworld', {prog: 3, rez: false}))]; S.srv.R = [at('syail', {prog: 3})]; S.B.hand = S.B.deck.splice(0, 4); S = pick(go(S, {t: 'run', k: 'R'}), o => o.u === u('offworld')); if (S.A.pts || S.sites[0].root.prog !== 4) bad.push('syail: during the run'); S = go(S, {t: 'fire'}); while (S.cur === 'B' && !S.winner) S = go(S, SG.legal(S).find(a => a.t === 'jack' || a.t === 'end' || a.t === 'leave') || SG.legal(S)[SG.legal(S).length - 1]); if (S.A.pts !== 2) bad.push('syail: not scored at the start of the next turn');
      S = start('A'); S.srv.R = []; S.A.scored = [u('ingatan')]; S.A.ctr = {[u('ingatan')]: 1}; S.A.arch = [u('kess')]; S.clicks = 1; S = go(S, {t: 'credit'}); if (S.pend[0].k !== 'ing') bad.push('ingatan: not asked'); c = S.A.cred; S = pick(S, o => o.u === u('kess')); S = pick(S, o => o.k === 'R'); if (S.A.cred !== c || S.A.ctr[u('ingatan')] || !S.srv.R.some(x => x.u === u('kess') && !x.rez)) bad.push('ingatan: not a free install for 1 counter'); says('ingatan', 'spend 1 counter to install a card from the Archive for free', 'A firewall still costs its number to wake up');
      const met = (id, o, ...prog) => { S = start('B'); S.srv.R = [at(id, o)]; S.B.hand = S.B.deck.splice(0, 4); S.B.rig = prog; return go(S, {t: 'run', k: 'R'}); };
      T = met('bumi', {rez: false}, rig('botulus', {vir: 2, host: u('bumi')}), rig('leech'), rig('drone')); if (T.pend[0].k !== 'bumi' || SG.opts(T, T.pend[0]).some(o => o.u === u('leech'))) bad.push('bumi: as it wakes up'); T = go(pick(T, o => o.u === u('botulus')), {t: 'fire'}); T = pick(T, o => o.u === u('leech')); if (T.B.rig.map(x => E.UID[x.u]).join() !== 'drone') bad.push('bumi: programs'); says('bumi', `they lose a random card, and can hold ${5 - SG.handMax(T, 'B')} card less for the rest of the game`); if (T.B.hand.length !== 3 || T.B.core !== 1 || !T.run) bad.push('bumi: lasting damage, and the run goes on');
      T = met('fly', {rez: false}, rig('leech', {vir: 3}), rig('drone', {pow: 2})); if (T.B.rig[0].vir || T.B.rig[1].pow !== 2) bad.push('fly: clears virus counters and no others'); T = met('fly', {}, rig('leech', {vir: 3})); if (!T.B.rig[0].vir) bad.push('fly: already awake'); for (const id of ['fly', 'kess']) { T = go(met(id, {}), {t: 'fire'}); if (T.run) bad.push(id + ': doesn’t end the run'); }
      T = met('kess', {}, rig('buzzsaw')); if (SG.legal(T).some(a => a.t === 'brk')) bad.push('chroma: not needed'); T = met('kess', {}, rig('buzzsaw'), rig('chroma', {host: u('kess')})); if (!SG.legal(T).some(a => a.t === 'brk' && a.u === u('buzzsaw'))) bad.push('chroma: any breaker');
      S = start('A'); S.A.hand = [u('kpi'), u('kess'), u('palisade')]; S.srv.R = [at('fly')]; S.sites = [site(at('offworld', {prog: 3, rez: false}))]; S = go(S, {t: 'op', u: u('kpi')}); c = SG.opts(S, S.pend[0]).map(o => o.id); says('kpi', `You do ${S.pend[0].n} of these ${c.length} things`, `It takes ${3 - S.clicks} action and ${20 - S.A.cred} credit`); c = S.A.cred; T = pick(S, o => o.id === 'cred'); says('kpi', `or gain ${T.A.cred - c} credits`); if (SG.opts(T, T.pend[0]).some(o => o.id === 'cred')) bad.push('kpi: the same thing twice'); T = pick(pick(T, o => o.id === 'ice'), o => o.u === u('kess')); T = pick(T, o => o.k === 'R'); if (T.A.cred !== c + 2 || T.srv.R.length !== 2) bad.push('kpi: free firewall'); T = pick(S, o => o.id === 'adv'); if (T.pend[0].k === 'padv') T = pick(T, o => o.u === u('offworld')); if (T.A.pts !== 2) bad.push('kpi: the last advance');
      return {bad, n}; }""")
    check(f'numbers: {r["n"]} numbers in the Elevation texts are what the rules engine does', not r['bad'] and r['n'] > 25 and not pg.errs, (r['bad'], pg.errs)); pg.context.close()
def pages(b, dump):
    """what each card's page says around the text: how many copies are in which decks, the numbers in the boxes, and the price list, against the card data and the rules engine"""
    pg = page(b, 'e1'); rules(pg)
    r = pg.evaluate("""() => { const E = __BW.E, SG = E.SG, bad = [], b = document.createElement('button'), u = id => E.UID.indexOf(id), all = s => new Set(SG.DECKS[s].flatMap(d => d.list.map(x => x[0]))), A = [...all('A')], B = [...all('B')], F = A.filter(i => E.C[i].k === 'fw'), K = B.filter(i => E.C[i].brk); b.dataset.act = 'cardref'; let rows = 0, n = 0;
      const S0 = (k, f, b, alone, adv) => { const S = SG.newGame({gid: 'abcde', set: 'e1'}), I = x => ({u: u(x), rez: true, arm: true, prog: adv, t: 0}), l = alone ? [I(f)] : [I(f === 'kess' ? 'fly' : 'kess'), I(f)]; if (k === 'R') S.srv.R = l; else S.sites = [{no: 1, ice: l, ups: [], root: null}]; S.B.rig = [{u: u(b), cred: 0, vir: 0, t: 0, host: null}]; return SG.breakCost(S, u(b), u(f), E.C[f].subs.length); };
      const prices = (f, b) => { const w = f === 'palisade' ? [['R', 0, 0], ['0', 0, 0]] : f === 'pharos' ? [['R', 0, 0], ['R', 0, 3]] : f === 'scatter' ? [['R', 0, 0], ['R', 1, 0]] : [['R', 1, 0]]; return w.map(([k, alone, adv]) => S0(k, f, b, alone, adv)).filter(x => x != null); };
      for (const id of [...A, ...B]) { n++; const c = E.C[id], D = SG.DECKS[c.s], L = D.map(d => [d.n, d.us.filter(x => E.UID[x] === id).length]).filter(x => x[1]), same = L.length === D.length && L.every(x => x[1] === L[0][1]); b.dataset.u = u(id); document.querySelector('.sheet').appendChild(b); b.click(); const a = document.querySelector('.about'), q = s => a.querySelector(s);
        const said = q('.ahead small').textContent, want = (c.s === 'A' ? 'Syndicate, ' : 'Ghost, ') + (same ? `${L[0][1]} in each of the ${D.length} decks` : L.map(([n, k]) => `${k} in ${n}`).join(', ')); if (said !== want) bad.push([id, said, want]);
        const fact = [...a.querySelectorAll('.facts b')].map(x => x.textContent), exp = [...(c.k === 'project' ? [c.req, c.pts] : []), ...(c.div ? ['You'] : []), ...(c.rez != null ? [c.rez] : []), ...(c.k === 'fw' ? [c.str] : []), ...(c.trash != null && c.k !== 'fw' ? [c.trash] : []), ...(c.cost != null ? [c.cost] : []), ...(c.clk ? [c.clk] : []), ...(c.use > 1 ? [c.use] : []), ...(c.k === 'prog' ? [c.mem] : []), ...(c.brk ? [c.str] : []), ...(c.pow ? [c.pow] : []), ...(id === 'azimat' || id === 'mahkota' ? [2] : []), ...(c.region ? [1] : [])].map(String); if (fact.join() !== exp.join()) bad.push([id, 'boxes', fact.join(), exp.join()]);
        const tb = q('.tb'), got = tb ? [...tb.children].filter((x, i) => !(i % 2)).map((x, i) => E.UID[+x.querySelector('.cl').dataset.u] + ' ' + parseInt(tb.children[2 * i + 1].textContent)).sort() : [], list = (c.k === 'fw' ? K.flatMap(x => prices(id, x).map(p => x + ' ' + p)) : c.brk ? F.flatMap(x => prices(x, id).map(p => x + ' ' + p)) : []).sort(); rows += got.length; if (got.join() !== list.join()) bad.push([id, 'prices', got.join(), list.join()]);
        a.querySelector('.x').click(); }
      for (const w of 'AB') for (const d of SG.DECKS[w]) { delete b.dataset.u; b.dataset.who = d.who; document.querySelector('.sheet').appendChild(b); b.click(); const t = document.querySelector('.about .ahead small').textContent; if (!t.includes(d.n)) bad.push([d.who, t]); document.querySelector('.about .x').click(); delete b.dataset.who; }
      return {bad, n, rows}; }""")
    check(f'pages: {r["n"]} cards say the right copies, boxes and {r["rows"]} prices', not r['bad'] and r['n'] > 80 and r['rows'] > 60 and not pg.errs, (r['bad'][:5], pg.errs))
    t = pg.evaluate("() => { const L = [...document.querySelectorAll('.sheet details.gd')].find(d => d.querySelector('summary').textContent === 'The ready-made decks').textContent, SG = __BW.E.SG; return ['A', 'B'].flatMap(s => SG.DECKS[s]).filter(d => !L.includes(`${d.n}, ${d.us.length} cards. You are ${SG.WHO[d.who].n}. ${d.how}`)).map(d => d.id); }")
    check('pages: every ready-made deck is described, with its size and character', not t, t); pg.context.close()
def cards(b, dump):
    """every card name and every card picture in the rules opens that card's page"""
    for s in (None, '', 'bmc', 'e1'):
        pg = page(b, s); rules(pg); pg.evaluate(OPEN)
        r = pg.evaluate("""() => { const q = () => [...document.querySelectorAll('.sheet [data-act=cardref]')], E = __BW.E, n = q().length, seen = {}, bad = []; let names = 0;
          for (let i = 0; i < n; i++) { const el = q()[i], id = el.dataset.who || E.UID[+el.dataset.u], c = E.SG.WHO[id] || E.C[id], word = el.classList.contains('cl') ? el.textContent : null; if (word) names++; if (word && word !== c.n && word !== 'card name') bad.push(['name', word, id]);
            if (seen[id]) continue; seen[id] = 1; el.click(); const a = document.querySelector('.sheet.about'), t = a && a.innerText || ''; if (!a || a.querySelector('h2').textContent !== c.n || !t.includes('How it works') || t.length < 200 || /undefined|NaN|[{}]/.test(t)) bad.push(['page', id, t.slice(0, 80)]);
            const x = document.querySelector('.sheet.about [data-act=close]'); if (x) x.click(); if (!document.querySelector('.sheet #r-guide')) { bad.push(['back', id]); break; } }
          return {n, names, pages: Object.keys(seen), bad}; }""")
        want = pg.evaluate("s => { const E = __BW.E, SG = E.SG, own = o => Object.keys(o).filter(i => !o[i].e); return s === null ? Object.keys(E.C0) : s === 'e1' ? [...new Set(['A', 'B'].flatMap(w => SG.DECKS[w].flatMap(d => [d.who, ...d.list.map(x => x[0])])))] : [...own(SG.C), ...own(SG.WHO)]; }", s)
        check(f'cards {name(s)}: {r["n"]} things to tap ({r["names"]} names in the text), {len(r["pages"])} card pages', not r['bad'] and not pg.errs and set(r['pages']) == set(want), (sorted(set(r['pages']) ^ set(want)), r['bad'][:6], pg.errs)); pg.context.close()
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
    for s in (None, 'bmc', 'e1'):
        pg = page(b, s); rules(pg); there_and_back(pg, f'{name(s)}, home screen')
        pg.click('[data-act=local]'); pg.wait_for_selector('[data-act=gateok]'); pg.evaluate("() => document.querySelector('[data-act=menu]').click()"); rules(pg, '.sheet [data-act=rules]'); there_and_back(pg, f'{name(s)}, over the pass-the-phone screen')
        check(f'place {name(s)}: the pass-the-phone screen is still there after', pg.locator('[data-act=gateok]').count() == 1)
        pg.click('[data-act=gateok]'); pg.wait_for_timeout(300); rules(pg, '#top [data-act=rules]'); there_and_back(pg, f'{name(s)}, in a game, from the book in the top bar')
        pg.click('[data-act=menu]'); pg.click('.sheet [data-act=home]'); pg.wait_for_timeout(300); pg.evaluate("g => { __BW.prefs.gw = !g; __BW.prefs.exp = ''; __BW.prefs.el = false; }", s is not None); rules(pg)
        check(f'place {name(s)}: back home, the rules follow the cards chosen now', ('These rules are for the System Gateway cards' if s is None else 'These rules are for Blackwire’s own decks') in pg.locator('.sheet').inner_text())
        pg.evaluate("() => document.querySelector('.sheet .cl.demo').focus()"); pg.keyboard.press('Enter'); check(f'place {name(s)}: a card name also opens with the keyboard', pg.locator('.sheet.about').count() == 1); pg.context.close()
def still(pg):
    """the longer the rules, the longer the smooth scroll takes: wait until it has stopped"""
    was = None
    for _ in range(25):
        pg.wait_for_timeout(150); now = pg.evaluate("() => document.querySelector('.sheet').scrollTop")
        if now == was: return
        was = now
def layout(b, dump):
    """nothing sticks out sideways, and the bar on top gets you to each part"""
    WIDE = "() => { const s = document.querySelector('.sheet'), R = s.getBoundingClientRect().right + .5, o = []; if (s.scrollWidth > s.clientWidth) o.push('scrolls sideways'); s.querySelectorAll('*').forEach(e => { if (e.getBoundingClientRect().right > R && !e.closest('svg')) o.push(e.className + ': ' + e.textContent.slice(0, 40)); }); return o.slice(0, 5); }"
    for z in SIZES:
        for s in (None, 'bmc', 'e1'):
            pg = page(b, s, z); rules(pg); pg.evaluate(OPEN); w = pg.evaluate(WIDE); check(f'layout {z}, {name(s)}: the rules fit', not w, w); pg.evaluate("() => document.querySelectorAll('.sheet details').forEach(d => { d.open = false; })")
            r = pg.evaluate("([wide, s]) => { const f = eval(wide), E = __BW.E, bad = [], b = document.createElement('button'); b.dataset.act = 'cardref'; const on = c => s === 'e1' || !c.e, L = Object.keys(E.C).filter(i => !!E.C[i].g === !!s && on(E.C[i])).concat(s ? Object.keys(E.SG.WHO).filter(i => on(E.SG.WHO[i])) : []); for (const id of L) { delete b.dataset.who; delete b.dataset.u; if (E.SG.WHO[id]) b.dataset.who = id; else b.dataset.u = E.UID.indexOf(id); document.querySelector('.sheet').appendChild(b); b.click(); const o = f(); if (o.length) bad.push([id, o]); document.querySelector('.about .x').click(); } return bad; }", [WIDE, s]); check(f'layout {z}, {name(s)}: every card page fits', not r, r[:3])
            miss = []
            for t, i in (('Cards', 'r-cards'), ('More', 'r-look'), ('Guide', 'r-guide')):
                pg.locator('.rj button', has_text=t).tap(); still(pg); y = pg.evaluate("i => { const s = document.querySelector('.sheet'), a = document.getElementById(i).getBoundingClientRect(), n = document.querySelector('.rj').getBoundingClientRect(); return [a.top - n.bottom, s.scrollHeight - s.clientHeight - s.scrollTop]; }", i)
                if not (-2 <= y[0] <= 40 or y[1] < 8): miss.append((t, y))
            pg.locator('.rj button', has_text='Short').tap(); still(pg); top = pg.evaluate("() => document.querySelector('.sheet').scrollTop"); check(f'layout {z}, {name(s)}: the bar jumps to each part', not miss and top < 2, (miss, top)); pg.context.close()
def bar(b, dump):
    """the book in the top bar: on the right, big enough to tap, nothing under or over it, and the rest of the bar still fits"""
    for z in list(SIZES) + ['old']:
        SIZES.setdefault('old', (375, 560))
        for s in (None, 'bmc', 'e1'):
            pg = page(b, s, z); pg.click('[data-act=local]'); pg.wait_for_selector('[data-act=gateok]'); pg.click('[data-act=gateok]'); pg.wait_for_timeout(500)
            r = pg.evaluate("""() => { const q = document.querySelector('#top .rb'), a = q.getBoundingClientRect(), hit = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2), g = document.querySelector('#g').getBoundingClientRect(), o = []; document.querySelectorAll('#top .ib, #top .syncw, #rival .who > *').forEach(e => { if (e === q) return; const c = e.getBoundingClientRect(); if (c.width && c.right > a.left + .5 && c.left < a.right && c.bottom > a.top && c.top < a.bottom) o.push(e.className); if (c.right > g.right + .5) o.push('off ' + e.className); });
              const nm = document.querySelector('#rival .nm'); return {w: a.width, h: a.height, right: innerWidth - a.right, hit: !!hit && q.contains(hit), over: o, name: nm ? nm.getBoundingClientRect().width : 0}; }""")
            check(f'bar {z}, {name(s)}: the book is on the right and nothing is in its way', r['w'] >= 42 and r['h'] >= 42 and r['hit'] and not r['over'] and r['right'] < 16 and r['name'] > 40, r)
            if dump: pg.screenshot(path=os.path.join(dump, f'bar-{z}-{"own" if s is None else "elev" if s == "e1" else "gw"}.png'))
            pg.tap('#top .rb'); check(f'bar {z}, {name(s)}: it opens the rules', pg.locator('.sheet #r-guide').count() == 1 and not pg.errs, pg.errs); pg.context.close()
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default='words,own,sums,numbers,cards,pages,place,layout,bar'); ap.add_argument('--dump'); o = ap.parse_args()
    srv = ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = LIVE or f'http://127.0.0.1:{srv.server_port}/index.html'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for part in o.only.split(','): globals()[part](b, o.dump)
        b.close()
    print(f'{len(bad)} failed'); sys.exit(bool(bad))
