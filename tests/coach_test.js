// Checks of the suggestions (src/coach.js), used by run_ai.py and run_ai2.py on their positions and by run_coach.py on whole games that follow them.
const COACHT = ok => {
  const J=JSON.stringify, K=a=>J(Object.entries(a).filter(e=>e[1]!=null&&e[0]!=='v').sort()), card=(S,u)=>S.set?E.SG.C[E.UID[u]]:E.C0[E.UID0[u]];
  const THEIRS=/\b(corp|runner|ice|hq|r&d|agenda|agendas|rez|rezzed|click|clicks|net damage|brain damage|core damage|icebreaker|remote|dormant)\b/i, n={tips:0,given:0,runs:0,plans:0,kept:0,steps:0,two:0,close:0,late:0,fires:0,cheap:0,burnt:0}, seen={};
  const says=(h,at)=>{ ok(h.label&&h.label.length<=60&&!/undefined|NaN|null|!|—/.test(h.label)&&!THEIRS.test(h.label),'label '+J(h.label)+' '+at); if(h.why==null) return;
    ok(h.why&&/[.]$/.test(h.why)&&h.why.length<=200&&!/undefined|NaN|null|!|  |—|\.\./.test(h.why)&&!THEIRS.test(h.why)&&h.why.split(/[.](?= |$)/).length<=3,'why '+J(h.why)+' '+at); ok(!/nothing else is pressing/i.test(h.why),'filler '+h.why); };
  // one position; T: the same one with everything the seat can't see dealt again
  function tip(S,w,T,at){ const before=J(S), H=AI.advise(S,w), L=E.legal(S), pd=S.pend[0], due=!pd||L.length>1&&['jack','enc','acc'].includes(pd.k); n.tips++;
    ok(J(S)===before,'advise changed the state '+at); ok(!!H===due,(due?'no suggestion ':'a suggestion nobody needs ')+at); if(!H) return null; n.given++; if(pd) n.runs++;
    ok(J(AI.advise(S,w))===J(H),'the same position, another suggestion '+at); if(T) ok(J(AI.advise(T,w))===J(H),'hidden cards changed the suggestion '+at+' '+J(H.list.map(x=>x.label)));
    ok(H.ready&&H.list.length>=1&&H.list.length<=2,'gave '+J(H)); for(const h of H.list){ ok(L.some(q=>K(q)===K(h.a)),'not legal '+J(h)+' '+at); says(h,at); seen[h.a.t]=(seen[h.a.t]||0)+1; }
    if(H.list.length===2){ n.two++; ok(H.list[0].why!==H.list[1].why&&H.list[0].label!==H.list[1].label,'twice the same '+J(H.list)+' '+at); } if(H.close){ n.close++; const a=H.list[0].a; ok(H.list.length===2&&a.t!=='take','a close call on '+J(a)+' '+at); }
    // a firewall that hurts and is cheap to cut: letting it fire comes first only when that is clearly better
    const c=pd&&pd.k==='enc'?COACH.cheapCut(S,L):null; if(c){ n.cheap++; if(H.list[0].a.t==='fire'){ n.burnt++; let q; for(const it=COACH.look(S,w);;){ q=it.next(); if(q.done) break; } const o=q.value.list.find(x=>K(x.a)===K(c.a)); ok(o&&o.gap>c.margin,'fire, though cutting costs '+c.n+' and is as good '+(o&&o.gap)+' '+at); } }
    if(!pd){ n.plans++; ok(H.plan.length>=1&&H.plan[0].label===H.list[0].label,'the plan starts with something else '+at); H.plan.forEach(x=>says({label:x.label},at)); const f=H.plan.find(x=>x.done!=null), t=H.list[0].why;
      if(H.list[1]) ok(!H.plan.some(x=>x.label===H.list[1].label),'the other idea is a step of the same plan '+J(H.list[1].label)+' '+at);
      // a project that is scored this turn anyway, and could be worked on right now, goes first
      if(f){ const i=H.plan.indexOf(f), late=L.some(q=>q.t==='adv'&&COACH.inReach(S,q)&&S.sites[+q.s].root.u===f.done)&&H.plan.slice(0,i).filter(x=>x.a.t!=='adv').length; if(late) n.late++; }
      ok(!!f===/^score /.test(H.aim),'aim '+H.aim+' '+at); ok(!f||!H.close,'a close call on a turn that scores '+at); if(/scores .*this turn/.test(t)) ok(!!f,'promises points without a plan: '+t+' '+at); }
    return H; }
  // "Let it fire": it stops the run, or not, and does the harm, as the reason says
  function fires(S,at){ if(!S.set||!S.pend[0]||S.pend[0].k!=='enc') return; const a=E.legal(S).find(x=>x.t==='fire'), t=AI2.tell(S,'B',a).say, f=E.cardOf(E.iceOf(S,S.run.k)[S.run.pos-1].u); let T=E.apply(S,a), g=0; const same=T=>T.run&&T.run.pos===S.run.pos&&T.phase==='play'&&T.pend.length&&!['jack','enc','acc'].includes(T.pend[0].k); while(same(T)&&g++<12) T=E.apply(T,E.legal(T)[0]);
    if(T.phase!=='play') return; n.fires++; const ends=!T.run, d=+(/take (\d+) damage/.exec(t)||[0,0])[1], core=/lasting damage/.test(t), lost=S.B.hand.length-T.B.hand.length; const w=f.n+' cut '+S.run.cut+': '+t+' '+at;
    if(/won’t stop/.test(t)) ok(!ends,'it stopped the run after all: '+w); else if(/not worth/.test(t)) ok(ends,'it did not stop the run: '+w); if(!/not worth|Every line/.test(t)&&!core) ok(lost===d,`took ${lost} damage: `+w); if(!/not worth/.test(t)) ok(T.B.tags===S.B.tags||/get a tag/.test(t),'a tag nobody mentioned: '+w); }
  // a whole game in which both sides do what is suggested: each plan is carried out to its end, and what it promised must have happened
  function follow(o,r){ let S=E.newGame(o), c=0, plan=null; const other=(S,w)=>AI.choose(S,w,2,r)||E.legal(S)[0];
    while(S.phase==='play'&&c++<1500&&S.turn<30){ const w=E.actor(S), at=`${o.set||'own'} ${o.gid} turn ${S.turn} ${w}${S.clicks} ${S.pend.length?S.pend[0].k:''}`, H=tip(S,w,null,at); fires(S,at); let a=H?H.list[0].a:other(S,w);
      if(H&&!S.pend.length){ if(plan&&plan.length){ n.steps++; ok(K(a)===K(plan[0].a),`changed its mind: ${plan[0].label}, now ${H.list[0].label} ${at}`); } const f=H.plan.find(x=>x.done!=null);
        if(f&&!(plan&&plan.length)){ let T=S; for(const x of H.plan){ if(T.phase!=='play'||T.cur!==S.cur) break; T=E.apply(T,x.a); while(T.phase==='play'&&T.pend.length) T=E.apply(T,other(T,E.actor(T))); if(x===f) break; } n.kept++; ok(T.A.scored.includes(f.done)||T.A.gone&&T.A.gone.includes(f.done),`promised to ${H.aim}, and didn't ${at}`); }
        plan=H.plan.slice(1); }
      const was=S; S=E.apply(S,a); if(S.cur!==was.cur||S.run||S.pend.length) plan=null; }
    return S; }
  return {tip,follow,fires,n,seen}; };
