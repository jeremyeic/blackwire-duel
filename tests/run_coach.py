#!/usr/bin/env python3
"""Test the suggestions (src/coach.js): whole games in which both sides do what is suggested, on every mix of cards, run by macOS jsc.

  python3 tests/run_coach.py [--games 2] [--jobs 7] [--sets own,b,e1]
"""
import argparse, collections, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'
ap = argparse.ArgumentParser(); ap.add_argument('--games', type=int, default=2); ap.add_argument('--jobs', type=int, default=max(1, (os.cpu_count() or 4) - 3)); ap.add_argument('--sets', default='own,own,s,sb,sm,sbm,sc,sbc,smc,sbmc,e1,e1,e1'); ap.add_argument('--from', dest='frm', type=int, default=0); opt = ap.parse_args()
rd = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read()
src = rd('src', 'blackwire.src.html').replace('/*@@INCLUDE gateway.js@@*/', rd('src', 'gateway.js'))
code = 'var self = this;\n' + re.search(r'/\*@@ENGINE-BEGIN@@\*/(.*?)/\*@@ENGINE-END@@\*/', src, re.S).group(1) + '\n' + '\n'.join(rd('src', f) for f in ('ai.js', 'ai2.js', 'coach.js')) + '\n' + rd('tests', 'coach_test.js')
TEST = """
let fails=0; const ok=(c,m)=>{ if(!c&&++fails<=12) print('FAIL '+m); }, C=COACHT(ok), r=(s=>()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),s|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; })(JOB.k*977+5);
const t0=preciseTime(), S=C.follow(Object.assign({gid:'coach'+JOB.k},JOB.set==='own'?{}:{set:JOB.set}),r);
for(const w of ['A','B']) if(S.phase!=='play'||E.actor(S)!==w) ok(AI.advise(S,w)===null,'answers when it is not that seat’s move');
print('DONE '+JSON.stringify({fails,n:C.n,seen:C.seen,set:JOB.set,turns:S.turn,won:S.winner&&S.winner.who+' '+S.winner.how,s:preciseTime()-t0}));
"""
def run(job):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f: f.write(code + 'const JOB=' + json.dumps(job) + ';\n' + TEST)
    r = subprocess.run([JSC, f.name], capture_output=True, text=True); os.unlink(f.name); return job, r.stdout, r.stderr
bad = 0; n = collections.Counter(); seen = collections.Counter(); won = collections.Counter(); jobs = [dict(set=s, k=opt.frm + 100 * g + i) for g in range(opt.games) for i, s in enumerate(opt.sets.split(','))]
with ThreadPoolExecutor(opt.jobs) as p:
    for job, out, err in p.map(run, jobs):
        for l in out.split('\n'):
            if l.startswith('FAIL'): print(l)
        m = re.search(r'^DONE (.*)$', out, re.M)
        if not m: bad += 1; print('FAIL no result', job, out[-300:], err[-600:]); continue
        o = json.loads(m.group(1)); bad += o['fails']; n.update(o['n']); seen.update(o['seen']); won[str(o['won'])] += 1; print(f"{o['set']}: {o['turns']} turns, {o['won']}, {o['s']:.0f} s", flush=True)
print(f"\n{len(jobs)} games {dict(won)}\nsuggestions: {n['given']} ({n['runs']} during runs), {n['two']} with a second idea, {n['close']} of them close calls\nplans: {n['plans']}, {n['steps']} next steps as announced, {n['kept']} promises to score carried out, {n['late']} of them only after something else\nfirewalls: {n['fires']} let fire as described, {n['cheap']} cheap cuts, {n['burnt']} of them better left\nmoves suggested: {dict(seen.most_common())}")
if len(jobs) > 8 and (n['kept'] < 5 or n['runs'] < 50 or n['steps'] < 100): bad += 1; print('FAIL: too few of them met')
print('COACH TESTS FAILED: %d' % bad if bad else 'COACH TESTS PASSED'); sys.exit(1 if bad else 0)
