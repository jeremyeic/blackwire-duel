// Pictures for the Syndicate's cards in the Elevation decks. Our own drawings, in the same screen-print style as art.js.
// In hand a card shows only the middle of its picture (x 46 to 154) with the name over the bottom third, so the subject sits high and central.
{ const {K0,K1,K2,AM,PA,RU,N0,N1,N2,IC,PI,BL,WA,LO,HU,RED,P,L,R,O,V,G,op,RND,n1,rep,LG,CP,W,J,win,rain,MAN,HOOD,who,RUN}=ART.kit, S=ART.S;
const OR='#c2591f', WH='#fff6e2', BR='#7d3216', DB='#5a2512';
const coin=(x,y,r,t=0,q=.62,a=PA,b=AM)=>G(`translate(${x} ${y}) rotate(${t})`,V(0,1.4,r,r*q,K0)+V(0,0,r,n1(r*q),b)+V(0,0,n1(r*.72),n1(r*q*.68),a));
const stars=(s,c=PA)=>P(s.map(([x,y,r])=>`M${x} ${y}h${r}v${r}h-${r}z`).join(''),c);
const poly=a=>'M'+a.map(p=>n1(p[0])+' '+n1(p[1])).join('L')+'Z';
// a keyhole, 17 tall, middle on x,y
const hole=(x,y,s,c=K0)=>G(`translate(${x} ${y}) scale(${s})`,P('M0-8.5A4.6 4.6 0 0 1 2.4 0L4.2 8.5H-4.2L-2.4 0A4.6 4.6 0 0 1 0-8.5Z',c));

// ---- firewalls: walls
S.kess=u=>{const D1='#6b2a14',D2='#42200f';
 // the corners of the rock, outside then inside
 const o=[[43,57],[52,35],[69,29],[84,9],[111,5],[127,18],[147,25],[157,49],[144,70],[137,91],[109,100],[93,89],[70,96],[55,79]],q=[[84,35],[112,30],[131,49],[119,73],[91,67],[68,57]];
 const f=(c,...a)=>P(poly(a),c,`stroke="${K0}" stroke-width="1.8" stroke-linejoin="round"`);
 const bit=(x,y,r,s)=>G(`translate(${x} ${y}) rotate(${r}) scale(${s})`,P('M-6-2L-1-6L5-4L6 2L1 6L-5 4Z',K0,`stroke="${K0}" stroke-width="3" stroke-linejoin="round"`)+P('M-6-2L-1-6L5-4L0 0Z',PA)+P('M0 0L5-4L6 2L1 6L-5 4L-6-2Z',D1));
 return R(0,0,200,150,WA)+P('M0 0H200V22L0 74Z','#ffb48a')+P('M0 118L200 108V150H0Z',RU)
 // where everything up there goes round and round
 +[[96,22],[118,33],[142,44]].map(([a,b])=>V(100,54,a,b,'none',`stroke="${PA}" stroke-width="1.6" transform="rotate(-16 100 54)"`)).join('')
 // the way in, and what hangs over it
 +P('M0 150L70 114H130L200 150Z',D2)+P('M34 150L84 114H92L70 150ZM166 150L116 114H108L130 150Z',D1)+V(100,122,52,6.5,K0)
 +P(poly(o),K0,`stroke="${K0}" stroke-width="7" stroke-linejoin="round"`)
 +f(PA,o[0],o[1],q[5])+f(WH,o[1],o[2],q[0],q[5])+f(PA,o[2],o[3],q[0])+f(WH,o[3],o[4],q[1],q[0])+f(PA,o[4],o[5],q[1])+f(WA,o[5],o[6],q[2],q[1])+f(RU,o[6],o[7],q[2])+f(D1,o[7],o[8],q[3],q[2])+f(D2,o[8],o[9],q[3])+f(D1,o[9],o[10],q[3])+f(D2,o[10],o[11],q[4],q[3])+f(D1,o[11],o[12],q[4])+f(D2,o[12],o[13],q[5],q[4])+f(RU,o[13],o[0],q[5])+f(WA,q[0],q[1],q[4],q[5])+f(RU,q[1],q[2],q[3],q[4])
 // what has run into it on the way
 +V(94,48,11,6.5,K0)+V(94.5,47.4,8.5,4.3,D1)+P('M84 50A11 6.5 0 0 0 105 49A12 5 0 0 1 84 50Z',PA)+V(75,44,3.6,2.6,RU)+V(113,57,4.4,3,D1)+V(134,66,4,2.6,K0)+V(76,83,4,2.6,K0)
 +G('translate(138 26) rotate(28)',P('M-5-16H5V6H-5Z',K0)+P('M-3-14H3V-2H-3Z',PA)+P('M7-15H27V-3H7ZM-27-15H-7V-3H-27Z',K0)+P('M9-13H25V-5H9ZM-25-13H-9V-5H-25Z',IC)+L('M14-13V-5M20-13V-5M-14-13V-5M-20-13V-5',K0,1.6)+L('M0-16V-24',K0,2)+O(0,-25,2.6,RED))
 +bit(28,34,20,1.1)+bit(178,86,60,1.3)+bit(20,86,-30,.8)+bit(178,14,10,.8)+bit(84,107,40,.6)+bit(120,109,-10,.7)+bit(144,102,80,.5)+bit(58,103,15,.6)
 // someone who was going that way
 +who(HOOD,100,149,.34,K0,`stroke="${K0}" stroke-width="12" stroke-linejoin="round"`)+who(HOOD,100,149,.34,PA)+P('M100 119C98 119 96.5 121 97 123.5C97.5 125.5 102.5 125.5 103 123.5C103.5 121 102 119 100 119Z',K0)
 +W('M-4 132C18 128 24 142 46 138S68 150 76 154',5,WA);};

// ---- firewalls: locks
S.scatter=u=>{const MD='#b98518',DK='#6e4a0c',X=104,Y=54;
 // one great shard with nothing else for miles: its corners, then where the facets meet
 const o=[[108,1],[128,24],[136,62],[124,98],[104,120],[82,104],[70,66],[80,26]],q=[[106,30],[118,58],[106,92],[88,62]];
 const f=(c,...a)=>P(poly(a),c,`stroke="${K0}" stroke-width="1.8" stroke-linejoin="round"`);
 const ray=(a,b,c)=>{const g=t=>`L${n1(X+230*Math.cos(t*Math.PI/180))} ${n1(Y+230*Math.sin(t*Math.PI/180))}`;return P(`M${X} ${Y}${g(a)}${g(b)}Z`,c);};
 return R(0,0,200,150,K0)
 // light goes in as one line and comes out as anything but
 +ray(-96,-84,DK)+ray(-76,-66,MD)+ray(-58,-46,LO)+ray(-40,-31,PA)+ray(-26,-14,LO)+ray(-9,-2,WH)+ray(3,14,LO)+ray(19,26,PA)+ray(-122,-112,DK)+ray(-144,-136,DK)
 // an empty plain
 +P('M0 104L200 96V150H0Z',DK)+P('M104 116L40 150H180Z',MD)+P('M104 116L78 150H140Z',LO)+L('M0 104L200 96',K0,2.4)+L('M0 120L70 114M138 110L200 106M0 138L52 130M156 126L200 122',K0,1.4)
 +P('M31 106L88 44V66L32 111Z',WH)
 // the shard
 +P(poly(o),K0,`stroke="${K0}" stroke-width="7" stroke-linejoin="round"`)
 +f(WH,o[7],o[0],q[0])+f(LO,o[0],o[1],q[0])+f(MD,o[1],o[2],q[1],q[0])+f(DK,o[2],o[3],q[2],q[1])+f(MD,o[3],o[4],q[2])+f(LO,o[4],o[5],q[2])+f(PA,o[5],o[6],q[3],q[2])+f(WH,o[6],o[7],q[0],q[3])+f(LO,q[0],q[1],q[2],q[3])
 +O(103.5,59,13.5,K0)+hole(103.5,59.5,1.15,WH)
 // whoever pointed the torch
 +P('M10 146L24 138H40L30 150H6Z',K0)+who(HOOD,20,140,.36,WH)+P('M20 107.5C18 107.5 16.7 109.5 17 111.7C17.5 113.7 22.5 113.7 23 111.7C23.3 109.5 22 107.5 20 107.5Z',K0)+J('M23 118L30 111',3.6,WH)+P('M27 107L32 104L36 109L31 113Z',K0,`stroke="${LO}" stroke-width="1"`)
 +W('M204 134C186 126 178 142 160 138S128 128 116 118',5,LO);};

S.fly=u=>{const MD='#b98518',DK='#6e4a0c';
 const splat=(x,y,s)=>G(`translate(${x} ${y}) scale(${s} ${s*.8})`,P('M-14 0L-7-5L-9-13L-1-8L6-14L6-6L15-4L9 2L14 9L4 7L-2 13L-5 6L-13 8Z',K0,`stroke="${K0}" stroke-width="4" stroke-linejoin="round"`)+P('M-14 0L-7-5L-9-13L-1-8L6-14L6-6L15-4L9 2L14 9L4 7L-2 13L-5 6L-13 8Z',BL)+L('M-4-3L4 4M4-3L-4 4',PI,2.6,RND));
 return R(0,0,200,150,LO)+P('M0 92L200 66V150H0Z',MD)+P('M0 92L200 66V72L0 99Z',DK)
 +P('M70 84L-20 40V58ZM70 84L-20 84V104ZM70 84L22 -10H44ZM70 84L-6 -10V8Z',WH)
 // the last three
 +splat(30,128,1.15)+splat(150,126,1.3)+splat(182,96,.8)
 // and the next one, looking up
 +P('M52 100C52 92 118 88 128 96C132 106 58 112 52 100Z',DK)
 +L('M60 78L42 70L36 76M58 86L40 88L34 97M62 94L50 104L48 112M88 92L96 102L94 110M84 98L86 110L82 116',K0,4.4,RND)
 +O(73,82,21,K0)+O(73,82,17.5,IC)+P('M73 64.5A17.5 17.5 0 0 0 57 90C62 78 70 70 84 68.5A17.5 17.5 0 0 0 73 64.5Z',PI)+P('M90 78A17.5 17.5 0 0 1 62 95.5C76 96 84 90 90 78Z',BL)+L('M62 92L70 84V76M78 97V88L86 82M66 97V90',K0,1.8)
 +O(66,72,6.5,K0)+O(80,70,7.5,K0)+O(66,72,4.5,WH)+O(80,70,5.5,WH)+O(68,70,2.2,K0)+O(82.5,68,2.6,K0)+L('M62 64L54 54M74 61L72 50',K0,2.6,RND)+O(53,53,2.6,K0)+O(72,49,2.6,K0)
 // the answer to it
 +G('translate(116 42) rotate(38)',P('M-6-44L-4.5-120H4.5L6-44Z',K0)+P('M-3-44L-2-120H.5V-44Z',WH)+P('M-14-48L-6-62H6L14-48V-34H-14Z',K0)+P('M-9-46L-3.5-58H0V-36H-9Z',RED)+P('M0-58H3.5L9-46V-36H0Z','#b3283f')
  +P('M-30-38H30C36-38 40-34 40-28V26C40 34 36 38 28 38H-28C-36 38-40 34-40 26V-28C-40-34-36-38-30-38Z',K0)+P('M-30-34H30C34-34 36-32 36-28V26C36 32 33 34 28 34H-28C-33 34-36 32-36 26V-28C-36-32-34-34-30-34Z',RED)
  +P('M-30-28H30V28H-30Z',K0)+P(rep(7,j=>rep(8,i=>{const x=-27.5+i*7,y=-25.5+j*7.5;return Math.abs(i-3.5)<1.2&&Math.abs(j-3)<1.6?'':`M${x} ${y}h5v5.5h-5z`;})),PA)
  +P('M-10-14H10V14H-10Z',K0)+hole(0,0,1.45,LO))
 +L('M42 30C46 20 54 12 62 8M34 24C38 14 46 6 54 2M160 90C166 84 170 78 172 70M168 96C174 90 178 84 180 78',K0,3,RND)
 +W('M-4 110C10 106 14 120 6 130S10 148 20 154',5,LO);};

S.syail=u=>{const MD='#b98518',DK='#6e4a0c',D3=K2;
 const pine=(x,y,s)=>`M${x} ${y-18*s}l${n1(6*s)} ${n1(9*s)}h${n1(-2.5*s)}l${n1(4.5*s)} ${n1(9*s)}h${n1(-16*s)}l${n1(4.5*s)} ${n1(-9*s)}h${n1(-2.5*s)}z`;
 return R(0,0,200,150,PA)+P('M0 0H200V150H0Z','#ffe9b0')+O(100,40,74,LO)+O(100,40,56,MD)
 // clouds pass below its elbows
 +P('M-4 66C6 58 16 62 20 68C28 64 36 68 38 74H-4ZM204 52C194 44 184 48 180 54C172 50 164 54 162 60H204Z',WH)
 // the range it gets up out of
 +P('M-6 152V112L14 96L26 104L48 84L78 84L100 74L122 84H152L174 102L186 92L206 110V152Z',K0)
 +P('M-2 150V114L14 100L26 108L48 88L70 90L62 112L74 124L58 150Z',MD)+P('M14 100L26 108L20 124L4 128L-2 114ZM48 88L70 90L60 104L46 108L34 118L26 108Z',WH)
 +P('M152 88L174 106L186 97L202 112V150H138L128 124L140 112L130 90Z',DK)+P('M152 88L174 106L164 112L152 104L142 110L130 90ZM186 97L202 112L190 114L182 108Z',PA)
 +P('M58 150L74 124L100 134L128 124L142 150Z',D3)
 // two arms like buttresses
 +['M52 100L38 70L64 50','M148 100L162 70L136 50'].map((d,i)=>L(d,K0,25,'stroke-linejoin="miter"')+L(d,i?DK:MD,18,'stroke-linejoin="miter"')).join('')+P('M44 100L30 71L50 57L56 63L42 74L54 98Z',LO)+P('M30 71L50 57L54 61L38 74Z',WH)+P('M170 71L150 57L146 61L162 74Z',PA)
 // a face that was a cliff once
 +P('M68 104L70 78L82 62H118L130 78L132 104L118 128L100 142L82 128Z',K0)+P('M72 102L74 80L84 66H100V136L85 125Z',MD)+P('M100 66H116L126 80L128 102L115 125L100 136Z',DK)
 +P('M74 80L84 66H116L126 80L118 76L110 82L100 74L90 82L82 76Z',WH)
 +P('M74 84L96 90V97L78 95ZM126 84L104 90V97L122 95Z',K0)+P('M81 90.5L93 93.5L92 95.5L82 94ZM119 90.5L107 93.5L108 95.5L118 94Z',LO)
 +P('M96 92H104L107 108L100 112L93 108Z',K0)+P('M97.5 94H100V109L95.5 107Z',LO)
 +P('M76 106L88 114L100 111L112 114L124 106L115 126L108 121L104 136L100 141L95 134L91 122L85 126Z',WH,`stroke="${K0}" stroke-width="2" stroke-linejoin="round"`)+P('M92 116H108L105 119H95Z',K0)
 // and what it keeps
 +L('M83 24V12C83 -7 117 -7 117 12V24',K0,15)+L('M83 24V12C83 -7 117 -7 117 12V24',WH,8)+L('M86.5 24V12C86.5 -2 113.5 -2 113.5 12V24',MD,2.4)
 +P('M66 18H134L137 60H63Z',K0)+P('M70 22H100V56H67Z',LO)+P('M100 22H130L133 56H100Z',MD)+P('M70 22H130L130.3 26H69.7Z',WH)+O(100,38,13,K0)+hole(100,39,1.05,WH)+P('M72.5 28h4v4h-4zM71 48h4v4h-4zM123.5 28h4v4h-4zM125 48h4v4h-4z',K0)
 +P('M52 44L66 40L72 47L70 60L60 66L50 60ZM148 44L134 40L128 47L130 60L140 66L150 60Z',K0)+P('M55 46L65 43L69 48L67 58L60 62L53 58Z',LO)+P('M145 46L135 43L131 48L133 58L140 62L147 58Z',MD)+L('M55 51L68 52M54 56L66 57M145 51L132 52M146 56L134 57',K0,1.8)
 // the woods, and someone in them
 +P(pine(20,150,1)+pine(34,154,1.2)+pine(6,152,1.3)+pine(170,152,1.2)+pine(184,150,.9)+pine(196,154,1.3)+pine(48,154,.8)+pine(156,154,.8),K0)+who(HOOD,70,151,.24,WH)
 +W('M-4 134C16 128 26 142 48 138S84 146 92 154',5,LO);};

// ---- firewalls: hunters
S.bumi=u=>{const D1='#b3283f',D2='#5a1624',D3='#7d1f33';
 const ham=(t,a,b)=>G(t,P('M-37-12L-31-19H-17V-14H17V-19H31L37-12V12L31 19H17V14H-17V19H-31L-37 12Z',K0)+P('M-33.5-10.5L-29.5-15.5H-20.5V15.5H-29.5L-33.5 10.5ZM-17-10.5H0V10.5H-17Z',a)+P('M0-10.5H17V10.5H0ZM20.5-15.5H29.5L33.5-10.5V10.5L29.5 15.5H20.5Z',b)+P('M-33-11L-29.5-15.5H-20.5V-12H-32ZM-17-10.5H17V-7.5H-17ZM20.5-15.5H29.5L32-12H20.5Z',WH));
 const arm=(d,a)=>L(d,K0,21,'stroke-linejoin="round"')+L(d,a,13.5,'stroke-linejoin="round"');
 return R(0,0,200,150,HU)+O(102,84,76,'#ff8290')+O(102,84,56,'#ffb3bb')
 // the ground it is named for
 +P('M0 116L40 112L84 118L120 112L160 118L200 112V150H0Z',D2)+P('M0 134L60 130L110 136L160 130L200 136V150H0Z',K0)
 +L('M34 134L16 140L20 150M66 134L76 142L70 154M22 122L4 120M150 134L168 142L164 152M112 138L116 154',D1,1.8)
 // the arm that is up
 +arm('M130 78L166 58L118 18',D1)+O(166,58,10.5,K0)+O(166,58,6,PA)+O(166,58,2.2,K0)
 +G('translate(14 26) scale(.86)',
  // legs like piles
  P('M72 92H96V124H104V136H60V124H70ZM108 92H132L134 124H144V136H100V124H110Z',K0)+P('M76 96H86V127H64V132H100V128H92V96H86V127H76Z',PA)+P('M112 96H128L130 128H140V132H108V128H113Z',D1)+L('M72 106H96M109 106H133M71 116H96M109 116H134',K0,3)
  // body and what burns in it
  +P('M54 52L70 38H134L150 52L145 84L132 101H72L59 84Z',K0)+P('M59 54L72 43H102V97H75L63 83Z',PA)+P('M102 43H132L145 54L141 83L129 97H102Z',D1)+P('M59 54L72 43H132L145 54L143 58H61Z',WH)
  +P('M80 64H124V92H80Z',K0)+P('M84.5 68.5H119.5V74H84.5ZM84.5 77H119.5V82H84.5ZM84.5 85H119.5V89H84.5Z',LO)+P('M84.5 68.5H102V74H84.5ZM84.5 77H102V82H84.5ZM84.5 85H102V89H84.5Z',WH)
  +[[69,66],[72,82],[135,66],[132,82]].map(([x,y])=>O(x,y,2.5,K0)).join('')
  // a head with no neck
  +P('M80 46V34C80 22 90 17 102 17S124 22 124 34V46Z',K0)+P('M84.5 43V34C84.5 26 91 21 102 21V43Z',PA)+P('M102 21C113 21 119.5 26 119.5 34V43H102Z',D1)+P('M82 26L102 31L122 26V40H82Z',K0)+P('M87 31L102 34.5L117 31V37H87Z',RED)+P('M92 32.2L99 33.8V37H92Z',WH))+O(126,79,11,K0)+O(126,79,6.5,D1)+O(126,79,2.4,K0)
 +ham('translate(106 18) rotate(-9)',PA,D1)
 // the arm that is down
 +arm('M72 80L36 86L46 118',PA)+O(74,79,11,K0)+O(74,79,6.5,PA)+O(74,79,2.4,K0)+O(36,86,10.5,K0)+O(36,86,6,HU)+O(36,86,2.2,K0)
 // on what used to be a program
 +G('translate(24 134) rotate(-20)',P('M-18-11H8L4-2L10 8H-18Z',K0)+P('M-15-8H4L1-2L5 5H-15Z',IC)+L('M-12-3H-4L-1 2',K0,1.6))+G('translate(70 135) rotate(16)',P('M16-11H-8L-3-3L-9 8H16Z',K0)+P('M13-8H-3L1-3L-4 5H13Z',IC)+L('M10-3H4V2',K0,1.6))
 +ham('translate(47 121) rotate(5) scale(.84)',PA,HU)
 +P('M10 116L0 108L4 120ZM84 122L96 116L92 128ZM18 104L8 94L23 100Z',IC,`stroke="${K0}" stroke-width="1.6" stroke-linejoin="round"`)
 +W('M204 124C190 120 184 138 168 134S150 146 142 154',5,HU);};


// ---- projects
S.ingatan=u=>{const file=(y,x,t,c,e='')=>P(`M${x} ${y}h${t}l3-6h24l3 6H${200-x}V112H${x}Z`,c,`stroke="${K0}" stroke-width="2.6" stroke-linejoin="round"`)+R(x+t+7,y-2.5,16,2.4,K0)+e;
 return R(0,0,200,150,K0)
 // a wall of small drawers, all of them shut
 +rep(4,j=>rep(6,i=>{const x=-10+i*37,y=-8+j*27;return R(x,y,34,24,(i+j*2)%5===1?RU:BR)+P(`M${x} ${y}h34v2.5h-34z`,OR)+R(x+9,y+6,16,6,K0)+R(x+10.5,y+7.5,13,3,(i+j)%3?RU:AM)+P(`M${x+13} ${y+16}h8v3h-8z`,K0);}))
 // what comes up when one of them is opened
 +P('M50 84L30 -4H170L150 84Z',OR)+P('M58 84L46 -4H154L142 84Z',AM)
 // the drawer, and who else is in it
 +P('M46 72H154L172 110H28Z',K0)+file(82,51,64,OR)+file(90,45,6,AM)
 // the one that is wanted again
 +G('translate(94 52) rotate(-8)',P('M-34-28H-29L-26-34H-8L-5-28H34V40H-34Z',K0,`stroke="${K0}" stroke-width="7" stroke-linejoin="round"`)+P('M-34-28H-29L-26-34H-8L-5-28H34V40H-34Z',WH)+P('M14-28H34V40H-2Z',PA)
  +P('M-27-20H27V28H-27Z',K0)+P('M-24-17H24V18H-24Z',AM)+P('M-24-17H6L-24 12Z','#ffc56a')+P('M-24 25V21H24V25Z',WH)+O(-14,-7,5.5,WH)
  +P('M-24 18V9H-18V4H-10V-3H-4V-13H-1V-16H1V-13H4V-3H10V7H16V3H24V18Z',K0)+P('M-2-9h4v3h-4zM-2-3h4v3h-4zM-7 3h3v3h-3zM-7 9h3v3h-3zM-1 4h3v3h-3zM5 3h3v3h-3zM5 9h3v3h-3zM18 9h3v3h-3z',PA))
 +file(99,38,96,PA)
 // a hand from above
 +P('M128 -6H186L180 12L160 22L126 14Z',K0)+P('M133 -6H182L176.5 9L159 18L130 11Z',WH)+P('M160 -6H182L176.5 9L159 18Z',PA)
 +P('M132 6L162 14L160 40L146 44L128 24Z',K0)
 +['M140 15L121 14L110 22','M143 22L126 23L116 32','M146 29L132 32L124 41','M150 35L140 40L134 48'].map(d=>J(d,12.5,K0)).join('')+P('M136 9L159 16L157 37L147 40L134 26Z',RU)+['M140 15L121 14L110 22','M143 22L126 23L116 32','M146 29L132 32L124 41','M150 35L140 40L134 48'].map(d=>J(d,8,RU)).join('')
 +L('M136 18.8L122 18.5L114 26M139 26L127 27.5L120 36M143 32.5L133 36L128 44',K0,2,RND)+L('M138 11.5L121 11.2L109 19.5M124 20.5L115 29M130 29.5L122 38.5M138 37.5L133 45.5',AM,1.7,RND)
 // the front of it
 +P('M22 106H178L172 154H28Z',K0)+P('M27 110H100V152H32Z',AM)+P('M100 110H173L168 152H100Z',OR)+P('M27 110H173L172.6 113.5H27.4Z',PA)
 +P('M74 118H126V132H74Z',K0)+P('M77 121H123V129H77Z',PA)+P('M81 124H105V126H81Z',K2)+P('M82 138H118V148H82Z',K0)+P('M85 140H115V143H85Z',PA)+P('M36 116h4v4h-4zM160 116h4v4h-4z',K0)
 +W('M204 96C190 94 190 112 182 120S186 140 174 154',5,AM);};

S.bank=u=>R(0,0,200,150,AM)+P('M0 0H116L0 124Z',PA)+P('M200 60V150H70Z',OR)
 +G('translate(80 72) rotate(-8)',
  P('M-72-52H84V58H-72Z',K0,op(.45))
  // the covers
  +P('M-78-56C-50-60-20-60 0-54C22-60 52-60 80-56V54C52 50 22 50 0 58C-20 50-50 50-78 54Z',K0)+P('M-74-52C-50-56-20-56 0-50C22-56 52-56 76-52V49C52 46 22 46 0 53C-20 46-50 46-74 49Z','#8f1f28')
  // two pages of figures
  +P('M-69-49C-46-54-16-54 0-46C18-54 48-54 71-49V44C48 40 18 40 0 48C-16 40-46 40-69 44Z',K0)+P('M-66-46C-46-51-18-51-2-43V44C-18 37-46 37-66 41Z',WH)+P('M2-43C18-51 48-51 68-46V41C48 37 18 37 2 44Z',PA)
  +P('M-16-48C-11-47-6-45-2-43V44C-6 42-11 40-16 39Z',AM)
  +L(rep(8,i=>`M-62 ${-36+i*9.5}C-48 ${-39+i*9.5}-32 ${-39+i*9.5}-20 ${-36+i*9.5}`),RU,1)+L('M-46-47V38M-32-48V37.5',RED,1.4)
  +P(rep(7,i=>`M-60 ${-32+i*9.5}h${8+(i*5)%5}v2.6h-${8+(i*5)%5}zM-29 ${-33+i*9.5}h${4+(i*7)%6}v2.6h-${4+(i*7)%6}z`),K2)
  // one page is not there any more
  +P('M0-45L6-47L4-40L9-34L5-28L10-20L5-14L9-6L4 0L10 8L5 14L9 22L4 28L8 36L4 43L0 46Z',WH,`stroke="${K0}" stroke-width="1.8" stroke-linejoin="round"`)
  // and the rest of the book is not a book
  +P('M15-39H64V33H15Z',K0)+P('M18-36H61V-33H23V30H18Z',RU)+P('M20.5-33H61V-31H25V30H20.5Z',AM)+P('M25-31H61V30H25Z',K1)
  +G('translate(43 -3) rotate(10)',P('M-17-25H17V25H-17Z',K0)+P('M-14.5-22.5H14.5V22.5H-14.5Z',WH)+P('M-11-19H11V11H-11Z',RED)+P('M0-17L9-4L0 9L-9-4Z',K0)+P('M0-12L5.5-4L0 4L-5.5-4Z',LO)+P('M-11 14H11V16H-11ZM-11 18H4V20H-11Z',K0))
  +coin(31,24,6.5,-10,.6)+coin(55,25,7,14,.6)+coin(44,28,6.5,0,.6,WH)
  // ribbon
  +P('M-6 47L-2 46L0 68L-6 64L-11 69Z',RED,`stroke="${K0}" stroke-width="2"`))
 +W('M204 22C190 26 186 10 172 16S158 6 160 -4',5,AM)+W('M-4 142C16 132 30 150 52 142S84 148 92 154',5,AM);

// ---- assets
S.humres=u=>{
 // one of them, feet on 0,0 and 118 tall: a, b = lit side and dark side of the shell, c, d = of the suit; on = switched on
 const bot=(x,y,k,a,b,c,d,on)=>G(`translate(${x} ${y}) scale(${k}) translate(0 -118)`,L('M0-8V-15',K0,3)+O(0,-17,on?4.5:3.5,K0)+(on?O(0,-17,2.6,RED):'')
  +J('M-15 36L-20 56L-18 72',9.5,K0)+(on?J('M15 36L27 24L22 6',9.5,K0):J('M15 36L20 56L18 72',9.5,K0))+J('M-15 37L-20 56L-18 64',4.5,c)+(on?J('M15 36L27 24L24 14',4.5,d):J('M15 37L20 56L18 64',4.5,d))+O(-18,72,3.2,a)+(on?O(22.5,7,3.2,b):O(18,72,3.2,b))
  +P('M-14 68H14L13 110H17V118H1L0 80L-1 118H-17V110H-13Z',K0)+P('M-10 70H-1L-4 112H-10Z',c)+P('M10 70H1L4 112H10Z',d)
  +P('M-13 30H13L18 38L15 72H-15L-18 38Z',K0)+P('M-12 33H0V69H-12.5L-15 39Z',c)+P('M12 33H0V69H12.5L15 39Z',d)+P('M-7 31H7L0 48Z',WH,`stroke="${K0}" stroke-width="1.6"`)+P('M-2.5 34H2.5L1.5 38L4 58L0 63L-4 58L-1.5 38Z',RED,`stroke="${K0}" stroke-width="1.4"`)
  +P('M-19-3C-19-7-17-9-13-9H13C17-9 19-7 19-3V22C19 26 17 28 13 28H-13C-17 28-19 26-19 22Z',K0)+P('M-16-5H0V25H-12C-15 25-16 24-16 21Z',a)+P('M16-5H0V25H12C15 25 16 24 16 21Z',b)+R(-23,5,4.5,10,K0)+R(18.5,5,4.5,10,K0)
  +(on?O(-7,6,6,K0)+O(7,6,6,K0)+O(-7,6,4,WH)+O(7,6,4,WH)+O(-6,6,2,RED)+O(8,6,2,RED):P('M-14 1H14V11H-14Z',K0)+L('M-10 6H-4M4 6H10',b,2))
  +P('M-9 16H9V21.5H-9Z',K0)+L('M-7 18.7H7',on?WH:b,2.6,'stroke-dasharray="2 1"'));
 return R(0,0,200,150,PA)+P('M0 0H200V44L0 96Z','#fff3d2')
 // the door they come out of
 +P('M0 4H202V16H0Z',BR)+P('M-2 0H202V6H-2ZM-2 15H202V18H-2Z',K0)+P(rep(12,i=>`M${i*18-4} 15l6-9h8l-6 9z`),AM)
 // the belt
 +P('M-2 116H202V136H-2Z',K0)+P('M0 119H200V123H0Z',OR)+rep(9,i=>O(12+i*22,130,6,BR)+O(12+i*22,130,2.2,K0))+P('M0 138H200V150H0Z',BR)
 +[[8,.82],[192,.82],[53,.86],[147,.86]].map(([x,k])=>bot(x,118,k,AM,OR,K2,K1,0)).join('')
 // the next one off it
 +bot(99,144,.98,WH,AM,RU,BR,1)
 +G('translate(124 32) rotate(16)',P('M-8-12H8V12H-8Z',K0)+P('M-5.5-9.5H5.5V9.5H-5.5Z',RED)+P('M-3-7h6v5h-6z',WH)+L('M-3 2H3M-3 5.5H1',WH,1.5))
 +W('M-4 146C12 140 18 152 36 146S66 138 78 146',5,AM);};

S.idio=u=>{
 const gear=(x,y,r,n,t,c,w=.2)=>P(rep(n,i=>{const a=t+i*2*Math.PI/n,p=(R1,k)=>`${n1(x+R1*Math.cos(a+k))} ${n1(y+R1*Math.sin(a+k))}`;return `M${p(r*.8,-w*1.3)}L${p(r*1.24,-w)}L${p(r*1.24,w)}L${p(r*.8,w*1.3)}Z`;})+`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0-${2*r} 0z`,c);
 const spring=(x,y,x2,y2,n,w)=>{let d=`M${x} ${y}`;const l=Math.hypot(x2-x,y2-y),a=(x2-x)/l,b=(y2-y)/l;for(let i=1;i<n*2;i++){const t=i/(n*2),k=i%2?w:-w;d+=`L${n1(x+(x2-x)*t-b*k)} ${n1(y+(y2-y)*t+a*k)}`;}return d+`L${x2} ${y2}`;};
 return R(0,0,200,150,BR)+P(rep(8,i=>{const a=i*Math.PI/4+.2,b=a+.38;return `M100 62L${n1(100+190*Math.cos(a))} ${n1(62+190*Math.sin(a))}L${n1(100+190*Math.cos(b))} ${n1(62+190*Math.sin(b))}Z`;}),RU)+P('M0 134H200V150H0Z',K0)
 // legs from two different things
 +L(spring(80,102,70,134,5,6),K0,6,RND)+L(spring(80,102,70,134,5,6),PA,2.6,RND)+P('M56 132H84V139H56Z',K0)+R(59,134,22,2,PA)
 +L('M112 102L122 118L114 130',K0,9,RND)+L('M112 102L122 118L114 130',AM,4,RND)+gear(116,133,7,8,0,K0)+O(116,133,3.5,AM)
 // the arm that holds what it has got
 +L('M122 76L147 90L147 70',K0,10,RND)+L('M122 76L147 90L147 70',PA,4.5,RND)+O(147,90,6.5,K0)+O(147,90,3,RED)
 +[[0,0],[-1.5,-6],[1.5,-12],[0,-18]].map(([a,b])=>coin(146+a,66+b,11,0,.36,PA,AM)).join('')
 // the arm that gets it
 +L('M72 78L54 64L52 80',K0,10,RND)+L('M72 78L54 64L52 80',AM,4.5,RND)+O(54,64,6.5,K0)+O(54,64,3,RED)
 +G('translate(8 -4)',P('M30 112V98A14 14 0 0 1 58 98V112H49V98A5 5 0 0 0 39 98V112Z',K0,`stroke="${K0}" stroke-width="6" stroke-linejoin="round"`)+P('M30 112V98A14 14 0 0 1 58 98V112H49V98A5 5 0 0 0 39 98V112Z',RED)+P('M30 105h9v7h-9zM49 105h9v7h-9z',WH))
 // a body that was a till, not quite upright
 +G('translate(97 84) rotate(-7)',P('M-32-19H30L34 21H-28Z',K0)+P('M-28.5-15.5H2V17.5H-25Z',AM)+P('M2-15.5H27L30.5 17.5H2Z',OR)+P('M-28.5-15.5H27L27.3-12H-28.2Z',PA)+P('M-22-8H8V14H-20Z',K0)+P('M-19-5H5V11H-17.5Z',WH)+coin(-12,8,5,0,.5)+coin(-3,8.5,5,0,.5)+coin(-8,4,5,0,.5)+coin(1,3,4.5,10,.5)
  +O(19,-1,7.5,K0)+O(19,-1,5,PA)+L('M19-1L22-4',K0,2,RND)+P('M13 10h4v4h-4zM21 10h4v4h-4z',K0))
 +L(spring(98,66,106,52,3,6),K0,6,RND)+L(spring(98,66,106,52,3,6),PA,2.6,RND)
 // one coin too many for a head
 +G('translate(109 33) rotate(14)',gear(0,0,24,11,.1,K0,.17)+O(0,0,22,AM)+O(0,0,18.5,K0)+O(0,0,17,PA)+P('M0-17A17 17 0 0 1 0 17A26 26 0 0 0 0-17Z','#ffc56a')
  +O(-7,-4,6.5,K0)+O(-7,-4,4.5,WH)+O(-6,-3,2.2,RED)+R(5,-11,5,13,K0)+L('M-14-12L-3-9',K0,2.6,RND)+P('M-11 5C-4 9 6 9 12 4C11 13-6 16-11 5Z',K0)+P('M-8 7.5L-4 9L-5 11ZM-2 9.3H3L.5 12ZM5 8.8L9 7.2L7 10.5Z',WH)
  )
 // whose money it was
 +coin(46,122,5,30)+coin(58,120,4.5,-40)+coin(52,114,4.5,10)+coin(40,130,4.5,60)
 +who(HOOD,50,160,.38,IC,`stroke="${N0}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"`)+P('M50 126C47 126 45.5 128.5 46 131.5C47 134 53 134 54 131.5C54.5 128.5 53 126 50 126Z',N0)
 +W('M204 142C188 138 180 150 162 144S140 150 130 154',5,AM);};

// ---- upgrades
S.mercia=u=>{
 return R(0,0,200,150,K2)+R(0,22,200,24,DB)+R(0,44,200,26,BR)+R(0,68,200,28,RU)+R(0,94,200,40,OR)
 // the next address
 +P('M168 134V48H176V38H190V30H204V134Z',K0)+win(174,56,3,8,9,9,4,5,AM,'101101011')+P('M0 134V74H8V62H22V84H30V134Z',K0)+win(4,80,3,5,8,10,3.5,4,AM,'10011010')
 +P('M0 130H200V150H0Z',K0)+P('M0 130H200V132H0Z',AM)
 // a lamp to see by
 +P('M150 70L206 44V122Z',PA,op(.45))+P('M150 70L206 62V104Z',PA,op(.6))
 // legs
 +L('M98 98L88 118L72 130',K0,14,RND)+L('M98 98L88 118L72 130',BR,7,RND)+P('M58 126L74 122L80 134H56Z',K0)
 +L('M106 98L124 112L122 130',K0,14,RND)+L('M106 98L124 112L122 130',AM,7,RND)+P('M114 126H132L140 136H112Z',K0)+R(116,130,18,2.5,AM)+O(124,112,3,K0)
 // the wall it has brought along
 +G('translate(76 56) rotate(14)',P('M-28-48H18V46H-28Z',K0)+P('M-28-48L-36-42V40L-28 46Z',K0)+P('M-29-42L-33.5-38.5V37L-29 40Z',RU)
  +rep(6,j=>{const y=-45+j*15;return (j%2?[[-25,18],[-5,20]]:[[-25,9],[-14,19],[7,8]]).map(([x,w],i)=>R(x,y,w,12.5,(i+j*2)%5===1?AM:(i+j)%4===2?WH:PA)).join('');}))
 // straps and body
 +G('translate(108 78) rotate(12)',P('M-18-22H12C20-22 24-16 24-8V14C24 22 18 26 10 26H-14C-20 26-22 22-22 16V-16C-22-20-20-22-18-22Z',K0)+P('M-17-18H2V22H-13C-16 22-18 20-18 16Z',AM)+P('M2-18H12C17-18 20-14 20-8V14C20 19 16 22 10 22H2Z',OR)+P('M-17-18H12C15-18 17.5-16 19-13H-17Z',PA)+L('M-20-6C-6-14 8-14 22-4',K0,5)+P('M6 2h9v9h-9z',K0)+P('M8 4h5v5h-5z',RED)+L('M-12 6H-1M-12 12H-1',K0,2.4))
 // the arm with the lamp
 +L('M112 76L124 92L142 74',K0,11,RND)+L('M112 76L124 92L142 74',PA,5,RND)+O(112,76,5,K0)+O(112,76,2.2,RED)
 +G('translate(144 71) rotate(-4)',P('M-8-5H2L8-10V10L2 5H-8Z',K0)+P('M4-5L6.5-7V7L4 5Z',WH))
 // an inspector's hat, an inspector's eye
 +G('translate(124 42) rotate(6)',P('M-6 18H6V6H-6Z',K0)+P('M-17-10H15C19-10 20-7 20-4V8C20 12 17 14 14 14H-12C-16 14-18 12-18 8Z',K0)+P('M-14-7H2V10.5H-11C-13.5 10.5-14.5 9-14.5 7Z',PA)+P('M2-7H14C16-7 16.5-5.5 16.5-4V7C16.5 9.5 15 10.5 13 10.5H2Z',AM)
  +O(10,1,8.5,K0)+O(10,1,6,WH)+O(12,1,3,RED)+L('M-10-1H-3M-10 4H-3',K0,2)
  +P('M-15-12C-16-26-6-29 1-29S17-26 16-12Z',K0)+P('M-24-14C-10-11 12-11 25-14V-8.5C12-6-10-6-24-8.5Z',K0)+P('M-11-15C-11-23-5-25.5 0-25.5L-2-14.5Z',RU)+L('M-15-14.5H16',AM,2.4))
 +W('M204 140C186 136 176 148 156 142S120 150 104 144S60 150 52 154',5,AM);};

S.mahkota=u=>{
 const tw=(x,w,t,b,n)=>P(`M${x-w-3} ${b}V${t+15}L${x} ${t-6}L${x+w+3} ${t+15}V${b}Z`,K0)+P(`M${x-w} ${b}V${t+16}L${x} ${t}V${b}Z`,PA)+P(`M${x+w} ${b}V${t+16}L${x} ${t}V${b}Z`,AM)+P(`M${x-w-3} ${t+15}H${x+w+3}V${t+18.5}H${x-w-3}Z`,K0)+win(x-w+2.5,t+22,2,n,w,7.5,w-5,4.2,K0,'1');
 const bolt=(x,y,s,h)=>G(`translate(${x} ${y}) scale(${s} ${h})`,P('M4 0H-7L-12 18H-3L-9 36L10 12H1Z',K0,`stroke="${K0}" stroke-width="5" stroke-linejoin="round"`)+P('M4 0H-7L-12 18H-3L-9 36L10 12H1Z',LO)+P('M4 0H-2L-6 16H2L-9 36L-3 18H-12L-7 0Z',WH));
 return R(0,0,200,150,K0)+P('M0 0H200V112H0Z',K1)
 // the grid overhead, all of it running to one place
 +L(rep(13,i=>`M100 104L${n1(100+230*Math.cos(Math.PI+i*Math.PI/12))} ${n1(104+230*Math.sin(Math.PI+i*Math.PI/12))}`)+[34,58,84,112,142].map(r=>`M${100-r} 104A${r} ${r} 0 0 1 ${100+r} 104`).join(''),RU,1.5)
 +[[34,3],[34,9],[58,2],[58,10],[84,1],[84,11],[112,2],[112,4],[112,8],[112,10],[84,3],[84,9]].map(([r,i])=>O(n1(100+r*Math.cos(Math.PI+i*Math.PI/12)),n1(104+r*Math.sin(Math.PI+i*Math.PI/12)),2.2,AM)).join('')
 // the town below, dark but for one address
 +P('M0 150V118H10V108H24V120H34V112H46V124H58V150ZM200 150V116H190V106H178V118H166V110H154V124H142V150Z',K0,`stroke="${BR}" stroke-width="1.4"`)+win(13,114,2,3,6,9,2.5,3,RU,'1011')+win(181,112,2,3,6,9,2.5,3,RU,'1101')
 +P('M76 152V122L100 110L124 122V152Z',K0)+P('M80 152V125L100 115V152Z',AM)+P('M100 115L120 125V152H100Z',RU)+win(85,129,2,2,8,9,4.5,5,WH,'1')+win(105,129,2,2,8,9,4.5,5,LO,'1')
 +bolt(68,90,.8,.95)+bolt(134,90,.8,.95)+bolt(101,92,.9,.6)
 // a crown somebody lives in
 +tw(76,8.5,30,74,4)+tw(124,8.5,30,74,4)+tw(100,11,15,76,5)+tw(54,8.5,20,72,5)+tw(146,8.5,20,72,5)
 +[[54,13],[76,23],[100,7],[124,23],[146,13]].map(([x,y],i)=>O(x,y+1,i===2?5.5:4.5,K0)+O(x,y+1,i===2?3.4:2.6,RED)).join('')
 +P('M41 62C60 76 140 76 159 62L155 92C138 103 62 103 45 92Z',K0)+P('M45 69C64 80 84 80.5 100 80.5V97C78 97 60 95 48.5 89.5Z',PA)+P('M155 69C136 80 116 80.5 100 80.5V97C122 97 140 95 151.5 89.5Z',AM)+L('M46 71.5C66 82 134 82 154 71.5',WH,1.6)
 +P('M100 79L109 88.5L100 98L91 88.5Z',K0)+P('M100 82.5L105.5 88.5L100 94.5L94.5 88.5Z',RED)+[[60,83.5],[76,87.5],[124,87.5],[140,83.5]].map(([x,y])=>O(x,y,4,K0)+O(x,y,2,LO)).join('')
 +W('M-4 134C14 128 26 146 44 140S70 150 78 146',5,AM);};

// ---- operations
S.kpi=u=>R(0,0,200,150,RU)+P('M0 0H140L0 96Z',OR)
 // things are looking up
 +[[2,112],[27,96],[152,40],[177,18]].map(([x,y])=>P(`M${x-2} ${y-2}h23v${160-y}h-23z`,K0)+P(`M${x} ${y}h9v${150-y}h-9z`,PA)+P(`M${x+9} ${y}h10v${150-y}h-10z`,AM)).join('')
 +L('M-6 104L40 72',K0,9)+L('M-6 104L40 72',WH,4)+L('M146 26L184 4',K0,9)+L('M146 26L184 4',WH,4)
 +G('translate(100 76) rotate(-5)',P('M-50-60H54V76H-50Z',K0,op(.45))+P('M-54-64H54V80H-54Z',K0)+P('M-50-60H0V80H-50Z',BR)+P('M0-60H50V80H0Z',DB)
  +P('M-46-54H46V80H-46Z',K0)+P('M-43-51H43V80H-43Z',WH)+P('M20-51H43V80H-10Z','#fff3d2')
  // four boxes, and only two of them will do
  +[[-40,-40],[3,-40],[-40,3],[3,3]].map(([x,y],i)=>P(`M${x} ${y}h37v38h-37z`,K0)+P(`M${x+2.5} ${y+2.5}h32v33h-32z`,[PA,AM,AM,PA][i])).join('')
  +G('translate(-21.5 -21)',G('rotate(-12)',P('M-11-12H5V11H-11Z',K0)+P('M-9-10H3V9H-9Z',RU))+G('rotate(10)',P('M-4-12H12V11H-4Z',K0)+P('M-2-10H10V9H-2Z',WH)+P('M4-6L8 0L4 6L0 0Z',RED)))
  +G('translate(18 -24)',P('M-14-12H14V13H-14Z',K0)+P('M-12-10H-1V-4H-12ZM1-10H12V-4H1ZM-12-2H-7V4H-12ZM-5-2H5V4H-5ZM7-2H12V4H7ZM-12 6H-1V11H-12ZM1 6H12V11H1Z',WA))
  +G('translate(-21.5 22)',P('M0-14L13 0H6V13H-6V0H-13Z',K0)+P('M0-9.5L7.5-2H3.5V10.5H-3.5V-2H-7.5Z',WH))
  +G('translate(18 19)',coin(0,6,12,0,.5)+coin(0,1,12,0,.5)+coin(0,-5,12,0,.5,WH))
  +['M22-14L30-5L47-29','M22 29L30 38L47 14'].map(d=>L(d,K0,12,'stroke-linejoin="miter"')+L(d,RED,6.5,'stroke-linejoin="miter"')).join('')
  // the clip
  +P('M-24-66H-9C-9-78 9-78 9-66H24V-48H-24Z',K0)+P('M-20-62H0V-52H-20Z',PA)+P('M0-62H20V-52H0Z',AM)+O(0,-67,3.5,AM))
 // the pencil that has just done it
 +G('translate(146 87) rotate(38)',P('M0 0L7-15H68V15H7Z',K0,`transform="scale(1 .62)"`)+P('M5 0L10-6H16V6H10Z',PA)+P('M16-6H70V0H16Z',RED)+P('M16 0H70V6H16Z','#b3283f'))
 +W('M-4 128C8 124 12 140 26 136S38 148 34 154',5,AM);

S.petty=u=>{const D1='#c23038',D2='#8f1f28';
 return R(0,0,200,150,AM)+P('M-10 0H40L4 112H-46ZM52 0H98L62 112H16ZM110 0H156L120 112H74ZM168 0H214L178 112H132Z',PA)
 // the desk, first thing
 +P('M0 104H200V150H0Z',BR)+P('M0 104H200V107H0Z',K0)+P('M10 107H150L200 130V150H-10Z',RU)+P('M34 128L166 122L190 134L60 146Z',K0,op(.6))
 // the lid
 +G('translate(0 6) translate(100 66) scale(.95) translate(-100 -66)',L('M84 8V2C84 -4 116 -4 116 2V8',K0,5)
 +P('M52 62L58 10C58 6 61 4 65 4H135C139 4 142 6 142 10L148 62Z',K0)+P('M57 60L62.5 11C62.5 9 64 8 66 8H134C136 8 137.5 9 137.5 11L143 60Z',D2)+P('M57 60L62.5 11C62.5 9 64 8 66 8H100L70 60Z',D1)+P('M64 56L68.5 14H131.5L136 56Z',K0,op(.5))+L('M63 11.5H137',WH,1.8,op(.9))
 // what is in it
 +P('M46 58H154L156 70H44Z',K0)
 +G('translate(76 46) rotate(-14)',P('M-20-13H20V14H-20Z',K0)+P('M-17.5-10.5H17.5V14H-17.5Z',WH)+P('M-14-7H14V14H-14Z',AM)+O(0,2,6,WH)+O(0,2,3.5,RU))+G('translate(92 44) rotate(6)',P('M-20-13H20V16H-20Z',K0)+P('M-17.5-10.5H17.5V16H-17.5Z',PA)+P('M-14-7H14V16H-14Z',OR)+O(0,2,6,PA)+O(0,2,3.5,K0))
 +coin(122,56,14,-8,.55)+coin(134,50,12,18,.55,WH)+coin(114,46,12,-24,.6,WH)+coin(62,60,11,10,.5)+coin(84,61,12,-6,.5,WH)+coin(104,61,12,8,.5)
 // the box itself
 +P('M42 66H158L152 126C152 130 149 132 145 132H55C51 132 48 130 48 126Z',K0)+P('M47 70H100V128H55C53 128 52 127 52 125Z',RED)+P('M100 70H153L148 125C148 127 147 128 145 128H100Z',D1)+P('M47 70H153L152.5 75H47.5Z','#ffb48a')+P('M50 82L51 94L62 82Z',WH,op(.75))
 +P('M86 78H114V108H86Z',K0)+P('M89 81H100V105H89Z',PA)+P('M100 81H111V105H100Z',AM)+hole(100,92,.95)
 +L('M100 96L112 118',K0,2.2)+G('translate(114 121) rotate(-20)',O(0,0,8,K0)+O(0,0,5,AM)+O(0,0,2.4,K0))
 +P('M53 120h4v4h-4zM143 120h4v4h-4z',K0))
 // one that got away
 +coin(170,128,10,0,.5)+coin(28,122,9,0,.5,WH)
 +W('M204 114C190 110 190 126 180 134S186 146 176 154',5,AM);};
}
