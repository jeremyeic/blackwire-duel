// ===== GATEWAY: the rules for the System Gateway decks. The card names and what the cards do come from
// Null Signal Games' System Gateway set; the wording here is our own and there is none of their art. =====
// Same shape of state as the first engine (E), so the interface and the links work with both. This block adds its cards to
// E.C and E.UID and makes E's functions look at S.set to decide whose rules count.
//   set: 's' the starter decks, plus any of 'b' (booster packs), 'm' (the rest of the cards), 'c' (characters), e.g. 'sbc'
// SG.exec(S,a) changes S in place without checking; SG.apply checks the move first and works on a copy.
// How it runs: every choice waits in S.pend; when nothing is waiting, flow() carries on from S.run.st (the stage of the run).
const SG = (() => {
const CENTRAL = E.CENTRAL, HANDMAX = 5, MAXSITES = 5, LOGMAX = 160, C0 = E.C;
const plural = E.plural, opp = E.opp;
const C = {
  // ---- Syndicate: projects
  offworld:{s:'A',k:'project',n:'Offworld Office',req:4,pts:2,d:'When scored, the Syndicate gains 7 credits.'},
  sam:{s:'A',k:'project',n:'Send a Message',req:5,pts:3,d:'When it’s scored or stolen, the Syndicate may wake up 1 firewall for free.'},
  hub:{s:'A',k:'project',n:'Superconducting Hub',req:3,pts:1,d:'When scored, the Syndicate may draw 2 cards. From then on they can hold 2 more cards at the end of a turn.'},
  orbital:{s:'A',k:'project',n:'Orbital Superiority',req:4,pts:2,d:'When scored: 4 damage if the Ghost is tagged. If not, they get 1 tag.'},
  luminal:{s:'A',k:'project',n:'Luminal Transubstantiation',req:3,pts:2,d:'When scored, the Syndicate gains 3 actions, but nothing else can be scored this turn.'},
  serum:{s:'A',k:'project',n:'Longevity Serum',req:3,pts:2,d:'When scored, the Syndicate may throw away any cards from their hand, then shuffle up to 3 cards from the Archive into Research.'},
  headline:{s:'A',k:'project',n:'Tomorrow’s Headline',req:3,pts:2,d:'When it’s scored or stolen, the Ghost gets 1 tag.'},
  law:{s:'A',k:'project',n:'Above the Law',req:3,pts:2,d:'When scored, the Syndicate may trash 1 of the Ghost’s contacts.'},
  // ---- Syndicate: assets
  nico:{s:'A',k:'asset',n:'Nico Campaign',rez:2,trash:2,load:9,take:3,d:'When activated, load 9 credits onto it. At the start of each Syndicate turn, take 3. When it’s empty it’s trashed and the Syndicate draws a card.'},
  urtica:{s:'A',k:'asset',n:'Urtica Cipher',rez:0,trash:2,adv:true,trap:1,base:2,d:'A trap. When the Ghost finds it in a site it deals 2 damage, plus 1 for each time it has been advanced. It works face-down.'},
  regolith:{s:'A',k:'asset',n:'Regolith Mining License',rez:2,trash:3,load:15,use:1,d:'When activated, load 15 credits onto it. 1 action: take 3 of them. Trashed when empty.'},
  spin:{s:'A',k:'asset',n:'Spin Doctor',rez:0,trash:2,uniq:1,use:0,d:'When activated, the Syndicate draws 2 cards. It can leave the game for good to shuffle up to 2 cards from the Archive into Research.'},
  clear:{s:'A',k:'asset',n:'Clearinghouse',rez:0,trash:3,adv:true,d:'It can be advanced. At the start of a Syndicate turn it can be trashed to deal 1 damage for each time it has been advanced.'},
  // ---- Syndicate: upgrades
  manegarm:{s:'A',k:'upg',n:'Manegarm Skunkworks',rez:2,trash:3,uniq:1,d:'When the Ghost reaches this server, the run ends unless they pay 5 credits or spend 2 actions.'},
  amaze:{s:'A',k:'upg',n:'AMAZE Amusements',rez:1,trash:3,uniq:1,d:'If the Ghost steals a project during a run on this server, they get 2 tags when the run ends, even if they trash this card.'},
  void:{s:'A',k:'upg',n:'Anoetic Void',rez:0,trash:1,uniq:1,d:'When the Ghost reaches this server, the Syndicate may pay 2 credits and throw away 2 cards from their hand to end the run.'},
  mala:{s:'A',k:'upg',n:'Malapert Data Vault',rez:1,trash:4,uniq:1,d:'When a project is scored in this site, the Syndicate may take any card that isn’t a project from Research.'},
  // ---- Syndicate: firewalls
  bran:{s:'A',k:'fw',t:'wall',n:'Brân 1.0',rez:6,str:6,bio:1,subs:[['bran'],['end'],['end']],d:'The Ghost can spend 1 action to cut 1 line.'},
  palisade:{s:'A',k:'fw',t:'wall',n:'Palisade',rez:3,str:2,subs:[['end']],d:'2 stronger in front of a site.'},
  ping:{s:'A',k:'fw',t:'wall',n:'Ping',rez:2,str:1,subs:[['end']],d:'If it wakes up during a run on its server, the Ghost gets 1 tag.'},
  pharos:{s:'A',k:'fw',t:'wall',n:'Pharos',rez:7,str:5,adv:true,subs:[['tag',1],['end'],['end']],d:'It can be advanced. With 3 or more advances it’s 5 stronger.'},
  diviner:{s:'A',k:'fw',t:'lock',n:'Diviner',rez:2,str:3,subs:[['odd']]},
  white:{s:'A',k:'fw',t:'lock',n:'Whitespace',rez:2,str:0,subs:[['lose',3],['poor',6]]},
  funhouse:{s:'A',k:'fw',t:'lock',n:'Funhouse',rez:5,str:4,subs:[['tagpay',4]],d:'When the Ghost meets it, the run ends unless they take 1 tag.'},
  karuna:{s:'A',k:'fw',t:'hunter',n:'Karunā',rez:4,str:3,subs:[['dj',2],['dmg',2]]},
  tithe:{s:'A',k:'fw',t:'hunter',n:'Tithe',rez:1,str:1,subs:[['dmg',1],['gain',1]]},
  ansel:{s:'A',k:'fw',t:'hunter',n:'Ansel 1.0',rez:6,str:4,bio:1,subs:[['ant'],['ani'],['lockd']],d:'The Ghost can spend 1 action to cut 1 line.'},
  ballista:{s:'A',k:'fw',t:'hunter',n:'Ballista',rez:5,str:4,subs:[['bal']]},
  // ---- Syndicate: operations
  hedge:{s:'A',k:'op',n:'Hedge Fund',cost:5,gain:9,d:'Gain 9 credits.'},
  subsidy:{s:'A',k:'op',n:'Government Subsidy',cost:10,gain:15,d:'Gain 15 credits.'},
  seamless:{s:'A',k:'op',n:'Seamless Launch',cost:1,d:'Put 2 advances on 1 card that wasn’t installed this turn.'},
  trail:{s:'A',k:'op',n:'Public Trail',cost:4,needRun:true,d:'Play only if the Ghost made a successful run during their last turn. They pay 8 credits or get 1 tag.'},
  plano:{s:'A',k:'op',n:'Predictive Planogram',cost:0,d:'Gain 3 credits or draw 3 cards. If the Ghost is tagged, the Syndicate may do both.'},
  retrib:{s:'A',k:'op',n:'Retribution',cost:1,needTag:true,d:'Play only if the Ghost is tagged. Trash 1 of their programs or pieces of gear.'},
  sprint:{s:'A',k:'op',n:'Sprint',cost:0,d:'Draw 3 cards, then shuffle 2 cards from your hand into Research.'},
  hansei:{s:'A',k:'op',n:'Hansei Review',cost:5,gain:10,d:'Gain 10 credits, then throw away 1 card from your hand.'},
  spike:{s:'A',k:'op',n:'Neurospike',cost:3,d:'Deal damage equal to the points you have scored this turn.'},
  // ---- Ghost: breakers
  cleaver:{s:'B',k:'prog',n:'Cleaver',cost:3,mem:1,brk:'wall',str:3,bc:1,bn:2,boost:[2,1]},
  carmen:{s:'B',k:'prog',n:'Carmen',cost:5,mem:1,brk:'hunter',str:2,bc:1,boost:[2,3],d:'Costs 2 less if you made a successful run this turn.'},
  unity:{s:'B',k:'prog',n:'Unity',cost:3,mem:1,brk:'lock',str:1,bc:1,boost:[1,'n']},
  mayfly:{s:'B',k:'prog',n:'Mayfly',cost:1,mem:2,brk:'any',str:1,bc:1,boost:[1,1],d:'If you use it to cut a line, it’s trashed when the run ends.'},
  buzzsaw:{s:'B',k:'prog',n:'Buzzsaw',cost:4,mem:1,brk:'lock',str:3,bc:1,bn:2,boost:[3,1]},
  marjanah:{s:'B',k:'prog',n:'Marjanah',cost:0,mem:1,brk:'wall',str:1,bc:2,boost:[1,1],d:'Cutting costs 1 less if you made a successful run this turn.'},
  echelon:{s:'B',k:'prog',n:'Echelon',cost:3,mem:1,brk:'hunter',str:0,bc:1,boost:[3,2],d:'1 stronger for each breaker you have installed, itself included.'},
  // ---- Ghost: other programs
  leech:{s:'B',k:'prog',n:'Leech',cost:1,mem:1,virus:1,d:'Each successful run on Research, the Boardroom or the Archive puts a counter on it. Spend a counter to make the firewall in front of you 1 weaker.'},
  conduit:{s:'B',k:'prog',n:'Conduit',cost:4,mem:1,virus:1,use:1,d:'After each successful run on Research, it gets a counter. 1 action: run Research, and see 1 more card for each counter.'},
  botulus:{s:'B',k:'prog',n:'Botulus',cost:2,mem:1,virus:1,troj:1,grow:1,d:'Goes on a firewall. It gets a counter when installed and at the start of each of your turns. Spend a counter to cut 1 line of that firewall.'},
  tranq:{s:'B',k:'prog',n:'Tranquilizer',cost:2,mem:1,virus:1,troj:1,grow:1,d:'Goes on a firewall. It gets a counter when installed and at the start of each of your turns. With 3 or more, it puts that firewall back to sleep each time.'},
  ferment:{s:'B',k:'prog',n:'Fermenter',cost:1,mem:1,virus:1,grow:1,use:1,d:'It gets a counter when installed and at the start of each of your turns. 1 action: trash it for 2 credits per counter.'},
  // ---- Ghost: gear
  penny:{s:'B',k:'gear',n:'Pennyshaver',cost:3,mu:1,console:1,uniq:1,use:1,d:'+1 memory. Each successful run puts 1 credit on it. 1 action: add 1 more, then take them all. A second console replaces the first.'},
  carniv:{s:'B',k:'gear',n:'Carnivore',cost:4,mu:1,console:1,uniq:1,d:'+1 memory. Once a turn, throw away 2 cards from your hand to trash the card you’re looking at. A second console replaces the first.'},
  panto:{s:'B',k:'gear',n:'Pantograph',cost:2,mu:1,console:1,uniq:1,d:'+1 memory. When a project is scored or stolen, gain 1 credit, and you may install a card. A second console replaces the first.'},
  dock:{s:'B',k:'gear',n:'Docklands Pass',cost:2,uniq:1,d:'Your first look into the Boardroom each turn shows you 1 more card.'},
  dzmz:{s:'B',k:'gear',n:'DZMZ Optimizer',cost:2,mu:1,d:'+1 memory. The first program you install each turn costs 1 less.'},
  t400:{s:'B',k:'gear',n:'T400 Memory Diamond',cost:2,mu:1,d:'+1 memory, and you can hold 1 more card at the end of your turn.'},
  // ---- Ghost: contacts
  redteam:{s:'B',k:'contact',n:'Red Team',cost:5,load:12,use:1,d:'When installed, load 12 credits onto it. 1 action: run Research, the Boardroom or the Archive if you haven’t yet this turn. If it succeeds, take 3 credits.'},
  telework:{s:'B',k:'contact',n:'Telework Contract',cost:1,load:9,use:1,d:'When installed, load 9 credits onto it. Once a turn, 1 action: take 3 of them.'},
  smart:{s:'B',k:'contact',n:'Smartware Distributor',cost:0,use:1,d:'1 action: put 3 credits on it. At the start of each of your turns, take 1 of them.'},
  plastic:{s:'B',k:'contact',n:'Verbal Plasticity',cost:3,uniq:1,d:'The first time you use an action to draw each turn, draw 2 cards.'},
  cookbook:{s:'B',k:'contact',n:'Cookbook',cost:1,uniq:1,d:'Each virus you install gets an extra counter.'},
  // ---- Ghost: events
  gamble:{s:'B',k:'event',n:'Sure Gamble',cost:5,gain:9,d:'Gain 9 credits.'},
  comm:{s:'B',k:'event',n:'Creative Commission',cost:1,gain:5,tire:1,d:'Gain 5 credits. Then lose 1 action, if you have one left.'},
  vrcat:{s:'B',k:'event',n:'VRcation',cost:1,drawN:4,tire:1,d:'Draw 4 cards. Then lose 1 action, if you have one left.'},
  tread:{s:'B',k:'event',n:'Tread Lightly',cost:1,run:'any',tax:3,d:'Run any server. Firewalls cost the Syndicate 3 more to wake up during this run.'},
  overclock:{s:'B',k:'event',n:'Overclock',cost:1,run:'any',oc:5,d:'Run any server, with 5 extra credits to spend during the run.'},
  jailb:{s:'B',k:'event',n:'Jailbreak',cost:0,run:'RH',more:1,drw:1,d:'Run Research or the Boardroom. If it succeeds, draw a card and see 1 more card there.'},
  wildcat:{s:'B',k:'event',n:'Wildcat Strike',cost:2,d:'The Syndicate chooses for you: gain 6 credits, or draw 4 cards.'},
  favor:{s:'B',k:'event',n:'Mutual Favor',cost:0,d:'Find a breaker in your deck and show it. It goes to your hand, or you may install it right away if you made a successful run this turn.'},
};
for(const [id,c] of Object.entries(C)){ c.id=id; c.g=1; if(C0[id]) throw new Error('card id used twice: '+id); }
// ---- the characters
const WHO = {
  hb:{s:'A',n:'Haas-Bioroid',t:'Precision Design',d:'You can hold 1 more card at the end of a turn. When you score, you may take 1 card back from the Archive.'},
  jin:{s:'A',n:'Jinteki',t:'Restoring Humanity',d:'At the end of your turn, gain 1 credit if there’s a face-down card in the Archive.'},
  nbn:{s:'A',n:'NBN',t:'Reality Plus',d:'The first time the Ghost is tagged each turn, gain 2 credits or draw 2 cards.'},
  wey:{s:'A',n:'Weyland Consortium',t:'Built to Last',d:'When you advance a card that has no advances yet, gain 2 credits.'},
  loup:{s:'B',n:'René “Loup” Arcemont',t:'Party Animal',d:'The first time each turn you trash a card you’re looking at, gain 1 credit and draw a card.'},
  zah:{s:'B',n:'Zahya Sadeghi',t:'Versatile Smuggler',d:'Once a turn, after a run on Research or the Boardroom, gain 1 credit for each card you looked at.'},
  tao:{s:'B',n:'Tāo Salonga',t:'Telepresence Magician',d:'When a project is scored or stolen, you may swap 2 firewalls.'},
};
for(const [id,c] of Object.entries(WHO)) c.id=id;
// ---- the decks: [card, copies]. Starter and booster lists are the printed ones; 'm' is the rest of the set, our own count of copies.
const LISTS = {
  A:{s:[['offworld',3],['sam',2],['hub',2],['nico',2],['urtica',2],['regolith',2],['bran',2],['diviner',2],['karuna',2],['palisade',3],['tithe',2],['white',2],['seamless',2],['subsidy',2],['hedge',3],['manegarm',1]],
     b:[['orbital',2],['funhouse',2],['trail',2],['plano',2],['retrib',1],['amaze',1]],
     m:[['luminal',1],['serum',1],['headline',1],['law',1],['ansel',1],['ping',2],['ballista',2],['pharos',1],['spin',2],['clear',2],['sprint',1],['hansei',2],['spike',1],['void',1],['mala',1]]},
  B:{s:[['tread',2],['comm',2],['vrcat',2],['overclock',2],['jailb',3],['gamble',3],['dock',1],['penny',1],['cleaver',2],['carmen',2],['unity',2],['mayfly',2],['redteam',1],['telework',2],['smart',2],['plastic',1]],
     b:[['wildcat',2],['favor',2],['dzmz',2],['leech',2],['conduit',2]],
     m:[['carniv',1],['panto',1],['botulus',3],['buzzsaw',2],['ferment',3],['cookbook',2],['marjanah',2],['tranq',2],['echelon',2],['t400',2]]}};
const FIRST = E.UID.length, UID = E.UID, POOL = {A:{},B:{}};        // this set's card numbers follow the first deck's
for(const s of ['A','B']) for(const g of ['s','b','m']){ POOL[s][g]=[]; for(const [id,n] of LISTS[s][g]) for(let i=0;i<n;i++){ POOL[s][g].push(UID.length); UID.push(id); } }
const SPLIT = POOL.B.s[0];
Object.assign(C0,C);
const cardOf = u => C0[UID[u]], uSide = u => u<FIRST ? (u<30?'A':'B') : u<SPLIT ? 'A' : 'B';
const deckOf = (set,s) => ['s','b','m'].filter(g=>set.includes(g)).flatMap(g=>POOL[s][g]);
const winAt = S => !S.set || /[bm]/.test(S.set) ? 7 : 6;
// the one character in a "new game" message that says which cards are in play: '1' the first deck, 'a' to 'h' these
const setCode = set => !set ? '1' : String.fromCharCode(97+(set.includes('b')?1:0)+(set.includes('m')?2:0)+(set.includes('c')?4:0));
const setFrom = ch => { const n=String(ch||'').charCodeAt(0)-97; return !(n>=0&&n<8) ? null : 's'+(n&1?'b':'')+(n&2?'m':'')+(n&4?'c':''); };
const cleanSet = s => !s ? null : setFrom(setCode(String(s)));

// ---------- small helpers
function rnd(S){ let t=(S.rng=(S.rng+0x6D2B79F5)|0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function shuffle(a,S){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd(S)*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
const isC = k => k==='R'||k==='H'||k==='X';
const site = (S,k) => isC(k)?null:S.sites[+k]||null;
const iceOf = (S,k) => isC(k)?S.srv[k]:(S.sites[+k]||{}).ice;
const upsOf = (S,k) => isC(k)?S.ups[k]:(S.sites[+k]||{}).ups||[];
const servers = S => [...CENTRAL, ...S.sites.map((_,i)=>String(i))];
const srvName = E.srvName;
const log = (S,w,t,x,xs) => { if(/^[^a-z]/.test(t)) w=null; const l={w,t,v:S.v,n:S.turn}; if(x){ l.x=x; l.xs=xs; } S.log.push(l);      // x: a fuller line for side xs only
  if(S.log.length>LOGMAX) S.log.splice(0,S.log.length-LOGMAX); };
const fx = (S,f) => { S.fx.push(f); };
const drop = (a,u) => { const i=a.indexOf(u); if(i>=0) a.splice(i,1); return i>=0; };
const count = (S,id) => { let n=0; for(const x of S.B.rig) if(UID[x.u]===id) n++; return n; };
const has = (S,id) => S.B.rig.some(x=>UID[x.u]===id);
const memMax = S => { let n=4; for(const x of S.B.rig) n+=C0[UID[x.u]].mu||0; return n; };
const memUsed = S => { let n=0; for(const x of S.B.rig){ const c=C0[UID[x.u]]; if(c.k==='prog') n+=c.mem; } return n; };
const nBrk = S => { let n=0; for(const x of S.B.rig) if(C0[UID[x.u]].brk) n++; return n; };
const handMax = (S,w) => HANDMAX + (w==='A' ? 2*S.A.scored.filter(u=>UID[u]==='hub').length+(S.A.id==='hb'?1:0) : count(S,'t400'));
const avail = S => S.B.cred+(S.run?S.run.oc:0);                       // what the Ghost can spend right now
const ask = (S,k,who,o) => { if(S.winner) return; S.pend.push(Object.assign({k,who},o)); };
// kn: hidden cards the other side has seen, while their place is still known. kb: those of them the Syndicate doesn't know about.
const know = (S,u,mine) => { if(mine){ if(!S.kn.includes(u)){ S.kn.push(u); S.kb.push(u); } } else { if(!S.kn.includes(u)) S.kn.push(u); drop(S.kb,u); } };
const forget = (S,u) => { drop(S.kn,u); drop(S.kb,u); };
const allIce = S => servers(S).flatMap(k=>iceOf(S,k).map((I,p)=>({I,k,p})));
const findIce = (S,u) => { for(const k of CENTRAL){ const a=S.srv[k]; for(let p=0;p<a.length;p++) if(a[p].u===u) return {I:a[p],k,p}; } for(let i=0;i<S.sites.length;i++){ const a=S.sites[i].ice; for(let p=0;p<a.length;p++) if(a[p].u===u) return {I:a[p],k:String(i),p}; } return null; };
// where one of the Syndicate's cards is: hand, deck, arch, ice, root or up
function loc(S,u){
  if(S.A.hand.includes(u)) return {z:'hand',k:'H'}; if(S.A.deck.includes(u)) return {z:'deck',k:'R'}; if(S.A.arch.includes(u)) return {z:'arch',k:'X'};
  for(const k of servers(S)){ const s=site(S,k); if(s&&s.root&&s.root.u===u) return {z:'root',k,o:s.root}; const x=upsOf(S,k).find(y=>y.u===u); if(x) return {z:'up',k,o:x}; const p=iceOf(S,k).findIndex(I=>I.u===u); if(p>=0) return {z:'ice',k,p,o:iceOf(S,k)[p]}; }
  return {z:'none'};
}
const where = (S,u) => loc(S,u).k||null;

// ---------- a new game: characters (if on), then the opening hands, each of which may be drawn again once
function newGame(o){
  const set=cleanSet(o.set), S={id:o.gid, set, v:0, rng:E.seedOf('bw:'+set+':'+o.gid), phase:'play', cur:'A', clicks:0, turn:0, siteNo:0, dealt:false,
    A:{cred:5, hand:[], deck:[], arch:[], fd:[], scored:[], pts:0, id:null, gone:[]},
    B:{cred:5, hand:[], deck:[], heap:[], scored:[], pts:0, tags:0, rig:[], id:null},
    srv:{R:[],H:[],X:[]}, ups:{R:[],H:[],X:[]}, sites:[], run:null, pend:[], winner:null, log:[], fx:[], by:null, kn:[], kb:[],
    flags:{start:false,ok:false,lastOk:false,hq:false,dz:false,dr:false,ran:'',loup:false,carn:false,zah:false,nbn:false,sc:0,nos:false}};
  S.A.deck=shuffle(deckOf(set,'A').slice(),S); S.B.deck=shuffle(deckOf(set,'B').slice(),S);
  log(S,null,`First to ${winAt(S)} points wins.`);
  if(set.includes('c')){ ask(S,'who','A'); ask(S,'who','B'); }
  flow(S); return S;
}
function deal(S,w){ for(let i=0;i<5;i++) S[w].hand.push(S[w].deck.shift()); }

// ---------- the pieces of the rules
function win(S,who,how){ if(S.winner) return; S.winner={who,how}; S.phase='over'; S.run=null; S.pend=[];
  if(S.q) return; log(S,who,{points:`reaches ${winAt(S)} points and wins!`,flatline:'wins: the Ghost is flatlined.',drain:'wins: the Syndicate’s Research is empty.'}[how]); fx(S,{k:'win',who,how}); }
function gain(S,w,n,why){ if(!n) return; S[w].cred+=n; if(S.q) return; fx(S,{k:'cred',who:w,d:n}); if(why) log(S,w,why); }
function pay(S,w,n){ if(!n) return; let m=n; if(w==='B'&&S.run&&S.run.oc){ const t=Math.min(S.run.oc,m); S.run.oc-=t; m-=t; } if(S[w].cred<m) throw new Error('Not enough credits'); S[w].cred-=m; S.q||fx(S,{k:'cred',who:w,d:-n}); }
function draw(S,w,n){ let d=0; const p=S[w]; while(d<n&&p.deck.length){ const u=p.deck.shift(); p.hand.push(u); d++; S.q||fx(S,{k:'draw',who:w,u}); } if(w==='A'&&d<n) win(S,'B','drain'); return d; }      // the Syndicate loses when it has to draw and can't
function toArch(S,u,down){ S.A.arch.push(u); if(down){ S.A.fd.push(u); forget(S,u); } }
function reshuffle(S,w){ const d=S[w].deck; S.kn=S.kn.filter(u=>!d.includes(u)); S.kb=S.kb.filter(u=>!d.includes(u)); shuffle(d,S); }
function prune(S){ if(S.sites.some(s=>!s.root&&!s.ice.length&&!s.ups.length)) S.sites=S.sites.filter(s=>s.root||s.ice.length||s.ups.length); }
function trashRig(S,u){ const x=S.B.rig.find(y=>y.u===u); if(!x) return; S.B.rig=S.B.rig.filter(y=>y!==x); S.B.heap.push(u); }
function damage(S,n,src){          // returns the cards lost
  if(n<=0) return []; const h=S.B.hand;
  if(n>h.length){ if(!S.q) log(S,'A',`deals ${n} damage${src?' with '+src:''}, more than the Ghost’s ${plural(h.length,'card')} in hand.`); S.B.heap.push(...h.splice(0)); S.q||fx(S,{k:'dmg',n}); win(S,'A','flatline'); return []; }
  const lost=[]; for(let i=0;i<n;i++) lost.push(h.splice(Math.floor(rnd(S)*h.length),1)[0]);
  S.B.heap.push(...lost); lost.forEach(u=>forget(S,u));
  if(!S.q){ fx(S,{k:'dmg',n,lost}); log(S,'A',`deals ${n} damage${src?' with '+src:''}: the Ghost loses ${lost.map(u=>cardOf(u).n).join(', ')}.`); }
  return lost;
}
function addTag(S,n,src){ S.B.tags+=n; if(!S.q){ fx(S,{k:'tag',n}); log(S,'A',`gives the Ghost ${plural(n,'tag')}${src?' ('+src+')':''}.`); }
  if(S.A.id==='nbn'&&!S.flags.nbn){ S.flags.nbn=true; ask(S,'nbn','A'); } }
function wake(S,o,k,extra=0){      // turn a face-down card on, if it can be paid for
  const c=cardOf(o.u), n=c.rez+extra; if(S.A.cred<n) return false; pay(S,'A',n); wakeFree(S,o,k,n); return true; }
function wakeFree(S,o,k,n){ const c=cardOf(o.u); o.rez=true; forget(S,o.u); if(c.load) o.cred=c.load;
  if(!S.q){ log(S,'A',`activates ${c.n}${n?' for '+plural(n,'credit'):''}${c.load?` and loads ${c.load} credits onto it`:''}.`); fx(S,{k:'rez',u:o.u}); }
  if(c.uniq&&c.k!=='fw') for(const q of servers(S)){ const s=site(S,q); if(s&&s.root&&s.root!==o&&s.root.rez&&UID[s.root.u]===c.id){ toArch(S,s.root.u); s.root=null; }
    const y=upsOf(S,q), z=y.findIndex(x=>x!==o&&x.rez&&UID[x.u]===c.id); if(z>=0){ toArch(S,y[z].u); y.splice(z,1); } }
  if(!S.run) prune(S);
  if(c.id==='spin'){ const d=draw(S,'A',2); S.q||S.winner||log(S,'A',`draws ${plural(d,'card')} (Spin Doctor).`); }
  if(c.id==='ping'&&S.run&&S.run.k===k) addTag(S,1,'Ping'); }
function used(S,st){ // an asset that has run out
  const r=st.root, c=cardOf(r.u); st.root=null; toArch(S,r.u); S.q||log(S,'A',`${c.n} is empty and goes to the Archive.`); if(c.id==='nico'){ const d=draw(S,'A',1); if(d) S.q||S.winner||log(S,'A','draws a card (Nico Campaign).'); } }

function startTurn(S,w){
  S.cur=w; S.turn++; S.clicks=w==='A'?3:4; const f=S.flags; f.hq=f.dz=f.dr=f.loup=f.carn=f.zah=f.nbn=f.nos=f.ok=false; f.sc=0; f.ran='';
  S.q||fx(S,{k:'turn',who:w,n:S.turn});
  if(w==='A'){
    for(const st of S.sites){ const r=st.root; if(r&&!r.rez&&r.arm&&S.A.cred>=cardOf(r.u).rez&&!(UID[r.u]==='spin'&&S.A.deck.length<3)) wake(S,r,null);      // Spin Doctor never draws the last cards by itself
      if(S.winner) return; }
    for(const st of S.sites){ const r=st.root; if(!r||!r.rez) continue; const c=cardOf(r.u);
      if(c.take){ const t=Math.min(c.take,r.cred); r.cred-=t; gain(S,'A',t,`takes ${t} credits from ${c.n} (${r.cred} left).`); if(r.cred<=0) used(S,st); if(S.winner) return; }
      else if(c.id==='clear'&&r.prog) ask(S,'clear','A',{no:st.no}); }
    prune(S); f.start=true;                       // the free card comes after everything that happens when a turn begins
  } else {
    for(const x of S.B.rig.slice()){ const c=cardOf(x.u);
      if(c.id==='smart'&&x.cred){ x.cred--; gain(S,'B',1,`takes 1 credit from ${c.n} (${x.cred} left).`); }
      if(c.grow) grow(S,x,1); }
    S.q||log(S,'B','starts their turn with 4 actions.');
  }
}
function firstDraw(S){ S.flags.start=false; prune(S); draw(S,'A',1); if(S.winner) return; S.q||log(S,'A',`starts turn ${Math.ceil(S.turn/2)} and draws 1 card.`); ripe(S); }
function grow(S,x,n){ x.vir+=n; if(UID[x.u]!=='tranq'||x.vir<3) return; const h=findIce(S,x.host); if(h&&h.I.rez){ h.I.rez=false; h.I.arm=true; know(S,h.I.u); if(!S.q){ log(S,'B',`puts ${cardOf(h.I.u).n} back to sleep (Tranquilizer).`); fx(S,{k:'derez',u:h.I.u}); } } }
function ripe(S){ if(S.flags.nos) return; for(let i=0;i<S.sites.length&&!S.winner;i++){ const r=S.sites[i].root; if(r&&cardOf(r.u).k==='project'&&r.prog>=cardOf(r.u).req){ score(S,i); i=-1; if(S.flags.nos) return; } } }
function endTurn(S){ const w=S.cur; if(S[w].hand.length>handMax(S,w)){ ask(S,'disc',w); return; }
  if(w==='B') S.flags.lastOk=S.flags.ok; else if(S.A.id==='jin'&&S.A.fd.length) gain(S,'A',1,'gains 1 credit (Jinteki).');
  startTurn(S,opp(w)); }
const checkWin = (S,w) => { if(S[w].pts>=winAt(S)) win(S,w,'points'); };
function score(S,i){
  const st=S.sites[i], r=st.root, c=cardOf(r.u), vault=st.ups.find(x=>UID[x.u]==='mala'); if(vault&&!vault.rez&&vault.arm) wake(S,vault,null);
  st.root=null; S.A.scored.push(r.u); forget(S,r.u); S.A.pts+=c.pts; S.flags.sc+=c.pts;
  if(!S.q){ fx(S,{k:'score',who:'A',u:r.u,site:st.no}); log(S,'A',`scores ${c.n} for ${plural(c.pts,'point')} (${S.A.pts} of ${winAt(S)}).`); }
  checkWin(S,'A'); if(S.winner) return;
  switch(c.id){
    case 'offworld': gain(S,'A',7,'gains 7 credits from Offworld Office.'); break;
    case 'hub': ask(S,'hub','A'); break;
    case 'sam': ask(S,'sam','A'); break;
    case 'orbital': if(S.B.tags) damage(S,4,c.n); else addTag(S,1,c.n); break;
    case 'luminal': S.clicks+=3; S.flags.nos=true; S.q||log(S,'A','gains 3 actions.'); break;
    case 'serum': ask(S,'serT','A'); break;
    case 'headline': addTag(S,1,c.n); break;
    case 'law': ask(S,'law','A'); break;
  }
  if(S.winner) return;
  if(S.A.id==='hb') ask(S,'hb','A'); if(vault&&vault.rez) ask(S,'mala','A'); afterPoints(S); if(!S.run) prune(S);
}
function afterPoints(S){ if(S.B.id==='tao') ask(S,'tao','B'); if(has(S,'panto')){ gain(S,'B',1,'gains 1 credit from Pantograph.'); ask(S,'pan','B'); } }
function pull(S,u){ // take a Syndicate card out of wherever it is
  const l=loc(S,u); if(l.z==='hand') drop(S.A.hand,u); else if(l.z==='deck') drop(S.A.deck,u); else if(l.z==='arch'){ drop(S.A.arch,u); drop(S.A.fd,u); } else if(l.z==='root') site(S,l.k).root=null; else if(l.z==='up') upsOf(S,l.k).splice(upsOf(S,l.k).indexOf(l.o),1); else if(l.z==='ice') iceOf(S,l.k).splice(l.p,1); return l; }
function steal(S,u){ const c=cardOf(u), l=pull(S,u); forget(S,u); S.B.scored.push(u); S.B.pts+=c.pts; S.run.stole=true;
  if(!S.q){ fx(S,{k:'steal',u,from:l.k}); log(S,'B',`steals ${c.n} for ${plural(c.pts,'point')} (${S.B.pts} of ${winAt(S)}).`); }
  checkWin(S,'B'); if(S.winner) return; afterPoints(S); if(c.id==='headline') addTag(S,1,c.n); if(c.id==='sam') ask(S,'sam','A'); }      // the player whose turn it is goes first
function trashSeen(S,u){ pull(S,u); forget(S,u); toArch(S,u); S.q||fx(S,{k:'trasha',u}); if(S.B.id==='loup'&&!S.flags.loup){ S.flags.loup=true; gain(S,'B',1); const d=draw(S,'B',1); S.q||log(S,'B',`gains 1 credit${d?' and draws a card':''} (Loup).`); } }

// ---------- installing
function installA(S,u,to,o={}){    // o.free: no cost; the card leaves the hand or the Archive
  const c=cardOf(u), open=S.A.arch.includes(u)&&!S.A.fd.includes(u), what=t=>open?`installs ${c.n} from the Archive, face-down,`:`installs a ${t}`, n=o.free?0:installCost(S,u,to); if(n==null) throw new Error('Can’t install there'); pay(S,'A',n); drop(S.A.hand,u); drop(S.A.arch,u); drop(S.A.fd,u); forget(S,u);
  let k=to; if(k==='n'){ S.sites.push({no:++S.siteNo, ice:[], root:null, ups:[]}); k=String(S.sites.length-1); }
  if(c.k==='fw'){ const I={u,rez:false,arm:true,prog:0,t:S.turn}, ice=iceOf(S,k); if(o.at!=null) ice.splice(o.at,0,I); else ice.push(I); S.q||log(S,'A',`${what('firewall')} in front of ${srvName(S,k)}${n?` (paying ${plural(n,'credit')} for the ones already there)`:''}.`); }
  else if(c.k==='upg'){ upsOf(S,k).push({u,rez:false,arm:true,prog:0,t:S.turn}); S.q||log(S,'A',`${what('face-down card')} in ${srvName(S,k)}.`); }
  else { const st=site(S,k); if(st.root){ const x=st.root; toArch(S,x.u,!x.rez); S.q||log(S,'A',`trashes ${x.rez?cardOf(x.u).n:'a face-down card'} from ${srvName(S,k)} to make room.`); }
    st.root={u,rez:false,arm:c.k==='asset'&&!c.trap,prog:0,cred:0,t:S.turn}; S.q||log(S,'A',`${what('face-down card')} in ${srvName(S,k)}.`); }
  if(open) know(S,u);
  S.q||fx(S,{k:'install',who:'A',u,srv:k});
}
function installCost(S,u,to){ const c=cardOf(u);
  if(c.k==='fw'){ if(to==='n') return S.sites.length<MAXSITES?0:null; const ice=iceOf(S,to); return ice?ice.length:null; }
  if(c.k==='upg') return to==='n'?(S.sites.length<MAXSITES?0:null):isC(to)||site(S,to)?0:null;
  if(c.k==='project'||c.k==='asset') return to==='n'?(S.sites.length<MAXSITES?0:null):isC(to)||!site(S,to)?null:0;
  return null; }
const priceB = (S,u) => { const c=cardOf(u); let n=c.cost; if(c.id==='carmen'&&S.flags.ok) n-=2; if(c.k==='prog'&&!S.flags.dz) n-=count(S,'dzmz'); return Math.max(0,n); };
function ghostInstallOK(S,u){ const c=cardOf(u);
  if(c.k==='prog'&&c.mem>memMax(S)) return 'Not enough memory'; if(c.troj&&!allIce(S).length) return 'There’s no firewall to put it on'; if(avail(S)<priceB(S,u)) return 'Not enough credits'; return null; }
function installB(S,u,host){
  const c=cardOf(u), n=priceB(S,u); pay(S,'B',n); drop(S.B.hand,u); drop(S.B.deck,u); forget(S,u);
  for(const x of S.B.rig.slice()) if(c.uniq&&UID[x.u]===c.id||c.console&&cardOf(x.u).console){ trashRig(S,x.u); S.q||log(S,'B',`trashes ${cardOf(x.u).n} to make room.`); }
  const x={u,cred:c.load||0,vir:0,t:0,host:host==null?null:host}; S.B.rig.push(x); if(c.k==='prog') S.flags.dz=true;
  if(!S.q){ const h=host==null?null:findIce(S,host); log(S,'B',`installs ${c.n}${h?` on ${h.I.rez?cardOf(host).n:'a face-down firewall'} at ${srvName(S,h.k)}`:''}${n?' for '+plural(n,'credit'):''}.`); fx(S,{k:'install',who:'B',u}); }
  if(c.virus){ const v=(c.grow?1:0)+(has(S,'cookbook')?1:0); if(v) grow(S,x,v); }
  if(c.k==='prog'&&memUsed(S)>memMax(S)) S.pend.unshift({k:'mem',who:'B',x:u});
}

// ---------- breaking
const iceStr = (S,I,k) => { const c=cardOf(I.u), R=S.run; return Math.max(0,c.str+(c.id==='palisade'&&!isC(k)?2:0)+(c.id==='pharos'&&I.prog>=3?5:0)-(R&&R.weak&&R.k===k&&iceOf(S,k)[R.pos-1]===I?R.weak:0)); };
const strOf = (S,u) => { const h=findIce(S,u); return h?iceStr(S,h.I,h.k):cardOf(u).str; };
const bStr = (S,u) => { const c=cardOf(u); return c.str+(c.id==='echelon'?nBrk(S):0); };
function breakCost(S,bu,fu,n){ const b=cardOf(bu), f=cardOf(fu); if(!b.brk||b.brk!=='any'&&b.brk!==f.t) return null;
  const need=Math.max(0,strOf(S,fu)-bStr(S,bu)), up=b.boost[1]==='n'?Math.max(1,nBrk(S)):b.boost[1], bc=b.id==='marjanah'&&S.flags.ok?1:b.bc; return Math.ceil(need/up)*b.boost[0]+Math.ceil(n/(b.bn||1))*bc; }
const breakers = (S,fu) => S.B.rig.filter(x=>breakCost(S,x.u,fu,0)!=null).map(x=>x.u);
const popc = m => { let n=0; for(;m;m&=m-1) n++; return n; };

// ---------- runs. S.run.st: app (next firewall) enc enc2 subs mv (may leave) door in acc
function startRun(S,k,o={}){
  S.run={k, pos:iceOf(S,k).length, st:'app', tax:o.tax||0, oc:o.oc||0, more:o.more||0, drw:o.drw||0, red:o.red==null?null:o.red, con:o.con==null?null:o.con, cut:0, weak:0, fi:0, acc:null, ai:0, nc:0, nu:0, seen:0, stole:false, amz:false, lockd:false, may:[]};
  if(!S.flags.ran.includes(k)&&isC(k)) S.flags.ran+=k;
  if(!S.q){ log(S,'B',`runs on ${srvName(S,k)}${o.ev?' ('+o.ev+')':''}.`); fx(S,{k:'run',srv:k}); }
}
function stage(S){
  const R=S.run, ice=iceOf(S,R.k);
  switch(R.st){
    case 'app': { if(R.pos<=0){ R.st='door'; return; } const I=ice[R.pos-1], c=cardOf(I.u); S.q||fx(S,{k:'near',p:R.pos-1});
      const woke=!I.rez&&I.arm&&wake(S,I,R.k,R.tax);
      if(I.rez){ R.st='enc'; return; }
      if(!S.q){ log(S,'B','slips past a sleeping firewall.',I.arm&&!woke?`slips past ${c.n}. There weren’t enough credits to wake it.`:null,'A'); fx(S,{k:'slip',p:R.pos-1}); } R.pos--; R.st='mv'; return; }
    case 'enc': R.cut=0; R.weak=0; R.fi=0; R.st='enc2'; if(UID[ice[R.pos-1].u]==='funhouse') ask(S,'fun','B',{r:1}); return;
    case 'enc2': R.st='subs'; ask(S,'enc','B',{r:1}); return;
    case 'subs': { const I=ice[R.pos-1], c=cardOf(I.u); if(R.fi>=c.subs.length){ S.q||fx(S,{k:'pass',p:R.pos-1,u:I.u}); R.pos--; R.weak=0; R.cut=0; R.st='mv'; return; } const i=R.fi++; if(!(R.cut&(1<<i))) sub(S,I,c,i); return; }
    case 'mv': R.st='app'; ask(S,'jack','B',{r:1}); return;
    case 'door': { R.st='in'; const ups=upsOf(S,R.k); S.q||fx(S,{k:'door'}); for(const x of ups) if(!x.rez&&x.arm&&UID[x.u]!=='mala') wake(S,x,R.k); if(ups.some(x=>!x.rez)) S.slept=true;
      const on=id=>ups.some(x=>x.rez&&UID[x.u]===id); if(on('manegarm')) ask(S,'mane','B',{r:1}); if(on('void')&&S.A.cred>=2&&S.A.hand.length>=2) ask(S,'void','A',{r:1}); if(on('amaze')) R.amz=true; return; }
    case 'in': inside(S); return;
    case 'acc': { lineUp(S); if(R.ai>=R.acc.length){ endRun(S,true); return; } const u=R.acc[R.ai], c=cardOf(u), l=loc(S,u), hush=l.z==='deck'; R.seen++; know(S,u,hush);
      if(!S.q){ const n=R.acc.length>1?` (card ${R.ai+1} of ${R.acc.length})`:''; log(S,'B',hush?`looks at a card in Research${n}.`:`accesses ${c.n}${n}.`,hush?`accesses ${c.n}${n}.`:null,'B'); fx(S,{k:'access',u}); }
      if(c.trap&&l.z==='root'){ if(!S.q){ log(S,'A',`springs ${c.n}${l.o.prog?` (advanced ${l.o.prog===1?'once':l.o.prog+' times'})`:''}.`); fx(S,{k:'trap'}); } damage(S,c.base+c.trap*l.o.prog,c.n); if(S.winner) return; }
      ask(S,'acc','B',{r:1}); return; }
  }
}
function sub(S,I,c,i){
  const s=c.subs[i], R=S.run; S.q||fx(S,{k:'sub',u:I.u,i});
  switch(s[0]){
    case 'end': S.q||log(S,'A',`${c.n}: the run ends.`); endRun(S,false); break;
    case 'lose': { const n=Math.min(s[1],S.B.cred); S.B.cred-=n; if(!S.q){ if(n) fx(S,{k:'cred',who:'B',d:-n}); log(S,'A',`${c.n}: the Ghost loses ${plural(n,'credit')}.`); } break; }
    case 'poor': if(S.B.cred<=s[1]){ if(!S.q){ log(S,'A',`${c.n}: the Ghost has ${s[1]} credits or less, so the run ends.`); fx(S,{k:'stop'}); } endRun(S,false); } else S.q||log(S,'A',`${c.n}: the Ghost has more than ${s[1]} credits and keeps going.`); break;
    case 'tag': addTag(S,s[1],c.n); break;
    case 'dmg': damage(S,s[1],c.n); break;
    case 'gain': gain(S,'A',s[1],`gains ${plural(s[1],'credit')} from ${c.n}.`); break;
    case 'odd': { const l=damage(S,1,c.n); if(!S.winner&&l.length&&cardOf(l[0]).cost%2===1){ if(!S.q){ log(S,'A',`${c.n}: ${cardOf(l[0]).n} costs an odd number, so the run ends.`); fx(S,{k:'stop'}); } endRun(S,false); } break; }
    case 'dj': damage(S,s[1],c.n); if(!S.winner) ask(S,'kar','B',{r:1}); break;
    case 'tagpay': ask(S,'tagpay','B',{r:1,n:s[1]}); break;
    case 'bran': ask(S,'bran','A',{r:1}); break;
    case 'ant': ask(S,'ant','A',{r:1}); break;
    case 'ani': ask(S,'ani','A',{r:1}); break;
    case 'lockd': R.lockd=true; S.q||log(S,'A',`${c.n}: nothing can be stolen or trashed for the rest of this run.`); break;
    case 'bal': ask(S,'bal','A',{r:1}); break;
  }
}
// Who is next to be looked at: cards are seen one by one, so what happens in between (a draw, a shuffle) counts.
function lineUp(S){
  const R=S.run, i=R.ai; if(i>=R.nc) return; const seen=R.acc.slice(0,i), ups=R.nu?R.acc.slice(-R.nu):[], pool=R.k==='R'?S.A.deck.filter(u=>!seen.includes(u)):shuffle(S.A.hand.filter(u=>!seen.includes(u)),S);
  if(!pool.length) R.nc=i; R.acc=[...seen,...pool.slice(0,R.nc-i),...ups];
}
function inside(S){
  const R=S.run, k=R.k; S.flags.ok=true; if(!S.q){ log(S,'B',`breaks into ${srvName(S,k)}.`); fx(S,{k:'success',srv:k}); }
  for(const x of S.B.rig){ const id=UID[x.u]; if(id==='penny') x.cred++; else if(id==='leech'&&isC(k)) x.vir++; }
  if(R.red!=null){ const x=S.B.rig.find(y=>y.u===R.red); if(x){ const t=Math.min(3,x.cred); x.cred-=t; gain(S,'B',t,`takes ${t} credits from Red Team (${x.cred} left).`); if(!x.cred) trashRig(S,x.u); } }
  if(R.drw){ const d=draw(S,'B',R.drw); if(d) S.q||log(S,'B','draws a card (Jailbreak).'); }
  const con=R.con==null?null:S.B.rig.find(y=>y.u===R.con); let list=[];
  if(k==='R') R.nc=1+R.more+(con?con.vir:0);
  else if(k==='H'){ let n=1+R.more; if(has(S,'dock')&&!S.flags.hq) n++; S.flags.hq=true; R.nc=n; }
  else if(k==='X'){ const n=S.A.arch.length; S.A.fd=[]; list=S.A.arch.filter(u=>cardOf(u).k==='project'); if(n&&!list.length) S.q||log(S,'B',`looks through the Archive: ${plural(n,'card')}, nothing to steal.`); }      // only projects matter there
  else { const st=site(S,k); if(st.root) list=[st.root.u]; }
  const up=upsOf(S,k).map(x=>x.u); R.nu=up.length; list=list.concat(up); if(!list.length&&!(k==='R'?S.A.deck.length:S.A[k==='H'?'hand':'arch'].length)) S.q||log(S,'B','finds nothing to access.');
  R.acc=list; R.ai=0; R.st='acc';
}
function endRun(S,ok){
  const R=S.run; if(!R) return; const k=R.k; S.pend=S.pend.filter(p=>!p.r); S.run=null;
  if(!S.q){ fx(S,{k:'runend',ok,srv:k}); if(!ok) log(S,'B',`leaves ${srvName(S,k)}: the run is over.`); }
  if(ok&&k==='R') for(const x of S.B.rig) if(UID[x.u]==='conduit') x.vir++;
  for(const u of R.may) if(S.B.rig.some(x=>x.u===u)){ trashRig(S,u); S.q||log(S,'B',`${cardOf(u).n} burns out and is trashed.`); }
  if(R.stole&&R.amz) addTag(S,2,'AMAZE Amusements');
  if(S.B.id==='zah'&&!S.flags.zah&&R.seen&&(k==='R'||k==='H')) ask(S,'zah','B',{n:R.seen});
  prune(S);
}

// ---------- choices: what can be picked (always in the same order on every device), and what picking it does
const NO = {no:1}, FIXED = {disc:1,jack:1,enc:1,acc:1};
const uniqById = us => { const seen={}, out=[]; for(const u of us) if(!seen[UID[u]]){ seen[UID[u]]=1; out.push(u); } return out.sort((a,b)=>a-b); };
const sorted = us => us.slice().sort((a,b)=>a-b), U = us => us.map(u=>({u}));
function opts(S,pd){
  const A=S.A, B=S.B, cr=avail(S), cl=S.clicks;
  switch(pd.k){
    case 'who': return Object.keys(WHO).filter(i=>WHO[i].s===pd.who).map(id=>({id}));
    case 'mull': return [{id:'keep'},{id:'redraw'}];
    case 'hub': return A.deck.length?[{id:'draw'},NO]:[NO];
    case 'sam': return [...U(allIce(S).filter(x=>!x.I.rez).map(x=>x.I.u)),NO];
    case 'serT': return [...U(sorted(A.hand)),NO];
    case 'serS': case 'spin': return pd.n>0?[...U(sorted(A.arch)),NO]:[NO];
    case 'hb': return [...U(sorted(A.arch)),NO];
    case 'mala': return [...U(uniqById(A.deck.filter(u=>cardOf(u).k!=='project'))),NO];
    case 'law': return [...U(B.rig.filter(x=>cardOf(x.u).k==='contact').map(x=>x.u)),NO];
    case 'tao': { const a=allIce(S).map(x=>x.I.u); return a.length>1?[...U(a),NO]:[NO]; }
    case 'tao2': return [...U(allIce(S).map(x=>x.I.u).filter(u=>u!==pd.u)),NO];
    case 'pan': return [...U(sorted(B.hand).filter(u=>cardOf(u).k!=='event'&&!ghostInstallOK(S,u))),NO];
    case 'host': return U(allIce(S).map(x=>x.I.u));
    case 'nbn': return [{id:'c2'},{id:'d2'}];
    case 'wild': return [{id:'c6'},{id:'d4'}];
    case 'trail': return S.B.cred>=8?[{id:'pay',n:8},{id:'tag'}]:[{id:'tag'}];
    case 'fun': return [{id:'tag'},{id:'end'}];
    case 'tagpay': return cr>=pd.n?[{id:'pay',n:pd.n},{id:'tag'}]:[{id:'tag'}];
    case 'kar': return [{id:'stay'},{id:'out'}];
    case 'bran': return [...U(sorted([...A.hand,...A.arch]).filter(u=>cardOf(u).k==='fw')),NO];
    case 'ant': return U(B.rig.map(x=>x.u));
    case 'ani': return [...U(sorted([...A.hand,...A.arch]).filter(u=>cardOf(u).k!=='op'&&places(S,u).length)),NO];
    case 'anis': return places(S,pd.u).map(k=>({k}));
    case 'bal': return [...U(B.rig.filter(x=>cardOf(x.u).k==='prog').map(x=>x.u)),{id:'end'}];
    case 'mane': return [...(cr>=5?[{id:'pay',n:5}]:[]),...(cl>=2?[{id:'clicks',n:2}]:[]),{id:'end'}];
    case 'void': return A.cred>=2&&A.hand.length>=2?[{id:'yes'},NO]:[NO];
    case 'voidT': case 'hans': case 'sprint': return U(sorted(A.hand));
    case 'favor': return [...U(uniqById(B.deck.filter(u=>cardOf(u).brk))),NO];
    case 'favor2': return ghostInstallOK(S,pd.u)?[{id:'hand'}]:[{id:'install'},{id:'hand'}];
    case 'clear': case 'zah': return [{id:'yes'},NO];
    case 'carn': return U(sorted(B.hand));
    case 'mem': return U(B.rig.filter(x=>cardOf(x.u).k==='prog'&&x.u!==pd.x).map(x=>x.u));
  }
  return [NO];
}
const places = (S,u) => [...servers(S),'n'].filter(k=>{ const n=installCost(S,u,k); return n!=null&&S.A.cred>=n; });
function resolve(S,pd,o){
  const A=S.A, B=S.B, w=pd.who, quiet=S.q, next=(k,x)=>S.pend.unshift(Object.assign({},pd,{k},x)), nm=u=>cardOf(u).n;
  switch(pd.k){
    case 'who': S[w].id=o.id; quiet||log(S,w,`plays as ${WHO[o.id].n}.`); break;
    case 'mull': if(o.id==='redraw'){ const p=S[w]; p.deck.push(...p.hand.splice(0)); shuffle(p.deck,S); deal(S,w); quiet||fx(S,{k:'redraw',who:w}); } quiet||log(S,w,o.id==='redraw'?'draws a new opening hand.':'keeps their opening hand.'); break;
    case 'hub': if(!o.no){ const d=draw(S,'A',2); quiet||S.winner||log(S,'A',`draws ${plural(d,'card')} (Superconducting Hub).`); } break;
    case 'sam': if(!o.no){ const h=findIce(S,o.u); quiet||log(S,'A',`wakes up ${nm(o.u)} for free (Send a Message).`); h.I.rez=true; forget(S,o.u); quiet||fx(S,{k:'rez',u:o.u}); if(UID[o.u]==='ping'&&S.run&&S.run.k===h.k) addTag(S,1,'Ping'); } break;
    case 'serT': if(o.no) next('serS',{n:3}); else { drop(A.hand,o.u); toArch(S,o.u,true); quiet||log(S,'A','throws away a card face-down (Longevity Serum).'); next('serT'); } break;
    case 'serS': case 'spin': if(o.no){ if(pd.got&&pd.got.length){ quiet||log(S,'A',`shuffles ${plural(pd.got.length,'card')} from the Archive into Research.`); reshuffle(S,'A'); } }
      else { drop(A.arch,o.u); drop(A.fd,o.u); A.deck.push(o.u); next(pd.k,{n:pd.n-1,got:(pd.got||[]).concat(o.u)}); } break;
    case 'hb': if(!o.no){ const up=!A.fd.includes(o.u); drop(A.arch,o.u); drop(A.fd,o.u); A.hand.push(o.u); if(up) know(S,o.u); quiet||log(S,'A',`takes ${up?nm(o.u):'a face-down card'} back from the Archive.`); } break;
    case 'mala': if(!o.no){ drop(A.deck,o.u); A.hand.push(o.u); quiet||log(S,'A',`takes ${nm(o.u)} from Research (Malapert Data Vault).`); reshuffle(S,'A'); know(S,o.u); } break;
    case 'law': if(!o.no){ trashRig(S,o.u); quiet||fx(S,{k:'trashc',u:o.u}); quiet||log(S,'A',`trashes the Ghost’s ${nm(o.u)} (Above the Law).`); } break;
    case 'tao': if(!o.no) next('tao2',{u:o.u}); break;
    case 'tao2': if(!o.no){ const a=findIce(S,pd.u), b=findIce(S,o.u); iceOf(S,a.k)[a.p]=b.I; iceOf(S,b.k)[b.p]=a.I; quiet||log(S,'B',`swaps two firewalls, at ${srvName(S,a.k)} and ${srvName(S,b.k)} (Tāo).`); quiet||fx(S,{k:'swap',a:a.I.u,b:b.I.u}); } break;
    case 'pan': if(!o.no){ if(cardOf(o.u).troj) next('host',{u:o.u}); else installB(S,o.u); } break;
    case 'host': installB(S,pd.u,o.u); break;
    case 'nbn': if(o.id==='c2') gain(S,'A',2,'gains 2 credits (NBN).'); else { const d=draw(S,'A',2); quiet||S.winner||log(S,'A',`draws ${plural(d,'card')} (NBN).`); } break;
    case 'wild': quiet||log(S,'A',o.id==='c6'?'lets the Ghost have the credits.':'lets the Ghost have the cards.'); if(o.id==='c6') gain(S,'B',6,'gains 6 credits.'); else { const d=draw(S,'B',4); quiet||log(S,'B',`draws ${plural(d,'card')}.`); } break;
    case 'trail': case 'tagpay': if(o.id==='pay'){ pay(S,'B',o.n); quiet||log(S,'B',`pays ${o.n} credits to stay hidden.`); } else addTag(S,1,pd.k==='trail'?'Public Trail':'Funhouse'); break;
    case 'fun': if(o.id==='tag') addTag(S,1,'Funhouse'); else { quiet||log(S,'B','won’t take a tag, so the run ends.'); quiet||fx(S,{k:'stop'}); endRun(S,false); } break;
    case 'kar': if(o.id==='out'){ quiet||log(S,'B','jacks out.'); endRun(S,false); } break;
    case 'bran': if(!o.no){ const R=S.run; installA(S,o.u,R.k,{free:1,at:R.pos-1}); R.pos++; } break;
    case 'ant': if(o.u!=null){ trashRig(S,o.u); quiet||fx(S,{k:'trashp',u:o.u}); quiet||log(S,'A',`Ansel 1.0: trashes the Ghost’s ${nm(o.u)}.`); } break;
    case 'ani': if(!o.no) next('anis',{u:o.u}); break;
    case 'anis': installA(S,pd.u,o.k); break;
    case 'bal': if(o.id==='end'){ quiet||log(S,'A','Ballista: the run ends.'); quiet||fx(S,{k:'stop'}); endRun(S,false); } else { trashRig(S,o.u); quiet||fx(S,{k:'trashp',u:o.u}); quiet||log(S,'A',`Ballista: trashes the Ghost’s ${nm(o.u)}.`); } break;
    case 'mane': if(o.id==='end'){ quiet||log(S,'A','Manegarm Skunkworks: the run ends.'); quiet||fx(S,{k:'stop'}); endRun(S,false); } else if(o.id==='pay'){ pay(S,'B',5); quiet||log(S,'B','pays 5 credits to get past Manegarm Skunkworks.'); } else { S.clicks-=2; quiet||log(S,'B','spends 2 actions to get past Manegarm Skunkworks.'); } break;
    case 'void': if(!o.no){ pay(S,'A',2); next('voidT',{n:2}); } break;
    case 'voidT': drop(A.hand,o.u); toArch(S,o.u,true); if(pd.n>1) next('voidT',{n:pd.n-1}); else { quiet||log(S,'A','throws away 2 cards, and Anoetic Void ends the run.'); quiet||fx(S,{k:'stop'}); endRun(S,false); } break;
    case 'hans': if(o.u!=null){ drop(A.hand,o.u); toArch(S,o.u,true); quiet||log(S,'A','throws away a card face-down (Hansei Review).'); } break;
    case 'sprint': if(o.u!=null){ drop(A.hand,o.u); A.deck.push(o.u); if(pd.n>1&&A.hand.length) next('sprint',{n:pd.n-1}); else { quiet||log(S,'A','shuffles 2 cards from their hand into Research.'); reshuffle(S,'A'); } } break;
    case 'favor': if(o.no){ shuffle(B.deck,S); quiet||log(S,'B','finds no breaker.'); } else { quiet||log(S,'B',`finds ${nm(o.u)}.`); if(S.flags.ok) next('favor2',{u:o.u}); else favorHand(S,o.u); } break;
    case 'favor2': if(o.id==='install'){ installB(S,pd.u); shuffle(B.deck,S); } else favorHand(S,pd.u); break;
    case 'clear': { const st=S.sites.find(s=>s.no===pd.no); if(!o.no&&st&&st.root){ const n=st.root.prog, u=st.root.u; st.root=null; toArch(S,u); quiet||log(S,'A','trashes Clearinghouse.'); damage(S,n,'Clearinghouse'); prune(S); } break; }
    case 'zah': if(!o.no){ S.flags.zah=true; gain(S,'B',pd.n,`gains ${plural(pd.n,'credit')} (Zahya).`); } break;
    case 'carn': drop(B.hand,o.u); B.heap.push(o.u); forget(S,o.u); if(pd.n>1) next('carn',{n:pd.n-1}); else { const R=S.run, u=R.acc[R.ai]; S.flags.carn=true; quiet||log(S,'B',`throws away 2 cards to trash ${nm(u)} (Carnivore).`); trashSeen(S,u); R.ai++; } break;
    case 'mem': if(o.u!=null){ trashRig(S,o.u); quiet||fx(S,{k:'trashp',u:o.u}); quiet||log(S,'B',`trashes ${nm(o.u)} to free up memory.`); } if(memUsed(S)>memMax(S)) next('mem'); break;
  }
}
function favorHand(S,u){ drop(S.B.deck,u); S.B.hand.push(u); shuffle(S.B.deck,S); know(S,u); }
// Questions whose answers lie open on the table. Any other question for the player who isn't moving says something about what they hold,
// whether it comes up or is skipped: S.asked remembers that, so the move that led to it stays (P.shown); S.slept does the same for an upgrade that stayed asleep at the door. They aren't part of what the two devices compare.
const OPENQ={who:1,mull:1,trail:1,tagpay:1,bal:1,ant:1};
// carry on until somebody has to decide something
function flow(S){ let g=0;
  while(S.phase==='play'){ if(g++>900) throw new Error('The rules got stuck');
    const pd=S.pend[0];
    if(pd){ if(FIXED[pd.k]) return; if(S.by&&pd.who!==S.by&&!OPENQ[pd.k]) S.asked=true; const o=opts(S,pd); if(o.length>1) return; S.pend.shift(); resolve(S,pd,o[0]||NO); continue; }
    if(memUsed(S)>memMax(S)){ ask(S,'mem','B'); continue; }
    if(S.flags.start){ firstDraw(S); continue; }
    if(S.run){ stage(S); continue; }
    if(!S.turn){ if(!S.dealt){ S.dealt=true; deal(S,'A'); deal(S,'B'); S.q||log(S,null,'Both sides draw 5 cards.'); ask(S,'mull','B'); ask(S,'mull','A'); } else startTurn(S,'A'); continue; }
    if(S.clicks<=0){ endTurn(S); continue; }
    return;
  } }

// ---------- what can be done
const actor = S => S.phase!=='play' ? null : S.pend.length ? S.pend[0].who : S.cur;
const virusOut = S => S.B.rig.some(x=>x.vir>0);
function canOp(S,c){ if(S.A.cred<c.cost) return false; if(c.needRun&&!S.flags.lastOk) return false; if(c.needTag&&!S.B.tags) return false;
  if(c.id==='spike'&&!S.flags.sc) return false; if(c.id==='retrib'&&!S.B.rig.some(x=>cardOf(x.u).k!=='contact')) return false; if(c.id==='seamless'&&!launchable(S).length) return false; if(c.id==='sprint'&&!S.A.deck.length) return false; return true; }
function launchable(S){ const o=[]; for(const k of servers(S)){ const s=site(S,k); if(s&&s.root&&s.root.t!==S.turn) o.push({k,p:'r'}); iceOf(S,k).forEach((I,p)=>{ if(I.t!==S.turn) o.push({k,p:String(p)}); }); upsOf(S,k).forEach((x,i)=>{ if(x.t!==S.turn) o.push({k,p:'u'+i}); }); } return o; }
function eventOK(S,u){ const c=cardOf(u); if(S.B.cred<c.cost) return 'Not enough credits'; if(c.drawN&&!S.B.deck.length) return 'Your deck is empty'; if(c.id==='favor'&&!S.B.deck.length) return 'Your deck is empty'; return null; }
function useOK(S,x){ const c=cardOf(x.u); if(c.use==null) return false; if(c.use>S.clicks) return false;
  switch(c.id){ case 'telework': return x.t!==S.turn; case 'redteam': return ['R','H','X'].some(k=>!S.flags.ran.includes(k)); case 'ferment': return x.vir>0; default: return true; } }
function legal(S){
  const out=[], w=actor(S); if(!w) return out; const pd=S.pend[0];
  if(pd){
    if(pd.k==='disc') S[w].hand.forEach(u=>out.push({t:'disc',u}));
    else if(pd.k==='jack') out.push({t:'go'},{t:'jack'});
    else if(pd.k==='acc'){ const R=S.run, u=R.acc[R.ai], c=cardOf(u), l=loc(S,u), far=l.z!=='arch'&&l.z!=='none';
      if(l.z==='none'||R.lockd) out.push({t:'leave'}); else if(c.k==='project') out.push({t:'take'}); else { out.push({t:'leave'}); if(c.trash!=null&&far&&avail(S)>=c.trash) out.push({t:'trash'}); }
      if(far&&!R.lockd&&!S.flags.carn&&S.B.hand.length>=2&&has(S,'carniv')) out.push({t:'carn'}); }
    else if(pd.k==='enc'){ const R=S.run, I=iceOf(S,R.k)[R.pos-1], f=cardOf(I.u), all=((1<<f.subs.length)-1)&~R.cut, cr=avail(S);
      out.push({t:'fire'}); if(!all) return out;
      for(const bu of breakers(S,I.u)) for(let m=1;m<=all;m++) if((m&all)===m&&cr>=breakCost(S,bu,I.u,popc(m))) out.push({t:'brk',u:bu,m});
      const cut=u=>{ for(let i=0;i<f.subs.length;i++) if(all&(1<<i)) out.push(u==null?{t:'cut',i}:{t:'cut',i,u}); };
      if(f.bio&&S.clicks>0) cut(null); for(const x of S.B.rig) if(x.host===I.u&&x.vir>0&&UID[x.u]==='botulus') cut(x.u);
      if(iceStr(S,I,R.k)>0&&S.B.rig.some(x=>UID[x.u]==='leech'&&x.vir>0)) out.push({t:'weak'}); }
    else opts(S,pd).forEach((o,i)=>out.push({t:'pick',i}));
    return out;
  }
  if(S.clicks<1) return out;
  out.push({t:'credit'}); if(S[w].deck.length) out.push({t:'draw'}); out.push({t:'end'});
  if(w==='A'){
    for(const u of S.A.hand){ const c=cardOf(u);
      if(c.k==='op'){ if(!canOp(S,c)) continue;
        if(c.id==='seamless') launchable(S).forEach(x=>out.push({t:'op',u,k:x.k,p:x.p})); else if(c.id==='retrib') S.B.rig.forEach(x=>{ if(cardOf(x.u).k!=='contact') out.push({t:'op',u,x:x.u}); });
        else if(c.id==='plano') (S.B.tags?['b','c','d']:['c','d']).forEach(m=>out.push({t:'op',u,m})); else out.push({t:'op',u}); continue; }
      for(const to of [...servers(S),'n']){ const n=installCost(S,u,to); if(n!=null&&S.A.cred>=n) out.push({t:'install',u,to}); } }
    if(S.A.cred>=1){ S.sites.forEach((st,i)=>{ const r=st.root; if(r&&(cardOf(r.u).k==='project'||cardOf(r.u).adv)) out.push({t:'adv',s:String(i)}); }); for(const x of allIce(S)) if(cardOf(x.I.u).adv) out.push({t:'adv',s:x.k,p:String(x.p)}); }
    for(const k of servers(S)){ iceOf(S,k).forEach((I,p)=>{ if(!I.rez) out.push({t:'arm',k,p:String(p)}); });      // firewalls only wake up in front of the Ghost
      upsOf(S,k).forEach((x,i)=>{ if(!x.rez){ if(S.A.cred>=cardOf(x.u).rez) out.push({t:'rez',k,p:'u'+i}); out.push({t:'arm',k,p:'u'+i}); } });
      const st=site(S,k), r=st&&st.root; if(r&&cardOf(r.u).k==='asset'&&!cardOf(r.u).trap){ if(!r.rez){ if(S.A.cred>=cardOf(r.u).rez) out.push({t:'rez',k,p:'r'}); out.push({t:'arm',k,p:'r'}); } else if(useOK(S,r)) out.push({t:'use',u:r.u}); } }
    if(S.B.tags&&S.A.cred>=2) S.B.rig.forEach(x=>{ if(cardOf(x.u).k==='contact') out.push({t:'trashc',u:x.u}); });
    if(S.clicks>=3&&virusOut(S)) out.push({t:'purge'});
  } else {
    for(const u of S.B.hand){ const c=cardOf(u);
      if(c.k==='event'){ if(eventOK(S,u)) continue; if(c.run) (c.run==='any'?servers(S):c.run.split('')).forEach(k=>out.push({t:'event',u,k})); else out.push({t:'event',u}); }
      else if(!ghostInstallOK(S,u)){ if(c.troj) allIce(S).forEach(x=>out.push({t:'install',u,to:x.k,p:String(x.p)})); else out.push({t:'install',u}); } }
    servers(S).forEach(k=>out.push({t:'run',k}));
    S.B.rig.forEach(x=>{ if(!useOK(S,x)) return; if(UID[x.u]==='redteam') CENTRAL.forEach(k=>{ if(!S.flags.ran.includes(k)) out.push({t:'use',u:x.u,k}); }); else out.push({t:'use',u:x.u}); });
    if(S.B.tags&&S.B.cred>=2) out.push({t:'untag'});
  }
  return out;
}
const key = a => [a.t,a.u,a.to,a.k,a.s,a.p,a.m,a.i,a.x].join();

// ---------- one move
function exec(S,a){
  const w=actor(S), pd=S.pend[0], c=a.u!=null?cardOf(a.u):null; S.v++; S.by=w; S.asked=S.slept=false; const R=S.run;
  switch(a.t){
    case 'credit': S.clicks--; gain(S,w,1); S.q||log(S,w,'takes 1 credit.'); break;
    case 'draw': { S.clicks--; const n=w==='B'&&!S.flags.dr&&has(S,'plastic')?2:1; if(w==='B') S.flags.dr=true; const d=draw(S,w,n); S.q||S.winner||log(S,w,d>1?`draws ${d} cards (Verbal Plasticity).`:'draws a card.'); break; }
    case 'end': S.q||log(S,w,`ends the turn with ${plural(S.clicks,'action')} unused.`); S.clicks=0; break;
    case 'install': S.clicks--; if(w==='A') installA(S,a.u,a.to); else installB(S,a.u,a.to!=null?iceOf(S,a.to)[+a.p].u:null); break;
    case 'op': { S.clicks--; pay(S,'A',c.cost); drop(S.A.hand,a.u); forget(S,a.u); S.A.arch.push(a.u); if(!S.q){ log(S,'A',`plays ${c.n}.`); fx(S,{k:'play',who:'A',u:a.u}); }
      if(c.gain) gain(S,'A',c.gain,`gains ${c.gain} credits.`);
      switch(c.id){
        case 'seamless': { if(a.p==='r'){ const st=site(S,a.k); st.root.prog+=2; S.q||fx(S,{k:'adv',site:+a.k,n:2}); S.q||log(S,'A',`puts 2 advances on the card in ${srvName(S,a.k)} (${plural(st.root.prog,'advance')}).`); if(ready(S,st)) score(S,+a.k); }
          else { const I=cardAt(S,a.k,a.p); I.prog=(I.prog||0)+2; S.q||fx(S,{k:'advi',srv:a.k}); S.q||log(S,'A',`puts 2 advances on ${a.p[0]==='u'?'a card in':'a firewall at'} ${srvName(S,a.k)} (${plural(I.prog,'advance')}).`); } break; }
        case 'trail': ask(S,'trail','B'); break;
        case 'plano': if(a.m!=='d') gain(S,'A',3,'gains 3 credits.'); if(a.m!=='c'){ const d=draw(S,'A',3); S.q||S.winner||log(S,'A',`draws ${plural(d,'card')}.`); } break;
        case 'retrib': trashRig(S,a.x); if(!S.q){ fx(S,{k:'trashp',u:a.x}); log(S,'A',`trashes the Ghost’s ${cardOf(a.x).n}.`); } break;
        case 'sprint': { const d=draw(S,'A',3); S.q||S.winner||log(S,'A',`draws ${plural(d,'card')}.`); ask(S,'sprint','A',{n:2}); break; }
        case 'hansei': if(S.A.hand.length) ask(S,'hans','A'); break;
        case 'spike': damage(S,S.flags.sc,c.n); break;
      } break; }
    case 'adv': { S.clicks--; pay(S,'A',1); const o=a.p==null?site(S,a.s).root:iceOf(S,a.s)[+a.p], first=!o.prog; o.prog++;
      if(!S.q){ fx(S,a.p==null?{k:'adv',site:+a.s,n:1}:{k:'advi',srv:a.s}); log(S,'A',`advances ${a.p==null?'the card in':'a firewall at'} ${srvName(S,a.s)} (${plural(o.prog,'advance')}).`); }
      if(first&&S.A.id==='wey') gain(S,'A',2,'gains 2 credits (Weyland).');
      if(a.p==null&&ready(S,site(S,a.s))) score(S,+a.s); break; }
    case 'rez': wake(S,cardAt(S,a.k,a.p),a.k); break;
    case 'arm': { const o=cardAt(S,a.k,a.p); o.arm=!o.arm; S.q||fx(S,{k:'arm'}); break; }
    case 'use': use(S,a,c); break;
    case 'trashc': S.clicks--; pay(S,'A',2); trashRig(S,a.u); if(!S.q){ fx(S,{k:'trashc',u:a.u}); log(S,'A',`trashes ${c.n}, now that the Ghost is tagged.`); } break;
    case 'purge': S.clicks-=3; for(const x of S.B.rig) x.vir=0; if(!S.q){ log(S,'A','spends 3 actions to clear every virus counter.'); fx(S,{k:'purge'}); } break;
    case 'untag': S.clicks--; pay(S,'B',2); S.B.tags--; if(!S.q){ log(S,'B',`pays 2 credits to remove a tag (${S.B.tags} left).`); fx(S,{k:'untag'}); } break;
    case 'event': { S.clicks--; pay(S,'B',c.cost); drop(S.B.hand,a.u); forget(S,a.u); S.B.heap.push(a.u); if(!S.q){ log(S,'B',`plays ${c.n}.`); fx(S,{k:'play',who:'B',u:a.u}); }
      if(c.gain) gain(S,'B',c.gain,`gains ${c.gain} credits.`); if(c.drawN){ const d=draw(S,'B',c.drawN); S.q||log(S,'B',`draws ${plural(d,'card')}.`); } if(c.tire&&S.clicks>0){ S.clicks--; S.q||log(S,'B','loses 1 action.'); }
      if(c.id==='wildcat') ask(S,'wild','A'); else if(c.id==='favor') ask(S,'favor','B');
      if(c.run) startRun(S,a.k,{tax:c.tax,oc:c.oc,more:c.more,drw:c.drw,ev:c.n}); break; }
    case 'run': S.clicks--; startRun(S,a.k); break;
    case 'go': S.pend.shift(); break;
    case 'jack': S.pend.shift(); S.q||log(S,'B','jacks out.'); endRun(S,false); break;
    case 'weak': { const x=S.B.rig.find(y=>UID[y.u]==='leech'&&y.vir>0); x.vir--; R.weak++; if(!S.q){ log(S,'B',`spends a Leech counter: the firewall is 1 weaker.`); fx(S,{k:'weak'}); } break; }
    case 'cut': { R.cut|=1<<a.i; const I=iceOf(S,R.k)[R.pos-1]; if(a.u==null) S.clicks--; else S.B.rig.find(y=>y.u===a.u).vir--; if(!S.q){ log(S,'B',a.u==null?`spends 1 action to cut a line of ${cardOf(I.u).n}.`:`uses Botulus to cut a line of ${cardOf(I.u).n}.`); fx(S,{k:'cut',u:I.u,i:a.i}); } break; }
    case 'fire': case 'brk': { S.pend.shift(); const I=iceOf(S,R.k)[R.pos-1], f=cardOf(I.u), n=a.t==='brk'?popc(a.m):0;
      if(n){ const cost=breakCost(S,a.u,I.u,n); pay(S,'B',cost); R.cut|=a.m; if(UID[a.u]==='mayfly'&&!R.may.includes(a.u)) R.may.push(a.u); if(!S.q){ log(S,'B',`uses ${c.n} to cut ${plural(n,'line')} of ${f.n} for ${plural(cost,'credit')}.`); fx(S,{k:'brk',u:I.u,b:a.u,m:a.m}); } }
      else if(!R.cut) S.q||log(S,'B',`faces ${f.n} without cutting anything.`); break; }
    case 'take': S.pend.shift(); steal(S,R.acc[R.ai]); R.ai++; break;
    case 'leave': S.pend.shift(); R.ai++; S.q||fx(S,{k:'leave'}); break;
    case 'trash': { S.pend.shift(); const u=R.acc[R.ai], d=cardOf(u); pay(S,'B',d.trash); S.q||log(S,'B',`pays ${plural(d.trash,'credit')} to trash ${d.n}.`); trashSeen(S,u); R.ai++; break; }
    case 'carn': S.pend.shift(); ask(S,'carn','B',{r:1,n:2}); break;
    case 'pick': { const o=opts(S,pd)[a.i]; S.pend.shift(); resolve(S,pd,o); break; }
    case 'disc': drop(S[w].hand,a.u); forget(S,a.u); if(w==='A') toArch(S,a.u,true); else S.B.heap.push(a.u); if(!S.q){ fx(S,{k:'disc',who:w,u:a.u}); log(S,w,w==='A'?'discards a card face-down.':`discards ${c.n}.`); } if(S[w].hand.length<=handMax(S,w)) S.pend.shift(); break;
    default: throw new Error('Unknown move');
  }
  flow(S); return S;
}
const ready = (S,st) => !S.flags.nos && st.root && cardOf(st.root.u).k==='project' && st.root.prog>=cardOf(st.root.u).req;
const cardAt = (S,k,p) => p==='r'?site(S,k).root:p[0]==='u'?upsOf(S,k)[+p.slice(1)]:iceOf(S,k)[+p];
function use(S,a,c){
  S.clicks-=c.use; const r=S.A&&c.s==='A'?S.sites.find(s=>s.root&&s.root.u===a.u):null, x=r?r.root:S.B.rig.find(y=>y.u===a.u);
  const take=n=>{ const t=Math.min(n,x.cred); x.cred-=t; gain(S,c.s,t,`takes ${plural(t,'credit')} from ${c.n}${c.load?` (${x.cred} left)`:''}.`); };
  switch(c.id){
    case 'regolith': take(3); if(!x.cred){ used(S,r); prune(S); } break;
    case 'spin': r.root=null; S.A.gone.push(a.u); forget(S,a.u); S.q||log(S,'A','sends Spin Doctor out of the game.'); prune(S); ask(S,'spin','A',{n:2}); break;
    case 'penny': x.cred++; take(x.cred); break;
    case 'telework': x.t=S.turn; take(3); if(!x.cred) trashRig(S,x.u); break;
    case 'smart': x.cred+=3; S.q||log(S,'B',`puts 3 credits on ${c.n} (${x.cred} there).`); break;
    case 'ferment': gain(S,'B',2*x.vir,`gains ${2*x.vir} credits from ${c.n}.`); trashRig(S,x.u); break;
    case 'redteam': startRun(S,a.k,{red:a.u,ev:c.n}); break;
    case 'conduit': startRun(S,'R',{con:a.u,ev:c.n}); break;
  }
}
function apply(S0,a){
  if(!actor(S0)) throw new Error('Game over'); const want=key(a); if(!legal(S0).some(x=>key(x)===want)) throw new Error('That can’t be done now');
  const S=E.clone(S0); S.fx=[]; return exec(S,a); }
// a quick copy for looking ahead: no log, no effects
function copy(S){
  const ice=l=>l.map(I=>({u:I.u,rez:I.rez,arm:I.arm,prog:I.prog,t:I.t})), up=l=>l.map(I=>({u:I.u,rez:I.rez,arm:I.arm,prog:I.prog,t:I.t})), a=S.A, b=S.B, R=S.run;
  return {id:S.id, set:S.set, q:true, v:0, rng:S.rng, phase:S.phase, cur:S.cur, clicks:S.clicks, turn:S.turn, siteNo:S.siteNo, dealt:S.dealt,
    A:{cred:a.cred,hand:a.hand.slice(),deck:a.deck.slice(),arch:a.arch.slice(),fd:a.fd.slice(),scored:a.scored.slice(),pts:a.pts,id:a.id,gone:a.gone.slice()},
    B:{cred:b.cred,hand:b.hand.slice(),deck:b.deck.slice(),heap:b.heap.slice(),scored:b.scored.slice(),pts:b.pts,tags:b.tags,rig:b.rig.map(x=>({u:x.u,cred:x.cred,vir:x.vir,t:x.t,host:x.host})),id:b.id},
    srv:{R:ice(S.srv.R),H:ice(S.srv.H),X:ice(S.srv.X)}, ups:{R:up(S.ups.R),H:up(S.ups.H),X:up(S.ups.X)},
    sites:S.sites.map(s=>({no:s.no,ice:ice(s.ice),ups:up(s.ups),root:s.root?{u:s.root.u,rez:s.root.rez,arm:s.root.arm,prog:s.root.prog,cred:s.root.cred,t:s.root.t}:null})),
    run:R?Object.assign({},R,{acc:R.acc?R.acc.slice():null,may:R.may.slice()}):null, pend:S.pend.map(p=>Object.assign({},p)), winner:S.winner, log:[], fx:[], by:null, kn:S.kn.slice(), kb:S.kb.slice(), flags:Object.assign({},S.flags)};
}
const SUBTXT = s => ({poor:`End the run if the Ghost has ${s[1]} credits or less`, gain:`The Syndicate gains ${plural(s[1]||0,'credit')}`, odd:'Deal 1 damage. If the lost card’s cost is an odd number, end the run', dj:`Deal ${s[1]} damage. Then the Ghost may jack out`,
  tagpay:`Give the Ghost 1 tag unless they pay ${s[1]} credits`, bran:'The Syndicate may install a firewall right behind this one, for free', ant:'Trash 1 of the Ghost’s installed cards', ani:'The Syndicate may install a card from their hand or the Archive', lockd:'Nothing can be stolen or trashed for the rest of this run', bal:'Trash 1 of the Ghost’s programs, or end the run'}[s[0]]||null);
return {C, WHO, LISTS, POOL, FIRST, SPLIT, deckOf, setCode, setFrom, cleanSet, winAt, handMax, newGame, apply, exec, copy, actor, legal, opts, key, flow, cardOf, uSide, iceOf, site, upsOf, servers, loc, where, memMax, memUsed, rigHas:has, breakCost, breakers, installCost, ghostInstallOK, eventOK, canOp, priceB, iceStr, strOf, bStr, avail, allIce, findIce, nBrk, launchable, useOK, places, SUBTXT};
})();
// One name for both sets of rules: E's functions look at the game they are given.
{ const old=Object.assign({},E);
  E.C0=Object.fromEntries(Object.entries(E.C).filter(([,c])=>!c.g)); E.UID0=E.UID.slice(0,SG.FIRST); E.KIND.upg='Upgrade'; E.SG=SG; E.uSide=SG.uSide;
  E.newGame=o=>SG.cleanSet(o.set)?SG.newGame(o):old.newGame(o);
  for(const f of ['apply','legal','memMax','memUsed','rigHas','breakCost','breakers','installCost','ghostInstallOK','eventOK','canOp','where']) E[f]=(S,...a)=>(S.set?SG:old)[f](S,...a);
  E.SUBTXT=s=>SG.SUBTXT(s)||old.SUBTXT(s);
  E.winAt=SG.winAt; E.handMax=(S,w)=>S.set?SG.handMax(S,w):E.HAND; E.upsOf=(S,k)=>S.set?SG.upsOf(S,k):[]; E.strOf=(S,u)=>S.set?SG.strOf(S,u):E.cardOf(u).str;
  E.priceB=(S,u)=>S.set?SG.priceB(S,u):E.cardOf(u).cost; E.avail=S=>S.set?SG.avail(S):S.B.cred; E.opts=(S,pd)=>S.set?SG.opts(S,pd):[]; E.fd=S=>S.set?S.A.fd:[];
}
