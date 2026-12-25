// Draws a flower from its genes.
import { PARTS, shows, folds, palette } from './genes.js';
const lerp = (a, b, t) => a + (b - a) * t;

const VERTEX = 'attribute vec2 a;varying vec2 p;void main(){p=a*1.12;gl_Position=vec4(a,0.,1.);}';
const FRAGMENT = `precision highp float;
varying vec2 p;
uniform float amount[5],size[5]; uniform float t,open,px,n,layers,depth,sharp,twist,wobble,core,dense,seed; uniform vec3 c1,c2,c3;
const float PI=3.14159265,TAU=6.2831853;
float hash(float x){return fract(sin(x*127.1+seed*311.7)*43758.5453);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);float s=seed*57.;
  #define H(v) fract(sin(dot(v,vec2(127.1,311.7))+s)*43758.5453)
  return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}
vec3 pal(float x){x=clamp(x,0.,1.);return x<.5?mix(c1,c2,smoothstep(0.,1.,x*2.)):mix(c2,c3,smoothstep(0.,1.,x*2.-1.));}
vec4 over(vec4 b,vec3 c,float a){return vec4(c*a+b.rgb*(1.-a),a+b.a*(1.-a));}
void main(){
  float r=length(p),th=atan(p.y,p.x)+PI/2.,e=px*1.5; vec4 o=vec4(0.); float R=.93*open; vec4 under;
  float glow=.34*exp(-r*r*2.6)*smoothstep(1.12,.75,r); o=vec4(c1*glow,glow*.4);
  if(amount[0]>.01){ R=.93*open*size[0]; under=o; o=vec4(0.); // soft lobes inside each other
    float L=1.+floor(layers*6.99);
    for(int i=0;i<7;i++){float f=float(i);if(f>=L)break;float k=f/max(L-1.,1.),b=R*mix(1.,.16+core*.2,pow(k,.85));
      float a=th+twist*k*2.4-twist*.6+sin(t*.35+f*.9)*.1*(.4+k),lobe=pow(.5+.5*cos(a*n),mix(.45,1.9,sharp));
      float rr=b*(1.-mix(.12,.6,depth)*(1.-lobe)*(1.-.45*k))*(1.+.035*sin(t*.8-f*.8))+b*wobble*.1*(sin(2.*th+t*.5+f*1.7+seed*6.)+.6*sin(3.*th-t*.4+f*2.3));
      float d=r-rr,g=clamp(r/max(rr,.001),0.,1.),m=smoothstep(e,-e,d);
      vec3 c=mix(pal(k*.8+.28),pal(k*.8),g); c+=.3*c2*pow(g,7.);
      o=over(o,o.rgb*.55,.5*smoothstep(.1,0.,d)*(1.-m)*step(.5,f)*o.a); // a soft shadow under each layer
      o=over(o,c,m*mix(.92,.62,g*(1.-k)));}
    float show=smoothstep(0.,.4,amount[0]);o=o*show+under*(1.-min(o.a,1.)*show);
  }
  if(amount[1]>.01){ R=.93*open*size[1]; under=o; o=vec4(0.); // see-through petals
    float L=1.+floor(layers*3.99);
    for(int i=0;i<4;i++){float f=float(i);if(f>=L)break;float k=f/L,len=R*mix(1.,.42,k)*(1.+.03*sin(t*.7-f)),sec=TAU/n,a=th+f*sec*.5+twist*1.1*(r-.4)*(1.-k*.5)+sin(t*.4+f)*.05;
      a=mod(a+sec*.5,sec)-sec*.5;
      for(int q=0;q<3;q++){float kk=q==0?-1.:q==1?1.:0.,b=a+kk*sec;vec2 v=vec2(r*cos(b),r*sin(b));float u=v.x/len;if(u<=0.||u>=1.)continue;
        float hw=len*mix(.2,.42,depth)*min(1.35,6.5/n)*pow(sin(PI*pow(u,mix(1.35,.62,sharp))),mix(.62,1.05,sharp))*(1.+wobble*.13*sin(u*17.+t*.6)),d=abs(v.y)-hw,m=smoothstep(e,-e,d);
        float vein=.5+.5*cos(v.y/max(hw,.001)*mix(9.,20.,dense)),edge=exp(-abs(d)*42.);
        vec3 c=pal(1.-u*.95+k*.3)+.09*vein*u*c2;c=mix(c,mix(c2,vec3(1.),.35),edge*.5);
        o=over(o,c,m*mix(.8,.44,u)+m*edge*.25);}}
    float s=R*mix(.05,.13,core);o=over(o,mix(vec3(1.),c3,.6),smoothstep(s+e,s-e,r)*.95);o.rgb+=c3*.35*exp(-r*r*70.);
    float show=smoothstep(0.,.4,amount[1]);o=o*show+under*(1.-min(o.a,1.)*show);
  }
  if(amount[2]>.01){ R=.93*open*size[2]; under=o; o=vec4(0.); // fine threads with lit ends
    float soft=R*mix(.4,.7,depth)*(1.+.1*cos(th*n)+.03*sin(t*.7));o=over(o,mix(c1,c2,.25),.6*pow(smoothstep(soft,0.,r),.8));
    for(int i=0;i<4;i++){float f=float(i);if(f>floor(layers*3.99))break;float M=n*(1.+floor(dense*4.99))-f*n,sec=TAU/max(M,n),bend=twist*1.3*r*r*(mod(f,2.)*2.-1.)+wobble*.16*sin(r*9.-t*.8+f),a=th+bend+f*sec*.37,id=floor(a/sec+.5);
      id=mod(id,max(M,n));float len=R*mix(.97,.42,f/4.)*(1.-.22*hash(id+f*31.)-.16*depth*(.5-.5*cos(id*sec*n)))*(1.+.025*sin(t*.9+id*1.3));
      float b=mod(a+sec*.5,sec)-sec*.5,y=abs(r*sin(b)),w=mix(.0035,.009,sharp)*(1.+f*.25),m=smoothstep(w+e,w-e*.3,y)*step(r,len)*smoothstep(.04,.12,r);
      vec3 c=pal(.25+f*.2+.5*r/len);o=over(o,c,m*mix(.4,.95,r/len));
      vec2 v=vec2(r*cos(b)-len,r*sin(b));float s=mix(.011,.026,core)*(1.+.3*sin(t*1.4+id));float dd=length(v);o=over(o,mix(c3,vec3(1.),.3),smoothstep(s+e,s-e,dd));o.rgb+=c3*.3*exp(-dd*dd*1400.);}
    float s=R*mix(.07,.15,core);o=over(o,mix(c3,c2,r/s*.7),smoothstep(s+e,s-e,r)*.95);
    float show=smoothstep(0.,.4,amount[2]);o=o*show+under*(1.-min(o.a,1.)*show);
  }
  if(amount[3]>.01){ R=.93*open*size[3]; under=o; o=vec4(0.); // growth rings, like a cut stem or a stone
    float w=noise(p*2.2+t*.05)*.7+noise(p*5.-t*.04)*.3-.5,q=r/open/size[3]*(1.+mix(.05,.3,depth)*(.5-.5*cos(n*(th+twist*r*1.6+sin(t*.2)*.06))))+w*mix(.06,.34,wobble)*smoothstep(0.,.35,r);
    float B=2.+floor(dense*12.),x=q/.9*B-.12*sin(t*.6-q*6.),id=floor(x),f=fract(x),m=smoothstep(.9+e,.9-e,q),aa=fwidth(q)*B/.9;
    float h=hash(id+3.);vec3 c=pal(1.-(id+.5)/B+(h-.5)*.55);c=mix(c*mix(.5,.85,h),c*1.12,mix(f,1.-f,step(.5,h)*sharp));
    c=mix(c,mix(c3,vec3(1.),.4),(1.-smoothstep(0.,.1+aa,f))*.65);o=over(o,c,m*mix(.93,.72,q));
    float s=mix(.03,.1,core)*open;o=over(o,mix(vec3(1.),c3,.4),smoothstep(s+e,s-e,q));
    float show=smoothstep(0.,.4,amount[3]);o=o*show+under*(1.-min(o.a,1.)*show);
  }
  if(amount[4]>.01){ R=.93*open*size[4]; under=o; o=vec4(0.); // drops that run together
    float F=0.,wide=1.+.5*(1.-min(1.,floor(layers*3.99)));vec3 c=vec3(0.);
    for(int j=0;j<4;j++){float f=float(j);if(f>floor(layers*3.99))break;float q=R*(.3+.225*f)*wide*(1.+.1*sin(t*.6+f*1.9+seed*6.)),
      s=R*wide*mix(.062,.05,f*.33)*mix(.8,1.4,depth)*(1.+.2*sin(t*.75+f*2.4))*sqrt(8./(n+2.)),sec=TAU/n,a=th+f*sec*.5+twist*f*.5*sin(t*.22)+t*.05*(mod(f,2.)*2.-1.);
      a=mod(a+sec*.5,sec)-sec*.5;
      for(int k=-1;k<=1;k++){float b=a+float(k)*sec;vec2 v=vec2(r*cos(b)-q,r*sin(b));v.x*=mix(1.,.62,sharp);float w=s*s/(dot(v,v)+.0012);F+=w;c+=w*pal(1.-f*.31-.05);}}
    float s0=R*mix(.07,.15,core),w0=s0*s0/(r*r+.001);F+=w0;c+=w0*c3;c/=max(F,.001);
    float m=smoothstep(.62-e*4.,.62+e*4.,F),in_=smoothstep(.62,2.4,F);
    vec3 col=mix(c*.78,mix(c,vec3(1.),.35),in_);col+=.34*c2*(1.-smoothstep(.62,.95,F));
    o=over(o,c1,.32*smoothstep(.26,.62,F)*(1.-m));o=over(o,col,m*.94);
    float show=smoothstep(0.,.4,amount[4]);o=o*show+under*(1.-min(o.a,1.)*show);
  }
  gl_FragColor=vec4(min(o.rgb,1.),clamp(max(o.a,max(o.r,max(o.g,o.b))),0.,1.));
}`;

const gl_ = document.createElement('canvas'), gl = gl_.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
let at = null;
function setUp() {
  at = null;
  try {
    gl.getExtension('OES_standard_derivatives');
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, '#extension GL_OES_standard_derivatives : enable\n' + FRAGMENT]]) {
      const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    at = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(program, k) });
  } catch (e) { console.warn('Using simple flowers:', e.message); }
}
if (gl) {
  setUp();
  // Phones can take the graphics away while the page is in the background.
  gl_.addEventListener('webglcontextlost', e => { e.preventDefault(); at = null; });
  gl_.addEventListener('webglcontextrestored', setUp);
}
// Plain petals, for when the phone can't draw the real thing.
function simple(canvas, g, open) {
  const c = canvas.getContext('2d'), s = canvas.width, n = folds(g), rgb = v => `rgb(${v.map(x => Math.round(x * 255))})`;
  c.clearRect(0, 0, s, s);
  palette(g).forEach((color, i) => { c.fillStyle = rgb(color); const r = s * .4 * open * (1 - i * .3); for (let k = 0; k < n; k++) { const a = (k + i / 2) / n * Math.PI * 2; c.beginPath(); c.ellipse(s / 2 + Math.cos(a) * r * .5, s / 2 + Math.sin(a) * r * .5, r * .5, r * Math.min(.45, 1.6 / n), a, 0, Math.PI * 2); c.fill(); } });
}
// Draws one flower into a 2D canvas. `open` runs from 0 (closed) to 1.
export function draw(canvas, g, t, open = 1) {
  if (!at || gl.isContextLost()) return simple(canvas, g, open);
  const s = canvas.width; if (gl_.width < s || gl_.height < s) gl_.width = gl_.height = s;
  gl.viewport(0, gl_.height - s, s, s); gl.scissor(0, gl_.height - s, s, s); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  // Each part leaves the middle free for the next one. Stamens reach as far as they're strong.
  const w = shows(g), size = []; let room = 1;
  PARTS.forEach((k, i) => {
    if (k === 'threads') { size.push(w[i] === 1 ? .98 : lerp(.5, .88, w[i])); return; }
    size.push(room * lerp(.72, 1, w[i])); room *= lerp(1, k === 'petals' ? .5 : .62, w[i]);
  });
  gl.uniform1fv(at['amount[0]'], w); gl.uniform1fv(at['size[0]'], size);
  for (const [k, v] of Object.entries({ t: t + g.seed * 40, open: Math.max(.05, open), px: 2.24 / s, n: folds(g), layers: g.layers, depth: g.depth, sharp: g.sharp, twist: (g.twist - .5) * 2, wobble: g.wobble, core: g.core, dense: g.dense, seed: g.seed })) gl.uniform1f(at[k], v);
  palette(g).forEach((c, i) => gl.uniform3f(at['c' + (i + 1)], ...c));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const c = canvas.getContext('2d'); c.clearRect(0, 0, s, s); c.drawImage(gl_, 0, 0, s, s, 0, 0, s, s);
}
