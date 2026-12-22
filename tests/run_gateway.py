#!/usr/bin/env python3
"""Test the System Gateway rules with macOS jsc: random games with every mix of expansions, then one scene per card.
  python3 tests/run_gateway.py [--games 1600] [--cards]      --cards: only the scenes in tests/gateway_test.js"""
import argparse, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
ap = argparse.ArgumentParser(); ap.add_argument('--games', type=int, default=1600); ap.add_argument('--seed', type=int, default=1); ap.add_argument('--cards', action='store_true'); opt = ap.parse_args()
rd = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read()
src = rd('src', 'blackwire.src.html').replace('/*@@INCLUDE gateway.js@@*/', rd('src', 'gateway.js'))
sec = lambda n: re.search(r'/\*@@%s-BEGIN@@\*/(.*?)/\*@@%s-END@@\*/' % (n, n), src, re.S).group(1)
code = "var self=this; var crypto={getRandomValues:a=>{for(let i=0;i<a.length;i++)a[i]=Math.floor(Math.random()*256);return a;}};\n" + sec('ENGINE') + sec('PROTO')
def js(body):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f: f.write(code + body)
    r = subprocess.run([JSC, f.name], capture_output=True, text=True); os.unlink(f.name); return r.stdout + r.stderr
bad = 0
if not opt.cards:
    jobs = max(1, (os.cpu_count() or 4) - 3); used, asked, tot = set(), set(), {}
    with ThreadPoolExecutor(jobs) as pool:
        for out in pool.map(lambda i: js('const FUZZ=%s;\n' % json.dumps({'seed': opt.seed * 7919 + i * 104729, 'games': opt.games // jobs + 1}) + rd('tests', 'gateway_fuzz.js')), range(jobs)):
            m = re.search(r'^FUZZ (.*)$', out, re.M)
            if not m: bad += 1; print('no result:', out[-900:]); continue
            o = json.loads(m.group(1)); bad += o['fails']; used |= set(o['used']); asked |= set(o['asked'])
            for k, v in o['st'].items(): tot[k] = max(tot.get(k, 0), v) if k == 'max' else tot.get(k, 0) + v
            print('\n'.join(l for l in out.split('\n') if l.startswith('FAIL')), end='')
    ids = json.loads(js("print(JSON.stringify(Object.keys(E.SG.C)));").strip()); seen = {x.split(':')[0] for x in used}
    print('\nrandom games:', tot, '\ncards never touched:', [i for i in ids if i not in seen], '\nchoices met:', sorted(asked), '\nproblems:', bad)
if os.path.exists(os.path.join(ROOT, 'tests', 'gateway_test.js')):
    out = js(rd('tests', 'gateway_test.js')); print(out[-6000:]); bad += 'CARD TESTS PASSED' not in out
sys.exit(1 if bad else 0)
