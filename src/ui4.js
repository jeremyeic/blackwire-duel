// ---------- home ----------
function homeHTML(){
  const list=Object.values(games).sort((a,b)=>(b.updated||0)-(a.updated||0)), live1=list.find(g=>!/^Finished/.test(g.sum||'')&&(g.mySeat||g.table||g.role!=='join')), hb=(act,i,t,s,cls='',x='')=>`<button class="hb ${cls}" data-act="${act}" ${x}>${i?ic(i):''}<span>${t}${s?`<small>${s}</small>`:''}</span></button>`;
  const other=g=>{ const me=g.ai?opp(g.ai.seat):g.mySeat; return me?`${esc(g.names[opp(me)])}`:`${esc(g.names.A)} vs ${esc(g.names.B)}`; };
  const side=(s,id,t)=>`<button class="side ${s} ${ui.hseat===s?'on':''}" data-act="hseat" data-s="${s}" aria-pressed="${ui.hseat===s}"><i class="art-bg a-${id}"></i><span>${SIDE[s]}<small>${t}</small></span></button>`;
  const learned=prefs.seen.les1||prefs.seen.les2, codeRow=`<div class="row1"><input type="text" id="jcode" maxlength="5" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="e.g. k3x9q" value="${esc(ui.jcode||'')}"><button class="btn main" data-act="joingo" style="flex:none">Join</button></div>`;
  return `<h1 class="vh">Blackwire</h1><div class="hbar">${NEAR.on?'<button class="tx apphome" data-act="apphome">‹ All games</button>':'<span></span>'}<button class="ib" data-act="settings" aria-label="Settings">${ic('gear')}</button></div>
  <div class="col">
   ${live1?hb('gopen','again',live1.table?`Table: ${other(live1)}`:live1.role==='local'&&!live1.ai?`Continue ${other(live1)}`:`Continue against ${other(live1)}`,esc((live1.sum||'').replace(/ to play.*/,' to play')),'main',`data-g="${live1.gid}"`):learned?'':hb('lesson','bulb','Learn to play','Two short lessons, one for each side','main','data-n="1"')}
   <div class="sides" role="group" aria-label="Play as">${side('A','surge','Guard the servers')}${side('B','cash','Break in')}</div>
   ${hb('cards','cards','Cards',setWords(setNow())+(prefs.seen.elev?'':'. New: Elevation'))}
   ${hb('solosheet','chip','Play the computer','Three levels')}
   <div class="pair">${hb('hostnet','globe','Host online')}${hb('joinnet','join','Join online')}</div>
   ${ui.joinBox&&!ui.asTable?`<div class="pan"><label for="jcode" style="margin-top:0">Game code. Also works for one of your own games from another phone.</label>${codeRow}</div>`:''}
   ${NEAR.on?`<div class="pair">${hb('hostnear','near','Host nearby')}${hb('joinnear','join','Join nearby')}</div>`:''}
   ${ui.nearBox&&!ui.asTable?`<div class="pan"><label style="margin-top:0">Games open on devices nearby</label><div id="nearlist">${nearListHTML()}</div></div>`:''}
   <div class="pair">${hb('local','pass','Pass and play')}${SND.available()?hb('soundsheet','sound','By sound'):''}</div>
   ${hb('astable','eye','Use this device as the table','Shows the board for a game on other devices')}
   ${ui.asTable?`<div class="pan" id="tablebox"><p class="dimt" style="margin:0 0 10px">Lay this device where you can both see it. It shows the city, and the player to move can play on it. Hands and face-down cards stay hidden.</p><label for="jcode">Game code, from Connection in a player’s menu</label>${codeRow}${ui.nearBox?`<label>Or a game open on a device nearby</label><div id="nearlist">${nearListHTML()}</div>`:''}</div>`:''}
   <div class="pan namer"><label for="myname">Your name</label><input type="text" id="myname" maxlength="8" value="${esc(myName)}" placeholder="Up to 8 letters" autocomplete="off"></div>
   ${list.length?`<div class="pan"><b style="font:600 18px/1.2 var(--cond)">Your games</b>${list.map(g=>`<div class="gl"><div><b>${esc(g.names.A)} vs ${esc(g.names.B)}</b><span class="s">${esc(g.sum||'')}<br>${g.ai?'Solo':g.role==='local'?'One phone':(g.table?'Table, ':'')+(g.net.internet?NEAR.word(g.gid):'')+(g.net.internet&&g.net.sound?' + ':'')+(g.net.sound?'Sound':'')+(!g.net.internet&&!g.net.sound?'Not linked':'')}, code <span class="code">${g.gid}</span></span></div><button class="btn" data-act="gopen" data-g="${g.gid}">Open</button><button class="del" data-act="gdel" data-g="${g.gid}" aria-label="Delete game">${ic('trash')}</button></div>`).join('')}</div>`:''}
   <div class="pair">${hb('lessons','bulb','Lessons')}${hb('rules','book','Rules')}</div>
  </div>`;
}
// ---------- layers over the table ----------
let layK='';
const placeIn = () => { const o=$('#lsheet .sheet'); return o?{top:o.scrollTop,op:[...o.querySelectorAll('details')].map(d=>d.open)}:null; };      // how far down a sheet is, and which parts are open
const OVERGATE=['menu','settings','rules','log','link','players','upgrade','confirm','primer','cards','again'];      // sheets with no cards on them: these may lie over the pass-the-phone screen
function renderLayer(){
  let base='', key='';
  if(ui.sheet||ui.gate) ui.toastQ=ui.toastQ.filter(t=>!t.note);          // the note after a run makes way for what's being read, and isn't for the next player
  if(S && !ui.home){
    if(ui.over && S.phase==='over' && ui.overSeen!==S.v) base=overHTML();
    else if(isNet() && !G.mySeat && !(isTable() && G.hostSeat)){ if(!(ui.sheet && ui.sheet.k==='seat')) base=waitJoinHTML(); }
    else if(ui.gate && V===S){ base=gateHTML(); const s=ui.sheet, k=s&&(s.ref?s.back&&s.back.k:s.k); if(s && !OVERGATE.includes(k)) ui.sheet=null; }      // a card's page only if it was opened from the rules, not from somebody's hand
  }
  put('lbase',base);
  const s=ui.sheet, h=s?sheetHTML(s):''; key=s?s.k+(s.ref?'p':'')+(s.u??'')+(s.at??'')+(s.k2??'')+(s.who??''):'';
  if(last.lsheet!==h){ const keep=key===layK?placeIn():s&&s.pos;
    put('lsheet',h); const n=$('#lsheet .sheet'); $('#lsheet').classList.toggle('still',!!keep||key===layK);
    if(n){ if(keep) n.querySelectorAll('details').forEach((d,i)=>{ if(keep.op[i]!=null) d.open=keep.op[i]; }); n.scrollTop=keep?keep.top:0; } }
  if(s) s.pos=null;
  layK=key;
  const inv=ui.invite&&!ui.home?`<div class="toast"><div><b>New game</b>${esc(ui.invite.name)} started another one.</div><button class="btn" data-act="invno">Not now</button><button class="btn main" data-act="invjoin">${isTable()?'Show it here':'Join it'}</button></div>`:'';
  put('ltoast',inv||(ui.toastQ.length?`<div class="toast" role="status"><div><b>${ui.toastQ[0].t}</b>${ui.toastQ[0].p}</div><button class="ib" data-act="toastok" aria-label="OK">${ic('x')}</button></div>`:''));
}
function gateHTML(){
  const w=ui.gate, start=!G.moves.length;
  return `<div class="gatec ${w}"><div class="bk card a-back${w}" style="background-size:cover"></div><h2>${nm(w)}, you’re up</h2>${ui.recap&&prefs.recap?recapHTML(ui.recap,true):`<p class="dimt">You’re the ${SIDE[w]}. ${w==='A'?'Only you should see the next screen.':'Pass the phone over. Only you should see the next screen.'}</p>`}
   <button class="btn ${w==='A'?'syn':'gh'}" data-act="gateok">Show my cards</button>${start&&G.role==='local'?'<button class="btn" data-act="players">Names and sides</button>':''}</div>`;
}
function waitJoinHTML(){
  const L=LOOK[G.gid], near=NEAR.has(G.gid), box=(t,p,x='')=>`<div class="scrim mid"><div class="sheet"><h2>${t}</h2><p>${p}</p>${x}<div class="stack"><button class="btn" data-act="joincancel">Cancel</button></div></div></div>`;
  if(G.newer) return box('Update needed',NEWER);
  if(L && !L.none) return box(`Looking up game ${G.gid}…`,near?'Reading the game from the devices nearby.':'Reading the game from the relay.');
  const st=`<p class="dimt" id="netst">${near?NEAR.line():G.net.internet?'Internet: '+NET.status:''}</p><div class="stack"><button class="btn" data-act="link">Connection settings</button></div>`;
  if(isTable()) return box(`Looking for game ${G.gid}…`,'Keep it open on the players’ devices, and check the code matches theirs.',st);
  if(L) return box(`Game ${G.gid}`,near?'Nothing has come from the devices nearby for this game yet. Keep it open on the host’s device, close by: it sends the game again and this device picks it up.':'Nothing has been sent with this code yet. Check it matches the code on the other phone. If it’s an older game, open it on the other phone: it sends the game again and this phone picks it up.',st);
  return box(`Joining game ${G.gid}…`,`Waiting for the host’s invite. ${near?'Keep the game open on the host’s device, close by.':G.net.internet?'Check the code matches the one on the other phone. If they just started, this takes a moment.':''}${G.net.sound?' Hold the phones close; ask the host to tap Resend in their Connection menu.':''}`,st);
}
function overHTML(){
  const w=S.winner, how={points:`reached ${E.winAt(S)} points.`,flatline:'flatlined the Ghost.',drain:'outlasted the Syndicate: Research ran dry.'}[w.how], mine=iWon(), solo2=G.ai;
  const row=x=>`<div class="who ${x}">${em(x)}<span class="nm" style="text-align:left">${nm(x)}<small>${S[x].scored.map(u=>esc(cardOf(u).n)).join(', ')||'nothing scored'}</small></span>${ptsHTML(x,S[x].pts).replace(/ id="[^"]*"/,'')}<span class="st" style="font-size:26px">${S[x].pts}</span></div>`;
  return `<div class="scrim mid"><div class="sheet over" role="dialog" aria-modal="true"><button class="x" data-act="closeover" aria-label="Close">${ic('x')}</button><div class="who ${w.who}" style="display:block;height:auto;background:none">${em(w.who)}</div><h2>${solo2||isNet()&&!shared()&&!watching()&&!isTable()?(mine?'You win':`${nm(w.who)} wins`):`${nm(w.who)} wins`}</h2><p class="dimt">The ${SIDE[w.who]} ${how}</p>
   <div class="race">${row('A')}${row('B')}</div><p class="dimt">${E.plural(Math.ceil(S.turn/2),'round')}. Credits left: ${S.A.cred} and ${S.B.cred}.</p>
   ${isTable()?'<p class="dimt">Start a new game on a player’s device, and it can show here too.</p><div class="stack two"><button class="btn" data-act="home">Home</button><button class="btn main" data-act="closeover">See the city</button></div>':'<div class="stack"><button class="btn main" data-act="rematch" data-swap="1">Play again, swap sides</button></div><div class="stack two"><button class="btn" data-act="rematch">Same sides</button><button class="btn" data-act="closeover">See the city</button></div>'}</div></div>`;
}
const X='<button class="x" data-act="close" aria-label="Close">'+ic('x')+'</button>';
function sheetHTML(s){
  if(s.k==='card') return s.ref?aboutCard(s):inspHTML(s.u,s.at);
  const f={why:()=>whySheet(s),deepall:deepAll,deep:deepSheet,srv:()=>srvSheet(s.k2),stripinfo:()=>stripSheet(s.w),statinfo:memSheet,menu:menuHTML,settings:settingsHTML,rules:()=>{ const set=rulesSet(); return set?rulesG(set):rulesHTML(); },cards:cardsSheet,again:()=>againSheet(s),one:()=>oneSheet(s),lessons:lessonsHTML,log:logHTML,pile:()=>pileSheet(s.p),link:linkSheet,listen:listenSheet,upgrade:upgradeSheet,seat:seatSheet,solo:soloHTML,sound:soundHTML,tips:tipsHTML,players:playersHTML,primer:primerHTML,
    undo:()=>`<h2>Take back your last move?</h2><p>${esc(lastMoveLabel())}</p><p class="dimt">${NEAR.has(G.gid)?'The other device':'The other phone'} updates right away.</p><div class="stack two"><button class="btn" data-act="close">Keep it</button><button class="btn main" data-act="undook">Take it back</button></div>`,
    confirm:()=>`<h2>${s.title}</h2><p>${s.text}</p><div class="stack two"><button class="btn" data-act="close">Cancel</button><button class="btn main" data-act="confirmok">${s.ok}</button></div>`}[s.k];
  return `<div class="scrim ${['confirm','undo','primer','again'].includes(s.k)?'mid':''}" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true">${s.k==='seat'?'':X}${f?f():''}</div></div>`;
}
function lastMoveLabel(){
  const cs=[]; for(const c of G.moves){ if(c==='u') cs.pop(); else cs.push(c); }                       // the move that would go
  if((cs[cs.length-1]||'')[0]==='m') return 'A firewall armed or put on hold.';                         // the log doesn't mention it
  const L=S.log.filter(x=>x.t!=='takes back a move.'), v=(L[L.length-1]||{}).v, l=L.find(x=>x.v===v);   // its first line in the log
  return l?(l.w?S.names[l.w]+' ':'')+l.t:'the last move';
}
const logHTML = () => `<h2>What happened</h2>${V.log.slice().reverse().map(l=>`<div class="logl ${l.w||''}"><span class="t">${Math.ceil((l.n||1)/2)}</span><span>${deepOn()?linkNames(said(l)):said(l)}${l.x&&rivalOf()&&sees(l.xs)?` <em class="only">${ic('eyeoff')} only you see this</em>`:''}</span></div>`).join('')}`;
// which lines of a firewall a suggested cut is about, when it isn't all of them
function whichLines(a){ if(a.t!=='brk'||!V.run) return ''; const f=cardOf(E.iceOf(V,V.run.k)[V.run.pos-1].u), all=(1<<f.subs.length)-1, cut=V.set?V.run.cut:0; return (cut|a.m)===all?'':` Cut this: <b>${f.subs.filter((s,i)=>a.m&(1<<i)).map(s=>esc(subShort(s))).join(', ')}</b>.`; }
function tipsHTML(){
  const h=hintFor===V?hints:null, off='<div class="stack"><button class="btn" data-act="coachoff">Stop suggesting moves</button></div>'; if(!h) return `<h2>What to do now</h2><p>${advisable()?'Thinking it over…':'Nothing to suggest right now.'}</p>${off}`;
  const rest=[]; for(const x of h.plan.slice(1)){ const l=rest[rest.length-1]; if(l&&l[0]===x.label) l[1]++; else rest.push([x.label,1]); }       // three times the same step is one line
  const plan=V.run?'':!h.ready?'<p class="then dimt">Thinking about the rest of the turn…</p>':rest.length?`<p class="then"><b>Then</b></p><ul class="lines">${rest.map(([l,n])=>`<li>${esc(l)}${n>1?`, ${['','','twice','three times','four times'][n]||n+' times'}`:''}</li>`).join('')}</ul>${h.more?'<p class="dimt">After that it depends on what you see.</p>':''}`:'';
  const box=(x,i)=>`<div class="box">${i?'<span class="or">Or</span> ':''}<b>${esc(x.label)}</b><br>${esc(x.why)}${whichLines(x.a)}${i?'':plan}<div class="stack"><button class="btn ${i?'':'main'}" data-act="hintgo" data-i="${i}">Do it${!i&&rest.length&&!V.run?'<small>only this step</small>':''}</button></div></div>`;
  return `<h2>What to do now</h2>${h.aim?`<p class="aim">This turn: <b>${esc(h.aim)}</b>.</p>`:''}${h.list.map(box).join('')}${h.close&&h.list.length>1?'<p class="dimt">Both are about equally good.</p>':''}${off}`; }

// ----- one card, up close
function locate(u){
  const Z=V; if(!Z) return {z:'none'};
  if(uSideOf(u)==='B'){ if(Z.B.hand.includes(u)) return {z:'hand',w:'B'}; const x=Z.B.rig.find(y=>y.u===u); if(x) return {z:'rig',x}; if(Z.B.heap.includes(u)) return {z:'heap'}; return {z:'deck'}; }
  if(Z.A.hand.includes(u)) return {z:'hand',w:'A'}; if(Z.A.arch.includes(u)) return {z:'arch'}; if(Z.A.scored.includes(u)) return {z:'scoredA'}; if(Z.B.scored.includes(u)) return {z:'scoredB'}; if((Z.A.gone||[]).includes(u)) return {z:'gone'};
  for(const k of E.servers(Z)){ const ice=E.iceOf(Z,k), p=ice.findIndex(I=>I.u===u); if(p>=0) return {z:'ice',k,p,I:ice[p]}; const st=E.site(Z,k); if(st&&st.root&&st.root.u===u) return {z:'root',k,r:st.root}; const q=E.upsOf(Z,k), j=q.findIndex(x=>x.u===u); if(j>=0) return {z:'up',k,p:j,x:q[j]}; }
  return {z:'deck'};
}
const btn=(act,x,t,s,ok=true,cls='main')=>`<button class="btn ${cls}" data-act="${act}" ${x} ${ok?'':'disabled'}>${t}${s?`<small>${s}</small>`:''}</button>`;
function runBtn(k){ if(!(main()&&V.cur==='B')) return ''; return btn('dorun',`data-k="${k}"`,`Run on ${E.srvName(V,k)}`,'1 action, '+pathWords(k),true,'gh'); }
function pathWords(k){ const p=pathInfo(k); return !p.n?'no firewall':p.blocked?isTable()?'a firewall nothing in the rig breaks':'a firewall you can’t break':p.unknown?`${E.plural(p.unknown,'unknown firewall')}${p.known?` and ${cr(p.known)}`:''}`:`${cr(p.known)} to get in`; }
// at: a face-down card on the table, by its place. Cards opened from the rules have their own page: aboutCard in guide.js.
// Everything else in the same server, on top of a card opened from the board: a tap that landed on its neighbour is one tap from right.
function laneRow(k,u){
  if(k==null||inRun()) return ''; const st=E.site(V,k), ice=E.iceOf(V,k)||[], ups=E.upsOf(V,k), l=[...(st&&st.root?[[st.root,'r']]:[]),...ups.map((x,i)=>[x,'u'+i]),...ice.map((x,i)=>[x,String(i)])]; if(l.length<2) return '';
  return `<div class="lrow"><button class="lsv" data-act="srv" data-k="${k}">${E.srvName(V,k)}</button>${l.map(([o,p])=>{ const see=o.rez||sees('A'), c=cardOf(o.u), fw=/^\d/.test(p); return `<button class="lth ${o.u===u?'on':''}" data-act="card" ${cardAt(o,k,p)} aria-label="${see?esc(c.n):fw?'Face-down firewall':'Face-down card'}${o.u===u?', open now':''}"><i class="${see?'a-'+c.id:'a-backA'} ${fw?'fw':''}"></i></button>`; }).join('')}</div>`;
}
function inspHTML(u,at){
  if(V.set) return gInsp(u,at);
  if(at){ const x=atSpot(at); if(!x) return ''; u=x.o.u; }
  const c=cardOf(u), loc=locate(u), inPlay=loc.z==='ice'||loc.z==='root', o=loc.I||loc.r, T=isTable(), hidden=loc.z==='hand'&&!sees(loc.w)||loc.z==='deck'||inPlay&&!o.rez&&!sees('A');
  let more='', b='', where='', big;
  if(hidden){ big=`<div class="big a-backA" style="--kc:var(--syn);background-size:cover"></div>`;
    if(loc.z==='ice'){ where='Face-down firewall'; more=`<div class="box">Nobody has paid for this one yet. When ${T?'the Ghost reaches':'you reach'} it, it wakes up if the Syndicate armed it and can afford it. They have ${cr(V.A.cred)}. If it stays asleep, ${T?'the Ghost walks':'you walk'} past.</div>`; }
    else if(loc.z==='root'){ where='Face-down card in '+E.srvName(V,loc.k); more=`<div class="box">A project worth points, something that earns money, or a trap.${o.prog?` It has been advanced ${o.prog===1?'once':o.prog+' times'}. If it’s a Honeypot, that’s ${2*o.prog} damage.`:''}</div>`; }
    if(T && inPlay && main() && V.cur==='A'){                            // the table: only what everyone already knows about it
      if(loc.z==='root' && o.prog) b=btn('doadv',`data-k="${loc.k}"`,'Advance','1 action and 1 credit',V.A.cred>=1,'syn');
      else more+=`<p class="dimt">${nm('A')} can look at it${loc.z==='ice'?', arm it or wake it up':' or advance it'} on their own device.</p>`; }
    if(inPlay) b+=runBtn(loc.k);
  } else {
    big=bigCard(u,false,true); const mine=main(), A=V.cur==='A', L=leg();
    where={hand:'',rig:'In the Ghost’s rig',heap:'In the Ghost’s discard pile',arch:'In the Archive',scoredA:'Scored by the Syndicate',scoredB:'Stolen by the Ghost',ice:`On ${loc.k?E.srvName(V,loc.k):''}${o&&!o.rez?', face-down':', active'}`,root:`In ${loc.k?E.srvName(V,loc.k):''}${o&&!o.rez?', face-down':', active'}`}[loc.z]||'';
    if(loc.z==='hand' && live() && E.actor(V)===loc.w){ const d=dropInfo(u);
      if(d.mode==='all') b=btn('playcard',`data-u="${u}"`,d.verb,d.cost,true,loc.w==='A'?'syn':'gh');
      else if(d.mode==='lanes') b=btn('choose',`data-u="${u}"`,d.verb,d.cost,true,loc.w==='A'?'syn':'gh');
      else b=btn('','',d.verb||'Can’t play it',d.why,false); }
    if(loc.z==='root'){ const r=loc.r;
      if(r.prog||c.k==='project') more+=`<div class="box">Advanced ${r.prog}${c.k==='project'?` of ${c.req}`:r.prog===1?' time':' times'}.${c.adv&&r.prog?` Deals ${2*r.prog} damage if the Ghost opens it.`:''}</div>`;
      if(r.rez&&c.load) more+=`<div class="box">${cr(r.cred)} left on it.</div>`;
      if(mine&&A){ if(c.k==='project'||c.adv) b+=btn('doadv',`data-k="${loc.k}"`,c.k==='project'&&r.prog+1>=c.req?'Advance and score':'Advance','1 action and 1 credit',L.some(x=>x.t==='adv'&&x.s===loc.k),'syn');
        if(c.k==='asset'&&!c.adv&&!r.rez) b+=btn('dorez',`data-k="${loc.k}" data-p="r"`,'Activate',cr(c.rez)+', no action',V.A.cred>=c.rez,'syn'); }
      b+=runBtn(loc.k); }
    if(loc.z==='ice'){ const I=loc.I;
      if(!I.rez&&sees('A')) more+=`<div class="box">${I.arm?`<b>Armed.</b> It wakes up when the Ghost arrives, if you have ${cr(c.rez)} then.`:'<b>On hold.</b> It stays asleep even if the Ghost arrives, so you keep your credits.'}</div>`;
      if(mine&&A&&!I.rez) b+=btn('doarm',`data-k="${loc.k}" data-p="${loc.p}"`,I.arm?'Put on hold':'Arm it','free, and secret',true,'')+btn('dorez',`data-k="${loc.k}" data-p="${loc.p}"`,'Activate now',cr(c.rez)+', shows it',V.A.cred>=c.rez,'');
      if(I.rez&&viewSeat()==='B'&&!T){ const q=breakOptions(u); more+=`<div class="box">${q.length?`Your cheapest way through is <b>${esc(cardOf(q[0].bu).n)}</b>, ${cr(q[0].cost)}.`:`You have nothing that breaks a ${FWT[c.t]} yet.`}</div>`; } }
    if(loc.z==='rig'){ if(c.load) more+=`<div class="box">${cr(loc.x.cred)} left on it.</div>`;
      if(mine&&A&&c.k==='contact') b+=btn('dotrashc',`data-u="${u}"`,'Trash it',V.B.tags?'1 action and 2 credits':'only while the Ghost is tagged',L.some(x=>x.t==='trashc'&&x.u===u),'danger'); }
  }
  if(deepOn()&&live()){ const y=loc.z==='hand'&&b?cardWhy(c):boardWhy(b); if(y) more+=`<div class="box deepb">${y}</div>`; }
  const row=inPlay?laneRow(loc.k,u):'';
  return `<div class="insp ${row?'rowed':''}" data-act="scrim" role="dialog" aria-modal="true">${row}<button class="ib" style="position:absolute;right:max(6px,var(--sr));top:max(6px,var(--st))" data-act="close" aria-label="Close">${ic('x')}</button><div class="hold">${big}</div>${where||eyesOn(u,loc.z,o)?`<div class="where">${where}${eyesOn(u,loc.z,o)}</div>`:''}${more?`<div class="more">${more}</div>`:''}${b?`<div class="bs">${b}</div>`:''}</div>`;
}
// ----- places and players
function srvSheet(k){
  const st=E.site(V,k), ice=E.iceOf(V,k)||[];
  const what=k==='R'?`The Syndicate’s deck, ${E.plural(V.A.deck.length,'card')}. A run here shows the Ghost the top card. If the Syndicate has to draw and it’s empty, the Ghost wins.`
    :k==='H'?`The Syndicate’s hand, ${E.plural(V.A.hand.length,'card')}. A run here shows the Ghost one of them at random.`
    :k==='X'?`The Syndicate’s discard pile, ${E.plural(V.A.arch.length,'card')}${V.set?(E.fd(V).length?`, ${E.fd(V).length} of them face-down`:''):', face-up'}. A run here ${V.set?'turns them all up and ':''}lets the Ghost steal any project in it.`
    :st?`${st.root?(E.upsOf(V,k).length?E.plural(1+E.upsOf(V,k).length,'card')+' are':'One card is')+' installed here'+(st.root.prog?`, ${E.upsOf(V,k).length?'one of them ':''}advanced ${st.root.prog===1?'once':st.root.prog+' times'}`:'')+'.':E.upsOf(V,k).length?`${E.plural(E.upsOf(V,k).length,'card')} installed here.`:'Nothing is installed here.'} Projects and assets live in sites like this.`:'';
  const g=ice.length?`<h3>${E.plural(ice.length,'firewall')}, outermost first</h3><div class="piles">${[...ice].reverse().map(I=>I.rez||sees('A')?smallCard(I.u):`<button class="card a-backA" style="background-size:cover;--kc:var(--syn)" data-act="card" ${cardAt(I,k,ice.indexOf(I))} aria-label="Face-down firewall"></button>`).join('')}</div>`:'<p class="dimt">No firewall in front of it.</p>';
  const inside=st&&st.root||E.upsOf(V,k).length?`<h3>In the ${st?'site':'server'}</h3><div class="piles">${[...(st&&st.root?[[st.root,'r']]:[]),...E.upsOf(V,k).map((x,i)=>[x,'u'+i])].map(([x,p])=>x.rez||sees('A')?smallCard(x.u):`<button class="card a-backA" style="background-size:cover;--kc:var(--syn)" data-act="card" ${cardAt(x,k,p)} aria-label="Face-down card"></button>`).join('')}</div>`:'';
  return `<h2>${E.srvName(V,k)}</h2><p>${what}</p>${g}${inside}${k==='X'&&V.A.arch.length?`<h3>In the Archive</h3><div class="piles">${V.A.arch.slice().reverse().map(archCard).join('')}</div>`:''}${deepOn()&&main()&&V.cur==='B'?ifRun(k):''}<div class="stack">${runBtn(k)}</div>`;
}
const archCard = u => E.fd(V).includes(u)&&!sees('A') ? '<div class="card a-backA" style="background-size:cover;--kc:var(--syn)" role="img" aria-label="Face-down card"></div>' : smallCard(u,E.fd(V).includes(u)?{cls:'facedown'}:{});
function stripSheet(w){
  const p=V[w], li=a=>`<ul class="lines">${a.map(x=>`<li>${x}</li>`).join('')}</ul>`;
  let h=`<h2>${nm(w)}, the ${SIDE[w]}</h2>`;
  h+=w==='A'?li([`${cr(p.cred)}, ${E.plural(p.hand.length,'card')} in hand, ${p.deck.length} in Research.`,`${p.pts} of ${E.winAt(V)} points.`,'3 actions a turn, and a free card at the start of each.',...(V.set?[`Can hold ${E.handMax(V,'A')} cards at the end of a turn.`]:[])])
    :li([`${cr(p.cred)}, ${E.plural(p.hand.length,'card')} in hand, ${p.deck.length} in the deck.`,`${p.pts} of ${E.winAt(V)} points.`,'4 actions a turn. No free card.',...(SG.isE(V.set)||V.set&&E.handMax(V,'B')!==5?[`Can hold ${Math.max(0,E.handMax(V,'B'))} cards at the end of a turn.${p.core?` Lasting damage took away ${p.core}.`:''}`]:[]),`${E.plural(p.tags,'tag')}. While tagged, contacts can be trashed and ${V.set?'some cards hit harder':'Kill Switch can be played'}. Losing one costs 1 action and 2 credits.`,'Damage throws away cards at random. More damage than cards, and the Ghost is out.']);
  const r=rivalOf(); if(r&&w===viewSeat()) h+=`<h3>What ${r} sees of you</h3>${openList(w,!!V.set)}${mayTheirs()?'<div class="stack"><button class="btn" data-act="theirs">See their view</button></div>':''}`;
  if(deckNow(w)) h+=`<h3>Deck: ${esc(deckNow(w).n)}</h3><p class="dimt">${esc(deckNow(w).how)} ${deckNow(w).us.length} cards.</p>`;
  if(V.set&&p.id) h+=whoCard(p.id);
  if(p.scored.length) h+=`<h3>${w==='A'?'Scored':'Stolen'}</h3><div class="piles">${p.scored.map(u=>smallCard(u)).join('')}</div>`;
  if(w==='B'&&p.heap.length) h+=`<h3>Used and lost cards</h3><div class="piles">${p.heap.slice().reverse().map(u=>smallCard(u)).join('')}</div>`;
  if(sees(w)&&w!==viewSeat()) h+=`<h3>Hand</h3><div class="piles">${p.hand.map(u=>smallCard(u)).join('')||'Empty'}</div>`;
  return h;
}
const memSheet = () => `<h2>Memory</h2><p>Programs need memory to run. The Ghost has 4, and ${V.set?'some gear adds more':'Coolant Rig adds 2'}. Gear and contacts don’t use any.</p><p class="dimt">${E.memUsed(V)} of ${E.memMax(V)} in use.</p>`;
const pileSheet = p => `<h2>${p==='X'?'Archive':'Used and lost cards'}</h2><div class="piles">${(p==='X'?V.A.arch:V.B.heap).slice().reverse().map(p==='X'?archCard:u=>smallCard(u)).join('')||'Empty'}</div>`;

// ----- menu and settings
function menuHTML(){
  if(isTable()) return `<h2>Blackwire</h2><p class="dimt">Code <span class="code">${G.gid}</span>. This device is the table: it shows the city, and the player to move can play here.</p><div class="stack"><button class="btn" data-act="link">Connection</button></div><div class="stack two"><button class="btn" data-act="log">What happened</button><button class="btn" data-act="rules">Rules and cards</button></div><div class="stack"><button class="btn" data-act="settings">Settings</button><button class="btn main" data-act="home">Home</button></div>`;
  if(G.lesson) return `<h2>Lesson</h2><div class="stack"><button class="btn" data-act="rules">Rules and cards</button><button class="btn" data-act="settings">Settings</button><button class="btn main" data-act="home">Leave the lesson</button></div>`;
  const net=isNet(), near=net&&NEAR.has(G.gid); let l='';
  if(net){ l=`<p class="dimt">Code <span class="code">${G.gid}</span>. You are ${nm(G.mySeat||'A')}, the ${SIDE[G.mySeat||'A']}.</p><div class="stack"><button class="btn" data-act="link">Connection${NEAR.on?'':', sound and alerts'}</button>`;
    l+=watching()?'<button class="btn" data-act="takeover">Take over and play both sides here</button>':G.oneSeat?'<button class="btn main" data-act="twophones">Back to two phones</button>':'<button class="btn" data-act="onephone">Switch to one phone<small>play both sides here, the other one watches</small></button>'; l+='</div>'; }
  else if(!G.ai) l='<div class="stack"><button class="btn" data-act="upgrade">Play on two phones</button><button class="btn" data-act="players">Names</button></div>';
  if(mayTheirs()) l+=`<div class="stack"><button class="btn" data-act="theirs">See what ${rivalOf()} sees</button></div>`;
  return `<h2>Blackwire</h2>${l}<div class="stack two"><button class="btn" data-act="log">What happened</button><button class="btn" data-act="rules">Rules and cards</button><button class="btn" data-act="settings">Settings</button><button class="btn" data-act="askrematch">New game</button></div><div class="stack"><button class="btn main" data-act="home">Home</button></div>`;
}
const tog=(k,t,s='')=>`<div class="set"><span>${t}${s?`<small>${s}</small>`:''}</span><button class="sw ${prefs[k]?'on':''}" data-act="pref" data-p="${k}" role="switch" aria-checked="${!!prefs[k]}" aria-label="${t}"></button></div>`;
function settingsHTML(){
  const q=prefs.gfx;
  return `<h2>Settings</h2>${tog('fx','Sound effects')}${tog('music','Music')}${tog('haptic','Vibration')}${tog('fast','Faster animations')}${tog('coach','Suggest moves','What you could do next, and why. New things are explained too')}${isTable()?'':tog('explain','Explain everything','What each action does, and every step of a run')}
   <h3>Graphics</h3><div class="seg">${[['auto','Automatic'],['2','Best'],['0','Save battery']].map(([k,t])=>`<button data-act="gfx" data-q="${k}" class="${String(q)===k?'on':''}">${t}</button>`).join('')}</div>
   <h3>Two players</h3>${tog('hide','Hide the other side’s cards','On one phone. Turn off to play open-handed.')}${tog('gate','“Pass the phone” screen')}${tog('recap','Recap between turns')}${tog('flash','Light up when it’s my turn')}
   ${isTable()?'':alertsHTML(ui.home)}
   <div class="stack"><button class="btn" data-act="resettips">Show the explanations again</button></div>`;
}
const playersHTML = () => `<h2>Who’s playing?</h2><label for="rnA">The Syndicate</label><input type="text" id="rnA" maxlength="8" value="${esc(G.names.A)}" autocomplete="off"><label for="rnB">The Ghost</label><input type="text" id="rnB" maxlength="8" value="${esc(G.names.B)}" autocomplete="off"><div class="stack two"><button class="btn" data-act="swapnames">Swap sides</button><button class="btn main" data-act="rename">Save</button></div>`;
const soloHTML = () => `<h2>Play the computer</h2><p class="dimt">You are the ${SIDE[ui.hseat]}. Change sides on the home screen.</p><div class="stack">${AI.LEVELS.map(l=>`<button class="btn ${l.id===prefs.lvl?'main':''}" data-act="solo" data-l="${l.id}">${l.name}<small>${l.blurb}</small></button>`).join('')}</div>`;
const soundHTML = () => `<h2>Play by sound</h2><p>Two phones next to each other, no internet needed. Moves travel as short chirps from speaker to microphone.</p><div class="stack two"><button class="btn main" data-act="hostsnd">Host by sound</button><button class="btn main" data-act="joinsnd">Join by sound</button></div>`;
const lessonsHTML = () => `<h2>Lessons</h2><p class="dimt">About two minutes each.</p><div class="stack"><button class="btn gh" data-act="lesson" data-n="1">Break in<small>your first run as the Ghost</small></button><button class="btn syn" data-act="lesson" data-n="2">Guard a project<small>your first score as the Syndicate</small></button></div>`;
function primerHTML(){ const s=ui.sheet.s;
  return `<h2>You’re the ${SIDE[s]}</h2>${s==='A'?`<ul class="lines"><li>Put <b>projects</b> face-down in sites.</li><li>Guard them with <b>firewalls</b>. Keep credits to wake them up.</li><li><b>Advance</b> a project until it scores. ${winPts()} points wins.</li></ul>`:`<ul class="lines"><li>Install <b>breakers</b> and save credits.</li><li><b>Run</b> on a server, cut through its firewalls, and look inside.</li><li>Any <b>project</b> you find is yours. ${winPts()} points wins.</li></ul>`}
  ${tog('explain','Explain everything','What each action does, and every step of a run. You can switch it off in Settings.')}<div class="stack two"><button class="btn" data-act="lesson" data-n="${s==='A'?2:1}">Show me first</button><button class="btn main" data-act="close">Let’s play</button></div>`; }
function maybePrimer(s){ if(prefs.coach && !prefs.seen.primer && !prefs.seen['les'+(s==='A'?2:1)]){ prefs.seen.primer=1; savePrefs(); openSheet({k:'primer',s}); } }

// ----- connection
function netLine(){ if(!G||!G.net.internet) return 'Off'; if(NEAR.has(G.gid)) return NEAR.line(); const st=NET.status; return (st==='online'?'Connected':st==='connecting'?'Connecting…':st==='off'?'Off':'Reconnecting…')+(NET.pending?`, ${NET.pending} waiting to send`:'')+(NET.lastErr?', '+NET.lastErr:''); }
const sw=(on,act,l)=>`<button class="sw ${on?'on':''}" data-act="${act}" role="switch" aria-checked="${!!on}" aria-label="${l}"></button>`;
const protos=()=>`<select id="sproto">${SND.PROTOS.map(([k,l])=>`<option value="${k}" ${SND.opt.proto===k?'selected':''}>${l}</option>`).join('')}</select>`;
function linkSheet(){
  if(!isNet()) return `<h2>One phone</h2><p>You’re passing one phone back and forth. You can carry this game on with a phone each: the other one catches up on every move so far.</p><div class="stack"><button class="btn main" data-act="upgrade">Play on two phones</button></div>`;
  const near=NEAR.has(G.gid), on=SND.started&&G.net.sound;
  return `<h2>Connection</h2><p>Game code <span class="code" style="font-size:24px">${G.gid}</span>${isTable()?'. This device is the table.':''}</p>${G.role==='host'&&!G.joined?`<div class="box">${near?'On the other device: open Blackwire and tap <b>Join nearby</b>.':G.net.internet?'On the other phone: open Blackwire, tap <b>Join online</b> and type this code.':'On the other phone: <b>By sound</b>, then <b>Join by sound</b>. Hold the phones close.'}${G.set?' These cards need the newest Blackwire on both devices: if the other one keeps waiting for the invite, update it there.':''}</div>`:''}
   <div class="set"><span>${near?'Nearby':'Internet'}<small id="netst">${netLine()}</small></span>${near?'':sw(G.net.internet,'tnet','Internet')}</div>
   ${SYNC.modeRow()}
   ${isTable()?'':alertsHTML()}
   ${SND.available()&&!isTable()?`<div class="set"><span>Sound<small>Chirps from speaker to microphone. Keep the phones within a metre.</small></span>${sw(G.net.sound,'tsnd','Sound')}</div>
   <details><summary>Sound settings</summary><label for="sproto">Kind of chirp. Each phone hears every kind.</label>${protos()}<label for="svol">Chirp volume</label><input type="range" id="svol" min="5" max="100" step="5" value="${SND.opt.vol}"><div class="meter"><i id="lvl"></i></div>
   <div class="stack two"><button class="btn" data-act="stest" ${SND.started?'':'disabled'}>Test speaker</button><button class="btn" data-act="resendsnd" ${on?'':'disabled'}>Resend by sound</button></div><div class="stack"><button class="btn" data-act="fullsnd" ${on?'':'disabled'}>Send the whole game by sound</button></div><p class="diag" id="diag">${esc(SND.diag(' · move #'+G.moves.length))}</p></details>`:''}
   <div class="set"><span>Game check<small>Move <span id="smove">${G.moves.length}</span>. Both phones should show the same letters.</small></span><b class="code" id="shash" style="font-size:20px">${P.stateHash(S)}</b></div>
   <div class="stack"><button class="btn main" data-act="resend">Resend everything</button></div><p class="dimt" style="margin-top:10px">${near?'If the devices ever disagree, do this on either one.':'If the phones ever disagree, do this on either one. The relay keeps a game for 30 days after its last move.'}</p>`;
}
function alertsHTML(home){
  const on=prefs.alerts, oth=!home&&G&&G.mySeat&&G.role!=='local'?(G.alertIds||{})[opp(G.mySeat)]:undefined, ol=oth?` ${esc(G.names[opp(G.mySeat)])}’s alerts are on.`:'';
  if(NEAR.on) return `<div class="set"><span>Turn alerts<small>A notification when it’s your turn.${ol} For every game of Blackwire on this device.</small></span>${sw(on,'talert','Turn alerts')}</div>${on?`<div class="alertbox">${NEAR.alertsBox()}</div>`:''}`;
  return `<div class="set"><span>Turn alerts<small>A push from the ntfy app when it’s your turn.${ol} For every game on this phone.</small></span>${sw(on,'talert','Turn alerts')}</div>
   ${on?`<div class="alertbox"><p class="dimt">In the free <b>ntfy</b> app, subscribe to <span class="code" style="white-space:nowrap">${ALERT.topic(alertId())}</span> (server ntfy.sh). The other phone sends the alert when it passes the turn to you, so it needs Internet on.</p>
   <div class="stack three"><button class="btn" data-act="acopy">Copy</button><a class="btn" href="${ALERT.BASE}/${ALERT.topic(alertId())}" target="_blank" rel="noopener">Open</a><button class="btn" data-act="atest">Test</button></div></div>`:''}`;
}
const listenSheet = () => `<h2>Listening for an invite…</h2><p>On the other phone, tap <b>By sound</b>, then <b>Host by sound</b>. Hold the phones close, speaker toward microphone.</p><div class="meter"><i id="lvl"></i></div><p class="diag" id="diag">${esc(SND.diag())}</p><label for="sproto">Kind of chirp for my replies</label>${protos()}<div class="stack"><button class="btn" data-act="joinsndcancel">Cancel</button></div>`;
function upgradeSheet(){
  const snd2=SND.available(), s=ui.upSeat||'A', via=ui.upVia||(NEAR.on?'nearby':'internet'), v=(k,t)=>`<button data-act="upvia" data-v="${k}" class="${via===k?'on':''}">${t}</button>`;
  return `<h2>Play on two phones</h2><p class="dimt">This phone hosts. The other one joins and catches up on every move so far.</p><h3>Who is holding this phone?</h3><div class="seg">${['A','B'].map(w=>`<button data-act="upseat" data-s="${w}" class="${s===w?'on':''}">${nm(w)}, ${SIDE[w]}</button>`).join('')}</div>
   <h3>Connect by</h3><div class="seg">${NEAR.on?v('nearby','Nearby'):''}${v('internet','Internet')}${snd2?v('sound','Sound')+v('both','Both'):''}</div><div class="stack"><button class="btn main" data-act="upgo">Start hosting</button></div>`;
}
// ----- rules
function rulesHTML(){
  const all=side=>`<div class="piles">${E.UID0.map((id,u)=>[id,u]).filter(([id,u],i,a)=>C[id].s===side&&a.findIndex(x=>x[0]===id)===i).map(([,u])=>smallCard(u,{act:'cardref'})).join('')}</div>`, ul=a=>`<ul class="lines">${a.map(x=>`<li>${x}</li>`).join('')}</ul>`, g=(a,b)=>`<div class="set" style="min-height:44px;padding:4px 0">${a}<span>${b}</span></div>`;
  return jumpBar()+LK(`<h2 id="r-top">How to play</h2><p>One of you is the <b>Syndicate</b>, guarding secret projects. The other is the <b>Ghost</b>, breaking in to steal them. Each has its own 30-card deck.</p>${whichRules(null)}
  <details open><summary>Winning</summary>${ul(['First to <b>7 points</b>. The Syndicate scores projects, the Ghost steals them.','The Syndicate also wins if the Ghost takes more damage than they have cards in hand.','The Ghost also wins if the Syndicate has to draw from an empty Research.'])}</details>
  <details><summary>The Syndicate’s turn</summary>${ul(['A free card, then <b>3 actions</b>.','An action can be: 1 credit, draw a card, install a card, play an operation, or advance a card (1 credit more).','Projects and assets go in <b>sites</b>, face-down, one per site, up to 5 sites.','<b>Firewalls</b> go in front of any server. Installing one costs 1 credit for each firewall already there.','Activating an asset or firewall costs credits but no action.','A project scores the moment it has all its advances.'])}</details>
  <details><summary>The Ghost’s turn</summary>${ul(['<b>4 actions</b>, no free card.','An action can be: 1 credit, draw a card, install a program, gear or contact, play an event, run on a server, or lose a tag (2 credits more).','Programs use memory. You have 4.'])}</details>
  <details><summary>A run, step by step</summary><ol class="lines"><li>Pick a server: <b>Research</b> (the deck), the <b>Boardroom</b> (the hand), the <b>Archive</b> (the discard pile) or a <b>site</b>.</li><li>Meet its firewalls one at a time, outermost first. A sleeping one wakes up if it’s armed and the Syndicate can pay. If not, you walk past.</li><li>Cut its lines with the right breaker: pay to match its strength, then pay for each line. Lines you don’t cut fire, top to bottom.</li><li>After each firewall, keep going or jack out.</li><li>Inside, you see the card. Projects are stolen. Assets can be trashed for a price.</li></ol></details>
  <details><summary>Breakers</summary>${ul(['<b>{sledge}</b> breaks Walls: {brick}, {rampart}.','<b>{pick}</b> breaks Locks: {cipher}, {toll}.','<b>{decoy}</b> breaks Hunters: {snare}, {reaper}.','<b>{skel}</b> breaks everything, for more.'])}</details>
  <details><summary>Tags, damage and traps</summary>${ul(['A <b>tag</b> means the Syndicate knows where the Ghost is. They can trash contacts (1 action, 2 credits) and play {kill}.','<b>Damage</b> throws away random cards from the Ghost’s hand.','A <b>{honey}</b> can be advanced like a project. Opening it deals 2 damage for each advance.'])}</details>
  <details><summary>Both sides</summary>${ul(['At the end of your turn, discard down to 5 cards.','Cards that earn money pay out at the start of their owner’s turn.'])}</details>`)+guideHTML(null)+`
  <h2 class="gh2" id="r-cards">The cards</h2><p class="dimt">Tap a card to read how it works and when to use it.</p>
  <details><summary>Syndicate cards</summary>${all('A')}</details><details><summary>Ghost cards</summary>${all('B')}</details>
  <h2 class="gh2" id="r-look">More</h2>
  <details><summary>Symbols</summary>${g(ic('cred'),'Credits')}${g(ic('hand'),'Cards in hand')}${g(ic('adv'),'Advances')}${g(ic('str'),'Strength')}${g(ic('pts'),'Points')}${g(ic('tag'),'Tag')}${g(ic('dmg'),'Damage')}${g(ic('mem'),'Memory')}${g(ic('end'),'Line: end the run')}${g(ic('lose'),'Line: the Ghost loses credits')}${g(ic('trash'),'Trash')}</details>
  <div class="stack"><button class="btn" data-act="lessons">Play the lessons</button></div>`;
}

// ---------- choosing a place: tap a lit lane, or drag onto it ----------
function dropInfo(u){           // what this card in hand can do right now
  const c=cardOf(u), w=uSideOf(u), pd=S&&S.pend[0];
  if(!live() || E.actor(S)!==w) return {mode:'bad',verb:'Not your turn',why:'you can read it, though'};
  if(pd&&pd.k==='disc') return {mode:'all',verb:'Discard it',cost:'',say:'Let go to discard',a:{t:'disc',u}};
  if(S.pend.length) return {mode:'bad',verb:S.run?'Finish the run first':'Choose first',why:''};
  if(S.set) return gDrop(u,c,w);
  if(w==='A'){
    if(c.k==='op'){ const ok=leg().some(x=>x.t==='op'&&x.u===u); return ok?{mode:'all',verb:'Play it',cost:cr(c.cost),say:`Let go to play ${esc(c.n)}`,a:{t:'op',u}}:{mode:'bad',verb:'Can’t play it',why:S.A.cred<c.cost?`costs ${c.cost}, you have ${S.A.cred}`:c.needRun?'only after a turn with a successful run':'only while the Ghost is tagged'}; }
    const t={}; for(const k of [...E.servers(S),'n']){ const n=E.installCost(S,u,k); if(n==null) continue; const st=k==='n'?null:E.site(S,k), old=c.k!=='fw'&&st&&st.root; t[k==='n'?'N':lk(S,k)]={k,ok:S.A.cred>=n,s:old?'replaces '+cardOf(old.u).n:n?cr(n):'free'}; }
    return {mode:'lanes',verb:'Install it',cost:'1 action, then pick a place',place:{act:'doinstall',u,t,say:c.k==='fw'?`Which server should <b>${esc(c.n)}</b> guard?`:`Where should <b>${esc(c.n)}</b> go?`}};
  }
  if(c.k==='event'){ const why=E.eventOK(S,u); if(why) return {mode:'bad',verb:'Can’t play it',why:esc(why)}; const n=cr(c.cost)+(c.extra?' and 3 actions':'');
    if(c.run==='any') return {mode:'lanes',verb:'Play it',cost:n+', then pick a server',place:runPlace(u)};
    return {mode:'all',verb:'Play it',cost:n+(c.run?', '+pathWords(c.run):''),say:`Let go to play ${esc(c.n)}`,a:{t:'event',u}}; }
  const why=E.ghostInstallOK(S,u); return why?{mode:'bad',verb:'Can’t install it',why:esc(why)+(why==='Not enough memory'?` (${E.memUsed(S)} of ${E.memMax(S)} used)`:'')}:{mode:'all',verb:'Install it',cost:cr(c.cost)+(c.mem&&c.k==='prog'?`, ${c.mem} memory`:''),say:`Let go to install ${esc(c.n)}`,a:{t:'install',u}};
}
const uSideOf = u => E.uSide(u);
function runPlace(u,only){ const t={}; for(const k of E.servers(S)) if(!only||only.includes(k)) t[lk(S,k)]={k,ok:true,s:priceTag(k),warn:pathInfo(k).blocked}; return {act:u==null?'dorun':'doevk',u,t,say:(u==null?'Which server?':`<b>${esc(cardOf(u).n)}</b>: which server?`)+(deepOn()?'<small>Under each one: what its firewalls cost you. An unknown one is still face-down.</small>':'')}; }
function advPlace(){ const t={}; for(const a of leg()) if(a.t==='adv'){ const st=S.sites[+a.s], c=cardOf(st.root.u); t['s'+st.no]={k:a.s,ok:true,s:isTable()?`${st.root.prog+1} advances`:c.k==='project'?`${st.root.prog+1} of ${c.req}`:`bluff, ${st.root.prog+1}`}; } return {act:'doadv',t,say:'Which card do you want to advance?'+(deepOn()?'<small>1 action and 1 credit. A project scores when it has enough.</small>':'')}; }
function openPlace(p){ ui.sheet=null; ui.place=p; const o={}; for(const k in p.t) if(p.t[k].ok) o[k]={col:p.t[k].warn?'#ff4d4d':V.cur==='A'?'#ffae3b':'#7fe3ff',k:1}; WORLD.targets(o); syncWorld(); snd('open'); render(); }
function unplace(){ if(!ui.place) return; ui.place=null; WORLD.targets(null); syncWorld(); render(); }

// ---------- fingers ----------
let DR=null, noClick=false; const pt=e=>[e.clientX,e.clientY];
addEventListener('pointerdown',e=>{
  SFX.unlock(); noClick=false; if(e.button>0) return;
  const card=e.target.closest('#hand .card'), run=e.target.closest('#runb');
  if(card){ const u=+card.dataset.u; DR={k:'card',u,x:e.clientX,y:e.clientY,id:e.pointerId}; if(ui.focus!==u){ ui.focus=u; snd('hover'); layoutHand(); } }
  else if(run && !run.disabled && live()) DR={k:'run',x:e.clientX,y:e.clientY,id:e.pointerId};
  else if(ui.focus!=null){ ui.focus=null; layoutHand(); }
},{passive:true});
addEventListener('pointermove',e=>{
  const [x,y]=pt(e);
  if(!DR){ if(e.pointerType==='mouse'){ const c=e.target.closest&&e.target.closest('#hand .card'), u=c?+c.dataset.u:null; if(u!==ui.focus&&V&&!ui.home){ ui.focus=u; layoutHand(); } }
    const b=e.target.closest&&e.target.closest('.insp .big'); if(b&&!RM){ const r=b.getBoundingClientRect(), px=(x-r.left)/r.width-.5, py=(y-r.top)/r.height-.5; b.style.setProperty('--ry',(px*22)+'deg'); b.style.setProperty('--rx',(-py*16)+'deg'); b.style.setProperty('--gx',(px*100+50)+'%'); b.style.setProperty('--gy',(py*100+50)+'%'); } return; }
  if(e.pointerId!==DR.id) return; const dx=x-DR.x, dy=y-DR.y;
  if(DR.k==='card' && !DR.on){
    if(dy<-16 && -dy>Math.abs(dx)*.7 || DR.scrub && y<$('#hand').getBoundingClientRect().top-6) startDrag(DR,x,y);
    else if(Math.abs(dx)>9){ DR.scrub=noClick=true; const el=document.elementFromPoint(x,clamp(y,$('#hand').getBoundingClientRect().top+24,innerHeight-20)), c=el&&el.closest('#hand .card'); if(c&&+c.dataset.u!==ui.focus){ ui.focus=DR.u=+c.dataset.u; snd('hover'); layoutHand(); } }
  }
  if(DR.k==='run' && !DR.on && Math.hypot(dx,dy)>14){ if(!live()){ DR=null; return; } DR.on=noClick=true; const b=$('#runb').getBoundingClientRect(); DR.from=[b.left+b.width/2,b.top+4]; if(!ui.place) openPlace(runPlace(null)); DR.svg=fxEl('','<svg width="100%" height="100%" style="position:absolute;inset:0;overflow:visible"><path fill="none" stroke="#7fe3ff" stroke-width="4" stroke-linecap="round" style="filter:drop-shadow(0 0 8px #7fe3ff)"/><circle r="9" fill="#dffaff" style="filter:drop-shadow(0 0 10px #7fe3ff)"/></svg>',1e6); snd('lift'); }
  if(DR.on) moveDrag(x,y);
},{passive:true});
function startDrag(d,x,y){
  d.on=noClick=true; d.info=dropInfo(d.u); const el=handEls.get(d.u); if(!el){ DR=null; return; } d.el=el; snd('lift'); hap('light');
  const n=el.cloneNode(true); n.className='card dragc k-'+kk(cardOf(d.u)); n.removeAttribute('data-act'); n.style.cssText=''; document.body.appendChild(n); d.n=n; d.lx=x; el.classList.add('gone'); el.dataset.to='x'; ui.focus=null; layoutHand();
  if(d.info.mode==='lanes') openPlace(d.info.place);
  else { const o=document.createElement('div'); o.className='dropall '+(d.info.mode==='bad'?'bad':''); o.innerHTML=`<span>${d.info.mode==='bad'?`${d.info.verb}. ${d.info.why}`:`${d.info.say}${d.info.cost?`<br><small style="font:500 16px Barlow">${d.info.cost}</small>`:''}${deepOn()?`<br><small class="dw">${cardWhy(cardOf(d.u))}</small>`:''}`}</span>`; $('#stage').appendChild(o); d.o=o; document.body.classList.add('dropping'); }
}
function overStage(x,y){ const r=$('#stage').getBoundingClientRect(); return y<r.bottom+(DR&&DR.k==='card'?-14:6)&&y>r.top-20&&x>r.left&&x<r.right; }
function moveDrag(x,y){
  const d=DR, lanes=!!ui.place; d.at=[x,y]; let key=null; if(lanes&&overStage(x,y)){ key=WORLD.laneAt(x,y); if(!key||!ui.place.t[key]||!ui.place.t[key].ok) key=null; }
  if(key!==d.key){ if(d.key){ const o=document.querySelector(`.lane[data-lane="${d.key}"]`); if(o) o.classList.remove('hot'); } d.key=key; if(key){ const o=document.querySelector(`.lane[data-lane="${key}"]`); if(o) o.classList.add('hot'); snd('hover'); hap('light'); }
    if(d.k==='run'&&deepOn()&&ui.place){ if(!d.say) d.say=ui.place.say; ui.place.say=key?runLine(ui.place.t[key].k):d.say; put('say',sayHTML()); } }
  if(d.k==='card'){ d.ok=lanes?!!key:d.info.mode==='all'&&overStage(x,y); d.tilt=(d.tilt||0)*.8+clamp((x-d.lx)*1.6,-16,16)*.2; d.lx=x; const h=d.n.offsetHeight, w=d.n.offsetWidth; d.n.style.transform=`translate(${x-w/2}px,${y-h*.82}px) rotate(${d.tilt.toFixed(1)}deg) scale(${d.ok?.86:1})`; d.n.classList.toggle('ok',d.ok); if(d.o) d.o.classList.toggle('ok',d.ok); }
  else { const [a,b]=d.from, p=d.svg.querySelector('path'), c=d.svg.querySelector('circle'); p.setAttribute('d',`M${a} ${b}C${a} ${(b+y)/2} ${x} ${(b+y)/2} ${x} ${y}`); c.setAttribute('cx',x); c.setAttribute('cy',y); }
}
function endDrag(e,cancel){
  if(DR&&DR.on&&e.pointerId===DR.id&&!cancel) moveDrag(e.clientX,e.clientY);         // where the finger is now, on the city as it is now
  const d=DR; if(!d||e.pointerId!==d.id) return; DR=null;
  if(!d.on){ if(d.scrub&&e.pointerType==='mouse'){ ui.focus=null; layoutHand(); } return; }
  const P2=ui.place, key=d.key; let a=null;
  if(!cancel){ if(d.k==='run'){ if(key){ const k=P2.t[key].k; a={t:'run',k}; } } else if(d.ok) a=key?(d.info.place.act==='doevk'?{t:'event',u:d.u,k:P2.t[key].k}:{t:'install',u:d.u,to:P2.t[key].k}):d.info.a||null; }
  if(!cancel&&d.ok&&d.info&&d.info.list) setTimeout(()=>openOne(d.info),RM?0:220);                          // which card it goes on, or which way to use it
  if(d.svg) d.svg.remove(); if(d.o) d.o.remove(); document.body.classList.remove('dropping'); const done=a&&act(a);
  if(!done) unplace();
  if(d.n){ const n=d.n, h=n.getBoundingClientRect();
    if(done){ n.animate([{transform:n.style.transform,opacity:1},{transform:n.style.transform+' scale(.3)',opacity:0,filter:'brightness(3)'}],{duration:RM?1:260,easing:'ease-in'}).onfinish=()=>n.remove(); setTimeout(()=>n.remove(),500); }
    else { snd(d.info.mode==='bad'&&!cancel?'error':'drop'); const el=d.el; el.classList.remove('gone'); delete el.dataset.to; layoutHand(); const r=el.getBoundingClientRect(); n.style.transition='transform .22s cubic-bezier(.2,.9,.3,1)'; el.style.opacity=0; n.style.transform=`translate(${r.left}px,${r.top}px)`; setTimeout(()=>{ n.remove(); el.style.opacity=''; },RM?0:210); if(d.info.mode==='bad'&&overStage(e.clientX,e.clientY)) toast(d.info.verb,d.info.why,2600); } }
}
addEventListener('pointerup',e=>endDrag(e)); addEventListener('pointercancel',e=>endDrag(e,true));
document.addEventListener('contextmenu',e=>{ if(e.target.closest('#g,#pins')) e.preventDefault(); });
