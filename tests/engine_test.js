// Headless rules-engine tests. Run with: python3 tests/run_engine.py  (concatenates ENGINE+PROTO and runs macOS jsc)
var console = {log: function(){ print(Array.prototype.join.call(arguments,' ')); }};
var fails = 0;
function ok(c, m){ if(!c){ fails++; console.log('FAIL: '+m); } }
let seed = 12345; function rr(){ seed = (seed*1103515245+12345) & 0x7fffffff; return seed/0x7fffffff; }
function pick(list){
  // weight: avoid ending the turn early or toggling arm forever
  const w = list.map(a => a.t==='end'?0.05 : a.t==='arm'?0.03 : a.t==='rez'?0.4 : a.t==='run'?2 : a.t==='adv'?2 : a.t==='take'?5 : 1);
  let s = w.reduce((a,b)=>a+b,0), x = rr()*s;
  for(let i=0;i<list.length;i++){ x-=w[i]; if(x<=0) return list[i]; } return list[list.length-1];
}
const GIDS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const stats = {A:0,B:0,points:0,flatline:0,drain:0,moves:0,maxMoves:0,undos:0,turns:0};
const N = 400;
for(let g=0; g<N; g++){
  let gid=''; for(let i=0;i<5;i++) gid+=GIDS[Math.floor(rr()*36)];
  const G = {gid, moves:[]};
  let st = [P.fresh(G)], S = st[0], guard = 0;
  while(S.phase==='play' && guard++<4000){
    // occasionally take a move back, then continue
    if(G.moves.length && rr()<0.03 && st.length>1){ G.moves.push('u'); st=P.step(st,'u'); S=st[st.length-1]; stats.undos++; continue; }
    const L = E.legal(S); ok(L.length>0, 'no legal moves '+gid+' at '+G.moves.length);
    if(!L.length) break;
    const a = pick(L), code = P.encode(a), back = P.decode(code);
    ok(JSON.stringify(back)===JSON.stringify(a), 'roundtrip '+JSON.stringify(a)+' -> '+code+' -> '+JSON.stringify(back));
    ok(code.length<=4 && code[0]!=='u', 'code length/prefix '+code);
    try { st = P.step(st, code); } catch(e){ ok(false, 'legal move threw: '+e.message+' '+JSON.stringify(a)+' game '+gid+' #'+G.moves.length); break; }
    G.moves.push(code); S = st[st.length-1];
    // invariants
    const all = [...S.A.hand, ...S.A.deck, ...S.A.arch, ...S.A.scored, ...S.B.scored.filter(u=>u<30)];
    S.sites.forEach(x=>{ if(x.root) all.push(x.root.u); x.ice.forEach(I=>all.push(I.u)); }); ['R','H','X'].forEach(k=>S.srv[k].forEach(I=>all.push(I.u)));
    const allB = [...S.B.hand, ...S.B.deck, ...S.B.heap, ...S.B.rig.map(x=>x.u)];
    ok(all.length===30 && new Set(all).size===30, 'syndicate card count '+all.length+' game '+gid+' #'+G.moves.length);
    ok(allB.length===30 && new Set(allB).size===30, 'ghost card count '+allB.length+' game '+gid);
    ok(S.A.cred>=0 && S.B.cred>=0, 'negative credits');
    ok(E.memUsed(S)<=E.memMax(S), 'memory exceeded');
    ok(S.A.pts===S.A.scored.reduce((n,u)=>n+E.cardOf(u).pts,0) && S.B.pts===S.B.scored.reduce((n,u)=>n+E.cardOf(u).pts,0), 'points mismatch');
    if(S.phase==='play'){ ok(S.clicks>=0, 'clicks'); ok(S.A.hand.length<=5 || S.pend.some(p=>p.k==='disc') || S.cur==='A', 'syndicate hand over limit off-turn'); }
  }
  ok(S.phase==='over', 'game did not finish '+gid+' after '+G.moves.length+' moves');
  if(S.winner){ stats[S.winner.who]++; stats[S.winner.how]++; }
  stats.moves += G.moves.length; stats.maxMoves = Math.max(stats.maxMoves, G.moves.length); stats.turns += S.turn;
  // determinism: full replay gives the same state and checksum
  const R = P.replay(G), S2 = R[R.length-1];
  ok(P.stateHash(S2)===P.stateHash(S) && P.check(S2)===P.check(S), 'replay mismatch '+gid);
  // replay up to a midpoint, then continue incrementally: same result
  const mid = Math.floor(G.moves.length/2); let st3 = P.replay(G, mid); for(let i=mid;i<G.moves.length;i++) st3=P.step(st3,G.moves[i]);
  ok(P.stateHash(st3[st3.length-1])===P.stateHash(S), 'incremental mismatch '+gid);
}
// message round-trips
const G = {gid:'k3x9q', hostSeat:'B', names:{A:'Alice',B:'Bobby'}, moves:['c','iak0','b1s3','u']};
ok(P.parse(P.msgN(G)).name==='Bobby' && P.parse(P.msgN(G)).hostSeat==='B', 'N');
ok(P.parse(P.msgJ(G)).name==='Alice', 'J');
G.moves.forEach((c,i)=>{ const m=P.msgM(G,i,'z'); ok(m.length<=16, 'M too long '+m); const p=P.parse(m); ok(p.code===c && p.i===i && p.chk==='z', 'M parse '+m); });
ok(P.parse(P.msgX(G,'A')).seat==='A' && P.parse(P.msgY(G,'B')).seat==='B', 'XY');
ok(P.parse(P.msgA(G,'A','abcd1234')).id==='abcd1234' && P.parse(P.msgA(G,'B',null)).id===null, 'A');
const r=P.parse(P.msgR(G)); ok(r && r.n===4 && r.nonce.length===3, 'R');
// specific rules
(function(){
  let S=E.newGame({gid:'rules'});
  ok(S.cur==='A' && S.clicks===3 && S.A.hand.length===6 && S.B.hand.length===5, 'setup: syndicate drew for turn');
  ok(S.A.cred===5 && S.B.cred===5, 'setup credits');
  // break cost math: Sledgehammer (str1, 1c:+1, 1c/sub) vs Rampart (str5, 2 subs) = 4 + 2 = 6
  ok(E.breakCost(S, 30, 15, 2)===6, 'sledge vs rampart cost '+E.breakCost(S,30,15,2));
  ok(E.breakCost(S, 32, 12, 1)===null, 'lockpick cannot break a wall');
  ok(E.breakCost(S, 36, 21, 3)===2*2+3*2, 'skeleton key vs reaper');
})();
console.log(JSON.stringify(stats), 'avg moves', Math.round(stats.moves/N), 'avg turns', Math.round(stats.turns/N));
console.log(fails ? 'ENGINE TESTS FAILED: '+fails : 'ENGINE TESTS PASSED');
