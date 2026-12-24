// ===== AI2: the computer player for the System Gateway decks. Same promise as ai.js: it never looks at what its seat can't see. =====
// AI2.choose(S, seat, level, rand) -> one legal action.   AI2.tell(V, seat, a) -> what the coach (coach.js) says about a move.
// Every decision is made on view(S, seat, rand): a copy of the table in which everything that seat cannot see (the rival's
// hand, both decks, face-down cards, arm switches, coming dice) has been dealt again at random. It never reads the log.
// How it plays: rules of thumb give every move a worth in credits (scoreA, scoreB and one helper per kind of choice). Level 3
// takes the best few, plays both sides on for a turn or two on several possible deals and compares how the table then looks.
const AI2 = (() => {
const SG = E.SG, C = SG.C, UID = E.UID, cid = u => UID[u], card = u => C[UID[u]], CENTRAL = E.CENTRAL;
const IDS = Object.keys(C), IX = {}; IDS.forEach((id,i) => IX[id]=i);
const AIDS = IDS.filter(id => C[id].s==='A'), FWS = AIDS.filter(id => C[id].k==='fw'), CI = UID.map(id => IX[id]==null?-1:IX[id]), PTS = UID.map(id => C[id]&&C[id].pts||0);
const isC = k => k==='R'||k==='H'||k==='X', isE = S => SG.isE(S.set), bits = m => { let n=0; for(;m;m&=m-1) n++; return n; };

// ---------- tuning, in credits (1 = the worth of one credit)
const WA0 = {vp:17.18, win:19.52, loss:15.25, lossE:4.59, crLo:4.535, crHi:.31, lo:9.202, hi:30.34, hor:1.377, rezc:-.128, rem:1.389, fwB:.582, stR:.738, stH:.58, stX:-.112, find:.297, det:.385, far:.572, run0:2.517, runP:.252,
  draw:2.349, drawLow:.081, drawP:.814, drawFull:1.12, advN:11.72, advO:2.747, advL:2.09, sc:5.205, st:1.609, hold:.499, naked:.635, nico:4.352, rego:13.69, urtI:5.525, urtA:7.448, spinI:11.32, clrI:.181, clrA:.604, mane:7.207,
  void:6.291, amaze:.173, mala:2.658, seam:.348, tag:.11, prog:1.718, purge:7.193, trail:.464, spike:.202, slot:-2.062, opB:-.025, retr:7.42, tc:1.268, over:.699, rezN:1.274};
const WB0 = {vp:4.474, win:10.01, crLo:1.84, crHi:.888, lo:4.99, hi:8.197, deny:.413, siteD:.587, dens:.865, urt:1.619, stale:.46, tag:.168, dmg:1.817, dmgLo:4.127, prog:.743, death:137.8, runB:-.949, info:.581, ck:1.069,
  botU:.104, leU:.981, mayU:1.555, bran:1.17, brk:4.685, brkN:1.545, may:3.155, draw:1.451, drawLow:.794, drawB:.655, drawFull:3.127, untag:1.941, eco:.532, penny:3.485, carniv:3.149, panto:2.081, dock:1.408, mem:1.326,
  leech:1.276, conduit:1.666, bot:6.3, tranq:2.258, ferm:4.545, red:1.79, tele:4.999, smart:2.768, plast:1.144, cook:.05, favor:1.171, tv:.821, trashC:.507, leS:.139, pen:.337, conS:3.933, evC:.46, feG:4.053};
// games with the ready-made decks have a set of their own, with what the Elevation cards add
const WAE = {vp:35,win:16.4,loss:18.1,lossE:4.93,crLo:5.7,crHi:.336,lo:8.37,hi:30.6,hor:1.62,rezc:-.0469,rem:.626,fwB:.767,stR:.763,stH:.635,stX:-.117,find:.22,det:.367,far:.564,run0:2.28,runP:.373,draw:2.95,drawLow:.066,drawP:1.06,drawFull:.624,advN:14.6,advO:3.81,advL:1.74,sc:3.67,st:1.83,hold:.248,naked:.283,nico:3.86,rego:28.3,urtI:.545,urtA:.251,spinI:7.65,clrI:.378,clrA:.744,mane:8.92,void:7.45,amaze:.145,mala:.955,seam:.398,tag:.0597,prog:2.21,purge:7.01,trail:.622,spike:.367,slot:-2.19,opB:.0378,retr:9.39,tc:1.57,over:.435,rezN:1.42,ctrI:7.16,ctrB:9.96,hum:19.3,humU:15.6,idioI:4,idioA:2,merc:3.41,mahk:2.88,kpiD:1.18,kpiI:6.51,petty:4.58,fly:.17,adf:1.51,wey:.534,dk:1.32};
const WBE = {vp:5.86,win:12.7,crLo:1.96,crHi:.702,lo:5.99,hi:13.2,deny:.432,siteD:.509,dens:.752,urt:1.08,stale:.563,tag:.186,dmg:1.94,dmgLo:3.45,prog:.326,death:117,runB:-.626,info:.646,ck:2.42,botU:.186,leU:.41,mayU:1.16,bran:.6,brk:4.7,brkN:2.03,may:3.8,draw:2.05,drawLow:.773,drawB:.753,drawFull:1.59,untag:2.31,eco:.761,penny:4.6,carniv:3.51,panto:.809,dock:1.62,mem:1.15,leech:.353,conduit:1.89,bot:6.27,tranq:3.19,ferm:3.83,red:2.06,tele:8.51,smart:3.66,plast:.934,cook:.201,favor:1.1,tv:.29,trashC:.638,leS:.162,pen:.401,conS:4.2,evC:.226,feG:5.07,core:6.26,azi:1.23,dro:1.69,droC:1.02,dragon:2.9,hus:3,husR:.516,scr:.458,chroma:.602,loup:2.04,magd:3.03,seeT:.476};
const OWN = {mirrors:{hi:12.2,sc:9.18,fwB:1.92,stH:.254},news:{loss:7.24,drawP:2.65,det:.15}};      // where one deck wants something else than the rest
for(const id in OWN) OWN[id]=Object.assign({},WAE,OWN[id]);
let WA = WA0, WB = WB0; const tune = S => { const e=isE(S); WA=e?OWN[S.A.dk]||WAE:WA0; WB=e?WBE:WB0; };      // (both players see which decks are on the table)

// ---------- what is left of each firewall after cutting some of its lines
const EFF = {}, PLN = {};
for(const id of FWS){ const s=C[id].subs, all=(1<<s.length)-1; EFF[id]=[]; PLN[id]=[];
  for(let m=0;m<=all;m++){ const p={m,n:bits(m),end:0,lose:0,poor:0,tag:0,dj:0,dmg:0,gain:0,odd:0,bran:0,tagpay:0,ant:0,ani:0,lockd:0,bal:0,tprog:0,core:0,inst:0,padv:0};
    for(let i=0;i<s.length;i++){ if(m&(1<<i)) continue; const x=s[i]; if(x[0]==='end'){ p.end=1; break; } p[x[0]]+=x[1]||1; }
    EFF[id].push(p); const same=PLN[id].find(q=>Object.keys(p).every(k=>k==='m'||k==='n'||q[k]===p[k])); if(!same) PLN[id].push(p); else if(same.n>p.n) PLN[id][PLN[id].indexOf(same)]=p; } }
const BASE = {}, TAGS = ['trail','orbital','headline','funhouse','ping','amaze','pharos'], HURT = {urtica:1,karuna:1.5,tithe:.6,clear:1,orbital:1,spike:1,diviner:.5,syail:.6,bumi:1};
function baseOf(S){ const e=isE(S), k=e?S.set+S.A.dk:S.set; let b=BASE[k]; if(!b){ b=BASE[k]={by:new Int8Array(IDS.length),n:0,fw:0}; for(const u of SG.deckOf(S.set,'A',S.A.dk)){ b.by[CI[u]]++; b.n++; if(card(u).k==='fw') b.fw++; } b.fws=FWS.filter(id=>b.by[IX[id]]); b.roots=AIDS.filter(id=>b.by[IX[id]]&&(C[id].k==='project'||C[id].k==='asset')); b.tags=e?TAGS.some(id=>b.by[IX[id]]):/[bm]/.test(S.set); b.hurt=0; for(const id in HURT) b.hurt+=b.by[IX[id]]*HURT[id]; } return b; }

// ---------- S.kn holds the hidden cards the rival has seen and whose place is still known. S.kb: those of them the Syndicate was not told about
// (cards the Ghost looked at in Research and left there). view() takes S.kb away before the Syndicate thinks.
const known = (S,u) => S.kn.includes(u);
const stamp = new Int32Array(UID.length); let mark = 0;
function unseen(S){            // the Syndicate's cards the Ghost has not located: counts, points and what one is worth
  const B=baseOf(S), by=B.by.slice(); let n=B.n; mark++; const see=u=>{ if(stamp[u]!==mark&&SG.uSide(u)==='A'){ stamp[u]=mark; by[CI[u]]--; n--; } }, a=S.A;
  for(const u of a.scored) see(u); for(const u of S.B.scored) see(u); for(const u of a.gone) see(u);
  if(a.fd.length){ for(const u of a.arch) if(!a.fd.includes(u)) see(u); } else for(const u of a.arch) see(u);
  const at=(ice,ups)=>{ for(const I of ice) if(I.rez) see(I.u); for(const x of ups) if(x.rez) see(x.u); };
  at(S.srv.R,S.ups.R); at(S.srv.H,S.ups.H); at(S.srv.X,S.ups.X); for(const s of S.sites){ at(s.ice,s.ups); if(s.root&&s.root.rez) see(s.root.u); }
  for(const u of S.kn) see(u);
  let pts=0, np=0; for(const id of B.roots){ const x=by[IX[id]]; if(x>0&&C[id].pts){ pts+=x*C[id].pts; np+=x; } }
  return {by,n,pts,np,B}; }

// ---------- the Ghost's tools, seen from either side
function rigOf(S){
  const r={wall:[],lock:[],hunter:[],may:null,nb:0,leech:0,bot:null,has:{},ids:0,best:0,con:0,all:null,chr:null,dr:null,drone:0,hus:0}; let nb=0; const rig=S.B.rig;
  for(const x of rig){ const c=card(x.u); r.has[c.id]=(r.has[c.id]||0)+1; if(c.brk) nb++; if(c.id==='leech') r.leech+=x.vir; else if(c.id==='botulus'&&x.vir){ (r.bot=r.bot||{})[x.host]=x.vir+((r.bot&&r.bot[x.host])||0); } }
  r.nb=nb; for(const x of rig){ const c=card(x.u); if(!c.brk) continue; if(c.brk==='any'){ r.may=x.u; continue; }
    r[c.brk].push({u:x.u,id:c.id,s:c.str+(c.id==='echelon'?nb:0),up:c.boost[0],inc:c.boost[1]==='n'?Math.max(1,nb):c.boost[1],bc:c.id==='marjanah'&&S.flags.ok?1:c.bc,bn:c.bn||1}); }
  if(isE(S)){ r.all=[...r.wall,...r.lock,...r.hunter]; for(const x of rig){ const id=cid(x.u); if(id==='chroma') (r.chr=r.chr||{})[x.host]=1; else if(id==='dragon'){ if(x.host!=null) r.dr=x.host; } else if(id==='drone'){ if(x.pow>0) r.drone++; } else if(id==='hustle') r.hus++; }
    for(const b of r.all) b.s+=(b.u===r.dr?1:0)+(S.run&&S.run.bst[b.u]||0); }
  return r; }
// how much the Syndicate would like to trash one of the Ghost's installed cards (in credits)
function rigVal(S,r,x){ const c=card(x.u); if(c.brk){ if(c.brk==='any') return 4.5; return (r[c.brk].length>1?3:8)+(r.may==null?1:0); }
  switch(c.id){ case 'leech': return 2+x.vir*.8; case 'conduit': return 5+x.vir*2; case 'botulus': return 3+x.vir; case 'tranq': return 4; case 'ferment': return 2+x.vir*2; case 'penny': return 5+x.cred; case 'carniv': return 3; case 'panto': return 3; case 'dock': return 3; case 'dzmz': return 2.5; case 't400': return 2;
    case 'redteam': return x.cred*.8; case 'telework': return x.cred*.7; case 'smart': return 2+x.cred*.8; case 'plastic': return 3; case 'cookbook': return 1;
    case 'chroma': return 3.5; case 'azimat': return 2.5; case 'drone': return 1+(x.pow||0)*1.6; case 'dragon': return x.host!=null?4:2.5; case 'hustle': return 2+x.cred*.5; }
  return 1; }

// ---------- getting past one firewall. eff: what the uncut lines do. plan: the best way through, given what getting in is worth
let eP=0, eH=0, eL=0, eD=0;
function dmgC(G,h,d){ if(d>h) return G.death; let v=0; while(d-->0){ v+=h<=2?G.dmgLo:G.dmgV; h--; } return v; }
function eff(G,p,cr,h){
  let P=1, H=0, L=0, D=0;
  if(p.tag) H+=p.tag*G.tagV;
  if(p.bran){ H+=G.bran; P*=.8; }
  if(p.lose) L=Math.min(cr,p.lose); if(p.poor&&cr-L<=p.poor) P=0;
  if(p.dj){ if(p.dj>h){ H+=G.death; P=0; } else { H+=dmgC(G,h,p.dj); D+=p.dj; h-=p.dj; if(p.dmg){ if(p.dmg>h) P=0; else { H+=dmgC(G,h,p.dmg); D+=p.dmg; } } } }
  else if(p.dmg){ if(p.dmg>h){ H+=G.death; P=0; } else { H+=dmgC(G,h,p.dmg); D+=p.dmg; } }
  if(p.odd){ if(h<1){ H+=G.death; P=0; } else { H+=dmgC(G,h,1); D+=1; P*=1-G.odd; } }
  if(p.gain) H+=p.gain*.8;
  if(p.tagpay) H+=cr-L>=p.tagpay?Math.min(p.tagpay*G.cv,G.tagV):G.tagV;
  if(p.ant) H+=G.bestR; if(p.ani) H+=1.5; if(p.lockd) P*=.08;
  if(p.bal){ if(!G.bestP) P=0; else { P*=.5; H+=G.bestP*.5; } }
  if(p.core){ if(h<1||G.core>=G.death){ H+=G.death; P=0; } else { H+=dmgC(G,h,1)+G.core; D+=1; } }
  if(p.tprog) H+=G.bestP; if(p.inst) H+=1.5; if(p.padv) H+=1.2;
  if(p.end) P=0; eP=P; eH=H; eL=L; eD=D; }
let qP=0, qK=0, qC=0, qD=0, qN=0, qL=0, qY=0, qM=0, qU=null;      // chance, cost in all, credits, cards lost, actions, Leech counters, Mayfly used, lines, breaker
function plan(G,c,str,bot,cr,h,cl,lc,V,fu){      // fu: the firewall's card number, for Chromatophores
  let bv=-1e9; const rb=fu!=null&&G.r.chr&&G.r.chr[fu]?G.r.all:G.r[c.t], cv=G.cv;
  for(const p of PLN[c.id]){
    let n=p.n, x=0, pay=0, k=0, lw=0, my=0, bu=null;
    if(n&&bot){ const f=n<bot?n:bot; n-=f; x+=f*WB.botU; }
    if(n){ let best=1e9;
      for(const b of rb){ const need=str-b.s, cut=Math.ceil(n/b.bn)*b.bc; for(let w=0;w<=lc;w++){ const q=(need-w>0?Math.ceil((need-w)/b.inc)*b.up:0)+cut; if(q<=cr){ const v=q*cv+w*WB.leU; if(v<best){ best=v; pay=q; lw=w; my=0; k=0; bu=b.u; } } if(need-w<=0) break; } }
      if(G.r.may!=null){ const q=(str>1?str-1:0)+n; if(q<=cr){ const v=q*cv+(G.my?0:WB.mayU); if(v<best){ best=v; pay=q; my=1; lw=0; k=0; bu=G.r.may; } } }
      if(c.bio&&cl>=n){ const v=n*G.ck; if(v<best){ best=v; pay=0; k=n; my=0; lw=0; bu=null; } }
      if(best>=1e9) continue; x+=best-pay*cv; }
    eff(G,p,cr-pay,h); const K=(pay+eL)*cv+x+eH, v=eP*V-K;
    if(v>bv){ bv=v; qP=eP; qK=K; qC=pay+eL; qD=eD; qN=k; qL=lw; qY=my; qM=p.m; qU=bu; } }
  if(c.id==='funhouse'){ if(G.tagV<qP*V-qK){ qK+=G.tagV; } else { qP=0; qK=0; qC=0; qD=0; qN=0; qL=0; qY=0; } }
  return bv; }
const strAt = (c,I,ct,one) => c.str+(c.id==='palisade'&&!ct?2:0)+(c.id==='pharos'&&I&&I.prog>=3?5:0)+(one&&c.id==='scatter'?4:0);
const lone = (S,k) => SG.iceOf(S,k).length===1;                    // Scatter Field is stronger alone
// an unknown face-down firewall: the average over everything it could be
let mP=0, mK=0, mC=0, mD=0, mR=0;
function mix(G,ct,crA,cr,h,cl,one){
  const key=(((ct?32:0)+Math.min(cr,31))*8+Math.min(h,7))*8+Math.max(0,Math.min(crA,7))+(one&&G.e?8192:0), M=G.mixes, o=M[key]; if(o){ mP=o[0]; mK=o[1]; mC=o[2]; mD=o[3]; mR=o[4]; return; }
  const U=G.U; let tot=0, P=0, K=0, Cr=0, D=0, R=0;
  for(const id of U.B.fws){ const n=U.by[IX[id]]; if(n<=0) continue; tot+=n; const c=C[id]; if(c.rez>crA){ P+=n; continue; }
    plan(G,c,strAt(c,null,ct,one),0,cr,h,cl,0,G.Vm); P+=n*qP; K+=n*(qK+(id==='ping'?G.tagV:0)); Cr+=n*qC; D+=n*qD; R+=n*c.rez; }
  if(!tot){ P=1; tot=1; } mP=P/tot; mK=K/tot; mC=Cr/tot; mD=D/tot; mR=R/tot; M[key]=[mP,mK,mC,mD,mR]; }
// the whole way in from firewall number pos: chance, cost in all, credits, hand and actions left. G.all: the Syndicate counting for itself
let rP=0, rK=0, rC=0, rH=0, rN=0, rMiss=0;
function path(S,G,k,pos,cr,h,cl,V,tax,xc){
  const ice=k==='n'?[]:SG.iceOf(S,k), ct=isC(k), one=ice.length+(xc?1:0)===1; let P=1, K=0, crA=S.A.cred, lc=G.r.leech, db=null, up=0; G.my=0; rMiss=0;
  if(G.e&&k!=='n'){ const g=SG.regionOf(S,k); if(g) crA+=g.cred; }      // (a grid that is still asleep costs 2 and brings 2)
  for(let i=xc?pos:pos-1;i>=0&&P>.01;i--){
    const I=i===pos?null:ice[i], kn=!I||I.rez||G.all||known(S,I.u);
    if(kn){ const c=I?card(I.u):xc; if(!I||!I.rez){ if(I&&G.all&&!I.arm) continue; if(c.rez+tax>crA) continue; crA-=c.rez+tax; if(c.id==='ping') K+=P*G.tagV; else if(c.id==='fly') K+=P*G.vir*.8; }
      const str=strAt(c,I,ct,one); plan(G,c,str,I&&G.r.bot&&G.r.bot[I.u]||0,cr,h,cl,lc,V,I?I.u:null);
      if(G.e&&qU!=null&&qU===G.r.dr&&qP>0){ db=G.r.all.find(b=>b.u===qU); const q=Math.max(0,Math.ceil((str-db.s-qL)/db.inc)*db.inc); db.s+=q; up+=q; }      // GAMEDRAGON Pro: the strength stays for the next one
      if(G.all&&qP<.1){ rMiss++; const poor=G.r[c.t].length>0||G.r.may!=null||G.e&&I&&G.r.chr&&G.r.chr[I.u]&&G.r.all.length>0; K+=P*4; P*=poor?G.far:G.fnd?G.fnd[c.t]:G.find; cr=Math.max(0,cr-4); continue; }
      K+=P*qK; P*=qP; cr-=qC; h-=qD; cl-=qN; lc-=qL; if(qY) G.my=1; }
    else { mix(G,ct,crA-tax,Math.max(0,Math.round(cr)),h,cl,one); K+=P*mK; P*=mP; cr-=mC; h-=mD; crA=Math.max(0,crA-mR); h=Math.max(0,h); } }
  if(P>.01&&k!=='n') for(const x of SG.upsOf(S,k)){ const id=cid(x.u);
    if(x.rez||G.all||known(S,x.u)){ if(!x.rez&&(crA<C[id].rez||(G.all&&!x.arm))) continue;
      if(id==='manegarm'){ const a=cr>=5?5*G.cv:1e9, b=cl>=2?2*G.ck:1e9; if(a>1e8&&b>1e8) P=G.all?P*G.far:0; else { K+=P*Math.min(a,b); if(a<=b) cr-=5; else cl-=2; } }
      else if(id==='void'){ if(S.A.cred>=2&&S.A.hand.length>=2) P*=.3; } else if(id==='amaze'&&!ct) K+=P*G.tagV*1.2; }
    else { P*=.93; K+=P*.6; } }
  if(db) db.s-=up; rP=P; rK=K; rC=cr; rH=h; rN=cl; }

// ---------- the Ghost's side
function ctxB(S){
  const b=S.B, W=WB, r=rigOf(S), U=unseen(S), cr=b.cred, WIN=SG.winAt(S), h=b.hand.length; let odd=0, bestP=0, bestR=0;
  for(const u of b.hand) if(card(u).cost%2) odd++; for(const x of b.rig){ const v=rigVal(S,r,x); if(v>bestR) bestR=v; if(card(x.u).k==='prog'&&v>bestP) bestP=v; }
  const cv=cr<W.lo?W.crLo:cr>W.hi?W.crHi:1.35, need=WIN-b.pts, threat=WIN-S.A.pts;
  const G={r,U,cr,h,cv,need,threat,WIN,odd:h?odd/h:0,bestP,bestR,ck:W.ck,tagV:W.tag*(U.B.tags?1:.3)*(1+b.tags*.15),bran:W.bran,dmgV:W.dmg,dmgLo:W.dmgLo,death:W.death,mixes:{},wc:{},Vm:14,my:0,all:false,e:isE(S),core:0,azi:0,vir:0,xs:0};
  if(G.e){ const m=SG.handMax(S,'B'); G.core=m<=0?W.death:W.core*(1+Math.max(0,5-m)*.5); G.azi=SG.aziCr(S); for(const x of b.rig) G.vir+=x.vir; G.xs=(b.id==='loup'&&!S.flags.loup?W.seeT:0)+(G.azi?W.seeT:0); }
  G.pv=[0,1,2,3].map(p=>p?p*W.vp*(1+(threat<=3?W.deny:0))+(p>=need?W.win:0):0);
  let v=0; for(const id of U.B.roots){ const x=U.by[IX[id]]; if(x>0&&C[id].pts) v+=x*G.pv[C[id].pts]; } G.val1=U.n?v/U.n:0;
  return G; }
// what trashing one of the Syndicate's cards is worth before paying for it
function trashVal(S,r,id,at){ const W=WB; let v=0;
  switch(id){ case 'nico': v=2+(r&&r.rez?r.cred:8); break; case 'regolith': v=1.5+(r&&r.rez?r.cred:14)*.55; break; case 'urtica': v=r&&r.prog?1.2:.6; break; case 'spin': v=2.5+S.A.arch.length*.05; break; case 'clear': v=2.5+(r?r.prog*3:0); break;
    case 'manegarm': v=5; break; case 'void': v=4; break; case 'amaze': v=2.5; break; case 'mala': v=2; break;
    case 'humres': v=4.5; break; case 'idio': v=1.5+(r?r.prog*3.2:0); break; case 'mercia': v=3; break; case 'mahkota': v=2.5; break; }
  return v*W.tv*(at==='R'?W.trashC:at==='H'?W.trashC*1.4:1); }
// how likely a face-down card in a site is to be this one, from how often it was advanced and how long it has been there
function rootWeight(S,id,r){ const c=C[id], old=r.t<S.turn-(S.cur==='A'?1:2);
  if(c.pts) return r.prog<c.req||c.div?(r.prog&&r.prog+3>=c.req?1.15:1):0;
  if(id==='urtica') return WB.urt*(r.prog>3?.4:1); if(id==='clear') return r.prog?.15:.1; if(id==='idio') return r.prog?.45:.3;
  return r.prog?0:old?WB.stale:.8; }
const tcost = (S,G,c,k) => Math.max(0,c.trash+(c.k==='asset'&&SG.regionOf(S,k)?2:0)-G.azi);      // what trashing it takes, after what Azimat pays
let wPts=0, wTrap=0, wDmg=0;
function worth(S,G,k,more,h){        // what the cards behind a door are worth to the Ghost
  const U=G.U; wPts=0; wTrap=0; wDmg=0; let v=0;
  if(k==='R'){ const d=S.A.deck, n=Math.min(d.length,1+more); for(let i=0;i<n;i++) v+=known(S,d[i])?G.pv[PTS[d[i]]]:G.val1+.35+G.xs; return v; }
  if(k==='H'){ const a=S.A.hand, n=a.length; if(!n) return 0; let s=0; for(const u of a) s+=known(S,u)?G.pv[PTS[u]]:G.val1*WB.dens+.35+G.xs; const q=1+more+(G.r.has.dock&&!S.flags.hq?1:0); return s/n*Math.min(n,q); }
  if(k==='X'){ const a=S.A; for(const u of a.arch) v+=a.fd.includes(u)?G.val1*.6+.1:G.pv[PTS[u]]; return v; }
  const st=S.sites[+k], r=st&&st.root; if(!r) return 0;
  if(r.rez||known(S,r.u)){ const id=cid(r.u), c=C[id]; if(c.pts){ wPts=c.pts; return G.pv[c.pts]*1.3+(S.A.pts+c.pts>=G.WIN?25:0); }
    if(c.trap){ wTrap=1; wDmg=c.base+r.prog; return -dmgC(G,h,wDmg); } const t=trashVal(S,r,id,k), q=tcost(S,G,c,k); return G.cr>=q?Math.max(0,t-q*G.cv*.8):0; }
  let tot=0; for(const id of U.B.roots){ const x=U.by[IX[id]]; if(x<=0) continue; const w=x*rootWeight(S,id,r); if(!w) continue; tot+=w; const c=C[id];
    if(c.pts){ const left=c.req-r.prog, soon=left<=3?1:left<=5?.55:.3; wPts+=w*c.pts; v+=w*(G.pv[c.pts]+c.pts*WB.vp*WB.siteD*soon+(S.A.pts+c.pts>=G.WIN?30*soon:0)); }
    else if(c.trap) wTrap+=w; else v+=w*Math.max(0,trashVal(S,id==='idio'?r:null,id,k)-tcost(S,G,c,k)*G.cv*.8); }
  if(!tot) return 0; v/=tot; wPts/=tot; wTrap/=tot; wDmg=2+r.prog; if(wTrap) v-=wTrap*dmgC(G,h,wDmg); return v; }
// side benefits of simply getting in
function perks(S,G,k,o){ const h=G.r.has, W=WB; let v=0; if(h.penny) v+=W.pen; if(isC(k)&&h.leech) v+=h.leech*W.leS; if(k==='R'&&h.conduit) v+=W.conS; if(o.red) v+=Math.min(3,o.red.cred)*G.cv; if(o.drw) v+=1.2;
  if(S.B.id==='zah'&&!S.flags.zah&&(k==='R'||k==='H')) v+=1+o.more; if(!S.flags.ok&&S.B.hand.some(u=>cid(u)==='carmen')&&!G.r.hunter.length) v+=2; return v; }
const NOO = {more:0};
const droV = (S,G,more) => G.r.drone&&S.A.deck.length>1+more?Math.min(G.r.drone,S.A.deck.length-1-more)*Math.max(0,G.val1+.35-WB.droC):0;      // Devadatta Drone, on Research
function runV(S,G,k,cr,o){ const n=SG.iceOf(S,k).length, wk=k+(o.more||0); let V=G.wc[wk]; if(V===undefined) V=G.wc[wk]=worth(S,G,k,o.more||0,G.h); V+=perks(S,G,k,o); if(G.e&&k==='R') V+=droV(S,G,o.more||0); path(S,G,k,n,cr,G.h-(o.ev?1:0),S.clicks-1,Math.max(V,6),o.tax||0,null);
  let un=0; for(const I of SG.iceOf(S,k)) if(!I.rez&&!known(S,I.u)) un++; const trail=!S.flags.ok&&G.U.B.tags&&G.cr<9?.5:0; return rP*V-rK+WB.runB+un*WB.info-trail+(G.r.hus?G.r.hus*WB.husR*G.cv:0); }
function wantBreak(S,G,t){ let w=0; const at=(ice,s)=>{ for(const I of ice) if(I.rez||known(S,I.u)){ const x=card(I.u).t; if(t?x===t:!G.r[x].length) w+=s; } };
  at(S.srv.R,.6); at(S.srv.H,.5); at(S.srv.X,.1); for(const s of S.sites) if(s.root&&!s.root.rez) at(s.ice,.8); else if(s.ice.length) at(s.ice,.3); return Math.min(1.6,w); }
// what it is worth for the Ghost to have a card installed (trojans: on their best firewall, see hostVal)
function needB(S,G,id){
  const W=WB, c=C[id], r=G.r, has=r.has, hand=S.B.hand;
  if(c.brk){ if(c.brk==='any'){ if(has.mayfly) return .1; const miss=(r.wall.length?0:1)+(r.lock.length?0:1)+(r.hunter.length?0:1); return W.may*(miss/3)*(G.threat<=2||G.need<=3?1.4:1)+wantBreak(S,G,null)*W.brkN*.6; }
    if(has[id]) return .15; return (r[c.brk].length?.3:1)*(W.brk+W.brkN*wantBreak(S,G,c.brk)); }
  switch(id){
    case 'penny': return has.penny||has.carniv||has.panto?0:W.penny; case 'carniv': return has.penny||has.carniv||has.panto?0:W.carniv; case 'panto': return has.penny||has.carniv||has.panto?0:W.panto;
    case 'dock': return has.dock?.1:W.dock; case 'dzmz': return W.mem*(1+memPress(S)); case 't400': return W.mem*(.8+memPress(S));
    case 'leech': return W.leech*(has.leech?.6:1); case 'conduit': return W.conduit*(has.conduit?.6:1); case 'ferment': return W.ferm;
    case 'redteam': return W.red; case 'telework': return W.tele*(has.telework?.55:1); case 'smart': return W.smart*(has.smart?.4:1); case 'plastic': return has.plastic?.1:W.plast;
    case 'cookbook': { let n=0; for(const u of hand) if(card(u).virus) n++; return has.cookbook?.1:W.cook*(.7+n); }
    case 'azimat': return has.azimat?.2:W.azi; case 'drone': return W.dro*(has.drone?.75:1); case 'dragon': return has.dragon?.1:r.all.length?W.dragon:W.dragon*.5; case 'hustle': return W.hus*(has.hustle?.85:1); }
  return 1; }
function memPress(S){ let m=SG.memUsed(S)-SG.memMax(S); for(const u of S.B.hand){ const c=card(u); if(c.k==='prog') m+=c.mem; } return Math.max(0,Math.min(2,m)); }
function hostVal(S,G,id,I,k){ const kn=I.rez||known(S,I.u), s=isC(k)?(k==='R'?.9:k==='H'?.75:.15):S.sites[+k].root?1:.6; if(id==='chroma') return chromaV(S,G,I,k,kn,s); if(!kn) return id==='botulus'?WB.bot*.55*s:.6; const c=card(I.u);
  plan(G,c,strAt(c,I,isC(k),lone(S,k)),0,G.cr,G.h,1,0,14,I.u); const pain=qP<.3?1.4:Math.min(1.3,qK/6);
  if(id==='botulus') return G.r.bot&&G.r.bot[I.u]?.3:WB.bot*(.25+pain)*s*(c.id==='bran'||c.id==='pharos'?.8:1); return I.rez?WB.tranq*(.2+pain)*s*Math.min(1.3,c.rez/4):.4; }
// Chromatophores: how much easier the firewall gets when every breaker works on it
function chromaV(S,G,I,k,kn,s){ if(SG.chromaOn(S,I.u)||!G.r.all.length) return .1; if(!kn) return (G.r.wall.length?0:.6)+(G.r.lock.length?0:.6)+(G.r.hunter.length?0:.6); const c=card(I.u), str=strAt(c,I,isC(k),lone(S,k)), V=16, was=G.r.chr;
  const a=Math.max(0,plan(G,c,str,0,G.cr,G.h,1,0,V,null)); G.r.chr={[I.u]:1}; const b=Math.max(0,plan(G,c,str,0,G.cr,G.h,1,0,V,I.u)); G.r.chr=was; return .2+(b-a)*WB.chroma*s; }
function keepB(S,G,u){ const id=cid(u), c=C[id]; let v;
  if(c.k!=='event'){ v=c.troj?2.2:needB(S,G,id)*.8+(c.brk&&!G.r.has[id]?1.2:0); if(G.cr<c.cost-3) v*=.8; }
  else v={gamble:G.cr<3?2.6:3.6,comm:2.6,vrcat:2.4,tread:2.2,overclock:2.6,jailb:2.9,wildcat:3,favor:G.r.wall.length&&G.r.lock.length&&G.r.hunter.length?.6:3.2,ritual:2.7,scrounge:S.B.heap.some(x=>card(x).k==='prog')?2.4:1.2}[id];
  let n=0; for(const x of S.B.hand) if(cid(x)===id) n++; return n>1?v-.8:v; }

function scoreB(S,L){
  const W=WB, G=ctxB(S), b=S.B, cl=S.clicks, h=G.h, cr=G.cr, cv=G.cv, r=G.r, miss=(r.wall.length?0:1)+(r.lock.length?0:1)+(r.hunter.length?0:1), hm=SG.handMax(S,'B'), over=n=>{ const x=h+n-(cl-1)-hm; return x>0?Math.max(0,x*W.drawFull-(b.id==='magd'?W.magd:0)):0; };
  const noBrk=miss&&!b.hand.some(u=>card(u).brk); const danger=S.set==='s'||S.set==='sc'?2:G.e?(G.U.B.hurt>7?4:G.U.B.hurt>1?3:1):3, low=n=>n<danger?(danger-n)*W.drawLow:0, memo={}, room=SG.memMax(S)-SG.memUsed(S);
  const gv=n=>{ let v=0,c=cr; while(n-->0){ v+=c<W.lo?W.crLo:c>W.hi?W.crHi:1.35; c++; } return v*W.eco; }, sp=n=>{ let v=0,c=cr; while(n-->0){ c--; v+=c<W.lo?W.crLo:c>W.hi?W.crHi:1.35; } return v; };   // worth of gaining or spending n credits
  for(const a of L){ let v=-50; const id=a.u!=null?cid(a.u):null, mk=id&&(a.t==='install'||a.t==='event')?a.t+id+(a.k||'')+(a.to?a.to+a.p:''):null; if(mk&&memo[mk]!=null){ a.v=memo[mk]; continue; }
    switch(a.t){
      case 'credit': v=gv(1); break;
      case 'end': v=-40; break;
      case 'draw': { const n=r.has.plastic&&!S.flags.dr?2:1; v=n*(W.draw+(noBrk?W.drawB:0))+low(h)-over(n); break; }
      case 'untag': v=W.untag*(b.tags===1?1.3:.9)+(h<=4?1:0)-sp(2); break;
      case 'install': { const c=C[id], p=SG.priceB(S,a.u); if(c.troj){ const I=SG.iceOf(S,a.to)[+a.p]; v=hostVal(S,G,id,I,a.to); } else v=needB(S,G,id);
        v-=sp(p)*.6; if(c.k==='prog'&&c.mem>room) v-=c.brk&&!r[c.brk]?.length?1.5:4; if(cr-p<2&&c.brk) v-=.6; v-=h<=danger-1?.6:0; break; }
      case 'event': { const c=C[id];
        if(c.run) v=runV(S,G,a.k,cr-c.cost+(c.oc||0),{more:c.more||0,tax:c.tax||0,drw:c.drw,ev:1})-c.cost*cv-W.evC;
        else if(id==='gamble') v=gv(4)+.4; else if(id==='comm') v=gv(4)-(cl>1?W.ck:0)+.3; else if(id==='vrcat') v=4*W.draw*.9+(noBrk?W.drawB*2:0)+low(h)*1.5-sp(1)-(cl>1?W.ck:0)-over(cl>1?4:3); else if(id==='wildcat') v=Math.min(gv(6)-sp(2)+1.5,4*W.draw-over(3)-sp(2)+2); else if(id==='favor') v=miss?W.favor*(1+.4*miss)-(noBrk?0:1.5)+(S.flags.ok?.8:0):.2;
        else if(id==='ritual'){ const n=Math.min(cl-1,b.deck.length); v=n*(W.draw+(noBrk?W.drawB:0))+low(h-1)-over(n-1); } else if(id==='scrounge'){ const s=scrBest(S,G); v=s.u==null?-4:s.v-sp(1)-W.ck+W.scr; }
        break; }
      case 'run': v=runV(S,G,a.k,cr,NOO); break;
      case 'use': { const x=b.rig.find(y=>y.u===a.u);
        if(id==='penny') v=gv(x.cred+1); else if(id==='telework') v=gv(Math.min(3,x.cred))+.4; else if(id==='smart') v=x.cred?1.4-x.cred*.25:2.6; else if(id==='ferment') v=gv(2*x.vir)-W.feG*Math.max(0,5-x.vir)-1; else if(id==='redteam') v=runV(S,G,a.k,cr,{more:0,red:x}); else if(id==='conduit') v=runV(S,G,'R',cr,{more:x.vir}); break; }
    }
    a.v=v; if(mk) memo[mk]=v; }
  return L; }

// what a program or piece of gear is worth when it goes straight into play, after its price. Trojans: on their best firewall
function putV(S,G,u){ const id=cid(u), c=C[id], p=SG.priceB(S,u); let v=0; if(c.troj){ for(const x of SG.allIce(S)) v=Math.max(v,hostVal(S,G,id,x.I,x.k)); } else v=needB(S,G,id); return v-p*G.cv*.6-(c.k==='prog'&&c.mem>SG.memMax(S)-SG.memUsed(S)?(c.brk&&!G.r[c.brk]?.length?1.5:4):0); }
function scrBest(S,G){ let b={u:null,v:-9}; const cost=S.B.cred-1; for(const u of S.B.heap){ const c=card(u); if(c.k!=='prog'||SG.priceB(S,u)>cost||SG.ghostInstallOK(S,u)) continue; const v=putV(S,G,u); if(v>b.v) b={u,v}; } return b; }

// what is still to come on this run, after the firewall in front: used when deciding what to cut
function rest(S,G,cr,h,cl,V,Vh){ const R=S.run; path(S,G,R.k,R.pos-1,cr,h,cl,Math.max(V,6),R.tax,null); let v=V; if(wTrapV&&h<G.h&&wDmgV>h) v-=wTrapV*G.death*.8; return Math.max(0,rP*v-rK); }
let wTrapV=0, wDmgV=0;
function runWorth(S,G){ const R=S.run, x=R.con!=null&&S.B.rig.find(y=>y.u===R.con), red=R.red!=null&&S.B.rig.find(y=>y.u===R.red); const V=R.lockd?1:worth(S,G,R.k,R.more+(x?x.vir:0),G.h)+perks(S,G,R.k,{more:R.more,red,drw:R.drw})+(G.e&&R.k==='R'&&!R.dro?droV(S,G,R.more):0); wTrapV=wTrap; wDmgV=wDmg; return V; }
function encV(S,G,c,mask,cr,h,cl,V,weak){ const p=EFF[c.id][mask]; eff(G,p,cr,h); const H=eH+eL*G.cv, P=eP; if(P<=0) return -H; return P*rest(S,G,cr-eL,h-eD,cl,V)-H; }
function scoreEnc(S,L){
  const G=ctxB(S), R=S.run, I=SG.iceOf(S,R.k)[R.pos-1], c=card(I.u), V=runWorth(S,G), cr=SG.avail(S), h=G.h, cl=S.clicks, cv=G.cv, memo={}; G.r.leech=Math.max(0,G.r.leech);
  const kept=(bu,f)=>{ const b=G.e&&bu===G.r.dr&&G.r.all.find(x=>x.u===bu); if(!b) return f(); const n=Math.max(0,Math.ceil((SG.iceStr(S,I,R.k)-b.s)/b.inc)*b.inc); b.s+=n; const v=f(); b.s-=n; return v; };      // GAMEDRAGON Pro keeps the strength for what comes next
  const go=(mask,pay,k)=>{ const key=mask*1000+pay*10+k; if(memo[key]==null) memo[key]=encV(S,G,c,mask,cr-pay,h,cl-k,V); return memo[key]-pay*cv-k*G.ck; };
  const br=(mask,weak)=>{ let b=go(mask,0,0); for(const a of L) if(a.t==='brk'){ const n=bits(a.m&~mask); if((a.m&mask)||!n) continue; let q=SG.breakCost(S,a.u,I.u,n); if(weak) q=Math.max(0,q-lessFor(S,a.u,I,R,weak)); const v=G.e&&a.u===G.r.dr?kept(a.u,()=>encV(S,G,c,mask|a.m,cr-q,h,cl,V))-q*cv:go(mask|a.m,q,0)-(cid(a.u)==='mayfly'&&!R.may.includes(a.u)?WB.mayU:0); if(v>b) b=v; } return b; };
  for(const a of L){
    if(a.t==='fire') a.v=go(R.cut,0,0);
    else if(a.t==='brk'&&G.e&&a.u===G.r.dr){ const q=SG.breakCost(S,a.u,I.u,bits(a.m)); a.v=kept(a.u,()=>encV(S,G,c,R.cut|a.m,cr-q,h,cl,V))-q*cv; }
    else if(a.t==='brk') a.v=go(R.cut|a.m,SG.breakCost(S,a.u,I.u,bits(a.m)),0)-(cid(a.u)==='mayfly'&&!R.may.includes(a.u)?WB.mayU:0)-(G.r.leech?0:0);
    else if(a.t==='cut'){ const one=a.u==null?G.ck:WB.botU; let m=R.cut|1<<a.i, left=a.u==null?cl-1:S.B.rig.find(x=>x.u===a.u).vir-1, best=br(m,0)-one, sum=one; for(let i=0;i<c.subs.length&&left>0;i++) if(!(m&(1<<i))){ m|=1<<i; left--; sum+=one; best=Math.max(best,go(m,0,0)-sum); } a.v=best-.01*a.i; }
    else a.v=-99; }
  // Leech: worth it when the counters make a break cheaper
  const w=L.find(a=>a.t==='weak'); if(w){ let best=null; for(const a of L) if(a.t!=='weak'&&(!best||a.v>best.v)) best=a; if(best&&best.t==='brk'){ for(let n=1;n<=Math.min(4,G.r.leech);n++){ const s=lessFor(S,best.u,I,R,n); if(s>0&&s*cv>n*WB.leU){ w.v=best.v+.5; break; } } }
    else if(best){ for(const bu of SG.breakers(S,I.u)){ const n=c.subs.length-bits(R.cut), q=SG.breakCost(S,bu,I.u,n), s=lessFor(S,bu,I,R,Math.min(6,G.r.leech)); if(q>cr&&q-s<=cr){ const v=go((1<<c.subs.length)-1,q-s,0)-WB.leU*2; if(v>best.v) w.v=v; } } } }
  return L; }
// how many credits n Leech counters save when this breaker meets this firewall
function lessFor(S,bu,I,R,n){ const b=card(bu), str=SG.iceStr(S,I,R.k), bs=SG.bStr(S,bu), inc=b.boost[1]==='n'?Math.max(1,SG.nBrk(S)):b.boost[1], f=x=>Math.ceil(Math.max(0,x)/inc)*b.boost[0]; return f(str-bs)-f(Math.max(0,str-n)-bs); }

function scoreBP(S,L){
  const pd=S.pend[0], b=S.B, R=S.run;
  if(pd.k==='enc') return scoreEnc(S,L);
  const G=ctxB(S), W=WB, cv=G.cv, O=a=>SG.opts(S,pd)[a.i], set=f=>{ const o=SG.opts(S,pd); for(const a of L) a.v=f(o[a.i]); return L; };
  switch(pd.k){
    case 'disc': { const m=b.id==='magd'&&!(pd.us||[]).some(u=>/prog|gear/.test(card(u).k)&&putV(S,G,u)>1); for(const a of L){ a.v=-keepB(S,G,a.u); if(m&&/prog|gear/.test(card(a.u).k)&&!SG.ghostInstallOK(S,a.u)){ const q=putV(S,G,a.u); if(q>1) a.v=q; } } return L; }      // Magdalene puts one of them straight into play
    case 'jack': { const V=runWorth(S,G); path(S,G,R.k,R.pos,SG.avail(S),G.h,S.clicks,Math.max(V,6),R.tax,null); const v=rP*V-rK; for(const a of L) a.v=a.t==='go'?v+.2:0; return L; }
    case 'acc': { const u=R.acc[R.ai], id=cid(u), l=SG.loc(S,u), r=l.z==='root'?l.o:null; for(const a of L){ a.v=a.t==='take'?1000:0; if(a.t==='trash') a.v=G.e?trashVal(S,r,id,l.k)-(n=>{ const oc=Math.min(R.oc||0,n); return oc*.4+Math.max(0,n-oc-G.azi); })(SG.trashCost(S,u))*cv+(b.id==='loup'&&!S.flags.loup?W.loup:0)+(G.azi?.1:0):trashVal(S,r,id,l.k)-C[id].trash*cv; else if(a.t==='carn'){ let k=b.hand.map(x=>keepB(S,G,x)).sort((x,y)=>x-y); a.v=trashVal(S,r,id,l.k)+(l.z==='ice'?0:C[id].k==='op'?1:0)-(k[0]+k[1])*.8-(G.h<=3?4:1); } } return L; }
    case 'who': return set(o=>({loup:1,zah:1.2,tao:.6}[o.id]));
    case 'mull': { let brk=0,eco=0,dr=0; for(const u of b.hand){ const c=card(u), id=c.id; if(c.brk) brk++; if(['gamble','comm','telework','smart','redteam','wildcat','ferment','penny'].includes(id)) eco++; if(['vrcat','plastic','favor'].includes(id)) dr++; } const good=eco*1.3+Math.min(2,brk)*.8+dr*.8; return set(o=>o.id==='keep'?good:2.3); }
    case 'tao': case 'tao2': { const im=k=>isC(k)?(k==='R'?.9:k==='H'?.8:.1):S.sites[+k].root&&!S.sites[+k].root.rez?1.3:.4, all=SG.allIce(S).map(x=>({u:x.I.u,w:im(x.k),d:hard(S,G,x)})); const gain=(x,y)=>(x.w-y.w)*(x.d-y.d);
      if(pd.k==='tao') return set(o=>{ if(o.no) return .5; const x=all.find(z=>z.u===o.u); let m=0; for(const y of all) if(y!==x) m=Math.max(m,gain(x,y)); return m; }); const x=all.find(z=>z.u===pd.u); return set(o=>o.no?.2:gain(x,all.find(z=>z.u===o.u))); }
    case 'pan': return set(o=>{ if(o.no) return .3; const c=card(o.u); if(c.troj){ let m=0; for(const x of SG.allIce(S)) m=Math.max(m,hostVal(S,G,c.id,x.I,x.k)); return m+1-SG.priceB(S,o.u)*cv*.6; } return needB(S,G,c.id)+1-SG.priceB(S,o.u)*cv*.6-(c.k==='prog'&&c.mem>SG.memMax(S)-SG.memUsed(S)?4:0); });
    case 'host': { const id=cid(pd.u), all=SG.allIce(S); return set(o=>{ const x=all.find(z=>z.I.u===o.u); return hostVal(S,G,id,x.I,x.k); }); }
    case 'trail': return set(o=>o.id==='pay'?-8*(b.cred>=16?.8:b.cred>=12?1:1.3):-(G.tagV+4+(G.h<4?2:0)));
    case 'fun': { const V=runWorth(S,G), c=card(SG.iceOf(S,R.k)[R.pos-1].u), str=SG.iceStr(S,SG.iceOf(S,R.k)[R.pos-1],R.k); plan(G,c,str,0,SG.avail(S),G.h,S.clicks,G.r.leech,Math.max(V,6),SG.iceOf(S,R.k)[R.pos-1].u); const v=qP?qP*rest(S,G,SG.avail(S)-qC,G.h,S.clicks,V)-(qK-G.tagV)-G.tagV:-5; return set(o=>o.id==='tag'?v:0); }
    case 'tagpay': return set(o=>o.id==='pay'?-4*cv:-G.tagV);
    case 'kar': { const V=runWorth(S,G), h=G.h, p=EFF.karuna[R.cut|1]; const v=p.dmg>h?-G.death:encV(S,G,C.karuna,R.cut|1,SG.avail(S),h,S.clicks,V); return set(o=>o.id==='stay'?v:0); }
    case 'mane': { const V=runWorth(S,G); return set(o=>o.id==='end'?0:o.id==='pay'?V-5*cv:V-2*G.ck); }
    case 'favor': return set(o=>o.no?-1:needB(S,G,cid(o.u))-(b.hand.some(u=>cid(u)===cid(o.u))?3:0));
    case 'favor2': return set(o=>o.id==='install'?2+(C[cid(pd.u)].mem>SG.memMax(S)-SG.memUsed(S)?-4:0):1);
    case 'zah': return set(o=>o.no?0:pd.n);
    case 'carn': return set(o=>-keepB(S,G,o.u));
    case 'mem': return set(o=>-keepRig(S,G,o.u)-(pd.dear&&card(o.u).brk?cv:0));
    case 'dro': { const v=G.val1+.35+G.xs, k=S.A.deck.length>1+R.more; return set(o=>o.no?W.droC*(G.need<=2||G.threat<=2?.3:1):k?v:-1); }
    case 'drag': { const now=b.rig.find(x=>x.u===pd.u).host; return set(o=>o.no?(now==null?0:dragV(S,G,now)+.05):dragV(S,G,o.u)+.1); }
    case 'scr': return set(o=>o.no?0:putV(S,G,o.u)+5);
    case 'scrB': return set(o=>o.no?0:b.deck.length<10?needB(S,G,cid(o.u))*.4-.2:-.2);
    case 'magd': return set(o=>o.no?0:putV(S,G,o.u)+.2);
  }
  return set(o=>o.no?.1:0); }
const hard = (S,G,x) => { if(!x.I.rez&&!known(S,x.I.u)) return 5; const c=card(x.I.u); plan(G,c,strAt(c,x.I,isC(x.k),lone(S,x.k)),0,9,4,1,0,40,x.I.u); return qP<.3?12:qK; };
// where GAMEDRAGON Pro helps most: the credits it saves on the firewalls that can be seen
function dragV(S,G,u){ const c=card(u), up=c.boost[1]==='n'?Math.max(1,G.r.nb):c.boost[1], own=c.str+(c.id==='echelon'?G.r.nb:0), f=x=>Math.ceil(Math.max(0,x)/up)*c.boost[0]; let v=.3*c.boost[0]/up;
  for(const x of SG.allIce(S)){ if(!x.I.rez&&!known(S,x.I.u)) continue; const i=card(x.I.u); if(i.t!==c.brk&&!SG.chromaOn(S,x.I.u)) continue; const s=strAt(i,x.I,isC(x.k),lone(S,x.k)); v+=(f(s-own)-f(s-own-1)+.15)*(x.k==='X'?.2:x.k==='R'?1:x.k==='H'?.9:S.sites[+x.k].root?1.1:.6); } return v; }
function keepRig(S,G,u){ const x=S.B.rig.find(y=>y.u===u), c=card(u); if(c.brk==='any') return G.r.wall.length&&G.r.lock.length&&G.r.hunter.length?.5:4; if(c.brk) return G.r[c.brk].length>1?1.5:9; return c.id==='conduit'?4+x.vir*2:c.id==='leech'?1.5+x.vir*.7:c.id==='ferment'?1+x.vir*2:c.id==='azimat'?2.2:c.id==='drone'?.6+x.pow*1.1:c.id==='chroma'?3:2+x.vir; }

// ---------- the Syndicate's side
function ctxA(S){
  const a=S.A, b=S.B, W=WA, r=rigOf(S), cr=a.cred, WIN=SG.winAt(S), h=b.hand.length, has={}; let hp=0, np=0, dp=0, bestP=0, bestR=0, inc=2;
  for(const u of a.hand){ const id=cid(u); has[id]=(has[id]||0)+1; if(PTS[u]){ hp+=PTS[u]; np++; } } for(const u of a.deck) dp+=PTS[u]; let xp=0; for(const u of a.arch) xp+=PTS[u];
  for(const x of b.rig){ const v=rigVal(S,r,x), id=cid(x.u); if(v>bestR) bestR=v; if(card(x.u).k==='prog'&&v>bestP) bestP=v; if(id==='telework') inc+=2; else if(id==='penny') inc+=x.cred; else if(id==='smart') inc+=x.cred?1:0; else if(id==='ferment') inc+=x.vir; else if(id==='conduit') r.con=Math.max(r.con,x.vir); else if(id==='hustle') inc+=1; }
  const s=has.seamless||0;
  const G={r,has,hp,np,xp,cr,need:WIN-a.pts,gneed:WIN-b.pts,WIN,h,gc:b.cred+inc,dR:a.deck.length?dp/a.deck.length:0,cvA:cr<W.lo?W.crLo:cr>W.hi?W.crHi:1.4,seam:s,
    cv:1.1,odd:.45,bestP,bestR,ck:1.5,tagV:3,bran:3,dmgV:1.4,dmgLo:2.4,death:40,mixes:{},Vm:20,my:0,all:true,find:W.find*Math.min(1.3,(h+2)/6),far:W.far,e:isE(S),core:0,azi:0,vir:0,xs:0,fnd:null};
  if(G.e){ const m=SG.handMax(S,'B'), left={wall:0,lock:0,hunter:0,any:0}; G.core=m<=0?40:4*(1+Math.max(0,5-m)*.5); G.azi=SG.aziCr(S); for(const x of b.rig) G.vir+=x.vir;
    for(const d of SG.deckById('B',b.dk).list){ const t=C[d[0]].brk; if(t) left[t]+=d[1]; } for(const u of b.heap){ const t=card(u).brk; if(t) left[t]--; }      // the deck list is open, so it's known when a kind of breaker is gone for good
    const f=n=>n>0||left.any>0?G.find:G.find*.35; G.fnd={wall:f(left.wall),lock:f(left.lock),hunter:f(left.hunter)}; }
  return G; }
// chance that the Ghost gets into this server in the coming turn, if there is something to want there
function pIn(S,G,k,crA,xc){ const st=isC(k)||k==='n'?null:S.sites[+k], keep=S.A.cred; S.A.cred=crA; path(S,G,k,k==='n'?0:SG.iceOf(S,k).length,G.gc,G.h,2,25,0,xc||null); S.A.cred=keep;
  const p=st?Math.min(.97,WA.run0+WA.runP*(st.root?st.root.prog:0)):k==='n'?Math.min(.95,WA.run0-WA.naked):.92; return p*rP*Math.max(.1,1-WA.det*rK/Math.max(5,G.gc)); }
const clicksFor = (left,s) => { let b=1e9, q=0; for(let i=0;i<=s;i++){ const n=i+Math.max(0,left-2*i); if(n<b){ b=n; q=i; } } cfS=q; return b; }; let cfS=0;   // actions needed for `left` more advances with s Seamless Launches
const bonusA = (S,G,id) => id==='offworld'?7*G.cvA*.9:id==='orbital'?(S.B.tags?(G.h<4?500:7):4):id==='luminal'?5:id==='law'?(S.B.rig.some(x=>card(x.u).k==='contact')?4:1):id==='sam'?4:id==='hub'?3:id==='serum'?2:3;
// what the n-th counter on a project that keeps extra advances is worth
function ctrV(S,G,id,n){ if(id==='bank') return S.A.deck.length?WA.ctrB*Math.pow(.85,n-1):0; let m=0; for(const u of S.A.arch){ const c=card(u); if(c.k!=='op') m=Math.max(m,c.pts?7:KEEP[c.id]); } return WA.ctrI*(.3+m*.2)*Math.pow(.8,n-1); }

function instA(S,G,X,u,k){      // what installing this card there is worth
  const W=WA, id=cid(u), c=C[id], nw=k==='n', st=nw||isC(k)?null:S.sites[+k], P0=X.P0, cr=G.cr, cv=G.cvA, cl=S.clicks; let v=0;
  if(c.k==='fw'){ const cost=nw?0:SG.iceOf(S,k).length, p0=nw?X.pN:P0[k]; let stake;
    if(k==='R') stake=X.loss(G.dR*(1.15+G.r.con))*W.stR; else if(k==='H') stake=X.loss(G.hp/Math.max(1,S.A.hand.length-1)*(G.r.has.dock?1.8:1.1))*W.stH+.4; else if(k==='X') stake=X.loss(G.xp)*W.stX;
    else if(st&&st.root) stake=PTS[st.root.u]?X.loss(PTS[st.root.u])*1.1:C[cid(st.root.u)].trap?.5:2.2; else stake=X.rk==null||X.rk===k?W.rem*W.vp*(G.np?1.15:.85):1.2;
    if(nw&&X.rk!=null&&P0[X.rk]<.6) stake*=.25; v=W.fwB-cost*cv-c.rez*W.rezc*(cr<c.rez?1.5:1); if(G.e){ if(id==='fly') v+=W.fly*G.vir; if(id==='scatter'&&!nw&&cost) v-=.6; } if(v+W.hor*stake*p0<.2) return v; v+=W.hor*stake*(p0-pIn(S,G,k,Math.max(0,cr-cost),c)); return nw?v-.3:v; }
  if(c.k==='upg'){ const val=isC(k)?(k==='X'?0:k==='R'?.75:.6):nw?.3:k===X.rk||(st.root&&PTS[st.root.u])?1.1:.35;
    if(id==='mercia') return SG.servers(S).some(q=>SG.upsOf(S,q).some(x=>cid(x.u)===id))?-1:W.merc*(.55+.2*Math.min(3,S.A.hand.filter(u=>card(u).k==='fw').length))-(nw?1:0)+(k===X.rk?.4:isC(k)?.2:0)-(cr<3?1:0);
    if(id==='mahkota'){ if(nw||SG.upsOf(S,k).some(x=>cid(x.u)===id)) return -1; const q=SG.iceOf(S,k), z=q.reduce((n,I)=>n+(I.rez?0:card(I.u).rez),0); return W.mahk*val*(z?Math.min(1.5,.6+z*.12):q.length?.45:.1)-.5; } if(id==='mala') return isC(k)?-3:W.mala*val; if(id==='amaze') return W.amaze*val*(isC(k)?.7:1)-.8*c.rez; for(const q of SG.servers(S)) if(SG.upsOf(S,q).some(x=>cid(x.u)===id)) return -1;
    return (id==='manegarm'?W.mane:W.void)*val*(nw?P0.new:Math.max(.3,P0[k]))-c.rez*.4*cv; }
  if(st&&st.root){ const r=st.root; if(PTS[r.u]) return -40; v=C[cid(r.u)].trap?-1.2-r.prog*2:cid(r.u)==='spin'?-1:cid(r.u)==='humres'?-7:cid(r.u)==='idio'?-3-r.prog*3*cv:r.rez?-1-r.cred*.7:-3; }
  const p=nw?X.pN:P0[k], slots=S.sites.length;
  if(c.pts){
    const cap=G.seam?4:3, adv=G.e?Math.max(0,Math.min(cl-1,c.req-cap)):Math.min(cl-1,Math.max(0,c.req-cap)), ok=c.req-adv<=cap&&cr+3>=c.req, q=ok?p:1-(1-p)*(1-p); if(1+c.req<=cl&&cr>=c.req) return v+450+X.val(c.pts);
    v+=X.val(c.pts)*(1-q)*W.sc+bonusA(S,G,id)*(1-q)*.5-X.loss(c.pts)*q*W.st-cv*1.4+W.hold*W.vp*c.pts*Math.min(1,P0.H*1.6/Math.max(2,S.A.hand.length))+(S.A.hand.length>=5?1.2:0)-(X.now?2:0)-(nw&&slots>=4?1.5:0); return ok?v:v-1.5; }
  let b=0; switch(id){ case 'nico': b=W.nico-(cr<2?1.5:0); break; case 'regolith': b=W.rego-(cr<2?1.5:0); break; case 'urtica': b=W.urtI+(G.h<=2?1.5:0); break; case 'spin': b=W.spinI-(S.A.deck.length<6?5:0)-(G.e?W.dk*Math.max(0,16-S.A.deck.length)/4:0)+(S.A.arch.some(x=>PTS[x])?3:0)-(SG.servers(S).some(q=>{ const s=SG.site(S,q); return s&&s.root&&cid(s.root.u)==='spin'; })?3:0); break; case 'clear': b=W.clrI+(G.h<=2?1.5:0); break;
    case 'humres': b=W.hum-(cr<1?2:0)-(S.A.deck.length<7?6:0); break; case 'idio': b=W.idioI+(S.A.id==='wey'?W.wey:0); break; }
  return v+b-(X.rkFree&&k===X.rk?W.slot*(id==='urtica'?.5:1):0)-(nw&&slots>=4?1.5:0)+(!nw&&!isC(k)&&k!==X.rk?.2:0)-(id==='nico'||id==='regolith'||id==='humres'?p*1.2:0); }

function prepA(S,G){ const W=WA, X={P0:{},rk:null,rkFree:false,now:null}; let rp=1;
  X.val=p=>p*W.vp+(p>=G.need?W.win:0); X.loss=p=>p*W.loss*(p>=G.gneed?W.lossE:1)*(G.gneed<=3?1.25:1);
  for(const k of SG.servers(S)) X.P0[k]=pIn(S,G,k,G.cr,null); X.pN=X.P0.new=pIn(S,G,'n',G.cr,null);
  S.sites.forEach((s,i)=>{ if((s.ice.length||s.ups.length)&&X.P0[i]<rp){ rp=X.P0[i]; X.rk=String(i); } }); X.rkFree=X.rk!=null&&(!S.sites[+X.rk].root||!PTS[S.sites[+X.rk].root.u]); return X; }
const isOld = (S,r) => r.t!==S.turn, DEAD = -500;       // DEAD: this would lose the game on the spot

function scoreA(S,L){
  const W=WA, G=ctxA(S), X=prepA(S,G), a=S.A, b=S.B, cl=S.clicks, cr=G.cr, cv=G.cvA, h=a.hand.length, has=G.has, P0=X.P0, memo={};
  // can something be scored this turn?
  let now=null; if(!S.flags.nos) S.sites.forEach((s,i)=>{ const r=s.root; if(!r||!PTS[r.u]) return; const c=card(r.u), left=c.req-r.prog; if(c.div&&left<=0) return; const sm=isOld(S,r)?G.seam:0, k=clicksFor(left,sm), use=cfS, pay=use+Math.max(0,left-2*use); if(k>cl) return; const v=X.val(c.pts)+bonusA(S,G,c.id)-pay+(G.e&&has.spike&&k<cl&&(S.flags.sc+c.pts)>G.h&&cr-pay>=3?600:0), short=Math.max(0,pay-cr); if(!now||v>now.v) now={i:String(i),left,k,use,pay,v,short,p:c.pts}; });
  if(now&&now.short&&now.k+Math.ceil(now.short/(has.plano&&cr<5?3:has.hedge&&cr>=5?4:1))>cl) now=null; X.now=now;
  const gv=n=>{ let v=0,c=cr; while(n-->0){ v+=c<W.lo?W.crLo:c>W.hi?W.crHi:1.4; c++; } return v; }, gainV=(g,cost)=>(now&&now.short&&cr>=cost?400+g:0)+gv(g-cost);
  const onSite=S.sites.some(s=>s.root&&PTS[s.root.u]), full=n=>{ const x=h+n-(cl-1)-(SG.handMax(S,'A')); return x>0?x*W.drawFull:0; }, sc=S.flags.sc;
  const low=G.e?W.dk*Math.max(0,16-a.deck.length)/8:0;              // drawing while Research runs low brings the end nearer
  if(G.e) X.use=!now&&a.deck.length>=5?(gv(4)+W.draw*3+W.humU)/3-(h>5?1:0)-low:-5;                      // Humanoid Resources, for each of its three actions
  for(const x of L){ let v=-50; const id=x.u!=null?cid(x.u):null, mk=x.t==='install'?id+x.to:null; if(mk&&memo[mk]!=null){ x.v=memo[mk]; continue; }
    switch(x.t){
      case 'credit': v=gainV(1,0); break;
      case 'end': v=-40; break;
      case 'draw': v=W.draw+(h<=2?W.drawLow*(3-h):0)+(!G.np&&!onSite?W.drawP*(X.rkFree?1.5:1):0)-full(1)-(a.deck.length<3?20:a.deck.length<6?3:0)-low; break;
      case 'adv': v=advA(S,G,X,x); break;
      case 'op': { const c=C[id];
        if(id==='kpi'){ v=kpiV(S,G,X,'diac',2)-gv(1); break; }
        if(id==='petty'){ v=a.arch.includes(x.u)?950:gainV(5,3)+W.petty*(has.hedge||has.subsidy||has.kpi?1.3:1); break; }      // from the Archive it costs no action at all
        if(id==='hedge'||id==='subsidy') v=gainV(c.gain,c.cost)+W.opB; else if(id==='hansei') v=gainV(10,5)+W.opB-(h>=5?.3:1.6); else if(id==='plano') v=x.m==='c'?gainV(3,0)+W.opB-.2:(x.m==='b'?gv(3):0)+W.draw*2.5+(h<=3?W.drawLow*2:0)-full(2)-.3-(a.deck.length<7?6:0)+(x.m!=='c'?(a.deck.length<3?DEAD:0)-low*2.5:0);
        else if(id==='seamless'){ if(x.p!=='r'){ v=-2; break; } const r=S.sites[+x.k].root, k=card(r.u), left=k.req-r.prog; if(G.e&&(k.div&&left<=1||k.id==='idio')){ v=k.div?(left<=0?ctrV(S,G,k.id,1-left)+ctrV(S,G,k.id,2-left):now&&now.i===x.k?500+now.v+2:-1)-cv:5*cv*.8-cv; break; } if(now&&now.i===x.k&&now.use) v=500+now.v+(now.k===cl?3:-3); else if(now) v=-3; else if(k.id==='clear') v=r.prog+2>b.hand.length?28:-1; else if(k.trap) v=-1.5; else v=left>=5?W.seam:left===4&&cl===1?W.seam*.8:-1.5; }
        else if(id==='trail'){ const pays=b.cred>=8; v=(pays?W.trail*3+(b.cred<14?2:0):W.tag+1.5+(has.orbital?2:0)+(b.rig.some(y=>card(y.u).k==='contact')?1.5:0))-gv(1)*3.2; if(G.e&&!b.tags&&!pays&&G.h<4&&S.sites.some(s=>s.root&&cid(s.root.u)==='orbital'&&clicksFor(4-s.root.prog,isOld(S,s.root)?G.seam:0)<cl&&cr>=8-s.root.prog)) v+=400; }
        else if(id==='retrib'){ const y=b.rig.find(z=>z.u===x.x); v=rigVal(S,G.r,y)*.75*(W.retr/3.5)-gv(1)-.5; }
        else if(id==='sprint') v=W.draw*1.3+(!G.np&&!onSite?1:0)+(h<=2?1:0)+(G.np>=3?1.5:0)-(a.deck.length<7?1:0)+(a.deck.length<3?DEAD:0);
        else if(id==='spike') v=sc>b.hand.length?5000:sc>=2?W.spike*sc*(b.hand.length-sc<=1?1.6:1)-gv(1)*2:-3;
        break; }
      case 'trashc': { const y=b.rig.find(z=>z.u===x.u); v=rigVal(S,G.r,y)*(1+W.tc)*.75-2*cv; break; }
      case 'purge': { let n=0; for(const y of b.rig){ const q=cid(y.u); n+=y.vir*(q==='conduit'?2.6:q==='leech'?.8:q==='ferment'?1.7:q==='botulus'?1.3:.8); } v=n-W.purge; break; }
      case 'rez': { if(x.p!=='r'){ v=-60; break; } const q=cid(S.sites[+x.k].root.u); if(q==='humres'){ v=cl===3?X.use-.3:-1; break; } v=q==='spin'?(h<=4&&a.deck.length>8?W.rezN+(h<=2?2:0):-1):q==='regolith'?(now&&cr-2<now.pay?-5:cl>=1&&!now?3+(cr<6?2:0):-1):q==='clear'?-1:-1; break; }
      case 'use': { const r=S.sites.find(s=>s.root&&s.root.u===x.u).root; if(id==='regolith') v=gainV(Math.min(3,r.cred),0)+.3; else if(id==='humres') v=X.use; else if(id==='spin'){ let n=0; for(const u of a.arch) if(PTS[u]) n+=PTS[u]; v=n?2+n*2.2:a.deck.length<6?3:-2; } break; }
      case 'install': v=instA(S,G,X,x.u,x.to); break;
      case 'arm': v=-60; break; }
    x.v=v; if(mk) memo[mk]=v; }
  return L; }

// one advance on the card in a site, or on a firewall
function advA(S,G,X,x){
  const W=WA, b=S.B, cl=S.clicks, cr=G.cr, cv=G.cvA, P0=X.P0, now=X.now, wey=G.e&&S.A.id==='wey'; let v;
  if(x.p!=null){ const I=SG.iceOf(S,x.s)[+x.p]; if(G.e) return (I.prog<3?W.adf*(I.prog===2?2:1)*(x.s==='X'?.3:1):.1)+cv*(wey&&!I.prog?1:-1); return I.prog<3&&cr>12?1:-1; } const s=S.sites[+x.s], r=s.root, c=card(r.u), left=c.req-r.prog;
  if(c.id==='urtica'){ const d=2+r.prog; return (known(S,r.u)?-2:r.prog>=3?-.5:W.urtA*(1+(d+1>b.hand.length?.7:0))-(cr<4?1:0)-r.prog*.4-(now?3:0)); }
  if(c.id==='clear') return r.prog+1>b.hand.length?30:W.clrA-(cr<4?1:0)+r.prog*.2;
  if(c.id==='idio') return cv*(3*W.idioA*(1-P0[x.s]*.5)-1)+1+(wey&&!r.prog?2*cv:0);
  if(c.div&&left<=0) return ctrV(S,G,c.id,1-left)-cv;
  if(now&&now.i===x.s) return now.short&&cr<1?0:500+now.v+(now.k<cl?1:0)-(now.use&&now.k===cl?5:0);
  const nx=left-3-(G.seam&&(isOld(S,r)||true)?1:0), P=P0[x.s];
  if(left<=0) v=-9; else if(nx>0&&nx<=cl) v=W.advN*(c.pts/2)*(1-P*.6)-cv+(c.pts>=G.need?5:0); else if(nx>0) v=W.advL*(1-P*.7)-cv*.3; else v=W.advO*(1-P)-(cr<left?1:0); if(cr<left-1&&nx<=0) v-=.8; return wey&&!r.prog?v+cv*1.4:v; }
// an advance that costs nothing (Key Performance Indicators, Syailendra): what it's worth on this card
function padvV(S,G,X,u){ const l=SG.loc(S,u), c=card(u), o=l.o, mine=S.cur==='A', W=WA, P=X.P0[l.k]; if(l.z==='ice') return o.prog<3?W.adf*(o.prog===2?2:1)*(l.k==='X'?.3:1):.1;
  if(c.id==='idio') return 3*G.cvA*W.idioA*(1-P*.5)+1; if(c.id==='clear') return o.prog+1>S.B.hand.length?30:W.clrA+1; if(c.trap) return known(S,u)||o.prog>=3?.1:W.urtA*.6;
  const left=c.req-o.prog-1; if(left<0) return ctrV(S,G,c.id,-left)*(mine?1:1-P); if(mine&&!S.flags.nos&&clicksFor(left,isOld(S,o)?G.seam:0)<=S.clicks&&G.cr>=left) return 300+X.val(c.pts);
  return left===0?X.val(c.pts)*(1-P):left===3&&!G.seam||left===4&&G.seam?W.advN*(c.pts/2)*(1-P*.6):(W.advO+G.cvA*.6)*(1-P*.7); }
// the halves of Key Performance Indicators; kpiV adds up the best n of them
function kpiH(S,G,X){ const cr=G.cr, o={cred:2*(cr<WA.lo?WA.crLo:cr>WA.hi?WA.crHi:1.4)+(X.now&&X.now.short?300:0), draw:S.A.deck.length?WA.kpiD+(G.np?0:.5):-9, adv:-1, ice:-1};
  for(const u of SG.advable(S)) o.adv=Math.max(o.adv,padvV(S,G,X,u)); for(const u of S.A.hand) if(card(u).k==='fw') for(const k of SG.freePlaces(S,u)) o.ice=Math.max(o.ice,freeV(S,G,X,u,k)); return o; }
function kpiV(S,G,X,left,n){ const o=kpiH(S,G,X), l=[left.includes('d')?o.draw:-9,left.includes('i')?o.ice:-9,left.includes('a')?o.adv:-9,o.cred].sort((x,y)=>y-x); return l[0]+(n>1?l[1]:0); }
// installing without paying: as usual, plus the credits it saves
function freeV(S,G,X,u,k){ const n=card(u).k==='fw'?SG.installCost(S,u,k)||0:0; return instA(S,G,X,u,k)+n*G.cvA*.8; }
const bestFree = (S,G,X,u) => { let m=-9; for(const k of SG.freePlaces(S,u)) m=Math.max(m,freeV(S,G,X,u,k)); return m; };
// what a card in hand is worth: used to choose one from Research
function findV(S,G,X,u){ const c=card(u), cr=G.cr; let v=keepA(S,G,u); if(c.k==='op') return (c.id==='seamless'&&S.sites.some(s=>s.root&&PTS[s.root.u])?v+2:c.id==='hedge'&&cr>=5?v+1.5:c.id==='subsidy'&&cr>=10?v+3:v); if(c.pts) return (G.np?2:6)+(c.pts>=G.need?12:0)+(X.rkFree?2:0); return v; }

const KEEP = {humres:4.4,idio:2.7,mercia:3.2,mahkota:2,bumi:3.6,scatter:2.8,kess:3.1,fly:2.5,syail:3.3,kpi:4,petty:1.6,seamless:5,hedge:3.8,subsidy:3.6,hansei:3.2,plano:2.6,trail:1.6,retrib:1.4,sprint:1.9,spike:1.2,nico:5,regolith:4.6,urtica:3,spin:3,clear:2.6,manegarm:4,void:2.4,amaze:1.8,mala:1.5,bran:3.6,palisade:3.3,ping:2.7,pharos:3,diviner:3,white:3,funhouse:3.5,karuna:4,tithe:2.4,ansel:3.6,ballista:3.8};
function keepA(S,G,u){ const id=cid(u), c=C[id]; let n=0; for(const x of S.A.hand) if(cid(x)===id) n++; let v=c.pts?9+c.pts*1.2-(G.np>2?2:0):KEEP[id]; if(!c.pts&&n>1) v-=.9; if(c.k==='fw'&&c.rez>G.cr+4) v-=.6; if(id==='subsidy'&&G.cr>=7) v+=1; if(id==='hedge'&&G.cr<5) v-=.4; return v; }
function fwAt(S,G,c,k,at){ const ct=isC(k); if(c.rez>G.cr) return c.rez*.3; plan(G,c,strAt(c,null,ct),0,SG.avail(S),G.h,S.clicks,0,20,null); return 2+(1-qP)*10+Math.min(10,qK)*.8-c.rez*.35; }
function stakeA(S,G,X,k){ const st=isC(k)?null:S.sites[+k]; if(k==='R') return X.loss(G.dR*(1+S.run.more+(S.run.con!=null?G.r.con:0)))+1; if(k==='H') return X.loss(G.hp/Math.max(1,S.A.hand.length)*(1+S.run.more))+1; if(k==='X') return X.loss(G.xp); const r=st&&st.root; if(!r) return .5; const c=card(r.u); return c.pts?X.loss(c.pts)+r.prog*1.5:c.trap?-3-r.prog*2:c.id==='idio'?2+r.prog*4:c.id==='humres'?5:2.5; }

function scoreAP(S,L){
  const pd=S.pend[0], a=S.A, b=S.B, G=ctxA(S), X=prepA(S,G), R=S.run, set=f=>{ const o=SG.opts(S,pd); for(const x of L) x.v=f(o[x.i]); return L; }, cr=G.cr;
  const junk=u=>-keepA(S,G,u);
  switch(pd.k){
    case 'disc': for(const x of L) x.v=junk(x.u); return L;
    case 'who': return set(o=>({hb:1,jin:.9,nbn:/[bm]/.test(S.set)?1.1:.2,wey:.9}[o.id]));
    case 'mull': { let fw=0,eco=0,cheap=0; for(const u of a.hand){ const c=card(u); if(c.k==='fw'){ fw++; if(c.rez<=5) cheap++; } if(['hedge','nico','regolith','plano','hansei','subsidy','kpi','petty','humres'].includes(c.id)) eco++; } const good=Math.min(3,fw)*1.1+(cheap?.4:0)+Math.min(2,eco)*1.2-G.np*.7; return set(o=>o.id==='keep'?good:2); }
    case 'hub': return set(o=>o.no?0:a.deck.length<3?DEAD:a.deck.length<6?-1:a.hand.length>=6?-.2:1);
    case 'sam': return set(o=>{ if(o.no) return -1; const x=SG.findIce(S,o.u), c=card(o.u); return c.rez*1.1+(x.k==='R'||x.k==='H'?1:x.k==='X'?0:1.5)+(c.id==='ping'?-1:0); });
    case 'serT': return set(o=>o.no?0:PTS[o.u]&&(X.P0.H>.5&&G.hp>=3)?.5:-1);
    case 'serS': case 'spin': return set(o=>o.no?0:G.e&&cid(o.u)==='petty'?-2:PTS[o.u]?5+PTS[o.u]:['hedge','subsidy','seamless','nico','regolith','hansei','humres','kpi'].includes(cid(o.u))?a.deck.length<12?2:.8:a.deck.length<8?.6:-1);
    case 'hb': return set(o=>o.no?0:G.e&&cid(o.u)==='petty'?-1:PTS[o.u]?(X.P0.X>.6?1.5:-1):KEEP[cid(o.u)]*.5+(cid(o.u)==='hedge'&&cr>=5?1:0)+(cid(o.u)==='subsidy'&&cr>=10?1.5:0)-(a.hand.length>=6?2:0));
    case 'mala': return set(o=>o.no?0:keepA(S,G,o.u)+(cid(o.u)==='seamless'?1:cid(o.u)==='subsidy'&&cr>=10?2:0));
    case 'law': return set(o=>o.no?0:rigVal(S,G.r,b.rig.find(x=>x.u===o.u)));
    case 'nbn': return set(o=>o.id==='c2'?2*G.cvA:WA.draw*2-(a.hand.length>=5?2:0)-(a.deck.length<7?3:0)+(a.deck.length<3?DEAD:0));
    case 'wild': return set(o=>o.id==='c6'?-(b.cred<3?12:b.cred<8?9:7):-(b.hand.length<=1?11:b.hand.length<=3?8.5:6.5));
    case 'bran': return set(o=>o.no?0:fwAt(S,G,card(o.u),R.k,R.pos-1));
    case 'ant': return set(o=>rigVal(S,G.r,b.rig.find(x=>x.u===o.u)));
    case 'ani': return set(o=>{ if(o.no) return 0; let m=-9; for(const k of SG.places(S,o.u)) m=Math.max(m,k===R.k&&card(o.u).k!=='fw'?-5:instA(S,G,X,o.u,k)); return m; });
    case 'anis': return set(o=>o.k===R.k&&card(pd.u).k!=='fw'?-5:instA(S,G,X,pd.u,o.k));
    case 'bal': { const st=stakeA(S,G,X,R.k); path(S,G,R.k,R.pos-1,SG.avail(S),G.h,S.clicks,25,0,null); const e=st*rP; return set(o=>o.id==='end'?e:rigVal(S,G.r,b.rig.find(x=>x.u===o.u))*.9); }
    case 'void': return set(o=>o.no?0:stakeA(S,G,X,R.k)-5.5);
    case 'voidT': case 'hans': return set(o=>junk(o.u)-(PTS[o.u]?2:0));
    case 'sprint': return set(o=>PTS[o.u]?(G.np>=2||X.rk==null?-1.5:-7):junk(o.u));
    case 'clear': { const r=S.sites.find(s=>s.no===pd.no).root, d=r.prog; return set(o=>o.no?0:d>b.hand.length?999:d>=3&&b.hand.length-d<=1?1:-1); }
    // score now, or hold it for another counter: now, unless there are actions left that are best spent on it, or it's quite safe
    case 'score': { const i=S.sites.findIndex(s=>s.no===pd.no), r=S.sites[i].root, c=card(r.u), n=r.prog-c.req, P=X.P0[i], next=ctrV(S,G,c.id,n+1), v=X.val(c.pts); if(c.pts>=G.need) return set(o=>o.no?0:1000);
      return set(o=>o.no?(S.clicks>0?(cr>0?next-G.cvA-3:-3):(1-P)*(v+next*1.8)-X.loss(c.pts)*P-v-3):0); }
    case 'idio': { const r=S.sites.find(s=>s.no===pd.no).root, n=r.prog; return set(o=>o.no?0:3*n*G.cvA*.8+Math.min(2*n,b.cred)*.6-(n<2?3+2*G.cvA:n<3&&cr>8?3:1)); }
    case 'kpi': { const h=kpiH(S,G,X); return set(o=>h[o.id]); }
    case 'kpiS': return set(o=>PTS[o.u]?(G.np>=2||X.rk==null?-1.5:-7):junk(o.u));
    case 'kpiI': return set(o=>bestFree(S,G,X,o.u));
    case 'kpiP': case 'ingP': return set(o=>freeV(S,G,X,pd.x,o.k));
    case 'padv': return set(o=>o.no?0:padvV(S,G,X,o.u));
    case 'mer': { const m=SG.loc(S,pd.u).o; if(!m) return set(o=>o.no?0:-99); return set(o=>{ if(o.no) return m.rez?.3:1.3; let q=-9; for(const k of [...SG.servers(S),'n']){ const n=SG.installCost(S,o.u,k); if(n!=null&&Math.max(0,n-1)<=cr-(m.rez?0:2)) q=Math.max(q,instA(S,G,X,o.u,k)+(n?G.cvA:0)); } return q; }); }
    case 'merP': return set(o=>instA(S,G,X,pd.x,o.k)+(o.k!=='n'&&SG.installCost(S,pd.x,o.k)?G.cvA:0));
    case 'ing': return set(o=>o.no?.8:bestFree(S,G,X,o.u)-(PTS[o.u]&&X.rk==null?4:0));
    case 'otb': return set(o=>o.no?.5:Math.max(findV(S,G,X,o.u),card(o.u).k==='op'?-9:bestFree(S,G,X,o.u)+1.5));
    case 'otbP': return set(o=>o.id==='hand'?findV(S,G,X,pd.x):freeV(S,G,X,pd.x,o.k)+1.5);
    case 'humI': return set(o=>{ if(o.no) return .2; let m=-9; for(const k of SG.places(S,o.u)) m=Math.max(m,instA(S,G,X,o.u,k)); return m; });
    case 'humP': return set(o=>instA(S,G,X,pd.x,o.k));
    case 'humO': { const o=SG.opts(S,pd), z=o.filter(q=>!q.no).map(q=>Object.assign({t:'op'},q)), c=S.clicks; S.clicks=1; try { scoreA(S,z); } finally { S.clicks=c; } for(const x of L) x.v=o[x.i].no?.3:z[x.i].v; return L; }
    case 'sca': return set(o=>{ if(o.no) return .4; let m=-9; for(const k of SG.places(S,o.u)) m=Math.max(m,k===R.k&&card(o.u).k!=='fw'?-5:instA(S,G,X,o.u,k)); return m; });
    case 'bumi': return set(o=>o.no?0:rigVal(S,G.r,b.rig.find(x=>x.u===o.u)));
    case 'tprog': return set(o=>rigVal(S,G.r,b.rig.find(x=>x.u===o.u)));
  }
  return set(o=>o.no?.1:0); }

// ---------- scoring the current decision
function scored(S){ const L=SG.legal(S); if(L.length<2) { if(L[0]) L[0].v=0; return L; } return SG.actor(S)==='A' ? (S.pend.length?scoreAP(S,L):scoreA(S,L)) : S.pend.length?scoreBP(S,L):scoreB(S,L); }
function best(L){ let b=null; for(const a of L) if(!b||a.v>b.v) b=a; return b; }

// ---------- how good a position is for the Syndicate (chance to win, fitted on self-play; one set of weights for each side to move)
const VW = {H:16,A:[-.019,.1747,.3101,.454,-.329,-.1816,-.2035,.129,.07777,-.08445,-.02835,-.05736,.1828,.05078,-.02226,.05954,-.01996,.06867,.1024,-.2162,-.3844,.1275,.2324,.2604,.07983,.1091,.1122,.1853,.07697,.3934,.3013,-.7315,-.3362,.2193,-.4208,.08864,.4826,-.5396,.1125,.7291,-.3482,.009677,.1845,-1.212,-.2522,-5.542,2.364,-1.379,-.03312,-.4662,-.25,.232,-.2108,.09485,-.06744,-.1842,-1.036,.01948,-.1179,.06098,.1096,-.08809,1.022,.03087,.1074,-.05679,.1279,.07425,.4762,-.7309,1.576,1.428,.005103,-3.466,-.001616,1.064,.1791,-.4314,-.9155,.4583,-.6679,-.2113,-.1855,1.668,.8723,-.01242,-1.262,-.1415,-.1761,.5338,-.3845,.1515,.1654,-.4076,-.08843,-.2089,.03024,.007823,.0395,.01457,.04809,-.02553,-.1836,-.1315,.03345,-.1932,-.2334,-.3639,-.2707,-.1855,-.0002943,.07377,.07257,-.2538,.3298,.255,.061,.34,-.2945,.1514,.1562,.09128,.1296,.3484,-.05559,-.425,-.07736,-.7847,.1141,.2981,-.4376,.05785,2.929,-.01585,.7217,-.1119,-.07234,.1345,.954,-.139,.2226,-.07061,.2581,-.4996,.331,.1937,.03915,-.1627,-.0538,.288,-.008826,.0172,-.1507,-.1313,-.06946,.2144,.7344,2.238,1.026,-.1047,3.096,.08843,-.3274,-.1039,.2479,-.01006,.2044,.311,.6683,-.2496,.5756,-.02421,-.404,.4694,-.4843,.002142,-.001079,-.2342,.4584,-.0155,.1802,-.006632,-.01955,-.03885,-.02214,.02313,.1626,.08249,.03809,-.1918,.1192,.01369,.1021,.1497,.1685,-.3504,.06159,-.1792,-.1812,.6158,-.1515,.3323,.8089,.251,.8102,.182,.3987,.1346,-.1538,.05586,-1.07,.155,.02105,.5757,-.0506,.07024,-.5014,-.7124,-.3516,-3.089,1.731,-2.954,-2.36,-.1131,.182,3.542,.6668,-.2752,-.007419,-.01143,.541,-.3035,-.07194,-.1322,-.12,-.05511,4.734,-.002478,.1959,.07445,.05477,.0827,.8164,.5294,2.65,-.5818,.08938,.688,-.2465,1.096,-.08809,.56,.2379,.1311,.3146,-.1613,-.09969,.5332,.3321,.08798,1.902,-.1322,.1034,-.2331,-.2646,.353,-.07242,.2747,.4358,-.02444,-.1536,-.09492,-.05929,.09424,.02438,.03714,.03734,.1917,-.03878,.1176,-.1065,-.4554,-.3078,.1287,-.1536,-.5513,-.1348,-.004573,-.02444,-.02777,-.2238,-.2418,-.1239,-.3182,-.3266,.1317,-.1339,-.05009,-.9575,.3362,-.436,-.1715,.06306,-.1167,.1988,-.08891,1.254,-1.47,.08205,.1513,-.5426,-.002328,2.298,-.7892,-.3399,.1123,.148,-.7127,-.2077,-.3099,-.1057,-.05152,.1979,1.652,.06543,.07253,.1251,.004548,.04292,-1.433,-.7511,2.298,.4788,-.009967,2.28,-.1309,-.9212,-.2268,.5761,-.2238,-.2394,.1079,.7929,-.4941,-.2732,-.2845,-.05511,3.586,-.089,.1332,.6514,-.2701,-.1377,-.1808,.5553,-.1938,.3778,-.005186,.01866,.001036,.03335,-.01587,.01935,-.1679,-.08722,.03894,-.1981,.07382,.1073,-.1377,.08842,.07755,-.7578,.5771,.3556,-.01107,-.3238,-.1522,.3293,.1945,.0396,.2088,-.002843,-.1095,.08798,.3643,.7112,-.2024,.5523,-.1825,.1118,-.2889,.07915,-3.758,-.787,-.005351,-.2519,.1301,.2154,.422,.07213,-.05999,.03021,.2335,-.943,-.09191,-.1923,-.1928,-.08468,.103,1.514,.067,.03335,.02575,.1809,-.03509,-.8583,-1.177,3.148,.2241,-.006139,-1.042,-.2277,.5888,.00569,.5474,.006441,.8745,-.4142,.2743,.7107,.5455,-.474,-.4535,1.966,-.1349,.1756,-.2669,-.04261,-.4757,-.1008,.3679,.1393,.4409,-.1197,-.08286,-.0241,.1366,.008435,-.01156,-.02003,-.02775,.02506,.003542,-.00269,-.2024,.448,.1275,-.1093,.5464,.4117,-.1212,.2155,.5833,.4913,.03378,.04154,.04099,-.087,.1359,.05895,.9778,-.6252,1.605,.5011,-.6184,.0006243,.3034,.1461,-.1081,-.572,1.375,-.2829,.6425,-.08593,-.2415,1.682,.6178,-.05767,-.3105,.009724,.008607,.0294,-.01948,-.1298,-.4244,-.007012,1.398,-.03243,.1753,.1083,.02577,.01049,.1016,2.319,.398,1.107,.1198,-3.948,-.1754,.3512,.03456,.5145,-.2258,.2672,.2222,-.7212,.5634,1.825,-.2145,-.0505,-2.265,.1733,.1243,.001439,.6389,.05863,.02036,-.3846,-.07885,-.2811,.2088,-.03302,-.007274,.05465,.08143,.07497,.00561,-.1008,-.02467,-.03278,-.08219,-.2585,.8649,-.09015,-.2048,-.2949,.1117,.9345,.3256,-.1021,-.4071,.2876,.2901,-.19,.1568,-.007033,-.01545,-.9673,.346,.7789,-.2136,.9726,-.2279,-.3798,-.426,.005856,-4.326,-1.627,-.5869,-.7853,.2182,.1676,2.57,-.1772,-.1316,-.1872,.1904,-.05205,.05259,-.0707,.05389,-.007304,.1269,2.068,.04,-.143,-.0359,-.02227,-.02513,-.2162,-.3067,.514,-.1492,.1158,-1.89,-.4401,.1635,.1374,-.3073,.5801,-.2253,.272,.2577,.4185,-.7737,.2061,-.3868,-2.21,-.0616,.2547,.001439,-.2357,-.208,-.1387,.0617,.2778,.2012,-.03425,-.05343,-.03461,-.02583,.02989,-.04103,-.01116,.0985,.01682,.005087,.2273,.06955,.01577,.03678,.2357,.3764,.3205,.1033,.3477,.1676,-.07857,-.1876,.03715,-.007642,-.4093,.05477,.1463,-.848,1.224,.1368,.3691,1.451,-.06649,-.009244,-1.903,-.02981,-1.985,-1.051,-1.318,-.3027,-.06335,-.3051,1.016,-.8035,-.4565,.2414,-.1539,.1439,-.0166,-.1334,-.1041,-.1283,-.04887,1.872,.02235,.04658,.0732,.0216,.02673,.6841,1.666,2.436,.2247,-.01324,-2.402,-.3157,.103,-.07503,-.3007,.4344,-.3169,-.5484,-.5884,.3165,-.5818,.02601,.1633,.1745,-.1306,.1144,.159,.01047,.1243,-.2354,-.3315,.1786,-.2546,.06977,-.01055,-.03499,.01222,.04258,.000072,-.1923,.177,.002088,.003799,-.03317,.1533,-.4037,-.1389,.3052,.1148,-.1778,.3415,-.08271,.08779,.4017,.1533,.1047,-.4818,.3526,.2053,.08776,.1163,.9823,1.118,.185,.6904,.04698,-.1576,.001931,.01118,-1.962,-2.526,-.8791,.4106,-.04277,-.3197,2.708,.1439,.08323,-.3123,-.02116,-.6279,-.09516,.02284,.09709,-.07383,.0401,2.038,.01039,-.1015,.09358,-.0127,.04474,.09972,.227,1.394,.4357,-.08659,-.548,-.004039,1.378,.07945,-.3405,.6224,-.4937,.1768,.5901,-.0839,-.001768,1.411,.3395,-.3787,.0303,-.1643,-.1065,.246,.2274,.2425,-.9892,-.05232,.1976,.03425,.08925,.01133,-.1631,-.0354,-.03857,-.01188,-.01517,-.000232,.03245,.1777,-.2198,-.1138,.1598,.1392,.05416,-.1702,-.258,-.2884,-.589,.4117,.3964,-.2033,.02327,-.2705,-.2174,-.1129,.6786,1.468,-1.682,-.004015,-.8173,.07445,.03924,-.2233,.08092,3.002,-1.225,-.2972,.337,-.1343,.1305,.356,-.7817,.03105,.03034,-.3427,-.6922,.08496,.2656,-.003041,-.04678,-.1565,.546,-.1121,-.1272,-.2029,.2069,-.1069,.5489,-.5609,.698,-.5581,.1224,1.266,-.1404,-.5415,.07334,.2952,-.5238,-.417,-.05894,.2989,.1805,1.061,-.07983,-.4804,.2282,-.1425,-.07995,-.1094,.236,-.4438,.203,.064,-.4562,-.02826,-.02407,.02092,.06605,-.03708,-.03029,-.05039,.1279,-.003895,-.03948,.1191,.1251,.06569,.5345,.1556,-.01501,-.04203,.2672,.3031,-.245,-.07391,.4275,.2182,.3732,-.232,.13,.00389,-.186,.1686,-.2328,.6375,-.4813,1.684,-.006087,-.1302,.1281,.2066,.3115,-.3539,-.1238,-.0337,.238,-.2424,.78,-.0705,-.0902,-.005034,.1468,-.9656,-.0703,.1543,.1713,.01026,-.1493,-1.04,-.011,-.258,-.1949,.08471,.01518,-.6142,.01578,2.718,-.1055,.08149,1.434,.1465,.2669,.05648,-.01318,1.09,-.06052,-.09319,.407,.2957,.1857,-.5622,.7966,-3.527,-.1167,-.2565,-.1608,.2472,.04152,.0607,-.5031,-.3662,-.0493,.1342,.04981,.01883,-.03635,-.06137,-.0567,-.01146,.01947,-.04087,.1189,.2101,.2859,.2306,-.1044,-.04341,-.08166,-.3799,-.1262,-.2151,.3704,-.6221,-.42,-.07261,.006252,-.006178,-.0002993,-.1231,-.2718,-.2119,.6947,.09315,-.07719,.09177,.2356,.5187,-.1661,2.385,-.1444,.2711,.3855,.1699,.036,1.394,-.4442,.1586,.2622,-.1878,-.2643,-.01215,.04728,.0308,.01915,.1284,.082,-.165,-.1746,-.09306,-.3083,-.001795,.1137,1.634,.258,-1.126,.06402,1.792,.009915,.4832,-.02972,-.4124,-.2218,.09569,-.1497,-.5521,-.2837,1.092,-.3768,-.2226,.7772,-.0869,.1636,.7759,.1079,-.06635,-.07125,.02166,.2437,-.1139,.1897,.003122,-.01047,.05028,-.00186,.004323,-.01026,.08698,.02726,-.0208,-.146,.3467,.318,-.07226,-.2613,.05543,1.103,.2338,.1873,.1119,.8832,.01111,.4313,.3814,-.0695,.04504,-.3724,-.882,.2786,.4447,.02355,.1501,-.01015,-.7295,-.07722,-.04206,-2.317,.02817,-1.786,-1.034,.09652,-.07216,3.348,-.2503,.5765,-.104,-.08988,-.216,.01642,.01992,.0836,.0456,.004821,2.752,.002348,.07888,.09549,.04861,-.01748,-.3551,.2954,.36,.475,.06737,-1.768,-.2278,-.009791,.08641,-.2935,.378,-.09938,-.321,-.692,.1747,-1.185,.1449,-.5844,-1.311,.206,.407,-.7342,-.8308,-.4371,-.112,.1037,.181,.1181,-.106,-.06998,-.06481,-.1052,.03328,-.03582,.014,-.1077,-.1278,-.01108,-.2111,-.03751,-.1641,-.003173,.02501,-.1262,-.08229,.04822,.2036,.06595,-.0137,.3276,-.06619,-.06495,-.1024,-.06778,-.05729,.03833,.1543,.7362,-.5067,.8233,-.05354,-.2138,-.1493,-.05785,.8652,1.81,1.649,.6511,-.536,.25,2.158,-.109,-.08302,-.351,-.2932,.6717,.212,-.2624,-.11,-.02744,.05292,-.106,.09243,.1425,.1531,.1688,.06362,1.507,.5153,-2.912,-.1236,.06227,2.822,.1141,-.739,.01538,-.675,.3313,-.06765,-.2202,-1.011,-.08266,-1.816,.07323,-.2084,.2952,-.1887,-.2366,.2504,.3342,.334,.09006,.5711,-.03734,-.1808,.3881,.03172,.01284,-.06995,.07854,-.0002149,.1384,.1391,.06929,.007212,.03721,.2871,.09037,-.1536,.07784,-.1622,-.2795,.1867,-.4317,-.5043,-.2075,-1.58,-.2091,-.7346,-.2422,.1674,-.1859,-.4726,-.5697,-.177,.2232,.4185,.08147,.5865,.6248,-.1162,3.38,2.97,1.748,.2547,-.1715,.3099,.974,.02285,.1219,-.1908,.01419,-.6971,.1866,.1327,.07089,-.1824,.04405,.192,.1278,.1063,.2289,.0253,.02982,.7847,.3304,2.378,1.072,.08149,1.71,.1301,.4857,-.03793,.05188,.2275,.03641,.4644,-.407,.3682,.336,-.3043,-.2531,-3.364,-.2751,.1778,-.6691,.3583,-.159,-.1294,-.2455,-.08475,-.3391,.03425,.008218,-.03704,-.1232,-.03394,.06176,-.01194,.01606,.06782,-.001545,-.1299,-.2137,.2506,-.1406,.4869,-.2803,.2376,-.0008314,.2684,-.1088,.2011,-.3604,.1239,.2206,.14,.1359,-.1654,.2304,-1.704,.1836,.5011,-.6518,-.0142,-.2502,-.926,-.137,-1.256,-.6338,-1.817,-1.858,-.3959,-.198,2.004,-.1805,.2062,.1632,.3304,.4627,.09896,-.04348,-.08929,.5197,.02662,1.728,.06848,.06288,.0782,.09911,.009005,2.169,1.522,1.28,-.7703,-.1959,-3.414,-.2101,.9089,.05311,.1101,-.0632,-.1975,.2672,.1525,-.6318,.8798,-.03521,-.01122,2.436,-.2347,.3271,-.3746,-.3275,-.3287,-.2773,-.2755,-.2543,-.382,.2616,.3767,.3687,-.2816,-.2359,.4097,-.2724,-.0384],B:[.0232,.2104,-.0536,-.6591,-.0313,-.1099,.4398,-.06264,-.2988,-.06987,.001041,-.03436,-.0442,.02916,.03329,-.04205,.01371,-.08908,.09717,.03108,-.2705,.1292,.01168,.03664,-.6291,.3827,-.01954,.2043,-.3534,-.8348,.3436,-.007092,-.1994,.01519,-.1236,-.142,.0784,-.8371,.1086,-.3183,-1.491,-.5998,-.4154,-1.654,-.134,-.2567,.5546,.432,-.5585,-.199,.2855,-1.86,.1227,-.2752,-.2014,.3359,-.1463,.1311,-.2484,-.2372,.02704,.1427,1.55,.05796,.2376,.08593,.1267,.03296,.698,-.9912,1.758,.2447,-.0405,4.796,-.1807,.2605,-.2293,.1777,-.7399,.6485,-.3883,.5265,-.03801,.5827,-.2837,-.5016,2.627,-.2135,-.1769,.09317,.154,-.1803,.1902,-.7286,-.6099,-.119,-.07104,.08379,.07501,-.04841,-.02252,-.08686,.02974,-.151,-.08707,.03381,.1442,-.1194,.007673,-.02841,.04017,-.01199,.2024,.02432,-.2187,.1631,.306,-.04933,.1216,-.02675,.05405,.004788,-.2132,.2021,.08175,.4717,.02088,.2067,.1163,-.3116,-.2053,.0488,-.3069,-3.812,.1309,-.1833,.2954,-.1783,1.356,-.2467,-.1031,.1187,.1363,-.9033,.1117,.1628,.1918,.2254,-.01643,-.324,-.05139,-.2212,-.2611,-.218,-.01181,.4492,1.479,3.086,-.002497,-.03947,-.606,.2175,.4334,-.007587,.05704,.6477,-.1619,-.3313,.3213,-.1952,.5314,-.6012,-.03106,-.6526,-.1128,.1547,.2388,.7994,.1314,-.07922,.2396,-.1226,.1547,-.05382,-.1688,.02313,.04339,-.005447,.01397,.002956,.02158,.007578,-.04997,.1511,-.3358,.1206,.2758,-.2556,-.4004,.2475,.4627,.2203,.05349,-.3841,-.002667,.385,.1309,.001544,-.09532,.03521,.007404,.01504,-.4145,-.6534,.3997,.2809,.2323,.6898,-.2165,-2.347,1.206,.6311,.3906,-.3577,-.1819,-.45,-.3117,-.2119,-.2024,.2812,.3766,-.2807,-.3686,-.2677,.1435,.1513,.914,.09687,.06842,-.01648,.05666,-.01692,.7456,-.8922,.812,-.4338,.01005,-2.224,-.2291,.1494,-.06723,1.047,.3583,.4502,-.1008,.06329,.686,-.7905,-.7403,-.5032,1.603,-.0819,.1308,.2525,.7775,-.04194,-.155,.5103,.21,.2231,.05539,.01303,.039,.05732,.03417,.00492,.007842,.01233,.0607,-.04849,.0124,.03893,.3593,.07197,-.4051,.3904,.3842,.07587,.1497,.3397,.5751,.5449,.5684,.009726,.436,.08903,-.1548,-.3014,-.8116,1.68,.3126,-.2024,-.09006,.319,.87,.0795,.4928,1.173,-2.163,-.3484,-.2338,-.5278,1.162,.4328,.06316,-.1925,.07674,-.003279,-.1545,.07632,-.02262,.1121,-.07735,.99,-.08191,.02243,.0008828,-.02814,-.02724,-.425,.4487,.422,-.269,-.004146,-.404,-.345,.2759,.2923,.05761,.004831,.3068,.4417,.3638,.06127,.6004,.571,.01663,-.4652,-.2053,-.1729,.002158,.7506,.2113,.1228,-.0407,-.09261,.1526,.00959,-.02157,-.01765,-.1894,-.07884,-.05233,.0193,.02394,.002011,.01629,-.03048,-.2634,-.05286,.1451,-.02825,-.02031,-.2166,.04032,.141,-.3163,-.09744,-.3049,-.03073,.1316,-.07619,-.3943,-.14,-.2787,.05886,-1.714,-.3731,-.4391,-.1392,-.01068,.2902,.01526,.9155,-2.486,-.2223,.1479,.2982,.1764,1.012,-.1779,.1261,-.006492,.2007,-.3803,.003803,.1397,-.1476,.2128,-.2115,-.15,-.1877,-.03985,-.1917,.1252,-.09869,.2283,1.084,-.06,.7984,.1248,-.246,.1758,-.9332,.02086,.05216,-.3917,.4731,-.05695,.5518,-.2714,-.4562,.2809,-.07735,2.038,-.1849,.2924,-.7507,.1874,-.4008,-.1439,.9015,-.2916,-.2658,-.03503,.007787,-.01212,.05351,.01146,.009601,-.05097,.1209,-.01755,-.007405,-.02316,.3445,.01108,-.1405,.2278,.1656,.6672,.221,.05493,.1168,.5154,-.1582,-.3968,-.1369,.1627,.2578,-.06678,.52,-.4127,1.424,.1138,.2376,-.001405,-.7165,.5116,-.04099,-.07312,-.0581,-.2344,-.3764,-.1689,.02312,-1.598,.2471,-.01521,-.153,.06662,.4889,-.008162,-.136,-.2291,.2442,.04054,2.268,.1028,.05817,.114,.08651,-.05215,1.472,2.081,1.95,-.1142,.01276,-3.86,-.2465,.1205,.1983,-.007739,-.3333,-1.007,.4636,-.6686,.05961,.1813,-.1693,-.4098,-.168,-.2016,.06244,-.2629,-.156,-.236,-.1659,-.2133,-.4466,-.1868,-.01282,.009869,-.0724,.06104,.0548,-.05388,-.0009049,-.1835,-.02069,.1068,-.04319,-.2395,-.3346,.07327,.4166,.208,-.08402,-.1339,.3534,.2869,-.1665,-.2289,.1108,.6402,.02883,-.09143,.2285,1.071,.3578,.5349,.2393,-.3525,-.2875,.7504,-1.775,.02822,1.293,1.833,-1.013,.2736,-.08313,-.054,.57,.764,-.06781,-.3784,.05821,.8402,-.07485,-.02291,.04905,-.07383,.07571,2.028,.04748,.1092,-.01773,.1148,.05097,1.092,1.351,.562,.5855,-.07423,3.988,.1074,-.298,-.09252,.07882,-1.264,.2433,-.2585,-.6972,-.5163,1.519,.5486,.6693,-1.089,-.38,.183,-.5701,-.7882,.1696,-.2364,.05218,.4048,.3547,-.03807,-.1083,-.002207,-.172,-.07167,-.04242,-.03432,.1202,.04133,-.08957,-.07681,-.03974,.2383,-.2531,.4157,.4219,-.06911,-.7188,-.3477,.3518,.2574,.26,-.4032,-.381,-.2839,.0624,.1016,.06751,.5441,-.4671,.04176,.3293,.1761,-.1278,-.1229,-.1839,-1.144,-2.664,-.3446,.7527,-.1984,-.3045,.53,.06168,.5649,-.1044,-.3493,-.3311,.1771,-.03728,-.06145,.006711,.07001,1.906,.02061,.1655,.145,.1218,.0365,.8295,1.692,1.322,.4625,-.02009,-1.828,.2507,1.806,.133,-.07509,-.1159,.2278,.01035,-.1412,.04922,.649,-.04802,.7291,.2888,-.0659,.1085,.5086,-.3538,.1158,-.1049,-.1024,.0678,.0731,.07134,.0272,-.02691,-.03157,-.02992,-.009243,-.0105,.01331,.04621,.05396,.01136,-.2583,.159,.0313,.1804,-.4107,1.081,.4723,.4396,.3054,.4665,.7102,.3695,.5269,.03655,-.1987,.07562,-.9665,1.127,.1605,.2505,.2041,-.1199,-.3079,.08366,-.1251,.3107,-.2359,-2.129,-.4038,-.1459,-.4817,1.354,-.1547,-.1901,.06214,-.2059,-.1643,-.04767,-.07172,.001404,-.02092,.0424,1.378,.004043,.1501,.01538,.07561,.02746,-.5387,.7905,1.18,-.1074,-.03333,1.26,-.4316,.2678,-.1302,-.5019,.6385,.4118,-.7312,-.5417,.1776,-.2237,.3355,-.2447,.006518,-.0897,.1984,.4371,.1291,-.3184,-.1897,-.7621,-.3712,-.2359,.1141,-.01371,-.07569,.08185,.03424,.03449,-.07227,.05817,-.01844,.05357,-.1917,.4088,.2072,-.02034,.2625,.1882,-.00108,.2875,.5365,-.1448,-.5371,.2067,.2259,-.2747,.3544,-.03636,.005188,-1.654,3.132,-.1533,.6959,.1844,.2429,.1056,-.6525,-.2985,-.6946,-.2535,-.6122,.1251,-.1769,.006673,.826,.1234,-.2131,-.1339,-.0297,-.1393,-.01113,-.1886,-.007721,.367,-.1235,2.198,.05417,-.07619,.03789,.1404,.005302,.7102,1.623,1.542,1.278,.05797,-1.222,-.1532,.1154,.1231,-.3093,-.6304,.1958,-.6336,-.7504,.3682,-.06366,.3563,-.1653,-2.395,-.0474,-.2327,.1201,.0937,.2716,.08505,.1401,-.1717,-.2046,.1737,.04166,.04155,-.04477,.04231,-.02649,.04868,.07067,.04017,-.0671,-.04842,.1312,-.04774,-.2445,.1505,-.2288,-.5199,-.1409,-.2717,-.2995,-.3595,-1.087,-.5458,-.2761,-.3202,.1127,-.1209,-.2931,-.6704,-.4493,-.02623,-1.11,.3758,.01397,.491,-.01118,2.787,.5387,1.078,.185,-.06875,.325,.104,-.01991,.2286,-.3372,-.2322,-.7504,.2075,.2939,.2134,-.164,.09412,-.864,.0983,.1389,.1159,.08556,.01035,-1.157,.6012,3.634,.7859,.03309,3.872,.01498,.5441,-.1513,.02694,.1731,.00492,.5651,-.147,.08224,.6808,-.2345,-.2162,-.1146,.1906,.2692,.1705,.1672,-.04903,-.1644,-.3062,.4753,.2201,-.1771,-.1151,-.04679,.09294,.04075,-.02835,.07118,-.001136,-.01431,-.0001932,-.1693,-.2727,.2954,.3277,-.05474,.2165,-.01728,.3307,.3958,.1748,.3608,0,-.5961,-.5151,-.1678,-.1679,.1151,.6154,-.9104,2.134,.1916,.6218,.08381,.1233,.2349,.03656,.773,.6303,-.1866,.6956,-.2774,-.5452,2.26,-.8081,-.3388,-.1917,-.2386,-.9025,-.1611,.01204,.1004,-.2633,.0002191,2.362,-.03626,-.03477,.008755,.04738,.04623,-1.669,.3383,4.126,.3471,.08747,-1.37,.009621,.748,.1492,-.6996,.151,-.3572,-.2091,-.09542,.2339,-1.219,.9558,.2701,-1.961,.0107,.3049,-.2817,-.6925,-.5675,-.1553,.2393,.3989,.4913,.08396,-.03413,-.02605,.09917,.07702,.0001911,-.1224,.07586,-.04029,-.05731,-.2086,-.01602,-.6939,-.1271,-.1825,-.5007,.06393,.7739,-.03926,-.403,.2851,-.2671,-.006417,.09482,-.1655,.1842,-.1248,.01176,.5533,.6408,-.4746,1.75,-.283,-.6257,-1.183,.2673,-2.704,-.6285,.3942,-.1439,.4602,.4109,2.198,-1.017,.0583,-.04253,-.0933,-.07992,.1701,-.2659,-.06902,.04994,.1119,1.044,.09039,.005608,.07622,.1026,-.008107,1.445,.08852,-1.322,.3065,.1225,-8.146,-.07917,-.03619,-.1307,-.5388,.9734,.2595,-.2513,-.05842,.2351,-1.489,.02261,-.5309,.7141,-.3191,.07305,.1378,.008722,.04235,-.04428,-.3653,-.01719,-.2408,-.124,-.03169,-.01164,.01498,.07698,.09544,-.1224,.1998,.07176,-.06143,.03108,.07117,-.179,.01918,.06004,.04372,.7376,.1014,.2352,.2771,-.3102,-.05333,.2533,.06391,-.3037,-.04354,-.09725,-.848,.5978,.4454,.1063,.01286,-.01233,.07416,-1.337,-.2199,-.9939,.1743,-3.107,-1.52,-.1773,.1297,2.478,-.4145,.08851,.4905,.07608,-.5693,-.3306,-.01671,-.1029,-.1303,.06925,2.836,.05083,.1249,.03936,-.00777,.06441,-.2591,.3506,.956,.2235,-.07335,-2.536,-.1363,1.848,-.01897,.8171,.5761,-.09914,.6404,.1078,-.1535,.4978,.05102,-.1495,1.994,-.1214,.05544,-.1986,.5836,.4548,-.09448,-.9734,-.04028,-.252,-.0685,-.03449,-.06798,.08055,.01418,.02971,.07498,-.0426,-.002745,.05924,-.2543,-.2417,.1935,-.1509,.2422,-.7219,-.2788,.08626,.06537,-.1737,.322,-.4129,.001689,-.1021,.1768,.00823,-.1464,-.4403,-1.377,-.7586,.05032,-.0669,-.1283,-.03985,.1326,.07382,-.4631,1.718,-.4502,-.735,-.07974,-.2813,1.696,-.4289,.1282,-.111,.06728,.5975,-.02384,-.3679,-.01591,.3695,.04142,.444,.08304,-.01211,.02641,-.0126,.04356,.3169,-.7309,1.944,-.5144,-.05414,.958,-.0202,1.057,-.01075,-.6638,-.4529,-.677,-.4098,.7988,-.7861,1.065,.6619,.3946,2.494,-.1633,-.1391,.09317,.07775,.07574,.2275,.299,-.505,-.04505,.1754,.04744,.02768,-.02793,-.002989,-.04777,.1886,-.006734,-.0203,.2464,.2817,.3185,.1829,.09981,.1711,-.04894,-.0892,-.1831,-.7538,-.1776,.05247,.2422,.1182,-.5342,.2669,.02259,.1216,.02003,.7404,.08487,-.2819,-.3036,-.07242,.1089,.3057,-.003372,-.9703,-2.1,-.0396,.3798,.01619,-.007449,.938,-.2317,.08302,.1419,-.317,-.591,-.01289,.2611,.02901,-.2886,-.09554,-.522,.02135,-.2793,-.07555,-.1533,-.007714,-.356,1.532,.558,-1.005,-.1879,.918,.1228,.8902,.1412,-.1419,-.1767,.08561,.1681,-.8205,.2353,1.561,-.5522,.06874,-3.701,-.27,.3072,-.2792,-.3084,.2805,-.3972,-.2068,-.2837,-.357,-.2592,.3617,-.3003,-.2511,-.3608,-.3192,.2822,-.0815]};
const ECO = {hedge:1,subsidy:1,hansei:1,plano:.6,nico:.8,regolith:.8};
function feats(S){
  const a=S.A, b=S.B, G=ctxA(S), X=prepA(S,G), r=G.r, h=r.has, f=[1], P0=X.P0, cl=(v,lo,hi)=>v<=lo?0:v>=hi?hi-lo:v-lo, na=G.need, nb=G.gneed;
  f.push(na, na<=1?1:0, na<=2?1:0, na<=3?1:0, nb, nb<=1?1:0, nb<=2?1:0, nb<=3?1:0);
  f.push(cl(a.cred,0,5), cl(a.cred,5,12), cl(a.cred,12,24), cl(b.cred,0,5), cl(b.cred,5,12), cl(b.cred,12,24));
  let fw=0, eco=0; for(const u of a.hand){ const c=card(u); if(c.k==='fw') fw++; eco+=ECO[c.id]||0; }
  f.push(a.hand.length, G.np, G.hp, fw, eco, G.seam?1:0, cl(b.hand.length,0,2), cl(b.hand.length,2,4), cl(b.hand.length,4,7), Math.min(2,b.tags));
  let hb={wall:0,lock:0,hunter:0,any:0}, he=0, hr=0; for(const u of b.hand){ const c=card(u); if(c.brk) hb[c.brk]=1; else if(c.gain||c.id==='telework'||c.id==='redteam'||c.id==='ferment'||c.id==='wildcat') he++; else if(c.run) hr++; }
  const iw=r.wall.length?1:0, il=r.lock.length?1:0, ih=r.hunter.length?1:0, may=r.may!=null?1:0; f.push(iw,il,ih,iw&&il&&ih?1:0,may, iw?0:hb.wall, il?0:hb.lock, ih?0:hb.hunter, may?0:hb.any, he, hr);
  f.push(P0.R, P0.H, P0.R*G.dR*(1+r.con), P0.H*G.hp/Math.max(1,a.hand.length), P0.X*G.xp);
  let safe=0,risk=0,done=0,sure=0,wn=0,wl=0,ass=0,urt=0,clr=0,spin=0,free=0,ups=0; const cap=S.cur==='A'?S.clicks||3:3;
  S.sites.forEach((s,i)=>{ const x=s.root, p=P0[i]; ups+=s.ups.length; if(!x){ if(s.ice.length) free=Math.max(free,1-p); return; } const c=card(x.u);
    if(c.pts){ safe+=c.pts*(1-p); risk+=c.pts*p; done+=c.pts*x.prog/c.req*(1-p); const k=clicksFor(c.req-x.prog,G.seam); if(k<=cap&&a.cred+2>=c.req-x.prog-cfS){ sure=Math.max(sure,(1-p)*c.pts); if(c.pts>=na) wn=Math.max(wn,1-p); } if(c.pts>=nb) wl=Math.max(wl,p); }
    else if(c.id==='urtica') urt+=known(S,x.u)?0:1+x.prog*.5; else if(c.id==='clear') clr+=x.prog; else if(c.id==='spin') spin=1; else ass+=x.rez?x.cred*(c.id==='nico'?1:.6):c.id==='nico'?8:8; });
  f.push(safe,risk,done,sure,wn,wl,X.rk!=null?1-P0[X.rk]:0,free*Math.min(1,G.np),ass/5,urt,clr,spin,ups);
  let ri=0, un=0; const ice=[S.srv.R.length,S.srv.H.length,S.srv.X.length]; let si=0; for(const k of SG.servers(S)) for(const I of SG.iceOf(S,k)){ if(I.rez) ri+=card(I.u).rez; else un+=card(I.u).rez; if(!isC(k)) si++; } f.push(Math.min(3,ice[0]),Math.min(3,ice[1]),ice[2]?1:0,Math.min(4,si),ri/5,un/5,Math.max(0,un-a.cred)/5);
  let tele=0,red=0,sm=0,pen=0,fer=0,lee=0,bot=0; for(const x of b.rig){ switch(cid(x.u)){ case 'telework': tele+=x.cred; break; case 'redteam': red+=x.cred; break; case 'smart': sm+=x.cred+1; break; case 'penny': pen=2+x.cred; break; case 'ferment': fer+=x.vir; break; case 'leech': lee+=1+x.vir; break; case 'botulus': case 'tranq': bot+=1+x.vir; } }
  f.push(tele/3,red/3,sm,pen,fer,lee,bot,h.conduit?1+r.con:0,h.dock?1:0,h.plastic?1:0,h.carniv?1:0,Math.max(0,SG.memMax(S)-SG.memUsed(S)));
  let kill=0; if(clr>b.hand.length) kill=1; if(b.tags&&b.hand.length<4&&S.sites.some((s,i)=>s.root&&cid(s.root.u)==='orbital'&&clicksFor(4-s.root.prog,G.seam)<=cap)) kill=1; if(G.has.spike&&sure>=b.hand.length) kill=1; f.push(kill);
  f.push(a.deck.length/10, Math.max(0,8-a.deck.length)/4, S.flags.lastOk||S.flags.ok?1:0, a.id==='hb'?1:0,a.id==='jin'?1:0,a.id==='nbn'?1:0,a.id==='wey'?1:0,b.id==='loup'?1:0,b.id==='zah'?1:0,b.id==='tao'?1:0, S.set[1]==='b'?1:0, S.set.includes('m')?1:0);
  return f; }

// ---------- the masked view: what this seat knows, with everything else dealt again at random
function mixUp(a,rand){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rand()*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
const asc = (a,b) => a-b;
function view(S,seat,rand){
  const V=SG.copy(S), kn=new Set(seat==='A'?S.kn.filter(u=>!S.kb.includes(u)):S.kn), R=V.run, tail=R&&R.acc?R.acc.slice(R.ai+1):null, from=tail?tail.map(u=>{ const l=SG.loc(S,u); return l.z==='deck'?['d',S.A.deck.indexOf(u)]:l.z==='up'?['u',SG.upsOf(S,l.k).findIndex(x=>x.u===u)]:l.z==='hand'?['h']:['?',u]; }):null, map=new Map(); V.rng=Math.floor(rand()*4294967296)|0;
  const redeal=(pool,slots)=>{ pool.sort(asc); mixUp(pool,rand); slots.forEach((f,i)=>f(pool[i])); };
  if(seat==='A'){ V.kn=[...kn]; V.kb=[];
    const h=V.B.hand, d=V.B.deck, pool=[...h.filter(u=>!kn.has(u)),...d].sort(asc); mixUp(pool,rand); V.B.hand=[...h.filter(u=>kn.has(u)).sort(asc),...h.filter(u=>!kn.has(u)).map((u,i)=>{ map.set(u,pool[i]); return pool[i]; })]; V.B.deck=pool.slice(V.B.hand.length-h.filter(u=>kn.has(u)).length);
    const D=V.A.deck, free=D.filter(u=>!kn.has(u)).sort(asc); mixUp(free,rand); let i=0; V.A.deck=D.map(u=>kn.has(u)?u:free[i++]);
  } else {
    V.B.deck.sort(asc); mixUp(V.B.deck,rand);
    const a=V.A, pool=[], ice=[], ups=[], roots=[], fd=new Set(a.fd); let nh=0, nf=0;
    for(const u of a.hand) if(!kn.has(u)){ pool.push(u); nh++; } for(const u of a.deck) if(!kn.has(u)) pool.push(u); for(const u of a.fd) pool.push(u);
    for(const k of SG.servers(V)){ for(const I of SG.iceOf(V,k)) if(!I.rez){ I.arm=true; if(!kn.has(I.u)){ ice.push(I); pool.push(I.u); } } for(const x of SG.upsOf(V,k)) if(!x.rez){ x.arm=true; if(!kn.has(x.u)){ ups.push(x); pool.push(x.u); } }
      const st=SG.site(V,k); if(st&&st.root&&!st.root.rez){ if(kn.has(st.root.u)) st.root.arm=card(st.root.u).k==='asset'&&!card(st.root.u).trap; else { roots.push(st.root); pool.push(st.root.u); } } }
    pool.sort(asc); const take=w=>{ let t=0; const ws=pool.map(u=>{ const x=w(u); t+=x; return x; }); if(!t) return -1; let x=rand()*t; for(let i=0;i<pool.length;i++){ x-=ws[i]; if(x<0&&ws[i]) return pool.splice(i,1)[0]; } for(let i=pool.length-1;i>=0;i--) if(ws[i]) return pool.splice(i,1)[0]; return -1; };
    const put=(o,w,w2)=>{ let u=take(w); if(u<0) u=take(w2); o.u=u; };
    roots.slice().sort((x,y)=>y.prog-x.prog).forEach(r=>{ put(r,u=>{ const k=card(u).k; return k==='project'||k==='asset'?rootWeight(S,cid(u),r):0; },u=>{ const k=card(u).k; return k==='project'||k==='asset'?1:0; }); r.arm=card(r.u).k==='asset'&&!card(r.u).trap; });
    ice.forEach(I=>{ const was=I.u; put(I,u=>card(u).k==='fw'?1:0); map.set(was,I.u); }); ups.forEach(x=>put(x,u=>card(u).k==='upg'?1:0));
    for(let i=0;i<fd.size;i++) { const u=take(u=>PTS[u]?.6:1); a.fd[i]=u; } let q=0; a.arch=a.arch.map(u=>fd.has(u)?a.fd[q++]:u);
    mixUp(pool,rand); a.hand=[...a.hand.filter(u=>kn.has(u)).sort(asc),...pool.splice(0,nh)]; q=0; a.deck=a.deck.map(u=>kn.has(u)?u:pool[q++]);
  }
  if(tail){ const seen=new Set(R.acc.slice(0,R.ai+1)), hs=mixUp(V.A.hand.filter(u=>!seen.has(u)).sort(asc),rand); let q=0; R.acc=[...R.acc.slice(0,R.ai+1).map(u=>{ const j=seat==='A'&&!kn.has(u)?S.A.deck.indexOf(u):-1; return j<0?u:V.A.deck[j]; }),...from.map(f=>f[0]==='d'?V.A.deck[f[1]]:f[0]==='u'?SG.upsOf(V,R.k)[f[1]].u:f[0]==='h'?hs[q++]:f[1])]; }
  for(const p of V.pend){ if(p.u!=null&&map.has(p.u)) p.u=map.get(p.u); if(p.got&&p.who!==seat) p.got=[]; }      // Tāo's first firewall may be a face-down one
  return V; }

// what that judge doesn't know about, corrected by hand: counters on projects, lasting damage and the other new cards
function extraZ(S){ let z=0; for(const u in S.A.ctr) z+=Math.min(3,S.A.ctr[u])*(UID[u]==='bank'?.22:.13); z+=S.B.core*(.12+(S.B.core>3?.3:0)); for(const s of S.sites){ const r=s.root; if(r){ const id=cid(r.u); if(id==='idio') z+=r.prog*.14; else if(id==='humres') z+=.12; else if(C[id].div) z+=Math.max(0,r.prog-3)*.06; } }
  for(const x of S.B.rig){ const id=cid(x.u); z-=id==='hustle'?.06+x.cred*.04:id==='drone'?x.pow*.07:id==='dragon'?.12:id==='chroma'?.12:id==='azimat'?.05:0; } return z; }
function evalS(S){ const W=VW&&VW[S.cur], f=feats(S), n=f.length; if(!W) return .5; const H=VW.H; let z; if(!H){ z=0; for(let i=0;i<n;i++) z+=W[i]*f[i]; } else { const O=(n+1)*H; z=W[O+H]; let k=0; for(let j=0;j<H;j++){ let s=W[k+n]; for(let i=0;i<n;i++) s+=W[k+i]*f[i]; k+=n+1; z+=(s>0?s:s*.05)*W[O+j]; } } if(isE(S)) z+=extraZ(S); return 1/(1+Math.exp(-z)); }

// ---------- looking ahead: try the best few ideas on several possible deals, play both sides on for a turn or two, compare
const PRM={arm:1, armN:20, K:7, H:3, steps:1100, prior:.004, pend:.6};
function rollout(S,H){ let n=0; while(S.phase==='play' && S.turn<H && n<130){ SG.exec(S,best(scored(S))); n++; } spent+=n+3; return S.winner?(S.winner.who==='A'?1:0):evalS(S); }
let spent=0;
function same(a,b){ if(a.t!==b.t||a.to!==b.to||a.k!==b.k||a.s!==b.s||a.p!==b.p||a.m!==b.m||a.i!==b.i) return false; return a.u===b.u||(a.u!=null&&b.u!=null&&cid(a.u)===cid(b.u)&&a.t!=='disc'&&a.t!=='use'); }
function think(S,seat,rand,P){
  const V0=view(S,seat,rand), L=scored(V0).sort((x,y)=>y.v-x.v), top=L[0], pd=V0.pend[0], c=[];
  for(const a of L){ if(a.v<-20&&c.length) break; if(!c.some(x=>same(x.a,a))) c.push({a,s:0,n:0}); if(c.length>=P.K) break; }
  if(c.length<2||top.v>=900) return [{a:top,q:null}];
  const H=S.turn+P.H+(S.turn?0:2), rounds=Math.max(1,Math.ceil(Math.log2(c.length))), lim=P.steps*(pd?P.pend:1); let alive=c, out=[]; spent=0;
  const val=x=>x.s/x.n+P.prior*Math.max(-8,x.a.v-top.v);
  for(let r=1;r<=rounds;r++){
    do { const V=view(S,seat,rand), rng=V.rng; for(const x of alive){ const T=SG.copy(V); T.rng=rng; const w=rollout(SG.exec(T,x.a),H); x.s+=seat==='A'?w:1-w; x.n++; } } while(spent<lim*r/rounds);
    alive.sort((x,y)=>val(y)-val(x)); const keep=r===rounds?1:Math.ceil(alive.length/2); out=alive.slice(keep).concat(out); alive=alive.slice(0,keep); }
  return alive.concat(out).map(x=>({a:x.a,q:x.s/x.n,n:x.n})); }

// ---------- arm switches, just before the Syndicate's last action. Normally everything is on. The other plan holds back what guards little when the
// credits are needed elsewhere, and what stands in front of a trap. Both plans are played out on the same deals, and the better one is set
function armPlan(S){
  const G=ctxA(S), X=prepA(S,G), rows=[], cr=G.cr, off={}; let any=false;
  for(const k of SG.servers(S)){ const o=[]; let cost=0; SG.iceOf(S,k).forEach((I,p)=>{ if(!I.rez){ o.push(k+'/'+p); cost+=card(I.u).rez; } }); SG.upsOf(S,k).forEach((x,p)=>{ if(!x.rez&&cid(x.u)!=='mala'&&cid(x.u)!=='mercia'){ o.push(k+'/u'+p); cost+=card(x.u).rez; } }); if(!o.length) continue;
    const st=SG.site(S,k), r=st&&st.root, w=k==='R'?X.loss(G.dR*(1.15+G.r.con)):k==='H'?X.loss(G.hp/Math.max(1,S.A.hand.length)*1.2):k==='X'?X.loss(G.xp):!r?0:PTS[r.u]?X.loss(PTS[r.u])*(1+r.prog*.1):card(r.u).trap?(known(S,r.u)?0:-1):card(r.u).k==='asset'?2:0; rows.push({k,o,cost,w}); }
  rows.sort((a,b)=>b.w-a.w); let left=cr; const top=rows.length?rows[0].w:0;
  for(const x of rows){ const on=x===rows[0]&&x.w>0||x.w>0&&(left>=x.cost||x.w>top*.6)||x.w===0&&x.cost<3&&left>=x.cost; if(on) left-=x.cost; else for(const q of x.o){ off[q]=1; any=true; } }
  return any?off:null; }
const setArms=(S,off)=>{ for(const k of SG.servers(S)){ SG.iceOf(S,k).forEach((I,p)=>{ if(!I.rez) I.arm=!off[k+'/'+p]; }); SG.upsOf(S,k).forEach((x,p)=>{ if(!x.rez) x.arm=!off[k+'/u'+p]; }); } };
function armFix(S){
  if(S.cur!=='A'||S.pend.length||S.run||S.clicks!==1) return null;
  for(let i=0;i<S.sites.length;i++){ const r=S.sites[i].root; if(r&&!r.rez&&cid(r.u)==='spin'&&!!r.arm!==S.A.deck.length>4) return {t:'arm',k:String(i),p:'r'}; if(r&&!r.rez&&cid(r.u)==='idio'&&!!r.arm!==r.prog>0) return {t:'arm',k:String(i),p:'r'}; }      // it draws 2 when it wakes up, which could empty Research
  let off=armPlan(S)||{}; if(Object.keys(off).length){ let h=S.turn*7919+S.A.cred*131+S.B.cred*17+S.A.hand.length; for(const u of S.A.hand) h=h*31+u|0; const r=()=>{ h=(h+0x6D2B79F5)|0; let t=Math.imul(h^(h>>>15),h|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };      // its own dice, so that the answer stays the same while the switches are being set
    let d=0; for(let i=0;i<PRM.armN;i++){ const V=view(S,'A',r), T=SG.copy(V), rng=V.rng; setArms(V,{}); setArms(T,off); T.rng=rng; d+=rollout(T,S.turn+2)-rollout(V,S.turn+2); } if(d/PRM.armN<.008) off={}; }
  for(const k of SG.servers(S)){ const I=SG.iceOf(S,k), x=SG.upsOf(S,k); for(let p=0;p<I.length;p++) if(!I[p].rez&&!!I[p].arm===!!off[k+'/'+p]) return {t:'arm',k,p:String(p)}; for(let p=0;p<x.length;p++) if(!x[p].rez&&!!x[p].arm===!!off[k+'/u'+p]) return {t:'arm',k,p:'u'+p}; }
  return null; }

// ---------- the weaker opponents. noisy: a good move, not always the best. rookie: real beginner's mistakes
const gum = rand => -Math.log(-Math.log(rand()*.9998+.0001));
function noisy(L,rand,amt,cut){ const top=best(L).v; let b=null, bv=-1e9; for(const a of L){ if(a.v<top-cut||a.v<-20&&top>=-20) continue; const v=a.v+gum(rand)*amt; if(v>bv){ bv=v; b=a; } } return b; }
function rookie(V,rand){
  const L=scored(V), pd=V.pend[0], top=best(L), k=pd&&pd.k, A=V.cur==='A';
  if(k==='acc'&&top.t!=='take'&&rand()<.5){ const x=L.find(a=>a.t==='leave'); if(x) return x; }       // forgets to clear things away
  if(k==='enc'&&rand()<.25) return L.find(a=>a.t==='fire');                                             // or to use a breaker
  if(k==='jack') return rand()<.8?L.find(a=>a.t==='go'):top;                                             // rarely thinks of leaving
  if(pd) return noisy(L,rand,1.4,6);
  if(top.v>=250) return rand()<.12?noisy(L.filter(a=>a.v<250&&a.v>-20),rand,1,3)||top:top;             // now and then misses a finished project
  for(const a of L){ if(a.v<-20) continue; const c=a.u!=null?card(a.u):null;
    if(A){ if(a.t==='install'){ if(c.k==='fw') a.v=Math.min(a.v,4)*.5; else if(c.pts) a.v=Math.max(a.v*.6,2); } else if(a.t==='adv') a.v=Math.max(a.v,1.6); }
    else if(a.k!=null&&(a.t==='run'||a.t==='event'||a.t==='use')){ const x=V.sites[a.k]; if(x&&!x.root) a.v=-9; else a.v=Math.min(3.4,Math.max(a.v,0)*.4+1); } else if(c&&c.brk&&a.t==='install') a.v*=.6; }
  return noisy(L,rand,1.1,3); }

function choose(S,seat,level,rand){
  if(SG.actor(S)!==seat) return null; const legal=SG.legal(S); if(legal.length<2) return legal[0]||null; tune(S); if(S.pend.length&&S.pend[0].k==='deck') return legal[Math.min(legal.length-1,Math.floor(rand()*legal.length))];
  let a=null; try { if(level>=3){ a=PRM.arm&&seat==='A'?armFix(S):null; if(!a) a=think(S,seat,rand,PRM)[0].a; } else { const V=view(S,seat,rand); a=level===2?noisy(scored(V),rand,.3,1.2):rookie(V,rand); } } catch(e){ choose.slips=(choose.slips||0)+1; choose.last=String(e)+' '+String(e.stack||'').split('\n')[0]; a=null; }
  const k=a&&SG.key(a); return a&&legal.find(x=>SG.key(x)===k)||legal[0]; }
// ---------- advice for a human player, with the reason in plain words. Only for the choices worth a hint; [] when nothing stands out
const nm=u=>card(u).n, crs=n=>E.plural(n,'credit'), WORD=['no','one','two','three','four','five','six'], wd=n=>WORD[n]||String(n), up1=s=>s.charAt(0).toUpperCase()+s.slice(1);
const oneIn=p=>p>=.75?'nearly every card':p>=.42?'about half the cards':p>=.29?'about 1 card in 3':p>=.22?'about 1 card in 4':p>=.12?`about 1 card in ${Math.round(1/p)}`:'only a few cards';
const FW3={wall:'walls',lock:'locks',hunter:'hunters'};
function label(S,a){ const at=k=>E.srvName(S,k), fwn=(k,p)=>{ if(String(p)[0]==='u') return nm(SG.upsOf(S,k)[+p.slice(1)].u); const I=SG.iceOf(S,k)[+p]; return I.rez||SG.actor(S)==='A'?nm(I.u):'the firewall'; };
  switch(a.t){
    case 'credit': return 'Take a credit'; case 'draw': return 'Draw a card';
    case 'install': { const c=card(a.u); return c.s==='B'?`Install ${c.n}${c.troj?` on ${fwn(a.to,a.p)} at ${at(a.to)}`:''}`:c.k==='fw'?`Guard ${at(a.to)} with ${c.n}`:`Install ${c.n} in ${at(a.to)}`; }
    case 'op': return S.A.arch.includes(a.u)?`Play ${nm(a.u)} from the Archive`:a.p==='r'?`Play ${nm(a.u)} on ${at(a.k)}`:a.p!=null?`Play ${nm(a.u)} on ${fwn(a.k,a.p)} at ${at(a.k)}`:a.m?`Play ${nm(a.u)} for ${a.m==='c'?'3 credits':a.m==='d'?'3 cards':'credits and cards'}`:a.x!=null?`Play ${nm(a.u)} on ${nm(a.x)}`:`Play ${nm(a.u)}`; case 'adv': return a.p!=null?`Advance ${fwn(a.s,a.p)} at ${at(a.s)}`:(u=>`Advance ${nm(u)}${S.sites.filter(x=>x.root&&cid(x.root.u)===cid(u)).length>1?` in ${at(a.s)}`:''}`)(S.sites[+a.s].root.u);
    case 'rez': return `Activate ${nm(a.p==='r'?S.sites[+a.k].root.u:a.p[0]==='u'?SG.upsOf(S,a.k)[+a.p.slice(1)].u:SG.iceOf(S,a.k)[+a.p].u)}`;
    case 'arm': { const o=a.p==='r'?S.sites[+a.k].root:a.p[0]==='u'?SG.upsOf(S,a.k)[+a.p.slice(1)]:SG.iceOf(S,a.k)[+a.p]; return `${o.arm?'Hold back':'Ready'} ${nm(o.u)} at ${at(a.k)}`; }
    case 'use': return a.k?`Use ${nm(a.u)} on ${at(a.k)}`:`Use ${nm(a.u)}`; case 'trashc': return `Trash their ${nm(a.u)}`; case 'purge': return 'Clear every virus counter'; case 'untag': return 'Pay to remove a tag';
    case 'event': return a.k?`Play ${nm(a.u)} on ${at(a.k)}`:`Play ${nm(a.u)}`; case 'run': return `Run ${at(a.k)}`;
    case 'go': return S.run.pos?'Keep going':'Break in'; case 'jack': return 'Jack out'; case 'fire': return S.run.cut===(1<<card(SG.iceOf(S,S.run.k)[S.run.pos-1].u).subs.length)-1?'Go on':'Let it fire'; case 'weak': return 'Spend a Leech counter'; case 'cut': return a.u==null?'Spend an action to cut a line':'Cut a line with Botulus';
    case 'brk': { const all=(1<<card(SG.iceOf(S,S.run.k)[S.run.pos-1].u).subs.length)-1; return (S.run.cut|a.m)===all?`Cut through with ${nm(a.u)}`:`Cut ${wd(bits(a.m))} ${bits(a.m)>1?'lines':'line'} with ${nm(a.u)}`; } case 'take': return 'Steal it'; case 'trash': return 'Trash it'; case 'leave': return 'Leave it'; case 'carn': return 'Trash it with Carnivore'; case 'disc': return `Discard ${nm(a.u)}`;
  } return ''; }
// what stands between the Ghost and a server, as far as the Ghost can see
function wayIn(S,G,k,cr){ const ice=SG.iceOf(S,k); let act=0, cost=0, bad=null, hurt=false, down=0;
  for(let i=ice.length-1;i>=0;i--){ const I=ice[i]; if(!I.rez){ down++; continue; } const c=card(I.u); act++; plan(G,c,strAt(c,I,isC(k),ice.length===1),G.r.bot&&G.r.bot[I.u]||0,cr,G.h,1,G.r.leech,20,I.u); if(qP<.3) bad=c.n; else { cost+=qC; if(qK-qC*G.cv>1.2) hurt=true; } }
  const p=[]; if(bad) p.push(`${bad} can stop you there`); else if(act) p.push(cost?`the ${act>1?'firewalls':'firewall'} you can see will cost about ${crs(Math.round(cost))}`:hurt?`the ${act>1?'firewalls':'firewall'} you can see will hurt a little but not stop you`:'you can walk past what is awake there');
  if(down) p.push(`${wd(down)} face-down ${down>1?'firewalls':'firewall'} could ${act?'still ':''}wake up`); return p.length?p.join(', and '):'nothing guards it'; }
function whyRun(S,G,k,o){ const U=G.U, p=U.n?U.np/U.n:0, w=wayIn(S,G,k,G.cr+(o.oc||0)-(o.cost||0)); worth(S,G,k,o.more||0,G.h);
  if(k==='X'){ let n=0; for(const u of S.A.arch) if(!S.A.fd.includes(u)) n+=PTS[u]; return n?`${up1(E.plural(n,'point'))} of projects lie in the Archive, and ${w}.`:S.A.fd.length?`${up1(wd(S.A.fd.length))} face-down ${S.A.fd.length>1?'cards lie':'card lies'} in the Archive and could be a project, and ${w}.`:''; }
  if(k==='R'){ const n=1+(o.more||0)+G.r.drone; return n>1?`You see up to ${wd(n)} cards there and ${oneIn(p)} should be a project. ${up1(w)}.`:`${up1(oneIn(p))} there should be a project, and ${w}.`; }
  if(k==='H') return !S.A.hand.length?`Their hand is empty, and ${w}.`:S.A.hand.length===1?`They hold a single card, and ${w}.`:`They hold ${S.A.hand.length} cards and ${oneIn(p)} should be a project. ${up1(w)}.`;
  const st=S.sites[+k], r=st&&st.root; if(!r) return ''; const c=card(r.u);
  if(r.rez||known(S,r.u)) return c.pts?`You have seen ${c.n} there, and ${w}.`:c.trap?'':`Trashing ${c.n} costs ${crs(SG.trashCost(S,r.u))} and takes it away from them. ${up1(w)}.`;
  const d=2+r.prog, trap=wTrap>.08; if(r.prog){ const t=`That card has been advanced ${r.prog===1?'once':r.prog===2?'twice':wd(r.prog)+' times'}, so it is probably a project. ${up1(w)}`, x=trap?`. If it’s a trap: ${d} damage, and you hold ${E.plural(G.h,'card')}`:''; return x&&G.h<=d+1?two(t)[0]+x.slice(1)+'.':t+'.'; }
  const t=`That face-down card could be a project, and ${w}`, x=trap&&G.h<=3?`. A trap would deal ${d} damage and you hold ${E.plural(G.h,'card')}`:''; return (t+x).length<200||!isE(S)?t+x+'.':'That face-down card could be a project'+x+'.'; }
function whyScr(S,G){ const x=scrBest(S,G), p=x.u==null?0:SG.priceB(S,x.u); return x.u==null?'None of your used programs can be installed right now.':`It puts ${nm(x.u)} from your used cards into play${p?` for ${crs(p)}`:' for free'}.`; }
function whyB(S,a){ const G=ctxB(S), c=a.u!=null?card(a.u):null, b=S.B, h=G.h, cr=b.cred;
  switch(a.t){
    case 'run': return whyRun(S,G,a.k,NOO);
    case 'credit': return cr<5?`You have ${crs(cr)}, too few to get through much.`:'';
    case 'draw': return h<=2?`You hold only ${E.plural(h,'card')}, and cards protect you from damage.`:!b.hand.some(u=>card(u).brk)&&(!G.r.wall.length||!G.r.lock.length||!G.r.hunter.length)?`You have nothing yet that breaks ${FW3[!G.r.wall.length?'wall':!G.r.lock.length?'lock':'hunter']}, so look for it.`:'';
    case 'untag': return `While you are tagged the Syndicate can trash your contacts${G.U.by[IX.orbital]>0?', and Orbital Superiority would deal 4 damage':''}.`;
    case 'use': { const x=b.rig.find(y=>y.u===a.u); switch(c.id){ case 'penny': return `It has ${crs(x.cred)} on it, and you take them all plus 1 more.`; case 'telework': return `Three credits for one action, and ${crs(x.cred)} are left on it.`; case 'smart': return `It then pays you 1 credit at the start of each of your next ${wd(x.cred+3)} turns.`; case 'ferment': return `It has ${E.plural(x.vir,'counter')}, so it pays ${crs(2*x.vir)}.`; case 'redteam': return `Getting in also pays up to 3 credits. ${two(whyRun(S,G,a.k,NOO))[0]}`; case 'conduit': return whyRun(S,G,'R',{more:x.vir}); } return ''; }
    case 'install': if(c.brk){ if(c.brk==='any') return 'It breaks every kind of firewall, but only for one run.'; let on=null; for(const k of SG.servers(S)) for(const I of SG.iceOf(S,k)) if(I.rez&&card(I.u).t===c.brk&&!G.r[c.brk].length) on=[nm(I.u),E.srvName(S,k)]; return on?`${on[0]} guards ${on[1]}, and you cannot break ${FW3[c.brk]} yet.`:G.r[c.brk].length?'':`You have nothing that breaks ${FW3[c.brk]} yet.`; }
      if(c.troj){ const I=SG.iceOf(S,a.to)[+a.p], n=I.rez?nm(I.u):'that firewall'; return c.id==='chroma'?`${up1(n)} then counts as every kind at once, so any breaker you have can cut it.`:c.id==='botulus'?`Each counter cuts one line of ${n}, and it gains one every turn.`:`With 3 counters it puts ${n} back to sleep every turn.`; }
      return {penny:'Every successful run puts a credit on it for later.',carniv:'It lets you trash a card you find by throwing away 2 of yours.',panto:'It pays and installs a card for free whenever a project is scored or stolen.',dock:'Your first look into the Boardroom each turn then shows one more card.',dzmz:'It gives more memory, and your first program each turn costs 1 less.',t400:'It gives more memory and lets you hold one more card.',leech:'Runs on Research, the Boardroom and the Archive then make later firewalls weaker.',conduit:'Every run on Research then lets you see more cards there later.',ferment:'It gains a counter each turn, and each counter is worth 2 credits.',redteam:'It holds 12 credits, and you take 3 with each run it makes.',telework:'It costs 1 and pays 9 credits over three actions.',smart:'It costs nothing and pays 3 credits for each action you put into it.',plastic:'Your first draw each turn then gives you 2 cards.',cookbook:'Your viruses then start with an extra counter.',
        azimat:'It gives you 2 credits every turn, only for trashing cards you look at.',drone:'It has 2 counters, and each lets you see one more card on a run on Research.',dragon:G.r.all&&G.r.all.length?'It makes one breaker 1 stronger, and strength you pay for then lasts the whole run.':'It will make your first breaker stronger, and strength you pay for then lasts the whole run.',hustle:'It gets a credit with every run you start, and pays out 6 credits and a card when it’s full.'}[c.id]||'';
    case 'event': if(c.run) return whyRun(S,G,a.k,{more:c.more||0,oc:c.oc||0,cost:c.cost}); return {gamble:'It turns 5 credits into 9.',comm:'It gains you 4 credits for 1 action, or 2 if you have more left.',vrcat:`Four cards for 1 credit, and you hold ${E.plural(h-1,'other card')}.`,wildcat:'You gain 6 credits or 4 cards, whichever the Syndicate likes least.',ritual:S.clicks>2?`It draws ${wd(S.clicks-1)} cards for one action, one for each action you have left.`:'It draws a card for the action you have left.',scrounge:c.id==='scrounge'?whyScr(S,G):'',favor:`It fetches the breaker you need most${S.flags.ok?', and you may install it right away':''}.`}[c.id]||''; }
  return ''; }
function whyA(S,a){ const G=ctxA(S), X=prepA(S,G), c=a.u!=null?card(a.u):null, A=S.A, cr=A.cred, g=S.B.hand.length, last=n=>A.pts+n>=G.WIN;
  switch(a.t){
    case 'credit': { let un=0; for(const x of SG.allIce(S)) if(!x.I.rez&&x.I.arm) un+=card(x.I.u).rez; const s=S.sites.find(x=>x.root&&PTS[x.root.u]), left=s?card(s.root.u).req-s.root.prog:0; return un>cr?`Your sleeping firewalls need ${crs(un)} to wake up and you have ${cr}.`:s&&left>cr?`Finishing ${nm(s.root.u)} takes ${crs(left)} and you have ${cr}.`:cr<5?`You have ${crs(cr)}, and guarding and advancing both cost credits.`:''; }
    case 'draw': return !G.np&&!S.sites.some(x=>x.root&&PTS[x.root.u])?'You have no project to work on, so go and find one.':A.hand.length<=2?`You hold only ${E.plural(A.hand.length,'card')} and need more options.`:'';
    case 'purge': return `The Ghost’s viruses hold ${E.plural(S.B.rig.reduce((n,x)=>n+x.vir,0),'counter')}, and this wipes them all.`;
    case 'trashc': return `The Ghost is tagged, so 2 credits takes ${c.n} away from them.`;
    case 'use': return c.id==='humres'?'You gain 4 credits and 3 cards, and may then install 2 cards and play an operation.':c.id==='regolith'?'Three credits for one action beats taking them one at a time.':c.id==='spin'?'It shuffles 2 cards from the Archive back into Research, out of the Ghost’s reach.':'';
    case 'rez': { const o=a.p==='r'?S.sites[+a.k].root:null, x=o&&card(o.u); return !x?'':x.id==='spin'?'It costs nothing and draws you 2 cards.':x.id==='regolith'?'It uses no action, costs 2 and lets you take 3 credits per action.':x.id==='nico'?'It uses no action, costs 2 and pays back 9 over three turns.':x.id==='humres'?'It costs 1 credit, and you still have the three actions it takes to use it.':x.id==='idio'?'It costs 1 credit and must be awake to pay out at the start of a turn.':''; }
    case 'arm': { const o=a.p==='r'?S.sites[+a.k].root:a.p[0]==='u'?SG.upsOf(S,a.k)[+a.p.slice(1)]:SG.iceOf(S,a.k)[+a.p]; return o.arm?'It saves your credits for the firewalls that matter more.':'What it guards is worth the credits to wake it up.'; }
    case 'adv': case 'op': {
      if(a.t==='adv'||c.id==='seamless'){ const first=a.t==='adv'&&G.e&&A.id==='wey'?'The first advance on a card pays you 2 credits, so this one earns you 1.':''; if(a.p!=null&&a.p!=='r'){ const I=a.p[0]==='u'?null:SG.iceOf(S,a.t==='adv'?a.s:a.k)[+a.p]; return first&&I&&!I.prog?first:I&&cid(I.u)==='syail'?'With 3 advances it lets you advance another card each time the Ghost meets it.':'With 3 advances it becomes 5 stronger.'; } const k=a.t==='adv'?a.s:a.k, r=S.sites[+k].root, x=card(r.u), n=a.t==='adv'?1:2, left=x.req-r.prog-n;
        if(isE(S)&&x.req==null&&x.id!=='idio') return `Advances do nothing for ${x.n}, but they can make it look like a project.`; if(x.id==='idio') return `Each advance will pay you 3 credits and cost the Ghost 2${first&&!r.prog?', and the first one pays 2 credits right away':''}.`; if(x.div&&left<=0) return left<=-n?`It is ready to score, and ${n>1?'these advances give':'one more advance gives'} it ${n>1?'2 counters':'a counter'} to spend after your turns.`:`This fills ${x.n}, and you can then score it for ${E.plural(x.pts,'point')}${last(x.pts)?' and win the game':''}.`;
        if(x.trap) return `Advances make it look like a project, and it would then deal ${2+r.prog+n} damage to a Ghost who holds ${E.plural(g,'card')}.`; if(x.id==='clear') return `It could then deal ${r.prog+n} damage at the start of your turn, and the Ghost holds ${E.plural(g,'card')}.`;
        if(left<=0) return `This finishes ${x.n} for ${E.plural(x.pts,'point')}${last(x.pts)?' and wins the game':''}.`; const w=S.clicks-1; return left<=w&&left<=cr-1?`${up1(wd(left))} more after this and ${x.n} scores ${E.plural(x.pts,'point')} this turn.`:left<=3?`${x.n} then needs ${wd(left)} more, which you can finish next turn.`:`${x.n} needs ${wd(left+n)} more advances, so make a start.`; }
      if(c.id==='kpi'){ const o=kpiH(S,G,X), t={cred:'gain 2 credits',draw:'swap a card for a new one',adv:'advance a card for free',ice:'install a firewall for free'}, b=Object.keys(t).sort((p,q)=>o[q]-o[p]); return `With one action you can ${t[b[0]]} and ${t[b[1]]}.`; }
      if(c.id==='petty') return A.arch.includes(a.u)?'It turns 3 credits into 5 and gives the action back, so it costs you nothing.':'It turns 3 credits into 5 as your first action, and you can play it once more from the Archive.';
      return {hedge:'It turns 5 credits into 9.',subsidy:'It turns 10 credits into 15.',hansei:'It turns 5 credits into 10, for a card you can spare.',plano:a.m==='b'?'The Ghost is tagged, so you get both the credits and the cards.':a.m==='c'?'Three credits for one action.':'Three cards for one action.',trail:S.B.cred>=8?'The Ghost must pay 8 credits or take a tag.':'The Ghost cannot pay 8 credits, so they get a tag.',retrib:a.x!=null?`The Ghost is tagged, and losing ${nm(a.x)} will slow them down.`:'',sprint:'You see 3 new cards and send back the 2 you need least.',spike:S.flags.sc>g?`It deals ${S.flags.sc} damage and the Ghost holds ${E.plural(g,'card')}, so it wins the game.`:`It deals ${S.flags.sc} damage after what you just scored.`}[c.id]||''; }
    case 'install': { const k=a.to, nw=k==='n', n=nw?0:SG.iceOf(S,k).length, name=E.srvName(S,k), st=nw||isC(k)?null:S.sites[+k];
      if(c.k==='fw'){ const no=!G.r[c.t].length&&G.r.may==null?`, and the Ghost has nothing that breaks ${FW3[c.t]} yet`:'';
        if(k==='R'){ const q=oneIn(A.deck.length?A.deck.filter(u=>PTS[u]).length/A.deck.length:0); return `${n?'Another firewall helps on Research':'Nothing guards Research yet'}, and ${q} there ${/cards/.test(q)?'are projects':'is a project'}${no}.`.replace(/, and (.*), and the Ghost/,', $1, and the Ghost'); }
        if(k==='H') return G.np?`You hold ${E.plural(G.np,'project')} worth ${E.plural(G.hp,'point')}, and ${n?`only ${wd(n)} ${n>1?'firewalls guard':'firewall guards'}`:'nothing guards'} your hand${no}.`:`It keeps the Ghost out of your hand${no}.`; if(k==='X') return G.xp?`${up1(E.plural(G.xp,'point'))} of projects lie in the Archive for the taking.`:'';
        const r=st&&st.root; return r&&PTS[r.u]?`It protects ${nm(r.u)} while you work on it${no}.`:nw?`A guarded site gives you a place to score from${no}.`:`${name} becomes a safer place to score from${no}.`; }
      if(c.pts){ const cap=S.clicks-1, soon=clicksFor(c.req-Math.max(0,Math.min(cap,c.req-3)),G.seam)<=3; return n?`${up1(wd(n))} ${n>1?'firewalls stand':'firewall stands'} in the way, and ${soon?'you can score it next turn':'you can start building it up'}.`:`Nothing guards it, but the Ghost cannot tell what it is${soon?', and you can score it next turn':''}.`; }
      return {nico:'It costs 2 to activate and pays back 9 credits over three turns.',regolith:'It costs 2 to activate and then gives 3 credits for each action.',urtica:`It looks like a project and deals at least 2 damage to a Ghost who holds ${E.plural(g,'card')}.`,spin:'It draws you 2 cards and can later save cards from the Archive.',clear:'Advance it and it can deal damage at the start of your turn.',manegarm:`The Ghost must then pay 5 credits or 2 actions to get into ${nw?'that site':name}.`,void:'It can end a run at the last moment for 2 credits and 2 cards.',amaze:'Stealing a project there would give the Ghost 2 tags.',mala:'Scoring there lets you take a card you need from Research.',
        humres:'For three actions on a later turn it gives 4 credits, 3 cards and more to do with them.',idio:'Advance it, and at the start of a turn it pays you 3 credits for each advance.',mercia:'After your last action it installs a firewall from your hand for 1 credit less.',mahkota:`It gives 2 credits every turn to wake up the firewalls of ${nw?'that site':name}.`}[c.id]||''; } }
  return ''; }
// On a free move there is always a suggestion: a player who sees none thinks it's broken. When nothing stands out, it says so.
const PLAIN={credit:'Credits are always useful, and nothing else is pressing.',draw:'A new card may give you more to do.',end:'Nothing else is worth doing this turn.'};
// what a suggestion says about a move. V: the table as this seat sees it. why: the reason, if there is one; say: what to show when it must say something
const two = s => s.match(/.*?[.](?= |$)/g)||[s];      // its sentences
function tell(V,seat,a){ let l=a.t==='end'?'End the turn':label(V,a), w=V.pend.length?whyRunStep(V,a):a.t==='end'?PLAIN.end:seat==='B'?whyB(V,a):whyA(V,a);
  if(isE(V)){ if(l.length>52) l=l.replace(/ at (?!.* at ).*$/,''); w=two(w).slice(0,2).join(''); }
  return {label:l, why:w, say:w||PLAIN[a.t]||a.u!=null&&(!isE(V)||(card(a.u).d||'').length<150)&&card(a.u).d||'It’s the most useful thing you can do now.'}; }
// letting it fire: what the uncut lines do to you, and what cutting them would cost
const HITS={dmg:s=>['take',s[1]],dj:s=>['take',s[1]],odd:()=>['take',1],core:()=>['do','take 1 lasting damage'],tag:()=>['do','get a tag'],tagpay:s=>['do',`get a tag or pay ${s[1]}`],lose:s=>['do',`lose up to ${crs(s[1])}`],tprog:()=>['do','lose a program'],bal:()=>['do','lose a program if it doesn’t'],ant:()=>['do','lose an installed card'],lockd:()=>['do','can steal and trash nothing this run']};
function whyFire(S,I,f){ const R=S.run, left=f.subs.filter((s,i)=>!(R.cut&(1<<i))); if(!left.length) return 'Every line is cut, so nothing happens.'; let d=0, cash=S.B.cred, may=false;
  for(const s of left){ if(s[0]==='lose') cash=Math.max(0,cash-s[1]); if(s[0]==='poor'&&cash<=s[1]) return 'Getting past this one is not worth what it would cost you now.'; if(s[0]==='odd'||s[0]==='bal') may=true; } const t=[]; for(const s of left){ const h=HITS[s[0]]&&HITS[s[0]](s); if(!h) continue; if(h[0]==='take') d+=h[1]; else t.push(h[1]); } if(d) t.unshift(`take ${d} damage`);
  const c=SG.legal(S).filter(a=>a.t==='brk'&&bits(a.m)===left.length).map(a=>SG.breakCost(S,a.u,I.u,left.length)).sort((x,y)=>x-y)[0], price=c==null?'':`, and cutting it all would cost ${crs(c)}`; return t.length?`It ${may?'may or may not':'won’t'} stop you. You ${t.length>1?t.slice(0,-1).join(', ')+' and '+t[t.length-1]:t[0]}${price}.`:`It won’t stop you or hurt you${price}.`; }
function whyRunStep(S,a){ const R=S.run, G=ctxB(S), pd=S.pend[0];
  if(pd.k==='acc'){ const c=card(R.acc[R.ai]), n=c.trash==null?0:SG.trashCost(S,R.acc[R.ai]), q=G.e?n-Math.min(G.azi,n-Math.min(R.oc||0,n)):n; return a.t==='take'?`${c.n} is worth ${E.plural(c.pts,'point')}${S.B.pts+c.pts>=G.WIN?' and wins you the game':`, which takes you to ${S.B.pts+c.pts} of ${G.WIN}`}.`:a.t==='trash'?(q?`For ${crs(q)} you take ${c.n} away from them.`:`${n?'Azimat pays for it':'It costs nothing'}, and you take ${c.n} away from them.`):a.t==='leave'?c.trash!=null&&SG.where(S,R.acc[R.ai])!=='X'?q?`Trashing it costs ${crs(q)}, and you have better uses for them.`:`Taking ${c.n} away from them would not help you now.`:'It cannot be stolen or trashed, so move on.':''; }
  if(pd.k==='jack'){ const n=R.pos; let act=0, down=0; for(let i=0;i<n;i++) SG.iceOf(S,R.k)[i].rez?act++:down++; const w=n?`${act?`${up1(wd(act))} ${act>1?'firewalls are':'firewall is'} still awake ahead`:''}${act&&down?' and ':''}${down?`${act?wd(down):up1(wd(down))} face-down ${down>1?'firewalls':'firewall'} could wake up`:''}`:'Nothing else is in the way'; return a.t==='go'?`${w}${n?', and what lies behind is worth it':''}.`:n?`${w}, and you have ${crs(SG.avail(S))}.`:'What may be inside is not worth the harm it could do.'; }
  const I=SG.iceOf(S,R.k)[R.pos-1], f=card(I.u), p=EFF[f.id][R.cut|(a.t==='brk'?a.m:0)]; if(a.t==='brk') return `It costs ${crs(SG.breakCost(S,a.u,I.u,bits(a.m)))}${p.end?' and softens the blow, though the run still ends':' and keeps the run alive'}.`; if(a.t==='fire') return p.end?'Getting past this one is not worth what it would cost you now.':whyFire(S,I,f); return a.t==='weak'?'It makes this firewall 1 weaker, so breaking it costs less.':'It gets you past without spending credits.'; }
// what the coach (coach.js) needs to think with this game's rules of thumb
const kit={PRM, sure:900, begin:(S,seat)=>{ tune(S); return r=>view(S,seat,r); }, deal:()=>{}, end:()=>{}, scored, same, skip:()=>false, play:(V,a)=>SG.exec(SG.copy(V),a),
  on:(T,H)=>{ const n=spent; spent=0; const w=rollout(T,H), d=spent; spent=n; return [w,d]; }, label, why:(V,seat,a)=>tell(V,seat,a).say, first:2};
return {choose, tell, view, kit};      // (the last two for tests/ai2_test.js)
})();
// one name for both: AI looks at which game it is given
{ const old=AI.choose; AI.choose=(S,...a)=>S.set?AI2.choose(S,...a):old(S,...a); }
