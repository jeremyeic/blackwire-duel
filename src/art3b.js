// Pictures for the Ghost's Elevation cards and the Cryptarchitect. Our own drawings, in the same screen-print style as art.js.
{ const {K0,PA,RU,N0,N1,N2,IC,PI,BL,WA,LO,HU,RED,P,L,R,O,V,G,RND,n1,rep,CP,W,J,win,who,RUN}=ART.kit, S=ART.S;
// inks between the inks: a blue halfway to ice, and the dark side of each firewall colour
const MB='#3f9cc4', WD='#8a3a1c', LD='#b98518', HD='#b3283f', HK='#5a1624';
const T=(x,y,r,s=1)=>`translate(${x} ${y})`+(r?` rotate(${r})`:'')+(s!==1?` scale(${s})`:'');
const polar=(x,y,r,a)=>{a*=Math.PI/180;return `${n1(x+r*Math.cos(a))} ${n1(y+r*Math.sin(a))}`;};
const OL=(w=3,c=N0)=>`stroke="${c}" stroke-width="${w}" stroke-linejoin="round"`;
// courses of brick as one path: nx by ny bricks, each w by h with a gap of g, every other course shifted by half
const BRK=(x,y,w,h,g,nx,ny)=>rep(ny,j=>rep(nx,i=>`M${n1(x+i*w-(j%2?w/2:0))} ${n1(y+j*h)}h${n1(w-g)}v${n1(h-g)}h-${n1(w-g)}z`));
// a credit, flat to us
const COIN=(x,y,r,a=0)=>G(T(x,y,a),O(0,0,n1(r+2.6),N0)+O(0,0,r,PI)+P(`M${polar(0,0,r,-50)}A${r} ${r} 0 0 1 ${polar(0,0,r,130)}Z`,IC)+O(0,0,n1(r*.66),'none',`stroke="${BL}" stroke-width="${n1(r*.16)}"`)+P(`M${n1(-r*.16)} ${n1(-r*.36)}h${n1(r*.32)}v${n1(r*.72)}h${n1(-r*.32)}z`,N0));
// one of our own cards, face to us, 28 by 38
const CARD=(t,k=0)=>G(t,P('M-14-19H14V19H-14Z',N0,OL(5))+P('M-14-19H14V19H-14Z','#fff')+P('M14-19V19H-14Z',PI)+P('M-10-15H10V2H-10Z',k?RED:BL)+[P('M-10 2L-2-10L4-2L7-6L10 2Z',IC),O(0,-6.5,5,'#fff'),O(-3,-6.5,4,'#fff')+L('M0-6.5H8M5-6.5V-2.5','#fff',2.4)][k]+L('M-10 8H10M-10 13H3',N0,2.2));
// a program: a disk, 40 square
const DISK=(t,a=IC,b=PI,w='#fff',e=RED)=>G(t,P('M-20-20H14L20-14V20H-20Z',N0,OL(6))+P('M-20-20H14L20-14V20H-20Z',a)+P('M-20-20H-15V20H-20Z',b)+P('M-11-20H10V-5H-11Z',N0)+P('M-8-20H7V-7.5H-8Z',w)+P('M1-18H5V-9H1Z',N0)+P('M-13 1H13V20H-13Z',N0)+P('M-10.5 3.5H10.5V20H-10.5Z',w)+P('M-10.5 3.5H10.5V8H-10.5Z',e)+L('M-7 12H7M-7 16H3',N0,1.8));

// ================= BREAKER =================
// Principia: a pair of compasses that cuts a perfect circle out of a wall. The three tools beside it make it cheaper.
S.princ=u=>{const X=92,Y=89,r=47,H=[116,11],B=[X+r,Y];
 // a leg of the compasses, from the hinge down to a steel point
 const leg=(q,f)=>{const a=Math.atan2(q[1]-H[1],q[0]-H[0]),c=Math.cos(a),s=Math.sin(a),l=Math.hypot(q[0]-H[0],q[1]-H[1]),pt=(d,w)=>`${n1(H[0]+c*d-s*w)} ${n1(H[1]+s*d+c*w)}`;
  return P(`M${pt(0,-6)}L${pt(l*.74,-5)}L${pt(l,0)}L${pt(l*.74,5)}L${pt(0,6)}Z`,f,OL(5.5))+P(`M${pt(l*.74,-5)}L${pt(l,0)}L${pt(l*.74,5)}Z`,N0)+P(`M${pt(l*.77,-2.6)}L${pt(l,0)}L${pt(l*.77,2.6)}Z`,'#fff');};
 const tool=(x,y,k)=>L(`M${x} ${y}L${H[0]} ${H[1]}`,N0,5)+L(`M${x} ${y}L${H[0]} ${H[1]}`,IC,1.8)+O(x,y,17,N0)+O(x,y,14,BL)+P(`M${polar(x,y,14,-135)}A14 14 0 0 1 ${polar(x,y,14,45)}Z`,MB)+G(T(x,y),k);
 const wall=BRK(-19,5,36,16.8,3,8,9);
 return `<defs>${CP(u+'c',O(X,Y,r-4,N0))}${CP(u+'s',P(`M${X+50} ${Y-50}V${Y+60}H${X-54}Z`,N0))}</defs>`+R(0,0,200,150,N0)+P(wall,N2)
 // the round piece of wall, cut free and lit from behind
 +O(X,Y,r+3.5,N0)+`<g clip-path="url(#${u}c)">`+P(wall,WA)+`<g clip-path="url(#${u}s)">`+P(wall,'#c9592c')+'</g>'+P(BRK(53,72.2,36,16.8,3,1,1)+BRK(71,122.6,36,16.8,3,1,1),PA)+'</g>'
 +L(`M${polar(X,Y,r,5)}A${r} ${r} 0 1 1 ${polar(X,Y,r,-3)}`,'#fff',4,RND)
 // three breakers you already have, each taking some of the weight
 +tool(24,28,P('M-9-6H3V3C-2 6-7 5-9 4Z','#fff')+P('M3-6H10V-2H3Z',PI))+tool(178,28,P(rep(9,i=>`M${polar(0,0,6,i*40)}L${polar(0,0,11,i*40+10)}L${polar(0,0,6,i*40+36)}Z`)+'M-7 0A7 7 0 1 0 7 0A7 7 0 1 0-7 0Z','#fff')+O(0,0,2.6,N0))+tool(178,84,P('M-9-8L10 4L7 8L-7-2Z','#fff')+L('M0 7L7-3',PI,3,RND))
 // the compasses
 +L(`M${X+17} 50C${X+22} 44 ${X+28} 44 ${B[0]-9} 50`,N0,8)+L(`M${X+17} 50C${X+22} 44 ${X+28} 44 ${B[0]-9} 50`,PI,3)+leg([X,Y],PI)+leg(B,IC)
 +R(H[0]-4.5,-6,9,14,N0)+O(...H,12,N0)+O(...H,8.5,'#fff')+P(`M${polar(...H,8.5,-60)}A8.5 8.5 0 0 1 ${polar(...H,8.5,120)}Z`,IC)+O(...H,3,N0)
 // dust where it bites
 +P(`M${B[0]+6} ${B[1]-6}l9-5 3 6-9 5zM${B[0]+8} ${B[1]+7}l8 0 0 7-8 0zM${B[0]+2} ${B[1]+20}l6 2-3 5-5-2z`,WA)+P(`M${B[0]+15} ${B[1]-15}l6-2 1 5-5 2z`,PA)
 +W('M206 134C186 126 170 142 150 139S124 146 116 156',5,PI);};

// ================= TROJAN =================
// Chromatophores: a chameleon on a wall. Its skin is brick, lock and hunter at once, and so is what it sits on.
S.chroma=u=>{
 const body='M163 69C161 61 153 53 147 48C143 40 139 30 130 21C126 30 122 37 115 41C105 32 90 30 78 37C65 45 56 58 57 71C58 85 70 93 86 94L112 94C122 93 129 88 133 82C143 84 156 82 163 75Z';
 const tail='M66 76C46 70 32 84 36 100C40 114 60 114 62 101C63 92 51 90 49 98';
 const br=(l,c)=>P(l.map(([x,j])=>`M${x} ${112+j*14}h27.2v11.2h-27.2z`).join(''),c);
 return `<defs>${CP(u+'b',P(body,N0))}</defs>`
 +R(0,0,200,150,MB)+P('M200 0V108H60Z',BL)+O(106,56,52,IC)+P('M106 4A52 52 0 0 1 106 108Z',PI)
 // the wall, taking the same three colours
 +R(0,107,200,43,N0)+P(BRK(-8,112,30,14,2.8,8,3),BL)+br([[22,0],[52,0],[37,1],[67,1],[52,2]],WA)+br([[82,0],[97,1],[82,2]],LO)+br([[112,0],[142,0],[127,1],[112,2],[142,2]],HU)+R(0,106,200,4,N0)
 +G('translate(9 8) scale(.92)',''
 // far legs, tail
 +L('M124 86L137 95L144 105',N0,13,RND)+L('M124 86L137 95L144 105',HD,7,RND)
 +L(tail,N0,17,RND)+L(tail,WA,11,RND)+L(tail,WD,11,'stroke-dasharray="2.4 11"')
 +P(body,N0,OL(7))+`<g clip-path="url(#${u}b)">`+R(50,16,40,84,WA)+R(88,16,34,84,LO)+R(118,16,50,84,HU)
  +L('M50 45H90M50 58H89M50 71H90M50 84H90M76 32V45M66 45V58M82 45V58M60 58V71M75 58V71M67 71V84M82 71V84M76 84V96',WD,2.6)
  +P('M104 50A8 8 0 0 1 108.5 64.5L112 80H96L99.5 64.5A8 8 0 0 1 104 50Z',N0)
  +P('M130 20L118 44L122 60L128 44Z',HD)+P('M118 96C128 92 134 86 164 74V100H118Z',HD)+'</g>'
 +L('M89 32C86 50 92 70 88 94M119 38C116 54 122 74 118 93',N0,3,RND)
 // the beast's end
 +L('M162 72C152 76 142 74 135 67',N0,2.8,RND)+P('M159 73l-3.5 7-3.5-6zM150 74.5l-3.5 6-3.5-7z','#fff')
 +O(140,57,12.5,N0)+O(140,57,9.5,HD)+O(140,57,7,'#fff')+O(142,57,3.6,N0)
 // near legs
 +L('M113 86L124 97L117 107M80 86L70 96L78 107',N0,15,RND)+L('M113 86L124 97L117 107',LO,8.5,RND)+L('M80 86L70 96L78 107',WA,8.5,RND))
 +W('M206 122C188 120 180 134 172 134S166 146 170 156',5,PI);};

// ================= OTHER PROGRAMS =================
// Azimat: a charm with two coins on it, and what it is for: a Syndicate card going up in smoke.
S.azimat=u=>{
 // a Syndicate card, alight along its top edge
 const doom=(t,k)=>G(t,P('M-20-20H20V30H-20Z',N0,OL(6))+P('M-20-20H20V30H-20Z',PA)+P('M-15-8H15V24H-15Z',RU)+P('M-9 24V2H-4V-4H4V6H9V24Z',K0)
  +P('M-24-14C-28-26-18-30-20-42C-12-38-10-32-8-27C-5-34-4-42 0-50C4-42 7-34 9-27C10-32 14-38 20-42C19-30 29-26 24-14C18-8 14-16 8-10C2-16-4-8-10-13C-16-8-20-10-24-14Z',WA,OL(4))+P('M-15-17C-16-24-11-27-11-33C-7-29-5-26-4-22C-2-28-1-32 1-37C4-31 5-27 6-22C8-25 10-28 13-30C13-24 18-22 15-17C8-12-8-12-15-17Z','#fff'));
 return R(0,0,200,150,MB)+P('M0 0H200L0 150Z',IC)+P('M200 0V150H60Z',BL)+P('M0 134H200V150H0Z',N0)
 +doom(T(36,106,-10))+doom(T(164,106,10))
 // the cord, knotted over a bar we do not see
 +W('M72 30C66 14 84 8 92-6',5.5,PI)+W('M128 30C134 14 116 8 108-6',5.5,PI)
 // two coins, on red thread
 +L('M79 60V92M121 60V92',N0,6.5)+L('M79 60V92M121 60V92',RED,3)+COIN(76,103,14.5)+COIN(124,103,14.5)
 // a tassel, beads
 +L('M93 94L91 124M98 94L97 128M103 94L103 128M107 94L109 124',N0,6,RND)+L('M93 94L91 124M98 94L97 128M103 94L103 128M107 94L109 124',RED,2.8,RND)+P('M92 86H108V98H92Z',N0,OL(4))+P('M92 91H108V97H92Z',LO)+O(74.5,10,5.5,N0)+O(74.5,10,3.2,LO)+O(125.5,10,5.5,N0)+O(125.5,10,3.2,LO)
 // the charm itself: a stitched pouch with a flap
 +P('M66 24H134V58L100 88L66 58Z',N0,OL(10))+P('M66 24H134V58L100 88L66 58Z',N2)+P('M100 24H134V58L100 88Z',N1)+L('M71.5 29V56L100 81L128.5 56V29',PI,2.2,'stroke-dasharray="4.5 3.2" stroke-linejoin="round"')
 +P('M66 24H134L100 56Z',N0,OL(5))+P('M69 25H131L100 54Z',PI)+P('M100 25H131L100 54Z',IC)
 +P('M100 38L112 52L100 66L88 52Z',N0,OL(5))+P('M100 38L112 52L100 66L88 52Z',RED)+P('M100 45L106 52L100 59L94 52Z','#fff')
 +'<rect x="60" y="17" width="80" height="11" rx="5.5" fill="'+N0+'"/><rect x="63.5" y="20" width="73" height="5" rx="2.5" fill="'+RED+'"/>'
 +P('M50 46l-5-5 7-1zM150 46l3-6 3 6zM44 30l3-5 3 6zM158 28l5-3 0 6z',WA)
 +W('M-4 144C24 136 48 148 76 142S130 148 150 143 190 138 206 146',5,PI);};

// Devadatta Drone: two lamps, one for each time it can show you another card.
S.drone=u=>{
 const rot=(x,y,a,b)=>V(x,y,a,b,'#fff')+V(x,y,a,b,'none',`stroke="${MB}" stroke-width="1.2"`)+L(`M${x-a+3} ${y+1}L${x+a-3} ${y-1}`,N0,3.6,RND)+R(x-4.5,y-3,9,12,N0,'rx="2"');
 return R(0,0,200,150,IC)+P('M0 0H200V56L0 128Z',PI)+P('M0 150V96H16V80H36V104H50V150ZM150 150V90H166V72H188V96H200V150Z',MB)+win(4,102,2,4,7,8,3,4,IC,'10110')+win(170,80,2,6,8,8,3,4,PI,'1001101')
 // two cards come up out of Research, one for each lamp
 +P('M66 62L42 92H88ZM134 62L158 92H112Z',LO)+P('M66 62L54 92H77ZM134 62L146 92H123Z','#ffe9a8')
 +CARD(T(66,106,-6,1.05),0)+CARD(T(134,106,6,1.05),1)
 +P('M0 118H200V150H0Z',N0)+R(0,121,200,3,IC)+P(rep(6,i=>`M${5+i*33} 128h26v26h-26z`),N2)+P(rep(6,i=>`M${13+i*33} 134h10v3h-10z`),PI)
 // arms, rotors
 +L('M100 46L50 30M100 46L150 30',N0,9,RND)+L('M88 40L54 29M112 40L146 29',MB,1.8,RND)+rot(50,21,33,6.5)+rot(150,21,33,6.5)
 +P('M67 44C69 31 86 27 100 27S131 31 133 44L129 62C122 73 78 73 71 62Z',N0,OL(3))+P('M71 42C73 34 88 30 100 30S127 34 129 42C112 38 88 38 71 42Z',MB)+P('M71 42C73 34 88 30 100 30C90 32 84 35 82 39.5Z',PI)
 +O(76,54,11,N0)+O(76,54,8.5,LO)+O(74,51.5,3.2,'#fff')+O(124,54,11,N0)+O(124,54,8.5,LO)+O(122,51.5,3.2,'#fff')
 +O(100,61,20,N0)+O(100,61,16.5,MB)+P(`M${polar(100,61,16.5,-135)}A16.5 16.5 0 0 1 ${polar(100,61,16.5,45)}Z`,IC)+O(100,61,11.5,N0)+O(100,61,7.5,BL)+O(96,57,3.5,'#fff')+O(100,33.5,1.8,RED)
 +W('M206 128C190 124 184 140 168 138S150 146 146 156',5,PI);};

// ================= GEAR =================
// GAMEDRAGON Pro: a controller with a dragon's face, its cable wound round the breaker it sits on.
S.dragon=u=>{
 // the cable, a wave that runs up the blade: every other crossing is in front
 const all='M-28 108C-28 92 28 98 28 82C28 66-28 74-28 58C-28 42 28 50 28 34C28 18-28 26-28 10C-28-6 28 2 28-14C28-30-10-30-30-24';
 const skin=d=>L(d,N0,21,RND)+L(d,MB,15,RND)+L(d,PI,15,'stroke-dasharray="2.6 6"')+L(d,BL,5.5,RND);
 const horn=m=>P(`M${m*24}-17C${m*36}-24 ${m*38}-38 ${m*31}-50C${m*28}-38 ${m*16}-32 ${m*10}-20Z`,'#fff',OL(3.4));
 const eye=x=>O(x,-2,11,N0)+O(x,-2,8.5,LO)+P(`M${x}-10L${x+3}-2L${x} 6L${x-3}-2Z`,N0);
 return `<defs>${CP(u+'f',P('M14 61.5L-14 57V78.4L14 83ZM14 13.5L-14 9V30.4L14 35Z',N0))}</defs>`+R(0,0,200,150,N0)+P('M0 0H200V150H0Z',N1)+O(104,62,58,RED)+P('M104 120A58 58 0 0 0 162 62L144 20L70 109A58 58 0 0 0 104 120Z',HD)
 +G(T(114,76,30),skin(all)
  +P('M-11 96V-58L0-80L11-58V96Z',N0,OL(5))+P('M-11 96V-58L0-80V96Z','#fff')+P('M11 96V-58L0-80V96Z',IC)+L('M0-60V90',N0,1.8)
  +`<g clip-path="url(#${u}f)">`+skin(all)+'</g>')
 +P('M160 4l14-6-6 10 13 1-13 6zM166 24l10 0-8 7z',LO)
 +G(T(86,48,-8),horn(-1)+horn(1)
  +P('M-24-20C-14-23 14-23 24-20C38-18 48 0 47 18C46 32 34 34 28 22L20 14H-20L-28 22C-34 34-46 32-47 18C-48 0-38-18-24-20Z',N0,OL(7))
  +P('M-24-20C-14-23 14-23 24-20C38-18 48 0 47 18C46 32 34 34 28 22L20 14H-20L-28 22C-34 34-46 32-47 18C-48 0-38-18-24-20Z',IC)
  +P('M-24-20C-14-23 14-23 24-20C28-19 32-17 35-14C16-18-18-18-32-9C-40-2-43 10-42 24C-46 24-47 20-47 18C-48 0-38-18-24-20Z','#fff')
  // jaw, fangs, muzzle
  +P('M-15 18H15L10 33C7 38-7 38-10 33Z',HK,OL(3.4))+P('M-12 20L-8 31L-4 20ZM12 20L8 31L4 20Z','#fff')
  +P('M-9 2C-4-1 4-1 9 2L18 14C20 20 14 22 0 22S-20 20-18 14Z',MB,OL(3.4))+P('M-9 2C-4-1 4-1 9 2L11 5C4 2-4 2-11 5Z',PI)+P('M-10 12L-4 14L-8 17ZM10 12L4 14L8 17Z',N0)
  +eye(-18)+eye(18)+L('M-31-13L-9-5M31-13L9-5',N0,4.5,RND)
  +P('M-41 3h4v-4h5v4h4v5h-4v4h-5v-4h-4z',N0)+O(35,1,2.8,RED)+O(35,10,2.8,RED)+O(39.5,5.5,2.8,RED)+O(30.5,5.5,2.8,RED)+O(0,-13,2.4,RED));};

// ================= CONTACT =================
// Side Hustle: a busker's case. Everyone who runs past drops a coin in, and six is a day's work.
S.hustle=u=>{const c='M-9-46L-9-84L-13-88V-108H13V-88L9-84V-46C26-44 32-32 28-18C25-8 26-4 32 4C44 22 36 56 0 56C-36 56-44 22-32 4C-26-4-25-8-28-18C-32-32-26-44-9-46Z';
 return `<defs>${CP(u+'c',P(c,N0))}</defs>`+R(0,0,200,150,IC)+P('M0 0H200V30L0 90Z',PI)+L('M-4 48L204 34M-4 104L204 82M40 -4L64 160M120 -4L156 160',MB,2.4)
 // the lid, thrown open, and the case
 +G(T(101,77,-58)+' translate(-60 2) scale(.62 1)',P(c,N0,OL(14))+P(c,BL)+L('M0-108V56',MB,2.4)+L('M-24-22H24M-24 4H24M-34 26H34',MB,2))
 +G(T(101,77,-58),P(c,N0,OL(13))+P(c,HD)+`<g clip-path="url(#${u}c)">`+P('M4-120H60V80H4Z',RED)+'</g>'+L(c,HK,2.4)
  +P('M35 20h9v10h-9zM30-32h7v9h-7z',PI,OL(2.4)))
 +COIN(76,56,10)+COIN(94,75,10,20)+COIN(111,97,10,-20)+COIN(124,74,10,10)+COIN(135,99,10,30)
 // the sixth, from someone in a hurry
 +L('M121 17C116 18 111 21 108 25',N0,2,'stroke-dasharray="3 3"')+COIN(103,33,10,-15)+RUN(142,25,.6,N0)
 +W('M206 126C190 120 176 136 166 134S150 146 144 156',5,PI);};

// ================= EVENTS =================
// Ritual: four candles, one already spent. Each that still burns brings up a card.
S.ritual=u=>{
 const can=(x,y,h,lit)=>P(`M${x-7.5} ${y}V${y-h}H${x+7.5}V${y}C${x+4} ${y+3} ${x-4} ${y+3} ${x-7.5} ${y}Z`,N0,OL(5))+P(`M${x-7.5} ${y}V${y-h}H${x+7.5}V${y}C${x+4} ${y+3} ${x-4} ${y+3} ${x-7.5} ${y}Z`,lit?'#fff':MB)+P(`M${x+1} ${y+2}V${y-h}H${x+7.5}V${y}C${x+5} ${y+2} ${x+3} ${y+2} ${x+1} ${y+2}Z`,lit?IC:BL)+L(`M${x} ${y-h}v-5`,N0,2.4)
  +(lit?P(`M${x} ${y-h-29}C${x+3} ${y-h-20} ${x+9} ${y-h-16} ${x+8} ${y-h-9}C${x+7} ${y-h-1} ${x-7} ${y-h-1} ${x-8} ${y-h-9}C${x-8} ${y-h-16} ${x-2} ${y-h-20} ${x} ${y-h-29}Z`,WA,OL(3))+P(`M${x} ${y-h-19}C${x+2} ${y-h-13} ${x+5} ${y-h-11} ${x+4} ${y-h-7}C${x+3} ${y-h-3} ${x-3} ${y-h-3} ${x-4} ${y-h-7}C${x-5} ${y-h-11} ${x-1} ${y-h-13} ${x} ${y-h-19}Z`,'#fff')
   :L(`M${x} ${y-h-6}c-7-6 7-11 0-18s5-9 2-16`,N0,5,RND)+L(`M${x} ${y-h-6}c-7-6 7-11 0-18s5-9 2-16`,PI,2.2,RND));
 return R(0,0,200,150,N0)+P('M44 98L10 -10H190L156 98Z',N2)+P('M62 98L44 -10H156L138 98Z',BL)+P('M80 98L76 -10H124L120 98Z',MB)
 // the ring on the floor
 +V(100,100,80,24,N0)+V(100,100,73,20,N1)+V(100,100,73,20,'none',`stroke="${PI}" stroke-width="3.4"`)+V(100,100,52,13,WD)+V(100,100,38,9,WA)+V(100,100,22,5,PA)
 // three cards, risen
 +CARD(T(69,31,-13,1.08),0)+CARD(T(131,31,13,1.08),2)+CARD(T(100,25,0,1.12),1)
 +can(143,103,20,0)+can(57,103,20,1)+can(84,117,27,1)+can(117,117,27,1)
 +W('M-4 136C20 128 40 144 66 140S120 134 150 142 190 134 206 140',5,PI);};

// Scrounge: someone has been in the bin and found a program that still works.
S.scrounge=u=>R(0,0,200,150,N0)+P(BRK(-6,1,40,17,3,7,7),N2)+O(100,44,66,BL)+O(100,34,50,MB)+O(100,24,34,PI)
 // what else was in there
 +DISK(T(57,87,-22,.74),BL,N2,MB,HD)+DISK(T(144,87,18,.74),BL,N2,MB,HD)+L('M46 80L54 86L50 94L60 100M140 74L144 84L138 92L146 100',N0,3)
 // whoever is in there with it
 +P('M64 106C64 92 72 86 84 84H116C128 86 136 92 136 106Z',N0)+J('M74 96L58 68L74 30M126 96L142 68L126 30',13.5,N0)+L('M54 68L69.5 33M130.5 33L146 68',PI,2,RND)
 +P('M83 58H117L115 80C110 88 90 88 85 80Z',N0)+P('M86 60H114L112 78C108 84 92 84 88 78Z',N2)+P('M87 63L99 65L97 71H90ZM113 63L101 65L103 71H110Z','#fff')+P('M90 75C96 78 104 78 110 75C108 81 92 81 90 75Z','#fff')
 +G(T(100,58,-6),P('M-29 1C-28-13-14-16 0-16S28-13 29 1Z',MB,OL(4))+P('M-29 1C-28-13-14-16 0-16C-10-13-18-8-20 1Z',PI)+'<rect x="-34" y="-1" width="68" height="6.5" rx="3" fill="'+IC+'" '+OL(3)+'/>')
 +DISK(T(100,24,3,.98))+[0,1].map(m=>G(m?'translate(200 0) scale(-1 1)':'translate(0 0)',P('M68 40C64 34 66 22 72 19L80 18V44L74 46Z',N0,OL(2))+rep(4,i=>`<rect x="${[73,73,73,74][i]}" y="${17+i*7}" width="${[13,15,15,12][i]}" height="7.4" rx="3.6" fill="${N2}" stroke="${N0}" stroke-width="2.2"/>`)+L('M69 38C67 32 68 26 72 22',PI,1.8,RND))).join('')
 // the bin
 +P('M48 106H152L144 156H56Z',N0,OL(4))+P('M51 108H149L142 156H58Z',BL)+P('M51 108H84L86 156H58Z',MB)+L('M68 112L72 156M84 112L86 156M100 112V156M116 112L114 156M132 112L128 156',N0,3.2)
 +'<rect x="40" y="96" width="120" height="13" rx="4" fill="'+N0+'"/>'+R(43,98.5,114,5,PI)+R(43,103.5,114,2.5,MB)
 +W('M42 102C26 106 36 128 20 134S0 146 -6 146',5,PI);

// ================= CHARACTER =================
S.w_magd=u=>{const SK='#7a3418', SH='#4a1f12', HI='#c9693a';
 // her fingers over an edge, seen from the front: n of them, side by side
 const fing=(t,n,l=15)=>G(t,rep(n,i=>`<rect x="${n1(-l/2+(i===0||i===n-1?0:-1.5))}" y="${n1(i*7-n*3.5)}" width="${l}" height="7.4" rx="3.7" fill="${SK}" stroke="${N0}" stroke-width="2.4"/>`)+L(rep(n,i=>`M${n1(-l/2+3.5)} ${n1(i*7-n*3.5+2.6)}h${l-9}`),HI,1.6,RND));
 return R(0,0,200,150,IC)+P('M0 0H132L0 150Z',PI)
 // the drawing behind her: arch inside arch
 +L('M12 150V74A32 32 0 0 1 76 74V150M24 150V76A20 20 0 0 1 64 76V150M44 42V-4M12 74H76M-14 74A30 30 0 0 1 12 74M136 150V62A32 32 0 0 1 200 62V150M148 150V64A20 20 0 0 1 188 64V150M136 62H200M168 30V-4',MB,2)
 // a pencil, worn as a hairpin
 +G(T(124,23,-108),P('M-3.5 0H3.5V40L0 50L-3.5 40Z',N0,OL(5))+P('M-3.5 0H3.5V40H-3.5Z',RED)+P('M-3.5 40H3.5L0 50Z',PA)+L('M-1 2V39',HD,1.6))+W('M206 128C192 124 190 140 180 142S168 148 170 156',5,PI)
 // coat
 +P('M88 78L64 88C44 94 34 104 28 124L20 156H184L176 122C171 104 160 96 142 90L120 78Z',N0,OL(3))
 +P('M88 81L68 90C50 96 40 106 34 124L26 156H32L42 126C48 110 58 101 74 94L90 88Z',MB)
 +P('M94 68L90 92L104 114L122 92L123 60Z',SH)+P('M94 72L92 90L104 110L109 82Z',SK)
 +P('M86 76L77 94L103 130L107 114L92 92L92 78ZM125 72L135 92L111 130L107 114L121 92L121 74Z',N2,OL(3))+P('M86 76L77 94L81.5 100L90 80Z',IC)
 // hair: braids, wound up into a crown
 +P('M83 34C75 14 91 -2 114 1C141 2 155 22 149 42C147 56 135 65 122 63Z',N0,OL(3))
 +L('M92 15C104 5 123 7 133 19M90 25C104 13 123 15 133 31M133 9C143 17 147 30 143 44M125 27C133 35 135 46 129 57',BL,2.8,RND)+L('M97 9C106 3 118 3 127 8M141 20C145 26 147 34 145 42M96 20C106 13 118 14 126 21',PI,2.4,RND)
 // face, three quarters, turned to the work
 +P('M84 30C80.5 36 80 41 81 46L75.5 56.5C76 59 78.5 59.5 81 60C81 65 82 69 86 73C91 79 99 80 106 76C114 71 120 63 122 52C123 40 118 28 106 24C95 22 88 24 84 30Z',SK,OL(3))
 +P('M106 24C118 28 123 40 122 52C120 63 114 71 106 76C99 80 91 79 86 73C96 74 105 70 109 60C113 48 113 34 106 24Z',SH)+P('M84.5 31C82 36 81.5 41 82.5 46.5L77 56.5C79 58.5 81.5 58 84 57C86 51 85 44 86 38C87 33 89 29 92 26C88 27 86 28 84.5 31Z',HI)
 +L('M81 60C83 60 85 59 86 57.5',SH,1.6,RND)+P('M82 65.5C84 63.5 86 64 87.5 64.5C90 63.5 93 64.5 95.5 66.5C91 70 86 70.5 82.5 68.5Z',HD)+L('M82.5 66.8C86 66.5 91 66.5 95.5 66.5',HK,1.2,RND)
 +V(122,51,4.8,7.5,SK,OL(2.6))+L('M121 47C124 48 124 53 121 55',SH,1.6,RND)+O(123,62,3.4,N0)+O(123,62,2.2,LO)
 // eyes on what she is making, brows, glasses
 +P('M80.5 45.5C82.5 43 87 43 89.5 46C87.5 48.5 83 48.5 80.5 45.5ZM98 46.5C101 42.5 108 42.5 111.5 46.5C108 50 101.5 50 98 46.5Z','#fff')+O(83.8,46,2.3,N0)+O(103,46.6,2.8,N0)+L('M80 45C82.5 42 87 42.2 90 45.5M97.5 46C101 41.5 108 41.5 112 46',N0,2,RND)
 +L('M80.5 35C83 33 87 33 90 34.5M97 34.5C102 31.5 109 32 114 36',N0,2.6,RND)
 +O(85.5,45.5,8,'none',`stroke="${N0}" stroke-width="4"`)+O(105,46,10.5,'none',`stroke="${N0}" stroke-width="4"`)+L('M93.5 44.5C94 43.5 94.5 43.5 95 44.5M115.5 45.5L121 46.5',N0,3.6,RND)+O(85.5,45.5,8,'none',`stroke="${PI}" stroke-width="1.7"`)+O(105,46,10.5,'none',`stroke="${PI}" stroke-width="1.7"`)+L('M93.5 44.5C94 43.5 94.5 43.5 95 44.5M115.5 45.5L119 46',PI,1.5,RND)
 // a set square in one hand
 +J('M22 158L50 132',22,N0)+P('M30 84V146H106ZM42 110L74 136H42Z',IC,`${OL(6)} fill-rule="evenodd"`)+P('M30 84V146H106ZM42 110L74 136H42Z',PI,'fill-rule="evenodd"')+P('M30 84L106 146H92L30 95Z','#fff')+L(rep(7,i=>`M31 ${97+i*7}h${i%2?4:6}`),N0,1.8)
 +fing(T(63,115,-52),4)
 // in the other, a program everyone else had thrown away
 +J('M178 156L160 134',22,N0)+P('M150 128L166 118L176 134L160 146Z',N2,OL(3))+P('M150 128L166 118L169 122.5L153 132.5Z',PI)
 +P('M138 112C142 104 154 104 160 112L166 120L150 130L140 126Z',SK,OL(3))+DISK(T(130,112,10,.86))+fing(T(145,115,10),3,14)+P('M112 92l2-6 2 6 6 2-6 2-2 6-2-6-6-2zM154 92l1.5-4.5 1.5 4.5 4.5 1.5-4.5 1.5-1.5 4.5-1.5-4.5-4.5-1.5z',LO);};
}