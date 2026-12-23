// ---------- saved games ----------
function summarize(g,s){
  try{ if(!s){ const st=P.replay(g); s=st[st.length-1]; } }catch(e){ return; }
  const a=E.actor(s), n=g.names;
  g.sum = s.phase==='over' ? `Finished: ${n[s.winner.who]} (${SIDE[s.winner.who]}) won`
    : !g.mySeat && !g.table && g.role==='join' ? 'Waiting for the host’s invite'
    : !s.turn ? `Opening hands, ${n[a]} to choose`
    : `Turn ${Math.ceil(s.turn/2)}, ${s.A.pts} to ${s.B.pts}, ${n[a]} to play`;
}
function saveStore(){ if(G && S){ G.updated=Date.now(); summarize(G,S); } LS.set('games',games); LS.set('cur', G && !ui.home && !G.lesson ? G.gid : null); }
function decorate(N){ N.names=Object.assign({},G.names); return N; }
function makeGame(o){ const gid=o.gid||P.newGid();
  return Object.assign({created:Date.now(),updated:Date.now(),names:{A:'Player 1',B:'Player 2'},moves:[],role:'local',hostSeat:null,mySeat:null,oneSeat:null,xAt:0,hadX:false,
    net:{internet:false,sound:false},joined:false,sentJnet:false,sentJsnd:false,exp:{},buf:{},warn:null,sndLast:[],set:null,known:(o.role||'local')!=='join'},o,{gid}); }
// Which cards a game uses comes with the host's invite. Until that is here, moves are kept back: they'd mean nothing.
const NEWER='This game uses cards this copy of Blackwire doesn’t have yet. Close Blackwire and open it again to update it.';
function learnSet(g,ch){
  if(g.known) return false; const set=E.SG.setFrom(ch); if(set===undefined){ g.newer=true; return false; } delete g.newer; g.set=set; g.known=true; SYNC.reset(g); return true;
}
function unhold(g){ const l=g.held; if(!l||!g.known) return; delete g.held; l.forEach(h=>onText(...h)); }
function safeReplay(g){
  let st=[P.fresh(g)];
  for(let i=0;i<g.moves.length;i++){ try{ st=P.step(st,g.moves[i]); }catch(e){ g.moves.length=i; g.warn='Some moves couldn’t be played. Tap Resend on the other phone.'; break; } }
  return st;
}

/*GAMEOPS*/
function openGame(gid, opts={}){
  G=games[gid]; if(!G) return;
  if(ui.nearBox){ ui.nearBox=false; NEAR.browse(null); } ui.asTable=ui.joinBox=false;
  enter(opts); ui.fresh=!G.moves.length;                              // nothing of it known here yet: catch up without acting it out
  if(G.net.internet){ ui.quietUntil=Date.now()+4000; ui.quietCap=Date.now()+6000; NET.connect(G.gid); } else NET.disconnect();
  if(looking(G) && G.net.internet && !LOOK[G.gid]) startLook(G);
  if(isNet() && (G.mySeat || G.table)){ const lines=[]; const al=alertLine(); if(al) lines.push(al); if(G.net.internet){ lines.push(P.msgR(G)); NET.publish(G.gid,lines); } else if(al) sendAll(lines); }
}
function enter(opts={}){ ui.theirs=false;          // put G on the table, wherever it had got to
  tok++; Q.length=0; playing=false; stack=safeReplay(G); S=decorate(stack[stack.length-1]); applied=G.moves.length;
  Object.assign(ui,{home:false,over:false,overSeen:S.phase==='over'?S.v:null,gate:null,recap:null,sheet:null,place:null,moving:null,peek:false,brk:null,focus:null,cap:'',at:'',sure:-1,lastActor:E.actor(S)||S.cur,tbase:S,invite:null});
  if(shared() && G.role==='local' && prefs.gate && prefs.hide && S.phase==='play') ui.gate=E.actor(S);
  WORLD.targets(null); lastModel=''; V=S; saveStore(); syncWorld(V,true); settle(); if(S.run==null) goBoard(RM?0:1300);
}
function goHome(){ tok++; Q.length=0; playing=false; clearTimeout(aiT); ui.home=true; ui.sheet=null; ui.place=null; ui.over=false; ui.gate=null; ui.recap=null; ui.invite=null; WORLD.targets(null); if(!ui.joining){ NET.disconnect(); if(SND.started){ SND.stop(); SFX.hold(false); } } G=null; S=null; V=null; stack=[]; saveStore(); WORLD.home(900); SFX.music('home'); render(); }
// ---------- messages between phones ----------
function alertUrl(seat){ const q=new URLSearchParams({g:G.gid,s:seat,h:G.hostSeat||'A',a:G.names.A,b:G.names.B,c:E.SG.setCode(G.set)}); return location.origin+location.pathname+'?'+q.toString(); }
function turnAlert(before, N){   // push to the other player's ntfy topic when the turn passes to them
  const me=G.table?E.actor(before):G.mySeat;       // the table plays for the player whose turn it was
  if(!G.net.internet || G.oneSeat || !me) return;
  const other=opp(me), id=(G.alertIds||{})[other]; if(!id) return;
  const over=N.phase==='over', next=E.actor(N), prevA=E.actor(before);
  if(!over && (next!==other || prevA===other)) return;
  if(NET.here(other)) return;                  // they're looking at the game right now: no push needed
  const what=N.log.filter(l=>l.v>before.v).map(l=>(l.w?N.names[l.w]+' ':'')+l.t).slice(-3).join(' ').slice(0,200) || (N.names[me]+' moved.');
  ALERT.push(id, over?'Blackwire: game over':'Blackwire: your turn', `${what} · check ${P.stateHash(N)}`, alertUrl(other));
}
function sendMove(i){
  const m=P.msgM(G,i,P.check(S)), al=alertLine();
  if(G.net.internet){ const lines=[m]; if(al) lines.unshift(al); if(G.role==='join'&&!G.table&&!G.sentJnet&&G.hostSeat){ lines.unshift(P.msgJ(G)); G.sentJnet=true; } NET.publish(G.gid,lines); }
  if(G.net.sound && SND.started){ const lines=[m]; if(al) lines.unshift(al); if(G.role==='join'&&!G.sentJsnd){ lines.unshift(P.msgJ(G)); G.sentJsnd=true; } chirp(lines); }
  saveStore();
}
function chirp(lines){           // pack short messages into chirps of up to ~120 characters
  const out=[]; let cur='';
  for(const l of lines){ if(cur && cur.length+1+l.length>120){ out.push(cur); cur=''; } cur=cur?cur+'\n'+l:l; }
  if(cur) out.push(cur);
  out.forEach(p=>SND.send(p)); G.sndLast=(G.sndLast||[]).concat(out).slice(-3); saveStore();
}
function checksOf(g){ let st=[P.fresh(g)]; return g.moves.map(c=>{ st=P.step(st,c); return P.check(st[st.length-1]); }); }
const hello = () => G.role==='join' && !G.table ? (G.hostSeat?P.msgJ(G):null) : G.hostSeat?P.msgN(G):null;
function alertLine(g, force){   // tell the other phone where to push my turn alerts (only when it changed)
  g=g||G; if(!g || !g.mySeat || g.role==='local') return null;
  const want=myAlert()||'-'; if(!force && g.sentA===want) return null;
  if(!force && want==='-' && !g.sentA) return null;
  g.sentA=want; return P.msgA(g,g.mySeat,myAlert());
}
function fullSync(from=0){
  const h=hello(); if(!h) return [];
  // both names and the host side, so a phone that only knows the code can ask which player it is
  const ch=checksOf(G), lines=[P.msgN(G)]; if((G.role==='join' && !G.table) || G.joined) lines.push(P.msgJ(G)); for(let i=from;i<G.moves.length;i++) lines.push(P.msgM(G,i,ch[i]));
  if(G.oneSeat) lines.push(P.msgX(G,G.oneSeat)); else if(G.hadX) lines.push(P.msgY(G,G.mySeat||G.hostSeat));
  if(G.mySeat && (prefs.alerts || G.sentA)) lines.push(alertLine(G,true));
  return lines;
}
function sendAll(lines){ if(!lines.length) return; if(G.net.internet) NET.publish(G.gid,lines); if(G.net.sound&&SND.started) chirp(lines); }
function sndLastLines(){
  if(G.sndLast&&G.sndLast.length) return G.sndLast;
  const i=G.moves.length-1, lines=[hello()];
  if(i>=0){ const ch=checksOf(G); lines.push(P.msgM(G,i,ch[i])); }
  return [lines.filter(Boolean).join('\n')].filter(Boolean);
}
function resend(){
  if(!isNet()) return; let did=[];
  if(G.net.internet){ SYNC.force(G); did.push(NEAR.has(G.gid)?'nearby':'internet'); }       // everyone takes this device's copy
  if(G.net.sound && SND.started){ const last=sndLastLines(); last.forEach(p=>SND.send(p)); did.push('sound'); }
  G.warn=null; saveStore(); render();
  toast(did.length?'Resent':'Nothing to resend with', did.length?`Sent again by ${did.join(' and ')}.`:'Turn on internet or sound in Connection settings.');
}
// ---------- incoming ----------
function onText(text, via, time){
  if(SYNC.line(text)) return;
  const m=P.parse(text); if(!m) return;
  let g=games[m.gid];
  if(ui.quietUntil>Date.now()) ui.quietUntil=Math.min(ui.quietCap||0, Math.max(ui.quietUntil, Date.now()+1500));
  if(!g){
    if(m.type!=='N') return;
    if(ui.joining && via==='sound'){ g=games[m.gid]=makeGame({gid:m.gid,role:'join',net:{internet:false,sound:true}}); applyN(g,m); ui.joining=null; openGame(m.gid); toast('Joined!', `You’re playing ${esc(m.name)}. Moves will chirp between the phones.`); return; }
    if(G && isNet() && !ui.home && !(G.inv||[]).includes(m.gid)){ ui.invite=Object.assign({},m,{via}); renderLayer(); }
    return;
  }
  const cur = g===G; let changed=false, rewrite=false, newMoves=false;
  if(looking(g)) noteLook(g,m);
  if(m.type==='N' && learnSet(g,m.opts)){ changed=true; if(cur) rewrite=true; }
  if(m.type==='M' && !g.known){ if((g.held=g.held||[]).length<900) g.held.push([text,via,time]); return; }
  if(m.type==='N'){      // a phone joining by code takes its side in decideJoin(), once it has read the game
    if(g.table && (g.hostSeat!==m.hostSeat || g.names[m.hostSeat]!==m.name)){ g.hostSeat=m.hostSeat; g.names[m.hostSeat]=m.name; if(!g.joined) g.names[opp(m.hostSeat)]='Guest'; changed=true; if(cur) NEAR.relabel(); } }
  else if(m.type==='J'){ if(g.role==='host' || (g.table && g.hostSeat)){ const s=opp(g.hostSeat); if(g.names[s]!==m.name||!g.joined){ const first=!g.joined; g.names[s]=m.name; g.joined=true; changed=true; if(cur) NEAR.relabel(); if(first&&cur&&!quiet()){ snd('join'); hap('ok'); toast(`${esc(m.name)} joined`, g.table?'Everyone is here.':'Connected. Moves now appear on both phones.'); } } } }
  else if(m.type==='M'){
    const r=SYNC.move(g,m,via);
    if(r && r.disagree!==undefined){ g.warn=`The phones disagree about move ${r.disagree+1}. Tap Resend on the other phone.`; changed=true; }
    else if(r){ changed=true; rewrite=r.rewrite; newMoves=r.newMoves; if(r.lost.length) g.mineAt=-1;
      if(cur && (r.mine || r.crossed)) r.crossed?toast('Take-back cancelled','The take-back crossed with the next move, so that move stands.'):toast('Already played','That turn had just been played on another device, so that move counts.'); }
  }
  else if(m.type==='X'){ if(g.oneSeat!==m.seat){ g.oneSeat=m.seat; g.hadX=true; changed=true; if(cur && g.mySeat && g.mySeat!==m.seat && !quiet()) toast('Watching live', `${esc(g.names[m.seat])} is playing both sides on their phone. You’ll see every move here.`); } }
  else if(m.type==='A'){ if(m.seat!==g.mySeat){ g.alertIds=g.alertIds||{}; if((g.alertIds[m.seat]||null)!==m.id){ g.alertIds[m.seat]=m.id; changed=true; } } }
  else if(m.type==='Y'){ if(g.oneSeat){ g.oneSeat=null; changed=true; if(cur) ui.gate=null; if(cur && g.mySeat && !quiet()) toast('Two phones again','Normal turns resume.'); } }
  else if(m.type==='R'){ handleR(g,m,via,time); return; }
  if(!changed) return;
  if(cur) syncCurrent(rewrite, newMoves); else { summarize(g); LS.set('games',games); }
  if(g.held) unhold(g);
}
function handleR(g,m,via,time){
  if(via==='internet' && time && Date.now()/1000-time>120) return;           // old request replayed by since=all
  if(!g.mySeat && g.role!=='host' && !(g.table && g.hostSeat)) return;
  const have=g.moves.length;
  const was=G; if(g!==G){ /* answer for a game that isn't open: use its own data */ }
  const send=(lines)=>{ if(g.net.internet) NET.publish(g.gid,lines); if(via==='sound' && g.net.sound && SND.started && g===G) chirp(lines); };
  if(m.n < have || !m.n){ G=g; const lines=fullSync(m.n); G=was; send(lines); }
  else if(m.n > have && Date.now()-(g.lastR||0)>30000){ g.lastR=Date.now(); G=g; const r=P.msgR(g); G=was; send([r]); }
}
// ---------- joining by code: new guest, or this phone taking over a player in a game already under way ----------
// A phone that enters a code it doesn't have reads the game from the relay first. A fresh invite (no guest, no moves)
// joins as the guest; a game under way asks "Which player are you?". Nothing found: ask any phone that has it to resend.
const LOOK={};          // gid -> {N, J, read, none, t}
const looking = g => !!(g && g.role==='join' && !g.mySeat && !g.table);
async function startLook(g){
  const L=LOOK[g.gid]={N:null,J:null,read:false,none:false}; renderLayer();
  const hist=await NET.history(g.gid);
  if(LOOK[g.gid]!==L || !looking(g)) return;
  if(hist) hist.forEach(r=>r.lines.forEach(t=>onText(t,'internet',r.time)));
  else await sleep(3000);                   // relay unreachable: go by what the live connection brings
  if(LOOK[g.gid]!==L) return;
  L.read=true; decideJoin(g);
}
function noteLook(g,m){
  const L=LOOK[g.gid]; if(!L) return;
  if(m.type==='N') L.N=m; else if(m.type==='J') L.J=m; else if(m.type!=='M') return;
  if(L.read){ clearTimeout(L.t); L.t=setTimeout(()=>decideJoin(g),250); }   // a resend arrives as one batch: decide after it
}
function decideJoin(g){
  const L=LOOK[g.gid]; if(!L || !L.read || !looking(g)) return;
  if(L.N && !L.J && !g.moves.length && !g.hadX){        // a fresh invite: join as the guest
    delete LOOK[g.gid]; applyN(g,L.N); summarize(g); LS.set('games',games);
    if(g===G){ openGame(g.gid); toast('Connected', `Joined ${esc(L.N.name)}’s game.`); }
    return;
  }
  if(L.N){                                              // under way: show the real names, ask who this is
    g.names[L.N.hostSeat]=L.N.name; if(L.J) g.names[opp(L.N.hostSeat)]=L.J.name;
    if(g===G && !(ui.sheet && ui.sheet.k==='seat')){ ui.sheet={k:'seat'}; if(S) decorate(S); render(); }
    return;
  }
  if(!L.none){ L.none=true; if(g.net.internet) NET.publish(g.gid,[P.msgR(g)]); }   // nothing yet: a phone that has the game answers
  if(g===G) renderLayer();
}
function pickSeat(s){
  const g=G, L=g&&LOOK[g.gid]; if(!L || !L.N || !/^[AB]$/.test(s)) return;
  const h=L.N.hostSeat; delete LOOK[g.gid]; ui.sheet=null;
  if(s!==h && !L.J) applyN(g,L.N);           // nobody has joined yet: take the open side as a new guest
  else { Object.assign(g,{role:s===h?'host':'join',hostSeat:h,mySeat:s,joined:true,sentJnet:true}); g.names[h]=L.N.name; if(L.J) g.names[opp(h)]=L.J.name; }
  summarize(g); LS.set('games',games); openGame(g.gid); NEAR.relabel();
  toast(`You’re ${esc(g.names[s])}`, `This phone plays ${esc(g.names[s])}’s side (${SIDE[s]}) now, at move ${g.moves.length}. If another device is still open as ${esc(g.names[s])}, play on just one of them.`);
}
function seatSheet(){
  const L=LOOK[G.gid]||{}, N=L.N; if(!N) return '';
  const h=N.hostSeat, o=opp(h), n=G.moves.length, guest=L.J?L.J.name:null;
  const b=s=>`<button class="btn ${s==='A'?'syn':'gh'}" data-act="seatpick" data-s="${s}">${s===h?esc(N.name):guest?esc(guest):'Join as '+esc(P.cleanName(myName)||'Guest')}<small>${SIDE[s]}, ${s===h?'started the game':guest?'joined the game':'the open side'}</small></button>`;
  return `<h2>Found game ${G.gid}</h2><p>${esc(N.name)} against ${guest?esc(guest):'an open side'}, ${n} move${n===1?'':'s'} so far.</p><h3>Which player are you?</h3>
   <div class="stack">${b(h)}${b(o)}</div>
   <p class="dimt" style="margin-top:10px">This phone takes over that player’s side and catches up on every move. If another device is still open as the same player, play on just one of them.</p>
   <div class="stack"><button class="btn" data-act="joincancel">Cancel</button></div>`;
}
function applyN(g,m){ learnSet(g,m.opts); g.hostSeat=m.hostSeat; g.mySeat=opp(m.hostSeat); g.names[m.hostSeat]=m.name; g.names[g.mySeat]=P.cleanName(myName)||'Guest';
  if(g.net.internet && !g.sentJnet){ NET.publish(g.gid,[P.msgJ(g),alertLine(g)].filter(Boolean)); g.sentJnet=true; }
  if(g===G) NEAR.relabel(); }
function syncCurrent(rewrite, newMoves){
  let start=applied; const news=[];
  if(rewrite){ stack=[P.fresh(G)]; start=0; }
  for(let i=start;i<G.moves.length;i++){
    try{ stack=P.step(stack,G.moves[i]); }
    catch(e){ G.moves.length=i; G.warn=`Move ${i+1} from the other phone couldn’t be played here. Tap Resend on their phone.`; break; }
    const x=G.exp[i], top=stack[stack.length-1]; if(x){ if(x!==P.check(top)) G.warn=`Move ${i+1} doesn’t match the other phone. Tap Resend on either phone.`; else { delete G.exp[i]; if(i===G.moves.length-1) G.warn=null; } }
    news.push(decorate(top));
  }
  applied=G.moves.length; const N=decorate(stack[stack.length-1]);
  if(rewrite || !(G.mySeat||G.table) || Q.length+news.length>14 || (ui.fresh && quiet() && news.length)) jump(N);          // too much to act out, or a different past: go straight there
  else if(news.length){ if(newMoves && !quiet() && !isTable() && !news.every(ownElsewhere)) hap('medium'); news.forEach(n=>setState(n,false)); }
  else { S.names=N.names; if(V) V.names=N.names; saveStore(); if(!playing) render(); }
}
NET.onText=onText; SND.onText=onText;
const asG = (g,f) => { const was=G; G=g; try{ return f(); }finally{ G=was; } };
SYNC.setup({games:()=>games, cur:()=>ui.home?null:G,
  start:g=>[P.fresh(g)], step:(st,c)=>P.step(st.slice(),c), hash:st=>P.stateHash(st[st.length-1]), undo:c=>c==='u',
  moves:(g,from)=>{ const ch=checksOf(g); return g.moves.slice(from).map((_,k)=>P.msgM(g,from+k,ch[from+k])); },
  full:g=>asG(g,()=>fullSync()), ask:g=>P.msgR({gid:g.gid,moves:[]}),
  connect:g=>{ ui.quietUntil=Date.now()+4000; ui.quietCap=Date.now()+6000; NET.connect(g.gid); NET.publish(g.gid,[asG(g,()=>alertLine()),P.msgR(g)].filter(Boolean)); },
  renew:g=>{ g.sentA=null; }, busy:()=>quiet(), save:()=>saveStore(), refresh:()=>{ if(!ui.home && S) render(); }, toast});
// the label other devices see in their Join nearby list
NEAR.describe = gid => { const g=games[gid]; if(!g||!g.hostSeat) return ''; const h=g.names[g.hostSeat]||'Host', o=opp(g.hostSeat);
  return g.joined||(g.role==='join'&&g.mySeat) ? `${h} vs ${g.names[o]}` : `${h}’s game · waiting for a player (${SIDE[o]})`; };

function nearListHTML(){
  const l=NEAR.rooms;
  if(!l.length) return '<p class="dimt">Looking… On the other device, open Blackwire and tap <b>Host nearby</b>, or open the game you’re playing together.</p>';
  return l.map(r=>`<div class="gl"><div><b>${esc(r.label||'A game')}</b><span class="s">code <span class="code">${esc(r.gid)}</span>${games[r.gid]?', on this device too':''}</span></div><button class="btn" data-act="nearjoin" data-g="${esc(r.gid)}">Join</button></div>`).join('');
}
function refreshLive(){
  if(V && !ui.home) put('top',topHTML());
  const d=$('#diag'); if(d) d.textContent=SND.diag(G?' · move #'+G.moves.length:'');
  const n=$('#netst'); if(n) n.textContent=G&&G.net.internet?(ui.sheet&&ui.sheet.k==='link'||NEAR.has(G.gid)?netLine():'Internet: '+NET.status):(G&&!G.mySeat?'':'Off');
  const h=$('#shash'); if(h&&S) h.textContent=P.stateHash(S); const m=$('#smove'); if(m&&G) m.textContent=G.moves.length;
}
NET.onStatus=refreshLive; SND.onStatus=refreshLive;
SND.onLevel=lv=>{ const el=$('#lvl'); if(el) el.style.width=Math.min(100,Math.round(lv*500))+'%'; };

// ---------- lessons: a real game with a fixed deal, one instruction at a time ----------
const LDEAL='xi2cs';
const inHand=(w,id)=>{ const u=S[w].hand.find(x=>cardOf(x).id===id); return u; };
const cardSel=(w,id)=>()=>{ const u=inHand(w,id); return ui.place?null:`#hand .card[data-u="${u}"]`; };
const LES={
 1:{seat:'B',names:{A:'Syndicate',B:'You'},steps:[
  {say:'You’re the <b>Ghost</b>. The Syndicate keeps secret projects in this city. Get to them first: <b>7 points</b> wins.',btn:'Start'},
  {say:'The Syndicate goes first. Watch what they build.',play:()=>[{t:'install',u:inHand('A','harvest'),to:'n'},{t:'install',u:inHand('A','brick'),to:'0'},{t:'credit'}]},
  {say:'They put a card in <b>Site 1</b>, face-down, and stood a <b>firewall</b> in front of it. Somebody wants to keep that safe.',btn:'Next',hl:()=>'[data-lane=s1] .lb'},
  {say:'You need something to break in with. <b>Drag the Sledgehammer up</b> to install it.',hl:cardSel('B','sledge'),want:a=>a.t==='install'&&cardOf(a.u).id==='sledge'},
  {say:'Breaking walls costs credits. Take <b>+1</b>.',hl:()=>'[data-a=credit]',want:a=>a.t==='credit'},
  {say:'Now go in. <b>Pull the wire from Run to Site 1</b>, or tap Run and then the site.',hl:()=>ui.place?'[data-lane=s1] .lb':'#runb',want:a=>a.t==='run'&&a.k==='0'},
  {say:'It’s a <b>Brick</b>, and its one line ends your run. Your Sledgehammer cuts it for 2 credits.',hl:()=>'[data-act=dobrk]',want:a=>a.t==='brk'},
  {say:'You’re through, and nothing else is in the way.',hl:()=>'[data-a=go]',want:a=>a.t==='go'},
  {say:'A project. If you can see it, you can have it.',hl:()=>'[data-a=take]',want:a=>a.t==='take'},
  {say:'<b>2 points.</b> Next time there may be more firewalls, or a trap. A card that’s been advanced a lot isn’t always a project.',btn:'Now the other side',go:2}]},
 2:{seat:'A',names:{A:'You',B:'Ghost'},steps:[
  {say:'You’re the <b>Syndicate</b>. Finish your secret projects before the Ghost can steal them. <b>7 points</b> wins.',btn:'Start'},
  {say:'<b>Drag Quiet Harvest onto New site.</b> It goes in face-down, so the Ghost can’t tell what it is.',hl:()=>ui.place?'[data-lane=N] .lb':cardSel('A','harvest')(),want:a=>a.t==='install'&&cardOf(a.u).id==='harvest'&&a.to==='n'},
  {say:'Right now anyone could walk in. <b>Put Brick in front of Site 1.</b>',hl:()=>ui.place?'[data-lane=s1] .lb':cardSel('A','brick')(),want:a=>a.t==='install'&&cardOf(a.u).id==='brick'&&a.to==='0'},
  {say:'You pay for a firewall when the Ghost runs into it, so always keep a few credits. Take <b>+1</b>.',hl:()=>'[data-a=credit]',want:a=>a.t==='credit'},
  {say:'That was your last action. Here comes the Ghost.',play:()=>[{t:'run',k:'0'},{t:'fire'},{t:'credit'},{t:'credit'},{t:'credit'}]},
  {say:'Brick woke up for 1 credit and stopped them cold. Now finish the project: <b>tap Advance</b>. It needs 3.',hl:()=>'[data-act=advpick]',want:a=>a.t==='adv'},
  {say:'Once more. Each advance is 1 action and 1 credit.',hl:()=>'[data-act=advpick]',want:a=>a.t==='adv'},
  {say:'And the last one.',hl:()=>'[data-act=advpick]',want:a=>a.t==='adv'},
  {say:'<b>Scored, 2 points.</b> You can also leave a Honeypot in a site and advance that. The Ghost won’t know which is which.',btn:'Play a real game',go:'home'}]},
};
function startLesson(n){
  NET.disconnect(); const L=LES[n]; G=makeGame({gid:LDEAL,role:'local',names:Object.assign({},L.names)}); G.lesson={n,seat:L.seat,i:0,q:null}; enter();
}
const lstep=()=>LES[G.lesson.n].steps[G.lesson.i];
function lessonHTML(){ const s=lstep(), n=LES[G.lesson.n].steps.length; return s&&(!playing||s.play)?`<div class="les">${s.say}${s.btn?`<div class="bs"><span class="n">${G.lesson.i+1} of ${n}</span>${s.go?'<button class="btn" data-act="home">Done</button>':''}<button class="btn main" data-act="lesnext">${s.btn}</button></div>`:''}</div>`:''; }
function lessonStep(){ G.lesson.i++; G.lesson.q=null; const s=lstep(); if(s&&s.go){ prefs.seen['les'+G.lesson.n]=1; savePrefs(); } }
function lessonAllows(a){ const s=lstep(); if(s&&s.want&&s.want(a)){ lessonStep(); return true; } snd('error'); const el=$('.les'); if(el&&!RM) el.animate([{transform:'none'},{transform:'translateX(-7px)'},{transform:'translateX(7px)'},{transform:'none'}],{duration:260}); return false; }
let lesT=0;
function lessonTick(){
  clearTimeout(lesT); const s=lstep(), g=G; if(!s||!s.play) return;
  if(!g.lesson.q) g.lesson.q=s.play();
  if(!g.lesson.q.length){ lessonStep(); render(); return; }
  lesT=setTimeout(()=>{ if(G!==g||ui.home||playing) return; const a=g.lesson.q.shift(); if(a) commit(P.encode(a),false); },750*pace());
}
// the ring that shows where to tap
let ringEl=null;
function placeRing(){
  const f=G&&G.lesson&&!ui.home&&V===S&&!ui.sheet&&!(DR&&DR.on&&DR.k==='card'&&!ui.place)&&lstep()&&lstep().hl, sel=f&&f(), el=sel&&$(sel), r=el&&el.getBoundingClientRect();
  if(!r||!r.width||el.closest('.gone')){ if(ringEl){ ringEl.remove(); ringEl=null; } return; }
  if(!ringEl){ ringEl=document.createElement('div'); ringEl.className='ring'; $('#fx').appendChild(ringEl); }
  const v=[r.left-4,r.top-4,r.width+8,r.height+8].map(Math.round), k=v.join(); if(ringEl.dataset.k!==k){ ringEl.dataset.k=k; [ringEl.style.left,ringEl.style.top,ringEl.style.width,ringEl.style.height]=v.map(x=>x+'px'); }
}
setInterval(placeRing,140);

// ---------- everything you can tap ----------
function openSheet(s){ if(s.back&&s.back===ui.sheet) s.back.pos=placeIn(); ui.sheet=s; snd('open'); renderLayer(); }
function closeSheet(all){ const b=!all&&ui.sheet&&ui.sheet.back; if(ui.sheet) snd('close'); ui.sheet=b||null; renderLayer(); }
function saveName(){ const el=$('#myname'); if(el){ myName=P.cleanName(el.value); LS.set('name',myName); } }
function hostGame(via){
  saveName();
  const hs=ui.hseat, g=makeGame({role:'host',set:setNow(),hostSeat:hs,mySeat:hs,net:{internet:via!=='sound',sound:via!=='internet'&&via!=='nearby'}});
  g.names[hs]=myName||'Host'; g.names[opp(hs)]='Guest';
  if(via==='nearby') NEAR.mark(g.gid, true);
  games[g.gid]=g; openGame(g.gid);
  const n=[P.msgN(g),alertLine(g)].filter(Boolean); if(g.net.internet) NET.publish(g.gid,n); if(g.net.sound && SND.started) chirp(n);
  maybePrimer(hs);
}
function localGame(ai){
  saveName(); const s=ui.hseat, me=myName||(ai?'You':'Player 1'), g=makeGame({role:'local',set:setNow()});
  if(ai){ g.ai={seat:opp(s),level:ai}; g.names={[s]:me,[opp(s)]:AI.LEVELS.find(l=>l.id===ai).name}; } else { const o=LS.get('name2','Player 2'); g.names={[s]:me,[opp(s)]:o}; }
  games[g.gid]=g; openGame(g.gid); if(ai) maybePrimer(s);
}
async function soundStartOrWarn(){ SFX.hold(true); const ok=await SND.start(); if(!ok){ SFX.hold(false); toast('Sound didn’t start', esc(SND.err||'Microphone unavailable.')); } refreshLive(); return ok; }
const soundStop=()=>{ SND.stop(); SFX.hold(false); };
// Join a game by its code: as a player, or as the table (a device with no seat).
function joinCode(code,near){
  const t=!!ui.asTable, g=games[code]; ui.asTable=false; if(near) NEAR.mark(code);
  if(!g) games[code]=makeGame(Object.assign({gid:code,role:'join',net:{internet:true,sound:false}},t?{table:true,sentJnet:true,sentJsnd:true}:{})); else g.net.internet=true;
  openGame(code);
  if(g && t && !g.table) toast('Already in this game','This device plays in that game, so it can’t be its table too.');
  if(g && !t && g.table) toast('This is the table','To play on this device, delete the game here first, then join it again.');
}
const DO={
  close:()=>closeSheet(), card:d=>openSheet({k:'card',u:d.u!=null?+d.u:null,at:d.at||null,live:d.at?1:0,back:ui.sheet?ui.sheet.k!=='card'?ui.sheet:ui.sheet.back:null}), cardref:d=>{ const o=ui.sheet; openSheet({k:'card',ref:1,u:d.who?null:+d.u,who:d.who||null,back:o&&o.ref?o.back:o}); }, rjump:d=>{ const s=$('#lsheet .sheet'), t=s&&s.querySelector('#'+d.t); if(t) s.scrollTo({top:d.t==='r-top'?0:t.getBoundingClientRect().top-s.getBoundingClientRect().top+s.scrollTop-58,behavior:RM?'auto':'smooth'}); }, srv:d=>openSheet({k:'srv',k2:d.k,live:1}),
  stripinfo:d=>openSheet({k:'stripinfo',w:d.w}), statinfo:()=>openSheet({k:'statinfo'}), log:()=>openSheet({k:'log'}), menu:()=>openSheet({k:'menu'}), settings:()=>openSheet({k:'settings'}), rules:()=>openSheet({k:'rules'}), lessons:()=>openSheet({k:'lessons'}), link:()=>openSheet({k:'link'}), players:()=>openSheet({k:'players'}), solosheet:()=>openSheet({k:'solo'}), soundsheet:()=>openSheet({k:'sound'}),
  // ----- moves
  do:d=>{ if(deepOn()&&!d.sure&&main()&&WHYT[d.a]){ DODEEP.why(d); return; } closeSheet(true); act({t:d.a}); },
  endturn:()=>{ if(deepOn()&&main()){ DODEEP.why({a:'end'}); return; } if(ui.sure===V.v){ act({t:'end'}); return; } ui.sure=V.v; snd('tap'); put('acts',actsHTML()); const v=V.v; setTimeout(()=>{ if(ui.sure===v){ ui.sure=-1; if(V&&!ui.home) put('acts',actsHTML()); } },3200); },
  playcard:d=>{ const i=dropInfo(+d.u); closeSheet(true); if(i.list) openOne(i); else if(i.a) act(i.a); }, choose:d=>{ const i=dropInfo(+d.u); if(i.place) openPlace(i.place); },
  runpick:d=>{ if(ui.place) unplace(); else if(deepOn()&&!d.sure&&main()) DODEEP.why({a:'run'}); else if(live()) openPlace(runPlace(null)); },
  advpick:d=>{ if(ui.place){ unplace(); return; } if(deepOn()&&!d.sure&&main()){ DODEEP.why({a:'adv'}); return; } if(d.sure) ui.sheet=null; const all=leg().filter(a=>a.t==='adv'); if(all.length>1&&all.some(a=>a.p!=null)){ openOne({title:'Advance which card?',list:all.map(a=>{ const o=a.p==null?E.site(S,a.s).root:E.iceOf(S,a.s)[+a.p]; return {a,u:o.u,s:`${E.srvName(S,a.s)}, ${o.prog} now`}; })}); return; } if(all.length===1){ act(all[0]); return; } const p=advPlace(), k=Object.keys(p.t); if(k.length===1) act({t:'adv',s:p.t[k[0]].k}); else if(k.length) openPlace(p); },
  unplace:()=>{ snd('close'); unplace(); }, placeno:()=>snd('error'), plot:()=>toast('New site','An empty plot. Drag a card or a firewall here to open another site.',3200),
  doinstall:d=>act({t:'install',u:+d.u,to:d.k}), dorun:d=>{ if(deepOn()&&!d.sure&&main()){ openSheet({k:'why',a:'run',s:d.k,live:1,back:ui.sheet}); return; } ui.sheet=null; act({t:'run',k:d.k}); }, doevk:d=>act({t:'event',u:+d.u,k:d.k}),
  doadv:d=>{ ui.sheet=null; act(d.p!=null&&d.p!=='r'?{t:'adv',s:d.k,p:d.p}:{t:'adv',s:d.k}); }, dorez:d=>{ ui.sheet=null; act({t:'rez',k:d.k,p:d.p}); }, dotrashc:d=>{ ui.sheet=null; act({t:'trashc',u:+d.u}); },
  doarm:d=>act({t:'arm',k:d.k,p:d.p}),
  bpick:d=>{ if(!ui.brk) return; ui.brk.u=+d.u; snd('pick'); render(); }, bsub:d=>{ if(ui.cutBy&&ui.cutBy.v===V.v){ const u=ui.cutBy.u; ui.cutBy=null; act(u==null?{t:'cut',i:+d.i}:{t:'cut',i:+d.i,u}); return; } if(!ui.brk) return; ui.brk.m^=(1<<+d.i); snd('pick'); hap('light'); render(); }, dobrk:()=>{ const b=ui.brk; if(b&&b.m) act({t:'brk',u:b.u,m:b.m}); },
  peek:()=>{ if(playing) return; ui.peek=true; snd('open'); render(); placeWorld(); }, unpeek:()=>{ ui.peek=false; snd('close'); render(); placeWorld(); }, skip:()=>flush(),
  theirs:()=>{ if(!mayTheirs()) return; ui.theirs=true; ui.focus=null; closeSheet(true); syncWorld(V,true); render(); snd('open'); }, myview:()=>{ ui.theirs=false; closeSheet(true); syncWorld(V,true); render(); },
  undono:()=>{ snd('error'); toast('That move stays',UNDOWHY[undoWhy()]||''); },
  undo:()=>{ if(isNet()&&!shared()) openSheet({k:'undo',live:1}); else act({t:'undo'}); }, undook:()=>{ closeSheet(true); act({t:'undo'}); },
  tips:()=>openSheet({k:'tips',live:1}), coachoff:()=>{ prefs.coach=false; savePrefs(); ui.sheet=null; render(); toast('Suggestions off','Turn them back on in Settings.'); },
  hintgo:d=>{ const h=hints[+d.i]; ui.sheet=null; if(h&&h.a) act(h.a); else render(); },
  // ----- settings
  pref:d=>{ prefs[d.p]=!prefs[d.p]; savePrefs(); if(d.p==='fx'||d.p==='music') SFX.set({fx:prefs.fx,music:prefs.music}); snd('tap'); if(d.p==='haptic') hap('medium'); if(d.p==='hide'&&V){ ui.gate=null; lastModel=''; syncWorld(); handW=''; } if(ui.home) renderLayer(); else render(); },
  gfx:d=>{ prefs.gfx=d.q==='auto'?'auto':+d.q; savePrefs(); WORLD.setQuality(prefs.gfx); renderLayer(); },
  talert:()=>{ saveName(); prefs.alerts=!prefs.alerts; savePrefs(); if(prefs.alerts) alertId(); NEAR.alertsChanged(); if(G && isNet()){ const l=alertLine(); if(l) sendAll([l]); saveStore(); } renderLayer();
    if(prefs.alerts && !NEAR.on && !prefs.seen.alerts){ prefs.seen.alerts=1; savePrefs(); toast('Turn alerts on','Install the free ntfy app, subscribe to the topic shown here, then tap Test.',6000); } },
  acopy:()=>{ const t=ALERT.topic(alertId()); (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Copied',esc(t)),()=>toast('Topic',esc(t))); },
  atest:()=>ALERT.push(alertId(),'Blackwire: test alert','Turn alerts work on this phone.',location.origin+location.pathname).then(ok=>toast(ok?'Test sent':'Couldn’t send', ok?'You should get a notification from the ntfy app in a few seconds.':'Check the internet connection and try again.')),
  resettips:()=>{ const s=prefs.seen; prefs.seen={les1:s.les1,les2:s.les2}; savePrefs(); toast('Done','New things will be explained again.'); },
  toastok:()=>{ ui.toastQ.shift(); nextToast(); }, recapok:()=>{ ui.recap=null; renderLayer(); },
  gateok:()=>{ ui.gate=null; ui.recap=null; snd('open'); render(); placeWorld(); const w=E.actor(S); if(w&&S.phase==='play'&&!S.pend.length) banner(`${nm(w)}’s turn`,`${SIDE[w]}, turn ${Math.ceil(S.turn/2)}`,w==='A'?'#ffae3b':'#7fe3ff'); },
  rename:()=>{ const A=P.cleanName($('#rnA').value)||'Player 1', B=P.cleanName($('#rnB').value)||'Player 2'; G.names={A,B}; decorate(S); LS.set('name2',G.names[opp(ui.hseat)]); saveStore(); ui.sheet=null; render(); },
  swapnames:()=>{ const a=$('#rnA'), b=$('#rnB'), t=a.value; a.value=b.value; b.value=t; ui.hseat=opp(ui.hseat); LS.set('seat',ui.hseat); },
  // ----- home
  home:()=>goHome(), apphome:()=>NEAR.home(), hseat:d=>{ ui.hseat=d.s; LS.set('seat',d.s); snd('tap'); document.querySelectorAll('[data-act=hseat]').forEach(b=>{ const on=b.dataset.s===d.s; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); }); },
  solo:d=>{ prefs.lvl=+d.l; savePrefs(); localGame(+d.l); }, local:()=>localGame(0), lesson:d=>startLesson(+d.n), lesnext:()=>{ const s=lstep(); if(!s) return; if(s.go){ if(s.go==='home') goHome(); else startLesson(s.go); return; } snd('tap'); lessonStep(); render(); lessonTick(); },
  hostnet:()=>hostGame('internet'), hostnear:()=>hostGame('nearby'), hostsnd:()=>{ soundStartOrWarn().then(ok=>{ if(ok) hostGame('sound'); }); },
  astable:()=>{ saveName(); if(ui.asTable){ ui.asTable=false; if(ui.nearBox){ ui.nearBox=false; NEAR.browse(null); } render(); return; }
    ui.asTable=true; ui.joinBox=false; if(NEAR.on){ ui.nearBox=true; NEAR.browse(()=>{ const el=$('#nearlist'); if(el) el.innerHTML=nearListHTML(); }); } render(); const b=$('#tablebox'); if(b) b.scrollIntoView({block:'center'}); },
  joinnear:()=>{ saveName(); ui.asTable=false; ui.joinBox=false; ui.nearBox=true; NEAR.browse(()=>{ const el=$('#nearlist'); if(el) el.innerHTML=nearListHTML(); }); render(); },
  nearjoin:d=>{ saveName(); if(/^[0-9a-z]{5}$/.test(d.g||'')) joinCode(d.g,true); },
  joinnet:()=>{ saveName(); if(ui.nearBox){ ui.nearBox=false; NEAR.browse(null); } ui.joinBox=ui.asTable||!ui.joinBox; ui.asTable=false; render(); if(ui.joinBox) setTimeout(()=>{ const c=$('#jcode'); if(c) c.focus(); },60); },
  joingo:()=>{ saveName(); const code=($('#jcode').value||'').trim().toLowerCase(); if(!/^[0-9a-z]{5}$/.test(code)){ snd('error'); toast('Check the code','Game codes are 5 letters or numbers.'); return; } ui.joinBox=false; ui.jcode=''; joinCode(code); },
  joincancel:()=>{ const g=G; if(g && !g.mySeat){ delete games[g.gid]; delete LOOK[g.gid]; ui.sheet=null; } goHome(); }, seatpick:d=>pickSeat(d.s),
  joinsnd:()=>{ saveName(); soundStartOrWarn().then(ok=>{ if(ok){ ui.joining={any:true}; openSheet({k:'listen'}); } }); }, joinsndcancel:()=>{ ui.joining=null; soundStop(); closeSheet(true); },
  gopen:d=>openGame(d.g), gdel:d=>{ const g=games[d.g]; if(!g) return; ui.pending=()=>{ delete games[d.g]; LS.set('games',games); render(); }; openSheet({k:'confirm',title:'Delete this game?',text:`${esc(g.names.A)} vs ${esc(g.names.B)} (code ${d.g}) will be removed from this phone.`,ok:'Delete'}); },
  // ----- linking
  tnet:()=>{ if(!isNet() || NEAR.has(G.gid)) return; G.net.internet=!G.net.internet; if(G.net.internet){ NET.connect(G.gid); NET.publish(G.gid,fullSync().concat(G.mySeat||G.table?[P.msgR(G)]:[])); } else NET.disconnect(); saveStore(); render(); },
  tsnd:()=>{ if(!isNet()) return; if(G.net.sound){ G.net.sound=false; soundStop(); saveStore(); render(); } else soundStartOrWarn().then(ok=>{ if(ok){ G.net.sound=true; saveStore(); render(); } }); },
  soundon:()=>{ soundStartOrWarn().then(()=>render()); }, stest:()=>SND.test(), resend:()=>resend(), qresend:()=>{ sndLastLines().forEach(p=>SND.send(p)); refreshLive(); },
  resendsnd:()=>{ const l=sndLastLines(); l.forEach(p=>SND.send(p)); toast('Resending by sound',E.plural(l.length,'chirp')+' on the way.'); }, fullsnd:()=>{ const l=fullSync(); chirp(l); toast('Sending the whole game',`${l.length} messages in a few chirps. Keep the phones close.`); },
  onephone:()=>{ G.oneSeat=G.mySeat; G.xAt=G.moves.length; G.hadX=true; sendAll([P.msgX(G,G.mySeat)]); saveStore(); ui.sheet=null; render(); toast('One phone','This phone now plays both sides. The other one watches live.'); },
  takeover:()=>{ G.oneSeat=G.mySeat; G.xAt=G.moves.length; G.hadX=true; sendAll([P.msgX(G,G.mySeat)]); saveStore(); ui.sheet=null; render(); },
  twophones:()=>{ const ch=checksOf(G), lines=[P.msgY(G,G.mySeat)]; for(let i=G.xAt||0;i<G.moves.length;i++) lines.push(P.msgM(G,i,ch[i])); G.oneSeat=null; sendAll(lines); saveStore(); ui.sheet=null; ui.gate=null; lastModel=''; render(); placeWorld(); toast('Two phones again','The other phone is catching up on the moves made meanwhile.'); },
  upgrade:()=>{ ui.upSeat=ui.upSeat||'A'; openSheet({k:'upgrade'}); }, upseat:d=>{ ui.upSeat=d.s; renderLayer(); }, upvia:d=>{ ui.upVia=d.v; renderLayer(); },
  upgo:()=>{ const via=ui.upVia||(NEAR.on?'nearby':'internet'), s=ui.upSeat||'A', go2=()=>{ G.role='host'; G.hostSeat=G.mySeat=s; G.net={internet:via!=='sound',sound:via==='sound'||via==='both'}; G.joined=false; G.oneSeat=null; if(via==='nearby') NEAR.mark(G.gid, true);
      if(G.net.internet) NET.connect(G.gid); sendAll(fullSync()); saveStore(); ui.sheet=null; ui.gate=null; lastModel=''; render(); placeWorld();
      toast('Hosting',`Code <span class="code">${G.gid}</span>. ${via==='nearby'?'On the other device, open Blackwire and tap <b>Join nearby</b>.':`The other phone joins ${via==='sound'?'by sound':'with this code'}.`} It catches up on every move.`,7000); };
    if(via==='sound'||via==='both') soundStartOrWarn().then(ok=>{ if(ok) go2(); }); else go2(); },
  invjoin:()=>{ const m=ui.invite; ui.invite=null; if(!m) return; if(G && NEAR.has(G.gid)) NEAR.mark(m.gid); if(E.SG.setFrom(m.opts)===undefined){ toast('Update needed',NEWER,7000); return; } const net={internet:m.via==='internet'||(G&&G.net.internet),sound:m.via==='sound'||(G&&G.net.sound)}; if(!games[m.gid]){
      if(isTable()) games[m.gid]=makeGame({gid:m.gid,role:'join',net,set:E.SG.setFrom(m.opts),known:true,table:true,sentJnet:true,sentJsnd:true,hostSeat:m.hostSeat,names:{[m.hostSeat]:m.name,[opp(m.hostSeat)]:'Guest'}});
      else { const g=games[m.gid]=makeGame({gid:m.gid,role:'join',net}); applyN(g,m); } }
    openGame(m.gid); },
  invno:()=>{ if(G && ui.invite){ G.inv=(G.inv||[]).concat(ui.invite.gid); saveStore(); } ui.invite=null; renderLayer(); }, confirmok:()=>{ const f=ui.pending; ui.pending=null; closeSheet(true); if(f) f(); },
  askrematch:()=>{ prefs.el=SG.isE(G.set); if(!prefs.el) prefs.gw=!!G.set; if(G.set&&!prefs.el) prefs.exp=G.set.slice(1); savePrefs(); ui.pending=()=>rematch(true,setNow()); openSheet({k:'again',text:G.ai?'Same level, other side. This game stays in your list.':isNet()?`Same players, sides swapped. The other ${NEAR.has(G.gid)?'device':'phone'} gets an invite.`:'Same players, sides swapped. This game stays in your list.'}); },
  rematch:d=>rematch(!!d.swap), showover:()=>{ ui.overSeen=null; ui.over=true; renderLayer(); }, closeover:()=>{ ui.overSeen=S.v; ui.over=false; renderLayer(); },
};
// A card's name hangs below it, over the firewall in front. Whoever touches the name means that card, unless an upgrade lies on top.
const nameAt = (x,y) => { const b=document.elementsFromPoint(x,y).find(e=>e.tagName==='B'&&e.parentElement.matches('#pins>.gate,#pins>.root')); return b?b.parentElement:null; };
document.addEventListener('click',ev=>{
  if(noClick){ noClick=false; ev.preventDefault(); return; }
  let t=ev.target.closest('[data-act]'); if(!t) return;
  // Lanes lean, so their boxes overlap: the city knows which one was touched. While choosing a lane, everything standing on it counts too.
  if(ev.detail && (t.dataset.lane || (ui.place && t.closest('#pins')))){ const k=WORLD.laneAt(ev.clientX,ev.clientY), l=k&&document.querySelector(`#pins .lane[data-lane="${k}"]`); if(l) t=l; }
  else if(ev.detail && t.matches('#pins>.gate,#pins>.root')) t=nameAt(ev.clientX,ev.clientY)||t;
  const a=t.dataset.act;
  if(a==='scrim'){ if((ev.target===t||ev.target.classList.contains('hold')) && !(ui.sheet && ui.sheet.k==='seat')) closeSheet(); return; }
  if(DO[a]) DO[a](t.dataset);
});
document.addEventListener('change',ev=>{ if(ev.target.id==='sproto') SND.setOpt('proto',ev.target.value); if(ev.target.id==='svol') SND.setOpt('vol',+ev.target.value); });
document.addEventListener('input',ev=>{ if(ev.target.id==='myname') saveName(); if(ev.target.id==='jcode') ui.jcode=ev.target.value; });
Object.assign(DO,DOG,DODEEP);
function rematch(swap,set){
  if(!G || isTable()) return;
  if(isNet() && ui.invite && !games[ui.invite.gid]){ DO.invjoin(); return; }     // the other player has just started one: join it
  const old=G, net=isNet(), names=swap?{A:old.names.B,B:old.names.A}:Object.assign({},old.names), seat=net?(swap?opp(old.mySeat):old.mySeat):null;
  const g=makeGame({role:net?'host':'local',set:set===undefined?old.set:set,hostSeat:seat,mySeat:seat,names,net:Object.assign({},old.net),joined:false}); if(old.ai) g.ai={seat:swap?opp(old.ai.seat):old.ai.seat,level:old.ai.level};
  games[g.gid]=g; old.inv=(old.inv||[]).concat(g.gid); if(NEAR.has(old.gid)) NEAR.mark(g.gid, true);
  const n=net?P.msgN(g):null; if(net && old.net.internet) NET.publish(old.gid,[n]);       // the other phone is still listening on the old game
  openGame(g.gid);
  if(net){ if(g.net.internet) NET.publish(g.gid,[n]); if(g.net.sound && SND.started) chirp([n]); }
  // Both players may tap Play again at the same moment: the first invite in the old game's log counts, for both.
  if(net && old.net.internet) SYNC.rematch(old.gid,g.gid,line=>{
    const m=P.parse(line); if(!m || g.joined) return;
    delete games[g.gid]; if(NEAR.has(old.gid)) NEAR.mark(m.gid);
    if(!games[m.gid]) applyN(games[m.gid]=makeGame({gid:m.gid,role:'join',net:Object.assign({},old.net)}),m);
    openGame(m.gid); toast('Same idea',`${esc(m.name)} started a new game at the same moment, so you’re both in that one.`);
  });
}
document.addEventListener('keydown',ev=>{
  if((ev.key==='Enter'||ev.key===' ') && ev.target.classList && ev.target.classList.contains('cl')){ ev.preventDefault(); ev.target.click(); return; }
  if(ev.key==='Enter' && ev.target.id==='jcode'){ ev.preventDefault(); DO.joingo(); return; }
  if(ev.key==='Escape' && ui.sheet && ui.sheet.k!=='seat'){ closeSheet(); return; }
  if(ev.target.closest&&ev.target.closest('input,select,textarea')||ev.metaKey||ev.ctrlKey||ev.altKey) return;
  if(ev.key==='Escape'){ if(ui.sheet && ui.sheet.k!=='seat') closeSheet(); else if(ui.place) unplace(); else if(playing) flush(); }
});
// block double-tap zoom but keep pinch zoom
let lastTouch=0; document.addEventListener('touchend',e=>{ const now=Date.now(); if(now-lastTouch<320 && !e.target.closest('input,select,textarea,a,button,summary')) e.preventDefault(); lastTouch=now; },{passive:false});

// ---------- start ----------
const onSize=()=>{ if(V&&!ui.home){ layoutHand(); relayout(); } };
SFX.set({fx:prefs.fx,music:prefs.music});
{ const ok=WORLD.init($('#world'),{onFrame:m=>{ if(m){ posPins(); if(DR&&DR.on&&DR.at) moveDrag(...DR.at); } },art:id=>ART.card(id),quality:prefs.gfx}); document.body.classList.toggle('nogl',!ok); WORLD.pause(false); }
new ResizeObserver(onSize).observe($('#stage')); addEventListener('resize',onSize);
if('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(()=>{});
NET.me = () => (G && G.gid === NET.gid && G.net && G.net.internet && !G.oneSeat && G.mySeat) || '';
window.__BW = { nameAt, get G(){ return G; }, get S(){ return S; }, get V(){ return V; }, get playing(){ return playing; }, get games(){ return games; }, get stack(){ return stack; }, onText, NET, SND, SFX, WORLD, AI, P, E, act, canAct, canUndo, tableMay, flush, prefs, ui, guide:{NOTES,WHONOTES,guideParts,breakSum,inSet}, deep:{render,stepWhy,actWhy,actList,cardWhy,sumNow,fireSum,runNote,QWHY,WHYT,qCard,LK} };
// alert links (?g=…&s=…&h=…&a=…&b=…) and the older ?open=
{ const q=new URLSearchParams(location.search), g=q.get('g'), s=q.get('s'), h=q.get('h');
  if(q.has('g')||q.has('open')){ try{ history.replaceState(null,'',location.pathname); }catch(_){} }
  const c=q.get('c'), kn=/^[1a-i]$/.test(c||'')?{set:E.SG.setFrom(c),known:true}:{};
  if(g && /^[0-9a-z]{5}$/.test(g) && /^[AB]$/.test(s||'') && /^[AB]$/.test(h||'')){
    if(!games[g]) games[g]=makeGame({...kn,gid:g,role:s===h?'host':'join',hostSeat:h,mySeat:s,names:{A:P.cleanName(q.get('a'))||'Player 1',B:P.cleanName(q.get('b'))||'Player 2'},net:{internet:true,sound:false},joined:true,sentJnet:true});
    else { games[g].net.internet=true; if(!games[g].mySeat && !games[g].table) Object.assign(games[g],games[g].known?{}:kn,{role:s===h?'host':'join',hostSeat:h,mySeat:s,names:{A:P.cleanName(q.get('a'))||'Player 1',B:P.cleanName(q.get('b'))||'Player 2'},joined:true,sentJnet:true}); }
    LS.set('games',games); openGame(g);
  } else { const o=q.get('open'), cur=(o&&games[o])?o:LS.get('cur',null); if(cur && games[cur]) openGame(cur); else { SFX.music('home'); render(); } }
}
