// ===== "Explain everything", a switch in the settings, on unless somebody turns it off: what an action does, and every step of a run as it happens.
// It costs no extra touches: an action happens at once and a line over the board says what it did. Reading about one first is what "What can I do?" is for.
// It only explains. The buttons are the ones that are there anyway, and nothing here ends up in a move, so it doesn't matter what the other device has set.
// All of it is worked out from V, for the side that is looking: whoever isn't choosing gets no more than the panel already tells them.
// {id} in a text is a card you can touch (LK in guide.js). tests/deep.py plays every kind of move and question past these texts. =====
const deepOn = () => !!(prefs.explain && G && V && !G.lesson && !isTable() && !ui.theirs && !ui.home);
const one1 = s => s[0].toUpperCase()+s.slice(1), dots = s => /[.!?]$/.test(s)?s:s+'.', dlist = l => `<ul class="lines">${l.filter(Boolean).map(x=>`<li>${x}</li>`).join('')}</ul>`;
const holdNow = () => V.B.hand.length;
// what damage would do to the Ghost right now
function dmgWhy(n,you){ const h=holdNow(), s=!V.set&&E.rigHas(V,'suit')&&!V.flags.suit, m=Math.max(0,n-(s?1:0)), who=you?'you':'the Ghost', have=you?`You hold ${E.plural(h,'card')}`:`The Ghost holds ${E.plural(h,'card')}`;
  return `${s?'{suit} takes 1 off. ':''}${!m?'So nothing is lost.':m>h?`${have}, so ${E.plural(m,'damage').replace('damages','damage')} would be more than that: ${you?'you’d lose the game':'the Syndicate would win'}.`:`${have}. ${m===1?'One':m} would go, picked at random, and ${h-m} would be left.`}`; }

// ---------- the actions ----------
const handWhy = (n,max) => n>max?`That’s ${n-max} more than you can keep: at the end of your turn you throw cards away until you hold ${max}.`:`You can keep up to ${max} at the end of your turn.`;
const lastOne = n => n>0?`You’ll have ${E.plural(n,'action')} left.`:'It’s your last action, so your turn ends after it.';
const WHYT = {credit:'Take 1 credit',draw:'Draw a card',untag:'Lose a tag',run:'Run on a server',adv:'Advance a card',purge:'Clear every virus',end:'End your turn'};
const WHYI = {credit:'cred',draw:'deck',untag:'tag',run:'run',adv:'adv',purge:'virus',end:'again'};
// one line each, for the list of everything you can do
const WHYS = {credit:()=>'1 action, 1 credit. It always works.',draw:w=>w==='A'?'1 action for the top card of Research.':'1 action for the top card of your deck.',untag:()=>'1 action and 2 credits to shake them off.',run:()=>'1 action. Break in, look inside, steal what’s worth points.',adv:()=>'1 action and 1 credit. This is how projects score.',purge:()=>'3 actions. Every virus counter goes.',end:()=>'The other side is next.'};
const actList = () => { const L=leg(), has=t=>L.some(a=>a.t===t), A=V.cur==='A'; return ['credit','draw',...(A?['adv',...(has('purge')?['purge']:[])]:['run',...(V.B.tags?['untag']:[])]),'end']; };
// {p: what it does, now: the numbers at this moment, no: why it can't be done, go: the button that does it}
function actWhy(a,k){
  const w=V.cur, A=w==='A', p=V[w], L=leg(), has=t=>L.some(x=>x.t===t), n=V.clicks, max=E.handMax(V,w), g=!!V.set, D=(x,t,s)=>({act:'do',x:`data-a="${x}"`,t,s});
  switch(a){
    case 'credit': return {p:['Credits pay for almost everything: cards, waking firewalls up, getting through them. This is the slow and safe way to get one.',A?'Keep some at the end of your turn. An armed firewall only wakes up if you can pay for it when the Ghost gets there.':'Count what a run will cost before you start. On the way you can only spend what you have.'],now:[`You have ${cr(p.cred)}, so this makes ${p.cred+1}.`,lastOne(n-1)],go:D('credit','Take 1 credit')};
    case 'draw': { const two=!A&&g&&E.rigHas(V,'plastic')&&!V.flags.dr, h=p.hand.length+(two?2:1);
      return {p:[`${two?'With {plastic}, your first draw each turn brings 2 cards':`The top card of ${A?'Research, your deck,':'your deck'} goes into your hand`}. Only you see it.`,A?'You also get a free card at the start of every turn, so you don’t have to draw to keep going. But if you must draw and Research is empty, the Ghost wins.':'You get no free card at the start of a turn. And your hand is what keeps you alive: damage throws cards out of it, and more damage than cards loses you the game.','Once you’ve seen a new card, the draw can’t be taken back.'],
        now:[`You hold ${E.plural(p.hand.length,'card')}, so this makes ${h}. ${handWhy(h,max)}`,`${E.plural(p.deck.length,'card')} left in ${A?'Research':'your deck'}. ${lastOne(n-1)}`],no:has('draw')?'':`There’s nothing left in ${A?'Research':'your deck'}.`,go:D('draw','Draw a card')}; }
    case 'untag': return {p:[`A tag means the Syndicate knows where you are. While you have one they can trash your contacts, for 1 action and 2 credits each${g?', and some of their cards hit harder':', and play {kill}'}.`,'Losing one takes 1 action and 2 credits. Tags don’t go away by themselves.'],now:[`You have ${E.plural(V.B.tags,'tag')} and ${cr(p.cred)}.`,lastOne(n-1)],no:has('untag')?'':'You need 2 credits.',go:D('untag','Lose 1 tag','1 action and 2 credits')};
    case 'run': return k==null?{p:['This is how you win. You pick a server, get past the firewalls in front of it, and look inside. Any project you see there is yours, with its points.','A run costs 1 action, however far you get. You meet the firewalls one at a time, the outermost first. After each one you can go on or leave.','A face-down firewall is a risk: if it’s armed and they can pay, it wakes up in front of you.'],now:[`You have ${cr(E.avail(V))} to spend on the way, and ${E.plural(holdNow(),'card')} in hand to take damage with.`,lastOne(n-1)],no:has('run')?'':'You can’t run right now.',go:{act:'runpick',x:'',t:'Pick a server'}}:runWhy(k,n);
    case 'adv': { const l=L.filter(x=>x.t==='adv'), at=x=>x.p==null||x.p==='r'?(E.site(V,x.s)||{}).root:E.iceOf(V,x.s)[+x.p];
      return {p:['You put 1 advance on a card on the table. It costs 1 action and 1 credit. When a project has all the advances it needs, it scores and you get its points.','The Ghost sees how many advances a card has, not what it is. Two or three of them say that something is about to happen, so guard it well, or finish it before they can get there.'],
        now:[...l.map(x=>{ const o=at(x), c=cardOf(o.u), m=o.prog||0, S1=E.srvName(V,x.s); return `<b>${esc(c.n)}</b>, ${S1}: ${c.k==='project'?`${m} of ${c.req} now. ${m+1<c.req?`${E.plural(c.req-m-1,'more advance')} after this one.`:V.flags.nos?'It has enough, but no other project can score this turn.':c.div?'It has enough. This kind waits until you say so, and more advances give it counters.':`This one scores it: ${E.plural(c.pts,'point')}.`}`:`${m} now. It isn’t a project, so it won’t score. ${c.k==='fw'?'Advances make this firewall better.':'It gets stronger, and it looks like a project.'}`}`; }),lastOne(n-1)],
        no:l.length?'':V.A.cred<1?'You need 1 credit.':'There’s nothing on the table you can advance. Install a project first: drag it from your hand to a site.',go:{act:'advpick',x:'',t:l.length>1?'Pick a card':'Advance it',s:'1 action and 1 credit'}}; }
    case 'purge': { const v=V.B.rig.reduce((s,x)=>s+(x.vir||0),0); return {p:['The Ghost’s viruses collect counters, and get better with each one. This takes away all of them at once. The programs stay, and start again from nothing.','It takes 3 actions, so usually a whole turn.'],now:[`There ${v===1?'is 1 counter':`are ${v} counters`} out there.`,lastOne(n-3)],no:has('purge')?'':'You need 3 actions.',go:{act:'dopurge',x:'',t:'Clear them',s:'3 actions'}}; }
    case 'end': { const over=p.hand.length-max, o=nm(opp(w)), arm=A?E.servers(V).flatMap(q=>(E.iceOf(V,q)||[]).filter(I=>!I.rez&&I.arm).map(I=>cardOf(I.u).rez)):[], sum=arm.reduce((x,y)=>x+y,0);
      return {p:[`${o} plays next. Actions you haven’t used are gone.`,A?'While they play, your firewalls work by themselves: an armed one wakes up when the Ghost gets to it, if you can pay for it then.':'While they play, you can’t do anything. What protects you is the cards in your hand.'],
        now:[n?`You still have ${E.plural(n,'action')}. Even 1 credit is better than nothing.`:'',over>0?`You hold ${p.hand.length} and can keep ${max}, so you’ll throw away ${over}.`:`You hold ${E.plural(p.hand.length,'card')}, and can keep ${max}.`,A&&arm.length?`${E.plural(arm.length,'armed firewall')}. ${arm.length>1?`Waking all of them takes ${cr(sum)}`:`It takes ${cr(sum)} to wake up`}, and you have ${p.cred}.`:'',A&&!arm.length&&V.sites.some(s=>s.root)?'None of your firewalls is asleep and armed.':'',!A&&V.B.tags?`You have ${E.plural(V.B.tags,'tag')}. They can use that against you now.`:''],go:{act:'endsure',x:'',t:'End turn'}}; }
  }
  throw new Error('nothing says what this does: '+a);
}
// a run on this server, before it starts: what's inside, what stands in the way, what it could cost
function insideWhy(k){
  const st=E.site(V,k), r=st&&st.root, ups=E.upsOf(V,k), g=!!V.set, n=V.A.arch.length;
  const base=k==='R'?`Research is the Syndicate’s deck, ${E.plural(V.A.deck.length,'card')}. If you get in, you see the top card.${g?' They don’t find out which one it was, unless you steal it or trash it.':''}`
    :k==='H'?(V.A.hand.length?`The Boardroom is the Syndicate’s hand, ${E.plural(V.A.hand.length,'card')}. If you get in, you see one of them, picked at random.`:'The Boardroom is the Syndicate’s hand, and it’s empty right now.')
    :k==='X'?(n?`The Archive is where the Syndicate’s used cards lie, ${n} right now. ${g?'If you get in, the face-down ones are turned up, and every project among them is yours.':'If you get in, you go through all of them, and every project among them is yours.'}`:'The Archive is empty right now.')
    :r?(r.rez?`<b>${esc(cardOf(r.u).n)}</b> is in there, active. If you get in you can pay to trash it.`:`There’s a face-down card in it${r.prog?`, advanced ${r.prog===1?'once':r.prog+' times'}`:''}. It can be a project, something useful to them, or a trap.${r.prog?' Advances can mean a project that’s nearly done, or a trap that hits harder.':''}`):ups.length?'':'There’s nothing in this site right now.';
  return base+(ups.length&&(r||!st)?` ${E.plural(ups.length,st?'more card':'card')} ${ups.length===1?'was':'were'} added to it. ${ups.length===1?'It':'They'} can wake up when you get there.`:ups.length?` ${E.plural(ups.length,'face-down card')} in there.`:'');
}
function wallWhy(q,i,m){ const pos=m===1?'':i===0?', outermost':i===m-1?', innermost':''; return !q.c?`<b>Face-down</b>${pos}: nobody has paid for it yet. It wakes up if it’s armed and they can afford it.`:`<b>${esc(q.c.n)}</b>${pos}: ${q.cost!=null?`${cr(q.cost)} to cut every line.`:q.ends?`you have nothing that breaks a ${FWT[q.c.t]}, and it can end the run.`:`you have nothing that breaks a ${FWT[q.c.t]}, so its lines will happen. None of them ends the run by itself.`}`; }
function runWhy(k,n){
  const i=pathInfo(k), S1=E.srvName(V,k), have=E.avail(V);
  return {t:`Run on ${S1}`,p:[insideWhy(k),i.n?'':'No firewall in front of it: you walk straight in.'],list:i.list.map((q,j)=>wallWhy(q,j,i.n)),lt:i.n?`${E.plural(i.n,'firewall')} in the way`:'',
    now:[i.known?`The firewalls you know cost ${cr(i.known)} to get through, and you have ${have}.`:`You have ${cr(have)} to spend on the way.`,`You hold ${E.plural(holdNow(),'card')}. Damage takes cards from your hand, and more damage than cards loses you the game.`,`They have ${cr(V.A.cred)} to wake things up with.`,lastOne(n-1)],go:{act:'dorun',x:`data-k="${k}"`,t:`Run on ${S1}`,s:'1 action'}};
}
// what's in front of a server and behind it, in a line: while the wire is being pulled over it
function runLine(k){
  const i=pathInfo(k), st=E.site(V,k), r=st&&st.root, known=i.n-i.unknown, have=E.avail(V);
  const none=i.list.filter(q=>q.c&&q.cost==null).length, other=i.unknown?(known===1?'the other one':'the others'):known===1?'it':'them';      // none: awake, and nothing in the rig breaks it
  const way=!i.n?'No firewall: you walk straight in.':`${E.plural(i.n,'firewall')}${i.unknown?`, ${i.unknown===i.n?(i.n===1?'face-down':'all face-down'):i.unknown+' face-down'}`:''}.${none?` You have nothing that breaks ${none===known?other:none===1?'one of them':none+' of them'}${i.blocked?', and that can end the run':`, so ${none===1?'its':'their'} lines will happen`}.`:known?` ${i.known?`Getting past ${other} costs ${cr(i.known)}, and you have ${have}.`:`Getting past ${other} costs nothing.`}`:''}`;
  const inside={R:'Inside: the top card of their deck.',H:'Inside: a random card from their hand.',X:`Inside: all ${E.plural(V.A.arch.length,'used card')}.`}[k]||(r?(r.rez?`Inside: ${esc(cardOf(r.u).n)}.`:`Inside: a face-down card${r.prog?`, advanced ${r.prog===1?'once':r.prog+' times'}`:''}.`):E.upsOf(V,k).length?'':'Nothing is inside.');
  return `<b>${E.srvName(V,k)}</b> <small>${way} ${inside}</small>`;
}
const ifRun = k => { const y=runWhy(k,V.clicks); return `<h3>If you run here</h3>${LK(dlist([...y.list,...y.now]))}`; };
// the one who just did it reads what it did, until their next move
let didT=0;
function didWhy(m,a,b){
  const w=a.cur, A=w==='A', p=b[w], max=E.handMax(b,w), h=p.hand.length;
  switch(m.t){
    case 'credit': return `You have ${cr(p.cred)} now. ${A?'Keep some: an armed firewall only wakes up if you can pay for it.':'They pay for your cards, and for getting through firewalls.'}`;
    case 'draw': { const n=h-a[w].hand.length; return `${n===1?'The new card is':`${n} new cards are`} in your hand: touch ${n===1?'it':'one'} to read it. You hold ${h}${h>max?`, and at the end of your turn you keep ${max}.`:` and can keep ${max}.`}`; }
    case 'untag': return b.B.tags?`One tag less. You still have ${b.B.tags}.`:'No tags left, so the Syndicate can’t use them against you any more.';
    case 'adv': { if(b.A.pts>a.A.pts) return `That scored it. You have ${b.A.pts} of the ${winPts()} points you need.`;
      const o=m.p==null||m.p==='r'?(E.site(b,m.s)||{}).root:E.iceOf(b,m.s)[+m.p]; if(!o) return ''; const c=cardOf(o.u), n=o.prog||0;
      return `<b>${esc(c.n)}</b> has ${c.k==='project'?`${n} of the ${c.req} advances it needs`:E.plural(n,'advance')}.${o.rez?'':' The Ghost sees how many, but not what card it is.'}`; }
  }
  return '';
}
function didNote(m,a,b){
  clearTimeout(didT); ui.did=null; if(!deepOn()||b.phase!=='play'||b.cur!==a.cur||a.pend.length||b.pend.length) return;
  let t=''; try{ t=didWhy(m,a,b); }catch(e){ console.error(e); } if(!t) return;
  ui.did={v:b.v,t}; didT=setTimeout(()=>{ ui.did=null; if(V&&!ui.home) put('say',sayHTML()); },10000);
}
// End turn asks twice anyway: between the two touches, what ending it now means
function endLine(){ const p=V[V.cur], max=E.handMax(V,V.cur), y=actWhy('end').now; return [y[0],p.hand.length>max?y[1]:'',y[2],y[4]].filter(Boolean).join(' '); }
const didLine = () => !deepOn()||!main()?'':ui.sure===V.v?endLine():ui.did&&V===S&&ui.did.v===V.v?ui.did.t:'';
function whySheet(s){
  const y=actWhy(s.a,s.s), g=y.go, cl=V.cur==='A'?'syn':'gh', to=s.a==='run'&&s.s==null&&!y.no?E.servers(V):[];
  return `<h2>${ic(WHYI[s.a])} ${y.t||WHYT[s.a]}</h2>${LK(y.p.filter(Boolean).map(para).join('')+(y.list&&y.list.length?`<h3>${y.lt}</h3>${dlist(y.list)}`:'')+`<h3>Right now</h3>${dlist(y.now)}`)}
   ${to.length?`<h3>Read about one first</h3><div class="dls">${to.map(k=>`<button class="dl" data-act="why" data-a="run" data-s="${k}">${ic('run')}<span><b>${E.srvName(V,k)}</b>${one1(pathWords(k))}</span></button>`).join('')}</div>`:''}
   <div class="stack two whyb"><button class="btn" data-act="close">${s.back?'Back':'Not now'}</button><button class="btn ${cl}" data-act="${g.act}" ${g.x} ${y.no||!main()?'disabled':''}>${g.t}${y.no||g.s?`<small>${y.no?'not possible now':g.s}</small>`:''}</button></div>${y.no?`<p class="dimt">${y.no}</p>`:''}${s.back?'':'<div class="stack"><button class="btn" data-act="deepall">Everything you can do</button></div>'}`;
}
function deepAll(){
  const w=V.cur, A=w==='A', me=main(), rows=me?actList():[];
  return `<h2>What you can do</h2><p>${me?`It’s your turn, and you have ${E.plural(V.clicks,'action')} left. Touch one to read what it does.`:'It isn’t your turn to act right now.'}</p>
   <div class="dls">${rows.map(a=>`<button class="dl" data-act="why" data-a="${a}">${ic(WHYI[a])}<span><b>${WHYT[a]}</b>${WHYS[a](w)}</span></button>`).join('')}</div>
   ${me?`<h3>With cards</h3>${dlist([A?'Touch a card in your hand to read it and see what it costs. Projects and assets go in a site, firewalls in front of a server, operations just happen.':'Touch a card in your hand to read it and see what it costs. Programs, gear and contacts stay on the table, events just happen.','Or drag it from your hand to where it should go.',A?'Touch your own cards on the table to wake them up, or to arm a firewall. That takes no action.':'Touch anything on the table to read it. Face-down cards only show where they are.'])}`:''}
   <div class="stack"><button class="btn" data-act="log">What happened so far</button><button class="btn" data-act="deepoff">Stop explaining</button></div>`;
}
// what playing or installing this card means: under its close-up, and while it's being dragged
function cardWhy(c){
  const g=!!V.set;
  return {project:'It goes into a site, face-down. From then on you can advance it, and the Ghost can run on it. If a project or an asset is there already, that one is thrown away.',
    asset:`It goes into a site, face-down. ${c.trap||c.adv&&!g?'It never has to be woken up.':g?'It wakes up by itself when your turn starts, if you can pay then, or whenever you say so on your turn.':'It does nothing until you activate it, on your own turn.'} If something is there already, that one is thrown away.`,
    upg:'It goes into any server, next to what’s there, face-down. It starts armed: it wakes up when it’s needed, if you can pay then.',
    fw:`It goes in front of a server, face-down, outside the firewalls that are there. Each of those makes it 1 credit dearer to install. It starts armed: it wakes up when the Ghost gets to it, if you have ${cr(c.rez)} then.`,
    op:'It happens at once, and then it goes to the Archive.',event:c.run?'It starts a run at once. The card is used up, whatever comes of it.':'It happens at once, and then it’s used up.',
    prog:`It goes into your rig, face-up, and stays. It takes ${c.mem} of your ${E.memMax(V)} memory${c.brk?'. It works by itself: when you meet a firewall it can break, you pay to cut the lines':''}.`,
    gear:'It goes into your rig, face-up, and stays. It takes no memory, and the Syndicate can hardly ever get rid of it.',contact:'It goes into your rig, face-up, and stays. The Syndicate can trash it while you have a tag.'}[c.k];
}
// the buttons under a card on the table, by what they do
const BTNWHY = {
  doarm:'<b>Arm it</b> or <b>put it on hold</b>: free, no action, and the Ghost can’t tell. On hold it stays asleep.',
  dorez:'<b>Activate</b>: you pay now, and everybody sees what it is. No action.',
  doadv:'<b>Advance</b>: 1 action and 1 credit for 1 advance.',
  dorun:'<b>Run</b>: you see what’s in the way before it starts.',
  dotrashc:'<b>Trash it</b>: only while the Ghost has a tag. It costs 1 action and 2 credits.',
  douse:'<b>Use it</b>: it does what the card says. The small words on the button are what you get or what it costs.',
  playarch:'<b>Play it again</b>: this one works from the Archive too, as your first action.',
  askpurge:'<b>Clear every virus</b>: 3 actions, and every virus counter on the table is gone.'};
function boardWhy(b){ const l=[...new Set([...b.matchAll(/data-act="(\w*)"/g)].map(m=>m[1]||(/>Advance</.test(b)?'doadv':'')))].filter(Boolean).map(x=>{ if(!BTNWHY[x]) console.error('nothing says what this button does: '+x); return BTNWHY[x]; }).filter(Boolean); return l.length?dlist(l):''; }

// ---------- during a run, and when the game asks something ----------
// what a line does if it isn't cut. you: it's the Ghost reading
function lineWhy(s,you){
  const have=E.avail(V), Y=you?'You':'The Ghost', y=you?'you':'they', h=you?'have':'has';
  switch(s[0]){
    case 'end': return `The run stops here. ${you?'You get nothing out of it, but you lose nothing more either.':'They get nothing out of it.'}`;
    case 'poor': return `${Y} ${h} ${have} now. What’s left after cutting other lines is what counts.`;
    case 'lose': return `${Y} ${h} ${V.B.cred}, so ${Math.min(s[1],V.B.cred)} would go. The run goes on.`;
    case 'tag': return `The run goes on, but the Syndicate knows where ${you?'you are':'they are'}: contacts can be trashed until the tag is gone.`;
    case 'tagpay': return `${you?'You choose':'They choose'}. The run goes on either way.`;
    case 'dmg': return dmgWhy(s[1],you)+' The run goes on.';
    case 'dj': return dmgWhy(s[1],you)+` After it, ${y} may leave.`;
    case 'odd': return dmgWhy(1,you)+' If the card that goes has an odd cost, the run ends too.';
    case 'core': return dmgWhy(s[1],you)+` For the rest of the game ${y} can also keep 1 card less.`;
    case 'gain': return `It doesn’t hurt ${you?'you':'them'}, but it pays for what comes next.`;
    case 'bran': return `It comes from their hand or the Archive, and it’s the next one ${you?'you':'they'} meet. It still has to be woken up.`;
    case 'ant': return `The Syndicate picks one of ${you?'your':'the Ghost’s'} installed cards, and it’s gone.`;
    case 'ani': case 'inst': return 'They put a card on the table in the middle of the run. The run goes on.';
    case 'lockd': return `${Y} can still go in and look, but can’t steal or trash anything on this run.`;
    case 'bal': return 'The Syndicate picks which of the two.';
    case 'tprog': return `The Syndicate picks one of ${you?'your':'the Ghost’s'} programs. Losing a breaker hurts the most.`;
    case 'padv': return 'It can bring a project closer to scoring. The run goes on.';
    default: return `${you?'Your':'The Ghost’s'} most expensive program goes. The run goes on.`;
  }
}
const HURT = {dmg:1,dj:1,core:1,odd:1};
// damage nobody can get out of, from the lines that would happen: from the top, until one ends the run or lets the Ghost leave
function fireSum(subs,cut){ let d=0; for(let i=0;i<subs.length;i++){ if(cut&(1<<i)) continue; const s=subs[i]; if(s[0]==='end') break; if(HURT[s[0]]) d+=s[1]||1; if(s[0]==='dj') break; } return d-(d&&!V.set&&E.rigHas(V,'suit')&&!V.flags.suit?1:0); }
const strNow = bu => V.set?SG.bStr(V,bu):cardOf(bu).str;
// the sum for cutting n lines with a breaker, as it stands: the rules' own price, taken apart
function sumNow(bu,fu,n){ const strong=E.breakCost(V,bu,fu,0), all=E.breakCost(V,bu,fu,n), from=strNow(bu), to=E.strOf(V,fu);
  return {strong,cut:all-strong,all,from,to,w:`<b>${esc(cardOf(bu).n)}</b> has strength ${from}, the firewall ${to}. ${strong?`Making it strong enough costs ${cr(strong)}`:'That’s enough'}. Cutting ${n===1?'1 line':`${n} lines`} costs ${cr(all-strong)}. Together <b>${all}</b>.`}; }
const QCARD = {mer:'mercia',merP:'mercia',ing:'ingatan',ingP:'ingatan',otb:'bank',otbP:'bank',humI:'humres',humP:'humres',humO:'humres',bumi:'bumi',tprog:'bumi',sca:'scatter',kpi:'kpi',kpiS:'kpi',kpiI:'kpi',kpiP:'kpi',idio:'idio',dro:'drone',drag:'dragon',scr:'scrounge',scrB:'scrounge',magd:'magd',hub:'hub',sam:'sam',serT:'serum',serS:'serum',spin:'spin',hb:'hb',mala:'mala',law:'law',tao:'tao',tao2:'tao',pan:'panto',nbn:'nbn',wild:'wildcat',trail:'trail',fun:'funhouse',tagpay:'funhouse',kar:'karuna',bran:'bran',ant:'ansel',ani:'ansel',anis:'ansel',bal:'ballista',mane:'manegarm',void:'void',voidT:'void',hans:'hansei',sprint:'sprint',favor:'favor',favor2:'favor',clear:'clear',zah:'zah',carn:'carniv'};
const qCard = pd => pd.k==='host'?E.UID[pd.u]:pd.k==='padv'?(pd.src==='Key Performance Indicators'?'kpi':Object.keys(C).find(id=>C[id].n===pd.src)||null):QCARD[pd.k]||null;
// the short text under a question, for the one who answers it
const place3 = 'In front of a server or in a site, it stays there for good. Each firewall that’s already there can make a new one dearer.';
const QWHY = {
  who:()=>'A character has one power, and it works by itself from the first turn to the last. The other side sees who you are.',
  deck:p=>p.who==='A'?'These are complete decks, so you don’t have to build anything. Each one plays differently: the line under the name says how.':'These are complete decks. Each comes with its own breakers and its own way to get money.',
  mull:p=>{ const h=V[p.who].hand.map(cardOf), n=t=>h.filter(c=>c.k===t).length, br=h.filter(c=>c.brk).length; return p.who==='A'?`Good to have at the start: a firewall or two, and a way to get credits. You have ${E.plural(n('fw'),'firewall')} and ${E.plural(n('project'),'project')}. A new hand is 5 other cards, and you must keep it.`:`Good to have at the start: a way to get credits, and a breaker. You have ${E.plural(br,'breaker')}. A new hand is 5 other cards, and you must keep it.`; },
  score:()=>'Scoring gives you the points now, and nobody can take them back. Waiting costs nothing, but while the card lies there the Ghost can still run on it.',
  mer:()=>'You don’t need an action for this. If you don’t want to, Mercia stays where it is.',merP:()=>'Mercia goes along with the firewall and protects that server from now on.',
  ing:()=>'The Archive is open to the Ghost, so a card there isn’t safe anyway. This takes no action, and firewalls cost nothing extra.',ingP:()=>'Wherever you put it, installing is free this time. Waking it up later isn’t.',
  otb:()=>'You look through all of Research and take the one card you need most. After that Research is shuffled.',otbP:()=>'On the table it’s free to install. In your hand it waits until you want it, and then costs what it always does.',
  humI:()=>'Installing with this takes no action, but a firewall still costs 1 credit for each one that’s already there.',humP:()=>place3,humO:()=>'It takes no action. You need the credits for it, and it does exactly what it always does.',
  bumi:()=>'Some of the Ghost’s programs sit on a firewall and keep it weak. This gets rid of one, before anything else happens.',tprog:()=>'Taking the breaker they need most can stop them for several turns.',
  sca:()=>'It happens in the middle of the run. A firewall in front of this server doesn’t stop the Ghost this time: they’re past that point.',padv:()=>'It costs nothing and takes no action. On a project it brings the score closer.',
  kpi:()=>'You do two different ones. The order can matter: draw first, and you may find the firewall you want to install.',kpiS:()=>'Give back the card you need least. It isn’t lost: you may draw it again later.',kpiI:()=>'Free means free, even behind a row of others. It’s a good moment for the server that has the most in front of it.',kpiP:()=>'It goes outside the firewalls that are there, so the Ghost meets it first.',
  idio:()=>'The advances on it are used up for this, all at once. If you wait, you can add more, but the Ghost can come and trash it.',dro:()=>'More cards means a better chance to find a project. The counter is gone after this.',
  drag:()=>'It makes one breaker better. You’ll be asked again at the start of your turns, so nothing is final.',scr:()=>'You pay what the program costs, and it needs memory like any other.',scrB:()=>'It lets you find that program again later. If you don’t need it, leave it.',
  magd:()=>'You’ve thrown it away already, so this is a second chance: pay for it and it goes straight into your rig, without an action.',hub:()=>'More cards means more choice. Just don’t run Research dry: when you must draw and can’t, the Ghost wins.',
  sam:()=>'Pick the most expensive one: that’s where free saves the most. The Ghost will see what it is.',serT:()=>'Cards you throw away here go to the Archive face-down. Projects there can be stolen by a run on the Archive, unless you shuffle them back in right after this.',
  serS:()=>'Projects first: in Research they’re harder to find than in the Archive.',spin:()=>'Projects first: in Research they’re harder to find than in the Archive.',hb:()=>'It can be any card you’ve used or thrown away.',mala:()=>'A firewall, money, whatever you need now. The Ghost sees which card you take.',
  law:()=>'They don’t have to be tagged for this. The best one to take is the one that brings them money every turn.',tao:()=>'It’s a way to move the firewall you can’t break away from the server you want. Nothing about the firewalls changes except where they stand.',tao2:()=>'After this they stand in each other’s place, awake or asleep as they were.',
  pan:()=>'It takes no action, but you pay the full price, and a program needs memory.',host:()=>'It stays on that firewall and only works there. Pick one that stands in front of a server you’ll want to run on often.',
  nbn:()=>'Once a turn, for the first tag you give. It’s free either way.',wild:()=>'The Ghost gets something either way. Give credits when they have plenty, or cards when their hand is full anyway.',
  trail:()=>'Paying 8 leaves most people nearly broke. A tag costs 1 action and 2 credits to lose, but until then they can hurt you with it.',fun:()=>'This comes before the firewall’s own line, and no breaker helps against it.',tagpay:()=>'A tag costs 1 action and 2 credits to lose later. Paying now saves the action.',
  kar:()=>V.run&&V.run.cut&2?'You’ve cut the next line, so it can’t hurt you.':`The next line does as much again. ${dmgWhy(2,true)}`,bran:()=>'The Ghost meets it next, if they get past this one. It can stop them only if you can also pay to wake it up.',
  ant:()=>'Taking a breaker means the next firewall of that kind stops them.',ani:()=>'It can be another firewall, a project or an asset. It takes no action, but a firewall costs what it always does.',anis:()=>place3,
  bal:()=>'Ending the run is the safe choice. Trashing a program lets the run go on, but the Ghost has to find and pay for another one.',mane:()=>'You’re past the firewalls, and this is the last thing in the way. Leaving costs nothing more.',
  void:()=>'The run ends at once and the Ghost gets nothing. It’s worth it when there’s something in there you can’t lose.',voidT:()=>'Don’t throw away a project if you can help it: a run on the Archive would find it.',hans:()=>'Don’t throw away a project if you can help it: a run on the Archive would find it.',sprint:()=>'Give back what you don’t need now. Projects are safer in Research than in your hand, if the Boardroom is badly guarded.',
  favor:()=>'Take the kind of breaker you have none of yet. A firewall you can’t break is what stops you.',favor2:()=>'Now costs no action. Later costs one, but you keep the credits for the moment.',clear:p=>dmgWhy(((V.sites.find(x=>x.no===p.no)||{}).root||{prog:0}).prog,false)+' After this the card is gone.',
  zah:()=>'It’s free money. The only question is whether a better run comes later this turn.',carn:()=>'These two cards are the price. They don’t come back, and your hand also protects you from damage.',
  mem:()=>'Every program takes memory, and you have more than fits. Keep at least one breaker of each kind if you can.'};
// what an answer leads to, for answers that aren't cards
const OPTWHY = {keep:()=>'You start with these cards.',redraw:()=>'These cards go back, and you get 5 others. You can’t go back to the first ones.',draw:()=>'2 cards from Research into your hand.',c2:()=>'2 credits, right now.',d2:()=>'2 cards from Research.',c6:()=>'The Ghost gets 6 credits.',d4:()=>'The Ghost draws 4 cards.',
  pay:o=>`${cr(o.n)} of your ${E.avail(V)}, and nothing else happens.`,tag:()=>'You keep your credits, but you’re tagged until you pay to lose it.',stay:()=>'You face the lines that are left.',out:()=>'The run ends here, safely.',clicks:o=>`${o.n} of the ${E.plural(V.clicks,'action')} you have left. You go on.`,yes:()=>'It happens right away.',hand:()=>'It waits in your hand.',install:()=>'You pay its cost, and it goes into your rig.',score:()=>'You get the points.',end:p=>p.who==='A'?'The Ghost has to turn back.':'You leave with nothing, but nothing more happens to you either.'};
const PASSWHY = 'Nothing happens, and the game goes on.';
function askWhy(pd){
  const id=qCard(pd), w=id&&SG.WHO[id], L=E.opts(V,pd), rest=pd.k==='who'||pd.k==='deck'?[]:L.filter(o=>o.u==null&&o.k==null&&o.m==null), sec=[];
  if(!QWHY[pd.k]) throw new Error('nothing explains the question: '+pd.k);
  const o1=rest.map(o=>{ const t=optWord(pd,o), x=o.no?PASSWHY:pd.k==='kpi'?{draw:'The card you give back can be the one you just drew.',ice:'It goes in face-down, for free.',adv:'On anything that can be advanced.',cred:'Always works.'}[o.id]:OPTWHY[o.id]&&(o.id==='end'?OPTWHY.end(pd):OPTWHY[o.id](o)); return x?`<b>${t}</b>: ${x}`:''; }).filter(Boolean);
  if(id) sec.push([w?`Because of {${id}}`:`It comes from {${id}}`,(w?WHONOTES:NOTES)[id][0]]);
  if(o1.length) sec.push(['What you can answer',dlist(o1)]);
  if(L.some(o=>o.u!=null)) sec.push(['Choosing a card','Touch a card to read what it does. Nothing happens until you touch the button under it.']);
  return {s:QWHY[pd.k](pd),sec};
}
// what this moment is about: {s: the short text in the panel, sec: [heading, text] for the page behind it}
function stepWhy(){
  const pd=V.pend[0], R=V.run; if(!pd) return null; const me=live(), you=viewSeat()==='B';      // the voice goes by who is looking, the buttons by whose choice it is
  if(!me&&QUIETQ[pd.k]) return null;                                       // not even that there is something to choose
  if(!FIXEDP[pd.k]) return me?askWhy(pd):{s:'Nothing for you to do: the game goes on as soon as they’ve chosen.',sec:[]};
  if(pd.k==='disc') return null;
  const ice=E.iceOf(V,R.k)||[], S1=E.srvName(V,R.k), have=E.avail(V), hand=dlist([`${cr(have)} to spend.`,`${E.plural(holdNow(),'card')} in hand. ${you?'More damage than that loses you the game.':'More damage than that wins you the game.'}`,V.B.tags?`${E.plural(V.B.tags,'tag')}.`:'']);
  if(pd.k==='jack') return jackWhy(R,ice,S1,you,hand);
  if(pd.k==='enc') return encWhy(R,ice[R.pos-1],you,hand);
  return accWhy(R,S1,you);
}
function jackWhy(R,ice,S1,you,hand){
  const nx=R.pos>0?ice[R.pos-1]:null, c=nx&&cardOf(nx.u), q=nx&&nx.rez?breakOptions(nx.u)[0]:null, m=R.pos, sec=[], ends=c&&c.subs.some(stops);
  if(!you) return {s:nx&&sees('A')&&!nx.rez?(nx.arm?`If they go on, it wakes up for ${cr(c.rez)}. You have ${V.A.cred}${V.A.cred<c.rez?', so it stays asleep and they walk past':''}.`:'It’s on hold, so it stays asleep and they walk past.'):nx?'They can go on or leave. You can’t do anything now: your firewalls work by themselves.':'Nothing is in the way any more. If they go in, they see what’s there.',
    sec:[['During a run','You can’t play cards or wake things up while they run. What you armed on your own turn does its work now. If one of your cards has a question for you, the game stops and asks.'],['What the Ghost has',hand]]};
  sec.push(['Where you are',m?`${m===1?'One firewall is':`${m} firewalls are`} still in front of you, then ${S1}.`:`You’re past every firewall. ${S1} is open.`]);
  sec.push([nx?'If you keep going':'If you go in',!nx?insideWhy(R.k):nx.rez?`You meet <b>${esc(c.n)}</b>. ${q?`The cheapest way through is <b>${esc(cardOf(q.bu).n)}</b>, for ${cr(q.cost)}.`:`You have nothing that breaks a ${FWT[c.t]}, so its lines happen.`}`:'The firewall is face-down. If the Syndicate armed it and can pay, it wakes up, and you have to deal with it. If not, you walk past it and never learn what it was.']);
  sec.push(['If you jack out','The run ends right here. The action is spent, but nothing else happens to you. Firewalls that woke up stay awake, so next time you know what’s waiting.'],['What you have',hand]);
  return {s:!nx?`You’re past every firewall. Go in and you see what’s there; after that the run is over.`:nx.rez?(q?`You can get through it with ${esc(cardOf(q.bu).n)} for ${cr(q.cost)}. Leaving now is free.`:`Nothing you have breaks a ${FWT[c.t]}${ends?', and it can end the run':''}. Leaving now is free.`):`If it wakes up, you have to deal with it with ${cr(E.avail(V))} and ${E.plural(holdNow(),'card')} in hand. Leaving now is free.`,sec};
}
function encWhy(R,I,you,hand){
  const f=cardOf(I.u), done=V.set?R.cut:0, all=((1<<f.subs.length)-1)&~done, q=all?breakOptions(I.u,popc(all)):[], have=E.avail(V), b=you&&ui.brk&&ui.brk.fu===I.u?ui.brk:null, n=b?popc(b.m):0, d=fireSum(f.subs,done|(b?b.m:0)), sec=[];
  sec.push(['The firewall',`<b>${esc(f.n)}</b> is a ${FWT[f.t]} of strength ${E.strOf(V,I.u)}. Only a breaker for ${FWT[f.t]}s, or one for any firewall, can cut it, and it has to be at least as strong.`]);
  let sum=0, hits=0; const adds=(s,i)=>{ if(!HURT[s[0]]||done&(1<<i)) return ''; sum+=s[1]||1; return ++hits>1?` If the damage above happens too, that’s ${sum} in all${sum>holdNow()?`, and ${you?'you hold':'the Ghost holds'} ${holdNow()}: ${you?'you’d lose the game':'the Syndicate would win'}`:''}.`:''; };
  sec.push(['Its lines, from the top',`<ul class="subl k-${f.t}">${f.subs.map((s,i)=>`<li>${subIc(s)}<span>${done&(1<<i)?`<s>${SUBTXT(s)}</s> Cut already.`:`<b>${dots(SUBTXT(s))}</b> ${lineWhy(s,you)}${adds(s,i)}`}</span></li>`).join('')}</ul>`]);
  const rig=V.B.rig.filter(x=>cardOf(x.u).brk);
  sec.push([you?'Your breakers':'Their breakers',all&&rig.length?dlist(rig.map(x=>E.breakCost(V,x.u,I.u,0)==null?`<b>${esc(cardOf(x.u).n)}</b> doesn’t work on a ${FWT[f.t]}.`:sumNow(x.u,I.u,popc(all)).w)):all?`None in ${you?'your':'their'} rig yet.`:'Every line is cut, so nothing is needed.']);
  if(!you) return {s:`They pay to cut lines. Lines they don’t cut happen, from the top down.${q.length?` Cutting all of them costs ${cr(q[0].cost)}, and they have ${have}.`:all?` They have nothing that breaks a ${FWT[f.t]}.`:''}`,sec:[...sec,['What the Ghost has',hand]]};
  sec.push(['Cut or let it fire','Touch a line on the firewall to choose it. A line you cut does nothing. The others happen from the top down, until one of them ends the run. You can cut just the bad ones and take the rest.'+(V.set?' You can use one breaker, once, at each firewall.':'')]);
  const L=leg(); if(L.some(a=>a.t==='cut'&&a.u==null)) sec.push(['Spend an action','This kind of firewall can also be cut with actions, 1 for each line, without a breaker.']);
  if(L.some(a=>a.t==='cut'&&a.u!=null)) sec.push(['{botulus}','Each counter on it cuts one line here, whatever kind of firewall it is.']); if(L.some(a=>a.t==='weak')) sec.push(['{leech}','Each counter makes this firewall 1 weaker until you’re past it, so your breaker needs less.']);
  sec.push(['What you have',hand]);
  const risk=d>holdNow()?`<b class="bad">Careful: the lines that are left deal ${d} damage and you hold ${holdNow()}. That loses you the game.</b> `:'', by=ui.cutBy&&ui.cutBy.v===V.v;
  const s=by?'One line, without a breaker. The others are still there after it.':!all?'Nothing on it can hurt you any more.':!q.length?`You need a breaker for ${FWT[f.t]}s. Without one, every line happens, from the top down.`:n?(x=>`Strength ${x.from} against ${x.to}${x.strong?`: ${cr(x.strong)} to match it`:' is enough'}. Cutting ${n===1?'1 line':`${n} lines`}: ${cr(x.cut)}. Together ${x.all} of your ${have}.`)(sumNow(b.u,I.u,n)):'Nothing chosen to cut: every line happens, from the top down.';
  return {s:risk+s+(q.length&&!by&&!risk?' Touch a line to change that.':''),sec};
}
function accWhy(R,S1,you){
  if(hushed()) return {s:'You find out which card it was only if they steal it or trash it.',sec:[['A look into Research','What the Ghost sees there is their secret. It stays where it was, and you’ll draw it as if nothing had happened.']]};
  const u=R.acc[R.ai], c=cardOf(u), g=!!V.set, z=g?SG.loc(V,u).z:{R:'deck',H:'hand',X:'arch'}[E.where(V,u)]||'root', far=z!=='arch'&&z!=='none', n=c.trash!=null?(g?SG.trashCost(V,u):c.trash):null, pts=V.B.pts+(c.pts||0), win=winPts(), more=R.acc.length-R.ai-1, have=g?E.avail(V)+SG.aziCr(V):E.avail(V), sec=[], locked=g&&R.lockd;
  const next=more>0?`Then you see ${more===1?'one more card':`${more} more cards`}.`:'Then the run is over, and it counts as a success.';
  if(!you) return {s:c.k==='project'?(locked?'They can see it, but not take it on this run.':'A project the Ghost gets to see is theirs. You can’t stop it any more.'):'They look at it, and may be able to trash it.',sec:[['What they found',`<b>${esc(c.n)}</b>. {${E.UID[u]}|Read the card}.`]]};
  const s=locked&&far&&(c.k==='project'||n!=null)?'The firewall you passed stops you from stealing or trashing anything on this run. You know what’s here now.':c.k==='project'?`Stealing is free. You’ll have ${pts} of the ${win} points you need${pts>=win?': that wins the game':''}.`
    :z==='arch'?'It’s in the Archive already, so there’s nothing to do with it.':n!=null?`Trashing it means they can’t ${z==='root'||z==='up'?'use it any more':'play it later'}. ${!n?'It costs nothing.':have>=n?`It costs ${n} of your ${have}.`:`It costs ${n}, and you have ${have}.`} Leaving it is free.`:`You can’t steal or trash ${{fw:'a firewall',op:'an operation'}[c.k]||'this'}. But now you know they have it.`;
  sec.push(['What it is',`<p><b>${esc(c.n)}</b>, ${kindName(c).toLowerCase()}. {${E.UID[u]}|Read everything about it}.</p>${c.k==='fw'?'':cardText(c).map(t=>`<p>${t}</p>`).join('')}`]);
  sec.push(['Where it is',{deck:'In Research. If you leave it, it stays where it was, and they’ll draw it soon. You know what’s coming.',hand:'In the Syndicate’s hand. If you leave it, it stays there.',arch:'In the Archive, with their used cards.',root:`In ${S1}. If you leave it, it stays and keeps working.`,up:`In ${S1}. If you leave it, it stays and keeps working.`,none:'It’s gone already.'}[z]]);
  if(c.k==='project') sec.push(['Points',`It’s worth ${E.plural(c.pts,'point')}. You have ${V.B.pts}, the Syndicate has ${V.A.pts}. ${win} wins.`]);
  sec.push(['What’s next',next]); return {s,sec};
}
const deepBox = () => { let y=null; if(deepOn()&&!ui.moving) try{ y=stepWhy(); }catch(e){ console.error(e); }      // a missing explanation must never stop a game
  return y?`<button class="deep" data-act="deepmore" ${y.sec.length?'':'disabled'}><span>${LK(y.s).replace(/<a [^>]*>|<\/a>/g,'')}</span>${y.sec.length?'<em>More</em>':''}</button>`:''; };
// into the panel, right above its buttons
const withDeep = h => { const d=deepBox(); if(!d) return h; const i=h.search(/<div class="(opts|bs|mini|whos|brks)/); return i<0?h+d:h.slice(0,i)+d+h.slice(i); };
function deepSheet(){ const y=stepWhy(); if(!y) return deepAll(); const pd=V.pend[0], t=pd.k==='jack'?'Go on, or leave?':pd.k==='enc'?'At a firewall':pd.k==='acc'?'What you found':'Your choice';
  return `<h2>${live()?t:'What’s going on'}</h2>${LK(para(y.s)+y.sec.map(([h,p])=>`<h3>${h}</h3>${/^<(ul|ol|p)/.test(p)?p:para(p)}`).join(''))}<div class="stack two whyb"><button class="btn" data-act="deepoff">Stop explaining</button><button class="btn main" data-act="close">Back to it</button></div>`; }
// a run is over: why, and what that means
function runNote(a,b){
  if(!deepOn()||b.phase!=='play') return; const fx=b.fx||[], e=fx.find(f=>f.k==='runend'); if(!e) return;
  const L=b.log.filter(l=>l.v===b.v), you=seatOf(a)==='B', sub=fx.filter(f=>f.k==='sub').find(f=>cardOf(f.u).subs[f.i][0]==='end'), end=L.find(l=>/the run ends/.test(l.t)), jack=L.some(l=>/jacks out/.test(l.t));
  const t=e.ok?(you?'You got in and out':'The Ghost got in'):jack?(you?'You left':'The Ghost left'):'The run was stopped';
  const p=e.ok?`It counts as a successful run, which some cards ask for. ${you?'Firewalls that woke up stay awake, and you know what they are now.':'Your firewalls that woke up stay awake, and need no more credits.'}`
    :jack?(you?'The action is spent and you have nothing from it, but it cost you nothing more.':'They turned back on their own. What woke up stays awake.'):`${sub?`A line of ${esc(cardOf(sub.u).n)} that wasn’t cut ended it.`:end?dots(one1(esc(end.t).replace(/^.*?: /,''))):'Something in the way ended it.'} ${you?'To get past it next time you need the right breaker, and the credits for it.':'It protects this server as long as they can’t cut it.'}`;
  toast(t,p,9000); const l=ui.toastQ[ui.toastQ.length-1]; if(l) l.note=1;
}
// names of cards in the log, as links
let nameRx=null, nameSet=0;
function linkNames(h){ const set=V.set||0; if(nameRx===null||nameSet!==set){ nameSet=set; const ids=Object.keys(C).filter(i=>set?C[i].g:!C[i].g).sort((x,y)=>C[y].n.length-C[x].n.length); nameRx=[new RegExp('('+ids.map(i=>esc(C[i].n).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','g'),Object.fromEntries(ids.map(i=>[esc(C[i].n),i]))]; }
  return h.replace(nameRx[0],m=>cardLink(nameRx[1][m],m)); }
// an action that isn't possible right now says why, when it's touched
const cantYet = a => { if(!deepOn()||!main()||!WHYT[a]||leg().some(x=>x.t===a)) return false; DODEEP.why({a}); return true; };
const DODEEP={
  why:d=>openSheet({k:'why',a:d.a,s:d.s??null,live:1,back:ui.sheet&&(ui.sheet.k==='deepall'||ui.sheet.k==='why')?ui.sheet:null}), deepall:()=>openSheet({k:'deepall',live:1}), deepmore:()=>openSheet({k:'deep',live:1}),
  endsure:()=>{ closeSheet(true); act({t:'end'}); }, dopurge:()=>{ closeSheet(true); act({t:'purge'}); },
  deepoff:()=>{ prefs.explain=false; savePrefs(); ui.sheet=null; render(); toast('Explanations off','Turn them back on in Settings.'); }};
