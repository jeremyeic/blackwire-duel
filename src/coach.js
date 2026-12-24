// ===== COACH: the suggestions ("Try: …"), for both kinds of decks. It only points: nothing here ever moves for the player. =====
// AI.advise(S, seat) -> {list, plan, aim, more}, or null when there is nothing to choose.
//   list: one or two ideas {a, label, why}, the better one first; close: they are about equally good
//   plan: the steps of this turn, starting with the first idea {a, label}; more: why it stops there, when it does; aim: what the turn is for
// COACH.steps(S, seat) is the same as a generator, so that the screen can think a little at a time. It hands over the list as soon as it has it.
// It uses the computer player's rules of thumb and looks ahead with them, longer than the opponent does. It sees what its seat sees and nothing else:
// everything hidden is dealt again at random, and even its dice are rolled from what the seat sees. So the same table always gets the same advice.
const COACH = (() => {
const X = {times:6, most:8, prior:.004, tie:.006, near:.03, now:.06, close:.008};
const kitOf = S => S.set?AI2.kit:AI.kit, card = (S,u) => S.set?E.SG.C[E.UID[u]]:E.C0[E.UID0[u]], WORDS=['no','one','two','three','four','five','six'], wd=n=>WORDS[n]||String(n);
const up1=s=>s.charAt(0).toUpperCase()+s.slice(1), low1=s=>s.charAt(0).toLowerCase()+s.slice(1), crs=n=>E.plural(n,'credit'), RUNQ=['jack','enc','acc'];
const dice = s => { s=(s|0)||1; return () => { s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),s|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; };

// ---------- the table as one seat sees it, in one line of text
function seen(S,seat){
  const mine=seat==='A', kn=new Set((S.kn||[]).filter(u=>!mine||!S.kb.includes(u))), sort=a=>a.slice().sort((x,y)=>x-y), A=S.A, B=S.B, R=S.run;
  const one=x=>x?[mine||x.rez||kn.has(x.u)?x.u:'?',x.rez?1:0,mine&&!x.rez&&x.arm?1:0,x.prog||0,x.rez||mine?x.cred||0:0,x.t]:0;
  return JSON.stringify([seat,S.phase,S.cur,S.turn,S.clicks,S.flags,S.pend.map(p=>[p.k,p.who]),E.servers(S).map(k=>[k,E.iceOf(S,k).map(one),S.set?E.SG.upsOf(S,k).map(one):0,one((E.site(S,k)||{}).root)]),
    [A.cred,A.pts,A.scored,A.hand.length,A.deck.length,A.arch.map(u=>!mine&&A.fd&&A.fd.includes(u)?'?':u),A.ctr,A.gone,A.dk],[B.cred,B.pts,B.scored,B.hand.length,B.deck.length,B.heap,B.tags,B.core,B.dk,B.rig.map(x=>[x.u,x.cred,x.vir,x.pow,x.host])],
    sort(S[seat].hand),sort(S[mine?'B':'A'].hand.filter(u=>kn.has(u))),A.deck.map((u,i)=>kn.has(u)?[i,u]:0).filter(Boolean),R?[R.k,R.pos,R.cut,R.ai,R.acc?R.acc.slice(0,R.ai+1):0,R.oc,R.more]:0]);
}
const diceOf = (S,seat) => { let h=2166136261; for(const c of seen(S,seat)) h=Math.imul(h^c.charCodeAt(0),16777619); return dice(h); };

// ---------- the best few moves, tried out on many possible deals. Each deal is the same for all of them, so that they can be compared
function* look(S,seat){
  const K=kitOf(S), rand=diceOf(S,seat); let deal=K.begin(S,seat); const V0=deal(rand), all=K.scored(V0).sort((x,y)=>y.v-x.v), top=all[0], pd=S.pend[0], c=[];
  for(const a of all){ if(a.v<-20&&c.length) break; if(K.skip(V0,a)&&all.length>1) continue; if(!c.some(x=>K.same(x.a,a))) c.push({a,w:[],s:0}); if(c.length>=X.most) break; }
  const cc=pd&&cheapCut(S,all), must=a=>pd?!!cc&&cc.a===a:inReach(S,a); for(const a of all) if(must(a)&&!c.some(x=>K.same(x.a,a))) c.push({a,w:[],s:0});      // a project that could be finished this turn, a cheap cut: always looked at
  if(!c.length) c.push({a:top,w:[],s:0}); const done=(l,sure)=>({V:V0,sure,list:l.map(x=>({a:x.a,v:x.a.v,gap:sure?1:0,n:x.w.length,w:x.w}))});
  if(c.length<2||top.v>=K.sure) return done(c.slice(0,1),true);
  const H=S.turn+K.PRM.H+(S.turn?0:K.first), rounds=Math.max(1,Math.ceil(Math.log2(c.length))), lim=K.PRM.steps*X.times*(pd?.6:1), val=x=>x.s/x.w.length+X.prior*Math.max(-8,x.a.v-top.v); let alive=c, out=[], used=0, i=0;
  for(let r=1;r<=rounds;r++){
    do { K.begin(S,seat); const V=deal(rand), rng=V.rng; i++; for(const x of alive){ K.deal(i,seat); const T=K.play(V,x.a); T.rng=rng; const [w,d]=K.on(T,H), q=seat==='A'?w:1-w; K.end(); used+=d; x.s+=q; x.w.push(q); yield; } } while(used<lim*r/rounds);
    alive.sort((x,y)=>val(y)-val(x)); const keep=r===rounds?1:Math.ceil(alive.length/2), stay=(x,j)=>j<keep||r<rounds&&must(x.a); out=alive.filter((x,j)=>!stay(x,j)).concat(out); alive=alive.filter(stay); }
  const R=done(alive.concat(out),false), b=R.list[0]; for(const x of R.list){ const n=Math.min(b.n,x.n); let d=0; for(let j=0;j<n;j++) d+=b.w[j]-x.w[j]; x.gap=d/n; }      // how much worse than the best, on the deals both were tried on
  return R; }

// ---------- which of them to say first. Between moves that come out the same, one with a purpose goes before taking a credit or drawing
const FIRM = {take:9,adv:5,op:5,event:5,install:5,use:5,trashc:4,run:4,untag:4,purge:4,rez:3,arm:2,draw:1,credit:0,end:-1};
const finishes = (S,a) => { if(a.t!=='adv'||a.p!=null&&a.p!=='r') return false; const r=S.sites[+a.s].root, c=r&&card(S,r.u); return !!(c&&c.pts&&!c.div&&c.req-r.prog<=1); };
// a project that can be finished this turn is finished, unless something else is clearly better
const inReach = (S,a) => { if(a.t!=='adv'||a.p!=null&&a.p!=='r') return false; const r=S.sites[+a.s].root, c=r&&card(S,r.u); return !!(c&&c.pts&&!c.div&&c.req-r.prog<=Math.min(S.clicks,S.A.cred)); };
// a firewall that hurts and can be cut for little is cut, unless letting it fire is clearly better: a hand and a rig are worth more than a few credits
const MILD=['end','poor','gain','inst','bran','ani','padv'];
function cheapCut(S,L){ if(!S.pend.length||S.pend[0].k!=='enc') return null; const I=E.iceOf(S,S.run.k)[S.run.pos-1], f=card(S,I.u), all=(1<<f.subs.length)-1, cut=S.set?S.run.cut:0, left=f.subs.filter((s,i)=>!(cut&(1<<i))); if(!left.some(s=>!MILD.includes(s[0]))||left.some(s=>s[0]==='end')) return null;
  const hit=left.reduce((n,s)=>n+(['dmg','dj'].includes(s[0])?s[1]:0),0), c=L.filter(a=>a.t==='brk'&&(cut|a.m)===all&&(hit>1||card(S,a.u).id!=='mayfly')).map(a=>({a,n:E.breakCost(S,a.u,I.u,left.length)})).sort((x,y)=>x.n-y.n)[0]; return c&&c.n*3<=E.avail(S)?{a:c.a,n:c.n,margin:hit>1?X.now:X.near}:null; }
function order(S,R){ const l=R.list.slice(); if(R.sure||l.length<2) return l;
  if(S.pend.length){ if(l[0].a.t==='fire'){ const c=cheapCut(S,l.map(x=>x.a)), o=c&&l.find(x=>x.a===c.a); if(o&&o.gap<=c.margin){ l.splice(l.indexOf(o),1); l.unshift(o); } } return l; }
  const b=l[0], s=inReach(S,b.a)?null:l.filter(x=>inReach(S,x.a)&&x.gap<=(finishes(S,x.a)?X.now:X.near)).sort((x,y)=>finishes(S,y.a)-finishes(S,x.a)||x.gap-y.gap)[0]; if(s){ l.splice(l.indexOf(s),1); l.unshift(s); return l; } if(FIRM[b.a.t]<=1){ const o=l.filter(x=>x.gap<=X.tie&&FIRM[x.a.t]>=3&&x.v>b.v-3).sort((x,y)=>x.gap-y.gap)[0]; if(o){ l.splice(l.indexOf(o),1); l.unshift(o); } } return l; }
const real=(L,a)=>L.find(y=>kitSame(y,a)&&y.u===a.u)||L.find(y=>kitSame(y,a)), kitSame=(x,y)=>['t','u','k','s','p','m','i','to','x'].every(q=>(x[q]==null?null:String(x[q]))===(y[q]==null?null:String(y[q])));
// the table after a move that shows nothing new and leaves the turn with this seat, or null
const go = (T,a,seat) => { const N=a&&E.apply(T,a); return N&&N.phase==='play'&&N.cur===T.cur&&E.actor(N)===seat&&!N.pend.length&&!N.run?N:null; };
// "Take a credit" and then something that could just as well be done right away, with the same table at the end: then that goes first
function* lead0(S,seat){ const R=yield* look(S,seat), l=order(S,R), a=l[0].a; if(R.sure||S.pend.length||a.t!=='credit'||S.clicks<2) return {R,l};
  let A=S, n=0, q=a; while(q&&q.t==='credit'){ A=go(A,real(E.legal(A),q),seat); n++; if(!A||!A.clicks) return {R,l}; q=real(E.legal(A),order(A,yield* look(A,seat))[0].a); }
  const b=q&&FIRM[q.t]>=2&&q.t!=='run'?real(E.legal(S),q):null; if(!b||shows(S,seat,b)) return {R,l};
  let x=go(S,b,seat); while(x&&n--) x=x.clicks?go(x,real(E.legal(x),a),seat):null; const y=x&&go(A,q,seat); if(!y||seen(x,seat)!==seen(y,seat)) return {R,l};
  return {R,l:[Object.assign({},l[0],{a:b}),...l.filter(z=>z.a.t!=='credit'&&idea(S,z.a)!==idea(S,b))]}; }
// The Syndicate would score this turn anyway, but only after other things: the project goes first, when all the rest can still be done.
// It comes to the same table, and what scoring gives or frees is there to use.
const rootOf = (S,a) => a.t==='adv'&&(a.p==null||a.p==='r')&&S.sites[+a.s].root?S.sites[+a.s].root.u:null;
function* lead(S,seat){ const q=yield* lead0(S,seat), a=q.l[0].a; if(seat!=='A'||S.pend.length||q.R.sure||inReach(S,a)) return q; const L=E.legal(S), can=L.filter(x=>inReach(S,x)); if(!can.length) return q;
  const rest=[]; let T=S, x=real(L,a), hit=null;
  while(x&&rest.length<6){ if(finishes(T,x)){ hit=rootOf(T,x); break; } rest.push([x,rootOf(T,x)]); if(shows(T,seat,x)) break; T=go(T,x,seat); if(!T) break; x=real(E.legal(T),(yield* lead0(T,seat)).l[0].a); }
  const f=hit!=null&&can.find(y=>rootOf(S,y)===hit); if(!f) return q;
  T=S; for(let y=f;y;y=T&&E.legal(T).find(z=>rootOf(T,z)===hit)) T=go(T,y,seat); if(!T) return q;
  for(const [y,r] of rest){ if(r===hit) continue; const z=T.sites.length===S.sites.length||y.s==null&&!/^\d/.test(String(y.k!=null?y.k:y.to)); if(!z) continue; T=go(T,real(E.legal(T),y),seat); if(!T) return q; }
  return {R:q.R,l:[Object.assign({},q.l[0],{a:f}),...q.l.filter(z=>idea(S,z.a)!==idea(S,f)&&idea(S,z.a)!==idea(S,a))]}; }
// two suggestions are only worth reading when they are different ideas
const idea = (S,a) => { const c=a.u!=null&&a.t!=='brk'?card(S,a.u):null; return a.t==='run'||a.k!=null&&(a.t==='event'||a.t==='use')?'run '+a.k:a.t==='install'&&c.k==='fw'?'guard '+a.to:a.t==='install'?'install '+c.n:a.t==='op'||a.t==='event'?'play '+c.n:a.t==='brk'?'cut '+a.m:a.t+(a.s!=null?a.s:'')+(a.k!=null?a.k+a.p:'')+(c?c.n:''); };

// ---------- does the move show this player something new? Then the plan ends there
function shows(S,seat,a){ const K=kitOf(S), rand=diceOf(S,seat); if(a.t==='run'||a.t==='draw') return true; const deal=K.begin(S,seat); let was=null; for(let i=0;i<4;i++){ const s=seen(K.play(deal(rand),a),seat); if(was!=null&&s!==was) return true; was=s; } return false; }

// ---------- the words
const runOf = a => a.t==='run'||a.k!=null&&(a.t==='event'||a.t==='use')?a.k:null;
const listed = l => l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l[l.length-1];
const open3 = S => ['R','H'].filter(k=>!E.iceOf(S,k).length).map(k=>E.srvName(S,k));
// plan: the steps after this one, or null while they aren't known yet
function reason(S,V,seat,a,plan){
  const K=kitOf(S), p=S[seat], cr=p.cred, max=S.set?E.SG.handMax(S,seat):5, h=p.hand.length, was=E.legal(S), later=plan||[], c=a.u!=null?card(S,a.u):null;
  if(S.pend.length) return K.why(V,seat,a);
  if(a.t==='end') return 'Nothing else is worth doing this turn.';
  if(a.t==='credit'){
    const next=later.find(x=>x.a.t!=='credit'&&!was.some(y=>K.same(y,x.a))); if(next){ const q=next.a, d=q.u!=null&&['install','event','op'].includes(q.t)?card(S,q.u):null, n=d&&(d.s==='B'?S.set?E.SG.priceB(S,q.u):d.cost:q.t==='op'?d.cost:null); return n>cr?`${d.n} costs ${n} and you have ${cr}.`:`Then you can ${low1(next.label)}.`; }
    const run=later.find(x=>runOf(x.a)!=null); if(run) return `You run on ${E.srvName(S,runOf(run.a))} next, and credits get you through firewalls.`;
    if(seat==='A'){ let un=0, some=false; for(const k of E.servers(S)) for(const I of E.iceOf(S,k)) if(!I.rez&&I.arm){ un+=card(S,I.u).rez; some=true; } if(un>cr) return `Your sleeping firewalls need ${crs(un)} to wake up and you have ${cr}.`;
      const s=S.sites.find(x=>x.root&&card(S,x.root.u).pts), left=s?card(S,s.root.u).req-s.root.prog:0; if(s&&left>cr) return `Finishing ${card(S,s.root.u).n} takes ${crs(left)} and you have ${cr}.`;
      const o=p.hand.map(u=>card(S,u)).filter(x=>x.k==='op'&&x.cost>cr&&x.cost<=cr+3).sort((x,y)=>x.cost-y.cost)[0]; if(o) return `${o.n} costs ${o.cost} and you have ${cr}.`;
      const w=p.hand.map(u=>card(S,u)).filter(x=>x.k==='fw'&&x.rez>cr).sort((x,y)=>x.rez-y.rez)[0]; if(w) return `${w.n} in your hand needs ${crs(w.rez)} to wake up and you have ${cr}.`;
      return cr<5?`You have ${crs(cr)}, and guarding and advancing both cost credits.`:some?'Your firewalls are paid for, and more credits let you advance as well.':'Firewalls, assets and advances all cost credits.'; }
    const w=p.hand.map(u=>[card(S,u),u]).filter(([x])=>x.k!=='event'||!x.run).map(([x,u])=>[x.n,S.set?E.SG.priceB(S,u):x.cost]).filter(x=>x[1]>cr).sort((x,y)=>x[1]-y[1])[0]; if(w) return `${w[0]} costs ${w[1]} and you have ${cr}.`;
    return cr<5?`You have ${crs(cr)}, too few to get through much.`:`You have ${crs(cr)}. More of them get you deeper into a run.`; }
  if(a.t==='draw'){
    if(seat==='A'){ if(!p.hand.some(u=>card(S,u).pts)&&!S.sites.some(x=>x.root&&card(S,x.root.u).pts)) return 'You have no project to work on, so go and find one.'; const o=open3(S); if(o.length&&!p.hand.some(u=>card(S,u).k==='fw')) return `You hold no firewall, and nothing guards ${listed(o)}.`; }
    else { const FT={wall:'walls',lock:'locks',hunter:'hunters'}, has=t=>S.B.rig.some(x=>[t,'any'].includes(card(S,x.u).brk)), no=Object.keys(FT).filter(t=>!has(t)); if(h<=2) return `You hold only ${E.plural(h,'card')}, and cards protect you from damage.`; if(no.length&&!p.hand.some(u=>card(S,u).brk)) return no.length===3?'You have nothing that breaks firewalls yet, so look for it.':`You have nothing that breaks ${listed(no.map(t=>FT[t]))} yet, so look for it.`; }
    return h<=2?`You hold only ${E.plural(h,'card')} and need more options.`:h<max?`You hold ${wd(h)} cards and can keep ${wd(max)}, so there is room for more.`:'A better card can take the place of one you don’t need.'; }
  let t=K.why(V,seat,a);
  // "this turn" is a promise: only when the plan does it. (While the plan isn't known, it isn't said either.)
  const goal=a.t==='adv'&&(a.p==null||a.p==='r')?S.sites[+a.s].root.u:a.t==='install'&&c.pts?a.u:null;
  if(goal!=null&&/this turn/.test(t)){ const g=card(S,goal), r=a.t==='adv'?S.sites[+a.s].root:null, left=g.req-(r?r.prog+1:0);
    if(!later.some(x=>x.done===goal)) t=left<=3?`${g.n} then needs ${wd(left)} more, for ${E.plural(g.pts,'point')}.`:`${g.n} needs ${wd(left)} more advances for ${E.plural(g.pts,'point')}, so make a start.`; }
  return t; }
function other(S,a){ const R=S.run, B=S.B; return a.t==='jack'?`You keep your ${crs(B.cred)} and ${E.plural(B.hand.length,'card')}, and see nothing.`:a.t==='go'?R.pos?'You go on and take the risk.':'You see what is there, whatever it is.':a.t==='fire'?'You save your credits and take what it does.':a.t==='leave'?'You keep your credits, and they keep the card.':''; }
function aimOf(S,seat,plan){ const f=plan.find(x=>x.done!=null); if(f){ const c=card(S,f.done), n=S.A.pts+c.pts; return `score ${c.n} for ${E.plural(c.pts,'point')}${n>=(S.set?E.SG.winAt(S):7)?' and win':''}`; }
  if(seat==='B'&&plan.length>1){ const r=plan.find(x=>runOf(x.a)!=null); if(r) return `get ready, then run on ${E.srvName(S,runOf(r.a))}`; } return ''; }

// ---------- all of it, a little at a time
function* steps(S,seat){
  if(S.phase!=='play'||E.actor(S)!==seat) return null; const legal=E.legal(S), pd=S.pend[0], K=kitOf(S); if(!legal.length||pd&&(legal.length<2||!RUNQ.includes(pd.k))) return null;
  const {R,l}=yield* lead(S,seat), out={list:[],plan:[],aim:'',more:'',close:false,ready:false}, first=real(legal,l[0].a)||legal[0];
  const say=(a,plan,or)=>({a,label:K.label(R.V,a),why:or&&pd&&other(S,a)||reason(S,R.V,seat,a,plan)}); out.list.push(say(first,null));
  const alts=R.sure?[]:l.slice(1).filter(x=>x.gap<=X.near&&x.a.t!=='end').map(x=>({gap:x.gap,a:real(legal,x.a)})).filter(x=>x.a&&idea(S,x.a)!==idea(S,first));
  // the other idea: not one that comes later in the same plan, and never with the same reason
  const second=done=>{ out.list.length=1; out.close=false; for(const x of alts){ if(done.includes(idea(S,x.a))) continue; const s=say(x.a,null,true); if(!s.label||s.label===out.list[0].label||s.why===out.list[0].why) continue; out.list.push(s); out.close=Math.abs(x.gap)<X.close&&!finishes(S,first)&&first.t!=='take'; break; } }; second([]);
  if(pd){ out.ready=true; return out; }
  yield out;
  // the rest of the turn: what it would say after each of these moves, for as long as nothing new turns up
  let T=S, a=first;
  for(let i=0;i<8;i++){ const st={a,label:K.label(T,a),idea:idea(T,a),done:finishes(T,a)?T.sites[+a.s].root.u:null}; out.plan.push(st); if(a.t==='end') break;
    if(shows(T,seat,a)){ out.more=runOf(a)!=null?'run':'new'; break; } const N=E.apply(T,a); if(N.phase!=='play'||N.cur!==T.cur||E.actor(N)!==seat) break; if(N.pend.length||N.run){ out.more='ask'; break; }
    T=N; a=real(E.legal(T),(yield* lead(T,seat)).l[0].a); if(!a) break; }
  out.list=[say(first,out.plan.slice(1))]; second(out.plan.map(x=>x.idea));
  if(out.plan.some(x=>x.done!=null)) out.close=false; out.aim=aimOf(S,seat,out.plan); out.ready=true; return out; }
function advise(S,seat){ const it=steps(S,seat); for(;;){ const r=it.next(); if(r.done) return r.value; } }
return {steps, advise, seen, X, look, finishes, inReach, cheapCut};      // (the last four for the tests)
})();
AI.advise = COACH.advise;
