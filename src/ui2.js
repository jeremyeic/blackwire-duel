// ---------- drawing ----------
// Each region is a small string; it only touches the page when the string changes, so buttons keep their focus and motion.
const last={};
function put(id,h){ if(last[id]===h) return false; last[id]=h; $('#'+id).innerHTML=h; return true; }
function modeLabel(){ return !G?'':G.table?'Table':G.lesson?'Lesson':G.ai?'Solo':G.role==='local'?'Pass and play':watching()?'Watching':G.oneSeat?'One phone':NEAR.has(G.gid)?'Nearby':'Two phones'; }
function render(){
  const B=document.body.classList; B.toggle('in-home',!V||ui.home); B.toggle('in-game',!!V&&!ui.home); B.toggle('table',!!V&&!ui.home&&isTable());
  if(!V || ui.home){ $('#home').innerHTML=homeHTML(); for(const k in last) delete last[k]; $('#pins').innerHTML=''; $('#fx').querySelectorAll('.ring').forEach(n=>n.remove()); renderLayer(); return; }
  const vs=viewSeat(), os=opp(vs), run=inRun(), ask=!run&&asking()&&!ui.peek;
  B.toggle('A',vs==='A'); B.toggle('B',vs==='B'); B.toggle('running',run); B.toggle('asking',ask); B.toggle('opening',!!V.set&&!V.turn); B.toggle('placing',!!ui.place); B.toggle('deepon',deepOn());
  put('top',topHTML()); put('rival',whoHTML(os,false)); put('rigA',os==='B'?rigHTML():''); put('rigB',vs==='B'?rigHTML():'');
  put('me',whoHTML(vs,true)); put('acts',actsHTML()); put('panel',run||ask?withDeep(panelHTML()):''); put('show',run?showHTML():'');
  put('say',sayHTML()); syncHand(); drawPins(); relayout(); renderLayer();
}
function relayout(){
  const r=$('#stage').getBoundingClientRect(); if(r.height<30) return; const run=inRun(), sy=$('#say').firstElementChild, sh=sy&&(G.lesson||sy.className==='bars')?sy.offsetHeight+12:0, top=Math.max(sh,run?8:innerHeight<600?46:52), foot=run?6:42; ui.top=r.top+Math.max(4,run?sh:0);
  WORLD.layout({x:r.left,y:r.top+top,w:r.width,h:Math.max(90,r.height-top-foot)}); posPins();
}
// a log line in words; "You" needs "you draw", not "you draws"
const YOU={draws:'draw',takes:'take',gains:'gain',starts:'start',installs:'install',plays:'play',advances:'advance',scores:'score',activates:'activate',steals:'steal',trashes:'trash',runs:'run',breaks:'break',slips:'slip',accesses:'access',discards:'discard',ends:'end',removes:'remove',jacks:'jack',lets:'let',puts:'put',arms:'arm',deals:'deal',gives:'give',loses:'lose',pays:'pay',leaves:'leave',sees:'see',reaches:'reach',wins:'win',bypasses:'bypass',approaches:'approach',uses:'use',keeps:'keep',goes:'go',has:'have',is:'are',must:'must',gets:'get',continues:'continue',makes:'make',wakes:'wake',shuffles:'shuffle',throws:'throw',swaps:'swap',finds:'find',faces:'face',spends:'spend',sends:'send',springs:'spring',clears:'clear'};
function said(l,open){ const more=!open&&l.x&&sees(l.xs)?l.x:l.t; if(!l.w) return esc(more); const n=(V||S).names[l.w]; let t=more; if(n==='You') t=t.replace(/^(\w+)/,w=>YOU[w]||w).replace(/\b(and|but) (\w+)/g,(m,c,w)=>YOU[w]?c+' '+YOU[w]:m).replace(/\btheir\b/g,'your'); return `<b>${esc(n)}</b> ${esc(t)}`; }
function topHTML(){
  const l=V.log[V.log.length-1];
  return `<button class="ib" data-act="menu" aria-label="Menu">${ic('menu')}</button><button id="tick" data-act="log" aria-label="Game log"><span>${l?said(l):''}</span></button>${syncHTML()}<button class="ib rb" data-act="rules" aria-label="Rules and cards">${ic('book')}</button>`;
}
function syncHTML(){ return `<span class="syncw">${syncBtn()}${quickHTML()}</span>`; }
function quickHTML(){ if(!isNet() || !G.net.sound) return ''; const on=SND.started; return `<button class="ib" data-act="${on?'qresend':'soundon'}" aria-label="${on?'Resend last move by sound':'Turn sound on'}">${ic(on?'again':'sound')}</button>`; }
function syncBtn(){
  if(!isNet()) return `<button class="sync" data-act="${solo()?'menu':'link'}">${modeLabel()}</button>`;
  const parts=[]; let cls='';
  if(G.net.internet && NEAR.has(G.gid)){ parts.push(NEAR.short()); cls=NEAR.status==='online'?'on':'warn'; }
  else if(G.net.internet){ const st=NET.status; parts.push(st==='online'?'Online':st==='connecting'?'Connecting':st==='off'?'Online off':'Reconnecting'); cls=st==='online'?'on':'warn'; }
  if(G.net.sound){ parts.push(SND.started?'Sound':'Sound off'); if(SND.started&&!cls) cls='on'; if(!SND.started) cls='warn'; }
  if(!parts.length){ parts.push('Not linked'); cls='warn'; } if(G.warn) cls='warn';
  return `<button class="sync" data-act="link"><i class="dot ${cls}"></i>${parts.join(' + ')}</button>`;
}
const ptsHTML = (w,n) => `<span class="pts" id="pts-${w}" role="img" aria-label="${n} of ${winPts()} points">${'<i class="on"></i>'.repeat(Math.min(winPts(),n))}${'<i></i>'.repeat(Math.max(0,winPts()-n))}</span>`;
function whoHTML(w,me){
  const p=V[w], act=V.phase==='play'&&V.cur===w, pips=act?`<span class="pips" role="img" aria-label="${E.plural(V.clicks,'action')} left">${[...Array(Math.max(V.clicks,w==='A'?3:4))].map((_,i)=>`<i class="${i<V.clicks?'on':''}"></i>`).join('')}</span>`:'';
  return `<button class="who ${w} ${act?'act':''}" data-act="stripinfo" data-w="${w}" id="strip-${w}">${em(w)}<span class="nm">${nm(w)}${V.names[w]===SIDE[w]&&!whoName(w)?'':`<small>${V.names[w]===SIDE[w]?'':SIDE[w]+(whoName(w)?', ':'')}${esc(whoName(w)||'')}</small>`}</span>${me?pips:''}
   ${w==='B'&&p.tags?`<span class="st tag" id="tags-B" aria-label="${E.plural(p.tags,'tag')}">${ic('tag')}${p.tags}</span>`:''}${me&&!isTable()?'':`<span class="st" id="hand-${w}" aria-label="${E.plural(p.hand.length,'card')} in hand">${ic('hand')}${p.hand.length}</span>`}
   <span class="st cr" id="cred-${w}" aria-label="${cr(p.cred)}">${ic('cred')}${p.cred}</span>${ptsHTML(w,p.pts)}${me?'':pips}</button>`;
}
function rigHTML(){
  const hunt=main()&&V.cur==='A'&&V.B.tags>0;
  return `<div class="rig" id="rig"><button class="mem" data-act="statinfo" aria-label="Memory: ${E.memUsed(V)} of ${E.memMax(V)} used">${ic('mem')}${E.memUsed(V)}/${E.memMax(V)}</button>${V.B.rig.map(x=>{ const c=cardOf(x.u);
    return `<button class="rc ${hunt&&c.k==='contact'?'hit':''}" data-act="card" data-u="${x.u}" data-rig="${x.u}"><span class="th a-${c.id}"></span>${esc(c.n)}${c.load||c.refill||x.cred?`<em>${x.cred}</em>`:''}${x.pow?`<em>${x.pow}</em>`:''}${vir(x.vir)}</button>`; }).join('')||`<span class="none">${viewSeat()==='B'&&!isTable()?'Your rig is empty. Drag a program up here.':'The Ghost has nothing installed.'}</span>`}</div>`;
}
function actsHTML(){
  if(ui.theirs) return '<button class="ab end sure" data-act="myview">Back to your view</button>';
  if(V.phase!=='play') return `<button class="ab end sure" data-act="showover">Scores</button>`;
  const L=leg(), has=t=>L.some(x=>x.t===t), m=main(), a=E.actor(V);
  if(!live()){ const who=a==null?'':nm(a); return `${V===S&&isNet()?undoBtn():''}<div class="ab" style="opacity:.75">${isNet()&&!G.mySeat&&!isTable()?'Joining…':watching()?`${nm(G.oneSeat)} is playing both sides`:V!==S?`${who}…`:G.ai?`${who} is thinking…`:`Waiting for ${who}`}</div>`; }
  if(V.pend[0]&&V.pend[0].k==='disc') return `${undoBtn()}<div class="ab" style="opacity:.8">${isTable()?`${nm(a)} discards ${V[a].hand.length-E.handMax(V,a)} on their own device`:`Discard ${E.plural(V[a].hand.length-E.handMax(V,a),'card')}`}</div>`;
  const why=deepOn()&&m, b=(act,x,icn,t,s,dis,cls='')=>`<button class="ab ${cls} ${dis&&why?'no':''}" data-act="${act}" ${x} ${dis&&!why?'disabled':''}>${icn?ic(icn):''}<span>${t}${s?`<small>${s}</small>`:''}</span></button>`;
  let h=undoBtn()+b('do','data-a="credit"','cred','+1','',!has('credit'))+b('do','data-a="draw"','deck','Draw','',!has('draw'));
  if(a==='B'){ if(V.B.tags) h+=b('do','data-a="untag"','tag','Untag','2 credits',!has('untag')); h+=b('runpick','id="runb"','run','Run','',!has('run'),'run'); }
  else { h+=b('advpick',`aria-label="Advance${advTo(L)?', '+advTo(L):''}"`,'adv','Advance',advTo(L),!has('adv'),has('adv')?'adv':''); if(has('purge')) h+=`<button class="ab" style="flex:0 0 46px" data-act="askpurge" aria-label="Clear every virus counter">${ic('virus')}</button>`; }
  const sure=ui.sure===V.v;
  return h+b('endturn','','',sure?'End it?':'End turn',sure?(innerWidth<350?V.clicks+' left':`${E.plural(V.clicks,'action')} left`):'',!m,sure?'end sure':'end');
}
// Under the Advance button: the one card it would advance, or that it asks first.
function advTo(L){
  const l=L.filter(a=>a.t==='adv'); if(l.length!==1) return l.length?'pick a card':'';
  const a=l[0], n=E.srvName(V,a.s), r=a.p==null||a.p==='r'?(E.site(V,a.s)||{}).root:null, c=r&&sees('A')?cardOf(r.u):null;
  return c&&c.k==='project'&&r.prog+1>=c.req&&!V.flags.nos?n+', scores':n;
}
const undoBtn = () => mayUndo()?`<button class="ab ${canUndo()?'':'no'}" style="flex:0 0 46px" data-act="${canUndo()?'undo':'undono'}" aria-label="${canUndo()?'Take back the last move':'The last move can’t be taken back'}">${ic('undo')}</button>`:'';
const canUndo = () => mayUndo() && !undoWhy();
// why the last move stays: something hidden has been seen since, or the computer has moved
const UNDOWHY={draw:'A card has been drawn.',card:'A hidden card has been seen.',luck:'The game has rolled the dice: cards were picked at random.',asleep:'It showed that a card was asleep.',asked:'It put a question to the other side.',ai:'The computer has moved since.'};
let undoMemo=[null,''];
function undoWhy(){ const N=stack[stack.length-1]; if(undoMemo[0]!==N) undoMemo=[N,G.ai&&N.by!==opp(G.ai.seat)?'ai':P.shown(stack[stack.length-2],N)]; return undoMemo[1]; }
// whose move it is to take back, leaving aside what it showed
function mayUndo(){
  if(!S || S.phase==='over' || stack.length<2 || !G || G.lesson) return false;
  if(G.ai) return canAct();
  if(isTable()) return canAct() && G.mineAt===G.moves.length-1;             // only a move made on it, while it's the last one
  if(shared()) return true;
  if(G.moved || watching() || !G.mySeat) return false;
  return S.by===G.mySeat;
}

// ----- the strip over the stage: banners, what the rival is doing, or a hint
function sayHTML(){
  if(G.lesson) return lessonHTML();
  const bar=(t,act,l,cls='')=>`<div class="bar ${cls}"><div>${t}</div>${act?`<button class="btn" data-act="${act}">${l}</button>`:''}</div>`; let h='';
  h+=SYNC.banner((t,attr,l)=>`<div class="bar"><div>${t}</div>${l?`<button class="btn" ${attr}>${l}</button>`:''}</div>`);
  if(G.warn) h+=bar(`<b>Out of step.</b> ${esc(G.warn)}`,'resend','Resend','bad');
  if(isNet() && G.net.sound && !SND.started) h+=bar('Sound is off','soundon','Turn on');
  if(isNet() && G.role==='host' && !G.joined && V.phase!=='over' && !ui.cap) h+=bar(NEAR.has(G.gid)?'Waiting for a player nearby. On their device: Blackwire, then <b>Join nearby</b>.':`Code <span class="code">${G.gid}</span>. Waiting for the other phone to join.`,'link','How');
  if(h) return `<div class="bars">${h}</div>`;
  if(ui.theirs) return `<div class="cap"><span>${ic('eye')} ${THEIRS[viewSeat()]}</span></div>`;
  if(ui.place) return `<div class="cap"><span>${ui.place.say}</span><button data-act="unplace">Cancel</button></div>`;
  if(ui.cap) return `<div class="cap"><span>${ui.cap}</span>${ui.skip?'<button data-act="skip">Skip</button>':''}</div>`;
  if(!live()) return '';
  const pd=V.pend[0]; if(pd&&pd.k==='disc') return isTable()?'':`<div class="cap"><span>Your hand is over ${E.handMax(V,pd.who)} cards. Choose one to discard.${deepOn()?` <small>That’s the most you can keep at the end of a turn. ${pd.who==='A'?(V.set?'What you throw away goes to the Archive, face-down. A project there can be stolen by a run on it.':'What you throw away goes to the Archive, where a run can find it.'):'What you throw away goes to your used cards.'}</small>`:''}</span></div>`;
  if(ui.peek && V.run) return `<div class="cap"><span>The run is waiting.</span><button data-act="unpeek">Back to the run</button></div>`;
  const did=didLine(), s=main()?hint():null, d=deepOn()&&main(), t=tipPill(s,!!did);
  const row=!d?t:s?`<div class="tips2">${t}<button class="tip" data-act="deepall" aria-label="What can I do?">${ic('book')}</button></div>`:`<button class="tip" data-act="deepall">${ic('book')}<span>What can I do?</span></button>`;
  return did?`<div class="says">${row}<p class="did" role="status">${did}</p></div>`:row;
}
// The coach's suggestions (coach.js): on a free move and at the steps of a run. Worked out once per position, a few milliseconds
// at a time between two pictures: first the suggestion itself, then what the rest of the turn could look like. Not on the table:
// they would come from a hand.
let hintFor=null, hints=null, hintT=0, pressing=false;                               // (nothing is redrawn under a finger: the touch would be lost)
addEventListener('pointerdown',()=>{ pressing=true; },true); for(const e of ['pointerup','pointercancel']) addEventListener(e,()=>setTimeout(()=>{ pressing=false; },60),true);
const advisable = () => !!(prefs.coach && G && !G.lesson && !isTable() && live() && V.phase==='play' && !ui.home && (!V.pend.length||['jack','enc','acc'].includes(V.pend[0].k)));
function hint(){ if(!advisable()) return null; if(hintFor===V) return hints; const v=V, it=COACH.steps(v,E.actor(v)); hintFor=v; hints=null; clearTimeout(hintT);
  const on=()=>{ if(pressing){ hintT=setTimeout(on,90); return; } if(V!==v||!advisable()){ if(hintFor===v&&!(hints&&hints.ready)) hintFor=null; return; } const t=performance.now(); let r; try{ do r=it.next(); while(!r.done&&!r.value&&performance.now()-t<6); }catch(e){ console.error(e); r={done:true}; }
    if(r.value){ hints=r.value; if(!v.run) put('say',sayHTML()); else if(inRun()) put('panel',withDeep(panelHTML())); if(ui.sheet&&ui.sheet.k==='tips') renderLayer(); } if(!r.done) hintT=setTimeout(on,8); };
  hintT=setTimeout(on,220); return null; }
// the suggestion on the board, with its reason while there is no other line to read
const brief = s => { const f=(s.match(/^.*?[.](?= |$)/)||[s])[0], i=f.length>72?f.search(/, and |; /):-1; return i>24?f.slice(0,i)+'.':f; };      // its first sentence, or the first half of a long one
function tipPill(h,quiet){ const x=h&&h.list[0]; return x?`<button class="tip" data-act="tips">${ic('bulb')}<span>Try: <b>${esc(x.label)}</b>${h.ready&&!quiet?`<small>${esc(brief(x.why))}</small>`:''}</span></button>`:''; }
// in a run: a light on the button it means, and one small button beside "See the board" for the reason
const runTip = () => { const h=hint(); return h&&h.list[0]?`<button class="try" data-act="tips">${ic('bulb')}<span>%TIP%</span></button>`:''; };
function lit(html){ const h=hints&&hintFor===V&&advisable()?hints.list[0]:null, a=h&&h.a; if(!a||!V.run) return html; const b=ui.brk;
  const r=a.t==='brk'?b&&b.u===a.u&&b.m===a.m?html.replace('data-act="dobrk"','data-act="dobrk" data-try="1"'):html:html.replace(`data-act="do" data-a="${a.t}"`,'$& data-try="1"'); return r.replace('%TIP%',r!==html?'Why?':`Try: ${esc(h.label)}`); }

// ----- a run: what's in front of you, and what you can do about it
function pathHTML(R,p,at){
  const ice=E.iceOf(V,R.k)||[]; const n=[...ice].map((I,i)=>({I,i})).reverse().map(({I,i})=>{ const c=cardOf(I.u), s=I.rez||sees('A');
    return `<span class="${i>p?'done':i===p&&at==='enc'?'cur':''} ${s?'k-'+c.t:''}">${s?esc(c.n):'Face-down'}</span>`; });
  return n.length?`<div class="path">${n.join('›')}›<span class="${at==='in'?'cur':''}">${E.srvName(V,R.k)}</span></div>`:'';
}
function panelHTML(){
  if(ui.moving){ const m=ui.moving; return `${pathHTML({k:m.k},m.p,m.at)}<div class="pt">${m.t}</div><p class="pp">${m.s||'&nbsp;'}</p>`; }
  if(asking()) return choiceHTML();
  const R=V.run, pd=V.pend[0], me=live(), srv=E.srvName(V,R.k); if(!pd) return '';
  const minis=me?`<div class="mini">${runTip()}<button data-act="peek">${ic('eye')}See the board</button>${canUndo()?`<button data-act="undo">${ic('undo')}Take back</button>`:''}</div>`:`<div class="mini"><button data-act="peek">${ic('eye')}See the board</button>${V.set&&canUndo()?`<button data-act="undo">${ic('undo')}Take back</button>`:''}</div>`;
  if(pd.k==='jack'){ const ice=E.iceOf(V,R.k), nx=R.pos>0?ice[R.pos-1]:null, c=nx&&cardOf(nx.u);
    const t=!nx?`The way into ${srv} is clear.`:nx.rez?`Next is <b>${esc(c.n)}</b>, a ${FWT[c.t]} of strength ${E.strOf(V,nx.u)}.`:sees('A')?`Next is your <b>${esc(c.n)}</b>, ${nx.arm?'armed':'on hold'}.`:`Next is a <b>face-down firewall</b>. It wakes if it’s armed and they can pay. They have ${cr(V.A.cred)}.`;
    return lit(`${pathHTML(R,R.pos-1,'gap')}<div class="pt">${me?(nx?'Keep going?':isTable()?`${nm('B')} is at the door`:'You’re at the door'):`${nm('B')} is deciding`}</div><p class="pp">${t}</p>${me?`<div class="bs"><button class="btn gh" data-act="do" data-a="go">${nx?'Keep going':'Break in'}</button><button class="btn" data-act="do" data-a="jack">Jack out<small>safe, but empty-handed</small></button></div>`:''}${minis}`); }
  if(pd.k==='enc') return lit(encounterHTML(R,me)+minis);
  if(pd.k==='acc') return lit(accessHTML(R,me)+minis);
  return '';
}
function encounterHTML(R,me){
  const I=E.iceOf(V,R.k)[R.pos-1], f=cardOf(I.u), done=V.set?R.cut:0, all=((1<<f.subs.length)-1)&~done, opts=all?breakOptions(I.u,popc(all)):[], have=E.avail(V);
  const head=`${pathHTML(R,R.pos-1,'enc')}<div class="pt k-${f.t}">${esc(f.n)}<small>${FWT[f.t]}, strength ${E.strOf(V,I.u)}</small></div>`;
  if(!me) return head+`<p class="pp">${nm('B')} has ${cr(have)} to get through.</p>`;
  if(!ui.brk || ui.brk.fu!==I.u || ui.brk.v!==V.v){ const best=opts.find(o=>o.cost<=have&&cardOf(o.bu).id!=='mayfly')||opts.find(o=>o.cost<=have)||opts[0]; let m=all;
    if(best) while(m && E.breakCost(V,best.bu,I.u,popc(m))>have) m&=m-1;               // can't afford it all: start with what you can
    ui.brk={fu:I.u,v:V.v,u:best?best.bu:null,m:best?m:0}; }
  const b=ui.brk, n=popc(b.m), cost=b.u!=null&&n?E.breakCost(V,b.u,I.u,n):0, left=f.subs.filter((s,i)=>!((b.m|done)&(1<<i)));
  const T=isTable(), next=!left.length?(T?`${nm('B')} slips past untouched.`:'You slip past untouched.'):`${n?'The rest fires':'It fires'}: <span class="bad">${left.map(s=>deepOn()?subShort(s):SUBTXT(s)).map(t=>t[0].toLowerCase()+t.slice(1)).join(', ')}</span>.`;
  let h=head; const by=ui.cutBy&&ui.cutBy.v===V.v?ui.cutBy:(ui.cutBy=null);
  if(by) h+=`<p class="pp"><b>Tap the line you want to cut.</b></p>`;
  else if(!all) h+=`<p class="pp">Every line is cut. ${next}</p>`;
  else if(!opts.length) h+=`<p class="pp">Nothing in ${T?'the':'your'} rig breaks a ${FWT[f.t]}. ${next}</p>`;
  else { h+=`<p class="pp">${deepOn()?'':'Tap a line on the firewall to cut it or leave it. '}${next}</p>`;
    if(opts.length>1) h+=`<div class="brks">${opts.map(o=>{ const c=cardOf(o.bu); return `<button class="brk ${b.u===o.bu?'on':''}" data-act="bpick" data-u="${o.bu}"><span class="th a-${c.id}"></span><span>${esc(c.n)}<small>${cr(o.cost)} for ${done?'the rest':'all'}${c.id==='mayfly'?', then it’s gone':''}</small></span></button>`; }).join('')}</div>`; }
  if(V.set) h+=gExtras(I,f);
  return h+`<div class="bs">${opts.length?`<button class="btn gh" data-act="dobrk" ${n&&cost<=have?'':'disabled'}>${n===popc(all)?'Cut through':n?`Cut ${n} of ${popc(all)}`:'Cut'}<small>${n?`${esc(cardOf(b.u).n)}, ${cost>have?`${cr(cost)}, ${T?nm('B')+' has':'you have'} ${have}`:`${cost} of ${T?'':'your '}${cr(have)}`}`:'choose a line'}</small></button>`:''}<button class="btn ${!all?'gh':opts.length?'':'danger'}" data-act="do" data-a="fire">${all?'Let it fire':'Go on'}</button></div>`;
}
function accessHTML(R,me){
  if(V.set) return gAccess(R,me);
  const u=R.acc[R.ai], c=cardOf(u), from=E.where(V,u), L=leg();
  const where=from==='R'?'Top of Research':from==='H'?'From the Boardroom':from==='X'?'In the Archive':'In '+E.srvName(V,R.k);
  const note=c.k==='project'?`Worth ${E.plural(c.pts,'point')}. ${isTable()?`It goes to ${nm('B')}.`:'It’s yours.'}`:c.k==='asset'?(from==='X'?'Already in the trash.':c.d):c.k==='fw'?isTable()?'Just a firewall. It does nothing here.':'Just a firewall. It can’t hurt you here.':'Good to know. Nothing to take.';
  let b=''; if(me){ if(c.k==='project') b=`<button class="btn gh" data-act="do" data-a="take">Steal it<small>+${E.plural(c.pts,'point')}</small></button>`;
    else { const can=L.some(a=>a.t==='trash'); if(c.k==='asset'&&from!=='X') b+=`<button class="btn danger" data-act="do" data-a="trash" ${can?'':'disabled'}>Trash it<small>${cr(c.trash)}</small></button>`; b+=`<button class="btn" data-act="do" data-a="leave">Leave it</button>`; } }
  return `<div class="pt k-${kk(c)}">${esc(c.n)}<small>${where}${R.acc.length>1?`, card ${R.ai+1} of ${R.acc.length}`:''}</small></div><p class="pp">${note}</p><div class="bs">${b}</div>`;
}
// what the Ghost finds on top of Research is theirs alone to see, until they take it
const hushed = () => !!(V.set&&V.run&&V.run.acc&&V.A.deck.includes(V.run.acc[V.run.ai])&&!sees('B'));
function showHTML(){ const R=V.run; if(hushed()&&!ui.moving) return '<div class="big a-backA" style="--kc:var(--syn);background-size:cover"></div>'; return R&&R.acc&&!ui.moving&&V.pend[0]&&['acc','carn'].includes(V.pend[0].k)?bigCard(R.acc[R.ai],true,true):''; }

// ----- who can see what
// The other side's name, for a player with a view of their own. Not on the table, and not when one device shows both hands anyway.
const rivalOf = () => !V||ui.home||isTable()||watching()||ui.theirs||shared()&&!prefs.hide ? '' : 'the '+SIDE[opp(viewSeat())];
const mayTheirs = () => !!rivalOf()&&V===S&&V.phase==='play'&&!!V.turn&&!ui.gate&&!ui.place&&!G.lesson&&!inRun()&&!asking();
const THEIRS={B:'<b>What the Ghost sees.</b> Your face-down cards show only their backs, and nothing says which are armed.',A:'<b>What the Syndicate sees.</b> Your rig, your credits and your used cards. Not your hand.'};
const secret = o => !!rivalOf()&&!o.rez&&sees('A');                           // a card of yours that lies face-down for the other side
// one line on a card: does the other side see it too?
function eyesOn(u,z,o){
  const r=rivalOf(); if(!r||z==='deck'||!z) return ''; const A=viewSeat()==='A', mine=uSideOf(u)===viewSeat(), The=r.replace('the','The'), c=cardOf(u), out=(open,t)=>`<span class="eyes ${open?'':'off'}">${ic(open?'eye':'eyeoff')}<span>${t}${!open&&mine&&mayTheirs()?' <button data-act="theirs">See their view</button>':''}</span></span>`;
  if(z==='hand') return mine?out(0,`Only you see this card. ${The} sees that you hold ${V[viewSeat()].hand.length}.`):'';
  if(['ice','root','up'].includes(z)&&!o.rez){ if(!A) return out(0,'Only the Syndicate knows what this is.'); const adv=o.prog?`, advanced ${o.prog===1?'once':o.prog+' times'}`:'', arm=c.k==='fw'||V.set&&c.k!=='project'&&!c.trap;
    return V.set&&V.kn.includes(u)&&!V.kb.includes(u)?out(1,`The Ghost has already seen this card${arm?', but not whether it’s armed':''}.`):out(0,`The Ghost sees a face-down card here${adv}. Not which one${arm?', or whether it’s armed':''}.`); }
  if(z==='arch'&&E.fd(V).includes(u)) return out(0,A?'The Ghost sees a face-down card, until a run on the Archive turns it up.':'Only the Syndicate knows what this is.');
  return out(1,'You both see this card.');
}
// what lies open and what doesn't, for one side: [what the other side sees, what they don't]
const OPENTO = {A:g=>[['how many credits you have','how many cards you hold, and how many are left in Research','every active card','that a face-down card is there, where it is, and how often it’s been advanced',g?'cards you’ve used, face-up in the Archive':'every card in the Archive','what you do: each action, and what it costs'],
    ['which cards you hold','what a face-down card is',g?'which cards are armed and which are on hold':'which firewalls are armed and which are on hold',...(g?['cards you discarded at the end of a turn: they lie face-down in the Archive']:[])]],
  B:g=>[['how many credits you have, and how many tags','how many cards you hold','everything you’ve installed','every card you’ve used or lost','what you do: each action, and what it costs'],['which cards you hold',...(g?['what you look at in Research, unless you steal or trash it']:[])]]};
const openList = (w,g) => { const [a,b]=OPENTO[w](g), li=(l,i)=>`<ul class="sees ${i==='eye'?'':'off'}">${l.map(t=>`<li>${ic(i)}<span>${t}</span></li>`).join('')}</ul>`; return li(a,'eye')+li(b,'eyeoff'); };

// ----- labels pinned to the 3D world
let pinH='';
function drawPins(){
  let h=''; const P=ui.place, T=P&&P.t, syn=sees('A');
  if(inRun()){ const pd=V.pend[0]; if(pd&&pd.k==='enc'&&!ui.moving){ const I=E.iceOf(V,V.run.k)[V.run.pos-1], f=cardOf(I.u), me=live(), b=me&&ui.brk&&ui.brk.fu===I.u?ui.brk:{m:0,u:null}, done=V.set?V.run.cut:0, by=me&&ui.cutBy&&ui.cutBy.v===V.v;
      h=`<div class="srts k-${f.t}" data-srt="${I.u}">${f.subs.map((s,i)=>{ const was=!!(done&(1<<i)), on=was||!by&&!!(b.m&(1<<i)), can=me&&!was&&(by||b.u!=null); return `<button class="srt ${on?'cut':''}" data-act="bsub" data-i="${i}" style="top:calc(${i}*var(--sp,52px))" ${can?'':'disabled'} aria-pressed="${on}">${subIc(s)}<span>${subShort(s)}</span>${was?'<em>cut</em>':can?`<em>${by?'tap':on?'cut':'fires'}</em>`:''}</button>`; }).join('')}</div>`; } }
  else {
    const tight=V.set&&innerWidth<560&&V.sites.length+3+(plot(V)?1:0)>6, few=(n,w)=>tight?String(n):E.plural(n,w);
    const lane=(key,k,name,sub)=>{ const t=T&&T[key], act=t?(t.ok?`data-act="${P.act}" ${P.u!=null?`data-u="${P.u}"`:''}`:'data-act="placeno"'):T?'data-act="unplace"':'data-act="srv"';
      return `<button class="lane ${T?(t?(t.ok&&!t.warn?'t':'t bad'):'dimmed'):''}" data-lane="${key}" data-k="${k}" ${act}><span class="lb">${name}<small>${t?t.s:sub}</small></span></button>`; };
    h+=lane('R','R','Research',few(V.A.deck.length,'card'))+lane('H','H',tight?'Board':'Boardroom',few(V.A.hand.length,'card'))+lane('X','X','Archive',V.A.arch.length?few(V.A.arch.length,'card'):'empty');
    V.sites.forEach((s,i)=>{ const r=s.root||stand(V,s); h+=lane('s'+s.no,i,'Site '+s.no,!r?'empty':r.rez?'active':syn?(V.set?(cardOf(r.u).k==='project'||cardOf(r.u).trap?'hidden':r.arm?'armed':'on hold'):cardOf(r.u).k==='asset'&&!cardOf(r.u).adv?'dormant':'hidden'):tight?'1 card':'face-down'); });
    if(T&&T.N) h+=lane('N','n','New site','&nbsp;'); else if(plot(V)) h+=`<button class="lane plot ${T?'dimmed':''}" data-lane="N" data-act="${T?'unplace':'plot'}"><span class="lb">New site<small>&nbsp;</small></span></button>`;
    for(const k of E.servers(V)){ const row=E.iceOf(V,k); for(let p=0;p<row.length;p++){ const I=row[p]; const c=cardOf(I.u), s=I.rez||syn;
        h+=`<button class="gate ${s?'k-'+c.t:''}" data-ln="${lk(V,k)}" data-act="card" ${cardAt(I,k,p)} data-gate="${pinAt(I,k,p)}" aria-label="${s?esc(c.n):'Face-down firewall'} on ${E.srvName(V,k)}"><b>${secret(I)?ic('eyeoff'):''}${s?esc(c.n):'?'}${I.rez?` ${E.strOf(V,I.u)}`:syn?`<i class="${I.arm?'on':'off'}"><u>${I.arm?'armed':'hold'} </u>${c.rez}</i>`:''}${riders(I.u).map(x=>vir(x.vir)).join('')}</b>${I.prog?`<span class="prg">${ic('adv')}${I.prog}</span>`:''}</button>`; }
      if(V.set) h+=upPins(k);
      const st=E.site(V,k), sd=stand(V,st), r=st&&(st.root||sd), rp=sd?'u'+st.ups.indexOf(sd):'r'; if(r){ const c=cardOf(r.u), s=r.rez||syn, max=syn&&c.k==='project'?'/'+c.req:'';
        h+=`<button class="root ${s?'k-'+kk(c):''}" data-ln="${lk(V,k)}" data-act="card" ${cardAt(r,k,rp)} data-root="${pinAt(r,k,rp)}" aria-label="${s?esc(c.n):'Face-down card'} in ${E.srvName(V,k)}">${r.prog||max?`<span class="prg ${syn&&main()&&c.k==='project'&&c.req-r.prog<=Math.min(V.clicks,V.A.cred)?'hot':''}">${ic('adv')}${r.prog}${max}</span>`:''}${s?`<b>${secret(r)?ic('eyeoff'):''}${esc(c.n)}${r.rez&&c.load?` ${r.cred}`:V.set&&!r.rez&&c.k!=='project'&&!c.trap?` <i class="${r.arm?'on':'off'}">${c.rez}</i>`:''}</b>`:''}</button>`; } }
  }
  if(h!==pinH){ pinH=h; $('#pins').innerHTML=h; }
}
// A server's label is never wider than its lane: the words shrink with it, and the small line goes when it would be too small to read (never while placing a card: it holds the price)
const PEN=document.createElement('canvas').getContext('2d'), wide1=(t,f)=>{ PEN.font=f.replace('$','100px'); return PEN.measureText(t).width/100; };
function fitLabel(lb,bw,low){
  let w=lb._w; if(!w){ const sm=lb.querySelector('small'); w=[wide1(lb.firstChild.data||'','600 $ "Barlow Condensed"'),wide1(sm?sm.textContent.trim():'','500 $ Barlow')]; if(document.fonts.status==='loaded') lb._w=w; }
  const big=innerWidth>=760&&innerHeight>=600, room=bw-4, a=clamp(room/(w[0]||.1),9,big?19:15), b=w[1]?room/w[1]:99, one=!ui.place&&(low||b<9.5), v=`${a.toFixed(1)} ${clamp(b,9,big?15:13).toFixed(1)} ${one}`;
  if(lb.dataset.f===v) return; lb.dataset.f=v; lb.style.fontSize=a.toFixed(1)+'px'; lb.style.setProperty('--ls',clamp(b,9,big?15:13).toFixed(1)+'px'); lb.classList.toggle('one',one);
}
function posPins(){
  if(!V || ui.home) return; const A=WORLD.anchors(); if(!A) return; const R=Math.round, sr=$('#stage').getBoundingClientRect();
  const roots=[], first={};                                            // first: where each lane's innermost firewall begins
  for(const n of $('#pins').children){ const d=n.dataset; let x,y,w,h;
    if(d.lane){ const L=A.lanes[d.lane]; if(!L){ n.style.display='none'; continue; } const bw=L.bw||L.w; x=Math.min(L.x-L.w/2,L.nx-bw/2); w=Math.max(L.x+L.w/2,L.nx+bw/2)-x; y=Math.max(sr.top,L.top); h=sr.bottom-2-y; const lb=n.firstElementChild; n.classList.toggle('nar',bw<48); lb.style.width=R(bw)+'px'; fitLabel(lb,bw,sr.height<130); lb.style.transform=`translateX(${R(L.nx-(x+w/2))}px)`; }
    else if(d.gate){ const g=A.gates[unpin(d.gate)]; if(!g){ n.style.display='none'; continue; } x=g.x0; w=g.x1-g.x0; const top=Math.min(g.y0,g.y1-26); y=top; h=g.y1-top; n.classList.toggle('nar',w<48); n.classList.toggle('tin',w<32); if(!first[d.ln]||top<first[d.ln][0]) first[d.ln]=[top,h]; }
    else if(d.root){ const g=A.roots[unpin(d.root)]; if(!g){ n.style.display='none'; continue; } w=g.w*.72; h=Math.max(40,g.h); n.classList.toggle('nar',w<38); x=g.x-w/2; y=g.y-h/2; roots.push([n,x,y,w,h]); }
    else if(d.ups){ const L=A.lanes[d.ups]; if(!L){ n.style.display='none'; continue; } w=L.bw||L.w; h=n.children.length*30; x=L.nx-w/2; y=sr.bottom-48-h; n.classList.toggle('nar',w<74); }
    else if(d.srt){ const g=A.gates[d.srt]; if(!g){ n.style.display='none'; continue; } const m=n.children.length, sp=clamp(Math.floor((sr.bottom-ui.top-2)/m),40,52), k=m*sp-6; n.style.setProperty('--sp',sp+'px'); w=clamp(g.x1-g.x0,190,330); x=(g.x0+g.x1)/2-w/2; h=k; y=clamp((g.y0+g.y1)/2-k/2,ui.top,Math.max(ui.top,sr.bottom-k-4)); }
    n.style.display=''; const s=n.style, t=`translate(${R(x)}px,${R(y)}px)`, ww=R(w)+'px', hh=R(h)+'px'; if(s.transform!==t) s.transform=t; if(s.width!==ww) s.width=ww; if(s.height!==hh) s.height=hh; }
  // A site's own card is the smallest thing on its lane. Its whole building counts as the card, down to the first firewall and a little over it.
  for(const [n,x,y,w,h] of roots){ const L=A.lanes[n.dataset.ln], f=first[n.dataset.ln]; if(!L) continue; const side=Math.max(4,(L.w-w)/2+3), up=clamp(y-L.top+12,14,90), low=f?f[0]+Math.min(9,f[1]*.24)-(y+h):16, v=`${R(-up)}px ${R(-side)}px ${R(-Math.max(-6,low))}px`; if(n.dataset.hit!==v){ n.dataset.hit=v; n.style.setProperty('--hit',v); } }
}

// ----- the hand: cards keep their element, so they glide
const handEls=new Map(); let handW='';
function handGeo(n){ const H=$('#hand'), W=H.clientWidth||innerWidth, ch=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hc'))||0, el=H.querySelector('.card'), hh=el?el.offsetHeight:ch||110, cw=hh*5/7, av=Math.min(W-16,720), step=n>1?Math.min(cw+7,(av-cw)/(n-1)):0; return {cw,hh,step,x0:(W-(cw+step*(n-1)))/2,W}; }
function layoutHand(){
  const us=V?V[viewSeat()].hand:[], g=handGeo(us.length), f=ui.focus!=null?us.indexOf(ui.focus):-1; $('#hand').style.setProperty('--ov',Math.max(0,Math.round(g.cw-g.step))+'px');
  us.forEach((u,i)=>{ const el=handEls.get(u); if(!el) return; const off=i-(us.length-1)/2, sp=f>=0&&i!==f&&g.step<g.cw?(i<f?-1:1)*Math.min(18,(g.cw-g.step)*.55)*(1/Math.abs(i-f)):0;
    el.classList.toggle('up',i===f); el.style.zIndex=i+1; el.style.transform=`translate(${(g.x0+i*g.step+sp).toFixed(1)}px,${(i===f?-g.hh*.14:Math.abs(off)*Math.abs(off)*.9).toFixed(1)}px) rotate(${i===f?0:(off*1.5).toFixed(2)}deg)${i===f?' scale(1.1)':''}`; });
}
// the table shows how many cards each player holds, what they've scored and the last moves, never a hand
function tableStrip(){
  const zone=w=>{ const p=V[w], n=p.hand.length; return `<div class="tz ${w}"><button class="tzh" data-act="stripinfo" data-w="${w}"><span class="bks" aria-hidden="true">${`<i class="a-back${w}"></i>`.repeat(Math.min(n,9))}</span><span>${nm(w)} holds ${E.plural(n,'card')}</span></button>
    <div class="tzs">${p.scored.length?p.scored.map(u=>`<button data-act="card" data-u="${u}"><span class="th a-${cardOf(u).id}"></span>${esc(cardOf(u).n)}<em>${cardOf(u).pts}</em></button>`).join(''):`<span class="none">Nothing ${w==='A'?'scored':'stolen'} yet</span>`}</div></div>`; };
  const a=V.phase==='play'?E.actor(V):null, note=!a?'':a==='A'?`${nm(a)} plays cards and wakes up face-down ones on their own device.`:`${nm(a)} plays cards from the hand on their own device.`;
  return `<div class="tstrip">${zone('A')}<div class="tlog">${V.log.slice(-5).reverse().map(l=>`<p class="${l.w||''}">${said(l)}</p>`).join('')}</div>${zone('B')}${note?`<p class="tnote">${note}</p>`:''}</div>`;
}
function syncHand(){
  if(isTable()){ if(handW!=='table'){ handW='table'; handEls.clear(); delete last.hand; } put('hand',tableStrip()); return; }
  const vs=viewSeat(), H=$('#hand'), show=sees(vs)&&!watching()||watching()&&sees(vs), mine=live()&&E.actor(V)===vs, disc=V.pend[0]&&V.pend[0].k==='disc';
  const key=G.gid+vs; if(handW!==key){ handW=key; delete last.hand; handEls.forEach(e=>e.remove()); handEls.clear(); H.innerHTML=''; ui.focus=null; }
  if(!show){ if(!H.querySelector('.hidden')){ handEls.forEach(e=>e.remove()); handEls.clear(); H.innerHTML='<div class="hidden"></div>'; } H.querySelector('.hidden').textContent=ui.theirs?'Their own hand. Only they can see it.':'Hidden'; return; }
  const hid=H.querySelector('.hidden'); if(hid) hid.remove();
  const us=V[vs].hand, L=mine&&!V.pend.length?E.legal(V):[], can=u=>disc||L.some(a=>a.u===u&&['install','op','event'].includes(a.t));
  H.classList.toggle('off',V.phase==='play'&&E.actor(V)!==vs);
  for(const [u,el] of [...handEls]) if(!us.includes(u)){ handEls.delete(u); el.classList.add('gone'); el.classList.remove('up'); if(el.dataset.to!=='x') el.style.transform+=' translateY(-70px) scale(.8)'; setTimeout(()=>el.remove(),260); if(ui.focus===u) ui.focus=null; }
  let k=0; const fresh=[];
  for(const u of us){ let el=handEls.get(u); if(!el){ const t=document.createElement('template'); t.innerHTML=smallCard(u); el=t.content.firstChild; H.appendChild(el); handEls.set(u,el);
      if(handEls.size>1||us.length===1){ fresh.push(el); el.style.transition='none'; const from=drawFrom(vs), r=H.getBoundingClientRect(); el.style.transform=`translate(${from[0]-r.left-30}px,${from[1]-r.top-40}px) scale(.35) rotate(-14deg)`; el.style.transitionDelay=(k++*70)+'ms'; } }
    const no=mine&&!can(u); el.classList.toggle('no',no); }
  if(fresh.length){ void H.offsetWidth; fresh.forEach(el=>{ el.style.transition=''; }); setTimeout(()=>fresh.forEach(el=>{ el.style.transitionDelay=''; }),700); }
  layoutHand();
}
function drawFrom(vs){ if(vs==='A'){ const A=WORLD.anchors(), L=A&&A.lanes.R; if(L&&WORLD.mode==='board') return [L.x,(L.top+L.y)/2]; } return [innerWidth-20,innerHeight-60]; }
