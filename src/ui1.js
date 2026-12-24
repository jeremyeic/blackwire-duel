const $ = s => document.querySelector(s);
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {C, cardOf, opp, SIDE, FWT, KIND, SUBTXT} = E;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v,a,b) => Math.min(b,Math.max(a,v));

// ---------- prefs (this device only) ----------
const LS = {get(k,d){ try{ const v=localStorage.getItem('blackwire.'+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
            set(k,v){ try{ localStorage.setItem('blackwire.'+k, JSON.stringify(v)); }catch(e){} }};
const prefs = Object.assign({coach:true, explain:true, hide:true, gate:true, recap:true, flash:true, alerts:false, seen:{}, fx:true, music:true, haptic:true, gfx:'auto', fast:false, lvl:1, gw:true, exp:'b'}, (p=>p.gw&&p.exp==null?Object.assign({},p,{exp:''}):p)(LS.get('prefs',{})||{}));      // gw, exp: the cards of the next game. System Gateway with its boosters, unless you chose otherwise
const savePrefs = () => LS.set('prefs', prefs);
savePrefs();
function alertId(){ let id=LS.get('alertId',null); if(!/^[0-9a-z]{8}$/.test(id||'')){ const r=crypto.getRandomValues(new Uint8Array(8)); id=[...r].map(x=>(x%36).toString(36)).join(''); LS.set('alertId',id); } return id; }
const myAlert = () => prefs.alerts ? alertId() : null;
if (NEAR.alertsDefault()){ prefs.alerts = true; LS.set('prefs', prefs); }   // in the iPhone app, turn alerts are the phone's own notifications, on unless turned off
NEAR.alertTopic = () => prefs.alerts ? ALERT.topic(alertId()) : '';

// ---------- state ----------
// S is the real state of the game, always up to date. V is what the screen shows: it follows S move by move as each one
// is played out (see "playback"). Everything drawn reads V; everything sent, saved or decided reads S.
let games = LS.get('games', {}) || {};
for(const g of Object.values(games)) if(g && g.known===undefined) g.known = g.role!=='join' || !!g.hostSeat || !!(g.moves&&g.moves.length);      // saved before there was more than one set of cards
let G = null, S = null, V = null, stack = [], applied = 0;
let myName = LS.get('name','');
const ui = {home:true, sheet:null, gate:null, recap:null, tbase:null, lastActor:null, overSeen:null, toastQ:[], joining:null, invite:null,
  hseat:LS.get('seat','B'), joinBox:false, nearBox:false, optsOpen:false, peek:false, brk:null, quietUntil:0, quietCap:0, asTable:false, place:null, moving:null, sure:-1, focus:null, at:'', cap:'', known:false};
const quiet = () => Date.now() < ui.quietUntil;

// ---------- sound and touch ----------
const snd = (name,o) => SFX.play(name,o);
function hap(kind){                       // light | medium | heavy | ok | bad. The iPhone app may turn these into taps you can feel.
  if(!prefs.haptic) return;
  try{ if(NEAR.on){ window.webkit.messageHandlers.app.postMessage({op:'haptic',kind}); return; } }catch(_){}
  try{ if(navigator.userActivation && navigator.userActivation.hasBeenActive && navigator.vibrate) navigator.vibrate({light:8,medium:18,heavy:[30,30,50],ok:[12,40,18],bad:[40,40,40]}[kind]||10); }catch(_){}
}

// ---------- icons ----------
const o2=(d,w=2)=>`<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const SYM = {
 cred:'<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14.6 9.2a3.2 3.2 0 1 0 0 5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
 click:o2('M12 7v5l3 2')+'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/>',
 tag:'<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" stroke="currentColor" stroke-width="2"/>',
 dmg:'<path d="M13.5 2L5 13.5h6L9.5 22 19 9.5h-6z" fill="currentColor"/>',
 mem:'<rect x="6" y="6" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3" stroke="currentColor" stroke-width="1.8"/><rect x="9.5" y="9.5" width="5" height="5" fill="currentColor"/>',
 adv:o2('M5 15l7-6 7 6M5 20l7-6 7 6M5 10l7-6 7 6',2.4),
 str:'<path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z" fill="none" stroke="currentColor" stroke-width="2.2"/>',
 pts:'<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor"/>',
 hand:'<rect x="3.5" y="5" width="10" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8" transform="rotate(-10 8.5 12)"/><rect x="10" y="4" width="10" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
 deck:'<rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
 trash:o2('M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13'),
 end:'<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12h8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
 lose:'<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12h8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
 run:o2('M2.5 12H14M10 7.5L14.5 12 10 16.5',2.4)+'<path d="M17 4h4v16h-4" fill="none" stroke="currentColor" stroke-width="2.4"/>',
 ghost:'<path d="M12 2C7.6 2 5 6 5 11v4.6L3.4 21.4 12 19l8.6 2.4L19 15.600V11c0-5-2.600-9-7-9z" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M7.800 11.400h8.400l-.9 2.300H8.700z" fill="currentColor"/>',
 syn:'<path d="M12 2l9 5v10l-9 5-9-5V7z" fill="none" stroke="currentColor" stroke-width="1.900"/><path d="M8 9h8M8 12h8M8 15h4.500" stroke="currentColor" stroke-width="1.900"/>',
 eyeoff:'<path d="M4.500 7.800C2.900 9.700 2 12 2 12s3.600 6 10 6c1.700 0 3.200-.4 4.500-1M9.500 6.300C10.300 6.100 11.100 6 12 6c6.400 0 10 6 10 6s-.8 1.600-2.500 3.200" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 3l16 18" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>',
 eye:'<path d="M2 12s3.600-6 10-6 10 6 10 6-3.600 6-10 6S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
 again:o2('M18.500 8.500A7.500 7.500 0 1 0 19.500 13M14.500 8.500h5v-5',2.300),
 sound:'<path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4z" fill="currentColor"/>'+o2('M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11'),
 mute:'<path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4z" fill="currentColor"/>'+o2('M16 9.500l5 5M21 9.500l-5 5'),
 menu:o2('M4 7h16M4 12h16M4 17h16'), x:o2('M6 6l12 12M18 6L6 18',2.300),
 book:o2('M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1zM20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z',1.800),
 undo:o2('M9 6L4 11l5 5M4 11h11a4.500 4.500 0 0 1 0 9h-3',2.200),
 bulb:o2('M9 17.500h6M10 21h4M8 13.500a6 6 0 1 1 8 0c-.8.8-1 1.600-1 2.500H9c0-.9-.2-1.700-1-2.500z',1.900),
 globe:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.900"/>'+o2('M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',1.900),
 join:o2('M14 4h5v16h-5M3 12h11M10 8l4 4-4 4',2), near:o2('M5 9a10 10 0 0 1 14 0M8 12.500a5.700 5.700 0 0 1 8 0',2.100)+'<circle cx="12" cy="17" r="2" fill="currentColor"/>',
 pass:o2('M4 8h13l-3-3M20 16H7l3 3',2.200), chip:'<rect x="5" y="6" width="14" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.900"/><circle cx="9.500" cy="12" r="1.500" fill="currentColor"/><circle cx="14.500" cy="12" r="1.500" fill="currentColor"/>'+o2('M12 6V3M2.500 11v3M21.500 11v3',1.900),
 // card kinds
 project:'<path d="M12 2l9 5v10l-9 5-9-5V7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7l4.500 2.500v5L12 17l-4.500-2.500v-5z" fill="currentColor"/>',
 asset:o2('M4 21V8l6-3v16M10 21V3l10 4v14M2 21h20',1.900)+o2('M13.500 10h3M13.500 14h3',1.900),
 wall:o2('M2.500 4.500h19v15h-19zM2.500 9.500h19M2.500 14.500h19M8 4.500v5M16 4.500v5M12 9.500v5M7 14.500v5M17 14.500v5',1.800),
 lock:'<rect x="4.500" y="10" width="15" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="15.500" r="1.900" fill="currentColor"/>',
 hunter:'<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.300" fill="currentColor"/>',
 op:'<path d="M6 2.500h9l3.500 3.500v15.500H6z" fill="none" stroke="currentColor" stroke-width="1.900"/><path d="M13 7.500l-4 6h3l-1 4.500 4-6.200h-3z" fill="currentColor"/>',
 prog:o2('M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16',2.100),
 gear:'<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 3.500l7.400 4.250v8.500L12 20.500l-7.400-4.250v-8.500z" fill="none" stroke="currentColor" stroke-width="2"/>',
 contact:'<circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/>'+o2('M4 20.500c0-4.500 3.500-7 8-7s8 2.500 8 7'),
 upg:o2('M4 21V10h7v11M11 21V5l9-2v18M2 21h20',1.900)+'<path d="M15.500 8.500v6M12.500 11.500h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
 virus:'<circle cx="12" cy="12" r="4.200" fill="currentColor"/>'+o2('M12 3v5M12 16v5M3 12h5M16 12h5M5.600 5.600l3.500 3.500M14.900 14.900l3.500 3.500M18.400 5.600l-3.500 3.500M9.100 14.900l-3.500 3.500',1.900),
 cards:'<rect x="3" y="6" width="10" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.900"/>'+o2('M8 6V4.500A1.500 1.500 0 0 1 9.500 3h9A1.500 1.500 0 0 1 20 4.500v11a1.500 1.500 0 0 1-1.500 1.500H13',1.900),
 event:'<path d="M12 2l2.200 7.800L22 12l-7.800 2.200L12 22l-2.200-7.800L2 12l7.800-2.200z" fill="currentColor"/>',
};
document.body.insertAdjacentHTML('afterbegin','<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+Object.entries(SYM).map(([k,v])=>`<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')+'</defs></svg>');
const ic = (k,c='') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${k}"/></svg>`;
const em = w => `<svg class="em" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${w==='A'?'syn':'ghost'}"/></svg>`;
const kk = c => c.k==='fw'?c.t:c.k;
const subIc = s => ic(SUBI[s[0]]||'trash');
const subShort = s => SUBS[s[0]]?SUBS[s[0]](s):s[0]==='end'?'End the run':s[0]==='lose'?`Lose ${E.plural(s[1],'credit')}`:s[0]==='tag'?`Tag the Ghost`:s[0]==='dmg'?`${s[1]} damage`:'Trash a program';
const cr = n => E.plural(n,'credit');

// Card pictures: each drawing becomes one background image, shared by every place that shows the card.
{ const st=document.createElement('style'), url=svg=>{ svg=svg.replace(/^<svg/,'<svg'+(/xmlns=/.test(svg)?'':' xmlns="http://www.w3.org/2000/svg"')+(/preserveAspectRatio/.test(svg)?'':' preserveAspectRatio="xMidYMid slice"')); return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g,'%27')}")`; };
  st.textContent=ART.ids.map(id=>`.a-${id}{background-image:${url(ART.card(id))}}`).join('\n')+`\n.a-backA{background-image:${url(ART.back('A'))}}\n.a-backB{background-image:${url(ART.back('B'))}}`;
  document.head.appendChild(st); }

// ---------- card words ----------
function cardText(c){
  if(c.g) return gText(c);
  const L=[];
  if(c.k==='project') L.push(`Advance it ${c.req} times to score <b>${c.pts} point${c.pts>1?'s':''}</b>. Each advance is 1 action and 1 credit. If the Ghost gets to it first, they steal the points.`);
  if(c.k==='fw') L.push(`Broken by the ${c.t==='wall'?'Sledgehammer':c.t==='lock'?'Lockpick':'Decoy'} or the Skeleton Key.`);
  if(c.brk) L.push(`Breaks <b>${c.brk==='any'?'any firewall':FWT[c.brk]+' firewalls'}</b>. Pay ${c.boost[0]} for +${c.boost[1]} strength until it matches, then ${c.bc} for each line you cut.`);
  if(c.d) L.push(esc(c.d));
  if(c.k==='asset' && !c.adv) L.push(`The Ghost can pay ${c.trash} to trash it.`);
  return L;
}
// A long single word (Transubstantiation) gets smaller letters, so it fits across a card.
const longName = c => { const n=Math.max(...c.n.split(' ').map(w=>w.length)); return n>12?` style="font-size:${n>15?11:13}px"`:''; };
const costOf = c => c.k==='fw'||c.k==='asset'||c.k==='upg'?c.rez:c.k==='project'?c.req:c.cost;
const kindName = c => c.k==='fw'?FWT[c.t]+' firewall':KIND[c.k];
function costLine(c){
  if(c.k==='fw') return `${cr(c.rez)} to activate, strength ${c.str}`;
  if(c.k==='project') return `${c.req} advances, ${E.plural(c.pts,'point')}`;
  if(c.k==='asset'||c.k==='upg') return `${cr(c.rez)} to activate, ${c.trash} to trash`;
  return cr(c.cost)+(c.mem&&c.k==='prog'?`, ${c.mem} memory`:'');
}
function smallCard(u,o={}){
  const c=cardOf(u);
  return `<button class="card k-${kk(c)} ${o.cls||''}" data-act="${o.act||'card'}" data-u="${u}" aria-label="${esc(c.n)}, ${kindName(c)}, ${costLine(c)}"><span class="art-bg a-${c.id}"></span><span class="cc">${costOf(c)}</span>${ic(kk(c),'ck')}<span class="cn"${longName(c)}>${esc(c.n)}</span></button>`;
}
function bigCard(u,sm,tap){       // tap: a touch opens the card's page, with everything it says and what it's for
  const c=cardOf(u), corner=c.k==='fw'?ic('str')+c.str:c.k==='project'?ic('pts')+c.pts:c.brk?ic('str')+c.str:c.k==='asset'||c.k==='upg'?ic('trash')+c.trash:'';
  return `<div class="big k-${kk(c)}"${tap?` data-act="cardref" data-u="${u}"`:''}><div class="ba a-${c.id}"><span class="bcost">${c.k==='project'?ic('adv'):''}${costOf(c)}</span>${corner?`<span class="bstr">${corner}</span>`:''}${tap?`<button class="bread" data-act="cardref" data-u="${u}" aria-label="Read ${esc(c.n)}">${ic('book')}Details</button>`:''}</div>
   <div class="bt"><span class="bk">${kindName(c)}${c.k==='prog'?` · ${c.mem} memory`:''}</span><h3>${esc(c.n)}</h3>${sm?'':(c.k==='fw'?`<ul>${c.subs.map(s=>`<li>${subIc(s)}${SUBTXT(s)}</li>`).join('')}</ul>`:'')+cardText(c).map(t=>`<p>${t}</p>`).join('')}</div><i class="glare"></i></div>`;
}

// ---------- who sees what ----------
const isNet = () => !!(G && G.role!=='local');
const isTable = () => !!(G && G.table);      // the table device: no seat, shows only what both players may see
const watching = () => !!(isNet() && !G.table && G.oneSeat && G.oneSeat!==G.mySeat);
const solo = () => !!(G && (G.ai || G.lesson));
const shared = () => !!(G && (G.role==='local'&&!solo() || G.oneSeat&&G.oneSeat===G.mySeat));       // both sides played on this device
function seatOf(st){ if(!st||!G) return 'A'; if(G.ai) return opp(G.ai.seat); if(G.lesson) return G.lesson.seat; if(G.table) return 'B'; if(isNet() && !G.oneSeat && G.mySeat) return G.mySeat; if(watching()) return G.mySeat; return E.actor(st) || ui.lastActor || G.mySeat || 'A'; }
const viewSeat = () => ui.theirs ? opp(seatOf(V)) : seatOf(V);        // ui.theirs: looking at the board the way the other side sees it
function canAct(){ const a=S?E.actor(S):null; if(!a||!G) return false; if(G.ai) return a!==G.ai.seat; if(G.lesson) return a===G.lesson.seat; if(G.role==='local') return true; if(G.moved) return false; if(G.table) return !!G.hostSeat; if(!G.mySeat) return false; if(G.oneSeat) return G.oneSeat===G.mySeat; return a===G.mySeat; }
const live = () => V===S && canAct() && !ui.gate && !ui.theirs;                     // the screen is up to date and it's this player's choice
const main = () => live() && !S.pend.length && S.phase==='play';
const sees = side => isTable() || ui.theirs ? false : shared() && !prefs.hide ? true : side===viewSeat();
const nm = w => esc((V||S).names[w]);
const leg = () => !live() ? [] : isTable() ? E.legal(S).filter(tableMay) : E.legal(S);
// What the player to move may do on the table device: the moves that need nothing only one player knows. Everything from
// a hand (install, play, discard) and everything that would name a face-down card (activating it, its hold, advancing it
// for the first time: only projects and Honeypots can be) is done on that player's own device. A card that has been
// advanced already is known to be one that can be.
function tableMay(a){
  if(hushed() && ['take','leave','trash'].includes(a.t)) return false;                               // only the Ghost may see that card
  switch(a.t){
    case 'credit': case 'draw': case 'end': case 'run': case 'untag': case 'trashc':            // open to see: credits, decks, servers, tags, the rig
    case 'go': case 'jack': case 'fire': case 'brk': case 'take': case 'leave': case 'trash':   // a run: the firewall faced and the card found are open
    case 'use': case 'purge': case 'weak': case 'cut':                                            // cards in play that everyone can see
    case 'undo': return true;                                                                     // canUndo() has its own rule
    case 'pick': return !!(S.pend[0] && OPENPICK[S.pend[0].k]);
    case 'adv': { if(a.p!=null){ const I=E.iceOf(S,a.s)[+a.p]; return !!(I && (I.rez||I.prog>0)); } const st=S.sites[+a.s]; return !!(st && st.root && st.root.prog>0); }
    default: return false;
  }
}
// Where a card lies ('R:0', 's3:r'), for a face-down card the page must not name on the table. A site keeps its own number.
const spot = (k,p) => (E.CENTRAL.includes(k)?k:'s'+V.sites[+k].no)+':'+p;
function atSpot(at){
  const [s,p]=String(at).split(':'), k=E.CENTRAL.includes(s)?s:String(V.sites.findIndex(x=>'s'+x.no===s)); if(k==='-1') return null;
  const o=p==='r'?(E.site(V,k)||{}).root:p[0]==='u'?E.upsOf(V,k)[+p.slice(1)]:(E.iceOf(V,k)||[])[+p]; return o?{k,p,o}:null;
}
const veiled = o => (isTable()||ui.theirs) && !o.rez;                      // face-down on the table, or in the other side's view: marked by its place only
const cardAt = (o,k,p) => veiled(o) ? `data-at="${spot(k,p)}"` : `data-u="${o.u}"`;
const pinAt = (o,k,p) => veiled(o) ? spot(k,p) : o.u;
const unpin = d => { if(!d.includes(':')) return d; const x=atSpot(d); return x?x.o.u:''; };

// ---------- prices ----------
const popc = m => { let n=0; for(;m;m&=m-1) n++; return n; };
function breakOptions(fu,k){ const n=k==null?cardOf(fu).subs.length:k; return E.breakers(V,fu).map(bu=>({bu,cost:E.breakCost(V,bu,fu,n)})).sort((a,b)=>a.cost-b.cost); }
function pathInfo(k){            // what a run on this server costs, as far as the Ghost can tell
  const ice=E.iceOf(V,k)||[]; let known=0, unknown=0, blocked=false; const list=[];
  for(let p=ice.length-1;p>=0;p--){ const I=ice[p], c=cardOf(I.u); if(!I.rez){ unknown++; list.push({}); continue; }
    const o=breakOptions(I.u)[0], ends=c.subs.some(stops); if(o) known+=o.cost; else if(ends) blocked=true; list.push({c,cost:o?o.cost:null,ends}); }
  return {known,unknown,blocked,list,n:ice.length};
}
const priceTag = k => { const p=pathInfo(k); return !p.n?'open':p.blocked?'blocked':p.unknown?(p.known?p.known+' + ?':p.unknown+' unknown'):cr(p.known); };

// ---------- the world: V turned into towers, gates and lights ----------
const lk = (st,k) => E.CENTRAL.includes(k)?k:'s'+(st.sites[+k]||{no:'?'}).no;         // engine server key -> lane key (sites keep their number)
const kindCol = c => ({project:'#ffd23f',asset:'#e39a5b',upg:'#c9a2ff',wall:'#ff8a4c',lock:'#ffd04a',hunter:'#ff5a6e'}[kk(c)]||'#ffae3b');
const plot = st => !isTable() && st.phase==='play' && seatOf(st)==='A';
function worldModel(st){
  const syn=sees('A'), ice=k=>E.iceOf(st,k).map(I=>{ const c=cardOf(I.u), s=I.rez||syn; return {u:I.u,id:s?c.id:null,t:s?c.t:null,str:s?E.strOf(st,I.u):null,rez:!!I.rez,arm:syn&&!I.rez?!!I.arm:null}; });
  const m=[{key:'R',kind:'R',count:st.A.deck.length,ice:ice('R')},{key:'H',kind:'H',count:st.A.hand.length,ice:ice('H')},{key:'X',kind:'X',count:st.A.arch.length,ice:ice('X')}];
  st.sites.forEach((s,i)=>{ const r=s.root||stand(st,s), c=r&&cardOf(r.u), show=r&&(syn||r.rez);
    m.push({key:'s'+s.no,kind:'S',root:r?{u:r.u,id:show?c.id:null,col:show?kindCol(c):'#ffae3b',prog:r.prog||0,live:!!r.rez,hot:r.prog>=2}:null,ice:ice(String(i))}); });
  // the Syndicate always has the empty plot at the end, so nothing slides away under a card on its way to a server
  if(plot(st)) m.push({key:'N',kind:'N',root:null,ice:[]});
  return m;
}
let lastModel='';
function syncWorld(st,q){ st=st||V; if(!st) return; const m=worldModel(st), j=JSON.stringify(m); if(j===lastModel && !q) return; lastModel=j; WORLD.sync(m,{quiet:!!q}); }
const go = (key,at,p,ms) => { ui.at=key+at+p; return WORLD.runTo(key,at,p,ms); };
const goBoard = ms => { ui.at='board'; return WORLD.board(ms); };
function spotOf(st){ const R=st.run; if(!R || ui.peek) return null; const pd=st.pend[0], key=lk(st,R.k); return !pd?null:pd.k==='enc'?[key,'enc',R.pos-1]:pd.k==='jack'?[key,'gap',R.pos]:!st.set||pd.k==='acc'?[key,'in',0]:['enc','enc2','subs'].includes(R.st)?[key,'enc',R.pos-1]:['mv','app'].includes(R.st)?[key,'gap',R.pos]:[key,'in',0]; }
function placeWorld(ms=700){       // put the camera where V says it should be, if it isn't there already
  syncWorld(V); const p=spotOf(V); if(p){ if(ui.at!==p.join('')) go(p[0],p[1],p[2],ms); } else if(ui.at!=='board') goBoard(ms);
}
const inRun = () => !!(V && (ui.moving || V.run && !ui.peek));
