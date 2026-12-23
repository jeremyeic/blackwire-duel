// ===== The interface for System Gateway games: which cards are in play, the choice panel, upgrades and counters, the
// moves only these cards have, how all of it is acted out, and the rules. Games with the first deck don't come through here. =====

// ---------- which cards: the starter decks, and three expansions to switch on or off ----------
const EXP=[['b','Booster packs','10 more cards for each side. They bring in tags and viruses, so leave them off for a first game'],['m','The rest of the set','Every other System Gateway card, shuffled into both decks'],['c','Characters','Each player picks who they are, and gets that power']];
const isE = SG.isE, deckNow = w => V&&V.set&&isE(V.set)&&V[w].dk?SG.deckById(w,V[w].dk):null;      // the ready-made deck a side plays, once it has picked
const setNow = () => prefs.el?'e1':prefs.gw?SG.cleanSet('s'+(prefs.exp||'')):null;                  // for the next game; null: Blackwire's own decks
const andList = a => a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
const setWords = set => !set?'Blackwire decks':isE(set)?'Elevation, ready-made decks':'System Gateway'+(set==='s'?', starter decks':', with '+andList([['b','boosters'],['m','the rest of the set'],['c','characters']].filter(x=>set.includes(x[0])).map(x=>x[1])));
const elevPanel = () => `<p style="margin:12px 0 6px">Real Netrunner decks, ready to play. Each of you picks one when the game starts.</p>${['A','B'].map(w=>`<div class="dkl ${w}"><b>${w==='A'?'Syndicate':'Ghost'}</b>${SG.DECKS[w].map(d=>`<span>${esc(d.n)}${d.e?'<i>new cards</i>':''}</span>`).join('')}</div>`).join('')}`;
const cardsPanel = set => `<div class="seg" role="group" aria-label="Which cards">${[['1','System Gateway'],['e','Elevation'],['','Blackwire']].map(([k,t])=>{ const on=k===(!set?'':isE(set)?'e':'1'); return `<button data-act="cardset" data-k="${k}" class="${on?'on':''}" aria-pressed="${on}">${t}</button>`; }).join('')}</div>
  ${isE(set)?elevPanel():''}${set&&!isE(set)?EXP.map(([k,t,s])=>`<div class="set"><span>${t}<small>${s}</small></span><button class="sw ${set.includes(k)?'on':''}" data-act="cardexp" data-k="${k}" role="switch" aria-checked="${set.includes(k)}" aria-label="${t}"></button></div>`).join(''):''}
  <p class="dimt" style="margin:10px 0 0">${isE(set)?'44 cards for the Syndicate, 40 or 45 for the Ghost. First to 7 points.':set?`${SG.deckOf(set,'A').length} cards for the Syndicate and ${SG.deckOf(set,'B').length} for the Ghost. First to ${SG.winAt({set})} points.`:'30 cards each. First to 7 points.'}</p>`;
const cardsSheet = () => `<h2>Cards</h2>${cardsPanel(setNow())}<div class="stack two"><button class="btn" data-act="rules">See the cards</button><button class="btn main" data-act="close">Done</button></div>`;
const againSheet = s => `<h2>New game?</h2><p>${s.text}</p>${cardsPanel(setNow())}<div class="stack two"><button class="btn" data-act="close">Cancel</button><button class="btn main" data-act="confirmok">New game</button></div>`;
const winPts = () => E.winAt(V||S||{set:setNow()});

// ---------- words on the cards ----------
const SUBI={end:'end',poor:'end',lose:'lose',tag:'tag',tagpay:'tag',dmg:'dmg',odd:'dmg',dj:'dmg',gain:'cred',bran:'wall',ani:'deck',lockd:'lock',core:'dmg',inst:'deck',padv:'adv'};
const SUBS={poor:s=>`Ends it at ${s[1]} credits or less`,odd:()=>'1 damage, maybe the end',dj:s=>`${s[1]} damage`,tagpay:s=>`Tag, or pay ${s[1]}`,gain:s=>`They gain ${cr(s[1])}`,bran:()=>'Another firewall',ant:()=>'Trash an installed card',ani:()=>'They install a card',lockd:()=>'No stealing or trashing',bal:()=>'Trash a program, or end it',tprog:()=>'Trash a program',core:()=>'1 lasting damage',inst:()=>'They install a card',padv:()=>'1 advance on a card'};
const stops = s => s[0]==='end'||s[0]==='poor'||s[0]==='bal';
function brkNames(t){ const set=!ui.home&&V&&V.set||setNow()||'sbm', ids=[...new Set(SG.deckOf(set,'B',!ui.home&&deckNow('B')?V.B.dk:null).map(u=>cardOf(u).id))].filter(id=>C[id].brk===t||C[id].brk==='any'); return andList(ids.map(id=>C[id].n)).replace(/ and ([^,]*)$/,' or $1'); }
function gText(c){
  const L=[];
  if(c.k==='project') L.push(`Advance it ${c.req} times to score <b>${E.plural(c.pts,'point')}</b>.`);
  if(c.brk) L.push(`Breaks <b>${c.brk==='any'?'any firewall':FWT[c.brk]+' firewalls'}</b>. ${cr(c.boost[0])}: +${c.boost[1]==='n'?'1 strength for each breaker you have installed':c.boost[1]+' strength'}. ${cr(c.bc)}: cut ${c.bn?`up to ${c.bn} lines`:'a line'}.`);
  if(c.d) L.push(esc(c.d));
  if(c.k==='fw') L.push(`Broken by ${brkNames(c.t)}.`);
  if(c.trash!=null&&c.k!=='fw') L.push(`The Ghost can pay ${c.trash} to trash it.`);
  if(c.uniq&&!c.console) L.push('One of a kind: a second one replaces the first.');
  return L;
}
const whoCard = (id,x='',cls='') => { const c=SG.WHO[id]; return `<${x?'button':'div'} class="whoc ${c.s} ${cls}" ${x}><i class="art-bg a-w_${id}"></i><span><b>${esc(c.n)}</b><em>${esc(c.t)}</em>${esc(c.d)}</span></${x?'button':'div'}>`; };
const deckCard = (w,d,x) => { const c=SG.WHO[d.who]; return `<button class="whoc deck ${w}" ${x}><i class="art-bg a-w_${d.who}"></i><span><b>${esc(d.n)}</b><em>${esc(c.n)}, ${d.us.length} cards${d.e?' <i>new cards</i>':''}</em>${esc(d.how)}<small>${esc(c.d)}</small></span></button>`; };
const whoName = w => { const id=V&&V.set&&V[w].id; return id?SG.WHO[id].n.replace(/^.*“(.*)”.*$/,'$1').replace(/ (Consortium|Sadeghi|Salonga|Keino-Chemutai)$/,''):null; };

// ---------- somebody has to choose something ----------
const FIXEDP={disc:1,jack:1,enc:1,acc:1};
// Questions whose mere existence says what a face-down card is: the other side just sees somebody thinking.
const lastOf = n => n===1?'this spends its last counter':`this spends 1 of its ${n} counters`;
const QUIETQ={score:1,mer:1,merP:1};
const asking = () => !!(V&&V.set&&V.phase==='play'&&V.pend[0]&&!FIXEDP[V.pend[0].k]&&!(QUIETQ[V.pend[0].k]&&!live()));
const askNow = () => asking() && live();
// choices that name nothing only one player knows: these can be made on the table device
const OPENPICK={who:1,hub:1,law:1,tao:1,tao2:1,nbn:1,wild:1,trail:1,fun:1,tagpay:1,kar:1,ant:1,bal:1,mane:1,clear:1,zah:1,mem:1,favor2:1,deck:1,bumi:1,tprog:1,drag:1,dro:1,idio:1,scr:1,scrB:1,magd:1};
const ASK={
  who:()=>['Who are you?','Your power lasts the whole game.'],
  deck:p=>[p.who==='A'?'Pick the Syndicate’s deck':'Pick the Ghost’s deck','You both see which one it is.'],
  score:p=>{ const t=V.sites.find(x=>x.no===p.no), r=t&&t.root, c=r?cardOf(r.u):null, n=r?r.prog-c.req:0; return c?[`Score ${esc(c.n)} now?`,`${E.plural(c.pts,'point')}${n?`, and it keeps ${E.plural(n,'counter')}`:''}. Each advance beyond ${c.req} gives it a counter to use later, but the Ghost can still steal it.`]:['Score it now?','']; },
  mer:()=>['Install a firewall?','Mercia B4LL4RD: 1 credit less, and Mercia moves to the server it guards.'], merP:p=>[`Where does ${esc(cardOf(p.x).n)} go?`,'It goes in face-down, and Mercia moves there.'],
  ing:p=>['Install a card from the Archive?',`Project Ingatan: ${lastOf(V.A.ctr[p.u])}. Installing is free.`], ingP:p=>[`Where does ${esc(cardOf(p.x).n)} go?`,'It goes in face-down, for free.'],
  otb:p=>['Find a card in Research?',`Off the Books: ${lastOf(V.A.ctr[p.u])}. The Ghost sees which card you take.`], otbP:p=>[`Install ${esc(cardOf(p.x).n)} for free?`,'Pick a place, or take it into your hand.'],
  humI:p=>[p.n===2?'Install a card?':'And one more?','Humanoid Resources: up to 2 cards from your hand, at their normal price.'], humP:p=>[`Where does ${esc(cardOf(p.x).n)} go?`,'It goes in face-down.'], humO:()=>['Play an operation?','Humanoid Resources: one, without using an action. You still pay its cost.'],
  bumi:()=>['Trash a program?','Bumi 1.0 woke up. It may trash one that sits on a firewall.'], tprog:()=>['Trash which program?','Bumi 1.0 trashes one of the Ghost’s programs.'],
  sca:()=>['Install a card?','Scatter Field lets you install one from your hand. Firewalls cost what they always do.'], padv:p=>['Put 1 advance on a card?',`${esc(p.src||'')}${p.src?': ':''}any installed card that can be advanced.`],
  kpi:p=>[p.n===2?'Pick the first one':'And the second','Key Performance Indicators: 2 different ones, in any order.'], kpiS:()=>['Shuffle a card back','It goes into Research.'], kpiI:()=>['Install which firewall?','For free, whatever is already there.'], kpiP:p=>[`Where does ${esc(cardOf(p.x).n)} go?`,'It goes in face-down, for free.'],
  idio:p=>{ const t=V.sites.find(x=>x.no===p.no), n=t&&t.root?t.root.prog:0; return ['Cash in Idiosyncresis?',`Trash it: the Syndicate gains ${3*n} credits and the Ghost loses ${Math.min(2*n,V.B.cred)}.`]; },
  dro:p=>{ const x=V.B.rig.find(y=>y.u===p.u); return ['See 1 more card?',`This Devadatta Drone has ${E.plural(x?x.pow:0,'counter')}. It costs 1.`]; },
  drag:p=>{ const x=V.B.rig.find(y=>y.u===p.u), h=x&&x.host!=null; return [h?'Move GAMEDRAGON Pro?':'Put GAMEDRAGON Pro on a breaker?',h?`It’s on ${esc(cardOf(x.host).n)} now.`:'That breaker is 1 stronger, and strength you pay for lasts the whole run.']; },
  scr:()=>['Install which program?','Scrounge brings one back from your used cards, at its normal price.'], scrB:()=>['Put one back in your deck?','A used program goes to the bottom of your deck.'],
  magd:()=>['Keep one of them?','Magdalene can install a program or piece of gear you just threw away. You still pay its cost.'],
  mull:()=>['Keep this hand?','You can swap it for a new one, once.'],
  hub:()=>['Draw 2 cards?','Superconducting Hub is scored. You can also hold 2 more cards from now on.'],
  sam:()=>['Wake up a firewall for free?','Send a Message lets you activate one, wherever it is.'],
  serT:()=>['Throw cards away?','Longevity Serum: throw away as many as you like, then tap Done.'],
  serS:p=>[p.n===3?'Shuffle cards back?':`${p.n} more?`,'Longevity Serum: up to 3 cards from the Archive go into Research.'],
  spin:p=>[p.n===2?'Shuffle 2 cards back?':'One more?','Spin Doctor: cards from the Archive go into Research.'],
  hb:()=>['Take a card back?','One card from the Archive goes to your hand.'],
  mala:()=>['Find a card?','Malapert Data Vault: any card from Research that isn’t a project.'],
  law:()=>['Trash a contact?','Above the Law trashes one of the Ghost’s contacts.'],
  tao:()=>['Swap 2 firewalls?','Choose the first one.'], tao2:()=>['Swap it with which one?','They change places. Face-down ones stay face-down.'],
  pan:()=>['Install a card?','Pantograph lets you install one from your hand right now. You still pay its cost.'],
  host:p=>[`Where does ${esc(cardOf(p.u).n)} go?`,'It sits on one firewall.'],
  nbn:()=>['The Ghost is tagged','Take your pick.'],
  wild:()=>['Wildcat Strike','You choose what the Ghost gets.'],
  trail:()=>['Public Trail','They’re onto you. Pay, or take a tag.'],
  fun:()=>['Funhouse','Take a tag to go on, or the run ends here.'],
  tagpay:p=>['Funhouse',`Pay ${p.n}, or take a tag.`],
  kar:()=>['Still in?','Karunā has more to come. You can leave now.'],
  bran:()=>['Add a firewall?','Brân puts it right behind itself. Installing is free, waking it up isn’t.'],
  ant:()=>['Trash which card?','Ansel trashes one of the Ghost’s installed cards.'],
  ani:()=>['Install a card?','Ansel lets you install one from your hand or the Archive.'], anis:p=>[`Where does ${esc(cardOf(p.u).n)} go?`,'It goes in face-down.'],
  bal:()=>['Ballista','Trash one of their programs, or end the run.'],
  mane:()=>['Manegarm Skunkworks','Pay to get in, or the run ends.'],
  void:()=>['Use Anoetic Void?','2 credits and 2 cards from your hand end this run.'], voidT:p=>[p.n===2?'Throw away 2 cards':'And one more','They go to the Archive face-down.'],
  hans:()=>['Throw away a card','It goes to the Archive face-down.'], sprint:p=>[p.n===2?'Shuffle 2 cards back':'And one more','They go into Research.'],
  favor:()=>['Which breaker?','Mutual Favor finds one in your deck. The Syndicate sees it.'], favor2:p=>[`Install ${esc(cardOf(p.u).n)} now?`,`You made a successful run this turn, so you can. It costs ${cr(E.priceB(V,p.u))}.`],
  clear:p=>{ const s=V.sites.find(x=>x.no===p.no), n=s&&s.root?s.root.prog:0; return ['Use Clearinghouse?',`Trash it to deal ${n} damage. The Ghost has ${E.plural(V.B.hand.length,'card')}.`]; },
  zah:p=>[`Collect ${cr(p.n)}?`,'You can do this once a turn.'],
  carn:p=>[p.n===2?'Throw away 2 cards':'And one more','Carnivore trashes the card you’re looking at.'],
  mem:p=>['Not enough memory',p.dear?'Choose a program to trash. A breaker costs 1 more: it no longer makes Principia cheaper.':'Choose a program to trash.']};
const OPT={keep:()=>'Keep it',redraw:()=>'New hand',draw:()=>'Draw 2',c2:()=>'2 credits',d2:()=>'2 cards',c6:()=>'6 credits',d4:()=>'4 cards',pay:o=>`Pay ${cr(o.n)}`,tag:()=>'Take a tag',stay:()=>'Keep going',out:()=>'Jack out',clicks:()=>'Spend 2 actions',yes:()=>'Do it',hand:()=>'Keep it in hand',install:()=>'Install it',score:()=>'Score it now'};
const PICKV={sam:'Wake it up',serT:'Throw it away',serS:'Shuffle it in',spin:'Shuffle it in',hb:'Take it back',mala:'Take it',law:'Trash it',tao:'This one',tao2:'Swap them',pan:'Install it',host:'Put it here',bran:'Install it',ant:'Trash it',ani:'This one',bal:'Trash it',voidT:'Throw it away',hans:'Throw it away',sprint:'Shuffle it in',favor:'Take it',carn:'Throw it away',mem:'Trash it',mer:'This one',ing:'This one',otb:'This one',humI:'This one',humO:'Play it',bumi:'Trash it',tprog:'Trash it',sca:'This one',padv:'Advance it',kpiS:'Shuffle it in',kpiI:'This one',drag:'Put it here',scr:'Install it',scrB:'Put it back',magd:'Install it'};
// what an operation played by Humanoid Resources is aimed at
const aimWords = o => o.m?{c:'3 credits',d:'3 cards',b:'both'}[o.m]:o.x!=null?'on '+cardOf(o.x).n:o.k!=null&&o.p!=null?`on ${cardOf((o.p==='r'?E.site(V,o.k).root:o.p[0]==='u'?E.upsOf(V,o.k)[+o.p.slice(1)]:E.iceOf(V,o.k)[+o.p]).u).n}, ${E.srvName(V,o.k)}`:'';
const KPIW={draw:'Draw 1, shuffle 1 back',ice:'Install a firewall',adv:'Put 1 advance',cred:'Gain 2 credits'}, NOW={score:'Not yet',humI:'No more',humO:'Done',drag:'Leave it'};
const optWord = (pd,o) => o.no?(['serT','serS','spin'].includes(pd.k)?'Done':NOW[pd.k]||'No thanks'):pd.k==='kpi'?KPIW[o.id]:pd.k==='otbP'&&o.id==='hand'?'Take it':o.k!=null?(o.k==='n'?'New site':E.srvName(V,o.k)):o.id==='end'?(pd.who==='A'?'End the run':'Let the run end'):OPT[o.id](o);
// where an installed card is, for telling two face-down ones apart
function whereWords(u){ const l=SG.loc(V,u); if(l.z==='ice'){ const n=E.iceOf(V,l.k).length; return E.srvName(V,l.k)+(n>1?`, ${l.p===n-1?'outermost':l.p===0?'innermost':'no. '+(n-l.p)}`:''); } if(l.z==='root'||l.z==='up') return E.srvName(V,l.k); if(l.z==='arch') return 'Archive'; const x=V.B.rig.find(y=>y.u===u); return x&&x.host!=null?whereWords(x.host):''; }
const unseen = u => { if(uSideOf(u)==='B'||sees('A')) return false; const l=SG.loc(V,u); return ['ice','root','up'].includes(l.z)&&!l.o.rez || l.z==='arch'&&E.fd(V).includes(u) || l.z==='hand'||l.z==='deck'; };
const optCard = (u,x,on,aim) => { const hid=unseen(u), c=cardOf(u), at=aim||whereWords(u); return `<button class="optc ${on?'on':''}" ${x} aria-pressed="${!!on}" aria-label="${hid?'Face-down card':esc(c.n)}${at?', '+esc(at):''}">${hid?'<span class="card a-backA" style="background-size:cover;--kc:var(--syn)"></span>':`<span class="card k-${kk(c)}"><span class="art-bg a-${c.id}"></span><span class="cc">${costOf(c)}</span>${ic(kk(c),'ck')}<span class="cn"${longName(c)}>${esc(c.n)}</span></span>`}${at?`<small>${at}</small>`:''}</button>`; };
function choiceHTML(){
  const pd=V.pend[0], me=live(), T=isTable(), [t,s]=ASK[pd.k](pd), minis=`<div class="mini">${V.run?`<button data-act="peek">${ic('eye')}See the board</button>`:''}${canUndo()?`<button data-act="undo">${ic('undo')}Take back</button>`:''}</div>`, path=V.run?runPath():'';
  if(!me || T&&!OPENPICK[pd.k]) return `${path}<div class="pt">${nm(pd.who)} is choosing</div><p class="pp">${T?'They do this on their own device.':['host','anis','merP','ingP','humP','kpiP','otbP'].includes(pd.k)?'&nbsp;':t}</p>${minis}`;      // a card on its way out of a hand stays unnamed
  const L=E.opts(V,pd), P2=ui.pick&&ui.pick.v===V.v?ui.pick.i:null, cards=L.map((o,i)=>[o,i]).filter(([o])=>o.u!=null), rest=L.map((o,i)=>[o,i]).filter(([o])=>o.u==null);
  if(pd.k==='who') return `<div class="pt">${t}</div><p class="pp">${s}</p><div class="whos">${L.map((o,i)=>whoCard(o.id,`data-act="pick" data-i="${i}"`)).join('')}</div>${minis}`;
  if(pd.k==='deck') return `<div class="pt">${t}</div><p class="pp">${pd.who==='B'&&deckNow('A')?`${nm('A')} plays <b>${esc(deckNow('A').n)}</b>.`:s}</p><div class="whos">${L.map((o,i)=>deckCard(pd.who,SG.deckById(pd.who,o.id),`data-act="pick" data-i="${i}"`)).join('')}</div>${minis}`;
  let h=`${path}<div class="pt">${t}</div><p class="pp">${s}</p>`;
  if(pd.k==='mull') h+=`<div class="opts">${V[pd.who].hand.map(u=>optCard(u,`data-act="card" data-u="${u}"`)).join('')}</div>`;
  if(cards.length){ h+=`<div class="opts">${cards.map(([o,i])=>optCard(o.u,`data-act="pickc" data-i="${i}"`,P2===i,pd.k==='humO'?aimWords(o):'')).join('')}</div>`;
    const o=P2!=null&&L[P2], c=o&&o.u!=null&&cardOf(o.u); h+=`<p class="pp say2">${c?(unseen(o.u)?`A face-down firewall at ${whereWords(o.u)}.`:`<b>${esc(c.n)}.</b> ${costLine(c)}. ${c.k==='fw'?c.subs.map(x=>SUBTXT(x)).join('. ')+'.':esc(c.d||'')}`):cards.every(([o])=>unseen(o.u))?'Tap the one you want.':'Tap a card to read it.'}</p>`; }
  const pickB=cards.length?`<button class="btn ${pd.who==='A'?'syn':'gh'}" data-act="pick" data-i="${P2==null?'':P2}" ${P2==null?'disabled':''}>${PICKV[pd.k]||'Choose'}</button>`:'';
  const sub2=o=>o.id==='pay'?`of ${cr(E.avail(V))}`:o.id==='clicks'?`of ${V.clicks}`:'', first=!cards.length;
  return h+`<div class="bs wrap">${pickB}${rest.map(([o,i],j)=>`<button class="btn ${first&&!j?(pd.who==='A'?'syn':'gh'):o.id==='end'||o.id==='tag'?'danger':''}" data-act="pick" data-i="${i}">${optWord(pd,o)}${sub2(o)?`<small>${sub2(o)}</small>`:''}</button>`).join('')}</div>${minis}`;
}
function runPath(){ const R=V.run, sp=spotOf(V)||[0,'in',0]; return pathHTML(R,sp[1]==='in'?-1:R.pos-1,sp[1]); }

// ---------- inside a run ----------
function gExtras(I,f){          // other ways to cut a line, or to make the firewall weaker
  const L=leg(), h=[]; if(L.some(a=>a.t==='cut'&&a.u==null)) h.push(`<button class="brk ${ui.cutBy&&ui.cutBy.u==null?'on':''}" data-act="cutby"><span>Spend an action<small>${E.plural(V.clicks,'action')} left, cuts 1 line</small></span></button>`);
  for(const x of V.B.rig) if(L.some(a=>a.t==='cut'&&a.u===x.u)) h.push(`<button class="brk ${ui.cutBy&&ui.cutBy.u===x.u?'on':''}" data-act="cutby" data-u="${x.u}"><span class="th a-botulus"></span><span>Botulus<small>${E.plural(x.vir,'counter')}, cuts 1 line each</small></span></button>`);
  if(L.some(a=>a.t==='weak')){ let n=0; for(const x of V.B.rig) if(cardOf(x.u).id==='leech') n+=x.vir; h.push(`<button class="brk" data-act="do" data-a="weak"><span class="th a-leech"></span><span>Leech<small>${E.plural(n,'counter')}, 1 weaker each</small></span></button>`); }
  return h.length?`<div class="brks">${h.join('')}</div>`:''; }
function gAccess(R,me){
  const u=R.acc[R.ai], c=cardOf(u), l=SG.loc(V,u), L=leg(), can=t=>L.some(a=>a.t===t), T=isTable();
  if(hushed()) return `<div class="pt">A card in Research<small>${R.acc.length>1?`card ${R.ai+1} of ${R.acc.length}`:''}</small></div><p class="pp">Only ${nm('B')} can see it${T?', on their own device':''}, unless they steal or trash it.</p>`;
  const where=l.z==='deck'?'In Research':l.z==='hand'?'From the Boardroom':l.z==='arch'?'In the Archive':l.z==='none'?'Gone already':'In '+E.srvName(V,l.k), far=l.z!=='arch'&&l.z!=='none';
  const note=R.lockd&&far&&(c.k==='project'||c.trash!=null)?'Ansel’s last line: nothing can be stolen or trashed this run.':c.k==='project'?`Worth ${E.plural(c.pts,'point')}. ${T?`It goes to ${nm('B')}.`:'It’s yours.'}`:l.z==='arch'?'Already in the trash.':c.trash!=null?esc(c.d):c.k==='fw'?'Just a firewall. It does nothing here.':'Good to know. Nothing to take.';
  let b=''; if(me){ if(can('take')) b=`<button class="btn gh" data-act="do" data-a="take">Steal it<small>+${E.plural(c.pts,'point')}</small></button>`;
    else { if(c.trash!=null&&far&&!R.lockd) b+=`<button class="btn danger" data-act="do" data-a="trash" ${can('trash')?'':'disabled'}>Trash it<small>${cr(SG.trashCost(V,u))}, you have ${E.avail(V)+SG.aziCr(V)}</small></button>`; b+=`<button class="btn" data-act="do" data-a="leave">Leave it</button>`; }
    if(can('carn')&&!T&&!can('take')) b+=`<button class="btn" data-act="do" data-a="carn">Carnivore<small>throw away 2 cards to trash it</small></button>`; }
  return `<div class="pt k-${kk(c)}">${esc(c.n)}<small>${where}${R.acc.length>1?`, card ${R.ai+1} of ${R.acc.length}`:''}</small></div><p class="pp">${note}</p><div class="bs wrap">${b}</div>`;
}

// ---------- the city: upgrades beside a server, and counters ----------
const vir = n => n?`<em class="vir">${ic('virus')}${n}</em>`:'';
const riders = u => V.B.rig.filter(x=>x.host===u);
// The Ghost can't tell a face-down upgrade from any other face-down card: alone in a site, it's drawn as the card in it.
const stand = (st,s) => { if(!s||s.root||!st.set||sees('A')) return null; return (s.ups||[]).find(x=>!x.rez)||null; };
function upPins(k){ const ups=E.upsOf(V,k), syn=sees('A'), s=E.site(V,k), st=stand(V,s), l=ups.filter(x=>x!==st); if(!l.length) return '';
  return `<div class="ups" data-ups="${lk(V,k)}">${l.map(x=>{ const c=cardOf(x.u), v=x.rez||syn; return `<button class="upb ${v?'k-upg':''}" data-act="card" ${cardAt(x,k,'u'+ups.indexOf(x))} aria-label="${v?esc(c.n):'Face-down card'} in ${E.srvName(V,k)}${x.prog?`, ${E.plural(x.prog,'advance')}`:''}">${secret(x)?ic('eyeoff'):v?ic('upg'):''}<span>${v?esc(c.n.split(' ')[0]):'?'}</span>${!x.rez&&syn?` <i class="${x.arm?'on':'off'}">${c.rez}</i>`:''}${x.prog?`<em class="vir" style="color:var(--project)!important">${ic('adv')}${x.prog}</em>`:''}</button>`; }).join('')}</div>`; }

// ---------- one card, up close ----------
const USEW={humres:()=>['Trash it for 4 credits and 3 cards','3 actions, then install 2 and play 1'],regolith:()=>['Take 3 credits','1 action'],spin:()=>['Shuffle 2 cards back','it leaves the game'],penny:x=>[`Take ${cr(x.cred+1)}`,'1 action'],telework:x=>[`Take ${cr(Math.min(3,x.cred))}`,'1 action, once a turn'],smart:()=>['Put 3 credits on it','1 action'],ferment:x=>[`Trash it for ${cr(2*x.vir)}`,'1 action'],redteam:()=>['Run with it','1 action, then pick a server'],conduit:x=>['Run Research',`1 action, see ${E.plural(1+x.vir,'card')}`]};
const useBtn = (c,x) => { if(c.use==null||!main()||V.cur!==c.s) return ''; const ok=leg().some(a=>a.t==='use'&&a.u===x.u), [t,s]=USEW[c.id](x), why=ok?s:c.id==='telework'&&x.t===V.turn?'already used this turn':c.id==='ferment'?'no counters yet':c.id==='redteam'?'you’ve run all three this turn':s; return btn('douse',`data-u="${x.u}"`,t,why,ok,c.s==='A'?'syn':'gh'); };
function gInsp(u,at){
  if(at){ const x=atSpot(at); if(!x) return ''; u=x.o.u; }
  const c=cardOf(u), l=locate(u), o=l.I||l.r||(l.z==='up'?l.x:null), T=isTable(), inPlay=['ice','root','up'].includes(l.z), mine=main(), A=V&&V.cur==='A', hidden=l.z==='hand'&&!sees(l.w)||l.z==='deck'||unseen(u), L=leg();
  let more='', b='', where='', big; const box=t=>{ more+=`<div class="box">${t}</div>`; };
  if(hidden){ big=`<div class="big a-back${uSideOf(u)}" style="--kc:var(--syn);background-size:cover"></div>`;
    if(l.z==='ice'){ where='Face-down firewall, '+whereWords(u); box(`Nobody has paid for this one yet. When ${T?'the Ghost reaches':'you reach'} it, it wakes up if the Syndicate armed it and can afford it. They have ${cr(V.A.cred)}. If it stays asleep, ${T?'the Ghost walks':'you walk'} past.`); if(o.prog) box(`Advanced ${o.prog===1?'once':o.prog+' times'}. Only a few firewalls can be.`); }
    else if(inPlay){ where='Face-down card in '+E.srvName(V,l.k); box(/^[RHX]$/.test(l.k)?'An upgrade. It protects this server or makes it more useful to them.':`A project worth points, something useful to them, or a trap.${o.prog?` It has been advanced ${o.prog===1?'once':o.prog+' times'}. ${!deckNow('A')||deckNow('A').list.some(x=>x[0]==='urtica')?`If it’s an Urtica Cipher, that’s ${2+o.prog} damage.`:''}`:''}`); }
    else if(l.z==='arch') where='Face-down in the Archive. A run there turns it up.';
    if(T&&inPlay&&mine&&A) more+=`<p class="dimt">${nm('A')} can look at it on their own device.</p>`;
    if(T&&inPlay&&mine&&A){ const p=l.z==='root'?'r':String(l.p), ad=L.find(a=>a.t==='adv'&&a.s===l.k&&(a.p==null?'r':a.p)===p); if(ad&&tableMay(ad)) b+=btn('doadv',`data-k="${l.k}" data-p="${p}"`,'Advance','1 action and 1 credit',true,'syn'); }
    if(inPlay&&main()&&V.cur==='B') b+=runBtn(l.k); }
  else {
    big=bigCard(u,false,true); const S1=l.k!=null?E.srvName(V,l.k):'', st=o&&!o.rez?', face-down':', active';
    where={rig:'In the Ghost’s rig',heap:'In the Ghost’s discard pile',arch:'In the Archive'+(V&&E.fd(V).includes(u)?', face-down':''),gone:'Out of the game',scoredA:'Scored by the Syndicate',scoredB:'Stolen by the Ghost',ice:`${l.k!=null&&l.z==='ice'?whereWords(u):''}${st}`,root:`In ${S1}${st}`,up:`In ${S1}${st}`}[l.z]||'';
    if(l.z==='hand'&&live()&&E.actor(V)===l.w&&!asking()){ const d=dropInfo(u), cl=l.w==='A'?'syn':'gh'; b=d.mode==='bad'?btn('','',d.verb||'Can’t play it',d.why,false):btn(d.mode==='lanes'?'choose':'playcard',`data-u="${u}"`,d.verb,d.cost,true,cl); }
    if(inPlay){ const p=l.z==='root'?'r':l.z==='up'?'u'+l.p:String(l.p), ad=L.find(a=>a.t==='adv'&&a.s===l.k&&(a.p==null?'r':a.p)===p);
      if(o.prog||c.k==='project') box(`Advanced ${o.prog}${c.k==='project'?` of ${c.req}`:o.prog===1?' time':' times'}.${c.id==='urtica'?` Deals ${2+o.prog} damage if the Ghost finds it here.`:''}${c.div&&o.prog>c.req?` ${E.plural(o.prog-c.req,'counter')} if it’s scored now.`:''}${c.id==='idio'&&o.prog?` Worth ${3*o.prog} credits when a Syndicate turn starts.`:''}`);
      if(o.rez&&c.id==='mahkota') box(`${cr(o.cred)} left this turn, for waking what’s in this server and in front of it.`); else if(o.rez&&o.cred) box(`${cr(o.cred)} left on it.`); if(l.z==='root'&&c.k==='asset'&&SG.trashCost(V,u)!==c.trash) box(`Costs ${SG.trashCost(V,u)} to trash here (Mahkota Langit Grid).`); if(l.z==='ice'&&o.rez&&E.strOf(V,u)!==c.str) box(`Strength ${E.strOf(V,u)} right now.`);
      const canArm=!o.rez&&c.k!=='project'&&!c.trap; if(canArm&&sees('A')) box(o.arm?`<b>Armed.</b> ${c.k==='asset'?`It wakes up at the start of your next turn, if you have ${cr(c.rez)} then.${c.id==='spin'?' With fewer than 3 cards in Research it waits for you to do it.':''}`:c.id==='mercia'?`It wakes up after your last action, if you then pick a firewall to install. That costs ${cr(c.rez)}.`:c.id==='mahkota'?`It wakes up as a run on this server begins, if you have ${cr(c.rez)}.`:c.id==='mala'?`It wakes up when you score here, if you have ${cr(c.rez)}.`:`It wakes up when the Ghost gets there, if you have ${cr(c.rez)} then.`}`:'<b>On hold.</b> It stays asleep, so you keep your credits.');
      if(T&&mine&&A&&ad&&tableMay(ad)) b+=btn('doadv',`data-k="${l.k}" data-p="${p}"`,'Advance','1 action and 1 credit',true,'syn');
      if(mine&&A&&!T){ if(ad) b+=btn('doadv',`data-k="${l.k}" data-p="${p}"`,c.k==='project'&&!c.div&&o.prog+1>=c.req&&!V.flags.nos?'Advance and score':'Advance','1 action and 1 credit',true,'syn'); else if(c.k==='project'||c.adv) b+=btn('','','Advance','1 action and 1 credit',false,'syn');
        if(canArm) b+=btn('doarm',`data-k="${l.k}" data-p="${p}"`,o.arm?'Put on hold':'Arm it','free, and secret',true,'')+(l.z==='ice'?'':btn('dorez',`data-k="${l.k}" data-p="${p}"`,'Activate now',cr(c.rez)+(l.z==='root'?'':', shows it'),SG.wakeCr(V,l.k,c)>=c.rez,l.z==='root'?'syn':'')); }
      if(l.z==='root'&&o.rez) b+=useBtn(c,o);
      if(l.z==='ice'){ for(const x of riders(u)) box(cardOf(x.u).id==='chroma'?`<b>Chromatophores</b> sits on it, so any breaker can cut it.`:`<b>${esc(cardOf(x.u).n)}</b> sits on it with ${E.plural(x.vir,'counter')}.`); if(o.rez&&viewSeat()==='B'&&!T){ const q=breakOptions(u); box(q.length?`Your cheapest way through is <b>${esc(cardOf(q[0].bu).n)}</b>, ${cr(q[0].cost)}.`:`You have nothing that breaks a ${FWT[c.t]} yet.`); } }
      b+=runBtn(l.k); }
    if(l.z==='scoredA'&&V.A.ctr&&V.A.ctr[u]) box(`${E.plural(V.A.ctr[u],'counter')} left. The Syndicate may spend 1 at the end of each of their turns.`);
    if(l.z==='arch'&&c.id==='petty'&&mine&&A&&sees('A')&&!T) b+=btn('playarch',`data-u="${u}"`,'Play it again',V.flags.did?'only as your first action':`${cr(c.cost)}, gives the action back`,L.some(a=>a.t==='op'&&a.u===u),'syn');
    if(l.z==='rig'){ const x=l.x; if(c.refill) box(`${cr(x.cred)} left this turn, for trashing.`); else if(c.load||x.cred) box(`${cr(x.cred)} on it.`); if(c.pow) box(`${E.plural(x.pow,'counter')} left.`); if(c.id==='dragon') box(x.host!=null?`It’s on <b>${esc(cardOf(x.host).n)}</b>.`:'It isn’t on a breaker yet. You can put it on one when your turn starts.'); if(c.id==='chroma'&&x.host!=null) box(`On the firewall at ${whereWords(x.host)}.`); if(c.brk&&SG.isE(V.set)&&SG.dragonOn(V,u)) box('<b>GAMEDRAGON Pro</b> is on it: strength you pay for lasts the whole run.'); if(c.virus) box(`${E.plural(x.vir,'counter')}${x.host!=null?`, on the firewall at ${whereWords(x.host)}`:''}.`); if(c.brk&&SG.bStr(V,u)!==c.str) box(`Strength ${SG.bStr(V,u)} right now.`);
      b+=useBtn(c,x); if(x.vir&&L.some(a=>a.t==='purge')) b+=btn('askpurge','','Clear every virus','3 actions',true,'syn'); if(mine&&A&&c.k==='contact') b+=btn('dotrashc',`data-u="${u}"`,'Trash it',V.B.tags?'1 action and 2 credits':'only while the Ghost is tagged',L.some(a=>a.t==='trashc'&&a.u===u),'danger'); } }
  if(deepOn()&&!hidden&&live()){ const y=l.z==='hand'&&b?cardWhy(c):boardWhy(b); if(y) more+=`<div class="box deepb">${y}</div>`; }
  const row=inPlay?laneRow(l.k,u):'';
  return `<div class="insp ${row?'rowed':''}" data-act="scrim" role="dialog" aria-modal="true">${row}<button class="ib" style="position:absolute;right:max(6px,var(--sr));top:max(6px,var(--st))" data-act="close" aria-label="Close">${ic('x')}</button><div class="hold">${big}</div>${where||eyesOn(u,l.z,o)?`<div class="where">${where.replace(/^, /,'')}${eyesOn(u,l.z,o)}</div>`:''}${more?`<div class="more">${more}</div>`:''}${b?`<div class="bs">${b}</div>`:''}</div>`;
}
// ---------- playing a card that needs a target ----------
function gDrop(u,c,w){
  const acts=t=>leg().filter(a=>a.t===t&&a.u===u);
  if(w==='A'){
    if(c.k==='op'){ const L=acts('op'), base={mode:'all',verb:'Play it',cost:c.cost?cr(c.cost):'free',say:`Let go to play ${esc(c.n)}`};
      if(!L.length) return {mode:'bad',verb:'Can’t play it',why:S.A.cred<c.cost?`costs ${c.cost}, you have ${S.A.cred}`:c.needRun?'only after a turn with a successful run':c.needTag&&!S.B.tags?'only while the Ghost is tagged':{spike:'only after scoring this turn',retrib:'they have no programs or gear',petty:'only as your first action',seamless:'nothing was installed before this turn',sprint:'Research is empty'}[c.id]||'not now'};
      if(L.length===1&&!L[0].k&&L[0].x==null) return Object.assign(base,{a:L[0]});
      const it=a=>a.m?{a,t:{c:'Gain 3 credits',d:'Draw 3 cards',b:'Do both'}[a.m]}:a.x!=null?{a,u:a.x}:(()=>{ const o=a.p==='r'?E.site(S,a.k).root:a.p[0]==='u'?E.upsOf(S,a.k)[+a.p.slice(1)]:E.iceOf(S,a.k)[+a.p], d=cardOf(o.u); return {a,u:o.u,s:`${E.srvName(S,a.k)}, ${o.prog||0}${d.k==='project'?' of '+d.req:''} now`}; })();
      return Object.assign(base,{verb:'Play it…',list:L.map(it),title:c.id==='plano'?'Predictive Planogram':c.id==='retrib'?'Trash which card?':'Put 2 advances on which card?'}); }
    const t={}; for(const k of [...E.servers(S),'n']){ const n=E.installCost(S,u,k); if(n==null) continue; const st=k==='n'?null:E.site(S,k), old=(c.k==='project'||c.k==='asset')&&st&&st.root; t[k==='n'?'N':lk(S,k)]={k,ok:S.A.cred>=n,s:old?'replaces '+cardOf(old.u).n:n?cr(n):'free'}; }
    return {mode:'lanes',verb:'Install it',cost:'1 action, then pick a place',place:{act:'doinstall',u,t,say:c.k==='fw'?`Which server should <b>${esc(c.n)}</b> guard?`:`Where should <b>${esc(c.n)}</b> go?`}};
  }
  if(c.k==='event'){ const why=E.eventOK(S,u); if(why) return {mode:'bad',verb:'Can’t play it',why:esc(why)}; const n=c.cost?cr(c.cost):'free';
    if(c.run) return {mode:'lanes',verb:'Play it',cost:n+', then pick a server',place:runPlace(u,c.run==='any'?null:c.run.split(''))};
    return {mode:'all',verb:'Play it',cost:n,say:`Let go to play ${esc(c.n)}`,a:{t:'event',u}}; }
  const why=E.ghostInstallOK(S,u), p=E.priceB(S,u), over=c.k==='prog'&&E.memUsed(S)+c.mem>E.memMax(S), cost=cr(p)+(c.k==='prog'?`, ${c.mem} memory`:'')+(over?'. You’ll have to trash another program':'');
  if(why) return {mode:'bad',verb:'Can’t install it',why:esc(why)};
  if(c.troj){ const L=acts('install'); return {mode:'all',verb:'Install it…',cost,say:`Let go to choose a firewall for ${esc(c.n)}`,list:L.map(a=>({a,u:E.iceOf(S,a.to)[+a.p].u})),title:`Put ${esc(c.n)} on which firewall?`}; }
  return {mode:'all',verb:'Install it',cost,say:`Let go to install ${esc(c.n)}`,a:{t:'install',u}};
}
const oneSheet = s => `<h2>${s.title}</h2>${s.list[0].u!=null?`<div class="opts grid">${s.list.map((x,i)=>optCard(x.u,`data-act="one" data-i="${i}"`).replace(/<small>.*?<\/small>/,'').replace('</button>',`<small>${x.s||whereWords(x.u)}</small></button>`)).join('')}</div>`:`<div class="stack">${s.list.map((x,i)=>`<button class="btn main" data-act="one" data-i="${i}">${x.t}</button>`).join('')}</div>`}`;
const openOne = i => openSheet({k:'one',title:i.title,list:i.list,live:1});

// ---------- acting it out: one move, effect by effect, in the order the rules made them ----------
async function showG({from:a,to:b,local},t){
  const ok=()=>{ if(t!==tok) throw FL; }, w=async ms=>{ await sleep(ms*pace()); ok(); }, an=async(p,ms)=>{ await Promise.race([Promise.resolve(p),sleep(ms+500)]); ok(); }, D=ms=>ms*pace();
  const F=b.fx||[], has=k=>F.some(f=>f.k===k), a1=E.actor(a), b1=E.actor(b), stop=shared()&&prefs.hide&&prefs.gate&&b.phase==='play'&&b1&&a1!==b1;   // the device changes hands: keep the next player's cards off the screen
  const mine=seatOf(a)==='B'&&!isTable(), G2=nm('B'), lines=b.log.filter(l=>l.v===b.v&&!/^starts /.test(l.t));
  let k=a.run?a.run.k:null, key=k!=null?lk(a,k):null, p=a.run?a.run.pos-1:0, n=0, paid=0, blocked=false;
  const srv=()=>E.srvName(a,k), mv=(q,at,tx,s)=>{ ui.moving={k,p:q,at,t:tx,s}; if(V!==a&&V!==b) V=a; render(); }, block=async s=>{ if(blocked) return; blocked=true; await w(240); WORLD.fx.blocked(); snd('blocked'); splash('Blocked',s,'#ff4d4d'); await w(900); };
  const seen=u=>{ delete last.show; $('#show').classList.remove('in'); put('show',bigCard(u,true)); void $('#show').offsetWidth; $('#show').classList.add('in'); snd('reveal'); };
  if(!local && (k==null || a.pend[0]&&!['jack','enc'].includes(a.pend[0].k)) && lines.length) setCap(lines.filter(l=>!/^(accesses|breaks into|slips|runs on)/.test(l.t)).slice(0,2).map(said).join(' ')||'',true);
  if(k==null && !has('run')){ const pl=F.find(f=>f.k==='play'); if(pl) await playCard(pl.u,local,w); if(stop) V=a; else draw(b); syncWorld(b); if(stop){ snd('turn_theirs'); return; } }
  for(let i=0;i<F.length;i++){ const f=F[i], nx=F[i+1]||{}, run=k!=null;
    switch(f.k){
      case 'play': if(has('run')) await playCard(f.u,local,w); break;
      case 'run': k=f.srv; key=lk(a,k); p=(E.iceOf(a,k)||[]).length-1; ui.peek=false; snd('run_start'); hap('medium'); SFX.music('run'); SFX.tension(.25); mv(p,'gap',mine?`Running on ${srv()}`:`${G2} runs on ${srv()}`); go(key,'start',0,D(300)); await w(260); break;
      case 'near': { p=f.p; const I=(E.iceOf(a,k)||[])[p]; if(!I) break; let rz=false; for(let j=i+1;j<F.length&&!['slip','sub','door','near'].includes(F[j].k);j++) if(F[j].k==='rez'&&F[j].u===I.u) rz=true;
        mv(p,'enc',I.rez||rz||!mine?(mine?'Closing in':`${G2} closes in`):'Something ahead',''); SFX.tension(.35+.12*(E.iceOf(a,k).length-p)); snd('approach'); await an(go(key,'enc',p,D(850)),D(850)); break; }
      case 'rez': { const c=cardOf(f.u); syncWorld(b); WORLD.fx.rez(f.u);
        if(run){ hap('heavy'); snd(c.k==='fw'?'gate_'+c.t:'rez'); mv(c.k==='fw'?p:-1,c.k==='fw'?'enc':'in',`${esc(c.n)} wakes up`,`${paid?`The Syndicate pays ${cr(paid)}. `:''}${c.k==='fw'?`${FWT[c.t]}, strength ${E.strOf(b.run?b:a,f.u)}.`:esc(c.d||'')}`); await w(c.k==='fw'?850:1100); tip('rez'); } else { snd('rez'); hap('medium'); await w(local?0:500); } break; }
      case 'derez': syncWorld(b); snd('slip'); floatAt('#rival','Back to sleep','#7fe3ff'); await w(300); break;
      case 'slip': snd('slip'); mv(p,'enc','Dormant',`${mine?'You slip':G2+' slips'} past a sleeping firewall.`); await w(420); await an(go(key,'gap',p,D(700)),D(700)); tip('slip'); break;
      case 'brk': case 'cut': { const m=f.k==='cut'?1<<f.i:f.m; for(let q=0,z=0;q<5;q++) if(m&(1<<q)){ const el=document.querySelector(`.srt[data-i="${q}"]`); if(el) el.classList.add('cut','snap'); WORLD.fx.cut(f.u,q); snd('cut',{step:z++}); hap('light'); await w(210); } break; }
      case 'weak': snd('gate_lock'); floatAt('.srts','−1 strength','#7fe3ff'); await w(200); break;
      case 'sub': { const s=cardOf(f.u).subs[f.i], el=document.querySelector(`.srt[data-i="${f.i}"]`); if(el) el.classList.add('fired'); WORLD.fx.fire(f.u,s[0]); snd('fire'); hap('heavy'); if(s[0]==='end') await block(esc(cardOf(f.u).n)+' ends the run'); else await w(420); break; }
      case 'stop': await block('The run ends here'); break;
      case 'pass': WORLD.fx.pass(f.u); snd('pass'); mv(f.p,'gap',mine?'Through':`${G2} gets through`,''); await w(330); await an(go(key,'gap',f.p,D(620)),D(620)); break;
      case 'door': mv(-1,'in',mine?`Into ${srv()}`:`${G2} is at the door`,''); await an(go(key,'in',0,D(900)),D(900)); break;
      case 'success': WORLD.fx.breach(key); snd('breach'); hap('ok'); SFX.tension(.9); mv(-1,'in','Inside',has('access')?'':'Nothing here to take.'); await w(520); break;
      case 'access': if(b.run&&b.pend[0]&&b.pend[0].k==='acc'&&!F.slice(i+1).some(x=>x.k==='access'||x.k==='trap')){ if(stop) break; ui.moving=null; V=b; delete last.show; $('#show').classList.remove('in'); render(); void $('#show').offsetWidth; $('#show').classList.add('in'); snd('reveal'); if(!local) await w(700); } else if(!(a.A.deck.includes(f.u)&&!sees('B'))){ seen(f.u); await w(650); } break;
      case 'trap': WORLD.fx.trap(key); snd('trap'); splash('Trap!',esc((F.slice(0,i).reverse().find(x=>x.k==='access')||{}).u!=null?cardOf(F.slice(0,i).reverse().find(x=>x.k==='access').u).n:''),'#ff4d4d'); await w(700); tip('trap'); break;
      case 'steal': { const c=cardOf(f.u); if(a.A.deck.includes(f.u)&&!sees('B')){ seen(f.u); await w(650); } WORLD.fx.steal(key); snd('steal'); hap('ok'); takeCard('#pts-B'); bump($('#pts-B')); await w(380); splash('Stolen',`${esc(c.n)}, +${E.plural(c.pts,'point')}`,'#7fe3ff'); await w(1050); tip('steal'); break; }
      case 'trasha': if(a.A.deck.includes(f.u)&&!sees('B')){ seen(f.u); await w(650); } WORLD.fx.trash(key); snd('trash'); hap('medium'); takeCard(null); await w(480); break;
      case 'leave': snd('leave'); break;
      case 'runend': if(!f.ok&&!blocked) snd('jackout'); ui.moving=null; k=null; if(!local) await w(260);
        if(stop){ V=Object.assign({},b,{run:null,pend:[],cur:a1,clicks:0}); render(); } else draw(b); syncWorld(b); goBoard(D(850)); await w(local&&!stop?250:700); break;
      case 'install': syncWorld(b); if(f.who==='A'){ snd('install_a'); hap('medium'); tip('install'); if(run) await w(500); } else { snd('install_b'); hap('medium'); const el=document.querySelector(`[data-rig="${f.u}"]`); if(el){ el.scrollIntoView({block:'nearest',inline:'end'}); bump(el); } } await w(local?0:350); break;
      case 'adv': { const st=a.sites[f.site], q=st&&'s'+st.no; WORLD.fx.advance(q); snd('advance',{step:st&&st.root?st.root.prog:0}); hap('medium'); await w(local?120:450); break; }
      case 'advi': WORLD.fx.advance(lk(b,f.srv)); snd('advance',{step:0}); hap('medium'); await w(local?120:450); break;
      case 'score': { const c=cardOf(f.u); WORLD.fx.score('s'+f.site); snd('score'); hap('ok'); splash('Scored',`${esc(c.n)}, +${E.plural(c.pts,'point')}`,'#ffae3b'); bump($('#pts-A')); tip('score'); await w(local?300:1100); break; }
      case 'arm': if(local) snd('arm'); break;
      case 'tag': snd('tag'); hap('bad'); floatAt('#strip-B',`+${E.plural(f.n,'tag')}`,'#ff9d8f'); tip('tag'); await w(local?250:600); break;
      case 'untag': snd('untag'); floatAt('#strip-B','Tag gone','#7be0a3'); break;
      case 'dmg': hurt(f); await w(700); break;
      case 'core': floatAt('#strip-B',`Hand limit now ${Math.max(0,E.handMax(b,'B'))}`,'#ff9d8f'); hap('bad'); tip('core'); await w(500); break;
      case 'trashc': case 'trashp': snd('trash'); hap('medium'); floatAt('#strip-B','Lost '+cardOf(f.u).n,'#ff9d8f'); await w(local?200:600); break;
      case 'purge': snd('untag'); floatAt('#strip-B','Counters cleared','#7be0a3'); await w(300); break;
      case 'swap': syncWorld(b); snd('install_a'); await w(500); break;
      case 'redraw': snd('draw'); break;
      case 'cred': paid=f.who==='A'&&f.d<0?-f.d:0; if(f.d>0) snd('credit',{step:n,delay:n*.07}); else if(!run&&!has('play')&&!has('install')) snd('spend'); floatAt('#cred-'+f.who,(f.d>0?'+':'−')+Math.abs(f.d),f.d>0?'#ffe2ad':'#ff9d8f',n++*110); break;
      case 'draw': snd('draw',{delay:n*.07}); if(f.who!==viewSeat()||isTable()) floatAt('#hand-'+f.who,'+1 card','#f2ece2',n*60); n++; break;
      case 'disc': snd('drop'); break;
      case 'win': await finale(b,w); return;
    } }
  if(k!=null){ if(stop) return; const wasAcc=!ui.moving&&V===b; ui.moving=null; if(!wasAcc) draw(b); if(!local) await w(wasAcc?0:450); return; }
  if(stop) return;
  if(has('turn')&&a.turn!==b.turn) turnBanner(a,b,local); if(!local) await w(F.length?620:350);
  if(has('turn')&&b.log.some(l=>l.v===b.v&&/takes \d+ credits? from/.test(l.t))) tip('income');
}
const TIPG={core:['Lasting damage','It costs a card like any damage, and the Ghost can hold 1 card less at the end of every turn from now on.'],tag:['Tagged','While the Ghost is tagged, the Syndicate can trash their contacts, and some of their cards hit harder. The Ghost pays 1 action and 2 credits to lose a tag.'],trap:['It was a trap','An Urtica Cipher in a site deals 2 damage, plus 1 for each advance on it.'],
  rez:['It woke up','The Syndicate paid as the Ghost arrived. From now on everyone can see what it is.']};

// ---------- the rules, for these cards ----------
const NETE=[['Lasting damage','Core damage'],['Projects you score yourself, with counters','Dividends']];
const NETW=[['Syndicate','Corp'],['Ghost','Runner'],['Action','Click'],['Research','R&D'],['Boardroom','HQ'],['Archive','Archives'],['Site','Remote server'],['Project','Agenda'],['Firewall','Ice'],['Wall, Lock, Hunter','Barrier, Code gate, Sentry'],['Line','Subroutine'],['Breaker','Icebreaker'],['Activate, armed','Rez'],['Gear','Hardware'],['Contact','Resource'],['Boardroom hand, Ghost’s hand','HQ, grip'],['Ghost’s deck and discards','Stack and heap'],['Tag, damage','Tag, net and meat damage'],['Clearing viruses','Purging']];
function rulesG(set){
  const ul=a=>`<ul class="lines">${a.map(x=>`<li>${x}</li>`).join('')}</ul>`, win=SG.winAt({set}), el=isE(set), full=el||set.includes('b')||set.includes('m'), pile=l=>`<div class="piles">${l.map(([id,n])=>smallCard(E.UID.indexOf(id),{act:'cardref'}).replace('</button>',n>1?`<span class="cnum">×${n}</span></button>`:'</button>')).join('')}</div>`, piles=(s,g)=>pile(SG.LISTS[s][g]);
  const deck=s=>el?SG.DECKS[s].map(d=>`<h3>${esc(d.n)}</h3><p class="dimt">${esc(d.how)} ${d.us.length} cards.</p>${whoCard(d.who,`data-act="cardref" data-who="${d.who}"`)}${pile(d.list)}`).join(''):`<h3>Starter deck</h3>${piles(s,'s')}<h3>Booster pack${set.includes('b')?'':', switched off'}</h3>${piles(s,'b')}<h3>The rest of the set${set.includes('m')?'':', switched off'}</h3>${piles(s,'m')}<h3>Characters${set.includes('c')?'':', switched off'}</h3>${Object.keys(SG.WHO).filter(i=>SG.WHO[i].s===s&&!SG.WHO[i].e).map(i=>whoCard(i,`data-act="cardref" data-who="${i}"`)).join('')}`;
  return jumpBar()+LK(`<h2 id="r-top">How to play</h2><p>One of you is the <b>Syndicate</b>, guarding secret projects. The other is the <b>Ghost</b>, breaking in to steal them. ${el?'These are ready-made decks from System Gateway and Elevation.':'These are the System Gateway decks.'}</p>${whichRules(set)}
  <details open><summary>Winning</summary>${ul([`First to <b>${win} points</b>. The Syndicate scores projects, the Ghost steals them.`,'The Syndicate also wins if the Ghost takes more damage than they have cards in hand.','The Ghost also wins if the Syndicate has to draw from an empty Research.'])}</details>
  <details><summary>Before you start</summary>${ul([...(el?['Each of you picks a deck, the Syndicate first. A character with a power of their own comes with it.']:set.includes('c')?['Each of you picks a character, the Syndicate first.']:[]),'Both start with 5 credits and 5 cards. Each of you may swap your opening hand for a new one, once.'])}</details>
  <details><summary>The Syndicate’s turn</summary>${ul(['A free card, then <b>3 actions</b>.','An action can be: 1 credit, draw a card, install a card, play an operation, use a card that says 1 action, or advance a card (1 credit more).','Projects and assets go in <b>sites</b>, face-down, one per site, up to 5 sites.','<b>Upgrades</b> go in any server, as many as you like, next to what’s already there.','<b>Firewalls</b> go in front of any server. Installing one costs 1 credit for each firewall already there.','Activating a card costs credits but no action. An armed card wakes up by itself: a firewall or upgrade when the Ghost gets to it, an asset at the start of your turn. You can also activate assets and upgrades yourself during your turn.','A project scores the moment it has all its advances.'+(el?' {ingatan} and {bank} wait until you say so.':''),...(full?['3 actions together clear every virus counter.']:[])])}</details>
  <details><summary>The Ghost’s turn</summary>${ul(['<b>4 actions</b>, no free card.','An action can be: 1 credit, draw a card, install a program, gear or contact, play an event, use a card that needs an action, run on a server'+(full?', or lose a tag (2 credits more).':'.'),'Programs use memory. You have 4, and some gear adds more. If a new program doesn’t fit, you choose what to trash until it fits.',...(full?['A second console replaces the first.']:[])])}</details>
  <details><summary>A run, step by step</summary><ol class="lines"><li>Pick a server: <b>Research</b> (the deck), the <b>Boardroom</b> (the hand), the <b>Archive</b> (the discard pile) or a <b>site</b>.</li><li>Meet its firewalls one at a time, outermost first. A sleeping one wakes up if it’s armed and the Syndicate can pay. If not, you walk past.</li><li>Cut its lines with the right breaker: pay to match its strength, then pay for the lines. Lines you don’t cut fire, top to bottom.</li><li>After each firewall, keep going or jack out.</li><li>Upgrades in the server wake up as you reach it.</li><li>Inside, you see the card, and any upgrades there. Projects are stolen. Assets and upgrades can be trashed for a price.</li></ol></details>
  <details><summary>Tags, damage and the Archive</summary>${ul(['A <b>tag</b> means the Syndicate knows where the Ghost is. They can trash contacts (1 action, 2 credits), and some cards need a tagged Ghost.','<b>Damage</b> throws away random cards from the Ghost’s hand.','What the Ghost finds in Research is for their eyes only, unless they steal or trash it.','Cards the Syndicate throws away go to the Archive <b>face-down</b>. A successful run there turns them all up.','An <b>{urtica}</b> can be advanced like a project. Finding it in a site deals 2 damage, plus 1 for each advance.'])}</details>
  <details><summary>End of a turn</summary>${ul(['Discard down to 5 cards. '+(el||/[bmc]/.test(set)?'A few cards let you hold more.':'Superconducting Hub lets the Syndicate hold more.')])}</details>`)+guideHTML(set)+`
  <h2 class="gh2" id="r-cards">The cards</h2><p class="dimt">Tap a card to read how it works and when to use it.</p>
  <details><summary>Syndicate cards</summary>${deck('A')}</details><details><summary>Ghost cards</summary>${deck('B')}</details>
  <h2 class="gh2" id="r-look">More</h2>
  <details><summary>If you know Netrunner</summary><p class="dimt">The same things, by their other names:</p><div class="nw">${(el?[...NETW,...NETE]:NETW).map(([a,b])=>`<span>${a}</span><span>${esc(b)}</span>`).join('')}</div><p class="dimt" style="margin-top:10px">A few things work differently here. You can use one breaker, once, at each firewall. You arm a card ahead of time and it wakes up by itself, so nobody has to stop a run to decide. Projects score by themselves once they’re fully advanced. And there are at most 5 sites.</p></details>
  <details><summary>About these cards</summary><p class="dimt">The card names and what the cards do come from System Gateway${el?' and Elevation':''} by Null Signal Games.${el?' So do the deck lists, which they publish for new players; the deck names are ours.':''} The wording and every picture here are this game’s own. This is an unofficial fan project: Null Signal Games didn’t make, check or approve it. A few steps are simplified to suit a phone, so the printed rules are the real ones.</p></details>`;
}

// ---------- everything you can tap in these games ----------
const DOG={
  cards:()=>{ if(!prefs.seen.elev){ prefs.seen=Object.assign({},prefs.seen,{cards:1,elev:1}); savePrefs(); } openSheet({k:'cards',back:ui.sheet}); }, cardset:d=>{ prefs.el=d.k==='e'; if(!prefs.el) prefs.gw=!!d.k; savePrefs(); snd('tap'); if(ui.home) render(); else renderLayer(); },
  cardexp:d=>{ const e=new Set((prefs.exp||'').split('')); if(e.has(d.k)) e.delete(d.k); else e.add(d.k); prefs.exp=['b','m','c'].filter(x=>e.has(x)).join(''); savePrefs(); snd('tap'); if(ui.home) render(); else renderLayer(); },
  playarch:d=>{ ui.sheet=null; act({t:'op',u:+d.u}); },
  pickc:d=>{ ui.pick={v:V.v,i:+d.i}; snd('pick'); const o=$('.opts'), x=o&&o.scrollLeft; render(); const n=$('.opts'); if(n) n.scrollLeft=x||0; },
  pick:d=>{ if(d.i==='') return; ui.pick=null; act({t:'pick',i:+d.i}); },
  cutby:d=>{ const u=d.u!=null?+d.u:null, I=E.iceOf(V,V.run.k)[V.run.pos-1], n=cardOf(I.u).subs.length, left=[...Array(n).keys()].filter(i=>!(V.run.cut&(1<<i))); if(ui.cutBy&&ui.cutBy.u===u){ ui.cutBy=null; render(); return; } if(left.length===1){ act(u==null?{t:'cut',i:left[0]}:{t:'cut',i:left[0],u}); return; } ui.cutBy={v:V.v,u}; snd('pick'); render(); },
  douse:d=>{ const u=+d.u; ui.sheet=null; const L=leg().filter(a=>a.t==='use'&&a.u===u); if(!L.length) return; if(L[0].k==null){ act(L[0]); return; } const p=runPlace(null,L.map(a=>a.k)); openPlace(Object.assign(p,{act:'douseon',u,say:`<b>${esc(cardOf(u).n)}</b>: which server?`})); },
  douseon:d=>act({t:'use',u:+d.u,k:d.k}), one:d=>{ const s=ui.sheet, x=s&&s.list&&s.list[+d.i]; closeSheet(true); if(x) act(x.a); }, askpurge:()=>{ if(deepOn()&&main()){ DODEEP.why({a:'purge'}); return; } ui.pending=()=>act({t:'purge'}); openSheet({k:'confirm',title:'Clear every virus?',text:`This takes 3 actions. All ${V.B.rig.reduce((n,x)=>n+x.vir,0)} virus counters go; the programs stay.`,ok:'Spend 3 actions',live:1}); }};
