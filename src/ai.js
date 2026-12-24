// ===== AI: the computer opponent, and the words of the coach's advice (coach.js). Plain script, uses only the rules engine E. =====
// AI.choose(S, seat, level, rand) -> one legal action for that seat.
// It never cheats: every decision is made on view(S, seat, rand), a copy of the table in which everything that seat
// cannot see (the rival's hand, both decks, face-down cards, arm switches, coming dice) has been dealt again at random.
const AI = (() => {
const C = E.C0, UID = E.UID0;   // the first deck only: ai2.js plays the others
const cid = u => UID[u];
const PTS = UID.map(id => C[id].pts || 0);
const uidsOf = {}; UID.forEach((id,u) => { (uidsOf[id] = uidsOf[id] || []).push(u); });
const FW = ['brick','rampart','cipher','toll','snare','reaper'];
const COUNT = {}; UID.forEach(id => { COUNT[id] = (COUNT[id]||0)+1; });
const AIDS = Object.keys(C).filter(id => C[id].s==='A');

// ---------- tuning (in "credits": 1 = the worth of one credit)
const WA = {vp:27.5, crLo:2.45, crHi:1.19, lo:12.4, hi:9.46, hor:2.01, rezc:.223, rem:1.93, fwB:.17, find:.377, det:.385, run0:1.02, runP:.142, far:.0871, draw:.592, drawLow:.375, drawP:.517, drawFull:1.8, advN:9.72, advO:1.94, advL:2.36, sc:1.02, st:1.01, hold:.697, bond:2.51, rec:10.5, tower:.977, slot:1.95, honI:3.32, honA:4.26, man:.523, kill:-1.87, tcF:8.46, tcM:1.87, tcI:.59, stH:.351, stR:2.79, opB:.374, ot:.361, naked:.0388};
const WB1 = {vp:1.99, crLo:3.84, crHi:.404, lo:3.11, hi:12.6, deny:.565, siteD:3.82, dens:.162, assetU:.158, honW:.491, tag:3.16, dmg:1.88, prog:1.99, death:35.8, runB:-.425, info:.818, trashV:.188, brk:3.76, brkN:2.39, skel:3.3, fixer:5.91, market:4.11, cool:.751, coolN:1.49, suit:2.31, probe:1.57, mole:1.15, insider:.4, draw:3.47, drawLow:.299, drawB:.978, drawFull:3.06, evC:.797, untag:9.15, kill:5.88, kl:29, bl:1.55, tBond:.909, tRec:18.4, tTow:.67};   // patient: builds up, then breaks in where it counts
const WB2 = {vp:6.5, crLo:3.61, crHi:.724, lo:3, hi:11, deny:.35, siteD:.716, dens:1, assetU:.164, honW:.647, tag:3.66, dmg:1.24, prog:5.72, death:60, runB:-.3, info:.35, trashV:.28, brk:3.87, brkN:2.83, skel:4.53, fixer:5.87, market:7.01, cool:2.24, coolN:1.57, suit:2.89, probe:1.76, mole:1.12, insider:.594, draw:4.37, drawLow:.385, drawB:.332, drawFull:2.13, evC:.6, untag:13.5, kill:7.75, kl:26.5, bl:1.64, tBond:2.55, tRec:11.7, tTow:2.08};   // lively: runs early and often
let WB = WB1;

// ---------- what each firewall costs to get through with a given set of breakers
const tables = {};
function table(S){
  const ids=[]; for(const x of S.B.rig){ const id=cid(x.u); if(C[id].brk && !ids.includes(id)) ids.push(id); }
  ids.sort(); const key=ids.join(); if(tables[key]) return tables[key];
  const T={have:{wall:0,lock:0,hunter:0}};
  for(const id of ids){ const b=C[id].brk; if(b==='any') T.have.wall=T.have.lock=T.have.hunter=1; else T.have[b]=1; }
  for(const f of FW){
    const c=C[f], n=c.subs.length, all=(1<<n)-1, fu=uidsOf[f][0]; let pass=[], fail=null;
    const add=(pay,mask,b)=>{ let lose=0,t=0,d=0,x=0,end=false;
      for(let i=0;i<n;i++){ if(mask&(1<<i)) continue; const s=c.subs[i];
        if(s[0]==='end'){ end=true; break; } if(s[0]==='lose') lose+=s[1]; else if(s[0]==='tag') t+=s[1]; else if(s[0]==='dmg') d+=s[1]; else x++; }
      const o={pay,lose,t,d,x,m:mask,b}; if(!end) pass.push(o); else if(!mask) fail=o; };
    add(0,0,null);
    for(const id of ids){ for(let m=1;m<=all;m++){ let q=0; for(let i=0;i<n;i++) if(m&(1<<i)) q++; const cost=E.breakCost(S,uidsOf[id][0],fu,q); if(cost!=null) add(cost,m,id); } }
    pass=pass.filter((o,i)=>!pass.some((p,j)=>j!==i && p.pay<=o.pay&&p.lose<=o.lose&&p.t<=o.t&&p.d<=o.d&&p.x<=o.x && (j<i || p.pay<o.pay||p.lose<o.lose||p.t<o.t||p.d<o.d||p.x<o.x)));
    T[f]={pass,fail};
  }
  return tables[key]=T;
}

// ---------- playing ahead: the same rules as E.apply, but changing the state in place and without the log, because
// looking ahead needs thousands of moves. tests/ai_test.js plays random games through both and compares every state.
// S.m carries what the Ghost has already looked at: site cards, top of Research and cards in the Syndicate's hand.
const noMem = () => ({st:{}, top:[], hs:[]});
const rootKnown = (S,st) => st.root.rez || (S.m && S.m.st[st.no]===st.root.u);
const drop = (a,u) => { const i=a.indexOf(u); if(i>=0) a.splice(i,1); return i>=0; };
function rnd(S){ let t=(S.rng=(S.rng+0x6D2B79F5)|0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function copy(S){ const ice=l=>l.map(I=>({u:I.u,rez:I.rez,arm:I.arm})), a=S.A, b=S.B, R=S.run, m=S.m||noMem();
  return {v:0, rng:S.rng, phase:S.phase, cur:S.cur, clicks:S.clicks, turn:S.turn, siteNo:S.siteNo,
    A:{cred:a.cred, hand:a.hand.slice(), deck:a.deck.slice(), arch:a.arch.slice(), scored:a.scored.slice(), pts:a.pts},
    B:{cred:b.cred, hand:b.hand.slice(), deck:b.deck.slice(), heap:b.heap.slice(), scored:b.scored.slice(), pts:b.pts, tags:b.tags, rig:b.rig.map(x=>({u:x.u,cred:x.cred}))},
    srv:{R:ice(S.srv.R), H:ice(S.srv.H), X:ice(S.srv.X)}, sites:S.sites.map(s=>({no:s.no, ice:ice(s.ice), root:s.root?{u:s.root.u,rez:s.root.rez,prog:s.root.prog,cred:s.root.cred}:null})),
    run:R?{k:R.k,pos:R.pos,bypass:R.bypass,more:R.more,acc:R.acc?R.acc.slice():null,ai:R.ai,n:R.n}:null, pend:S.pend.map(p=>({k:p.k,who:p.who})), winner:S.winner,
    flags:{ok:S.flags.ok,lastOk:S.flags.lastOk,suit:S.flags.suit,insider:S.flags.insider}, log:[], fx:[], m:{st:Object.assign({},m.st), top:m.top.slice(), hs:m.hs.slice()}}; }
function over(S,who,how){ if(S.winner) return; S.winner={who,how}; S.phase='over'; S.run=null; S.pend=[]; }
function drawOne(S,w){ const p=S[w]; if(!p.deck.length) return false; const u=p.deck.shift(); p.hand.push(u); if(w==='A'&&S.m.top.length){ if(S.m.top[0]===u){ S.m.top.shift(); S.m.hs.push(u); } else S.m.top.length=0; } return true; }
const prune = S => { for(const s of S.sites) if(!s.root&&!s.ice.length){ S.sites=S.sites.filter(x=>x.root||x.ice.length); return; } };
function newTurn(S,w){
  S.cur=w; S.turn++; S.clicks=w==='A'?3:4; S.flags.suit=false; S.flags.insider=false;
  if(w==='A'){ let n=1; for(const st of S.sites){ const r=st.root; if(!r||!r.rez) continue; const c=C[cid(r.u)];
      if(c.take){ const t=Math.min(c.take,r.cred); r.cred-=t; S.A.cred+=t; if(r.cred<=0){ S.A.arch.push(r.u); st.root=null; } }
      if(c.inc) S.A.cred+=c.inc; if(c.draw) n+=c.draw; }
    prune(S); while(n-->0) if(!drawOne(S,'A')){ over(S,'B','drain'); return; }
  } else { S.flags.ok=false; for(const x of S.B.rig.slice()){ const c=C[cid(x.u)]; if(c.inc) S.B.cred+=c.inc;
      if(c.take){ const t=Math.min(c.take,x.cred); x.cred-=t; S.B.cred+=t; if(x.cred<=0){ S.B.rig=S.B.rig.filter(y=>y!==x); S.B.heap.push(x.u); } } } } }
function endTurn(S){ const w=S.cur; if(S[w].hand.length>E.HAND){ S.pend.push({k:'disc',who:w}); return; } if(w==='B') S.flags.lastOk=S.flags.ok; newTurn(S,w==='A'?'B':'A'); }
function hurt(S,n){ const h=S.B.hand; if(n>0&&!S.flags.suit&&S.B.rig.some(x=>cid(x.u)==='suit')){ S.flags.suit=true; n--; } if(n<=0) return;
  if(n>h.length){ S.B.heap.push(...h.splice(0)); over(S,'A','flatline'); return; } while(n-->0) S.B.heap.push(h.splice(Math.floor(rnd(S)*h.length),1)[0]); }
function goRun(S,k,byp,more){ const n=E.iceOf(S,k).length; S.run={k,pos:n,bypass:byp,more,acc:null,ai:0,n}; approach(S); }
function approach(S){ const R=S.run; if(R.pos<=0){ getIn(S); return; } const I=E.iceOf(S,R.k)[R.pos-1], c=C[cid(I.u)];
  if(!I.rez&&I.arm&&S.A.cred>=c.rez){ S.A.cred-=c.rez; I.rez=true; }
  if(I.rez){ if(R.bypass){ R.bypass=0; passed(S); } else S.pend.push({k:'enc',who:'B'}); } else passed(S); }
function passed(S){ S.run.pos--; S.pend.push({k:'jack',who:'B'}); }
function endRun(S){ if(!S.run) return; S.pend=S.pend.filter(p=>p.k!=='enc'&&p.k!=='jack'&&p.k!=='acc'); S.run=null; prune(S); afterMove(S); }
function afterMove(S){ if(S.phase==='play'&&!S.run&&!S.pend.length&&S.clicks<=0) endTurn(S); }
function getIn(S){ const R=S.run, k=R.k, has=id=>S.B.rig.some(x=>cid(x.u)===id); S.flags.ok=true; let list=[];
  if(k==='R'){ list=S.A.deck.slice(0,1+R.more+(has('probe')?1:0)); if(has('mole')) S.B.cred++; }
  else if(k==='H'){ let n=1+R.more; if(has('insider')&&!S.flags.insider){ n++; S.flags.insider=true; } list=S.A.hand.slice(); for(let i=list.length-1;i>0;i--){ const j=Math.floor(rnd(S)*(i+1)); const t=list[i]; list[i]=list[j]; list[j]=t; } list=list.slice(0,n); }
  else if(k==='X') list=S.A.arch.slice(); else { const s=S.sites[+k]; if(s&&s.root) list=[s.root.u]; }
  if(!list.length){ endRun(S); return; } R.acc=list; R.ai=0; S.pend.push({k:'acc',who:'B'}); look(S); }
function look(S){ const u=S.run.acc[S.run.ai], w=E.where(S,u), c=C[cid(u)], m=S.m; let st=null;
  if(w==='R'){ if(!m.top.includes(u)) m.top.push(u); } else if(w==='H'){ if(!m.hs.includes(u)) m.hs.push(u); } else if(w&&w!=='X'){ st=S.sites[+w]; m.st[st.no]=u; }
  if(c.trap&&st&&st.root.prog>0) hurt(S,c.trap*st.root.prog); }
function sim(S,a){
  const w=S.pend.length?S.pend[0].who:S.cur, p=S[w], c=a.u!=null?C[cid(a.u)]:null; S.v++;
  switch(a.t){
    case 'credit': S.clicks--; p.cred++; break;
    case 'draw': S.clicks--; drawOne(S,w); break;
    case 'end': S.clicks=0; break;
    case 'install': S.clicks--; drop(p.hand,a.u);
      if(w==='B'){ p.cred-=c.cost; p.rig.push({u:a.u,cred:c.load||0}); break; }
      { const cost=E.installCost(S,a.u,a.to); let k=a.to; p.cred-=cost; drop(S.m.hs,a.u); if(k==='n'){ S.sites.push({no:++S.siteNo,ice:[],root:null}); k=String(S.sites.length-1); }
        if(c.k==='fw') E.iceOf(S,k).push({u:a.u,rez:false,arm:true}); else { const st=S.sites[+k]; if(st.root) p.arch.push(st.root.u); delete S.m.st[st.no]; st.root={u:a.u,rez:false,prog:0,cred:0}; } }
      break;
    case 'op': S.clicks--; p.cred-=c.cost; drop(p.hand,a.u); drop(S.m.hs,a.u); p.arch.push(a.u); if(c.gain) p.cred+=c.gain; if(c.clicks) S.clicks+=c.clicks; if(c.tag) S.B.tags+=c.tag; if(c.dmg) hurt(S,c.dmg); break;
    case 'adv': { S.clicks--; p.cred--; const st=S.sites[+a.s], r=st.root, d=C[cid(r.u)]; r.prog++;
      if(d.k==='project'&&r.prog>=d.req){ st.root=null; p.scored.push(r.u); p.pts+=d.pts; if(d.bonus) p.cred+=d.bonus; prune(S); if(p.pts>=E.WIN) over(S,'A','points'); } break; }
    case 'rez': { const I=a.p==='r'?S.sites[+a.k].root:E.iceOf(S,a.k)[+a.p], d=C[cid(I.u)]; p.cred-=d.rez; I.rez=true; if(d.load) I.cred=d.load; break; }
    case 'arm': { const I=E.iceOf(S,a.k)[+a.p]; I.arm=!I.arm; break; }
    case 'trashc': S.clicks--; p.cred-=2; S.B.rig=S.B.rig.filter(x=>x.u!==a.u); S.B.heap.push(a.u); break;
    case 'untag': S.clicks--; p.cred-=2; p.tags--; break;
    case 'event': S.clicks-=1+(c.extra||0); p.cred-=c.cost; drop(p.hand,a.u); p.heap.push(a.u); if(c.gain) p.cred+=c.gain; if(c.drawN) for(let i=0;i<c.drawN;i++) drawOne(S,'B'); if(c.untag) p.tags-=Math.min(c.untag,p.tags);
      if(c.run) goRun(S,c.run==='any'?a.k:c.run,c.bypass||0,c.more||0); break;
    case 'run': S.clicks--; goRun(S,a.k,0,0); break;
    case 'jack': S.pend.shift(); endRun(S); break;
    case 'go': S.pend.shift(); approach(S); break;
    case 'fire': case 'brk': { S.pend.shift(); const I=E.iceOf(S,S.run.k)[S.run.pos-1], f=C[cid(I.u)], all=(1<<f.subs.length)-1; let mask=0;
      if(a.t==='brk'){ mask=a.m&all; p.cred-=E.breakCost(S,a.u,I.u,(mask&1)+(mask>>1&1)+(mask>>2&1)); }
      let on=true; for(let i=0;i<f.subs.length&&on;i++){ if(mask&(1<<i)) continue; const s=f.subs[i];
        if(s[0]==='end'){ endRun(S); on=false; } else if(s[0]==='lose') S.B.cred-=Math.min(s[1],S.B.cred); else if(s[0]==='tag') S.B.tags+=s[1]; else if(s[0]==='dmg') hurt(S,s[1]);
        else { let x=null; for(const y of S.B.rig) if(C[cid(y.u)].k==='prog'&&(!x||C[cid(y.u)].cost>C[cid(x.u)].cost)) x=y; if(x){ S.B.rig=S.B.rig.filter(y=>y!==x); S.B.heap.push(x.u); } }
        if(S.winner) on=false; }
      if(on) passed(S); break; }
    case 'take': case 'leave': case 'trash': { const R=S.run, u=R.acc[R.ai], d=C[cid(u)];
      if(a.t!=='leave'){ const k=E.where(S,u); if(a.t==='trash') p.cred-=d.trash; if(k==='H') drop(S.A.hand,u); else if(k==='R') drop(S.A.deck,u); else if(k==='X') drop(S.A.arch,u); else if(k!=null) S.sites[+k].root=null;
        drop(S.m.top,u); drop(S.m.hs,u); if(a.t==='trash') S.A.arch.push(u); else { p.scored.push(u); p.pts+=d.pts; if(p.pts>=E.WIN){ over(S,'B','points'); break; } } }
      R.ai++; if(R.ai>=R.acc.length){ S.pend.shift(); endRun(S); } else look(S); break; }
    case 'disc': drop(p.hand,a.u); (w==='A'?p.arch:p.heap).push(a.u); if(w==='A') drop(S.m.hs,a.u); if(p.hand.length<=E.HAND){ S.pend.shift(); endTurn(S); } break;
  }
  afterMove(S); return S; }

// Read the public log for what the Ghost has already looked at (card names only; both players are told these).
const byName = {}; for(const id of AIDS) byName[C[id].n]=id;
function readLog(S){
  const out={st:{}, top:[], hs:[]}; let at=null, last=null;
  try { for(const e of S.log){ const t=e.t; let r;
    if(e.w==='B'){
      if(r=/^breaks into (Research|Boardroom|Archive|Site (\d+))\.$/.exec(t)){ at=r[2]||r[1][0]; if(at==='B') at='H'; last=null; if(at==='R') out.seen=0; }
      else if(r=/^accesses (.+?)(?: \(card \d+ of \d+\))?\.$/.exec(t)){ const id=byName[r[1]]; last=id; if(!id) continue;
        if(at==='R'){ if(out.seen<out.top.length) out.seen++; else { out.top.push(id); out.seen++; } }
        else if(at==='H'){ out.now=out.now||[]; out.hr=out.hr||[]; out.hr.push(id); const n=out.hr.filter(x=>x===id).length; if(out.hs.filter(x=>x===id).length<n) out.hs.push(id); }
        else if(at && at!=='A') out.st[at]=id; }
      else if(/^steals /.test(t)||/^pays \d+ credits? to trash /.test(t)){ if(at==='R'){ out.seen--; out.top.splice(out.seen,1); } else if(at==='H'){ drop(out.hs,last); drop(out.hr,last); } else if(at) delete out.st[at]; }
      else if(/^runs on /.test(t)) out.hr=[];
    } else if(e.w==='A'){
      let n=0; if(t==='draws a card.') n=1; else if(r=/^starts turn \d+ and draws (\d+) cards?/.exec(t)) n=+r[1];
      while(n-->0 && out.top.length) out.hs.push(out.top.shift());
      if(r=/^installs a face-down card in (?:Site (\d+)|a new site)/.exec(t)){ if(r[1]) delete out.st[r[1]]; out.hs=out.hs.filter(id=>C[id].k!=='asset'); }
      else if(/^installs a firewall/.test(t)) out.hs=out.hs.filter(id=>C[id].k!=='fw');
      else if(r=/^(?:plays|discards) (.+?)(?: \(hand limit \d+\))?\.$/.exec(t)) drop(out.hs,byName[r[1]]);
    } } } catch(e){ return {st:{}, top:[], hs:[]}; }
  return out;
}

// ---------- the masked view: what this seat knows, with everything else dealt again at random
function view(S,seat,rand,L){
  const V=JSON.parse(JSON.stringify({v:0, rng:0, phase:S.phase, cur:S.cur, clicks:S.clicks, turn:S.turn, siteNo:S.siteNo, A:S.A, B:S.B, srv:S.srv, sites:S.sites, run:S.run, pend:S.pend, winner:S.winner, flags:S.flags}));
  V.log=[]; V.fx=[]; V.by=null; V.rng=Math.floor(rand()*4294967296)|0; V.m=noMem();
  if(!L) L=readLog(S); const sh=a=>{ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rand()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; };
  const all=[...S.A.scored, ...S.B.scored];
  if(seat==='A'){
    const seen=new Set([...S.B.heap, ...S.B.rig.map(x=>x.u)]), pool=[];
    for(let u=30;u<60;u++) if(!seen.has(u)) pool.push(u);
    sh(pool); V.B.hand=pool.slice(0,S.B.hand.length); V.B.deck=pool.slice(S.B.hand.length);
    const deck=S.A.deck.slice().sort((a,b)=>a-b), top=[];               // own deck: known cards, unknown order (except what the Ghost was shown)
    for(const id of L.top){ const i=deck.findIndex(u=>cid(u)===id); if(i<0) break; top.push(deck.splice(i,1)[0]); }
    V.A.deck=[...top, ...sh(deck)]; V.m.top=top.slice();
    const left=S.A.hand.slice(); for(const id of L.hs){ const i=left.findIndex(u=>cid(u)===id); if(i>=0) V.m.hs.push(left.splice(i,1)[0]); }
    for(const s of V.sites) if(s.root && L.st[s.no]===cid(s.root.u)) V.m.st[s.no]=s.root.u;
    return V;
  }
  // Ghost: own deck order is unknown too
  V.B.deck=sh(S.B.deck.slice().sort((a,b)=>a-b));
  const seen=new Set([...all, ...S.A.arch]);
  const each=f=>{ for(const k of E.CENTRAL) V.srv[k].forEach(f); for(const s of V.sites) s.ice.forEach(f); };
  each(I=>{ if(I.rez) seen.add(I.u); }); for(const s of V.sites) if(s.root&&s.root.rez) seen.add(s.root.u);
  const R=S.run, acc=R&&R.acc, cur=acc?acc.slice(0,R.ai+1):[], inDeck=[], inHand=[];
  if(acc){ for(const u of cur){ const w=seen.has(u)?null:E.where(S,u); if(w==='R') inDeck.push(u); else if(w==='H') inHand.push(u); else if(w && w!=='X'){ seen.add(u); V.m.st[S.sites[+w].no]=u; } }
    inDeck.forEach(u=>seen.add(u)); inHand.forEach(u=>seen.add(u)); }
  const pool=[]; for(let u=0;u<30;u++) if(!seen.has(u)) pool.push(u);
  const takeId=id=>{ const i=pool.findIndex(u=>cid(u)===id); return i<0?-1:pool.splice(i,1)[0]; };
  const nHand=S.A.hand.length, nDeck=S.A.deck.length;
  const top=inDeck.slice(), hand=inHand.slice();
  // cards seen earlier and left where they were
  const skip=inDeck.map(cid); for(const id of L.top){ const i=skip.indexOf(id); if(i>=0){ skip.splice(i,1); continue; } if(top.length>=nDeck) break; const u=takeId(id); if(u<0) break; top.push(u); }
  const roots=[]; for(const s of V.sites) if(s.root && !s.root.rez && V.m.st[s.no]==null){ const id=L.st[s.no], u=id&&C[id].k==='asset'?takeId(id):-1; if(u>=0){ s.root.u=u; V.m.st[s.no]=u; } else roots.push(s.root); }
  const hk=inHand.map(cid); for(const id of L.hs){ const i=hk.indexOf(id); if(i>=0){ hk.splice(i,1); continue; } if(hand.length>=nHand) break; const u=takeId(id); if(u>=0) hand.push(u); }
  V.m.top=top.slice(); V.m.hs=hand.slice();
  roots.sort((a,b)=>b.prog-a.prog);
  for(const r of roots){ let tot=0; const w=pool.map(u=>{ const x=rootWeight(cid(u),r.prog); tot+=x; return x; });
    if(!tot) pool.forEach((u,i)=>{ const k=C[cid(u)].k; w[i]=(k==='project'||k==='asset')?1:0; tot+=w[i]; });
    let x=rand()*tot, i=0; while(i<pool.length-1 && (x-=w[i])>=0) i++; while(i>0 && !w[i]) i--;
    r.u=pool.splice(i,1)[0]; }
  each(I=>{ if(I.rez) return; I.arm=true; const f=[]; pool.forEach((u,i)=>{ if(C[cid(u)].k==='fw') f.push(i); }); if(f.length) I.u=pool.splice(f[Math.floor(rand()*f.length)],1)[0]; });
  sh(pool); while(hand.length<nHand) hand.push(pool.pop());
  V.A.hand=hand; V.A.deck=[...top, ...pool];
  if(acc && acc.length>R.ai+1){ const rest=acc.length-R.ai-1;
    if(R.k==='R') V.run.acc=[...cur, ...V.A.deck.slice(inDeck.length,inDeck.length+rest)];
    else if(R.k==='H') V.run.acc=[...cur, ...sh(hand.filter(u=>!cur.includes(u))).slice(0,rest)]; }
  return V;
}
// how likely a face-down card in a site with this many progress counters is to be a given card
function rootWeight(id,prog){ const c=C[id];
  if(c.k==='project') return prog<c.req ? (prog>=2&&c.req-prog>3?.5:1) : 0;
  if(c.trap) return prog>0?WB.honW:.9;
  if(c.k==='asset') return prog>0?0:WB.assetU;
  return 0; }

// ---------- run estimate: chance of getting in, credits and harm on the way
let eP=0, eC=0, eH=0, eL=0;                                    // results of the last runEst: P(in), credits spent, harm, credits left when in
function harm(o,hc){ let h=o.t*hc.tag + o.x*hc.prog; if(o.d){ const d=o.d-hc.suit; if(d>hc.hand) h+=hc.death; else if(d>0) h+=d*hc.dmg*(hc.hand-d<2?1.6:1); } return h; }
function runEst(S,k,pos,cred,byp,T,hc,cv,U,crA,ice){
  eP=0; eC=0; eH=0; eL=0; let dist=[[cred,1]];
  for(let i=pos-1;i>=0;i--){
    const I=ice[i]; let types=null, one=null, dorm=0;
    if(I.rez) one=cid(I.u);
    else if(U){ types=[]; let tot=0; for(const f of FW){ const n=U.by[f]; if(!n) continue; tot+=n; if(C[f].rez<=crA) types.push([f,n]); else dorm+=n; } if(!tot) continue; for(const t of types) t[1]/=tot; dorm/=tot; crA=Math.max(0,crA-2.4*(1-dorm)); if(dorm>=1) continue; }
    else { const c=C[cid(I.u)]; if(!I.arm || c.rez>crA) continue; crA-=c.rez; one=c.id; }
    if(byp){ byp=0; continue; }
    const nd=[];
    const put=(c,p)=>{ for(const x of nd) if(x[0]===c){ x[1]+=p; return; } nd.push([c,p]); };
    for(const [c,p] of dist){
      if(dorm) put(c,p*dorm);
      const go=(f,q)=>{ const t=T[f]; let best=null, bv=1e9; const hs=hc.memo[f]||(hc.memo[f]=t.pass.map(o=>harm(o,hc))); for(let j=0;j<t.pass.length;j++){ const o=t.pass[j]; if(o.pay>c) continue; const v=(o.pay+Math.min(o.lose,c-o.pay))*cv+hs[j]; if(v<bv){ bv=v; best=o; } }
        if(best && !(t.fail && bv>14)){ const spent=best.pay+Math.min(best.lose,c-best.pay); eC+=q*spent; eH+=q*(bv-spent*cv); put(c-spent,q); }
        else { const o=t.fail||best; const l=Math.min(o.lose,c); eC+=q*l; eH+=q*harm(o,hc); } };
      if(one) go(one,p); else for(const t of types) go(t[0],p*t[1]);
    }
    dist=nd; if(!dist.length) return;
  }
  for(const [c,p] of dist){ eP+=p; eL+=c*p; }
  if(eP) eL/=eP;
}

// ---------- Ghost: what is still unseen, and what a server is worth
function unseen(S){
  const by={}; for(const id of AIDS) by[id]=COUNT[id]; const m=S.m||noMem();
  const see=u=>{ by[cid(u)]--; };
  S.A.scored.forEach(see); S.B.scored.forEach(see); S.A.arch.forEach(see); m.top.forEach(see); m.hs.forEach(see);
  const ice=I=>{ if(I.rez) see(I.u); }; for(const k of E.CENTRAL) S.srv[k].forEach(ice);
  for(const s of S.sites){ s.ice.forEach(ice); if(s.root && rootKnown(S,s)) see(s.root.u); }
  let n=0, pts=0, proj=0; for(const id of AIDS){ const x=by[id]; if(x<=0){ by[id]=0; continue; } n+=x; if(C[id].pts){ pts+=x*C[id].pts; proj+=x; } }
  return {by,n,pts,proj};
}
function ghostCtx(S){
  const b=S.B, W=WB, U=unseen(S), has={}; let brk=0;
  for(const x of b.rig) has[cid(x.u)]=(has[cid(x.u)]||0)+1;
  const suit=has.suit&&!S.flags.suit?1:0, cr=b.cred, cv=cr<W.lo?W.crLo:cr>W.hi?W.crHi:1;
  const pKill=U.n?Math.min(1,U.by.kill*S.A.hand.length/U.n):0;
  const hc={tag:W.tag+W.kill*pKill*(b.hand.length<4?1.5:.4), dmg:W.dmg, prog:W.prog, death:W.death, hand:b.hand.length, suit, memo:{}};
  return {U, has, suit, cr, cv, pKill, hc, T:table(S), need:7-b.pts, threat:7-S.A.pts};
}
// expected worth of stealing one unseen project out of `n` unseen cards
function ptsWorth(U,need,dens){ if(!U.n) return 0; let v=0; for(const id of ['failsafe','harvest','uplink','census']){ const x=U.by[id]; if(x) v+=x*(C[id].pts*(WB.vp+WB.deny*WB.vp)+(C[id].pts>=need?40:0)); } return v/U.n*dens; }
function assetTrash(S,r,id){ // worth of removing an asset, after paying for it
  const c=C[id]; let v=id==='bond'?(r&&r.rez?r.cred:6)*WB.tBond:id==='recruit'?WB.tRec:id==='tower'?WB.tTow:id==='honey'?1:0;
  return v; }
let vPts=0, vHon=0, vDmg=0;                                     // details of the last srvVal, for advice
function srvVal(S,k,more,G){
  const U=G.U, W=WB; vPts=0; vHon=0; vDmg=0;
  if(k==='R'){ const n=Math.min(S.A.deck.length,1+(G.has.probe?1:0)+more), fresh=Math.max(0,n-S.m.top.length); vPts=U.n?fresh*U.pts/U.n:0;
    let v=fresh*(ptsWorth(U,G.need,1)+W.trashV*.5)+(G.has.mole?1:0);
    if(fresh<n) for(let i=0;i<S.m.top.length&&i<n;i++) v+=0; return v; }
  if(k==='H'){ const h=S.A.hand.length; if(!h) return 0; const n=Math.min(h,1+more+(G.has.insider&&!S.flags.insider?1:0)), f=Math.max(0,h-S.m.hs.length)/h; vPts=U.n?n*f*U.pts/U.n*W.dens:0;
    return n*f*(ptsWorth(U,G.need,W.dens)+W.trashV); }
  if(k==='X'){ let v=0; for(const u of S.A.arch) if(PTS[u]){ vPts+=PTS[u]; v+=PTS[u]*W.vp*(1+W.deny); } if(vPts>=G.need) v+=200; return v; }
  const st=S.sites[+k], r=st&&st.root; if(!r) return 0;
  if(rootKnown(S,st)){ const id=cid(r.u), c=C[id]; if(c.trap){ if(!r.prog) return 0; const d=c.trap*r.prog-G.suit; vHon=1; vDmg=c.trap*r.prog; return -(d>S.B.hand.length?W.death:d*W.dmg); }
    return G.cr>=c.trash?Math.max(0,assetTrash(S,r,id)-c.trash*G.cv):0; }
  let tot=0, v=0, pp=0, ph=0;
  for(const id of AIDS){ const x=U.by[id]; if(!x) continue; const w=x*rootWeight(id,r.prog); if(!w) continue; tot+=w; const c=C[id];
    if(c.pts){ pp+=w; vPts+=w*c.pts; const left=c.req-r.prog, soon=left<=3?1:left<=4?.6:.35; v+=w*(c.pts*W.vp*(1+W.siteD*soon*.5+W.deny)+(c.pts>=G.need?80:0)+(S.A.pts+c.pts>=7?60*soon:0)); }
    else if(c.trap) ph+=w; else v+=w*Math.max(0,assetTrash(S,null,id)-c.trash*G.cv)*.8; }
  if(!tot) return 0; v/=tot; vPts/=tot; vHon=ph/tot; const dmg=2*r.prog; vDmg=dmg;
  if(dmg){ const d=dmg-G.suit; v-=vHon*(d>S.B.hand.length?W.death*(S.A.pts>=5?.6:1):Math.max(0,d)*W.dmg); }
  return v;
}
// worth of keeping a Ghost card (used for discards, damage and install choices)
function ghostNeed(S,G,id){
  const W=WB, c=C[id], has=G.has, T=G.T.have;
  if(c.brk){ if(c.brk==='any'){ const miss=3-T.wall-T.lock-T.hunter; if(!miss||has.skel) return .2; return W.skel*(miss/3)+W.brkN*wantBreak(S,G,null)*.7; }
    if(has[id]) return .15; const cover=T[c.brk]; return (cover?.35:1)*(W.brk+W.brkN*wantBreak(S,G,c.brk)); }
  switch(id){
    case 'fixer': return W.fixer*Math.min(1,S.A.deck.length/14)*(S.A.pts>=5||S.B.pts>=5?.7:1);
    case 'market': return W.market*Math.min(1,S.A.deck.length/12)*(S.A.pts>=5||S.B.pts>=5?.75:1);
    case 'coolant': return has.coolant?.2:W.cool*(E.memUsed(S)>=3?1:.25)+(S.B.hand.some(u=>{ const d=C[cid(u)]; return d.mem&&d.k==='prog'&&E.memUsed(S)+d.mem>E.memMax(S)&&!has[d.id]; })?W.coolN:0);
    case 'suit': return has.suit?.1:W.suit; case 'probe': return has.probe?.1:W.probe; case 'mole': return has.mole?W.mole*.7:W.mole; case 'insider': return has.insider?.3:W.insider;
  }
  return 1; }
function wantBreak(S,G,type){ // how much an active firewall of this type is in the way right now (0..~1.5)
  let w=0; const at=(ice,s)=>{ for(const I of ice) if(I.rez){ const t=C[cid(I.u)].t; if(type?(t===type):!G.T.have[t]) w+=s; } };
  at(S.srv.R,.6); at(S.srv.H,.5); for(const s of S.sites) if(s.root&&!s.root.rez) at(s.ice,.7); return Math.min(1.5,w); }

function scoreB(S,L){
  const W=WB, G=ghostCtx(S), b=S.B, cl=S.clicks, h=b.hand.length, cr=G.cr, cv=G.cv, crA=S.A.cred, U=G.U;
  const pMan=U.n&&crA>=5?Math.min(1,U.by.manhunt*S.A.hand.length/U.n):0, safe=4-(G.has.suit?1:0);
  // chance that a hand this small at the end of the turn gets the Ghost flatlined
  const risk=(hand,left,ok,tags)=>hand+left>=safe||crA<3?0:G.pKill*(tags?1:ok?pMan:0)*W.kl;
  const runV=(k,cred,byp,more)=>{ const ice=E.iceOf(S,k); runEst(S,k,ice.length,cred,byp,G.T,G.hc,cv,U,crA,ice); let un=0; for(const I of ice) if(!I.rez) un++;
    const v=srvVal(S,k,more,G); return eP*v-eC*cv-eH+W.runB+un*W.info-(b.tags||S.flags.ok?0:U.n?Math.min(1,U.by.manhunt*S.A.hand.length/U.n)*.8:0); };
  let miss=3-G.T.have.wall-G.T.have.lock-G.T.have.hunter;
  const memo={};
  for(const a of L){ let v=-50; const mk=a.t==='install'||a.t==='event'?cid(a.u)+(a.k||''):null; if(mk&&memo[mk]!=null){ a.v=memo[mk]; continue; }
    switch(a.t){
      case 'credit': v=cv; break;
      case 'end': v=-40; break;
      case 'draw': v=W.draw+(h<=2?W.drawLow*(3-h):0)+(miss&&!b.hand.some(u=>C[cid(u)].brk)?W.drawB*miss:0)-(h-cl>=4?W.drawFull*(h-cl-2):0); break;
      case 'untag': v=(b.tags===1?W.untag+(b.rig.some(x=>C[cid(x.u)].k==='contact')?1:0):W.untag*.6)+(h<=4?G.pKill*W.kill*1.4:G.pKill*2)-2*cv; break;
      case 'install': { const id=cid(a.u), c=C[id]; v=ghostNeed(S,G,id)-c.cost*cv*.55; if(cr-c.cost<2&&c.brk) v-=.8; if(c.inc||c.load) v+=.6; break; }
      case 'event': { const id=cid(a.u), c=C[id];
        if(c.run){ const k=c.run==='any'?a.k:c.run; v=runV(k,cr-c.cost,c.bypass||0,c.more||0)-c.cost*cv-W.evC;
          if(c.bypass){ const ice=E.iceOf(S,k); if(!ice.length) v-=5; else v-=W.bl; } }
        else if(id==='shift') v=cl>=3?6*cv/3+.25*(cl===3||cl===4?1:0):-50;
        else if(c.gain) v=(c.gain-c.cost)*cv+(id==='cash'?-.3:0);
        else if(c.drawN) v=W.draw*2.4+(h<=2?W.drawLow*3:0)+miss*W.drawB-cv-(h-cl>=3?W.drawFull*(h-cl):0); 
        else if(c.untag) v=Math.min(2,b.tags)*W.untag+(h<=4?G.pKill*W.kill*1.4:G.pKill*2)-cv;
        break; }
      case 'run': v=runV(a.k,cr,0,0); break;
      default: v=-50; }
    const used=a.t==='event'&&C[cid(a.u)].extra?3:1, dh=a.t==='install'||a.t==='event'?(C[cid(a.u)].drawN||0)-1:a.t==='draw'?1:0;
    const ok=S.flags.ok||a.t==='run'||(a.t==='event'&&!!C[cid(a.u)].run), tg=Math.max(0,b.tags-(a.t==='untag'?1:a.t==='event'?C[cid(a.u)].untag||0:0));
    v-=risk(h+dh,cl-used,ok,tg);
    a.v=v; if(mk) memo[mk]=v; }
  return L;
}
function scoreBPend(S,L){
  const W=WB, G=ghostCtx(S), pd=S.pend[0], b=S.B, R=S.run;
  if(pd.k==='disc'){ for(const a of L){ const id=cid(a.u), c=C[id]; let v=c.k==='event'?({cash:3.2,shift:2.2,blitz:2.8,dive:3.1,smash:3,lucky:2.4,laylow:b.tags?3:1.2,pocket:2.6}[id]):ghostNeed(S,G,id)*.75+(c.brk&&!G.has[id]?1.5:0);
      if(b.hand.filter(u=>cid(u)===id).length>1) v-=.8; a.v=-v; } return L; }
  if(pd.k==='acc'){ const u=R.acc[R.ai], id=cid(u), w=E.where(S,u); for(const a of L){ if(a.t==='trash'){ const r=w!=='R'&&w!=='H'?S.sites[+w].root:null; a.v=assetTrash(S,r,id)*(r?1:w==='H'?.62:.5)-C[id].trash*G.cv; if(id==='honey') a.v=1; } else a.v=0; } return L; }
  const ice=E.iceOf(S,R.k), V=srvVal(S,R.k,R.more,G);
  if(pd.k==='jack'){ runEst(S,R.k,R.pos,G.cr,R.bypass,G.T,G.hc,G.cv,G.U,S.A.cred,ice); for(const a of L) a.v=a.t==='go'?eP*V-eC*G.cv-eH:0; return L; }
  // encounter: what each choice costs, what fires, and what the rest of the run is then worth
  const I=ice[R.pos-1], c=C[cid(I.u)];
  for(const a of L){ const pay=a.t==='brk'?E.breakCost(S,a.u,I.u,(a.m&1)+(a.m>>1&1)+(a.m>>2&1)):0; let lose=0,t=0,d=0,x=0,end=false;
    for(let i=0;i<c.subs.length;i++){ if(a.t==='brk'&&a.m&(1<<i)) continue; const s=c.subs[i]; if(s[0]==='end'){ end=true; break; } if(s[0]==='lose') lose+=s[1]; else if(s[0]==='tag') t++; else if(s[0]==='dmg') d+=s[1]; else x=1; }
    lose=Math.min(lose,G.cr-pay); if(x&&!b.rig.some(y=>C[cid(y.u)].k==='prog')) x=0;
    let v=-(pay+lose)*G.cv-harm({t,d,x},G.hc);
    if(!end){ const hc=d?Object.assign({},G.hc,{hand:Math.max(0,G.hc.hand-d),memo:{}}):G.hc; let vv=V; if(d&&vDmg&&vHon&&vDmg>hc.hand) vv-=vHon*W.death*.5; runEst(S,R.k,R.pos-1,G.cr-pay-lose,R.bypass,G.T,hc,G.cv,G.U,S.A.cred,ice); v+=Math.max(0,eP*vv-eC*G.cv-eH); }
    a.v=v; }
  return L;
}

// ---------- Syndicate
function synCtx(S){
  const a=S.A,b=S.B; let inc=0,probe=0,ins=0,suitUp=false; for(const x of b.rig){ const id=cid(x.u); if(id==='fixer') inc++; else if(id==='market') inc+=2; else if(id==='probe') probe=1; else if(id==='insider') ins=1; else if(id==='suit') suitUp=true; }
  let dp=0; for(const u of a.deck) dp+=PTS[u]; let hp=0,np=0; const has={}; for(const u of a.hand){ if(PTS[u]){ hp+=PTS[u]; np++; } has[cid(u)]=u; }
  let xp=0; for(const u of a.arch) xp+=PTS[u];
  const suit=suitUp&&!S.flags.suit?1:0, cr=a.cred;
  return {T:table(S), pass:{}, gc:b.cred+inc+3, probe, ins, suit, dR:a.deck.length?dp/a.deck.length:0, hp, np, has, xp, cr, cv:cr<WA.lo?WA.crLo:cr>WA.hi?WA.crHi:1,
    hc:{tag:2.5,dmg:1.2,prog:5,death:40,hand:b.hand.length,suit:suitUp?1:0}, find:WA.find*Math.min(1.3,(b.hand.length+2)/6), lethal:4-suit>b.hand.length};
}
// chance the Ghost gets into server k next turn (xf = an extra firewall put in front)
function pIn(S,k,G,crA,xf){
  const T=G.T; let need=0, miss=0;
  const at=(id,rez)=>{ if(!rez){ if(C[id].rez>crA) return; crA-=C[id].rez; } let best=G.pass[id]; if(best===undefined){ best=1e9; for(const o of T[id].pass){ const v=o.pay+o.lose+harm(o,G.hc); if(v<best) best=v; } G.pass[id]=best; }
    if(best>14){ miss++; need+=C[id].str+2; } else need+=best; };
  if(xf) at(xf,false); const ice=k==='n'?null:E.iceOf(S,k); if(ice) for(let i=ice.length-1;i>=0;i--){ const I=ice[i]; if(I.rez||I.arm) at(cid(I.u),I.rez); }
  const st=k==='n'||k==='R'||k==='H'||k==='X'?null:S.sites[+k]; let p=st?Math.min(.97,WA.run0+WA.runP*(st.root?st.root.prog:0)):.9;
  if(miss) p*=Math.pow(G.find,miss)*(need>G.gc-3?.4:1); else if(need>G.gc) p*=WA.far; else p*=Math.max(.12,1-WA.det*need/Math.max(4,G.gc));
  return p; }
function scoreA(S,L){
  const W=WA, G=synCtx(S), a=S.A, b=S.B, cl=S.clicks, cr=G.cr, cv=G.cv, h=a.hand.length, need=7-a.pts, has=G.has, ot=has.overtime;
  const ks=E.servers(S), P0={}, val=p=>p*W.vp+(p>=need?60:0), gNeed=7-b.pts, lossOf=p=>p*W.vp*(p>=gNeed?2.2:1);
  for(const k of ks) P0[k]=pIn(S,k,G,cr,null);
  // the best place to score from
  let rk=null, rp=1; S.sites.forEach((s,i)=>{ if(s.ice.length && P0[i]<rp){ rp=P0[i]; rk=String(i); } });
  const rkFree=rk!=null && !S.sites[+rk].root;
  // can something be scored this turn?
  let now=null; S.sites.forEach((s,i)=>{ const r=s.root; if(!r||!PTS[r.u]) return; const left=C[cid(r.u)].req-r.prog; if(left<=cl){ const p=PTS[r.u], v=val(p)-left; if(!now||v>now.v) now={i:String(i),left,p,v,short:Math.max(0,left-cr)}; } });
  if(now && now.short && now.left+now.short>cl && !(has.quick!=null&&now.left+1<=cl) && !(has.surge!=null&&cr>=4&&now.left+1<=cl)) now=null;
  const fast=(u,c2,cr2)=>PTS[u] && 1+C[cid(u)].req<=c2 && C[cid(u)].req<=cr2;
  const onSite=S.sites.some(s=>s.root&&PTS[s.root.u]);
  const kill=has.kill, man=has.manhunt;
  let hunt=null;                                                  // a flatline this turn
  if(kill!=null && G.lethal){ if(b.tags) hunt={c:3,k:1}; else if(man!=null&&S.flags.lastOk) hunt={c:5,k:2}; if(hunt&&(hunt.k>cl||(cr<hunt.c&&hunt.k+hunt.c-cr>cl&&!(has.quick!=null&&cr+3>=hunt.c&&hunt.k+1<=cl)&&!(has.surge!=null&&cr>=4&&hunt.k+1<=cl)))) hunt=null; }
  const gainV=(g,cost)=>{ let v=0; if(hunt&&cr<hunt.c) v+=3000+g; else if(now&&now.short) v+=400+g; return v+(g-cost)*cv; };
  const slots=S.sites.length;
  const memo={};
  for(const x of L){ let v=-50; const mk=x.t==='install'?cid(x.u)+x.to:null; if(mk&&memo[mk]!=null){ x.v=memo[mk]; continue; }
    switch(x.t){
      case 'credit': v=gainV(1,0); break;
      case 'end': v=-40; break;
      case 'draw': v=W.draw+(h<=2?W.drawLow:0)+(!G.np&&!onSite?W.drawP*(rkFree?1.6:1):0)-(h>=5?W.drawFull*(h-4):0)-(a.deck.length<5?3:0); break;
      case 'adv': { const s=S.sites[+x.s], r=s.root, c=C[cid(r.u)];
        if(c.trap){ const d=2*r.prog-G.hc.suit; v=d>b.hand.length||r.prog>=3?-.5:W.honA+(d+2>b.hand.length?.9:0)-(cr<4?1:0)-(r.prog===0?0:.2); break; }
        const left=c.req-r.prog; if(now&&now.i===x.s) v=now.short&&cr<1?0:500+now.v; else { const nx=left-3-(ot!=null&&cr>=6?1:0);
          if(nx>0 && nx<=cl) v=W.advN*(c.pts/2)*(1-P0[x.s]*.6)-cv+(c.pts>=need?4:0); else if(nx>0) v=W.advL-cv*.3; else v=W.advO-(cr<left?1:0); if(cr<left-1&&nx<=0) v-=.6; }
        break; }
      case 'op': { const id=cid(x.u), c=C[id];
        if(c.gain) v=gainV(c.gain,c.cost)+W.opB; else if(id==='overtime'){ v=-3; const c2=cl+1, cr2=cr-3; let bst=0;
            if(!now){ for(const s of S.sites){ const r=s.root; if(r&&PTS[r.u]){ const left=C[cid(r.u)].req-r.prog; if(left>cl&&left<=c2&&left<=cr2) bst=Math.max(bst,val(PTS[r.u])*(PTS[r.u]>=need?1:W.ot)); } }
              for(const u of a.hand) if(!fast(u,cl,cr)&&fast(u,c2,cr2)&&(slots<5||rkFree)) bst=Math.max(bst,val(PTS[u])*(PTS[u]>=need?1:W.ot)); }
            if(bst) v=bst; else if(cr>=9&&cl>=2) v=.6; }
        else if(id==='manhunt'){ v=hunt&&!b.tags?2500:b.tags?-1.5:W.man+(b.rig.some(y=>C[cid(y.u)].k==='contact')&&cr>=4?1.6:0)+(kill!=null?1:0)-(cr<4?1.2:0); }
        else if(id==='kill') v=G.lethal?5000:W.kill+(b.hand.length===4-G.suit?1.5:0); break; }
      case 'trashc': { const y=b.rig.find(z=>z.u===x.u), id=cid(x.u); v=(id==='fixer'?W.tcF:id==='market'?y.cred*W.tcM:W.tcI)-2*cv; break; }
      case 'rez': { if(x.p!=='r'){ v=-60; break; } const c=C[cid(S.sites[+x.k].root.u)]; v=(hunt&&cr-c.rez<hunt.c)||(now&&cr-c.rez<now.left)?-5:300; break; }
      case 'arm': v=-60; break;
      case 'install': { const id=cid(x.u), c=C[id], k=x.to, nw=k==='n', st=nw||P0[k]==null||k==='R'||k==='H'||k==='X'?null:S.sites[+k], cost=c.k==='fw'?(nw?0:E.iceOf(S,k).length):0;
        if(c.k==='fw'){ const p0=nw?W.run0:P0[k], p1=pIn(S,k,G,cr-cost,id); let stake;
          if(k==='R') stake=lossOf(G.dR*(1+G.probe))*W.stR; else if(k==='H') stake=lossOf(G.hp/Math.max(1,h-1)*(1+G.ins))*W.stH+.4; else if(k==='X') stake=lossOf(G.xp)*1.2;
          else if(st&&st.root) stake=PTS[st.root.u]?lossOf(PTS[st.root.u])*1.1:C[cid(st.root.u)].trap?.3:.8;
          else stake=(rk==null||rk===k?W.rem*W.vp*(G.np?1.15:.85):.5);
          if(nw&&rk!=null&&P0[rk]<.6) stake*=.25;
          v=W.hor*stake*(p0-p1)-cost*cv-c.rez*W.rezc*cv+W.fwB; if(nw) v-=.3; break; }
        if(st&&st.root){ const r=st.root; v=PTS[r.u]?-40:C[cid(r.u)].trap?-1-r.prog*2:r.rez?-6:-3; if(PTS[r.u]) break; } else v=0;
        const p=nw?Math.min(.95,W.run0-W.naked):P0[k];
        if(c.pts){ if(fast(x.u,cl,cr)&&(!now)){ v+=450+val(c.pts)+(nw?0:-1); break; }
          const adv=Math.min(cl-1,Math.max(0,c.req-3)), ok=c.req-adv<=3&&cr+1>=c.req, q=ok?p:1-(1-p)*(1-p);
          v+=val(c.pts)*(1-q)*W.sc-lossOf(c.pts)*q*W.st-cv+W.hold*W.vp*c.pts*Math.min(1,P0.H*(1+G.ins)/Math.max(2,h))*2+(h>=5?1.2:0)-(now?2:0); if(!ok) v-=1.2; break; }
        const base=id==='bond'?W.bond:id==='recruit'?W.rec*Math.min(1,a.deck.length/12):id==='tower'?W.tower:W.honI;
        v+=base-(cr<c.rez?1.5:c.rez*(cv-1))-(c.trap?0:cl===1?.5:0)-(rkFree&&k===rk?W.slot:0)-(nw&&slots>=4?1:0); break; }
    }
    x.v=v; if(mk) memo[mk]=v; }
  return L;
}
function scoreADisc(S,L){ const n={}; for(const u of S.A.hand) n[cid(u)]=(n[cid(u)]||0)+1; const cr=S.A.cred;
  const keep={failsafe:11,harvest:12,uplink:12,census:13,bond:4,recruit:3,honey:2.4,tower:2.6,brick:2.9,rampart:4,cipher:3.6,toll:3.7,snare:3,reaper:4,surge:cr<8?5:3.6,quick:4,overtime:3,manhunt:1.8,kill:4.2};
  for(const a of L){ const id=cid(a.u); a.v=-(keep[id]-(n[id]>1&&!PTS[a.u]?.9:0)); } return L; }

// ---------- scoring the current decision
function scored(S){ const L=E.legal(S), w=E.actor(S); if(!L.length) return L;
  if(w==='A') return S.pend.length?scoreADisc(S,L):scoreA(S,L);
  return S.pend.length?scoreBPend(S,L):scoreB(S,L); }
function best(L){ let b=null; for(const a of L) if(!b||a.v>b.v) b=a; return b; }

// ---------- how good a position is for the Syndicate at the start of a turn (win chance, fitted on self-play)
const VW={A:[-1.786,0.422,0.257,0.314,0.248,-0.102,-0.323,0.216,0.148,0.042,0.101,-0.074,-0.055,0.131,-0.268,0.025,-0.058,-0.036,0.274,0.303,-0.332,-0.326,-0.393,-0.231,-0.09,-0.204,0.102,0.157,0.59,0.196,0.95,0.204,0.166,-0.059,0.159,0.126,0.447,-0.402,0.162,0.446,0.366,0.222,-0.481,-0.034,0.113,-0.205,-0.188,-0.134,0.893,-1.068,0],B:[-1.821,0.382,0.296,0.279,0.215,-0.1,-0.276,0.207,0.118,0.029,0.086,-0.075,-0.058,0.099,-0.259,0.029,-0.046,-0.15,0.285,0.018,-0.274,-0.276,-0.35,-0.278,-0.069,-0.156,0.025,0.043,0.521,0.101,0.707,-0.208,-0.018,-0.05,0.281,0.033,0.338,-0.603,0.169,0.505,0.354,0.205,-0.432,-0.024,0.137,-0.255,-0.202,-0.093,0.811,-1.257,0]};
function feats(S){
  const a=S.A,b=S.B, G=synCtx(S), T=G.T.have, f=[1], has={}; let mk=0; for(const x of b.rig){ const id=cid(x.u); has[id]=(has[id]||0)+1; if(id==='market') mk+=x.cred; }
  const cr=a.cred, q=k=>pIn(S,k,G,cr,null);
  f.push(a.pts, a.pts>=4?1:0, a.pts>=5?1:0, a.pts>=6?1:0, b.pts, b.pts>=4?1:0, b.pts>=5?1:0, b.pts>=6?1:0);
  f.push(Math.min(cr,5), Math.max(0,Math.min(cr,14)-5), Math.min(b.cred,5), Math.max(0,Math.min(b.cred,14)-5));
  f.push(a.hand.length, Math.min(4,b.hand.length), Math.max(0,b.hand.length-4), G.hp, b.tags?1:0, G.has.kill!=null?1:0, G.has.kill!=null&&(b.tags||S.flags.lastOk||S.flags.ok)&&b.hand.length<4?1:0);
  f.push(T.wall,T.lock,T.hunter, T.wall&&T.lock&&T.hunter?1:0);
  const pr=q('R'), ph=q('H'); f.push(pr*G.dR*(1+G.probe)*3, ph*G.hp/Math.max(1,a.hand.length)*(1+G.ins));
  let safe=0,risk=0,done=0,sure=0,wn=0,wl=0,rb=1,free=0,bond=0,rec=0,tow=0,ice=0,bait=0;
  S.sites.forEach((s,i)=>{ const r=s.root, p=q(String(i)); ice+=s.ice.length; if(s.ice.length&&p<rb) rb=p; if(!r){ if(s.ice.length) free=Math.max(free,1-p); return; } const c=C[cid(r.u)];
    if(c.pts){ safe+=c.pts*(1-p); risk+=c.pts*p; done+=c.pts*r.prog/c.req*(1-p); if(c.req-r.prog<=3&&cr>=c.req-r.prog-1) { sure=Math.max(sure,(1-p)*c.pts); if(a.pts+c.pts>=7) wn=Math.max(wn,1-p); } if(b.pts+c.pts>=7) wl=Math.max(wl,p); }
    else if(c.trap) bait+=r.prog; else if(r.rez){ if(c.load) bond+=r.cred; else if(c.inc) rec++; else tow++; } });
  let fw=0; for(const u of a.hand) if(C[cid(u)].k==='fw') fw++;
  f.push(safe,risk,done,sure,wn,wl,free*Math.min(1,G.np),fw,1-rb,bond,rec,tow,ice,bait,S.srv.R.length,S.srv.H.length);
  f.push(has.fixer||0, mk, has.probe?1:0, has.insider?1:0, has.mole?1:0, has.suit?1:0, a.deck.length/10, Math.max(0,8-a.deck.length)/4, a.arch.reduce((n,u)=>n+PTS[u],0));
  return f; }
function evalS(S){ const w=VW[S.cur]; let z=0; const f=feats(S); for(let i=0;i<f.length;i++) z+=w[i]*f[i]; return 1/(1+Math.exp(-z)); }

// ---------- looking ahead: try the best few ideas on several possible deals, play both sides on for a turn or two, compare
const PRM={K:7, H:3, steps:700, prior:.004, mix:3};
function rollout(S,H){ let n=0; while(S.phase==='play' && S.turn<H && n<90){ sim(S,best(scored(S))); n++; } rollout.n+=n;
  return S.winner?(S.winner.who==='A'?1:0):evalS(S); }
function same(a,b){ if(a.t!==b.t||a.to!==b.to||a.k!==b.k||a.s!==b.s||a.p!==b.p||a.m!==b.m) return false; return a.u===b.u||(a.u!=null&&b.u!=null&&cid(a.u)===cid(b.u)); }
// moves that can never help: running where there is nothing, or guarding an Archive with nothing worth stealing
function pointless(S,a){ const k=a.t==='run'||(a.t==='event'&&a.k)?a.k:a.t==='install'&&C[cid(a.u)].k==='fw'?a.to:null; if(k==null) return false;
  if(k==='X') return !S.A.arch.some(u=>PTS[u]); return a.t!=='install' && S.sites[+k]!=null && !S.sites[+k].root; }
function think(S,seat,rand,P){
  WB=WB1; const lg=readLog(S), V0=view(S,seat,rand,lg), L=scored(V0).sort((x,y)=>y.v-x.v), top=L[0];
  const c=[]; for(const a of L){ if(a.v<-20) break; if(pointless(V0,a)) continue; if(!c.some(x=>same(x.a,a))) c.push({a,s:0,n:0}); if(c.length>=P.K) break; }
  if(c.length<2) return [{a:c.length?c[0].a:top,q:null}];
  if(top.v>=250 || V0.pend.length&&V0.pend[0].k==='disc') return [{a:top,q:null}];
  const H=S.turn+P.H, rounds=Math.max(1,Math.ceil(Math.log2(c.length))); let alive=c, out=[], deal=0; rollout.n=0;
  const val=x=>x.s/x.n+P.prior*Math.max(-6,x.a.v-top.v);
  for(let r=1;r<=rounds;r++){ const lim=P.steps*r/rounds;
    do { const V=view(S,seat,rand,lg); WB=seat==='A'&&P.mix&&++deal%P.mix===0?WB2:WB1; for(const x of alive){ const w=rollout(sim(copy(V),x.a),H); x.s+=seat==='A'?w:1-w; x.n++; rollout.n+=1.5; } } while(rollout.n<lim);
    WB=WB1; alive.sort((x,y)=>val(y)-val(x)); const keep=r===rounds?1:Math.ceil(alive.length/2); out=alive.slice(keep).concat(out); alive=alive.slice(0,keep); }
  out=alive.concat(out); return out.map(x=>({a:x.a,q:x.s/x.n,n:x.n})); }

// ---------- switching firewalls off to save credits (Mastermind only, just before the last action of a turn)
function armFix(S){
  if(S.cur!=='A' || S.pend.length || S.clicks!==1) return null;
  const G=synCtx(S), cr=S.A.cred, rows=[]; let total=0;
  for(const k of E.servers(S)){ const ice=E.iceOf(S,k); let cost=0; for(const I of ice) if(!I.rez) cost+=C[cid(I.u)].rez; if(!cost) continue; total+=cost;
    const st=E.site(S,k), r=st&&st.root, worth=k==='R'?G.dR*(1+G.probe):k==='H'?G.hp/Math.max(1,S.A.hand.length):k==='X'?G.xp:r?(PTS[r.u]?PTS[r.u]+r.prog*.1:C[cid(r.u)].trap?-1:.1):0;
    rows.push({k,cost,worth}); }
  if(!total || !cr) return null;
  // only when one place matters most, can be paid for, and the rest would eat the credits it needs
  rows.sort((a,b)=>b.worth-a.worth); const top=rows[0], want={}; let left=cr-top.cost;
  const save=top.worth>=1 && left>=0 && total>cr;
  for(const x of rows){ const on=x===top||!save||x.worth>top.worth*.6||left>=x.cost; want[x.k]=on; if(on&&x!==top) left-=x.cost; }
  for(const x of rows){ const ice=E.iceOf(S,x.k); for(let p=0;p<ice.length;p++) if(!ice[p].rez && ice[p].arm!==want[x.k]) return {t:'arm',k:x.k,p:String(p)}; }
  return null; }

// ---------- the three opponents
const LEVELS=[
  {id:1, name:'Rookie', blurb:'Still learning. Leaves doors open and takes silly risks.'},
  {id:2, name:'Regular', blurb:'A steady player who guards what matters.'},
  {id:3, name:'Mastermind', blurb:'Bluffs, counts credits and thinks ahead.'},
];
const gum=rand=>-Math.log(-Math.log(rand()*.9998+.0001));
function noisy(L,rand,amt,cut){ const top=best(L).v; let b=null, bv=-1e9; for(const a of L){ if(a.v<top-cut||a.v<-20) continue; const v=a.v+gum(rand)*amt; if(v>bv){ bv=v; b=a; } } return b; }
function rookie(V,rand){
  const L=scored(V), pd=V.pend[0], top=best(L);
  if(pd&&pd.k==='acc'&&rand()<.45){ const x=L.find(a=>a.t==='leave'); if(x) return x; }       // forgets to clear things away
  if(pd&&pd.k==='enc'&&rand()<.2) return L.find(a=>a.t==='fire');                                // or to use a breaker
  if(pd) return pd.k==='disc'?noisy(L,rand,1.5,6):pd.k==='jack'?(rand()<.75?L.find(a=>a.t==='go'):top):noisy(L,rand,1,5);
  if(top.v>=250) return top.v<1000&&rand()<.06?noisy(L.filter(a=>a.v<250&&a.v>-20),rand,1,3)||top:top;
  const seen=k=>E.iceOf(V,k).some(I=>I.rez);
  for(const a of L){ if(a.v<-20) continue;
    if(V.cur==='A'){ if(a.t==='install'){ const c=C[cid(a.u)]; if(c.k==='fw') a.v=Math.min(a.v,4)*.5; else if(c.pts) a.v=Math.max(a.v*.6,1.2); } else if(a.t==='adv') a.v=Math.max(a.v,1.4); }
    else if(a.t==='run'){ const k=a.k; if(k==='X') a.v=a.v>0?a.v:-9; else if(!seen(k)) a.v=Math.min(3.2,Math.max(a.v,0)*.5+.8); else a.v=Math.min(a.v*.6,3.2); if(V.sites[k]&&!V.sites[k].root) a.v=-9; }
    else if(a.t==='install'&&C[cid(a.u)].brk) a.v*=.7; }
  return noisy(L,rand,.9,2.6); }
function choose(S,seat,level,rand){
  if(E.actor(S)!==seat) return null;
  const legal=E.legal(S); if(legal.length<2) return legal[0]||null;
  let a=null; try {
    if(level>=3){ a=seat==='A'?armFix(view(S,seat,rand)):null; if(!a) a=think(S,seat,rand,PRM)[0].a; }
    else { WB=WB2; const V=view(S,seat,rand); a=level===2?noisy(scored(V),rand,.35,1.5):rookie(V,rand); }
  } catch(e){ a=null; }
  WB=WB1;
  const hit=a&&legal.find(x=>x.t===a.t&&x.u===a.u&&x.to===a.to&&x.k===a.k&&x.s===a.s&&x.p===a.p&&x.m===a.m);
  return hit || legal.find(x=>x.t==='credit'||x.t==='jack'||x.t==='leave') || legal[0]; }

// ---------- advice for a human player, with the reason in plain words
const nm=u=>C[cid(u)].n, crs=n=>E.plural(n,'credit'), pts=n=>E.plural(n,'point'), WORD=['no','one','two','three','four','five','six'], wd=n=>WORD[n]||String(n);
const up=s=>s.charAt(0).toUpperCase()+s.slice(1), oneIn=p=>p>=.75?'nearly every card':p>=.45?'about half the cards':`about 1 card in ${Math.max(2,Math.round(1/p))}`;
function label(S,a){ const at=k=>E.srvName(S,k);
  switch(a.t){
    case 'credit': return 'Take a credit'; case 'draw': return 'Draw a card'; case 'end': return 'End the turn';
    case 'install': { const c=C[cid(a.u)]; return c.s==='B'?`Install ${c.n}`:c.k==='fw'?`Guard ${at(a.to)} with ${c.n}`:`Install ${c.n} in ${at(a.to)}`; }
    case 'op': return `Play ${nm(a.u)}`; case 'adv': { const u=E.site(S,a.s).root.u; return `Advance ${nm(u)}${S.sites.filter(x=>x.root&&cid(x.root.u)===cid(u)).length>1?` in ${at(a.s)}`:''}`; }
    case 'rez': return `Activate ${a.p==='r'?nm(E.site(S,a.k).root.u):nm(E.iceOf(S,a.k)[+a.p].u)}`;
    case 'arm': { const I=E.iceOf(S,a.k)[+a.p]; return `${I.arm?'Hold back':'Ready'} ${nm(I.u)} at ${at(a.k)}`; }
    case 'trashc': return `Trash their ${nm(a.u)}`; case 'untag': return 'Clear a tag';
    case 'event': return a.k?`Play ${nm(a.u)} on ${at(a.k)}`:`Play ${nm(a.u)}`; case 'run': return `Run ${at(a.k)}`;
    case 'go': return S.run.pos?'Keep going':'Break in'; case 'jack': return 'Jack out'; case 'fire': return 'Let it fire';
    case 'brk': { const f=C[cid(E.iceOf(S,S.run.k)[S.run.pos-1].u)], all=(1<<f.subs.length)-1; return a.m===all?`Cut through with ${nm(a.u)}`:`Cut only part of it with ${nm(a.u)}`; }
    case 'take': return 'Steal it'; case 'trash': return 'Trash it'; case 'leave': return 'Leave it'; case 'disc': return `Discard ${nm(a.u)}`;
  } return ''; }
// what stands between the Ghost and a server, from the Ghost's side of the table
function wayIn(S,k,from,byp){ const ice=E.iceOf(S,k), T=table(S); let act=0,cost=0,hurt=0,stuck=null,dor=0,skip=null;
  for(let i=(from==null?ice.length:from)-1;i>=0;i--){ const I=ice[i]; if(!I.rez){ dor++; continue; } if(byp){ byp=0; skip=nm(I.u); continue; } act++; let b=null; for(const o of T[cid(I.u)].pass) if(!b||o.pay+o.lose<b.pay+b.lose) b=o; if(!b) stuck=nm(I.u); else { cost+=b.pay+b.lose; if(b.t||b.d||b.x) hurt=1; } }
  const p=[]; if(skip) p.push(`you bypass ${skip}`);
  if(stuck) p.push(`${stuck} can stop you`); else if(act) p.push(hurt&&!cost?`the ${act>1?'firewalls':'firewall'} you can see will hurt a little but not stop you`:`the ${act>1?'firewalls':'firewall'} you can see will cost about ${crs(cost)}`);
  const d=`${wd(dor)} face-down ${dor>1?'firewalls':'firewall'}`; if(dor) p.push(p.length?`${d} could still wake up`:`${d} could wake up`);
  return {t:p.length?p.length>2?p.slice(0,-1).join(', ')+', and '+p[p.length-1]:p.join(', and '):'nothing guards it',act,cost,stuck,dor}; }
function whyRun(V,k,more,byp){ const G=ghostCtx(V), v=srvVal(V,k,more,G), hon=vHon, dmg=vDmg, w=wayIn(V,k,null,byp), U=G.U, p=U.n?U.proj/U.n:0, cards=V.B.hand.length;
  if(k==='X'){ let n=0; for(const u of V.A.arch) n+=PTS[u]; return n?`${pts(n)} of projects lie in the Archive, and ${w.t}.`:`Any successful run counts, and ${w.t}.`; }
  if(k==='R'){ const n=Math.max(1,1+(G.has.probe?1:0)+more-V.m.top.length); return n>1?`You see up to ${wd(n)} new cards and ${oneIn(p)} is a project; ${w.t}.`.replace('cards is','cards are'):`${up(oneIn(p))} there is a project, and ${w.t}.`.replace('cards there is a project','cards there are projects'); }
  if(k==='H') return !V.A.hand.length?`Their hand is empty, and ${w.t}.`:V.A.hand.length===1?`They hold a single card, which could be a project, and ${w.t}.`:`They hold ${V.A.hand.length} cards, ${oneIn(p)} should be a project, and ${w.t}.`.replace('cards should be a project','cards should be projects');
  const st=V.sites[+k], r=st&&st.root; if(!r) return `There is nothing to take, but ${w.t}.`;
  if(rootKnown(V,st)){ const c=C[cid(r.u)]; return c.trap?`You know this is a Honeypot Server.`:`Trashing ${c.n} costs ${crs(c.trash)} and ends its benefit; ${w.t}.`; }
  const soon=V.A.pts+3>=7; if(r.prog){ const t=`That card has been advanced ${r.prog===1?'once':r.prog===2?'twice':wd(r.prog)+' times'}, so it is probably a project${hon>.12?' or a trap':''}`;
    return hon>.12&&dmg>=cards?`${t}. A trap would deal ${dmg} damage and you hold ${cards}.`:`${t}, and ${w.t}${soon?'; if it is scored they may win':''}.`; }
  return `The face-down card could be a project, and ${w.t}.`; }
function why(V,seat,a){
  const me=V[seat], c=a.u!=null?C[cid(a.u)]:null, pd=V.pend[0], cr=me.cred;
  if(pd&&pd.k==='disc') return c.pts?'It is the least useful card here, but a project in the Archive can be stolen.':'You are over the limit of 5 cards and this one helps you least right now.';
  if(seat==='B'){
    const G=ghostCtx(V), hand=me.hand.length;
    if(pd&&pd.k==='enc'){ const R=V.run, f=C[cid(E.iceOf(V,R.k)[R.pos-1].u)], ends=(m)=>f.subs.some((s,i)=>s[0]==='end'&&!(m&(1<<i))), can=E.breakers(V,E.iceOf(V,R.k)[R.pos-1].u).length;
      const hits=m=>{ const t=[]; for(let i=0;i<f.subs.length;i++){ if(m&(1<<i)) continue; const s=f.subs[i]; if(s[0]==='end') break; t.push(s[0]==='lose'?`costs you ${crs(Math.min(s[1],cr))}`:s[0]==='tag'?'gives you a tag':s[0]==='dmg'?`deals ${s[1]} damage`:'trashes a program'); } return t.join(' and '); };
      if(a.t==='brk'){ const n=(a.m&1)+(a.m>>1&1)+(a.m>>2&1), pay=E.breakCost(V,a.u,E.iceOf(V,R.k)[R.pos-1].u,n), h=hits(a.m); return ends(a.m)?`It costs ${crs(pay)} and softens the hit, though the run still ends.`:`It costs ${crs(pay)}, leaves you ${cr-pay} and keeps the run alive${h?`; what is left only ${h}`:''}.`; }
      if(ends(0)) return `${can?'Breaking it is not worth the credits here':`You cannot break this ${E.FWT[f.t]}`}, so the run ends${hits(0)?` and it ${hits(0)}`:''}.`;
      return `It ${hits(0)}, but the run goes on${can?' and you keep your credits':''}.`; }
    if(pd&&pd.k==='jack'){ const R=V.run, w=wayIn(V,R.k,R.pos,R.bypass); srvVal(V,R.k,R.more,G); const st=E.site(V,R.k), r=st&&st.root;
      if(a.t==='go') return R.pos?`${up(w.t)}, and what lies behind is worth the risk.`:R.k==='R'||R.k==='H'?'Nothing else is in the way, and any card you see could be a project.':'Nothing else is in the way.';
      if(r&&r.prog&&vHon) return `If that card is a Honeypot Server it deals ${2*r.prog} damage, and you hold ${E.plural(hand,'card')}.`;
      return R.pos?`${up(w.t)}, and you have ${crs(cr)}.`:'What is inside is not worth the trouble it brings.'; }
    if(pd&&pd.k==='acc'){ const x=C[cid(V.run.acc[V.run.ai])];
      if(a.t==='take') return `${x.n} is worth ${pts(x.pts)}${me.pts+x.pts>=7?' and wins you the game':`, which takes you to ${me.pts+x.pts} of 7`}.`;
      if(a.t==='trash') return !x.trash?'It costs nothing to remove the trap for good.':x.id==='bond'?`For ${crs(x.trash)} you cut off the credits it would pay them.`:x.id==='recruit'?`For ${crs(x.trash)} you stop it paying them every turn.`:`For ${crs(x.trash)} you stop their extra cards.`;
      return x.k==='asset'&&x.trash&&E.where(V,V.run.acc[V.run.ai])!=='X'?`Trashing it costs ${crs(x.trash)} and you have better uses for them.`:'It cannot be stolen or trashed, so move on.'; }
    switch(a.t){
      case 'run': return whyRun(V,a.k,0,0);
      case 'untag': return `While you are tagged they can trash your contacts or use Kill Switch, and you hold ${E.plural(hand,'card')}.`;
      case 'draw': { if((me.tags||V.flags.ok)&&hand<4&&G.pKill) return `Kill Switch deals 4 damage and you hold only ${E.plural(hand,'card')}.`; const miss=['wall','lock','hunter'].filter(t=>!G.T.have[t]); if(miss.length&&!me.hand.some(u=>C[cid(u)].brk)) return `You still need something that breaks ${E.FWT[miss[0]]}s.`; return hand<=3?`You hold only ${E.plural(hand,'card')}, and cards are options and protection.`:'A fresh card may be the breaker or run you are waiting for.'; }
      case 'credit': return cr<4?`You have ${crs(cr)}, too few to break through much.`:'Runs through firewalls are paid in credits, and nothing better is ready.';
      case 'install': if(c.brk){ if(c.brk==='any') return 'It breaks every kind of firewall, so nothing can shut you out completely.'; let on=null; for(const k of E.servers(V)) for(const I of E.iceOf(V,k)) if(I.rez&&C[cid(I.u)].t===c.brk&&!G.T.have[c.brk]) on=[nm(I.u),E.srvName(V,k)]; return on?`${on[0]} guards ${on[1]}, and you cannot break ${E.FWT[c.brk]}s yet.`:G.T.have[c.brk]?`A spare that breaks ${E.FWT[c.brk]}s keeps you going if one is trashed.`:`You have nothing that breaks ${E.FWT[c.brk]}s yet.`; }
        return {fixer:'It pays you 1 credit every turn for the rest of the game.',market:'It costs 3 and pays back 12 over six turns.',insider:'Your first Boardroom run each turn shows you one more card.',coolant:`You have ${E.memMax(V)-E.memUsed(V)} memory left, and your programs need room.`,suit:'It stops the first damage each turn, which makes traps and Kill Switch survivable.',probe:'Every Research run then shows you one more card.',mole:'Each run on Research then pays you 1 credit.'}[c.id]||c.d;
      case 'event': if(c.run) return whyRun(V,a.k||c.run,c.more||0,c.bypass||0); if(c.id==='shift') return `Six credits for ${wd(3)} actions beats taking them one at a time.`; if(c.gain) return c.cost?`It turns ${crs(c.cost)} into ${c.gain}.`:`${up(wd(c.gain))} credits for a single action.`; if(c.drawN) return `${up(wd(c.drawN))} cards for one action and ${crs(c.cost)}.`; if(c.untag) return `It clears ${me.tags>1?'2 tags':'your tag'} for ${crs(c.cost)}, before they can use ${me.tags>1?'them':'it'}.`; }
    return c&&c.d||'It is the most useful thing you can do now.'; }
  // Syndicate
  const G=synCtx(V), ghost=V.B.hand.length;
  switch(a.t){
    case 'credit': { let dorm=0; for(const k of E.servers(V)) for(const I of E.iceOf(V,k)) if(!I.rez&&I.arm) dorm+=C[cid(I.u)].rez; const s=V.sites.find(x=>x.root&&PTS[x.root.u]); const left=s?C[cid(s.root.u)].req-s.root.prog:0;
      return dorm>cr?`Your dormant firewalls need ${crs(dorm)} to activate and you have ${cr}.`:s&&left>cr?`Finishing ${nm(s.root.u)} takes ${crs(left)} and you have ${cr}.`:cr<5?`You have ${crs(cr)}, and scoring and defending both cost credits.`:'Nothing else is pressing, and credits keep your firewalls working.'; }
    case 'draw': return !G.np&&!V.sites.some(x=>x.root&&PTS[x.root.u])?'You have no project to work on, so go and find one.':me.hand.length<=2?`You hold only ${E.plural(me.hand.length,'card')} and need more options.`:'More cards give you more ways to protect and score.';
    case 'adv': { const r=V.sites[+a.s].root, x=C[cid(r.u)]; if(x.trap) return `Advances make it look like a project, and it will deal ${2*(r.prog+1)} damage to a Ghost who holds ${E.plural(ghost,'card')}.`; const left=x.req-r.prog-1;
      if(!left) return `This finishes ${x.n} for ${pts(x.pts)}${me.pts+x.pts>=7?' and wins the game':''}.`; if(left<=V.clicks-1&&left<=cr-1) return `${up(wd(left))} more after this and ${x.n} scores ${pts(x.pts)} this turn.`; return left<=3?`${x.n} then needs ${wd(left)} more, which you can finish next turn.`:`${x.n} needs ${wd(left+1)} more advances, so make a start.`; }
    case 'op': if(c.id==='quick'||c.id==='surge') return c.cost?`It turns ${crs(c.cost)} into ${c.gain}.`:`${up(wd(c.gain))} credits for a single action.`; if(c.id==='overtime') return 'The two extra actions let you finish a project this turn.'; if(c.id==='kill') return G.lethal?`The Ghost holds ${E.plural(ghost,'card')}, so 4 damage flatlines them.`:`It strips the Ghost of 4 of their ${ghost} cards.`;
      return G.has.kill!=null&&G.lethal&&cr>=5&&V.clicks>1?`A tag lets you follow with Kill Switch, and the Ghost holds only ${E.plural(ghost,'card')}.`:V.B.rig.some(x=>C[cid(x.u)].k==='contact')?'A tag lets you trash their contacts, and costs them an action and 2 credits to clear.':'A tag costs the Ghost an action and 2 credits to clear.';
    case 'rez': if(a.p!=='r') return 'It is then ready whatever happens to your credits.'; { const x=C[cid(V.sites[+a.k].root.u)]; return x.id==='bond'?'It uses no action, costs 2 and pays 3 credits a turn for three turns.':x.id==='recruit'?'It uses no action and pays 1 credit every turn.':'It uses no action and draws you an extra card every turn.'; }
    case 'arm': return E.iceOf(V,a.k)[+a.p].arm?'It saves your credits for the firewalls that matter more.':'You can afford to wake it up now.';
    case 'trashc': return `The Ghost is tagged, so 2 credits removes ${c.n} and the income or help it gives.`.replace('the income or help it gives',c.id==='insider'?'their extra Boardroom card':'its income');
    case 'install': {
      const k=a.to, nw=k==='n', n=nw?0:E.iceOf(V,k).length, name=E.srvName(V,k);
      if(c.k==='fw'){ const no=!G.T.have[c.t]?`, and the Ghost cannot break ${E.FWT[c.t]}s yet`:''; if(k==='R') return `${n?'More cover':'Nothing guards Research yet, and it'} ${n?'on Research helps, where':'is where'} ${oneIn(V.A.deck.filter(u=>PTS[u]).length/Math.max(1,V.A.deck.length))} is a project${no}.`.replace(/cards is a project/,'cards are projects');
        if(k==='H') return G.np?`You hold ${E.plural(G.np,'project')} worth ${pts(G.hp)} and ${n?`only ${wd(n)} ${n>1?'firewalls guard':'firewall guards'}`:'nothing guards'} your hand${no}.`:`It keeps the Ghost out of your hand${no}.`;
        if(k==='X') return G.xp?`${pts(G.xp)} of projects lie in the Archive for the taking.`:'It closes a way to make an easy run.';
        const r=!nw&&V.sites[+k].root; return r&&PTS[r.u]?`It protects ${nm(r.u)} while you work on it${no}.`:r?`Extra cover makes ${name} look important${no}.`:nw?`A guarded site gives you somewhere to score from${no}.`:`${name} becomes a safer place to score from${no}.`; }
      if(c.pts){ if(1+c.req<=V.clicks&&c.req<=cr) return `You have the actions and credits to score its ${pts(c.pts)} this turn.`; const nxt=c.req-(V.clicks-1)<=3; return n?`${up(wd(n))} ${n>1?'firewalls stand':'firewall stands'} in the way, and ${nxt?'you can score it next turn':'you can start building it up'}.`:`Unguarded, but the Ghost cannot tell what it is${nxt?', and you can score it next turn':''}.`; }
      return {bond:'It costs 2 to activate and pays back 9 over three turns.',recruit:'It pays 1 credit every turn once active.',tower:'It draws you an extra card every turn once active.',honey:'It looks like a project, and hurts the Ghost if they fall for it after you advance it.'}[c.id]; }
  }
  return c&&c.d||'It is the most useful thing you can do now.'; }
// what the coach (coach.js) needs to think with this game's rules of thumb
const kit={PRM, sure:250, begin:(S,seat)=>{ WB=WB1; const lg=readLog(S); return r=>view(S,seat,r,lg); }, deal:(i,seat)=>{ WB=seat==='A'&&PRM.mix&&i%PRM.mix===0?WB2:WB1; }, end:()=>{ WB=WB1; },
  scored, same, skip:pointless, play:(V,a)=>sim(copy(V),a), on:(T,H)=>{ const n=rollout.n; rollout.n=0; const w=rollout(T,H), d=rollout.n+1.5; rollout.n=n; return [w,d]; }, label, why, first:0};
return {LEVELS, choose, kit};
})();
