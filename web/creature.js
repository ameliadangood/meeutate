// Draws a genome as an SVG creature.
// Output is built only from numbers and the constants here. `label` must be fixed text.
// Each list below is in the same order as its list in features.js.
import { MAX, RARE, visibleRare } from './genome.js';
import { COLORS, rgb, far } from './colors.js';
import { OUTLINES } from './outlines.js';

const INK='#1d1828',F=n=>+n.toFixed(2);
const mix=(a,b,t)=>{a=rgb(a);b=rgb(b);return'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const lum=h=>{const c=rgb(h);return c[0]*.3+c[1]*.59+c[2]*.11};
const star=(x,y,r,f,cl='')=>`<path class="${cl}" d="M${x} ${y-r}Q${x} ${y} ${x+r} ${y}Q${x} ${y} ${x} ${y+r}Q${x} ${y} ${x-r} ${y}Q${x} ${y} ${x} ${y-r}Z" fill="${f}"/>`;
// Bodies: outline, head top, head half-width, where tops attach, eye line, where the chest starts, shift
const BODY=[
 /* 🪿 long neck */ {d:'M8 98C8 68 28 74 28 56C28 49 23 43 23 33A12 12 0 0 1 47 33C47 43 42 49 42 56C42 74 62 68 62 98Z',top:21,hw:11,ear:[7,24],ey:33,low:47,dy:6},
 /* 🦤 plump */ {d:'M6 98C0 62 14 58 20 46C20 32 26 26 35 26C44 26 50 32 50 46C56 58 70 62 64 98Z',top:26,hw:14,ear:[10,30],ey:39,low:50,dy:2,beak:1},
 /* 🍐 pear */ {d:'M7 98C2 62 22 58 23 40A12 14 0 0 1 47 40C48 58 68 62 63 98Z',top:26,hw:11.5,ear:[8,30],ey:40,low:47,dy:2},
 /* 🔔 bell */ {d:'M2 98C2 76 13 78 14 58V44A21 20 0 0 1 56 44V58C57 78 68 76 68 98Z',top:24,hw:19,ear:[13,29],ey:43,low:50,dy:0},
 /* 🧊 cube */ {d:'M12 98V33a4 4 0 0 1 4-4H54a4 4 0 0 1 4 4V98Z',top:29,hw:21,ear:[15,30],ey:45,low:52,dy:0},
 /* 🐋 wide mound */ {d:'M1 98V66C1 46 16 37 35 37C54 37 69 46 69 66V98Z',top:37,hw:26,ear:[17,41],ey:54,low:60,dy:0},
 /* 🥒 tall and thin */ {d:'M23.5 98V32a11.5 11.5 0 0 1 23 0V98Z',top:20.5,hw:10.5,ear:[7,23],ey:34,low:41,dy:7},
 /* 👻 wavy hem */ {d:'M14 66V44a21 20 0 0 1 42 0V66'+'q-3.5 8-7 0'.repeat(6)+'Z',top:24,hw:19,ear:[13,29],ey:42,low:49,dy:0}];
const pair=(b,c,f,lean=0)=>[-1,1].map(s=>`<g transform="translate(${35+s*b.ear[0]} ${b.ear[1]}) scale(${s} 1) rotate(${F(14+lean+c.topTilt+c.droop*50)}) scale(${c.topWide} ${c.topSize})"><g class="tw">${f}</g></g>`).join('');
const cen=(b,c,f)=>`<g transform="translate(35 ${b.top}) rotate(${F(c.topTilt*.3+c.droop*9)}) scale(${F(.5+c.topWide*.5)} ${c.topSize})">${f}</g>`;
// Tops return [behind the body, in front of it]
const TOP=[
 /* 🏠 roof haircut */ (b,c)=>{const w=b.hw+5;return['',cen(b,c,`<rect x="${w*.34}" y="-12" width="4.5" height="10" fill="${c.sh}"/><path d="M${-w} 6L0 -13L${w} 6Z" fill="${c.ac}" stroke="${c.ac}" stroke-width="2.5" stroke-linejoin="round"/><path d="M${-w+1} 6H${w-1}" stroke="${c.as}" stroke-width="1.6" stroke-linecap="round"/>`)]},
 /* 🦌 antlers */ (b,c)=>[pair(b,c,`<path d="M0 6V-9Q0 -13 4 -16M0 -2Q6 -3 7 -9M0 -8Q-5 -9 -5 -14" stroke="${c.ac}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`),''],
 /* 🐰 long ears */ (b,c)=>[pair(b,c,`<path d="M-4.5 7V-14a4.5 4.5 0 0 1 9 0V7Z" fill="${c.bo}"/><path d="M-2 5V-13a2 2 0 0 1 4 0V5Z" fill="${c.ac}"/>`,-4),''],
 /* 🐐 curved horns */ (b,c)=>[pair(b,c,`<path d="M-4 5C-4 -10 5 -15 13 -9C7 -9 4 -4 4 5Z" fill="${c.ac}"/><path d="M-2.6 -3L4 -1M0 -8L5 -4.5" stroke="${c.as}" stroke-width="1.2"/>`,-10),''],
 /* 🥬 leafy frill */ (b,c)=>{const n=9,w=b.hw+2;return[Array.from({length:n},(_,i)=>{const a=Math.PI*(1+i/(n-1));return`<circle cx="${F(35+Math.cos(a)*w)}" cy="${F(b.top+11+Math.sin(a)*14)}" r="${F((3.4+w*.13)*c.topSize)}" fill="${i%2?c.as:c.ac}"/>`}).join(''),'']},
 /* 🍄 mushroom cap */ (b,c)=>{const w=b.hw+7;return['',cen(b,c,`<path d="M${-w} 5C${-w} -9 ${-w*.5} -13 0 -13S${w} -9 ${w} 5Q0 9 ${-w} 5Z" fill="${c.ac}"/>${[[-.55,-2,2.4],[0,-7,3],[.55,-1,2.6]].map(q=>`<circle cx="${q[0]*w}" cy="${q[1]}" r="${q[2]}" fill="${c.bg}"/>`).join('')}`)]},
 /* 🤖 antennae */ (b,c)=>[pair(b,c,`<path d="M0 5V-9" stroke="${c.sh}" stroke-width="2.2"/><circle cy="-11" r="3.8" fill="${c.ac}"/><rect x="-3.5" y="1" width="7" height="5" rx="1.5" fill="${c.ac}"/>`,-6),''],
 /* 🌋 smoking peak */ (b,c)=>{const w=Math.min(b.hw,15);return[cen(b,c,`<path d="M${-w} 10L-5 -9H5L${w} 10Z" fill="${c.sh}"/><path d="M-5.4 -9H5.4L7.5 -2Q6 1 4.2 -2Q2 4 0 -1Q-3 3 -4 -3Q-6 0 -7.3 -2.5Z" fill="${c.ac}"/><circle cx="1" cy="-14" r="2.6" fill="${c.ac}" opacity=".85"/><circle cx="5" cy="-18.5" r="3.4" fill="${c.ac}" opacity=".6"/>`),'']}];
// One blinking eye: narrows as vitality drops, and closes when asleep.
const at=(c,x,y,r,s)=>`<g transform="translate(${F(x)} ${F(y)})">${c.asleep?`<path d="M${F(-r)} 0q${F(r)} ${F(r*.8)} ${F(r*2)} 0" stroke="${c.dot}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`:`<g transform="scale(${F(1/c.wide)} ${F((1-c.droop*.65)/c.tall)})"><g class="bl">${s}</g></g>`}</g>`;
const two=(b,c,r,f)=>{r=Math.min(r*c.eyeSize,b.hw*c.wide*.47);const g=Math.max((r+.4)/c.wide,Math.min(b.hw*c.eyeGap,b.hw-(r+.8)/c.wide));return at(c,35-g,b.ey,r,f(r))+at(c,35+g,b.ey,r,f(r))};
const EYES=[
 /* 🪟 windows */ (b,c)=>two(b,c,5.2,r=>`<rect x="${-r}" y="${-r}" width="${2*r}" height="${2*r}" rx="1" fill="#fff"/>${[[-1,-1],[1,-1],[-1,1],[1,1]].map(q=>`<rect x="${q[0]<0?-r*.8:r*.1}" y="${q[1]<0?-r*.8:r*.1}" width="${r*.7}" height="${r*.7}" fill="${INK}"/>`).join('')}<path d="M${-r*.7} ${-r*.35}L${-r*.35} ${-r*.7}" stroke="#fff" stroke-width=".8"/>`),
 /* 🍩 thick rings */ (b,c)=>two(b,c,5.6,r=>`<circle r="${r}" fill="${c.ir}"/><circle r="${r*.5}" fill="#fff"/><circle r="${r*.3}" fill="${INK}"/>${[10,80,150,215,290].map((a,i)=>`<rect x="${-r*.14}" y="${-r*.84}" width="${r*.12}" height="${r*.26}" rx=".3" fill="${i%2?'#fff':INK}" transform="rotate(${a})"/>`).join('')}`),
 /* 🐈 slits */ (b,c)=>two(b,c,5,r=>`<path d="M${-r} 0Q0 ${-r*1.9} ${r} 0Q0 ${r*1.9} ${-r} 0Z" fill="${lum(c.ir)<90?'#ffd02e':c.ir}"/><ellipse rx="${r*.2}" ry="${r*.8}" fill="${INK}"/>`),
 /* 🦉 huge and round */ (b,c)=>two(b,c,8,r=>`<circle r="${r}" fill="#fff"/><circle r="${r*.76}" fill="${c.ir}"/><circle r="${r*.5}" fill="${INK}"/><circle cx="${r*.18}" cy="${-r*.2}" r="${r*.15}" fill="#fff"/>`),
 /* 🕷️ lots of them */ (b,c)=>two(b,c,3.6,r=>`<circle r="${r}" fill="#fff"/><circle r="${r*.55}" fill="${INK}"/>`)+[[-.72,-6],[-.24,-7.5],[.24,-7.5],[.72,-6]].map(q=>at(c,35+q[0]*b.hw*.85,b.ey+q[1],1.6,`<circle r="1.9" fill="#fff"/><circle r="1" fill="${INK}"/>`)).join(''),
 /* 🐌 on stalks */ (b,c)=>[-1,1].map(s=>{const e=c.eyeSize,x=35+s*Math.max(5*e**.5,b.hw*c.eyeGap*.84),y=b.top-6+b.up*1.3-Math.max(0,e-1)*3;return`<path d="M${x-s*1.5} ${b.top+6}Q${x-s*2} ${b.top} ${x} ${y}" stroke="${c.bo}" stroke-width="3.6" stroke-linecap="round" fill="none"/><circle cx="${x}" cy="${y}" r="${F(5.4*e)}" fill="${c.bo}"/>`+at(c,x,y,3.4,`<circle r="${F(4*e)}" fill="#fff"/><circle r="${F(2.3*e)}" fill="${INK}"/>`)}).join(''),
 /* 💻 pixels */ (b,c)=>two(b,c,5.2,r=>{const u=r/2;return['.##.','#oo#','#oo#','.##.'].map((l,y)=>[...l].map((k,x)=>k==='.'?'':`<rect x="${F((x-2)*u)}" y="${F((y-2)*u)}" width="${F(u+.05)}" height="${F(u+.05)}" fill="${k==='o'?INK:'#fff'}"/>`).join('')).join('')+`<rect y="${-u}" width="${u}" height="${u}" fill="${c.ir}"/>`}),
 /* 🫐 tiny dots */ (b,c)=>two(b,c,2,r=>`<circle r="${r}" fill="${c.dot}"/>`)];
const tufts=(b,c,f)=>OUTLINES[b.n].map((q,i)=>`<g transform="translate(${F(q[0])} ${F(q[1])}) rotate(${q[2]}) scale(${F(c.rich*c.texLen)} ${F(Math.min(1.35,.55+c.texSize*.45))})">${f(i,q[1])}</g>`).join('');
// Patterns are large, flat shapes in the accent color. c.k scales them, c.dy moves them, c.tilt turns them.
const turned=(c,y,amount,s)=>`<g transform="rotate(${F(c.tilt*amount)} 35 ${F(y)})">${s}</g>`;
const PAT=[
 /* 🥚 plain */ ()=>'',
 /* 🌗 two-tone */ (b,c)=>turned(c,45,1.4,`<rect x="${F(35+c.dy*.9)}" y="-60" width="120" height="240" fill="${c.ac}"/>`),
 /* 🏁 checkered */ (b,c)=>{const u=12*c.k,y=b.low+c.dy*.7;let d='';for(let j=0;j*u<62;j++)for(let i=-Math.ceil(55/u);i*u<55;i++)if((i+j)%2)d+=`M${F(35+i*u)} ${F(y+j*u)}h${F(u)}v${F(u)}h${F(-u)}z`;return turned(c,y+10,.8,`<path d="${d}" fill="${c.ac}"/>`)},
 /* 🦓 striped */ (b,c)=>{const u=13*c.k,y=b.low+c.dy*.7;let d='';for(let j=0;j*u<62;j++)d+=`M-30 ${F(y+j*u)}h130v${F(u/2)}h-130z`;return turned(c,y+10,1,`<path d="${d}" fill="${c.ac}"/>`)},
 /* 🐧 pale belly */ (b,c)=>`<ellipse cx="35" cy="${F(b.low+23+c.dy*.6)}" rx="${F(Math.min(b.hw*1.05,b.hw*.8*(.4+c.k*.6)))}" ry="${F(20*(.55+c.k*.45))}" fill="${c.ac}"/>`,
 /* 🦝 mask */ (b,c)=>{const h=.45+c.k*.55,y=b.ey;return turned(c,y,.25,`<path d="M-10 ${F(y-7*h)}Q35 ${F(y-11*h)} 80 ${F(y-7*h)}V${F(y+5*h)}Q52 ${F(y+11*h)} 35 ${F(y+3*h)}Q18 ${F(y+11*h)} -10 ${F(y+5*h)}Z" fill="${c.ac}"/>`)},
 /* ⚡ zigzag */ (b,c)=>{const u=8*c.k,n=Math.ceil(48/u);return turned(c,b.low+10,.5,`<path d="M${F(35-n*u)} ${F(b.low+12+c.dy*.7)}${`l${F(u)} ${F(-u)} ${F(u)} ${F(u)}`.repeat(n)}" stroke="${c.ac}" stroke-width="${F(3+3*c.k)}" stroke-linejoin="round" fill="none"/>`)},
 /* 🍦 dipped */ (b,c)=>{const y=b.low+5+c.dy,h=c.k;return turned(c,y,.5,`<path d="M-12 ${F(y)}Q-6 ${F(y+8*h)} 0 ${F(y)}Q6 ${F(y+8*h)} 12 ${F(y)}T24 ${F(y+1)}Q29 ${F(y+13*h)} 34 ${F(y+1)}T46 ${F(y)}Q52 ${F(y+10*h)} 58 ${F(y)}T72 ${F(y)}H84V120H-12Z" fill="${c.ac}"/>`)}];
// Textures are fine and tonal, kept below the face. They return [behind the body, on it].
// c.texSize scales each mark, c.dense packs them closer, c.texLen stretches fur, spikes and feathers.
const field=(b,c,dx,dy,f)=>{const s=c.texSize,gap=Math.max(.8,s**.7)/c.dense;dx*=gap;dy*=gap;let o='';
 for(let j=0;j*dy<44;j++)for(let i=-Math.ceil(38/dx);i*dx<38;i++)o+=`<g transform="translate(${F(35+(i+(j%2)/2)*dx)} ${F(b.low+4+j*dy)}) scale(${s})">${f}</g>`;return o};
const every=c=>c.dense>1.12?1:c.dense>.8?2:3;
const TEX=[
 /* 🥛 smooth */ ()=>['',''],
 /* 🐟 scales */ (b,c)=>['',field(b,c,10,6,`<path d="M-5 0a5 5 0 0 0 10 0" stroke="${c.tx}" stroke-width="1.2" fill="none"/>`)],
 /* 🐞 spots */ (b,c)=>['',field(b,c,12,8,`<circle cy="2" r="2" fill="${c.tx}"/>`)],
 /* 🧸 fur */ (b,c)=>[tufts(b,c,(i,y)=>`<path d="M-1 0L3 .8" stroke="${c.at(y)}" stroke-width="2.6" stroke-linecap="round"/>`),field(b,c,13,9,`<path d="M0 0l-.8 3" stroke="${c.tx}" stroke-width="1.4" stroke-linecap="round"/>`)],
 /* 🌵 spikes */ (b,c)=>[tufts(b,c,(i,y)=>i%every(c)?'':`<path d="M-1 -1.7L5 0L-1 1.7Z" fill="${c.at(y)}"/>`),''],
 /* 🪶 feathers */ (b,c)=>[tufts(b,c,(i,y)=>i%every(c)?'':`<path d="M-2 -3Q3 -3 5 1.5Q1 3 -2 2.5Z" fill="${c.at(y)}"/>`),field(b,c,14,10,`<path d="M-3 0Q-2.5 4 0 6Q2.5 4 3 0" stroke="${c.tx}" stroke-width="1.2" fill="none"/>`)],
 /* 🧶 knit */ (b,c)=>['',field(b,c,8,8,`<path d="M-2.2 0l2.2 2.8 2.2 -2.8" stroke="${c.tx}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`)],
 /* 🚗 shine */ (b,c)=>['',`<path d="${b.d}" fill="none" stroke="#fff" stroke-width="${F(5*c.texSize)}" opacity="${F(Math.min(.6,.35*c.dense))}" transform="translate(2.6 2.6)"/><ellipse cx="${F(35-b.hw*.45)}" cy="${b.top+5}" rx="${F(b.hw*.27*Math.min(1.4,c.texLen))}" ry="${F(1.6*c.texSize)}" fill="#fff" transform="rotate(-22 ${F(35-b.hw*.45)} ${b.top+5})"/>`],
 /* 🍓 seeds */ (b,c)=>['',field(b,c,11,8,`<path d="M0 0q1.6 2 0 3.4q-1.6 -1.4 0 -3.4Z" fill="${c.tx}"/>`)]];

// Lighter, darker, warmer or cooler, without leaving the color's emoji.
// Levels run from -1 to 1 here.
function vary(hex,shade,tint){
 let [r,g,b]=rgb(hex).map(n=>n/255);const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;let l=(hi+lo)/2,h=0,s=d?d/(1-Math.abs(2*l-1)):0;
 if(s<.18)return mix(mix(hex,l>.7?'#c9c6d2':shade>0?'#ffffff':INK,l>.7?Math.max(0,-shade)*.6:Math.abs(shade)*.26),tint>0?'#ffb45e':'#5e9bff',Math.abs(tint)*.2);
 h=hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4;
 h=(h*60+tint*13+360)%360;l=Math.max(.2,Math.min(.88,l+shade*(shade>0?.17:.2)));s=Math.min(1,s*(1+shade*.08));
 const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};
 return'#'+f(0)+f(8)+f(4);
}
// Working colors: background, skin, accent (patterns), top, iris.
const BANDS=[0,1,2,3,4].map(i=>COLORS[i][1]);
function scheme(k,rainbow,mute){
 if(rainbow)return{bg:INK,bo:BANDS[0],ac:'#ffffff',tp:'#ffffff',ir:'#8fe0ff'};
 let bg,bo,ac,tp,ir;const n=x=>x/MAX*2-1;
 for(const t of[1,.6,.3,0]){ // ease off if the shades drift too close to tell apart
  bg=vary(COLORS[k.background][1],n(k.backgroundShade)*t,0);bo=vary(COLORS[k.skin][1],n(k.shade)*t,n(k.tint)*t);ac=vary(COLORS[k.accent][1],n(k.accentShade)*t,0);
  if(far(bg,bo)>110&&far(bo,ac)>110)break;
 }
 [bg,bo,ac]=[bg,bo,ac].map(mute);
 if(k.scheme===0){
  bg=lum(bo)>200?mix(bo,INK,.2):mix(bo,'#ffffff',.62);
  ac=tp=lum(bo)<70?mix(bo,'#ffffff',.4):mix(bo,INK,.4);ir=mix(bo,'#ffffff',.55);
 }else{
  tp=lum(bg)<70?mix(bg,'#ffffff',.4):mix(bg,INK,.34);if(far(tp,bo)<80)tp=mix(bg,'#ffffff',.65);
  const i=k.scheme===1?bg:ac;if(k.scheme===1)ac=tp;ir=lum(i)>235?(lum(bg)>235?bo:bg):i;
 }
 return{bg,bo,ac,tp,ir};
}

let uid=0;
export function creature(genome,label='Creature'){
 const g=genome,v=g.vitality/MAX,id='c'+uid++,rare=visibleRare(g),rainbow=rare===RARE.rainbow;
 const n=g.body.type,b={...BODY[n],n};
 // Level 32 is always the middle value, so ranges can be uneven.
 const lev=(x,a,m,z)=>F(x<32?a+(m-a)*x/32:m+(z-m)*(x-32)/(MAX-32));
 b.up=lev(g.eyes.height,-4,0,4.5);b.ey+=b.up;
 const mute=h=>mix(h,'#a29ca8',Math.max(0,.6-v)*.95);
 const {bg,bo,ac,tp,ir}=scheme(g.colors,rainbow,mute),band=(82-b.top)/5;
 const dark=lum(bo)<70,under=g.pattern.type===5?ac:bo;
 const c={bg,bo,ac,ir,sh:rainbow?'#1d182855':mix(bo,dark?'#ffffff':INK,dark?.3:.24),as:mix(ac,INK,.22),tx:dark?'#ffffff40':'#1d182833',
  dot:!rainbow&&lum(under)<105?'#fff':INK,at:y=>rainbow?BANDS[Math.max(0,Math.min(4,Math.floor((y-b.top)/band)))]:bo,
  droop:Math.max(0,(.5-v)*2),asleep:v<.1,rich:Math.max(0,Math.min(1,(v-.1)/.42)),
  wide:lev(g.body.width,.76,1,1.27),tall:lev(g.body.height,.8,1,1.17),
  topSize:lev(g.top.size,.58,1,1.42),topWide:lev(g.top.width,.68,1,1.4),topTilt:lev(g.top.tilt,-20,0,24),
  eyeSize:lev(g.eyes.size,.55,1,1.5),eyeGap:lev(g.eyes.gap,.32,.5,.72),
  k:lev(g.pattern.scale,.5,1,1.7),dy:lev(g.pattern.position,-8,0,11),tilt:lev(g.pattern.tilt,-28,0,28),
  texSize:lev(g.texture.size,.55,1,1.8),dense:lev(g.texture.density,.6,1,1.45),texLen:lev(g.texture.length,.45,1,2)};
 const top=TOP[g.top.type](b,{...c,ac:tp,as:mix(tp,INK,.22)}),tex=TEX[g.texture.type](b,c);
 const eyes=rare===RARE.starEyes?two(b,c,5.6,r=>`<circle r="${F(r)}" fill="#fff"/><circle r="${F(r*.86)}" fill="${INK}"/>${star(0,0,F(r*.8),'#ffe45c')}`):EYES[g.eyes.type](b,c);
 const beak=b.beak?`<path d="M30 ${b.ey+3}Q35 ${b.ey-1} 40 ${b.ey+3}Q41 ${b.ey+10} 35 ${b.ey+13}Q36 ${b.ey+8} 30 ${b.ey+3}Z" fill="${rainbow||far(bo,'#ffd02e')<90||lum(bo)>190?INK:mute('#ffd02e')}"/>`:'';
 const rays=rare===RARE.sunburst?Array.from({length:14},(_,i)=>`<path d="M35 46L31 -20H39Z" fill="${i%2?tp:mix(bg,bo,.55)}" transform="rotate(${F(i*360/14)} 35 46)"/>`).join('')+`<circle cx="35" cy="46" r="27" fill="${bg}"/>`:'';
 const glints=rare===RARE.sparkles?[[9,14,5],[61,18,6],[7,40,3.5],[63,44,4],[24,8,3.5]].map((q,i)=>`<g class="sp" style="animation-delay:-${F(i*.7)}s">${star(...q,lum(bg)>170?INK:'#fff6c9')}</g>`).join(''):'';
 const {wide,tall}=c,sink=F(b.dy+2+c.droop*7+70-70*tall),T=c.asleep?7:4.4-v*2.6;
 return`<svg viewBox="0 0 70 70" role="img" aria-label="${label}" style="--t:${T.toFixed(1)}s;--w:-${(uid*1.37%9).toFixed(1)}s"><defs><clipPath id="${id}"><path d="${b.d}"/></clipPath></defs><rect width="70" height="70" fill="${bg}"/>${rays}${glints}<g transform="translate(${F(35-35*wide)} ${sink}) scale(${wide} ${tall})"><g class="br">${top[0]}${tex[0]}<path d="${b.d}" fill="${bo}"/><g clip-path="url(#${id})">${rainbow?BANDS.map((q,i)=>`<rect y="${F(b.top+i*band)}" width="70" height="${i<4?F(band+.1):40}" fill="${q}"/>`).join(''):''}${PAT[g.pattern.type](b,c)}<g opacity="${F(c.rich)}">${tex[1]}</g></g>${top[1]}${eyes}${beak}</g></g></svg>`;
}
