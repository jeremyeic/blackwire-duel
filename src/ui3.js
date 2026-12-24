// ---------- playback: every move is acted out before the screen moves on ----------
const FL={flush:1}; const Q=[]; let playing=false, tok=0;
const pace = () => prefs.fast?.55:1;
function setCap(t,skip){ ui.cap=t; ui.skip=!!skip; put('say',sayHTML()); }
function draw(st){ V=st; render(); }
async function pump(){
  playing=true; const t=tok;
  while(Q.length && t===tok){ const q=Q.shift(); while(document.hidden && !q.local && !G.ai){ await sleep(250); if(t!==tok) return; } try{ await show(q,t); }catch(e){ if(e!==FL) console.error(e); } if(t!==tok) return; V=q.to; if(q.from) runNote(q.from,q.to); }
  if(t!==tok) return; playing=false; settle();
}
function flush(){ if(!playing && V===S) return; tok++; Q.length=0; playing=false; WORLD.snap(); settle(); }
function settle(){
  V=S; ui.moving=null; ui.cap=''; ui.skip=false; if(!S || ui.home) return;
  if(!V.run) ui.peek=false;
  render(); placeWorld(); SFX.music(V.phase==='over'?(iWon()?'win':'lose'):V.run?'run':'board');
  after();
}
const iWon = () => iWonAs(S);
let overT=0;
function after(){                  // things that wait until the table is still
  if(S.phase==='over' && ui.overSeen!==S.v && !G.lesson){ clearTimeout(overT); const v=S; overT=setTimeout(()=>{ if(S===v&&!ui.home){ ui.over=true; renderLayer(); } }, ui.overNow?0:1300); }
  aiTick(); if(G.lesson) lessonTick();
}
// one move, from the state before it to the state after it
async function show({from:a,to:b,local},t){
  const ok=()=>{ if(t!==tok) throw FL; }, w=async ms=>{ await sleep(ms*pace()); ok(); }, an=async(p,ms)=>{ await Promise.race([Promise.resolve(p),sleep(ms+500)]); ok(); }, D=ms=>ms*pace();
  const fx=b.fx||[], one=k=>fx.find(f=>f.k===k), has=k=>!!one(k), sa=seatOf(a), turn=has('turn')&&b.phase==='play', hide=shared()&&prefs.hide&&prefs.gate;
  if(has('undo')){ $('#fx').querySelectorAll(':scope>:not(.ring)').forEach(n=>n.remove()); draw(b); snd('undo'); ui.moving=null; placeWorld(400); if(!local && !ownElsewhere(b)) toast('Move taken back',`${nm(one('undo').by)} took back their last move.`); return; }
  if(b.set){ await showG({from:a,to:b,local},t); return; }
  const lines=b.log.filter(l=>l.v===b.v && !/^starts /.test(l.t)), rl=one('run'), R0=a.run, k=R0?R0.k:rl?rl.srv:null, pk=a.pend[0]&&a.pend[0].k;
  if(!local && (!R0 || pk==='acc') && lines.length) setCap(lines.filter(l=>!/^(accesses|breaks into|slips|runs on)/.test(l.t)).slice(0,2).map(said).join(' ')||'', true);
  if(k==null){ await plain(a,b,fx,local,w,hide); return; }

  // ----- a run
  const key=lk(a,k), ice=E.iceOf(a,k)||[], end=one('runend'), srv=E.srvName(a,k), mine=sa==='B'&&!isTable(), who=mine?'You':nm('B');
  const mv=(p,at,tx,s)=>{ ui.moving={k,p,at,t:tx,s}; if(V!==a&&V!==b) V=a; render(); };
  let p=(R0?R0.pos:ice.length)-1;
  if(rl){ const ev=one('play'); if(ev) await playCard(ev.u,local,w); ui.peek=false; snd('run_start'); hap('medium'); SFX.music('run'); SFX.tension(.25); mv(p,'gap',mine?`Running on ${srv}`:`${nm('B')} runs on ${srv}`); go(key,'start',0,D(300)); await w(260); }
  const moving=rl || pk==='jack' && !(end&&!end.ok&&!has('success'));
  if(moving && p>=0){
    const I=ice[p], c=cardOf(I.u), rz=one('rez'), bp=one('bypass'), seen=I.rez||rz;
    mv(p,'enc',seen||!mine?(mine?'Closing in':`${nm('B')} closes in`):'Something ahead',''); SFX.tension(.35+.12*(ice.length-p)); snd('approach'); await an(go(key,'enc',p,D(850)),D(850));
    if(rz){ syncWorld(b); WORLD.fx.rez(rz.u); snd('gate_'+c.t); hap('heavy'); mv(p,'enc',`${esc(c.n)} wakes up`,`The Syndicate pays ${cr(c.rez)}. ${FWT[c.t]}, strength ${c.str}.`); await w(850); tip('rez'); }
    if(bp){ snd('slip'); mv(p,'enc',`${esc(c.n)} never sees ${mine?'you':'them'}`,'Blitz Run bypasses it.'); WORLD.fx.pass(bp.u); await w(500); await an(go(key,'gap',p,D(600)),D(600)); tip('bypass'); }
    else if(!seen){ snd('slip'); mv(p,'enc','Dormant',`${mine?'You slip':nm('B')+' slips'} past a sleeping firewall.`); await w(420); await an(go(key,'gap',p,D(700)),D(700)); tip('slip'); }
  } else if(moving){ mv(-1,'in',mine?`Into ${srv}`:`${nm('B')} is at the door`,''); await an(go(key,'in',0,D(900)),D(900)); }
  if(pk==='enc'){
    const I=ice[p], c=cardOf(I.u), br=one('brk');
    if(br){ for(let i=0,n=0;i<c.subs.length;i++) if(br.m&(1<<i)){ const el=document.querySelector(`.srt[data-i="${i}"]`); if(el) el.classList.add('cut','snap'); WORLD.fx.cut(I.u,i); snd('cut',{step:n++}); hap('light'); await w(210); }
      const paid=a.B.cred-b.B.cred; if(paid>0) floatAt('#cred-B','−'+paid,'#ff9d8f'); }
    let ended=false;
    for(const f of fx.filter(f=>f.k==='sub')){ const s=c.subs[f.i], el=document.querySelector(`.srt[data-i="${f.i}"]`); if(el) el.classList.add('fired'); WORLD.fx.fire(f.u,s[0]); snd('fire'); hap('heavy');
      if(s[0]==='end'){ ended=true; await w(240); WORLD.fx.blocked(); snd('blocked'); splash('Blocked',esc(c.n)+' ends the run','#ff4d4d'); await w(900); }
      else { if(s[0]==='tag'){ snd('tag',{delay:.12}); floatAt('#strip-B','Tagged','#ff9d8f'); tip('tag'); } else if(s[0]==='dmg') hurt(one('dmg')); else if(s[0]==='lose') floatAt('#cred-B','−'+s[1],'#ff9d8f'); else if(has('trashp')){ snd('trash'); floatAt('#strip-B','Lost '+cardOf(one('trashp').u).n,'#ff9d8f'); }
        await w(620); } }
    if(!ended && b.phase==='play'){ WORLD.fx.pass(I.u); snd('pass'); mv(p,'gap',mine?'Through':`${nm('B')} gets through`,''); await w(330); await an(go(key,'gap',p,D(620)),D(620)); }
  }
  if(has('success')){ WORLD.fx.breach(key); snd('breach'); hap('ok'); SFX.tension(.9); mv(-1,'in','Inside',has('access')?'':'Nothing here to take.'); await w(520); }
  if(pk==='acc'){ const st=one('steal'), tr=one('trasha');
    if(st){ const c=cardOf(st.u); WORLD.fx.steal(key); snd('steal'); hap('ok'); takeCard('#pts-B'); bump($('#pts-B')); await w(380); splash('Stolen',`${esc(c.n)}, +${E.plural(c.pts,'point')}`,'#7fe3ff'); await w(1050); tip('steal'); }
    else if(tr){ WORLD.fx.trash(key); snd('trash'); hap('medium'); takeCard(null); await w(480); } else snd('leave'); }
  if(has('access') && b.run){ ui.moving=null; V=b; delete last.show; $('#show').classList.remove('in'); render(); void $('#show').offsetWidth; $('#show').classList.add('in'); snd('reveal'); if(!local) await w(700); }
  if(has('trap')){ WORLD.fx.trap(key); snd('trap'); splash('Trap!','Honeypot Server','#ff4d4d'); hurt(one('dmg'),true); await w(1000); tip('trap'); }
  if(has('win')){ await finale(b,w); return; }
  if(end){
    if(!end.ok && !fx.some(f=>f.k==='sub')) snd('jackout'); ui.moving=null; const keep=b.turn!==a.turn&&hide; if(!local) await w(260);
    if(keep){ V=Object.assign({},b,{run:null,pend:[],cur:'B',clicks:0}); render(); syncWorld(b); goBoard(D(800)); await w(700); } else { draw(b); syncWorld(b); goBoard(D(850)); await w(local?250:700); }
    if(turn && !keep) turnBanner(a,b,local);
    return;
  }
  ui.moving=null; if(V!==b) draw(b); if(!local) await w(450);
}
// a move that isn't part of a run
async function plain(a,b,fx,local,w,hide){
  const one=k=>fx.find(f=>f.k===k), pl=one('play'), turn=one('turn'), stop=turn&&hide&&b.phase==='play', ins=one('install'), before=b.turn!==a.turn;
  if(pl) await playCard(pl.u,local,w);
  if(stop){ V=a; } else draw(b);
  syncWorld(b);
  if(stop){ snd('turn_theirs'); return; }
  let n=0; const seat=viewSeat();
  if(ins){ if(ins.who==='A'){ snd('install_a'); hap('medium'); tip('install'); } else { snd('install_b'); hap('medium'); const el=document.querySelector(`[data-rig="${ins.u}"]`); if(el){ el.scrollIntoView({block:'nearest',inline:'end'}); bump(el); } } await w(local?0:350); }
  for(const f of fx){
    if(f.k==='adv'){ const st=a.sites[f.site], key=st&&'s'+st.no; WORLD.fx.advance(key); snd('advance',{step:st&&st.root?st.root.prog:0}); hap('medium'); await w(local?120:450); }
    else if(f.k==='score'){ const c=cardOf(f.u), key='s'+f.site; WORLD.fx.score(key); snd('score'); hap('ok'); splash('Scored',`${esc(c.n)}, +${E.plural(c.pts,'point')}`,'#ffae3b'); bump($('#pts-A')); tip('score'); await w(local?300:1100); }
    else if(f.k==='rez'){ WORLD.fx.rez(f.u); snd('rez'); hap('medium'); await w(local?0:500); }
    else if(f.k==='arm'){ if(local) snd('arm'); }                // secret: the other player's device keeps quiet about it
    else if(f.k==='tag'){ snd('tag'); hap('bad'); floatAt('#strip-B',`+${E.plural(f.n,'tag')}`,'#ff9d8f'); tip('tag'); await w(local?100:600); }
    else if(f.k==='untag'){ snd('untag'); floatAt('#strip-B','Tag gone','#7be0a3'); }
    else if(f.k==='dmg'){ hurt(f); await w(700); }
    else if(f.k==='prevent') floatAt('#strip-B','Suit blocks 1','#7be0a3');
    else if(f.k==='trashc'){ snd('trash'); hap('medium'); floatAt('#strip-B','Lost '+cardOf(f.u).n,'#ff9d8f'); await w(local?0:600); }
    else if(f.k==='cred'){ if(f.d>0) snd('credit',{step:n,delay:n*.07}); else if(!pl&&!ins) snd('spend'); floatAt('#cred-'+f.who,(f.d>0?'+':'−')+Math.abs(f.d),f.d>0?'#ffe2ad':'#ff9d8f',n++*110); }
    else if(f.k==='draw'){ snd('draw',{delay:n*.07}); if(f.who!==seat||isTable()) floatAt('#hand-'+f.who,'+1 card','#f2ece2',n*60); n++; }
    else if(f.k==='disc'){ snd('drop'); }
    else if(f.k==='win'){ await finale(b,w); return; }
  }
  if(turn && before) turnBanner(a,b,local);
  if(!local) await w(fx.length?620:350);
  if(turn && b.log.some(l=>l.v===b.v && /gains \d+ credit|takes \d+ credits from/.test(l.t))) tip('income');
}
async function finale(b,w){
  ui.moving=null; const x=b.winner, flat=x.how==='flatline', me=iWonAs(b); if(flat){ snd('flatline'); WORLD.fx.over('flat'); splash('Flatlined',`${nm(x.who)} wins`,'#ff4d4d'); hap('bad'); await w(1300); }
  draw(b); syncWorld(b); goBoard(900); if(!flat){ WORLD.fx.over(x.who); splash(x.how==='drain'?'Drained':E.winAt(b)+' points',`${nm(x.who)} wins`,x.who==='A'?'#ffae3b':'#7fe3ff'); }
  snd(me?'win':'lose'); hap(me?'ok':'bad'); await w(900);
}
const iWonAs = b => shared()||watching()||isTable()||!b.winner||b.winner.who===viewSeat();
function hurt(f,quietly){ if(!f){ return; } WORLD.fx.damage(f.n); if(!quietly) snd('damage'); hap('bad'); floatAt('#strip-B',`−${E.plural(f.n,'card')}`,'#ff9d8f'); tip('dmg'); if(f.lost&&viewSeat()==='B') f.lost.forEach((u,i)=>flyCard(u,i)); }
function turnBanner(a,b,local){
  if(b.phase!=='play'||a.turn===b.turn) return; const me=canSeat(b.cur), col=b.cur==='A'?'#ffae3b':'#7fe3ff'; snd(me?'turn_mine':'turn_theirs'); if(me) hap('medium');
  if(G.lesson) return; banner(me&&!shared()?'Your turn':`${nm(b.cur)}’s turn`,`${SIDE[b.cur]}, turn ${Math.ceil(b.turn/2)}`,col);
  if(me && !local && prefs.flash) edge(col);
}
const canSeat = w => shared()?true:!watching()&&!isTable()&&w===viewSeat();
function takeCard(to){          // the card being looked at flies to the score, or falls away
  const n=$('#show .big'), t=to&&$(to); if(!n||RM) return; const a=n.getBoundingClientRect(), b=t?t.getBoundingClientRect():{left:a.left,top:innerHeight,width:0,height:0}, x=b.left+b.width/2-a.left-a.width/2, y=b.top+b.height/2-a.top-a.height/2;
  n.animate(t?[{transform:'none'},{transform:'scale(1.07)',filter:'brightness(1.5)',offset:.3},{transform:`translate(${x}px,${y}px) scale(.06)`,opacity:.6}]:[{transform:'none'},{transform:`translateY(${a.height*.7}px) rotate(9deg) scale(.8)`,opacity:0,filter:'grayscale(1)'}],{duration:(t?620:460)*pace(),easing:'cubic-bezier(.5,0,.7,.4)',fill:'forwards'});
}
async function playCard(u,local,w){          // an operation or event shows its face for a moment
  const c=cardOf(u); snd(c.s==='A'?'play_a':'play_b'); hap('medium');
  if(!RM){ const n=document.createElement('div'); n.className='flyb'; n.style.cssText='position:absolute;left:50%;top:44%;width:200px;margin:-140px 0 0 -100px'; n.innerHTML=bigCard(u,true); $('#fx').appendChild(n); const up=viewSeat()===c.s?120:-160;
    n.animate([{transform:`translateY(${up}px) scale(.5)`,opacity:0},{transform:'none',opacity:1,offset:.22},{transform:'none',opacity:1,offset:.7},{transform:'scale(1.25)',opacity:0,filter:'brightness(2.2)'}],{duration:(local?620:1250)*pace(),easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>n.remove(); setTimeout(()=>n.remove(),2000); }
  await w(local?330:900);
}
// ----- small effects on top of everything
function fxEl(cls,html,ms,col){ const n=document.createElement('div'); n.className=cls; n.innerHTML=html; if(col) n.style.setProperty('--c',col); $('#fx').appendChild(n); setTimeout(()=>n.remove(),ms); return n; }
const splash = (t,s,col) => fxEl('spl',`${t}<small>${s||''}</small>`,1700,col);
const banner = (t,s,col) => { document.querySelectorAll('.ban').forEach(n=>n.remove()); return fxEl('ban',`${t}<small>${s||''}</small>`,1300,col); };
const edge = col => fxEl('edge','',1300,col);
function floatAt(sel,text,col,delay=0){ if(RM) return; const go2=()=>{ const el=typeof sel==='string'?$(sel):sel; if(!el||ui.home) return; const r=el.getBoundingClientRect(); if(!r.width) return; const n=fxEl('flo',esc(text),1250); n.style.cssText=`left:${clamp(r.left+r.width/2,60,innerWidth-60)}px;top:${r.top+r.height/2}px;color:${col}`; bump(el); }; delay?setTimeout(go2,delay):go2(); }
function bump(el){ if(!el||RM) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function flyCard(u,i){ if(RM) return; const c=cardOf(u), n=document.createElement('div'); n.className='fly card k-'+kk(c); n.innerHTML=`<span class="art-bg a-${c.id}"></span><span class="cn"${longName(c)}>${esc(c.n)}</span>`; $('#fx').appendChild(n); const x=innerWidth/2-42+(i-1)*70, y=innerHeight-200;
  n.animate([{transform:`translate(${x}px,${y}px)`,opacity:1},{transform:`translate(${x+(i-1)*30}px,${y-90}px) rotate(${(i-1)*14}deg)`,opacity:1,filter:'grayscale(1) brightness(1.4)',offset:.45},{transform:`translate(${x+(i-1)*60}px,${y+160}px) rotate(${(i-1)*50}deg)`,opacity:0,filter:'grayscale(1)'}],{duration:1100,easing:'ease-in'}).onfinish=()=>n.remove(); }

// ---------- notes that pop up once, or for a moment ----------
const TIPS = {
  rez:['A firewall woke up','The Syndicate paid as the Ghost arrived. From now on everyone can see what it is.'],
  slip:['A sleeping firewall','They couldn’t pay for it, or put it on hold, so the Ghost walked right past.'],
  steal:['Stolen','Any project the Ghost gets to look at is theirs, even straight from the Syndicate’s hand or deck.'],
  score:['Scored','A project scores the moment it has all its advances.'],
  tag:['Tagged','While the Ghost is tagged, the Syndicate can trash their contacts and play Kill Switch. The Ghost pays 1 action and 2 credits to lose a tag.'],
  dmg:['Damage','Each point throws away a random card from the Ghost’s hand. More damage than cards, and the Ghost is out of the game.'],
  trap:['It was a trap','A Honeypot Server deals 2 damage for each advance on it. Advances don’t always mean a project.'],
  install:['Face-down','The Ghost can’t see what you installed, only that something is there.'],
  income:['Income','Active cards pay out at the start of their owner’s turn.'],
  bypass:['Bypassed','Blitz Run skips the first active firewall you meet.'],
};
function tip(k){ const T=V&&V.set&&TIPG[k]||TIPS[k]; if(!prefs.coach || isTable() || prefs.seen[k] || !T || quiet() || G&&G.lesson) return; prefs.seen[k]=1; savePrefs(); toast(T[0],T[1],7000); }
let toastTimer=0;
function toast(t,p,ms){ ui.toastQ.push({t,p,ms:ms||4200}); if(ui.toastQ.length>3) ui.toastQ.shift(); nextToast(); }
function nextToast(){ clearTimeout(toastTimer); renderLayer(); if(ui.toastQ.length) { const t=ui.toastQ[0]; toastTimer=setTimeout(()=>{ if(ui.toastQ[0]===t) ui.toastQ.shift(); nextToast(); },t.ms); } }

// ---------- between turns on a shared phone: what the last turn changed ----------
function computeRecap(B,N){
  if(!B || B.id!==N.id || N.turn===B.turn) return null;
  const head=N.log.filter(l=>l.v>B.v).filter(l=>!/^starts /.test(l.t)).slice(-7), chips=[];
  for(const w of ['A','B']){ const a=B[w], b=N[w], n=esc(N.names[w]); const dc=b.cred-a.cred, dp=b.pts-a.pts; if(dp) chips.push(`${ic('pts')}${n} +${dp}`); if(dc) chips.push(`${ic('cred')}${n} ${dc>0?'+':'−'}${Math.abs(dc)}`); }
  const dt=N.B.tags-B.B.tags; if(dt) chips.push(`${ic('tag')}${dt>0?'+':'−'}${Math.abs(dt)}`);
  return {head,chips,v:N.v};
}
const recapHTML = (r,open) => `<div class="recap">${r.head.map(l=>`<p>${said(l,open)}</p>`).join('')}${r.chips.length?`<div class="chips">${r.chips.map(c=>`<span>${c}</span>`).join('')}</div>`:''}</div>`;

// ---------- state changes ----------
// Did my own player make this move on another device (the table)? Then this one just catches up: no flash, buzz or recap.
function ownElsewhere(N){ const f=(N.fx||[])[0], by=f&&f.k==='undo'?f.by:N.by; return !!(isNet() && G.mySeat && !G.oneSeat && by===G.mySeat); }
function setState(N,local,from){
  const Pv=from||S, pa=Pv&&Pv.id===N.id?E.actor(Pv):null, na=E.actor(N); S=N; saveStore();
  if((local||isNet()) && shared() && prefs.gate && prefs.hide && pa && na && na!==pa) ui.gate=na;
  if(S.phase==='over') ui.gate=null;
  if((S.fx||[]).some(f=>f.k==='undo') || !ui.tbase || ui.tbase.id!==S.id){ ui.recap=null; if(!ui.tbase||ui.tbase.id!==S.id) ui.tbase=Pv||S; }
  if(S.turn!==ui.tbase.turn){ ui.recap=prefs.recap&&!isTable()&&(local||!ownElsewhere(S))?computeRecap(ui.tbase,S):null; ui.tbase=S; }
  if(na) ui.lastActor=na;
  ui.sure=-1; ui.theirs=false; if(ui.place){ ui.place=null; WORLD.targets(null); } dropLive();
  Q.push({from:Pv,to:N,local}); if(!playing) pump();
}
// Sheets about the board as it was go when a move comes in. The page about a card stays: it's true whatever happens.
function dropLive(){ const old=s=>{ while(s&&s.live) s=s.back&&!s.back.live?s.back:null; return s||null; }; if(!ui.sheet) return; if(ui.sheet.live) ui.sheet=null; else for(let s=ui.sheet;s&&s.back;s=s.back) s.back=old(s.back); }
function jump(N){ ui.theirs=false; tok++; Q.length=0; playing=false; S=N; ui.lastActor=E.actor(S)||ui.lastActor; ui.tbase=S; ui.recap=null; ui.brk=null; if(ui.place){ ui.place=null; WORLD.targets(null); } dropLive(); if(ui.gate&&(!shared()||S.phase==='over')) ui.gate=null; V=S; saveStore(); document.querySelectorAll('#fx .fly,#fx .flyb').forEach(n=>n.remove()); syncWorld(V,true); settle(); }
function commit(code,local){
  try{ stack=P.step(stack,code); }catch(e){ snd('error'); toast('Not allowed',esc(e.message)); return false; }
  const before=S; G.moves.push(code); applied=G.moves.length; G.mineAt=code==='u'?-1:G.moves.length-1; const N=decorate(stack[stack.length-1]); setState(N,local);
  if(isNet()){ sendMove(G.moves.length-1); if(code!=='u') turnAlert(before,N); }
  return true;
}
function act(a){
  if(a.t==='undo'){ if(!canUndo()) return false; } else if(!canAct()) return false;
  if(isTable() && !tableMay(a)){ snd('error'); toast('Not on this device','That move needs a card only one player may see. Play it on that player’s own device.'); return false; }
  flush(); if(G.lesson && !lessonAllows(a)) return false;
  if(a.t==='undo') return commit('u',true);
  let code; try{ code=P.encode(a); }catch(e){ return false; }
  const was=S, ok=commit(code,true); if(ok) didNote(a,was,S); return ok;
}
// ---------- the computer's turn ----------
let aiT=0;
function aiTick(){ clearTimeout(aiT); if(!G||!G.ai||ui.home||!S||S.phase!=='play'||E.actor(S)!==G.ai.seat||playing) return; const v=S, g=G;
  aiT=setTimeout(()=>{ if(S!==v||G!==g||ui.home) return; let a; try{ a=AI.choose(S,g.ai.seat,g.ai.level,Math.random); }catch(e){ console.error(e); const L=E.legal(S); a=L.find(x=>x.t==='end'||x.t==='fire'||x.t==='jack'||x.t==='take'||x.t==='leave')||L[0]; } if(a) commit(P.encode(a),false); }, (V.run?300:520)*pace()); }
