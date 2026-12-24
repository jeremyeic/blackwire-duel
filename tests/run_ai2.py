#!/usr/bin/env python3
"""Test the computer player for the System Gateway decks: ENGINE (with src/gateway.js), src/ai.js, src/ai2.js and src/coach.js, run by macOS jsc.

  python3 tests/run_ai2.py                    whole games on all 8 mixes and with the ready-made decks (e1), no peeking, advice, then short matches
  python3 tests/run_ai2.py --quick            only the first part
  python3 tests/run_ai2.py --only 3v3 --games 400 --sets s,sb     one pair of levels (Syndicate first) on chosen mixes
"""
import argparse, collections, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
ALL = ['s', 'sb', 'sm', 'sbm', 'sc', 'sbc', 'smc', 'sbmc', 'e1']
ap = argparse.ArgumentParser(); ap.add_argument('--games', type=int, default=64, help='games for each pair of levels'); ap.add_argument('--only'); ap.add_argument('--quick', action='store_true'); ap.add_argument('--sets', default=','.join(ALL)); ap.add_argument('--checks', type=int, default=96, help='games in the first part'); ap.add_argument('--decks', type=int, default=30, help='games with the ready-made decks in the first part (30: every pair once)')
ap.add_argument('--from', dest='frm', type=int, default=0); ap.add_argument('--jobs', type=int, default=max(1, (os.cpu_count() or 4) - 3)); opt = ap.parse_args()
rd = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read(); sets = opt.sets.split(',')
src = rd('src', 'blackwire.src.html').replace('/*@@INCLUDE gateway.js@@*/', rd('src', 'gateway.js'))
code = 'var self = this;\n' + re.search(r'/\*@@ENGINE-BEGIN@@\*/(.*?)/\*@@ENGINE-END@@\*/', src, re.S).group(1) + '\n' + rd('src', 'ai.js') + '\n' + rd('src', 'ai2.js') + '\n' + rd('src', 'coach.js') + '\n' + rd('tests', 'coach_test.js') + '\n'
def run(part):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f: f.write(code + 'const AI2_PART = ' + json.dumps(part) + ';\n' + rd('tests', 'ai2_test.js'))
    r = subprocess.run([JSC, f.name], capture_output=True, text=True); os.unlink(f.name); return r.stdout, r.stderr
bad = 0; pool = ThreadPoolExecutor(opt.jobs); worst = (0, ''); ms = collections.Counter(); cnt = collections.Counter()
def times(o):
    global worst
    for k in o['ms']: ms[k] += o['ms'][k]; cnt[k] += o['cnt'][k]
    if o['worst'] > worst[0]: worst = (o['worst'], o['worstAt'])
def gather(parts, word):
    global bad
    for out, err in pool.map(run, parts):
        for l in out.split('\n'):
            if l.startswith('FAIL'): print(l)
        m = re.search(r'^' + word + r' (.*)$', out, re.M)
        if not m: bad += 1; print('FAIL: no result', out[-300:], err[-900:]); continue
        o = json.loads(m.group(1)); bad += o['fails']; times(o); yield o
GROUPS = [(n, l) for n, l in (('System Gateway', [s for s in sets if s != 'e1']), ('ready-made decks', [s for s in sets if s == 'e1'])) if l]
def games(name, count, extra):
    """whole games with every check on the way: same choice and same advice when the hidden cards are others, wording, all choices met"""
    global bad
    met, changed, tot = collections.Counter(), collections.Counter(), collections.Counter(); by = {}; decks = set(); size = 3 if extra else 4
    for o in gather([dict(extra, part='games', n=min(size, count - i), **{'from': opt.frm + i}) for i in range(0, count, size)], 'GAMES'):
        met.update(o['met']); changed.update(o['changed']); tot.update({k: o[k] for k in ('checks', 'hidden', 'tips', 'given', 'said', 'free', 'moves')}); tot['max'] = max(tot['max'], o['max']); decks |= set(o['decks'])
        for s, m in o['by'].items(): by.setdefault(s, collections.Counter()).update(A=m['A'], B=m['B'])
    n = sum(sum(m.values()) for m in by.values()); print(f"\n{name}\nwhole games: {n} of {count} finished, {tot['moves']} moves (longest {tot['max']}), " + (f"{len(decks)} decks" if extra else f"mixes {sorted(by)}"))
    print(f"no peeking: {tot['checks']} positions, {tot['hidden']} re-dealt tables compared, {tot['tips']} advice checks ({tot['given']} gave advice)" + (f"\nwording: {tot['free']} more free moves with a suggestion, {tot['said']} moves explained" if extra else ''))
    print(f"  re-dealt: {dict(changed)}\n  decisions met: {dict(sorted(met.items()))}", flush=True)
    if n < count or (len(decks) < 11 if extra and count >= 30 else not extra and count >= 8 and len(by) < 8): bad += 1; print('FAIL: not every mix or deck was played')
    need = {'mid-run': lambda k: k.endswith('*'), 'a waiting choice': lambda k: not k.startswith('main')}
    if extra and count >= 30: need.update({k: lambda q, k=k: q == k for k in ('deckA', 'deckB', 'scoreA', 'dragB', 'magdB', 'droB*', 'kpiA')})
    for o, f in need.items():
        if not any(f(k) for k in met): bad += 1; print('FAIL: no position tested', o)
def matches(name, sets):
    """each level against each other"""
    global bad
    pairs = [tuple(map(int, opt.only.split('v')))] if opt.only else [(a, b) for a in (1, 2, 3) for b in (1, 2, 3)]; rate = {}
    print(f'\n{name}: Syndicate level v Ghost level, how often the Syndicate wins')
    for a, b in pairs:
        size = max(1, min(8, opt.games // opt.jobs)); by = {}; decks = {}; turns = moves = 0
        for o in gather([dict(part='match', a=a, b=b, sets=sets, n=min(size, opt.games - i), **{'from': opt.frm + 100000 + i}) for i in range(0, opt.games, size)], 'MATCH'):
            turns += o['turns']; moves += o['moves']
            for s, m in o['by'].items(): c = by.setdefault(s, collections.Counter()); c.update(A=m['A'], B=m['B']); c.update(m['how'])
            for s, m in o['decks'].items(): decks.setdefault(s, collections.Counter()).update(m)
        A = sum(m['A'] for m in by.values()); n = A + sum(m['B'] for m in by.values()); rate[a, b] = A / max(1, n)
        how = collections.Counter({k: sum(m[k] for m in by.values()) for k in ('A points', 'A flatline', 'B points', 'B drain')})
        print(f"{a} v {b}: {100*A/max(1,n):5.1f}% of {n}   " + '  '.join(f"{s} {m['A']}/{m['A']+m['B']}" for s, m in sorted(by.items(), key=lambda x: ALL.index(x[0]))) + f"   {dict(how)}  {turns/max(1,n):.0f} turns, {moves/max(1,n):.0f} moves", flush=True)
        if decks and (opt.only or (a, b) == (3, 3)): print('         by deck: ' + '  '.join(f"{s} {m['A']}/{m['A']+m['B']}" for s, m in decks.items()))
    if not opt.only:   # a stronger level must do better, from both seats (averaged over the rival's level)
        for lo, hi in ((1, 2), (2, 3)):
            for seat, f in (('Syndicate', lambda l: sum(rate[l, b] for b in (1, 2, 3)) / 3), ('Ghost', lambda l: 1 - sum(rate[a, l] for a in (1, 2, 3)) / 3)):
                good = f(hi) > f(lo); bad += not good; print(f"{'ok  ' if good else 'FAIL:'} level {hi} beats level {lo} as {seat}: {100*f(hi):.0f}% v {100*f(lo):.0f}%")
for name, l in GROUPS:
    count, extra = (opt.decks, {'set': 'e1'}) if l == ['e1'] else (opt.checks, {})
    if count and not opt.only: games(name, count, extra)
if not opt.quick:
    for name, l in GROUPS: matches(name, l)
print('\nms per decision: ' + '  '.join(f"{k} {1000*ms[k]/cnt[k]:.1f}" for k in sorted(ms)) + f"   worst at level 3: {1000*worst[0]:.0f} ({worst[1]})")
t3 = [k for k in ms if k.endswith('3')]; avg = 1000 * sum(ms[k] for k in t3) / max(1, sum(cnt[k] for k in t3))
if t3 and (avg > 25 or worst[0] > .35): print(f'note: slower than wanted (level 3 average {avg:.1f} ms, worst {1000*worst[0]:.0f} ms); a busy machine can cause this')
print('AI2 TESTS FAILED: %d' % bad if bad else 'AI2 TESTS PASSED'); sys.exit(1 if bad else 0)
