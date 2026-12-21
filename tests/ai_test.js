// Headless tests for the computer opponent. Run with: python3 tests/run_ai.py  (concatenates ENGINE + src/ai.js and runs macOS jsc)
// Parts, picked by the AI_PART variable that run_ai.py puts in front: "rules" or "match" (one chunk of a level-against-level match).
var fails = 0;
function ok(c, m){ if(!c){ fails++; if(fails<25) print('FAIL: '+m); } }
function gen(s){ s=(s|0)||1; return () => { s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),s|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
const J = JSON.stringify, key = a => J(Object.entries(a).sort());

// Everything `seat` cannot see is dealt again: rival hand, both decks, face-down cards, arm switches, coming dice and cards still to be accessed.
function scramble(S, seat, r){
  const T = E.clone(S); T.rng = Math.floor(r()*4294967296)|0;
  const mix = a => { for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  if(seat==='A'){ const p=mix([...T.B.hand, ...T.B.deck]), n=T.B.hand.length; T.B.hand=p.slice(0,n); T.B.deck=p.slice(n); mix(T.A.deck); return T; }
  mix(T.B.deck);
  const R=T.run, acc=R&&R.acc, cur=acc?acc.slice(0,R.ai+1):[], seen=u=>cur.includes(u);
  const ice=[], roots=[]; [...E.CENTRAL.map(k=>T.srv[k]), ...T.sites.map(s=>s.ice)].forEach(l=>l.forEach(I=>{ if(!I.rez){ ice.push(I); I.arm=r()<.5; } }));
  T.sites.forEach(s=>{ if(s.root && !s.root.rez && !seen(s.root.u)) roots.push(s.root); });
  const pool=mix([...T.A.hand.filter(u=>!seen(u)), ...T.A.deck.filter(u=>!seen(u)), ...ice.map(I=>I.u), ...roots.map(x=>x.u)]);
  const take=f=>pool.splice(pool.findIndex(f),1)[0], kind=u=>E.cardOf(u).k;
  roots.sort((a,b)=>b.prog-a.prog).forEach(x=>{ x.u=take(u=>x.prog?(kind(u)==='project'||E.cardOf(u).trap):(kind(u)==='project'||kind(u)==='asset')); });
  ice.forEach(I=>{ I.u=take(u=>kind(u)==='fw'); });
  if(roots.some(x=>x.u==null)||ice.some(I=>I.u==null)) return null;
  T.A.hand=T.A.hand.map(u=>seen(u)?u:pool.pop()); T.A.deck=T.A.deck.map(u=>seen(u)?u:pool.pop());
  if(acc && acc.length>R.ai+1){ const rest=acc.length-R.ai-1;
    if(R.k==='R') R.acc=[...cur, ...T.A.deck.filter(u=>!seen(u)).slice(0,rest)];
    else if(R.k==='H') R.acc=[...cur, ...mix(T.A.hand.filter(u=>!seen(u))).slice(0,rest)]; }
  return T;
}
function match(la, lb, from, n, each){
  const out={A:0,B:0,how:{},moves:0,max:0,turns:0,ms:{A:0,B:0},cnt:{A:0,B:0},worst:{A:0,B:0},ms5:[]};
  for(let g=from; g<from+n; g++){
    let S=E.newGame({gid:'ai'+g}), moves=0, arms=0, frees=0; const rnd={A:gen(g*7919+1), B:gen(g*104729+2)};
    while(S.phase==='play' && moves<900){
      const w=E.actor(S), lv=w==='A'?la:lb, t0=preciseTime(), a=AI.choose(S,w,lv,rnd[w]), d=preciseTime()-t0;
      out.ms[w]+=d; out.cnt[w]++; if(d>out.worst[w]) out.worst[w]=d; if(lv===3) out.ms5.push(d);
      const hit=a && E.legal(S).some(x=>key(x)===key(a)); ok(hit, `illegal or missing action ${J(a)} level ${lv} seat ${w} game ai${g} move ${moves}`); if(!hit) return out;
      ok(a.t!=='end', `ended the turn with ${S.clicks} actions left, level ${lv}`);
      if(a.t==='arm'){ arms++; ok(arms<=12, 'keeps toggling firewalls, level '+lv); } else if(a.t==='rez') ok(++frees<=6, 'too many free actions in a row'); else { arms=0; frees=0; }
      if(each) each(S,w,lv,a);
      S=E.apply(S,a); moves++; }
    ok(S.phase==='over', `game ai${g} did not finish (level ${la} v ${lb})`);
    if(S.winner){ out[S.winner.who]++; const k=S.winner.who+' '+S.winner.how; out.how[k]=(out.how[k]||0)+1; }
    out.moves+=moves; out.max=Math.max(out.max,moves); out.turns+=S.turn;
  }
  return out;
}

if(AI_PART.part==='match'){
  const o=match(AI_PART.a, AI_PART.b, AI_PART.from, AI_PART.n); const s=o.ms5.sort((a,b)=>a-b); o.p99=s.length?s[Math.floor(s.length*.99)]:0; delete o.ms5; o.fails=fails;
  print('MATCH '+J(o));
} else {
  // levels as shown to players
  ok(AI.LEVELS.length===3 && AI.LEVELS.every((l,i)=>l.id===i+1 && l.name && l.blurb && l.blurb.length<60), 'LEVELS');
  const kinds={}; let checks=0, hidden=0, tips=0; const r=gen(AI_PART.from+99);
  const probe=(S,w,lv,a)=>{
    const pk=(S.pend.length?S.pend[0].k:'main')+w; kinds[pk+lv]=(kinds[pk+lv]||0)+1;
    const rate=S.pend.length?.25:.08; if(r()>rate) return; checks++;
    for(const l of [1,2,3]){
      const seed=Math.floor(r()*1e9), before=J(S), x=AI.choose(S,w,l,gen(seed));
      ok(J(S)===before, 'choose changed the state, level '+l);
      ok(key(AI.choose(S,w,l,gen(seed)))===key(x), 'same inputs, different answer, level '+l);
      const T=scramble(S,w,r); if(T){ hidden++; const y=AI.choose(T,w,l,gen(seed)); ok(key(y)===key(x), `hidden cards changed the choice, level ${l} ${pk}: ${J(x)} then ${J(y)}`); }
    }
    if(r()<.5){ const seed=Math.floor(r()*1e9), before=J(S), L=AI.advise(S,w,gen(seed)); tips++;
      ok(J(S)===before, 'advise changed the state'); ok(L.length>=1 && L.length<=2, 'advise gave '+L.length);
      const T=scramble(S,w,r); if(T) ok(J(AI.advise(T,w,gen(seed)))===J(L), 'hidden cards changed the advice');
      for(const s of L){ ok(E.legal(S).some(q=>key(q)===key(s.a)), 'advice is not legal '+J(s)); ok(s.label && s.label.length<=48 && !/undefined|NaN|null|!/.test(s.label), 'label '+s.label); ok(s.why && /[.]$/.test(s.why) && s.why.length<=190 && !/undefined|NaN|null|!|  /.test(s.why), 'why '+s.why); } }
  };
  for(const [a,b] of [[1,2],[2,1],[3,3]]){ const o=match(a,b,AI_PART.from,AI_PART.n,probe); ok(o.max<700, 'a game took '+o.max+' moves'); }
  // the look-ahead has its own fast copy of the rules: it must agree with E.apply on every kind of move
  const same=S=>J([S.A,S.B,S.srv,S.sites,S.run,S.pend,S.phase,S.cur,S.clicks,S.turn,S.rng,S.flags,S.winner,S.siteNo]); let simmed=0;
  for(let g=0; g<60; g++){ let S=E.newGame({gid:'sim'+AI_PART.from+g}), n=0; const T=AI_INNER.copy(S);
    while(S.phase==='play' && n++<900){ const L=E.legal(S).filter(a=>(a.t!=='end'&&a.t!=='arm')||r()<.1), a=L[Math.floor(r()*L.length)]; S=E.apply(S,a); AI_INNER.sim(T,a); simmed++;
      if(same(S)!==same(T)){ ok(false,'fast rules differ from the engine after '+J(a)); break; } } }
  ok(AI.choose(E.newGame({gid:'wait1'}),'B',3,gen(1))===null && AI.advise(E.newGame({gid:'wait1'}),'B',gen(1)).length===0, 'answers when it is not that seat’s move');
  print('RULES '+J({checks,hidden,tips,simmed,kinds,fails}));
}
