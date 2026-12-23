#!/usr/bin/env python3
"""Games people already have must stay exactly as they were: the same game code and moves must give the same board.
  python3 tests/pins.py            compare with tests/pins.json
  python3 tests/pins.py --write    record today's rules as the truth (only for a change that is meant to end old games)"""
import json, os, re, subprocess, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
rd = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read(); src = rd('src', 'blackwire.src.html').replace('/*@@INCLUDE gateway.js@@*/', rd('src', 'gateway.js'))
sec = lambda n: re.search(r'/\*@@%s-BEGIN@@\*/(.*?)/\*@@%s-END@@\*/' % (n, n), src, re.S).group(1)
code = "var self=this; var crypto={getRandomValues:a=>a};\n" + sec('ENGINE') + sec('PROTO') + r"""
const out = {}; for (const ch of '1abcdefgh') { const set = E.SG.setFrom(ch), rows = [];
  for (let g = 0; g < 12; g++) { const G = {gid: 'pin' + ch + g.toString(36), set, moves: []}; let r = g * 7919 + ch.charCodeAt(0) * 31 + 1; const rand = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
    let st = [P.fresh(G)], S = st[0], h = 0, n = 0; while (S.phase === 'play' && n < 260) { const L = E.legal(S).filter(a => a.t !== 'end' || rand() < .3), all = L.length ? L : E.legal(S), a = all[Math.floor(rand() * all.length)], c = P.encode(a, S); G.moves.push(c); st = P.step(st, c); S = st[st.length - 1]; n++; if (n % 20 === 0) h = P.fnv(h + P.stateHash(S)); }
    rows.push([n, P.stateHash(S), h, P.fnv(G.moves.join(' '))]); }
  out[ch] = rows; }
print('PINS ' + JSON.stringify(out));"""
f = tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8'); f.write(code); f.close(); r = subprocess.run([JSC, f.name], capture_output=True, text=True); os.unlink(f.name)
m = re.search(r'^PINS (.*)$', r.stdout, re.M)
if not m: print('no result', (r.stdout + r.stderr)[-1500:]); sys.exit(1)
now = json.loads(m.group(1)); path = os.path.join(ROOT, 'tests', 'pins.json')
if '--write' in sys.argv: json.dump(now, open(path, 'w'), separators=(',', ':')); print('recorded', sum(len(v) for v in now.values()), 'games'); sys.exit(0)
was = json.load(open(path)); bad = [(ch, i) for ch in was for i, x in enumerate(was[ch]) if now.get(ch, [])[i:i + 1] != [x]]
print('PINS PASSED' if not bad else 'PINS FAILED: these games changed: %s' % bad[:12], sum(len(v) for v in was.values()), 'games,', sum(x[0] for v in was.values() for x in v), 'moves'); sys.exit(1 if bad else 0)
