#!/usr/bin/env python3
"""Test the computer opponent: take the ENGINE section out of the single source file, add src/ai.js (and src/coach.js for the suggestions) and run tests/ai_test.js with macOS jsc.

  python3 tests/run_ai.py                 rules, no-peeking, and a short match for every pair of levels
  python3 tests/run_ai.py --games 200     the same with 200 games per pair (slow: level 3 thinks)
  python3 tests/run_ai.py --only 3v3      just one pair (Syndicate level first)
"""
import argparse, collections, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
ap = argparse.ArgumentParser(); ap.add_argument('--games', type=int, default=24); ap.add_argument('--only'); ap.add_argument('--jobs', type=int, default=max(1, (os.cpu_count() or 4) - 3)); ap.add_argument('--from', dest='frm', type=int, default=0)
opt = ap.parse_args()
src = open(os.path.join(ROOT, 'src', 'blackwire.src.html'), encoding='utf-8').read()
src = src.replace('/*@@INCLUDE gateway.js@@*/', open(os.path.join(ROOT, 'src', 'gateway.js'), encoding='utf-8').read())   # the second set of rules
engine = re.search(r'/\*@@ENGINE-BEGIN@@\*/(.*?)/\*@@ENGINE-END@@\*/', src, re.S).group(1)
ai = open(os.path.join(ROOT, 'src', 'ai.js'), encoding='utf-8').read(); tail = 'return {LEVELS, choose, kit};'
assert ai.count(tail) == 1, 'src/ai.js must end with: ' + tail
code = 'var self = this; var AI_INNER;\n' + engine + ai.replace(tail, 'AI_INNER = {sim, copy}; ' + tail) + ''.join('\n' + open(os.path.join(ROOT, *f), encoding='utf-8').read() for f in (('src', 'ai2.js'), ('src', 'coach.js'), ('tests', 'coach_test.js')))   # the tests also look inside
test = open(os.path.join(ROOT, 'tests', 'ai_test.js'), encoding='utf-8').read()
def run(part):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
        f.write(code + '\nconst AI_PART = ' + json.dumps(part) + ';\n' + test)
    r = subprocess.run([JSC, f.name], capture_output=True, text=True); os.unlink(f.name)
    return r.stdout, r.stderr
bad = 0
pool = ThreadPoolExecutor(opt.jobs)
if not opt.only:
    for out, err in pool.map(run, [dict(part='rules', n=1, **{'from': opt.frm + 500 + i}) for i in range(opt.jobs * 2)]):
        m = re.search(r'^RULES (.*)$', out, re.M); print('\n'.join(l for l in out.split('\n') if l.startswith('FAIL')) or 'rules ok', m.group(1) if m else err[-600:])
        bad += (not m) or json.loads(m.group(1))['fails'] > 0
pairs = [tuple(map(int, opt.only.split('v')))] if opt.only else [(a, b) for a in (1, 2, 3) for b in (1, 2, 3)]
rate = {}
print('\nSyndicate level v Ghost level: how often the Syndicate wins')
for a, b in pairs:
    size = max(1, min(8, opt.games // opt.jobs)); jobs = [dict(part='match', a=a, b=b, n=min(size, opt.games - i), **{'from': opt.frm + i}) for i in range(0, opt.games, size)]
    how = collections.Counter(); t = dict(A=0, B=0, moves=0, max=0, turns=0); ms = dict(A=0, B=0); cnt = dict(A=0, B=0); worst = dict(A=0, B=0); p99 = 0
    for out, err in pool.map(run, jobs):
        m = re.search(r'^MATCH (.*)$', out, re.M)
        if not m: bad += 1; print('no result', out[-300:], err[-600:]); continue
        o = json.loads(m.group(1)); bad += o['fails'] > 0
        if o['fails']: print(out[:800])
        how.update(o['how']); p99 = max(p99, o['p99'])
        for k in ('A', 'B', 'moves', 'turns'): t[k] += o[k]
        t['max'] = max(t['max'], o['max'])
        for s in 'AB': ms[s] += o['ms'][s]; cnt[s] += o['cnt'][s]; worst[s] = max(worst[s], o['worst'][s])
    n = max(1, t['A'] + t['B']); rate[a, b] = t['A'] / n
    print(f"{a} v {b}: {100*t['A']/n:5.1f}%  of {n}  {dict(how)}  {t['turns']/n:.0f} turns, {t['moves']/n:.0f} moves (max {t['max']})  "
          f"ms per decision A {1000*ms['A']/max(1,cnt['A']):.1f} (worst {1000*worst['A']:.0f})  B {1000*ms['B']/max(1,cnt['B']):.1f} (worst {1000*worst['B']:.0f})", flush=True)
if not opt.only:   # stronger levels must do better, from both seats (averaged over the rival's level)
    for lo, hi in ((1, 2), (2, 3)):
        sa = lambda l: sum(rate[l, b] for b in (1, 2, 3)) / 3; sb = lambda l: 1 - sum(rate[a, l] for a in (1, 2, 3)) / 3
        for seat, f in (('Syndicate', sa), ('Ghost', sb)):
            good = f(hi) > f(lo); bad += not good; print(f"{'ok  ' if good else 'FAIL'} level {hi} beats level {lo} as {seat}: {100*f(hi):.0f}% v {100*f(lo):.0f}%")
print('AI TESTS FAILED: %d' % bad if bad else 'AI TESTS PASSED')
sys.exit(1 if bad else 0)
