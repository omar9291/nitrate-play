// The projector: film stock, lamp, gate, beam, room. WebGL2, no libraries.
// Everything between the passes is linear light. Film space 1200x900, y down. All textures keep y down (row 0 = top), only the last pass flips.
import { FW, FH, clamp, lerp, smooth, rnd } from './const.js'
import { asset } from './assets.js'
import { HAND_GLSL, uploadHand } from './hand.js'

const FA_W = 1440, FA_H = 1080, EXT = 1.4 // the blurred copies cover 1.4 x the picture, so light can bleed over the edge
const VS = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); v=p; gl_Position=vec4(p*2.-1.,0.,1.); }`
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 v; out vec4 o;
const vec2 F=vec2(1200.,900.);
`
const NOISE = `
uniform sampler2D uNoise;
float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return textureLod(uNoise,(i+f+.5)/256.,0.).r; }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+17.3)*.27+vn(p*4.1+5.7)*.15+vn(p*8.3+41.)*.08; }
`
// ---------------------------------------------------------------- pass A: the strip of film in the gate
const FS_FILM = HEAD + NOISE + `
uniform sampler2D uFilm,uBurn,uSmoke,uEdge;
uniform float uTick,uTime,uExp,uGrain,uVig,uLamp,uBlank,uBlur,uSlip,uFlick,uHasBurn,uSplice,uCue,uDirt,uMips;
uniform float uIrisOut; uniform vec2 uWeave; uniform vec3 uLo,uHi; uniform vec4 uIris; uniform vec4 uScratch[5]; uniform vec4 uHairA[2]; uniform vec4 uHairB[2];
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
float lin(float g){ return pow(max(g,0.),2.2); }
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
// the picture through the lens: sharp in the middle, a touch soft in the corners
float pic(vec2 q, float r, float lod){
  vec2 u=q/F, e=vec2(r)/F;
  float s=lum(textureLod(uFilm,u,lod).rgb)*.36;
  s+=(lum(textureLod(uFilm,u+e*vec2(.9,.35),lod).rgb)+lum(textureLod(uFilm,u+e*vec2(-.35,.9),lod).rgb)+lum(textureLod(uFilm,u+e*vec2(-.9,-.35),lod).rgb)+lum(textureLod(uFilm,u+e*vec2(.35,-.9),lod).rgb))*.16;
  return s; }
vec4 burnTex(vec2 p){ // smooth lookup, hides the grid
  vec2 sz=vec2(textureSize(uBurn,0)), x=p/F*sz-.5, i=floor(x), f=x-i; f=f*f*(3.-2.*f); vec2 e=vec2(.75)/sz, u=(i+f+.5)/sz;
  return texture(uBurn,u)*.4+(texture(uBurn,u+e)+texture(uBurn,u-e)+texture(uBurn,u+vec2(e.x,-e.y))+texture(uBurn,u+vec2(-e.x,e.y)))*.15; }
// boiling emulsion: cells with a dark ring and a bright lens in the middle. xy = push, z = ring, w = lens
vec4 bubbles(vec2 p, float heat){
  vec4 r=vec4(0.);
  for(int l=0;l<2;l++){ float sc=l==0?46.:21.; vec2 g=p/sc, id=floor(g);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=id+vec2(x,y); vec4 h=texelFetch(uNoise,ivec2(mod(c+float(l)*71.,256.)),0);
      float born=.06+h.z*h.z*.5, a=smoothstep(born,born+.22,heat); if(a<=0.) continue;
      float pop=fract(h.w*7.+uTime*(.18+h.x*.3)); a*=.55+.45*smoothstep(0.,.5,pop)*smoothstep(1.,.9,pop)+.0;
      vec2 d=g-c-.5-(h.xy-.5)*.7; d.y+=.05*sin(uTime*3.+h.x*40.); float rad=.42*a*(.45+.55*h.y), q=length(d)/max(rad,.001);
      if(q<1.35){ float ring=smoothstep(.62,.93,q)*smoothstep(1.3,1.,q); r.xy+=d*sc*.8*smoothstep(1.,.2,q); r.z=max(r.z,ring*a); r.w=max(r.w,smoothstep(.62,.05,length(d/max(rad,.001)-vec2(-.25,-.3)))*a); } } }
  return r; }
void main(){
  vec2 p=v*F; float tk=uTick;
  // --- where are we on the strip
  float pitch=mix(900.,934.,smoothstep(0.,.02,min(uSlip,abs(uSlip-floor(uSlip+.5))+step(1.,uSlip))));
  float slide=fract(uSlip), side=uSlip>0.?sin(3.1416*slide)*118.+min(uSlip,1.)*0.:0.;
  vec2 q=p-600.*vec2(1.,.75); q=q*.988+600.*vec2(1.,.75)+uWeave; q.x-=side; q.y+=uSlip*pitch; q.x+=uSplice*3.;
  float fr=floor(q.y/pitch); q.y-=fr*pitch;
  // --- fire
  vec4 b=vec4(0.); vec2 w0=vec2(0.); float g=0., heat=0.; vec4 bub=vec4(0.); vec2 bp=p;
  bool fire=false, hollow=false; float sm0=0.; if(uHasBurn>.5){ vec4 z=vec4(0.); float mn=1.; for(int i=0;i<9;i++){ vec4 t=texture(uBurn,(p+vec2(i%3-1,i/3-1)*30.)/F); z=max(z,t); mn=min(mn,t.r); } sm0=texture(uSmoke,p/F).r+texture(uSmoke,(p+vec2(45.,0.))/F).r+texture(uSmoke,(p-vec2(45.,0.))/F).r; fire=max(max(z.r,z.g),z.b)>.006; if(mn>.985){ fire=false; hollow=true; } }
  if(fire){
    vec2 w=vec2(fbm(p*.021)-.5,fbm(p*.021+63.)-.5)*46.+vec2(vn(p*.11)-.5,vn(p*.11+31.)-.5)*12.;
    w0=w*.02; b=burnTex(p+w); heat=b.g; float band=smoothstep(.02,.3,b.r)*(1.-smoothstep(.8,1.,b.r));
    g=b.r+((fbm(p*.07)-.5)*.5+(vn(p*.32)-.5)*.13)*band;
    if(heat>.05) bub=bubbles(p+w*.3,heat);
    q+=bub.xy+(vec2(fbm(p*.012+uTime*.05),fbm(p*.012+9.-uTime*.05))-.5)*heat*46.; }
  // --- picture
  vec2 c=(p-vec2(600.,450.))/750.; float r2=dot(c,c), soft=.55+1.7*r2*r2+uBlur*34.+heat*13.;
  float lod=(log2(max(soft*.62,1.))+uBlur*1.6)*uMips; // the small copies cost more than the whole upload, so they exist only while something is really blurred
  float gs=hollow?1.:pic(q,soft,lod), gl=lin(gs);
  float dens=1.+(texture(uNoise,p/2300.+tk*.137).g-.5)*.05*(1.-uBlank)+uSplice*.03; gl*=dens; gl=gl*1.30/(1.+.30*gl*gl); gl=mix(gl,gl*gl*(3.-2.*min(gl,1.)),.28);
  // paper black is not zero: base fog. the toning lives in the greys
  vec3 lo=pow(max(uLo,0.),vec3(2.2)), hi=pow(max(uHi,0.),vec3(2.2));
  float k=clamp(gl,0.,1.); vec3 mid=mix(lo,hi,.5)*mix(vec3(1.),normalize(hi+.02)*1.732,.25);
  vec3 col=mix(mix(lo,hi,k),mix(lo,mid*1.05,smoothstep(0.,.55,k)),4.*k*(1.-k)*.3);
  // grain sits in the middle densities, silhouettes stay calm
  vec2 go=vec2(fract(tk*.6180),fract(tk*.7548))*256.; vec4 n1=texture(uNoise,(p*.62+go)/256.), n2=texture(uNoise,(p*.27+go.yx)/256.);
  float gr=(n1.g-.5)*.72+(n2.b-.5)*.6+(n1.a-.5)*.25; col*=1.+gr*uGrain*.46*sqrt(max(4.*gs*(1.-gs),0.)+.07); col+=gr*uGrain*.006;
  // --- wear of the print
  for(int i=0;i<5;i++){ vec4 s=uScratch[i]; if(s.z==0.) continue;
    float sx=s.x+(vn(vec2(p.y*.0045+tk*.31,s.w))-.5)*9.+(vn(vec2(p.y*.03+tk*1.7,s.w+7.))-.5)*1.6, d=abs(p.x-sx), on=smoothstep(.28,.55,vn(vec2(p.y*.007+tk*.9,s.w+19.)));
    float m=(1.-smoothstep(s.y*.4,s.y+.8,d))*on*abs(s.z); if(s.z>0.) col=mix(col,hi*1.02,m); else col*=1.-m; }
  if(uDirt>0.) for(int l=0;l<2;l++){ float cs=l==0?150.:64.; vec2 ce=floor(p/cs); vec4 h=texelFetch(uNoise,ivec2(mod(ce+vec2(tk*13.+float(l)*57.,tk*29.),256.)),0), h2=texelFetch(uNoise,ivec2(mod(ce.yx+vec2(tk*31.,tk*7.+float(l)*91.),256.)),0);
    if(h.x>1.-.05*uDirt){ vec2 d=p-(ce+.25+.5*h.yz)*cs; float an=h2.x*6.28; d=mat2(cos(an),-sin(an),sin(an),cos(an))*d; d.x*=1.+2.4*h2.y*h2.y; d.y+=d.x*d.x*.03*(h2.z-.5);
      float R=(l==0?4.2:1.7)*(.5+h.w), m=1.-smoothstep(R*.55,R,length(d)+(vn(p*.5+tk)-.5)*R*.7); if(h2.w>.62) col=mix(col,hi*1.05,m*.9); else col*=1.-m*.85; } }
  if(uCue>0.){ float d=length((p-vec2(1118.,74.))*vec2(1.,.82)); col=mix(col,hi*1.12,uCue*(1.-smoothstep(13.,15.5,d+(vn(p*.3)-.5)*4.))); col*=1.-.55*uCue*smoothstep(3.5,0.,abs(d-17.)); }
  if(uSplice>.5){ float y=abs(p.y-118.-(vn(vec2(p.x*.01,tk))-.5)*5.); col=mix(col,hi*1.05,(1.-smoothstep(1.,3.5,y))*.9); col*=1.-.4*smoothstep(9.,4.,y); }
  // --- iris of the camera
  float ir=length(p-uIris.xy)+(vn(vec2(atan(p.y-uIris.y,p.x-uIris.x)*5.+20.,3.))-.5)*5.; float im=1.-smoothstep(uIris.z-uIris.w,uIris.z+uIris.w*.4,ir); col=mix(uIrisOut>0.?mix(lo*.5,col*vec3(.86,.94,1.08),uIrisOut):lo*.5,col,im); // outside the light it is night: a little colder
  // --- frame line and perforations when the film slips
  if(uSlip>0.){ float e=box(q-vec2(600.,450.),vec2(603.,451.),26.); vec3 base=lo*.8+hi*.012; float pf=mod(q.y+ -8.,pitch*.25)-pitch*.125, hx=min(abs(q.x+104.),abs(q.x-1304.));
    col=mix(col,base,smoothstep(-1.5,1.5,e)); float hd=box(vec2(hx,pf),vec2(63.,44.),15.); vec3 lampc=vec3(1.,.9,.74)*1.25;
    vec2 et=vec2(q.x+34.,mod(q.y,pitch)/pitch); if(et.x>0.&&et.x<30.) col+=hi*.5*texture(uEdge,vec2(et.y,1.-et.x/30.)).a;
    if(q.x>1207.&&q.x<1237.) col+=hi*.4*step(.5,fract(q.y*.012))*step(abs(q.x-1220.),2.5);
    col+=lampc*.25*exp(-max(hd,0.)*.05)*step(0.,e); col=mix(col,lampc,1.-smoothstep(-1.5,1.5,hd)); }
  // --- burning
  vec3 white=vec3(1.,.93,.80);
  if(fire){
    float lit=b.b, dead=b.a, br=smoothstep(.015,.62,heat+b.r*.35);
    vec3 amber=mix(vec3(1.),vec3(.93,.62,.28),smoothstep(0.,.5,br)); float cook=smoothstep(.35,1.,br+(fbm(p*.05+w0)-.5)*.5+b.r*.5); amber=mix(amber,vec3(.40,.15,.04),cook); amber=mix(amber,vec3(.10,.035,.012),smoothstep(.06,.3,g+(vn(p*.13)-.5)*.12)); // celluloid browns like sugar
    col*=amber; col+=hi*vec3(.5,.24,.07)*br*(1.-br)*.55; // and it glows through
    col*=1.-bub.z*.62; col+=(col*.8+hi*vec3(.55,.3,.1)*.22)*bub.w;
    float crust=smoothstep(.13-.09*dead,.36-.20*dead,g); float wr=ridge(p); col*=1.-crust*.985; 
    // curled rim: a thick lip that catches a little light
    col+=vec3(.075,.036,.016)*smoothstep(.2,.4,g)*wr*(1.-dead*.6);
    float hole=smoothstep(.492,.512,g);
    // lamp light in the hole, a little thicker near the edge, with tar threads across it
    float deep=smoothstep(.5,.9,g); vec3 lampc=white*mix(.92,1.05,deep); lampc*=mix(vec3(1.,.8,.52),vec3(1.),smoothstep(.5,.66,g));
    float th=threads(p,g); lampc*=1.-th*(1.-smoothstep(.66,.985,b.r));
    col=mix(col,lampc,hole);
    float line=exp(-abs(g-.478)*62.), ember=smoothstep(.38,.47,g)*(1.-smoothstep(.49,.52,g)); float fl=.55+.75*vn(p*.09+vec2(uTime*2.3,-uTime*3.1));
    col+=vec3(2.9,1.0,.17)*line*lit*(.35+fl)*1.25; col+=vec3(.95,.2,.02)*ember*lit*lit*fl*.55; col+=vec3(.55,.13,.02)*smoothstep(.2,.44,g)*(1.-hole)*lit*pow(max(vn(p*.21+uTime*.6),0.),3.)*1.4;
    col*=1.-dead*ember*.85;
  }
  if(hollow) col=white*1.05;
  if(sm0>.012){
    // smoke in the gate: thrown on the screen as a soft moving shadow
    vec2 sw=vec2(fbm(p*.011+vec2(0.,uTime*.55))-.5,fbm(p*.013+vec2(7.,uTime*.4))-.5); float sm=texture(uSmoke,(p+sw*95.)/F).r*.5+texture(uSmoke,(p+sw*40.+vec2(9.,-7.))/F).r*.5;
    float wisps=smoothstep(.22,.78,fbm(vec2(p.x*.022,p.y*.0085)+sw*3.4+vec2(0.,uTime*.62))); sm=1.-exp(-sm*4.2*(.12+1.6*wisps*wisps)); col=mix(col,col*vec3(.36,.31,.28)+vec3(.012,.009,.007),sm*.86);
  }
  // --- no film at all: the naked lamp
  col=mix(col,white*1.04,uBlank);
  // --- lint in the gate, it sits in front of film and lamp alike
  for(int i=0;i<2;i++){ vec4 A=uHairA[i], B=uHairB[i]; if(B.w<=0.) continue; float d=1e4; vec2 a=A.xy; for(int j=1;j<=12;j++){ float t=float(j)/12.; vec2 m=mix(mix(A.xy,A.zw,t),mix(A.zw,B.xy,t),t); m+=vec2(sin(t*9.+B.x),cos(t*7.+B.y))*2.5*t; vec2 ab=m-a; float h=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-3),0.,1.); d=min(d,length(p-a-ab*h)/mix(1.,.45,t)); a=m; } col*=1.-(1.-smoothstep(B.z*.4,B.z+1.8,d))*.9*B.w; }
  // --- lamp: hot spot a little off centre, cooler and redder to the edge
  vec2 hs=(p-vec2(572.,418.))/750.; float h2=dot(hs,hs); float lamp=mix(1.,1.10-1.02*h2+.30*h2*h2,uVig*(1.-.35*uBlank)); lamp*=1.+.035*(vn(p*.0042+3.)-.5);
  col*=lamp*mix(vec3(1.),vec3(1.03,.985,.93),clamp(h2*1.1,0.,1.)*uVig);
  // --- aperture plate: rounded, filed by hand, fuzzy because it is out of focus
  float ap=box(p-vec2(600.,450.),vec2(597.,447.),17.)+(vn(vec2(p.x+p.y,p.x-p.y)*.045)-.5)*2.6+(vn(vec2(p.x+p.y)*.31)-.5)*1.3; col*=1.-smoothstep(-2.6,1.6,ap);
  o=vec4(max(col*uLamp*uExp*uFlick,0.),1.); }`
  .replace('void main(){', `float ridge(vec2 p){ vec2 w=vec2(vn(p*.03),vn(p*.03+9.))*3.; float a=abs(vn(p*.085+w)-.5)*2., b=abs(vn(p*.19+w*1.7)-.5)*2.; return pow(max(1.-a,0.),5.)+.6*pow(max(1.-b,0.),7.); }
float threads(vec2 p, float g){ vec2 w=vec2(vn(p*.013),vn(p*.013+29.))*2.6; float a=abs(vn(p*.028+w)-.5), b=abs(vn(p*.052+w*1.5+13.)-.5); float t=smoothstep(.026,.006,a)+.8*smoothstep(.022,.004,b); return clamp(t,0.,1.); }
void main(){`)

const FS_DOWN = HEAD + `uniform sampler2D uT; uniform vec2 uPx; uniform float uExt; // box filter, black outside
vec3 s(vec2 u){ vec2 q=(u-.5)*uExt+.5; vec2 m=step(vec2(0.),q)*step(q,vec2(1.)); return texture(uT,q).rgb*m.x*m.y; }
void main(){ vec2 e=uPx; o=vec4((s(v+e*vec2(-.5,-.5))+s(v+e*vec2(.5,-.5))+s(v+e*vec2(-.5,.5))+s(v+e*vec2(.5,.5)))*.25,1.); }`
const FS_BLUR = HEAD + `uniform sampler2D uT; uniform vec2 uDir; void main(){ vec3 c=texture(uT,v).rgb*.1964; vec2 d=uDir; c+=(texture(uT,v+d*1.411).rgb+texture(uT,v-d*1.411).rgb)*.2969; c+=(texture(uT,v+d*3.294).rgb+texture(uT,v-d*3.294).rgb)*.0945; c+=(texture(uT,v+d*5.176).rgb+texture(uT,v-d*5.176).rgb)*.0104; o=vec4(c,1.); }`
// four numbers the room remembers: light of the left, middle, right third, and the guard against strobing
// (what really reached the screen counts: black cannot be brightened, so only the way up is slowed)
const FS_STATE = HEAD + `uniform sampler2D uWide,uMask,uPrev; uniform float uDt,uSafe,uK; uniform vec4 uF2C;
void main(){ int i=int(gl_FragCoord.x); vec4 pr=texelFetch(uPrev,ivec2(i,0),0);
  if(i<3){ vec3 s=vec3(0.); for(int y=0;y<6;y++) for(int x=0;x<5;x++){ vec2 f=(vec2((float(x)+.5)/15.+float(i)/3.,(float(y)+.5)/6.)); vec2 h=textureLod(uMask,(f*F)*uF2C.xy+uF2C.zw,4.).rg; s+=texture(uWide,(f-.5)/${EXT.toFixed(2)}+.5).rgb*(1.-h.x)*(1.-h.y); } s/=30.; o=vec4(mix(pr.rgb,s,uK),1.); }
  else { float L=0.; for(int y=0;y<6;y++) for(int x=0;x<8;x++) L+=dot(texture(uWide,((vec2(x,y)+.5)/vec2(8.,6.)-.5)/${EXT.toFixed(2)}+.5).rgb,vec3(.2126,.7152,.0722)); L/=48.;
    float budget=max(pr.y-.62*uDt,0.), d=L-pr.x, st=sign(d)*min(abs(d),max(2.4-budget,0.)+.08*uDt), ou=pr.x+st, ga=clamp((ou+.003)/(L+.003),.04,1.25); if(uSafe<.5) ga=1.; ou=L*ga; o=vec4(ou,uSafe<.5?0.:budget+abs(ou-pr.x),ga,1.); } }`
const FS_MASK = hand => HEAD + hand + `uniform vec4 uC2F; uniform float uAmt; void main(){ vec2 p=v*uC2F.xy+uC2F.zw; float s=clamp(handShade(p)*uAmt,0.,1.); o=vec4(s,s,s,1.); }`
const BEAM = `
uniform vec4 uC2S; uniform vec4 uGeo; uniform vec4 uF2C; uniform sampler2D uWide,uMask; // uGeo: D, height of the lamp, distance behind the viewer, picture height / width; uC2S: canvas uv -> plane of the screen in picture widths, origin = view axis
uniform vec2 uCen; // centre of the picture in the same units
vec2 toScreen(vec3 q){ vec3 P=vec3(0.,-uGeo.y,-uGeo.z); vec3 s=P+(q-P)*((uGeo.x+uGeo.z)/(q.z+uGeo.z)); return (s.xy-uCen)/vec2(1.,uGeo.w)+.5; }
vec3 beamAt(vec2 f, float lod, out float inside){ vec2 a=smoothstep(vec2(-.004),vec2(.012),f)*smoothstep(vec2(-.004),vec2(.012),1.-f); inside=a.x*a.y; if(inside<=0.) return vec3(0.); vec2 h=textureLod(uMask,(f*F)*uF2C.xy+uF2C.zw,lod).rg; return texture(uWide,(f-.5)/${EXT.toFixed(2)}+.5).rgb*inside*(1.-h.x)*(1.-h.y); }
`
const FS_BEAM = HEAD + NOISE + BEAM + `uniform float uTime,uJit; 
void main(){ vec2 s=v*uC2S.xy+uC2S.zw; float D=uGeo.x; vec3 c=vec3(0.); float j=fract(texelFetch(uNoise,ivec2(mod(gl_FragCoord.xy,256.)),0).a+uJit); float ins;
  for(int i=0;i<26;i++){ float t=(float(i)+j)/26.; float z=D*mix(.16,.985,t); vec3 q=vec3(s*z/D,z); vec2 f=toScreen(q); if(f.x<-.01||f.x>1.01||f.y<-.01||f.y>1.01) continue;
    float g=(D+uGeo.z)/(z+uGeo.z); vec3 b=beamAt(f,3.2,ins); if(ins<=0.) continue;
    float sm=vn(q.xy*3.2+vec2(uTime*.045,-uTime*.03)+q.z*1.7)*.6+vn(q.xy*8.5+vec2(-uTime*.06,uTime*.035)+q.z*5.1)*.4; sm=.34+1.35*smoothstep(.22,.82,sm);
    c+=b*g*g*sm*smoothstep(1.,.62,t); }
  o=vec4(c/26.,1.); }`

const FS_ROOM = HEAD + NOISE + BEAM + `
uniform sampler2D uA,uB1,uState,uHouse,uL,uM,uR,uCurt,uSeats,uLinen,uBeam;
uniform vec2 uRes,uPlate; uniform vec4 uC2P,uScr,uCW,uZones,uCuR,uSign; uniform vec4 uCandle[2]; // canvas uv -> plate px; screen rect; curtain: left edge, right edge, open, speed; zones: y where the wall ends, y where the seats begin
uniform float uRoom,uHouseL,uBlank,uTime,uHasSeats,uBeamA,uPx,uDim,uHal; uniform vec3 uWhite;
vec3 L(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
float hsh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
// 1.6 where it is used on the screen: a soft giant shadow must read as a threat, not as a stain
#ifdef WAY
uniform vec4 uWay; uniform vec2 uWho; // foyer light, sign, how far the drape is drawn aside, how much it swings; somebody stands in the door, spill
// The way out: a drape on the right under the lit sign, tied with a cord, and the dark foyer behind it. All numbers in px of the 2560 plate.
const float DX=2415.;
float clothW(float y){ float a=(y-1180.)*.01; return 113.-50.*exp(-a*a); }
float chair(vec2 q){ vec2 a=(q-vec2(2360.,1330.))/vec2(83.,86.), b=(q-vec2(2431.,1420.))/vec2(113.,85.); a.y=min(a.y,0.); b.y=min(b.y,0.); return 1.-smoothstep(-.8,.8,(min(length(a),length(b))-1.)*84.); }
float swing(float y){ float f=smoothstep(916.,1240.,y); return f*uWay.w*(13.*sin(y*.0125-uTime*3.3)+6.*sin(y*.031-uTime*5.1+1.)); }
float edgeAt(float y){ return max(clothW(y)*(1.-uWay.z*.46*(.42+.58*smoothstep(916.,1130.,y)))+swing(y),14.); }
#endif
float shades(vec2 f){ vec2 h=texture(uMask,f*uF2C.xy+uF2C.zw).rg; return 1.-(1.-h.x)*(1.-h.y); }
#ifdef WAY
vec3 foyer(vec2 q, float cx, float ce, float ch, vec3 H, vec3 l, vec3 m, vec3 r){
  vec3 warm=vec3(1.,.60,.27), c=vec3(0.); float D=uWay.x;
  if(D>0.){
    float gap=.62+.38*uWay.z+.12*uWay.w*sin(uTime*3.3), dx=2580.-q.x, dy=q.y-1236., an=dy/max(dx,30.);
    // the foyer behind the cloth: a papered wall, a dark skirting, the lamp is out of sight on the right
    if(cx>=0.&&ch<1.){ float cl=1.-ch, t=cx-ce; if(t>0.){ vec3 wall=mix(vec3(1.),vec3(.50,.36,.27),smoothstep(1296.,1300.,q.y)); vec3 w=warm*(.62+.5*smoothstep(2470.,2570.,q.x))*wall*(1.-.10*step(.5,fract(q.x*.05)))*(.75+.25*exp(-abs(q.y-1080.)/160.));
        if(uWho.x>0.){ vec2 b=q-vec2(2527.+1.5*sin(uTime*.7),0.); float y=b.y, sh=6.+13.*smoothstep(1101.,1117.,y)+3.*smoothstep(1117.,1150.,y)-4.*smoothstep(1150.,1185.,y)+15.*smoothstep(1185.,1330.,y);
          float s=min(length((b-vec2(-1.5,1085.))/vec2(10.5,13.5))-1.,length((b-vec2(8.5,1077.))/vec2(8.,7.5))-1.)*10.; if(y>1092.) s=min(s,abs(b.x-1.)-sh);
          vec2 a0=vec2(-15.,1122.), a1=vec2(-29.,1156.), a2=vec2(-45.,1133.), pa=b-a0, ab=a1-a0; float k=clamp(dot(pa,ab)/dot(ab,ab),0.,1.); s=min(s,length(pa-ab*k)-mix(6.5,5.,k)); pa=b-a1; ab=a2-a1; k=clamp(dot(pa,ab)/dot(ab,ab),0.,1.); s=min(s,length(pa-ab*k)-mix(4.6,2.8,k)); w*=1.-(1.-smoothstep(-1.4,1.4,s))*.97*uWho.x; }
        c+=w*smoothstep(0.,2.5,t)*cl; }
      else c+=(H*.9+r*.5)*warm*(1.9*exp(t/7.)+.42*exp(t/46.))*cl; } // the cloth glows at its edge
    // and from there across the hall: low over the backs of the seats, every row a line of light
    float fan=smoothstep(-.10,.01,an)*(1.-smoothstep(.30,.62,an)*smoothstep(260.,700.,dx)), far=exp(-dx/900.)+.13, near=smoothstep(0.,60.,dx);
    if(uWho.x>0.) fan*=1.-uWho.x*.82*(1.-smoothstep(.035,.075,abs(an-.105)))*smoothstep(80.,330.,dx);
    float hi=dot(r,vec3(.5,.35,.15)), edge=hi*hi*5./(1.+hi*2.); vec3 alb=max(r*1.6-l*.7,0.)+m*.5+H*.42; // what already catches light from the front right catches this one too
    if(cx<0.||ch>0.) c+=(cx<0.?1.:ch)*(alb*2.1+(alb*.5+.05)*edge*2.6)*warm*vec3(1.1,1.1,1.05)*fan*far*gap*near;
    if(q.y<1240.&&cx<0.) c+=(r+H*.5)*warm*.30*exp(-length(vec2(2415.-q.x,max(914.-q.y,0.)*1.4))/120.); // the pilaster beside it
    float dust=vn(vec2(q.x*.006-uTime*.05,q.y*.013+uTime*.03))*.6+vn(q*.021+uTime*.07)*.4; c+=warm*(.020*fan*far+.030*exp(-length((q-vec2(2570.,1130.))*vec2(1.,.8))/150.))*(.45+1.1*dust)*gap;
    c*=D; }
  if(cx>=0.&&cx<ce) c+=(H*.9+r*.5)*warm*(1.-ch)*uWay.w*(.95*exp((cx-ce)/6.)+.20); // a drape that moves lets a little light past, else nobody sees it in the dark
  if(uWay.y>0.&&uSign.z>0.){ vec2 pq=q*uPlate.x/2560., sd=abs(pq-uSign.xy-uSign.zw*.5)-uSign.zw*.5; float so=length(max(sd,0.)); vec3 g=vec3(.42,1.,.62);
    c+=uWay.y*(so<=0.?H*vec3(.9,1.25,1.)*(.85+.9*H.r):(m+r*.5+H*.6)*g*(.42*exp(-so/30.)+.10*exp(-so/120.))+g*(.030*exp(-so/22.)+.007*exp(-so/90.))); }
  return c; }
#endif
void main(){
  vec2 cv=vec2(v.x,1.-v.y), pl=cv*uC2P.xy+uC2P.zw, u=pl/uPlate, f=(pl-uScr.xy)/uScr.zw; float fpx=1200./uScr.z; // film px per plate px
  vec3 s0=texelFetch(uState,ivec2(0,0),0).rgb, s1=texelFetch(uState,ivec2(1,0),0).rgb, s2=texelFetch(uState,ivec2(2,0),0).rgb; float guard=texelFetch(uState,ivec2(3,0),0).z;
  vec2 ed=smoothstep(vec2(0.),vec2(.035,.05),u)*smoothstep(vec2(0.),vec2(.035,.05),1.-u); float inpl=ed.x*ed.y;
  // --- the room, relit by the picture
  vec3 room=vec3(0.); vec2 od=max(abs(f-.5)-.5,0.)*vec2(1200.,900.); float out_=length(od), sw=0.;
#ifdef WAY
  vec3 way=vec3(0.); bool wy=uWay.x+uWay.y+uWay.z+uWay.w>0.;
#endif
 
  vec2 deep=min(f,1.-f)*F; if(min(deep.x,deep.y)<9.){ vec2 uu=u;
#ifdef WAY
  vec2 q=pl*2560./uPlate.x; float cx=-1., ce=0., ch=0.;
  if(wy&&q.x>DX&&q.y>916.){ ch=chair(q); if(ch<.02){ float w=clothW(q.y); ce=edgeAt(q.y); cx=q.x-DX; float sx=cx<ce?cx*w/ce:w+cx-ce; uu.x=(DX+sx)/2560.; } }
#endif
  vec3 H=L(texture(uHouse,uu).rgb), l=L(texture(uL,uu).rgb), m=L(texture(uM,uu).rgb), r=L(texture(uR,uu).rgb);
  room=(l*s0+m*s1+r*s2)*uRoom*guard*mix(1.,.42,smoothstep(60.,620.,out_))*mix(1.,.62,smoothstep(uZones.x,uZones.y,pl.y))+H*(uHouseL*1.15+.007); for(int i=0;i<2;i++){ vec2 d=pl-uCandle[i].xy; float q=dot(d,d); room+=H*uCandle[i].z*(.34*exp(-q/16000.)+.05*exp(-q/90000.)); }
  if(uSign.z>0.){ vec2 sd=abs(pl-uSign.xy-uSign.zw*.5)-uSign.zw*.5; float so=length(max(sd,0.)); room+=H*vec3(.55,1.1,.75)*(so<=0.?.24:.035*exp(-so/34.)); }
  // light that strays from the lens onto the wall around the picture: only there because of it your shadow goes on over the frame
  vec3 alb=(l+m+r)*1.4+H*.8; vec3 stray=(s0*(1.-cv.x)+s2*cv.x+s1)*.5*guard; room+=alb*stray*.55*uRoom*exp(-out_/190.);
  // relief: the shadow slides over ledges and pilasters
  vec2 e=vec2(3.,0.)/uPlate; float a0=dot(texture(uM,u+e.xy).rgb+texture(uHouse,u+e.xy).rgb,vec3(.33)), a1=dot(texture(uM,u-e.xy).rgb+texture(uHouse,u-e.xy).rgb,vec3(.33)), a2=dot(texture(uM,u+e.yx*vec2(1.,1.78)).rgb+texture(uHouse,u+e.yx*vec2(1.,1.78)).rgb,vec3(.33)), a3=dot(texture(uM,u-e.yx*vec2(1.,1.78)).rgb+texture(uHouse,u-e.yx*vec2(1.,1.78)).rgb,vec3(.33));
  vec2 slope=clamp(vec2(a0-a1,a2-a3)*2.2,-1.,1.); vec2 fw=f*F+slope*26.+(f-.5)*F*.035*smoothstep(0.,60.,out_);
  sw=shades(fw); float reach=mix(.86,.30,smoothstep(uZones.x,uZones.y,pl.y))*exp(-max(out_-260.,0.)/520.); 
  room*=1.-sw*reach*step(.001,out_);
#ifdef WAY
  // what the picture throws forward: the shape of the light itself, upside down on the boards and over the backs of the seats, wider with every row
  if(uWho.y>0.){ float dn=(pl.y-uScr.y-uScr.w)/uScr.w; if(dn>0.){ float g=1.+1.1*dn; vec2 fs=vec2(.5+(f.x-.5)/g,1.02-dn*2.75), e2=vec2(.006,.009)*(1.+7.*dn); vec3 sp=vec3(0.); for(int i=0;i<5;i++){ vec2 k=fs+e2*(i==0?vec2(0.):i==1?vec2(1.,.4):i==2?vec2(-1.,-.4):i==3?vec2(-.4,1.):vec2(.4,-1.)); vec2 h=textureLod(uMask,k*F*uF2C.xy+uF2C.zw,3.).rg; sp+=texture(uWide,clamp((k-.5)/${EXT.toFixed(2)}+.5,0.,1.)).rgb*(1.-h.x)*(1.-h.y); }
    float bk=smoothstep(uZones.x,uZones.y,pl.y); room+=(m*1.1+(l+r)*.5+H*.35)*sp*.62*guard*uWho.y*uRoom*mix(1.2,1.,bk)*exp(-max(dn-.12,0.)*1.6); } }
  if(wy) way=foyer(q,cx,ce,ch,H,l,m,r);
#endif
  }
  vec3 col=room;
  // --- the screen
  vec2 fe=fwidth(f)*F; float inS=step(0.,f.x)*step(f.x,1.)*step(0.,f.y)*step(f.y,1.);
  if(inS>.5){ vec2 p=f*F;
    vec3 A=texture(uA,f).rgb, B1=texture(uB1,(f-.5)/${EXT.toFixed(2)}+.5).rgb, B2=texture(uWide,(f-.5)/${EXT.toFixed(2)}+.5).rgb;
    vec3 pic=A*.93+B1*vec3(.115,.066,.036)*uHal+max(B1-.30,0.)*vec3(.16,.075,.030)*uHal+B2*vec3(.026,.017,.010)*uHal;
    // canvas: threads, slubs, two sewn seams, a slack corner
    vec4 li=texture(uLinen,p/vec2(512.)), li2=texture(uLinen,p.yx/vec2(1870.)+.37); float fab=(li.r-.5)*1.+(li.g-.5)*.8+(li2.g-.5)*.55;
    float seam=0.; for(int i=0;i<2;i++){ float y=p.y-(i==0?297.:601.)-(vn(vec2(p.x*.006,float(i)*9.))-.5)*5.; seam+=exp(-y*y*.22)*-.55+exp(-(y-3.6)*(y-3.6)*.12)*.35; }
    float drape=(vn(p*.0052+vec2(0.,3.))-vn((p+vec2(16.,13.))*.0052+vec2(0.,3.)))*1.6*(.35+1.3*dot(f-.5,f-.5)*2.);
    float tex=mix(.045,.115,uBlank); pic*=1.+fab*tex+seam*mix(.018,.085,uBlank)+drape*mix(.05,.16,uBlank);
    // the shadow of a real hand: sharp, clean, light simply does not arrive
    float sh=shades(p); vec3 scatter=B2*.010+(s0+s1+s2)*.0028; pic*=guard; pic=pic*pow(max(1.-sh,0.),1.6)+scatter*vec3(1.,.82,.68)*sh*.9;
    pic+=vec3(.060,.040,.024)*uHouseL*(1.+fab*.12+seam*.06)*(1.-.55*dot(f-.5,f-.5)); // unlit cloth in the house lights
    float edge=smoothstep(0.,7.,min(min(p.x,1200.-p.x),min(p.y,900.-p.y))); col=mix(vec3(.0025,.002,.0018)+room*.15,pic,edge); }
  // --- light bleeding over the black border
  else { col+=texture(uWide,clamp((f-.5)/${EXT.toFixed(2)}+.5,0.,1.)).rgb*vec3(.075,.052,.034)*exp(-out_/60.)*guard*(1.-sw*.9); }
  for(int i=0;i<2;i++){ vec2 d=pl-uCandle[i].xy-vec2(0.,-9.); if(abs(d.x)<120.&&abs(d.y)<120.){ d.x-=uCandle[i].w*smoothstep(4.,-16.,d.y)*.7; float w=mix(3.1,.4,smoothstep(3.,-15.,d.y)), fl=(1.-smoothstep(w*.6,w+1.3,abs(d.x)))*smoothstep(-17.,-11.,d.y)*smoothstep(6.,2.,d.y); col+=uCandle[i].z*(vec3(1.5,.86,.34)*fl+vec3(.20,.092,.028)*exp(-dot(d,d)/620.)+vec3(.030,.013,.004)*exp(-length(d)/38.)); } }
  // --- velvet
  if(uCW.z<.999){ float cx=(uCW.x+uCW.y)*.5, left=pl.x<cx?1.:0., eg=left>.5?uCW.x:uCW.y, half_=cx-uCW.x, d=(left>.5?pl.x-eg:eg-pl.x)/half_; // 0 at the outer edge, 1 in the middle
    float yy=clamp((pl.y-uScr.y)/uScr.w,-.2,1.2), op=uCW.z-uCW.w*.16*yy*yy; op+=sin(yy*7.+uTime*1.3)*.004*(1.-uCW.z); float w=1.-clamp(op,0.,1.); w=max(w*(1.+.05*step(.0005,1.-uCW.z)),0.); float t=d/max(w,.0005);
    if(d>=0.&&t<=1.03){ float ts=min(t,1.), fold=1.-w; vec2 cu=(vec2((left>.5?eg+ts*half_:eg-ts*half_),pl.y)-uCuR.xy)/uCuR.zw; float cin=step(0.,cu.y)*step(cu.y,1.); vec4 C=texture(uCurt,cu)*cin; vec3 ca=L(C.rgb/max(C.a,.004)); 
      float pinch=.5+.5*sin(ts*44.+sin(yy*3.)*.6); ca*=mix(1.,.35+1.0*pinch*pinch,fold*.75); ca*=smoothstep(1.03,.985,t)*.6+.4;
      float gl=dot(ca,vec3(.4)); vec2 fc=f*F+vec2((gl-.12)*150.,0.); vec2 fcu=fc/F; float ic=step(0.,fcu.x)*step(fcu.x,1.)*step(0.,fcu.y)*step(fcu.y,1.);
      vec3 pr=(texture(uA,fcu).rgb*.6+texture(uB1,(fcu-.5)/${EXT.toFixed(2)}+.5).rgb*.4)*ic*guard; float shc=shades(fc);
      ca=pow(ca,vec3(1.12))*vec3(.66,.60,.62); vec3 lit=ca*(uHouseL*.85+.035)+ca*pr*vec3(1.25,1.2,1.15)*(1.-shc); lit+=ca*exp(-max(uCuR.y+uCuR.w-pl.y,0.)/150.)*vec3(1.5,1.1,.7)*(.12+.88*uHouseL)*.55; lit*=1.-shc*.62*uHouseL; col=mix(col,lit,C.a*smoothstep(1.03,1.02,t)); } }
  // --- people in the seats, black against the picture, a hair of light on the shoulders
  if(uHasSeats>.5){ vec4 S=texture(uSeats,u); if(S.a>.002){ float sx=u.x<.5?-1.:1., ab=texture(uSeats,u-vec2(0.,2.5)/uPlate).a+texture(uSeats,u-vec2(-1.6,4.5)/uPlate).a+texture(uSeats,u-vec2(1.6,4.5)/uPlate).a+texture(uSeats,u-vec2(0.,7.)/uPlate).a, sd=texture(uSeats,u-vec2(sx*3.,1.)/uPlate).a+texture(uSeats,u-vec2(sx*5.5,2.)/uPlate).a; vec3 side=mix(s0,s2,smoothstep(.25,.75,u.x))*.5+s1*.5; float rim=S.a*S.a*(max(1.-ab*.25,0.)*.75+max(1.-sd*.5,0.)*.22);
      vec3 sc=L(S.rgb/max(S.a,.01))*(.25*side*guard+uHouseL*.5)+side*guard*max(rim,0.)*vec3(.42,.33,.25)+vec3(1.,.7,.45)*uHouseL*.02*S.a+vec3(.0014,.001,.0009); col=mix(col,sc,S.a); } }
  col*=mix(.0,1.,inpl)*uDim;
#ifdef WAY
  if(wy){ // the plate fades out at its rim, the foyer behind it does not
    float sa=0.; if(uHasSeats>.5&&uWay.x>0.){ sa=texture(uSeats,u).a; if(sa>.002){ float ra=texture(uSeats,u+vec2(3.,-1.)/uPlate).a+texture(uSeats,u+vec2(6.,-2.)/uPlate).a+texture(uSeats,u+vec2(11.,-2.)/uPlate).a; way=way*(1.-sa)+vec3(1.,.60,.27)*uWay.x*sa*max(1.-ra*.34,0.)*.30*exp(-(1.-u.x)*1.6); } }
    if(inS>.5) way=vec3(1.,.66,.40)*uWay.x*.022*f.x*f.x*(.3+.7*f.y); // a breath of it on the cloth of the screen, never enough to wash the picture out
    col+=way*uDim*smoothstep(0.,.007,1.-u.x)*smoothstep(0.,.03,u.x)*smoothstep(0.,.02,1.-u.y)*step(0.,u.y); }
#endif
  // --- the beam
  vec3 bm=texture(uBeam,cv).rgb*guard*uBeamA; float inP=smoothstep(26.,-60.,max(max(-f.x,f.x-1.)*1200.,max(-f.y,f.y-1.)*900.)); bm*=1.-inP*mix(.80,.93,uBlank); col+=bm*vec3(1.,.93,.82);
  // --- the eye: soft shoulder, a warm floor, dither
  col*=1.-.30*pow(length((cv-.5)*vec2(1.,.8))*1.25,3.);
  vec3 x=max(col-.58,0.); col=min(col,.58)+.42*(1.-exp(-x/.42)); col=pow(max(col,0.),vec3(1./2.2)); col=max(col,vec3(.013,.010,.009)); 
  float d=hsh(gl_FragCoord.xy+fract(uTime)*61.)+hsh(gl_FragCoord.yx+17.+fract(uTime)*37.)-1.; o=vec4(col+d/255.,1.); }`

const FS_WAY = FS_ROOM.replace('precision highp float;', '#define WAY\nprecision highp float;')
const VS_DUST = `#version 300 es
precision highp float; precision highp sampler2D; const vec2 F=vec2(1200.,900.);
` + BEAM + `uniform float uTime,uPt,uCount; uniform vec2 uAsp; out vec3 c; out float sz;
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ float i=float(gl_VertexID)+1.; float D=uGeo.x, z=D*mix(.13,.97,pow(h(i),.72)); vec2 q=vec2(h(i+.31),h(i+.57)); float t=uTime;
  vec2 dr=vec2(sin(t*.11+i*1.7)*.05+t*(h(i+.7)-.45)*.012,t*(.006+.012*h(i+.9))*-(h(i+.2)>.35?1.:-1.)+sin(t*.17+i)*.03); dr+=vec2(sin(t*.7+i*3.1),cos(t*.6+i*2.3))*.004;
  q=fract(q+dr*D/z*.6); vec2 s=q*uC2S.xy+uC2S.zw; vec3 pt=vec3(s*z/D,z); float ins; vec3 b=beamAt(toScreen(pt),2.,ins); float g=(D+uGeo.z)/(z+uGeo.z);
  float foc=abs(1./z-1./(D*.62))*D; sz=uPt*(1.1+foc*2.6+2.2*pow(h(i+.13),9.)); float tw=.55+.45*sin(t*(.6+2.*h(i+.4))+i*7.); c=b*g*g*tw*(.35+.65*h(i+.77))*1.25/max(sz*sz/(uPt*uPt)*.28,1.); if(dot(c,c)<1e-6) sz=0.;
  gl_PointSize=max(sz,1.); gl_Position=sz<=0.?vec4(9.,9.,0.,1.):vec4(q.x*2.-1.,1.-q.y*2.,0.,1.); }`
const FS_DUST = `#version 300 es
precision highp float; in vec3 c; in float sz; out vec4 o; uniform float uA; void main(){ vec2 d=gl_PointCoord*2.-1.; float r=length(d), a=(1.-smoothstep(.55,1.,r))*mix(1.,.75+.4*smoothstep(.4,.9,r),clamp(sz*.08,0.,1.)); o=vec4(pow(max(c*a*uA,0.),vec3(.72)),0.); }`

const LADDER = [.6, .75, .9, 1, 1.25, 1.5]
export const LOOK = { lo: [.05, .035, .03], hi: [1, .93, .8], exposure: 1, grain: .5, scratch: .3, weave: 1, flicker: .4, vignette: .6, iris: { x: 600, y: 450, r: 1200, soft: 40, out: 0 }, slip: 0, blank: 0, lamp: 1, blurOut: 0, flashSafe: true }

export class Projector {
  constructor(canvas) {
    this.canvas = canvas; this.quality = 'auto'; this.scale = 1; this.frameMs = 16; this.stats = { ms: 0, gpu: 0, scale: 1, w: 0, h: 0, filmPasses: 0 }
    this.plates = null; this.layout = null; this.ok = false; this.zx = 1; this.view = { s: 1, x: 0, y: 0 }
    this.R = rnd(1926); this.tick = -1; this.scr = new Float32Array(20); this.scrLife = [0, 0, 0, 0, 0]; this.hairA = new Float32Array(8); this.hairB = new Float32Array(8); this.hairs = [0, 0]; this.hairNext = 3
    this.cand = new Float32Array(8); this.weave = [0, 0]; this.wv = [0, 0]; this.spliceAt = 22; this.spliceN = 0; this.cueN = 0; this.cueAt = 75; this.flick = 1; this.curtV = 0; this.curtP = null; this._hands = []; this.way = { door: 0, sign: 0, x: 0, v: 0, sw: 0 }; this.lastSig = NaN; this.over = 0; this.under = 0; this.bad = {}
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; this.onlost?.() })
    canvas.addEventListener('webglcontextrestored', () => { this._init(); this.resize(); this.onback?.() })
  }
  async load() {
    await this._plates(); this._init(); this.resize(); return this
  }
  async _plates() {
    try {
      const url = asset('theatre/layout.json'); if (!url) throw 0
      const r = await fetch(url); if (!r.ok) throw 0; const lay = await r.json(), names = ['house', 'lightL', 'lightM', 'lightR', 'curtain'], im = {}
      await Promise.all(names.map(async n => { const i = new Image(); i.src = asset('theatre/' + n + '.webp'); await i.decode(); im[n] = i }))
      this.plates = im; this.layout = lay; this.painted = false
    } catch { const s = standIn(); this.plates = s.plates; this.layout = s.layout; this.painted = true }
  }
  cue() { this.cueN = 4 }
  splice() { this.spliceN = 3 }
  _init() {
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    if (!gl) throw Error('WebGL2 is not available'); if (gl.isContextLost()) return
    this.hf = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.queries = []
    const an = gl.getExtension('EXT_texture_filter_anisotropic')
    this.P = { film: this._prog(VS, FS_FILM), down: this._prog(VS, FS_DOWN), blur: this._prog(VS, FS_BLUR), state: this._prog(VS, FS_STATE), mask: this._prog(VS, FS_MASK(HAND_GLSL)), beam: this._prog(VS, FS_BEAM), room: this._prog(VS, FS_ROOM), way: this._prog(VS, FS_WAY), dust: this._prog(VS_DUST, FS_DUST) }
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    const T = this.T = {}, half = this.hf
    T.film = this._tex(null, { mip: true }); T.filmW = 0
    T.noise = this._tex(null, { repeat: true }); { const n = new Uint8Array(256 * 256 * 4), r = rnd(77); for (let i = 0; i < n.length; i++) n[i] = r() * 255; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, n) }
    T.linen = this._tex(null, { repeat: true, mip: true }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, linen()); gl.generateMipmap(gl.TEXTURE_2D); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    T.edge = this._tex(null, { repeat: true }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, edgePrint())
    T.burn = this._tex(null, {}); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); T.burnW = 0
    T.smoke = this._tex(null, {}); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1))
    T.seats = this._tex(null, {}); T.seatsW = 0; T.seatsC = null
    for (const n of ['house', 'lightL', 'lightM', 'lightR', 'curtain']) { T[n] = this._tex(null, { mip: true }); if (n === 'curtain') gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.plates[n]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D) }
    this.F = { A: this._fbo(FA_W, FA_H, half), d1: this._fbo(504, 378, half), t1: this._fbo(504, 378, half), d2: this._fbo(126, 96, half), t2: this._fbo(126, 96, half), s0: this._fbo(4, 1, half, true), s1: this._fbo(4, 1, half, true) }
    // let the driver build every pipeline now, not in the middle of a scene
    for (const [n, p] of Object.entries(this.P)) { gl.useProgram(p); const f = n === 'room' || n === 'way' || n === 'dust' ? null : n === 'mask' ? (this.F.w ||= this._fbo(1, 1, false, false, true)) : this.F.d2; gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, 0, 1, 1); if (n === 'dust') { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, 1); gl.disable(gl.BLEND) } else gl.drawArrays(gl.TRIANGLES, 0, 3) }
    this.maskW = 0; this.beamW = 0; this.mipsMade = this.mipsOk = false; this.lastSig = NaN; this.first = true; this.burnV = -1; this.ok = true; this.sizeDirty = true
  }
  _prog(vs, fs) {
    const gl = this.gl, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) { const l = gl.getShaderInfoLog(x), n = +(/0:(\d+)/.exec(l) || [])[1]; throw Error('shader: ' + l + '\n' + s.split('\n').slice(n - 2, n + 1).join('\n').slice(0, 900)) } return x }
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error('link: ' + gl.getProgramInfoLog(p))
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name) } p.u = u; return p
  }
  _tex(_, { mip, repeat }) { const gl = this.gl, t = gl.createTexture(), w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t }
  _fbo(w, h, half, near, rg) {
    const gl = this.gl, t = this._tex(null, { mip: rg }), f = gl.createFramebuffer()
    if (rg) gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RG8, w, h); else gl.texStorage2D(gl.TEXTURE_2D, 1, half ? gl.RGBA16F : gl.RGBA8, w, h)
    if (near) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }
  }
  _free(o) { if (o) { this.gl.deleteTexture(o.t); this.gl.deleteFramebuffer(o.f) } }
  resize() {
    const c = this.canvas, w = Math.max(1, c.clientWidth || innerWidth), h = Math.max(1, c.clientHeight || innerHeight), dpr = globalThis.devicePixelRatio || 1
    this.cssW = w; this.cssH = h; this.maxScale = Math.min(dpr, 1.25) // side by side nobody can tell 1.25 from 1.5, but it is a third fewer pixels
    if (this.quality !== 'auto') this.scale = this.quality; else if (!this._started) { this.scale = this.maxScale; this._started = true } else this.scale = Math.min(this.scale, this.maxScale)
    // A new size for the canvas stops the whole browser for 0.1 to 0.2 s (it waits for the graphics card). So the canvas gets its size once per window,
    // and a lower quality only paints into its top left corner, which CSS then stretches over the window. That costs nothing.
    const cap = q => Math.min(1, Math.sqrt(3.4e6 / (w * h * q * q))), top = Math.max(this.maxScale, this.scale), tc = top * cap(top), BW = Math.round(w * tc), BH = Math.round(h * tc), sc = this.scale * cap(this.scale), W = Math.min(BW, Math.round(w * sc)), H = Math.min(BH, Math.round(h * sc))
    if (this._lastW && Math.abs(this._lastW * this._lastH - w * h) > w * h * .15) { this.bad = {}; this.hold = this.futile = 0; this.trial = null } // another window, another chance
    if (c.width !== BW || c.height !== BH) { c.width = BW; c.height = BH } this.W = W; this.H = H; this.zx = BW / W; c.style.transformOrigin = '0 0'; c.style.transform = W < BW ? `scale(${BW / W},${BH / H})` : ''
    if (!this.ok) return
    if (this.maskW !== W || this.maskH !== H) { this._free(this.F.mask1); this._free(this.F.mask2); this.F.mask1 = this._fbo(W, H, false, false, true); this.F.mask2 = this._fbo(Math.ceil(W / 2.5), Math.ceil(H / 2.5), false, false, true); this.maskW = W; this.maskH = H; const bw = Math.max(8, Math.round(W / 3.4)), bh = Math.max(8, Math.round(H / 3.4)); this._free(this.F.beam); this._free(this.F.beam2); this.F.beam = this._fbo(bw, bh, this.hf); this.F.beam2 = this._fbo(bw, bh, this.hf) }
    const fa = H > 950 ? 1 : H > 700 ? .8 : .667, aw = Math.round(FA_W * fa), ah = Math.round(FA_H * fa); if (this.F.A.w !== aw) { this._free(this.F.A); this.F.A = this._fbo(aw, ah, this.hf); this.lastSig = NaN } // no finer than the window can show
    this.stats.scale = this.scale; this.stats.w = W; this.stats.h = H; this._lastW = w; this._lastH = h
  }
  // camera in the hall: plate px -> css px
  _view(zoom, pan = 0) {
    const L = this.layout, s = L.screen, W = this.cssW, H = this.cssH, z = Math.max(.2, zoom), fit = Math.min(W / s.w, H / s.h * .985), k = Math.min(Math.min(Math.max(W / L.w, H / L.h), fit * .985) * z, Math.max(fit, 0)), t = clamp((z - 1) / .35), portrait = clamp((H / W - .8) * 2.5)
    let cx = lerp(L.w / 2, s.x + s.w / 2, t), cy = lerp(L.h / 2, s.y + s.h / 2, Math.max(t, portrait * .35)); const hw = W / 2 / k, hh = H / 2 / k
    const side = c => { if (hw * 2 < L.w) c = clamp(c, hw, L.w - hw); return s.w <= hw * 2 ? clamp(c, s.x + s.w - hw, s.x + hw) : c }; cx = pan ? lerp(side(cx), side(cx + L.w), pan) : side(cx)   // pan 0..1: the head turns to the exit on the right, as far as the picture stays in the window
    if (hh * 2 < L.h) cy = clamp(cy, hh, L.h - hh)
    // whatever the window, the whole picture stays in it
    if (s.h <= hh * 2) { const m = Math.min(26, (hh * 2 - s.h) / 2); cy = clamp(cy, s.y + s.h + m - hh, s.y - m + hh) }
    this.view.s = k; this.view.x = cx - hw; this.view.y = cy - hh
  }
  toFilm(X, Y) { const r = this.canvas.getBoundingClientRect(), v = this.view, s = this.layout.screen, k = this.cssW * this.zx / (r.width || 1); return { x: ((X - r.left) * k / v.s + v.x - s.x) / s.w * FW, y: ((Y - r.top) * k / v.s + v.y - s.y) / s.h * FH } }
  toClient(fx, fy) { const r = this.canvas.getBoundingClientRect(), v = this.view, s = this.layout.screen, k = this.cssW * this.zx / (r.width || 1); return { x: ((fx / FW * s.w + s.x - v.x) * v.s) / k + r.left, y: ((fy / FH * s.h + s.y - v.y) * v.s) / k + r.top } }
  _draw(p, f, blend) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, f ? 0 : this.canvas.height - this.H, f ? f.w : this.W, f ? f.h : this.H); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  _bind(p, list) { const gl = this.gl; for (let i = 0; i < list.length; i += 2) { gl.activeTexture(gl.TEXTURE0 + i / 2); gl.bindTexture(gl.TEXTURE_2D, list[i + 1]); gl.uniform1i(p.u[list[i]], i / 2) } }
  // the life of the print: weave, scratches, hairs, splices. Runs with the film, 18 times a second
  _wear(look, time) {
    const R = this.R
    this.wv[0] = this.wv[0] * .82 + (R() - .5) * .75; this.wv[1] = this.wv[1] * .74 + (R() - .5) * .95
    const w = look.weave; this.weave[0] = (this.wv[0] + Math.sin(time * 1.13) * .7 + Math.sin(time * .47) * .8) * w; this.weave[1] = (this.wv[1] + Math.sin(time * .83 + 1) * .5) * w
    for (let i = 0; i < 5; i++) { const o = i * 4; if (this.scrLife[i] > 0) { this.scrLife[i]--; this.scr[o] += (R() - .5) * .9; const e = Math.min(1, this.scrLife[i] / 9); this.scr[o + 2] = Math.sign(this.scr[o + 2] || 1) * e * this.scr[o + 3] } else if (R() < .02 * look.scratch * (i < 3 ? 1 : .5)) { this.scrLife[i] = 30 + R() * 110 | 0; this.scr[o] = 60 + R() * 1080; this.scr[o + 1] = .55 + R() * R() * 1.6; this.scr[o + 3] = .2 + R() * R() * .5; this.scr[o + 2] = (R() < .6 ? 1 : -1) * .01 } else this.scr[o + 2] = 0 }
    for (let i = 0; i < 2; i++) { if (this.hairs[i] > 0) { this.hairs[i]--; const o = i * 4, j = .9; this.hairA[o + 2] += (R() - .5) * j; this.hairA[o + 3] += (R() - .5) * j; this.hairB[o] += (R() - .5) * j * 2; this.hairB[o + 1] += (R() - .5) * j * 2; this.hairB[o + 3] = Math.min(1, this.hairs[i] / 4) } else { this.hairB[i * 4 + 3] = 0; if (R() < .0032 * (.3 + look.scratch * 2)) this._hair(i) } }
    if (this.spliceN > 0) this.spliceN--; else if (look.scratch > 0 && time > this.spliceAt) { this.spliceAt = time + 26 + R() * 40; this.spliceN = 3 }
    if (this.cueN > 0) this.cueN--; else if (look.scratch > 0 && time > this.cueAt) { this.cueAt = time + 80 + R() * 60; this.cueN = 4 }
  }
  _hair(i) { const R = this.R, o = i * 4, top = R() < .5, x = 150 + R() * 900, len = 40 + R() * 95, d = top ? 1 : -1, y = top ? 0 : 900, s = R() < .5 ? -1 : 1; this.hairA[o] = x; this.hairA[o + 1] = y; this.hairA[o + 2] = x + s * len * (.2 + R() * .5); this.hairA[o + 3] = y + d * len * 1.1; this.hairB[o] = x + s * len * (.9 + R() * .5); this.hairB[o + 1] = y + d * len * (.25 + R() * .7); this.hairB[o + 2] = 1.1 + R() * 1.2; this.hairB[o + 3] = 1; this.hairs[i] = 80 + R() * 260 | 0 }
  _adapt(dt) {
    if (this.quality !== 'auto') { if (this.scale !== this.quality) this.resize(); return }
    const now = performance.now(), ms = this._t0 ? now - this._t0 : 16; this._t0 = now; if (ms > 250) return
    this.frameMs += (ms - this.frameMs) * .06; this.stats.ms = this.frameMs
    if (now < (this.hold || 0)) return
    // Did the smaller picture help at all? If not, the brake is somewhere else (another program, the processor): back to a sharp picture and ask again later
    if (this.trial && this.scale <= .9 && ++this.trial.n > 100) { const t = this.trial; this.trial = null; if (this.frameMs > 21.5 && this.frameMs > t.ms * .9) { this.scale = Math.min(t.scale, 1.25, this.maxScale); this.futile = (this.futile || 0) + 1; this.hold = this.futile > 2 ? Infinity : now + 40000; this.over = this.under = 0; this.resize(); return } }
    let i = 0; while (i < LADDER.length - 1 && LADDER[i] < this.scale - .001) i++
    if (this.frameMs > 21.5) { this.over++; this.under = 0 } else { this.over = Math.max(0, this.over - 2); if (this.frameMs < 17.6) this.under++; else this.under = 0 }
    if (this.over > 50 && i > 0 && (LADDER[i - 1] >= .9 || this.frameMs > 25 && !this.trial)) { // too slow: one step down, and remember that this step does not work here. It gets two more chances, later and later, so the picture never bounces
      const b = this.bad[i] || (this.bad[i] = { n: 0, until: 0 }); b.n++; b.until = b.n > 2 ? Infinity : now + 45000 * 4 ** (b.n - 1)
      this.trial ||= { n: 0, ms: this.frameMs, scale: this.scale }; this.scale = LADDER[i - 1]; this.over = this.under = 0; this.resize()
    } else if (this.under > 420 && this.scale < this.maxScale) { const k = Math.min(LADDER.length - 1, i + 1); if (this.bad[k] && now < this.bad[k].until) return; this.trial = null; this.scale = Math.min(this.maxScale, LADDER[k]); this.over = this.under = 0; this.resize() }
  }
  render({ film, filmDirty = true, hand = null, hands = null, hand2 = null, handDark = 1, look: lk = LOOK, theatre: th = null, burn = null, time = 0, dt = 1 / 60 }) {
    if (!this.ok || !this.gl || this.gl.isContextLost()) return
    const gl = this.gl, P = this.P, T = this.T, Fb = this.F, look = lk, G = (k) => lk[k] ?? LOOK[k], zoom = th?.zoom ?? 1, house = th?.house ?? 0, curtain = clamp(th?.curtain ?? 1), dustA = th?.dust ?? 1
    this._adapt(dt); if (this._lastW !== (this.canvas.clientWidth || innerWidth) || this._lastH !== (this.canvas.clientHeight || innerHeight)) this.resize()
    this._view(zoom, th?.pan ?? 0)
    const V = this.view, S = this.layout.screen, L = this.layout, iris = G('iris'), blank = G('blank'), lamp = G('lamp'), slip = G('slip')
    // canvas uv (y down) -> plate px, film px, and back
    const c2px = this.cssW / V.s, c2py = this.cssH / V.s, fxs = c2px / S.w * FW, fys = c2py / S.h * FH, fx0 = (V.x - S.x) / S.w * FW, fy0 = (V.y - S.y) / S.h * FH
    if (this.curtP == null) this.curtP = curtain; const cv = clamp((curtain - this.curtP) / Math.max(dt, .004), -2, 2); this.curtP = curtain; this.curtV += (cv - this.curtV) * Math.min(1, dt * 5)
    // ---- film picture up to the card
    const mips = !!burn && (burn.active || burn.total > 0) || G('blurOut') > .002
    if (film && (filmDirty || T.filmW !== film.width || this.first || mips && !this.mipsOk)) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.film); if (T.filmW !== film.width || T.filmH !== film.height) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film); T.filmW = film.width; T.filmH = film.height; this.mipsMade = false } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, film); if (mips || !this.mipsMade) { gl.generateMipmap(gl.TEXTURE_2D); this.mipsMade = true } this.mipsOk = mips }
    const burning = !!burn && (burn.active || burn.total > 0)
    if (burning && this.burnV !== burn.version) { this.burnV = burn.version; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.burn); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, burn.w, burn.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, burn.data); if (burn.smokeData) { gl.bindTexture(gl.TEXTURE_2D, T.smoke); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, burn.w, burn.h, 0, gl.RED, gl.UNSIGNED_BYTE, burn.smokeData) } }
    // ---- pass H: the hand, crisp, at the resolution of the canvas
    // The player goes into red, everybody else into green, where the darkest one wins. One soft giant is enough to take the small picture for all: beside it nobody
    // looks at a hard edge, and the giant in full size is the dearest thing there is. A crisp hand gets just enough softness there not to show stairs
    this._tp('mask'); const all = this._hands; all.length = 0; if (hand && hand.present > .003 && hand.count) all.push(hand); const mine = all.length; if (hands) for (const h of hands) if (h && h.present > .003 && h.count) all.push(h); if (hand2 && hand2.present > .003 && hand2.count && !all.includes(hand2)) all.push(hand2)
    let soft = 0; for (const h of all) if (h.blur > soft) soft = h.blur; Fb.mask = soft > 14 || !all.length ? Fb.mask2 : Fb.mask1; { const m = Fb.mask, p = P.mask, least = m === Fb.mask2 ? 1.5 * fxs / m.w : 0; gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p); gl.enable(gl.SCISSOR_TEST)
      for (let i = 0; i < all.length; i++) { const h = all[i], me = i < mine, was = h.blur; if (was < least) h.blur = least
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const c = h.caps, pad = (h.blur || 0) * 2.2 + 26; for (let k = 0; k < h.count; k++) { const o = k * 8; for (const q of [o, o + 3]) { const r = c[q + 2] + pad; if (c[q] - r < x0) x0 = c[q] - r; if (c[q] + r > x1) x1 = c[q] + r; if (c[q + 1] - r < y0) y0 = c[q + 1] - r; if (c[q + 1] + r > y1) y1 = c[q + 1] + r } }
        const a = Math.floor(clamp((x0 - fx0) / fxs) * m.w), b = Math.floor(clamp((y0 - fy0) / fys) * m.h), a1 = Math.ceil(clamp((x1 - fx0) / fxs) * m.w), b1 = Math.ceil(clamp((y1 - fy0) / fys) * m.h)
        if (a1 > a && b1 > b) { uploadHand(gl, p, h); gl.uniform4f(p.u.uC2F, fxs, fys, fx0, fy0); gl.uniform1f(p.u.uAmt, me ? handDark : 1); gl.colorMask(me, !me, false, false); if (i > mine) { gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE) } gl.scissor(a, b, a1 - a, b1 - b); gl.drawArrays(gl.TRIANGLES, 0, 3) } h.blur = was }
      if (all.length > mine + 1) { gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND) }
      gl.colorMask(true, true, true, true); gl.disable(gl.SCISSOR_TEST); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.t); gl.generateMipmap(gl.TEXTURE_2D) }
    // ---- pass A: the film, only when something in the gate has changed
    const tick = Math.floor(time * 18), newTick = tick !== this.tick; if (newTick) { this.tick = tick; this._wear({ weave: G('weave'), scratch: G('scratch') }, time) }
    const fl = G('flicker'); this.flick = 1 + fl * .036 * (Math.sin(time * 11.3) * .4 + Math.sin(time * 7.1 + 2) * .35 + Math.sin(time * 2.3) * .5)
    const sig = slip * 31 + blank * 7.7 + lamp * 3.1 + G('exposure') * 1.7 + iris.x * .013 + iris.y * .017 + iris.r * .11 + iris.soft * .019 + (iris.out || 0) * 9.1 + G('blurOut') * 5.3 + G('lo')[0] * 2.9 + G('hi')[2] * 4.1 + G('lo')[2] * 1.3 + G('hi')[1] * 6.7
    if (newTick || filmDirty || burning && (this.frameN = (this.frameN || 0) + 1) & 1 || sig !== this.lastSig || this.first) { this.lastSig = sig; this.stats.filmPasses++
      this._tp('film'); const p = P.film, u = p.u; gl.useProgram(p); this._bind(p, ['uFilm', T.film, 'uNoise', T.noise, 'uBurn', T.burn, 'uSmoke', T.smoke, 'uEdge', T.edge])
      const lo = G('lo'), hi = G('hi'), clean = 1 - blank
      gl.uniform1f(u.uTick, tick % 4096); gl.uniform1f(u.uTime, time % 3600); gl.uniform1f(u.uExp, G('exposure')); gl.uniform1f(u.uGrain, G('grain') * clean); gl.uniform1f(u.uVig, G('vignette')); gl.uniform1f(u.uLamp, lamp); gl.uniform1f(u.uBlank, blank); gl.uniform1f(u.uBlur, G('blurOut')); gl.uniform1f(u.uSlip, Math.max(0, slip)); gl.uniform1f(u.uFlick, this.flick); gl.uniform1f(u.uHasBurn, burning ? 1 : 0); gl.uniform1f(u.uSplice, this.spliceN > 0 && blank < .5 ? 1 : 0); gl.uniform1f(u.uCue, blank < .5 ? Math.max(this.cueN > 0 ? 1 : 0, lk.cue || 0) : 0); gl.uniform1f(u.uDirt, G('scratch') * 1.4 * clean); gl.uniform1f(u.uMips, mips ? 1 : 0)
      const jump = this.spliceN > 0 ? [0, 9, 17, -6][this.spliceN] * Math.min(1, G('weave')) : 0
      gl.uniform2f(u.uWeave, this.weave[0], this.weave[1] + jump); gl.uniform3f(u.uLo, lo[0], lo[1], lo[2]); gl.uniform3f(u.uHi, hi[0], hi[1], hi[2]); gl.uniform4f(u.uIris, iris.x, iris.y, iris.r, Math.max(1, iris.soft)); gl.uniform1f(u.uIrisOut, clamp(iris.out || 0)); gl.uniform4fv(u.uScratch, blank > .5 ? ZERO20 : this.scr); gl.uniform4fv(u.uHairA, this.hairA); gl.uniform4fv(u.uHairB, this.hairB)
      this._draw(p, Fb.A)
      // ---- pass B: halation and the light for the room
      this._tp('blur'); const d = P.down; gl.useProgram(d); this._bind(d, ['uT', Fb.A.t]); gl.uniform2f(d.u.uPx, 1 / 504, 1 / 378); gl.uniform1f(d.u.uExt, EXT); this._draw(d, Fb.d1)
      const b = P.blur; gl.useProgram(b); this._bind(b, ['uT', Fb.d1.t]); gl.uniform2f(b.u.uDir, .85 / 504, 0); this._draw(b, Fb.t1); this._bind(b, ['uT', Fb.t1.t]); gl.uniform2f(b.u.uDir, 0, .85 / 378); this._draw(b, Fb.d1)
      gl.useProgram(d); this._bind(d, ['uT', Fb.d1.t]); gl.uniform2f(d.u.uPx, 1 / 126, 1 / 96); gl.uniform1f(d.u.uExt, 1); this._draw(d, Fb.d2)
      gl.useProgram(b); for (let i = 0; i < 2; i++) { const k = 1 + i * 1.1; this._bind(b, ['uT', Fb.d2.t]); gl.uniform2f(b.u.uDir, k / 126, 0); this._draw(b, Fb.t2); this._bind(b, ['uT', Fb.t2.t]); gl.uniform2f(b.u.uDir, 0, k / 96); this._draw(b, Fb.d2) }
    }
    const f2c = [1 / fxs, 1 / fys, -fx0 / fxs, -fy0 / fys]
    // ---- what the room remembers
    { const p = P.state; gl.useProgram(p); this._bind(p, ['uWide', Fb.d2.t, 'uMask', Fb.mask.t, 'uPrev', Fb.s0.t]); gl.uniform1f(p.u.uDt, Math.min(dt, .1)); gl.uniform1f(p.u.uSafe, G('flashSafe') && !this.first && this.hf ? 1 : 0); gl.uniform1f(p.u.uK, this.first ? 1 : 1 - Math.exp(-dt * 11)); gl.uniform4f(p.u.uF2C, ...f2c); this._draw(p, Fb.s1); const s = Fb.s0; Fb.s0 = Fb.s1; Fb.s1 = s; this.first = false }
    // ---- the beam, small and soft
    const geo = u => { const cx = S.x + S.w / 2, cy = S.y + S.h / 2; gl.uniform4f(u.uC2S, c2px / S.w, c2py / S.w, (V.x - L.w / 2) / S.w, (V.y - L.h / 2) / S.w); gl.uniform4f(u.uGeo, 2.1, .78, 1.5, S.h / S.w); gl.uniform4f(u.uF2C, ...f2c); gl.uniform2f(u.uCen, (cx - L.w / 2) / S.w, (cy - L.h / 2) / S.w) }
    const beamA = (lk.beam ?? 1) * dustA
    this._tp('beam'); { const p = P.beam; gl.useProgram(p); this._bind(p, ['uNoise', T.noise, 'uWide', Fb.d2.t, 'uMask', Fb.mask.t]); geo(p.u); gl.uniform1f(p.u.uTime, time % 3600); gl.uniform1f(p.u.uJit, 0); this._draw(p, Fb.beam); const b = P.blur; gl.useProgram(b); this._bind(b, ['uT', Fb.beam.t]); gl.uniform2f(b.u.uDir, .8 / Fb.beam.w, 0); this._draw(b, Fb.beam2); this._bind(b, ['uT', Fb.beam2.t]); gl.uniform2f(b.u.uDir, 0, .8 / Fb.beam.h); this._draw(b, Fb.beam) }
    // ---- the way out. Light only comes up slowly, whatever the director asks for, and the drape is cloth: it swings past and settles
    const wy = this.way, slow = (a, b, r) => a + clamp(b - a, -dt / r, dt / r), wd = clamp(th?.door || 0), wk = clamp(th?.drape || 0); wy.door = slow(wy.door, wd, 1.1); wy.sign = slow(wy.sign, clamp(th?.sign || 0), .45)
    if (wk || wy.x || wy.v) { for (let i = 0; i < 4; i++) { const h = Math.min(dt, .1) / 4; wy.v += (30 * (wk - wy.x) - 2.6 * wy.v) * h; wy.x += wy.v * h } if (!wk && Math.abs(wy.x) + Math.abs(wy.v) < .002) wy.x = wy.v = 0 }
    { const g = Math.min(1, Math.abs(wy.v) * .55 + wy.door * .10); wy.sw += (g - wy.sw) * (1 - Math.exp(-dt * (g > wy.sw ? 9 : 1.3))); if (!g && wy.sw < .004) wy.sw = 0 }
    // ---- pass C: the theatre
    const seats = th?.seats || null
    if (seats && (seats !== T.seatsC || th.seatsDirty === true || th.seatsDirty === undefined && (this.seatN = (this.seatN || 0) + 1) % 3 === 0)) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.seats); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); if (T.seatsW !== seats.width) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, seats); T.seatsW = seats.width } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, seats); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); T.seatsC = seats }
    const spill = Math.max(0, lk.spill || 0); this._tp('room'); { const p = spill || wy.door || wy.sign || wy.x || wy.sw ? P.way : P.room, u = p.u; gl.useProgram(p); this._bind(p, ['uA', Fb.A.t, 'uB1', Fb.d1.t, 'uWide', Fb.d2.t, 'uState', Fb.s0.t, 'uMask', Fb.mask.t, 'uHouse', T.house, 'uL', T.lightL, 'uM', T.lightM, 'uR', T.lightR, 'uCurt', T.curtain, 'uSeats', T.seats, 'uLinen', T.linen, 'uBeam', Fb.beam.t, 'uNoise', T.noise]); geo(u)
      const cu = L.curtain, eL = cu ? cu.x : S.x - S.w * .05, eR = cu ? cu.x + cu.w : S.x + S.w * 1.05
      gl.uniform2f(u.uRes, this.W, this.H); gl.uniform2f(u.uPlate, L.w, L.h); gl.uniform4f(u.uC2P, c2px, c2py, V.x, V.y); gl.uniform4f(u.uScr, S.x, S.y, S.w, S.h); gl.uniform4f(u.uCW, eL, eR, curtain, this.curtV); { const ci = this.plates.curtain, iw = ci.naturalWidth || ci.width, full = !cu || Math.abs(iw - L.w) < 4; gl.uniform4f(u.uCuR, full ? 0 : cu.x, full ? 0 : cu.y, full ? L.w : cu.w, full ? L.h : cu.h) }
      const sg = L.sign; gl.uniform4f(u.uSign, sg ? sg.x : -9, sg ? sg.y : -9, sg ? sg.w : 0, sg ? sg.h : 0); for (let i = 0; i < 2; i++) { const k = L.candles?.[i], t = time * (1 + i * .13) + i * 40; this.cand[i * 4] = k ? k[0] : -9999; this.cand[i * 4 + 1] = k ? k[1] : -9999; this.cand[i * 4 + 2] = k ? (.82 + .10 * Math.sin(t * 5.1) + .06 * Math.sin(t * 9.7 + 1) + .05 * Math.sin(t * 2.3)) * (lk.candles ?? 1) : 0; this.cand[i * 4 + 3] = Math.sin(t * 1.7) * 2 + Math.sin(t * 4.3) } gl.uniform4fv(u.uCandle, this.cand); const wall = S.y + S.h * 1.04; gl.uniform4f(u.uZones, wall, wall + S.h * .16, 0, 0)
      if (p === P.way) { gl.uniform4f(u.uWay, wy.door, wy.sign * (.94 + .06 * Math.sin(time * 9.1) * Math.sin(time * 2.7)), sg ? wy.x : 0, sg ? wy.sw : 0); gl.uniform2f(u.uWho, clamp(th?.doorWho || 0), spill) } gl.uniform1f(u.uHouseL, house); gl.uniform1f(u.uRoom, .62 * (lk.room ?? 1)); gl.uniform1f(u.uBlank, blank); gl.uniform1f(u.uTime, time % 3600); gl.uniform1f(u.uHasSeats, seats ? 1 : 0); gl.uniform1f(u.uBeamA, beamA * .46); gl.uniform1f(u.uDim, th?.dim ?? 1); gl.uniform1f(u.uHal, lk.halation ?? 1); this._draw(p, null) }
    // ---- motes
    this._tp('dust'); if (dustA > 0 && lamp > .01) { const p = P.dust, u = p.u; gl.useProgram(p); this._bind(p, ['uWide', Fb.d2.t, 'uMask', Fb.mask.t]); geo(u); gl.uniform1f(u.uTime, time % 3600); gl.uniform1f(u.uPt, Math.max(.8, this.H / 900)); gl.uniform1f(u.uA, .55 * dustA); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, 460); gl.disable(gl.BLEND) }
    this._tp('end')
  }
  // which pass costs what: projector.measure = true, then read projector.stats.pass (ms per pass, one pass is timed per frame)
  _tp(name) { const gl = this.gl, e = this.tq; if (!e || !this.measure) return; const S = this._pn || (this._pn = ['mask', 'film', 'blur', 'beam', 'room', 'dust'])
    if (this._tq) { gl.endQuery(e.TIME_ELAPSED_EXT); this._tq = false } if (name === 'end') { this._pi = ((this._pi || 0) + 1) % S.length; while (this.queries.length && gl.getQueryParameter(this.queries[0].q, gl.QUERY_RESULT_AVAILABLE)) { const { q, n } = this.queries.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6, P = this.stats.pass || (this.stats.pass = {}); P[n] = P[n] === undefined ? ms : P[n] + (ms - P[n]) * .12; gl.deleteQuery(q); this.stats.gpu = Object.values(P).reduce((a, b) => a + b, 0) } return }
    if (S[this._pi || 0] === name && this.queries.length < 8) { const q = gl.createQuery(); gl.beginQuery(e.TIME_ELAPSED_EXT, q); this.queries.push({ q, n: name }); this._tq = true } }
}
const ZERO20 = new Float32Array(20)

// ---------------------------------------------------------------- small painted things
function linen() { // plain weave with uneven threads. R = weave, G = slubs and thickness
  const N = 512, d = new Uint8Array(N * N * 4), r = rnd(5), P = 4, warp = new Float32Array(N / P), weft = new Float32Array(N / P), n = 64, lo = new Float32Array(n * n); for (let i = 0; i < N / P; i++) { warp[i] = r(); weft[i] = r() } for (let i = 0; i < n * n; i++) lo[i] = r()
  const L = (x, y, sx, sy) => { const u = x / sx, v = y / sy, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (p, q) => lo[((q % n + n) % n) * n + ((p % n + n) % n)], s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = x / P | 0, j = y / P | 0, over = (i + j) & 1, fx = (x % P + .5) / P - .5, fy = (y % P + .5) / P - .5, h = over ? 1 - fx * fx * 3.4 : 1 - fy * fy * 3.4, th = over ? warp[i] : weft[j], o = (y * N + x) * 4
    const slub = L(x, y, 32, 8) * .5 + L(x + 99, y + 40, 8, 64) * .5; d[o] = clamp(h * .55 + th * .3 + r() * .15) * 255; d[o + 1] = clamp((slub - .5) * 1.5 + .5 + (th - .5) * .35) * 255; d[o + 2] = r() * 255; d[o + 3] = 255 }
  return d
}
function edgePrint() { const c = document.createElement('canvas'); c.width = 1024; c.height = 32; const x = c.getContext('2d'); x.clearRect(0, 0, 1024, 32); x.fillStyle = '#fff'; x.font = '600 21px "Courier New", monospace'; x.textBaseline = 'middle'; x.fillText('KLEINLICHT  \u25B2  NITRATE FILM  \u25A0  1926', 60, 17); x.fillText('18', 900, 17); return c }

// a painted hall, used only until the Blender plates are there
function standIn() {
  const w = 1280, h = 720, s = { x: 323, y: 92, w: 634, h: 475.5 }, mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  const paint = (kind) => { const c = mk(), x = c.getContext('2d'), dir = { lightL: -1, lightM: 0, lightR: 1 }[kind], lit = (px, py, base) => { if (kind === 'house') { const g = Math.exp(-Math.hypot(px - 130, py - 240) / 190) + Math.exp(-Math.hypot(px - 1150, py - 240) / 190) + .25; return base * Math.min(1, g) } const lx = 640 + dir * 210; return base * Math.min(1, 26000 / (4000 + Math.hypot(px - lx, (py - 330) * 1.1) ** 2 * .7)) }
    const T = kind === 'house' ? [1, .62, .34] : [1, .92, .82], col = (v, m = [1, 1, 1]) => `rgb(${T.map((t, i) => clamp(v * t * m[i], 0, 1) * 255 | 0).join(',')})`
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h)
    for (let i = 0; i < 40; i++) for (let j = 0; j < 24; j++) { const px = i * 32, py = j * 30; x.fillStyle = col(lit(px, py, .34) * (.8 + .2 * ((i + j) & 1)), [.8, .45, .4]); x.fillRect(px, py, 33, 31) }
    for (let k = 7; k >= 0; k--) { const o = 14 + k * 17, seg = 16; for (let side = 0; side < 4; side++) for (let i = 0; i < seg; i++) { const t0 = i / seg, t1 = (i + 1) / seg, X0 = s.x - o, Y0 = s.y - o, W = s.w + 2 * o, H = s.h + 2 * o; let a; if (side === 0) a = [X0 + W * t0, Y0, X0 + W * t1, Y0, 0, 17]; if (side === 1) a = [X0 + W * t0, Y0 + H, X0 + W * t1, Y0 + H, 0, -17]; if (side === 2) a = [X0, Y0 + H * t0, X0, Y0 + H * t1, 17, 0]; if (side === 3) a = [X0 + W, Y0 + H * t0, X0 + W, Y0 + H * t1, -17, 0]
      x.fillStyle = col(lit((a[0] + a[2]) / 2, (a[1] + a[3]) / 2, .62) * (k & 1 ? .62 : 1), [1, .8, .52]); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(a[2], a[3]); x.lineTo(a[2] + a[4], a[3] + a[5]); x.lineTo(a[0] + a[4], a[1] + a[5]); x.fill() } }
    x.fillStyle = '#000'; x.fillRect(s.x - 6, s.y - 6, s.w + 12, s.h + 12)
    for (let r = 0; r < 3; r++) { const y = 610 + r * 38, n = 11 - r, sw = 92 + r * 14; for (let i = 0; i < n; i++) { const cx = 640 + (i - (n - 1) / 2) * sw * 1.06; x.fillStyle = col(lit(cx, y, .5 - r * .13), [.6, .2, .16]); x.beginPath(); x.moveTo(cx - sw / 2, 720); x.quadraticCurveTo(cx - sw / 2, y, cx, y - 3); x.quadraticCurveTo(cx + sw / 2, y, cx + sw / 2, 720); x.fill(); x.fillStyle = '#000'; x.globalAlpha = .75; x.beginPath(); x.moveTo(cx - sw / 2 + 4, 720); x.quadraticCurveTo(cx - sw / 2 + 4, y + 5, cx, y + 3); x.quadraticCurveTo(cx + sw / 2 - 4, y + 5, cx + sw / 2 - 4, 720); x.fill(); x.globalAlpha = 1 } }
    return c }
  const cur = mk(), x = cur.getContext('2d'); for (let i = 0; i < 670; i++) { const X = 305 + i, f = .5 + .5 * Math.sin(i * .21 + Math.sin(i * .043) * 2.2), g = .10 + .5 * f * f; x.fillStyle = `rgb(${g * 235 | 0},${g * 42 | 0},${g * 34 | 0})`; x.fillRect(X, 78, 1.5, 506) } x.fillStyle = 'rgba(214,160,72,.85)'; for (let i = 0; i < 670; i += 5) x.fillRect(305 + i, 566, 3, 18)
  return { plates: { house: paint('house'), lightL: paint('lightL'), lightM: paint('lightM'), lightR: paint('lightR'), curtain: cur }, layout: { w, h, screen: s, curtain: { x: 305, y: 78, w: 670, h: 506 }, rows: [] } }
}
