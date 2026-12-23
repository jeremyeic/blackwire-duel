// Random games with the System Gateway decks, every mix of expansions: nothing gets stuck, lost or doubled. Run by tests/run_gateway.py
var console = {log: function(){ print(Array.prototype.join.call(arguments,' ')); }};
var fails = 0; function ok(c,m){ if(!c){ if(fails++<12) console.log('FAIL: '+m); } }
let seed = FUZZ.seed; function rr(){ seed=(seed+0x6D2B79F5)|0; let z=Math.imul(seed^seed>>>15,1|seed); z=z+Math.imul(z^z>>>7,61|z)^z; return ((z^z>>>14)>>>0)/4294967296; }
const W={end:.05,arm:.03,rez:.4,run:2,adv:2.5,take:5,credit:.8,use:1.5,brk:2,cut:1,weak:.7,purge:.2,op:1.6,event:1.4,go:3,jack:.5};
const pick=L=>{ let s=0; for(const a of L) s+=W[a.t]||1; let x=rr()*s; for(const a of L){ x-=W[a.t]||1; if(x<=0) return a; } return L[L.length-1]; };
// field order means nothing to the rules, so put it aside before comparing
const inOrder=v=>Array.isArray(v)?v.map(inOrder):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,inOrder(v[k])])):v;
const st={A:0,B:0,points:0,flatline:0,drain:0,moves:0,max:0,turns:0}, used={}, asked={}, decks={};
for(let g=0;g<FUZZ.games;g++){
  const set=E.SG.setFrom(FUZZ.set||String.fromCharCode(97+g%8)); let gid=''; for(let i=0;i<5;i++) gid+='abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rr()*36)];
  const G={gid,set,moves:[]}; let S; try{ S=P.fresh(G); }catch(e){ ok(false,'new game '+set+' '+gid+': '+e.message); continue; }
  const elev=E.SG.isE(set), size=w=>elev?S[w].dk?E.SG.deckOf(set,w,S[w].dk).length:0:E.SG.deckOf(set,w).length; let stack=[S], n=0;
  while(S.phase==='play'&&n++<5000){
    if(stack.length>1&&rr()<.02){ G.moves.push('u'); stack=P.step(stack,'u'); S=stack[stack.length-1]; continue; }
    const L=E.legal(S); if(!L.length){ ok(false,'no moves '+set+' '+gid+' #'+G.moves.length+' '+JSON.stringify(S.pend)); break; }
    const a=pick(L), c=P.encode(a), b=P.decode(c); if(a.u!=null) used[E.cardOf(a.u).id+':'+a.t]=1; if(S.pend.length) asked[S.pend[0].k]=1;
    ok(E.SG.key(a)===E.SG.key(b),'round trip '+JSON.stringify(a)+' '+c+' '+JSON.stringify(b)); ok(c.length<=7&&c[0]!=='u'&&!/\s/.test(c),'code '+c);
    const before=S; try{ stack=P.step(stack,c); }catch(e){ ok(false,'legal move threw '+set+' '+gid+' #'+G.moves.length+' '+JSON.stringify(a)+' '+e.message+' '+(e.stack||'').split('\n')[0]); break; }
    G.moves.push(c); S=stack[stack.length-1];
    // the quiet copy used for looking ahead must land in the same place
    if(n%7===0){ const q=E.SG.exec(E.SG.copy(before),a), keep=x=>JSON.stringify(inOrder([x.A,x.B,x.srv,x.ups,x.sites,x.run,x.pend,x.flags,x.kn,x.rng,x.cur,x.clicks,x.turn,x.phase])); ok(keep(q)===keep(S),'quiet copy differs '+set+' '+gid+' #'+G.moves.length+' '+JSON.stringify(a)); }
    const A=[...S.A.hand,...S.A.deck,...S.A.arch,...S.A.scored,...S.A.gone,...S.B.scored]; for(const k of E.servers(S)){ E.iceOf(S,k).forEach(I=>A.push(I.u)); E.upsOf(S,k).forEach(I=>A.push(I.u)); const s=E.site(S,k); if(s&&s.root) A.push(s.root.u); }
    const B=[...S.B.hand,...S.B.deck,...S.B.heap,...S.B.rig.map(x=>x.u)]; const nA=size('A'), nB=size('B'), where=set+' '+gid+' #'+G.moves.length+' '+JSON.stringify(a);
    ok(A.length===nA&&new Set(A).size===nA&&A.every(u=>E.uSide(u)==='A'),'Syndicate cards '+A.length+'/'+nA+' '+where); ok(B.length===nB&&new Set(B).size===nB&&B.every(u=>E.uSide(u)==='B'),'Ghost cards '+B.length+'/'+nB+' '+where);
    ok(S.A.cred>=0&&S.B.cred>=0&&S.clicks>=0,'below zero '+where); ok(S.pend.length||E.memUsed(S)<=E.memMax(S),'memory '+where); ok(S.A.fd.every(u=>S.A.arch.includes(u)),'face-down list '+where); ok(S.B.rig.every(x=>x.cred>=0&&x.vir>=0),'counters '+where);
    ok(S.A.pts===S.A.scored.reduce((n,u)=>n+E.cardOf(u).pts,0)&&S.B.pts===S.B.scored.reduce((n,u)=>n+E.cardOf(u).pts,0),'points '+where); ok(S.sites.length<=5||S.run,'sites '+where); ok(S.B.rig.filter(x=>E.cardOf(x.u).console).length<=1,'consoles '+where);
    if(elev){ ok(S.B.core>=0&&Object.values(S.A.ctr).every(n=>n>=0)&&S.B.rig.every(x=>x.pow==null||x.pow>=0),'Elevation counters '+where); if(S.A.dk&&S.B.dk) decks[S.A.dk+'-'+S.B.dk]=1; for(const x of S.B.rig) if(x.host!=null&&['dragon','chroma'].includes(E.UID[x.u])) ok(E.UID[x.u]==='dragon'?S.B.rig.some(y=>y.u===x.host):!!E.SG.findIce(S,x.host),'sits on nothing '+where);
      for(const k of E.servers(S)) ok(E.upsOf(S,k).filter(x=>E.cardOf(x.u).region).length<=1,'two regions '+where); if(S.cur==='A'&&!S.pend.length) ok(!S.sites.some(s=>s.root&&E.cardOf(s.root.u).k==='project'&&!E.cardOf(s.root.u).div&&s.root.prog>=E.cardOf(s.root.u).req&&!S.flags.nos),'a full project didn’t score '+where); }
  }
  ok(S.phase==='over','not finished '+set+' '+gid+' after '+G.moves.length); if(S.winner){ st[S.winner.who]++; st[S.winner.how]++; } st.moves+=G.moves.length; st.max=Math.max(st.max,G.moves.length); st.turns+=S.turn;
  if(g%10===0&&S.phase==='over'){ const r=P.replay(G); ok(P.stateHash(r[r.length-1])===P.stateHash(S),'replay differs '+set+' '+gid); }
}
print('FUZZ '+JSON.stringify({fails,st,used:Object.keys(used),asked:Object.keys(asked),decks:Object.keys(decks).length}));
