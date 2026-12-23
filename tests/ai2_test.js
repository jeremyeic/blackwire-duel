// Headless tests for the computer player of the System Gateway decks (src/ai2.js). Run with: python3 tests/run_ai2.py
// AI2_PART, put in front by run_ai2.py, says what to do: "games" (whole games, legal moves, no peeking, advice) or "match" (levels against each other).
var fails = 0;
function ok(c, m){ if(!c){ fails++; if(fails<20) print('FAIL: '+m); } return c; }
function gen(s){ s=(s|0)||1; return () => { s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),s|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
const J = JSON.stringify, G2 = E.SG, DK = {A:G2.DECKS.A.map(d=>d.id), B:G2.DECKS.B.map(d=>d.id)},      // set e1: a deck each, picked at the start
  key = a => a ? J(Object.entries(a).filter(e=>e[1]!=null).sort()) : 'none', SETS = ['s','sb','sm','sbm','sc','sbc','smc','sbmc'];

// ---- Everything `seat` cannot see is dealt again; what it may know stays. Written from the rules alone, on purpose not sharing a line with src/ai2.js.
// Known to a seat: its own hand, everything face-up, how many cards lie where, how often a card was advanced and when it was installed,
// S.kn (hidden cards the rival has seen, whose place is still known) and the cards already looked at on this run. S.kb is the part of S.kn
// the Syndicate was never told about (what the Ghost looked at in Research and left there), so for the Syndicate it is hidden too.
let changed = {hands:0, decks:0, facedown:0, archive:0, switches:0, access:0, choices:0, secretlooks:0, seen:0};
function scramble(S, seat, r){
  const T=E.clone(S), kn=new Set(seat==='A'?S.kn.filter(u=>!S.kb.includes(u)):S.kn), A=T.A, B=T.B, R=T.run; T.rng=Math.floor(r()*4294967296)|0; T.id='other'+Math.floor(r()*1e6); T.log=[]; T.fx=[];
  const mix=a=>{ for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }, diff=(a,b)=>a.join()!==b.join();
  // where the cards still to be looked at on this run lie: a place in Research, somewhere in the hand, or an upgrade slot
  const tail=R&&R.acc?R.acc.slice(R.ai+1):[], place=tail.map(u=>{ let i=S.A.deck.indexOf(u); if(i>=0) return ['deck',i]; if(S.A.hand.includes(u)) return ['hand']; i=E.upsOf(S,R.k).findIndex(x=>x.u===u); return i>=0?['up',i]:['same',u]; });
  const move=new Map();
  if(seat==='A'){
    const free=mix([...B.hand.filter(u=>!kn.has(u)), ...B.deck]); let i=0; B.hand=mix(B.hand.map(u=>{ if(kn.has(u)) return u; move.set(u,free[i]); return free[i++]; })); B.deck=free.slice(i); changed.hands+=diff(B.hand.slice().sort(),S.B.hand.slice().sort());
    const own=mix(A.deck.filter(u=>!kn.has(u))); i=0; A.deck=A.deck.map(u=>kn.has(u)?u:own[i++]); changed.decks+=diff(A.deck,S.A.deck);
    const some=mix([...A.deck,...A.hand].filter(u=>!kn.has(u))).slice(0,Math.floor(r()*4)); T.kb=some.slice(); T.kn=[...kn,...some]; changed.secretlooks+=diff(T.kb,S.kb);
  } else {
    mix(B.deck); const slots=[], pool=[], K=u=>E.cardOf(u).k, fd=new Set(A.fd);
    for(const k of E.servers(T)){ for(const I of E.iceOf(T,k)) if(!I.rez){ I.arm=r()<.5; changed.switches++; if(!kn.has(I.u)) slots.push([I,u=>K(u)==='fw']); } for(const x of E.upsOf(T,k)) if(!x.rez){ x.arm=r()<.5; if(!kn.has(x.u)) slots.push([x,u=>K(u)==='upg']); }
      const s=E.site(T,k), o=s&&s.root; if(o&&!o.rez){ o.arm=r()<.5; if(!kn.has(o.u)) slots.push([o,u=>o.prog?K(u)==='project'||E.cardOf(u).adv&&K(u)==='asset':K(u)==='project'||K(u)==='asset']); } }
    for(const [o] of slots) pool.push(o.u); for(const u of [...A.hand,...A.deck]) if(!kn.has(u)) pool.push(u); pool.push(...A.fd); mix(pool);
    slots.sort((a,b)=>(b[0].prog||0)-(a[0].prog||0)); const was=slots.map(s=>s[0].u); for(const [o,fit] of slots){ const i=pool.findIndex(fit); if(i<0) return null; const u=pool.splice(i,1)[0]; move.set(o.u,u); o.u=u; } changed.facedown+=diff(was,slots.map(s=>s[0].u));
    const old=A.fd; A.fd=A.fd.map(()=>pool.pop()); A.arch=A.arch.map(u=>fd.has(u)?A.fd[old.indexOf(u)]:u); changed.archive+=diff(old,A.fd);
    A.hand=mix(A.hand.map(u=>kn.has(u)?u:pool.pop())); A.deck=A.deck.map(u=>kn.has(u)?u:pool.pop()); changed.hands+=diff(A.hand.slice().sort(),S.A.hand.slice().sort()); changed.decks++;
  }
  if(R&&R.acc&&R.acc.length){ const seen=new Set(R.acc.slice(0,R.ai+1)), h=mix(T.A.hand.filter(u=>!seen.has(u))); R.acc=[...R.acc.slice(0,R.ai+1).map(u=>{ const j=seat==='A'&&!kn.has(u)?S.A.deck.indexOf(u):-1; if(j<0) return u; changed.seen++; return T.A.deck[j]; }), ...place.map(p=>p[0]==='deck'?T.A.deck[p[1]]:p[0]==='hand'?h.pop():p[0]==='up'?E.upsOf(T,R.k)[p[1]].u:p[1])]; if(tail.length) changed.access++; }
  for(const p of T.pend){ if(move.has(p.u)){ p.u=move.get(p.u); changed.choices++; } if(move.has(p.x)){ p.x=move.get(p.x); changed.choices++; } if(p.got&&p.who!==seat){      // Tāo's choice names a firewall that may be face-down, by its card number
      p.got=p.got.map(()=>A.arch[0]||0); changed.choices++; } }
  return T;
}

// a table with other hidden cards is still a table of this game: the same cards of the chosen decks, once each, and what this seat knows is where it was
function sane(S, T, seat, at){
  const list=(S,w)=>{ const o=[...S[w].hand,...S[w].deck], add=x=>x&&o.push(x.u); if(w==='A'){ o.push(...S.A.arch,...S.A.scored,...S.A.gone,...S.B.scored); for(const k of E.servers(S)){ E.iceOf(S,k).forEach(add); E.upsOf(S,k).forEach(add); const s=E.site(S,k); if(s) add(s.root); } } else { o.push(...S.B.heap); S.B.rig.forEach(add); } return o; };
  for(const w of ['A','B']){ if(!S[w].dk) continue; const l=list(T,w), D=G2.deckOf(S.set,w,S[w].dk); ok(l.length===D.length&&new Set(l).size===l.length&&l.every(u=>D.includes(u)),`not the ${S[w].dk} deck any more: ${l.length} cards, seat ${seat} ${at}`); }
  const open=S=>J([E.servers(S).map(k=>[E.iceOf(S,k),E.upsOf(S,k),[(E.site(S,k)||{}).root]].map(a=>a.map(o=>o?[o.rez||S.kn.includes(o.u)&&!(seat==='A'&&S.kb.includes(o.u))||seat==='A'?o.u:'?',o.rez,o.prog,o.cred,o.t]:0))),S.A.scored,S.A.ctr,S.A.gone,S.B.scored,S.B.rig,S.B.heap,S.B.core,S[seat].hand.slice().sort(),S.A.arch.length,S.A.fd.length,S.A.hand.length,S.A.deck.length,S.B.hand.length,S.B.deck.length,S.clicks,S.flags]);
  if(seat==='B') ok(S.kn.every(u=>(S.A.hand.includes(u)?T.A.hand.includes(u):S.A.deck.includes(u)?T.A.deck.indexOf(u)===S.A.deck.indexOf(u):true)),'a known card moved '+at); else ok(S.kn.every(u=>!S.B.hand.includes(u)||T.B.hand.includes(u)),'a known card moved '+at);
  ok(open(S)===open(T),`something in plain sight changed, seat ${seat} ${at}`); }
// words of the published game that ours never uses
const THEIRS = /\b(corp|runner|ice|hq|r&d|agenda|agendas|rez|rezzed|click|clicks|net damage|brain damage|core damage|icebreaker|remote)\b/i;
const says = (h, at) => { ok(h.label&&h.label.length<=52&&!/undefined|NaN|null|!|—/.test(h.label)&&!THEIRS.test(h.label),'label '+J(h.label)+' '+at); ok(h.why&&/[.]$/.test(h.why)&&h.why.length<=200&&!/undefined|NaN|null|!|  |—|\.\./.test(h.why)&&!THEIRS.test(h.why)&&(AI2_PART.set!=='e1'||h.why.split(/[.](?= |$)/).length<=3),'why '+J(h.why)+' '+at); };

function play(la, lb, set, g, each, out){
  let S=E.newGame({gid:'g'+g, set}), moves=0, arms=0, frees=0; const rnd={A:gen(g*7919+1), B:gen(g*104729+2)}, tag=`${set} g${g} (${la}v${lb})`;
  while(S.phase==='play'&&moves<1500){
    const w=E.actor(S), lv=w==='A'?la:lb, t0=preciseTime(); let a=null; try{ a=AI.choose(S,w,lv,rnd[w]); }catch(e){ ok(false,`choose threw ${e} ${tag} move ${moves}`); return S; } if(S.pend[0]&&S.pend[0].k==='deck'){ if(each) each(S,w,lv,a,tag+' deck'); S=E.apply(S,{t:'pick',i:w==='A'?g%6:Math.floor(g/6)%5}); moves++; continue; }      // every deck against every other
    const d=preciseTime()-t0;
    const L=E.legal(S), hit=a&&L.some(x=>key(x)===key(a)); if(!ok(hit,`illegal or missing action ${J(a)} level ${lv} seat ${w} ${tag} move ${moves}`)) return S;
    out.ms[w+lv]=(out.ms[w+lv]||0)+d; out.cnt[w+lv]=(out.cnt[w+lv]||0)+1; if(lv===3){ out.t3.push(d); if(d>out.worst){ out.worst=d; out.worstAt=tag+' move '+moves+' '+(S.pend[0]?S.pend[0].k:'main'); } }
    ok(a.t!=='end',`ended the turn with ${S.clicks} actions left ${tag} seat ${w} move ${moves}`);
    if(a.t==='arm'){ ok(++arms<=14,'keeps toggling switches '+tag); } else if(a.t==='rez') ok(++frees<=6,'too many free actions in a row '+tag); else { arms=0; frees=0; }
    if(each) each(S,w,lv,a,tag+' move '+moves); S=E.apply(S,a); moves++; }
  ok(S.phase==='over','did not finish '+tag+' after '+moves); out.moves+=moves; out.max=Math.max(out.max,moves); out.turns+=S.turn;
  if(S.winner){ const m=out.by[set]=out.by[set]||{A:0,B:0,how:{}}; m[S.winner.who]++; const h=S.winner.who+' '+S.winner.how; m.how[h]=(m.how[h]||0)+1; if(S.A.dk) for(const d of [S.A.dk,S.B.dk]){ const q=out.decks[d]=out.decks[d]||{A:0,B:0}; q[S.winner.who]++; } }
  return S;
}
const fresh = () => ({ms:{},cnt:{},t3:[],worst:0,worstAt:'',moves:0,max:0,turns:0,by:{},decks:{}});
const done = o => { ok(!AI2.choose.slips,`${AI2.choose.slips} decisions fell back to a plain move after an error: ${AI2.choose.last}`); const s=o.t3.sort((a,b)=>a-b); o.p99=s.length?s[Math.floor(s.length*.99)]:0; delete o.t3; o.fails=fails; return o; };

if(AI2_PART.part==='match'){
  const o=fresh(), P=AI2_PART; for(let g=P.from;g<P.from+P.n;g++) play(P.a,P.b,P.sets[g%P.sets.length],g,null,o); print('MATCH '+J(done(o)));
} else {
  const o=fresh(), r=gen(AI2_PART.from*31+7), met={}; let checks=0, hidden=0, tips=0, given=0, said=0, free=0;
  const e1=AI2_PART.set==='e1', SEED=E.seedOf, told={};
  const probe=(S,w,lv,a,at)=>{
    // every move of a ready-made deck can be explained, not only the ones it suggests
    if(e1&&(!S.pend.length||['enc','jack','acc'].includes(S.pend[0].k))) for(const m of E.legal(S)){ const q=m.t+(m.u!=null?E.UID[m.u]:'')+(m.k||m.to||m.s||'').replace(/\d+/,'s')+(m.p==null?'':'p')+(m.m||''); if((told[q]=(told[q]||0)+1)>3&&(told[q]%40)) continue; const h=AI2.tell(S,w,m); said++; says({label:h.label,why:h.say},'told '+q+' '+at); }
    const pd=S.pend[0], kind=(pd?pd.k:'main')+w+(S.run?'*':''), n=met[kind]=(met[kind]||0)+1; if(n>4&&r()>(pd&&pd.k!=='enc'&&pd.k!=='jack'&&pd.k!=='acc'?.3:.05)){ if(e1&&!pd&&n%4===0){ const H=AI.advise(S,w,gen(n)); free++; ok(H.length>=1,'no suggestion on a free move '+at); H.forEach(h=>says(h,at)); } return; } checks++;
    for(const l of [1,2,3]){ const seed=Math.floor(r()*1e9), before=J(S), x=AI.choose(S,w,l,gen(seed)); ok(J(S)===before,'choose changed the state, level '+l+' '+at); ok(key(AI.choose(S,w,l,gen(seed)))===key(x),'same inputs, different answer, level '+l+' '+at);
      const T=scramble(S,w,r); if(!T) continue; hidden++; sane(S,T,w,'re-dealt '+at); if(l===1) sane(S,AI2.view(S,w,gen(seed)),w,'as the player sees it '+at); ok(J(E.legal(T).map(key))===J(E.legal(S).map(key)),'the list of moves itself gives something away: '+kind+' '+at); const y=AI.choose(T,w,l,gen(seed)); ok(key(y)===key(x),`hidden cards changed the choice, level ${l}, ${kind} ${at}: ${key(x)} then ${key(y)}`); }
    const seed=Math.floor(r()*1e9), before=J(S), H=AI.advise(S,w,gen(seed)); tips++; given+=H.length>0; ok(J(S)===before,'advise changed the state'); ok(Array.isArray(H)&&H.length<=2,'advise gave '+J(H)); ok(S.pend.length||H.length>=1&&H.every(h=>h.label&&h.why),'no suggestion on a free move '+kind+' '+at);
    const T=scramble(S,w,r); if(T) ok(J(AI.advise(T,w,gen(seed)))===J(H),'hidden cards changed the advice '+kind+' '+at);
    for(const s of H){ ok(E.legal(S).some(q=>key(q)===key(s.a)),'advice is not legal '+J(s)); says(s,kind); }
  };
  for(let i=0;i<AI2_PART.n;i++){ const g=AI2_PART.from+i, set=e1?'e1':SETS[g%8], [a,b]=[[1,2],[3,3],[2,1],[3,2],[2,3],[1,1]][(e1?g*7+Math.floor(g/6):g>>3)%6]; const S=play(a,b,set,g,probe,o);
    ok(AI.choose(S,'A',3,gen(1))===null&&AI.advise(S,'A',gen(1)).length===0,'answers after the game is over'); }
  { const S=E.newGame({gid:'wait',set:'s'}), w=E.actor(S)==='A'?'B':'A'; ok(AI.choose(S,w,3,gen(1))===null&&AI.advise(S,w,gen(1)).length===0,'answers when it is not that seat’s move'); }
  if(e1){ const S=E.newGame({gid:'pick',set:'e1'}); for(const l of [1,2,3]){ const s=new Set(); for(let i=0;i<60;i++) s.add(AI.choose(S,'A',l,gen(i+1)).i); ok(s.size===DK.A.length,`level ${l} picks only ${s.size} of the ${DK.A.length} decks`); } }
  print('GAMES '+J(Object.assign(done(o),{checks,hidden,tips,given,said,free,met,changed})));
}
