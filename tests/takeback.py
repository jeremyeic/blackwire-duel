#!/usr/bin/env python3
"""Taking a move back: only while it taught nobody anything.
Random games with both sets of cards. Each time the rule would allow a take-back, everything the player who moved can't see is mixed up
(the decks, the other hand, what lies face-down, what is armed, the dice) and the same move is played again: they must see exactly the same.
Run: <venv>/bin/python tests/takeback.py [--only own,gw,screen] [--secs 20]"""
import argparse, json, sys, threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import rules as R
from rules import check, bad
FUZZ = r"""([sets, secs, seed]) => { const X = __BW, E = X.E, P = X.P, end = performance.now() + secs * 1000, J = JSON.stringify; let s0 = seed; const rr = () => { s0 = (s0 * 1664525 + 1013904223) >>> 0; return s0 / 4294967296; }, pick = a => a[Math.floor(rr() * a.length)];
  const out = {games: 0, moves: 0, allowed: {}, stays: {}, mixed: 0, bad: []}, fd = S => E.fd(S), inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
  const spots = S => { const l = []; for (const k of E.servers(S)) { E.iceOf(S, k).forEach((x, i) => l.push([k + ':' + i, x, 'fw'])); const st = E.site(S, k); if (st && st.root) l.push([k + ':r', st.root, 'root']); E.upsOf(S, k).forEach((x, i) => l.push([k + ':u' + i, x, 'up'])); } return l; };
  const looks = (S, w) => { const hid = u => w === 'B' && !(S.kn || []).includes(u) && (S.A.hand.includes(u) || fd(S).includes(u) || S.A.deck.includes(u) && !(S.run && S.run.acc && S.run.acc[S.run.ai] === u) || spots(S).some(([, x]) => x.u === u && !x.rez)), o = S[w === 'A' ? 'B' : 'A'], R = S.run, pd = S.pend[0];
    return J([S.phase, S.cur, S.clicks, S.turn, S.winner, S.A.cred, S.B.cred, S.B.tags, S.A.pts, S.B.pts, S.A.scored, S.B.scored, S.B.heap, S.B.rig.map(x => [x.u, x.cred, x.vir, x.t, x.host != null ? (spots(S).find(([, y]) => y.u === x.host) || [])[0] : 0]), S.A.deck.length, S.B.deck.length, S[w].hand, o.hand.length, S.A.arch.map(u => hid(u) ? '?' : u), S.kn && w === 'B' ? S.kn : 0,
      spots(S).map(([at, x]) => [at, x.rez, x.prog, x.cred, w === 'A' || x.rez ? [x.u, x.arm] : hid(x.u) ? '?' : x.u]), R && [R.k, R.pos, R.st, R.ai, R.acc && R.acc.length, R.acc && R.acc[R.ai]], pd && [pd.k, pd.who, pd.who === w ? E.opts(S, pd).map(q => q.u != null && hid(q.u) ? '?' : q.u != null ? q.u : q.id || q.no) : 0], pd && pd.who === w ? E.legal(S).length : 0, S.log.slice(-6).map(l => l.t + (l.x && l.xs === w ? l.x : ''))]); };
  const mix = (S0, w) => { const S = E.clone(S0), kn = S.kn || [], swap = (a, i, b, j) => { const t = a[i]; a[i] = b[j]; b[j] = t; }, sh = (a, keep) => { const ix = a.map((u, i) => i).filter(i => !keep(a[i])); for (let i = ix.length - 1; i > 0; i--) swap(a, ix[i], a, ix[Math.floor(rr() * (i + 1))]); }; S.rng = Math.floor(rr() * 4294967296) | 0; const acc = S.run && S.run.acc;
    if (w === 'A') { sh(S.B.deck, () => false); S.B.hand.forEach((u, i) => { if (S.B.deck.length && rr() < .8) swap(S.B.hand, i, S.B.deck, Math.floor(rr() * S.B.deck.length)); }); if (!acc) sh(S.A.deck, () => false); return S; }
    sh(S.B.deck, () => false); for (const [, x, z] of spots(S)) if (!x.rez) x.arm = z === 'fw' || S.set ? rr() < .5 : x.arm; if (acc) return S; sh(S.A.deck, u => kn.includes(u));
    const held = S.pend.map(p => p.u == null ? null : (spots(S).find(([, x]) => x.u === p.u) || [null])[0]), far = [S.A.deck, S.A.hand], kin = (u, z) => { const c = E.cardOf(u); return z === 'fw' ? c.k === 'fw' : z === 'up' ? c.k === 'upg' : ['project', 'asset'].includes(c.k); };
    S.A.hand.forEach((u, i) => { const j = Math.floor(rr() * S.A.deck.length); if (S.A.deck.length && !kn.includes(u) && !kn.includes(S.A.deck[j])) swap(S.A.hand, i, S.A.deck, j); });
    for (const [, x, z] of spots(S)) if (!x.rez && !x.prog && !kn.includes(x.u)) { const l = []; for (const a of far) a.forEach((u, i) => { if (kin(u, z) && !kn.includes(u)) l.push([a, i]); }); if (l.length) { const [a, i] = pick(l), t = a[i]; a[i] = x.u; x.u = t; } }
    S.pend.forEach((p, i) => { if (held[i]) p.u = spots(S).find(([at]) => at === held[i])[1].u; }); return S; };      // a question about a card on the table stays with its place (Tāo's swap)
  while (performance.now() < end) { out.games++; const set = pick(sets); let S = E.newGame({gid: 'z' + Math.floor(rr() * 1e4 + 1e3).toString(36).padStart(4, '0').slice(-4), set});
    for (let i = 0; i < 260 && S.phase === 'play' && performance.now() < end; i++) { const L = E.legal(S); if (!L.length) break; let a = pick(L); if (a.t === 'end' && rr() < .7) a = pick(L); if (rr() < .3) a = L.find(x => x.t === 'run') || a; if (rr() < .25) a = L.find(x => x.t === 'install') || a;
      const N = E.apply(S, a), why = P.shown(S, N), pd = S.pend[0], key = pd ? '?' + pd.k : a.t; out.moves++; inc(why ? out.stays : out.allowed, key + (why ? ':' + why : ''));
      if (!why && N.phase === 'play') for (let r = 0; r < 3; r++) { const M = mix(S, N.by); let M2; try { M2 = E.apply(M, a); } catch (e) { if (looks(S, N.by) === looks(M, N.by) && out.bad.length < 12) out.bad.push(['refused', set, J(a), key, e.message]); continue; } if (looks(S, N.by) !== looks(M, N.by)) continue; out.mixed++; const p = looks(N, N.by), q = looks(M2, N.by);
        if (p !== q && out.bad.length < 12) { let d = 0; while (p[d] === q[d]) d++; out.bad.push(['differs', set, J(a), key, N.by, p.slice(Math.max(0, d - 70), d + 60), q.slice(Math.max(0, d - 20), d + 60), N.log.slice(-3).map(l => l.t).join(' | '), J([S.run, S.pend, N.run, N.pend, M2.run, M2.pend, S.v])]); } const w2 = P.shown(M, M2); if (w2 && out.bad.length < 12) out.bad.push(['the rule itself tells', set, J(a), key, w2]); }
      S = N; } }
  return out; }"""
def fuzz(b, label, sets, secs):
    pg = R.page(b); r = pg.evaluate(FUZZ, [sets, secs, SEED]); top = lambda o: ', '.join(f'{k} {v}' for k, v in sorted(o.items(), key=lambda x: -x[1])[:60])
    print(f'  {label}: {r["games"]} games, {r["moves"]} moves. May be taken back: {top(r["allowed"])}\n  Stay: {top(r["stays"])}')
    check(f'takeback {label}: {r["mixed"]} replays with the hidden cards mixed up, and nothing looked different', not r['bad'] and r['mixed'] > 2000, json.dumps(r['bad'][:5], ensure_ascii=False)); pg.context.close()
def own(b, secs): fuzz(b, "Blackwire's own decks", [None], secs)
def gw(b, secs): fuzz(b, 'Gateway decks', ['s', 'sb', 'sm', 'sc', 'sbmc'], secs)
def elev(b, secs): fuzz(b, 'Elevation decks', ['e1'], secs)
def screen(b, secs):
    """the button: there while the move may be taken back, greyed out with a reason once it may not, on one device and against the computer"""
    for s in (None, 'bmc', 'e1'):
        for how in ('local', 'solo'):
            pg = R.page(b, s); seen = {'back': 0, 'stay': 0}; name = f'{R.name(s)}, {how}'
            if how == 'local': pg.click('[data-act=local]')
            else: pg.click('[data-act=solosheet]'); pg.wait_for_selector('.sheet'); pg.locator('.sheet [data-act=solo]').first.click()
            r = pg.evaluate(r"""async solo => { const X = __BW, E = X.E, wait = ms => new Promise(r => setTimeout(r, ms)), J = JSON.stringify, out = {back: 0, stay: 0, ai: 0, bad: [], toasts: {}}, core = S => J([S.A.cred, S.B.cred, S.A.hand, S.B.hand, S.A.deck, S.B.deck, S.sites, S.srv, S.B.rig, S.clicks, S.turn, S.rng]), t0 = performance.now();
              for (let i = 0; (performance.now() - t0 < 14000 || performance.now() - t0 < 45000 && (out.back < 4 || out.stay < 4 || solo && !out.ai)) && out.bad.length < 5; i++) { X.flush(); const g = document.querySelector('[data-act=gateok]'); if (g) { g.click(); await wait(20); } const S = X.S; if (!S || S.phase !== 'play') break; if (X.G.ai && E.actor(S) === X.G.ai.seat) { await wait(60); continue; }
                if (solo && X.stack.length > 1 && X.stack[X.stack.length - 1].by && X.stack[X.stack.length - 1].by !== E.actor(S)) { X.flush(); await wait(20); out.ai++; if (document.querySelector('#acts [data-act=undo], #panel [data-act=undo]')) out.bad.push(['offered after the computer moved']); }
                const L = E.legal(S); let a = L[Math.floor(Math.random() * L.length)]; if (a.t === 'end' && Math.random() < .6) a = L[0]; const before = core(S), me = E.actor(S); if (!X.act(a)) continue; X.flush(); await wait(30); X.flush(); const g2 = document.querySelector('[data-act=gateok]'); if (g2) { g2.click(); await wait(20); } if (X.S.phase !== 'play') break;
                const top = X.stack[X.stack.length - 1], why = X.P.shown(S, top), mine = E.actor(X.S) === me || !solo, q = document.querySelector('#acts [data-act=undo], #panel [data-act=undo]'), no = document.querySelector('#acts [data-act=undono]'); if (!mine) continue; if (solo && top.by !== me) { out.ai++; if (q) out.bad.push(['offered after the computer moved', a.t]); continue; }
                if (why) { out.stay++; if (q || X.canUndo()) out.bad.push(['offered', a.t, why]); if (no) { no.click(); await wait(10); const t = document.querySelector('.toast'); out.toasts[t ? t.innerText.replace(/\s+/g, ' ') : '-'] = 1; const n = X.G.moves.length; if (X.act({t: 'undo'}) || X.G.moves.length !== n) out.bad.push(['went back anyway', a.t]); } }
                else if (!q) out.bad.push(['not offered', a.t, X.S.pend[0] && X.S.pend[0].k]); else if (Math.random() < .5) { q.click(); X.flush(); await wait(20); X.flush(); out.back++; if (core(X.S) !== before) out.bad.push(['not the same as before', a.t]); } }
              return out; }""", how == 'solo')
            check(f'takeback on screen, {name}: {r["back"]} taken back, {r["stay"]} stayed, {r["ai"]} after the computer', not r['bad'] and not pg.errs and r['back'] > 3 and r['stay'] > 3 and (how == 'local' or r['ai'] > 0), (r, pg.errs)); print('  ', list(r['toasts'])); pg.context.close()
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default='own,gw,elev,screen'); ap.add_argument('--secs', type=float, default=20); ap.add_argument('--seed', type=int, default=20261222); o = ap.parse_args(); SEED = o.seed
    srv = ThreadingHTTPServer(('127.0.0.1', 0), R.H); threading.Thread(target=srv.serve_forever, daemon=True).start(); R.URL = R.LIVE or f'http://127.0.0.1:{srv.server_port}/index.html'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for part in o.only.split(','): globals()[part](b, o.secs)
        b.close()
    print(f'{len(bad)} failed'); sys.exit(bool(bad))
