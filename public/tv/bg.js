// Achtergrond: voor elk decennium een eigen wereld in één shader. Wisselt het decennium, dan breekt de nieuwe wereld open vanaf de plaat.
import { level } from '/shared/sfx.js';
const MESH = { rood: ['#d81e3a', '#ff8a1e', '#7a1fd1'], blauw: ['#4a2be0', '#23b4e6', '#a63dff'], groen: ['#04705c', '#7fb51e', '#0a57d8'], roze: ['#c81a78', '#ff7a3d', '#5a2bd8'], geel: ['#f0401a', '#ffb400', '#c4146a'] };
const NR = { 50: 6, nu: 0, 60: 1, 70: 2, 80: 3, 90: 4, '00': 5, 10: 7, 20: 8 };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const cv = document.querySelector('#bg'), gl = cv.getContext('webgl', { antialias: false, alpha: false });
const cur = { m: MESH.rood.flatMap(rgb), x: .78, y: .55, g: .5, e0: 0, e1: 0, k: 1 };
let now = 'nu', eigen = 'nu', geleend = null;
const wereld = era => { if (era === now) return; now = era; cur.e0 = cur.e1; cur.e1 = NR[era]; gsap.fromTo(cur, { k: 0 }, { k: 1, duration: 1.1, ease: 'power2.inOut' }); };
export const DECENNIA = ['50', '60', '70', '80', '90', '00', '10', '20'];
/** Zet tijdelijk een andere wereld neer, voor een scherm dat over de vraag heen komt; zonder era komt die van de vraag terug. */
export const leen = (era = null) => { geleend = era; wereld(era ?? eigen); };
/** era: 'nu' | '50' .. '20'; kleur: palet van de ronde; gloed: 0 (donker) tot 1 (vol kleur), alleen voor 'nu'. */
export function theme(era = 'nu', kleur, gloed) {
  if (!(era in NR)) era = 'nu';
  document.body.className = document.body.className.replace(/era-\w+/, 'era-' + era);
  if (kleur) { const to = (MESH[kleur] ?? MESH.rood).flatMap(rgb); gsap.to(cur.m, { ...to, duration: .6, overwrite: true }); }
  if (gloed !== undefined) gsap.to(cur, { g: gloed, duration: .7 });
  eigen = era; if (!geleend) wereld(era);
}
export const centre = (x, y) => gsap.to(cur, { x, y, duration: 1.2, ease: 'power3.inOut' });
if (gl) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const FRAG = `precision highp float;
uniform vec2 r,o;uniform float t,l,k,g;uniform vec3 A,B,C;uniform sampler2D beton,papier,vel;
float px;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.6+ns(p*2.1+3.)*.28+ns(p*4.3+9.)*.12;}
mat2 rot(float a){float s=sin(a),q=cos(a);return mat2(q,-s,s,q);}
float ed(float d){return smoothstep(-px,px,d);}
const vec2 P=vec2(-.352,.074); // hier ligt de plaat op tv: elke wereld draait eromheen

// eigen gezicht: zwart vinyl van dichtbij, met podiumlampen die over de groeven strijken
vec3 nu(vec2 p){
  vec2 q=p-(o-.5)*vec2(16./9.,1.);float d=length(q),a=atan(q.y,q.x);
  d+=.007*sin(a*3.+t*.35)+l*.010*sin(a*28.+t*2.5)*smoothstep(.2,.7,d);
  float f=d*34.,e=34.*px*1.6,q1=fract(f),gr=smoothstep(0.,e,q1)*(1.-smoothstep(.42,.42+e,q1));
  float spoor=smoothstep(.0,.03,abs(fract(d*4.2+.3)-.5)-.035);
  float s1=pow(max(0.,cos(a-t*.21-.5)),7.),s2=pow(max(0.,cos(a+t*.16+2.3)),9.),s3=pow(max(0.,cos(a-t*.13+4.1)),12.);
  vec3 licht=A*s1*1.25+B*s2*1.1+C*s3*1.3;
  float ring=exp(-pow((fract(d*1.1-t*.22)-.5)*12.,2.))*l;
  vec3 v=vec3(.040,.038,.047)+gr*.030;
  v+=licht*(.22+.95*gr)*(.30+g*.75)*spoor+ring*(B+.2)*.7*gr;
  vec3 vol=mix(mix(A,B,smoothstep(.30,.66,fb(p*1.1+vec2(t*.04,1.)))),C,smoothstep(.50,.72,fb(p*1.1-vec2(t*.03,5.))));
  vec3 kleur=vol*(.40+.42*gr+.75*(s1+s2+s3)*gr)*mix(.62,1.,spoor);
  v=mix(v,vec3(.040,.038,.047)+gr*.018,smoothstep(.13,.27,p.x)*(1.-smoothstep(.42,.5,g))); // achter de vraag blijft het donker
  return mix(v,kleur,smoothstep(.55,1.,g)*.92);
}
// echt gekreukt papier onder het drukwerk
float vouw(vec2 p,float s){vec2 n=texture2D(papier,p*.8+.1).xy*2.-1.;return 1.+dot(n,vec2(-.7,.7))*s;}
// jaren 60: vloeistofdia
vec3 dia(float n){n=mod(n,4.);return n<1.?vec3(1.,.42,.10):n<2.?vec3(1.,.27,.52):n<3.?vec3(1.,.76,.20):vec3(.42,.08,.55);}
vec3 dia60(vec2 p){
  vec2 q=p-P;float a=atan(q.y,q.x),d=length(q);
  d+=.035*sin(a*5.+t*.4+d*9.)+.05*(ns(p*3.+t*.12)-.5)+l*.03;
  float u=d*11.-t*.25,n=floor(u);vec3 c=mix(dia(n-1.),dia(n),smoothstep(0.,22.*px,fract(u)));
  return mix(c,vec3(.137,.027,.204),smoothstep(-.02,.17,p.x+.04*sin(p.y*9.+t*.5)));
}
// jaren 80: Memphis. Platte vormen, dikke zwarte lijn, harde slagschaduw; de plaat is een schijf vol patronen
const vec3 INKT=vec3(.035,.025,.10),ROZE=vec3(.93,.29,.60),TEAL=vec3(.29,.74,.77),GEEL=vec3(.98,.80,.30),WIT=vec3(.98,.98,.95),BLAUW=vec3(.16,.39,.68),ORANJE=vec3(.95,.62,.30),NACHT=vec3(.165,.135,.375);
float dk(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float d3(vec2 p,vec2 a,vec2 b,vec2 c){vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;
  vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
  float s=sign(e0.x*e2.y-e0.y*e2.x);vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));return -sqrt(d.x)*sign(d.y);}
float drieh(vec2 p,float r){return d3(p,vec2(0.,r),vec2(-.87*r,-.5*r),vec2(.87*r,-.5*r));}
float flits(vec2 p,float r){p/=r;return min(d3(p,vec2(.38,1.),vec2(-.52,-.12),vec2(.16,.10)),d3(p,vec2(-.38,-1.),vec2(.52,.12),vec2(-.16,-.10)))*r;}
float ster(vec2 p,float r){p=abs(p);return (pow(sqrt(p.x)+sqrt(p.y),2.)-r)*.5;}
float zig(vec2 p,float len,float a,float w){float x=clamp(p.x,-len,len);float y=(abs(fract(x/(a*4.))-.5)*4.-1.)*a;return max(abs(p.y-y)*.707-w,abs(p.x)-len);}
// een vorm: eerst de harde schaduw, dan de zwarte lijn, dan het vlak
#define V(F,q,lijn,sch,vul) c=mix(c,INKT,1.-ed(F((q)-(sch))-lijn));{float dd=F(q);c=mix(c,INKT,1.-ed(dd-lijn));c=mix(c,vul,1.-ed(dd));}
#define DR(q) drieh(q,1.)
float strp(float x){return ed((abs(fract(x)-.5)-.25)*.05);}
vec2 zweef(vec2 p,vec2 m,float n){return rot(sin(t*.5+n*2.1)*.16)*(p-m-vec2(sin(t*.37+n),cos(t*.43+n*1.7))*.010)/(1.+l*.16);}
#define CI(q) (length(q)-R0)
#define BA(q) dk(q,B0)
#define TR(q) drieh(q,R0)
#define FL(q) flits(q,R0)
#define ST(q) ster(q,R0)
#define ZI(q) zig(q,B0.x,B0.y,R0)
bool bij(vec2 p,vec2 m,float r){p-=m;return dot(p,p)<r*r;} // vormen alleen uitrekenen waar ze staan
vec3 z80(vec2 p){
  vec3 c=NACHT;float R0=0.;vec2 B0=vec2(0.),s=vec2(.012,-.014),q,k;float ln=.0052,kl=.0035;
  // banen die van links naar rechtsonder door het beeld schuiven
  q=rot(-.785)*(p-vec2(-.80,.36));B0=vec2(.40,.030);V(BA,q,ln,s,ROZE)
  q=rot(-.785)*(p-vec2(-.66,.44));B0=vec2(.36,.030);V(BA,q,ln,s,TEAL)
  q=rot(-.785)*(p-vec2(.74,-.50));B0=vec2(.30,.028);V(BA,q,ln,s,ROZE)
  q=rot(-.785)*(p-vec2(.84,-.46));B0=vec2(.30,.028);V(BA,q,ln,s,TEAL)
  // oranje vel met ruiten achter de plaat
  q=rot(.13)*(p-vec2(-.02,.37));B0=vec2(.15,.24);k=rot(.785)*q*44.;V(BA,q,ln,s,mix(ORANJE,INKT,step(max(abs(fract(k.x)-.5),abs(fract(k.y)-.5)),.23)))
  // turquoise vel met zaagrand onder de plaat
  q=rot(-.20)*(p-vec2(.10,-.40));{float y=(abs(fract(q.x/.10)-.5)*2.-.5)*.045;float f1=max(dk(q,vec2(.42,.13)),-(q.y+.09+y)*.75),f2=max(dk(q+vec2(0.,.03),vec2(.42,.13)),-(q.y+.125+y)*.75);
    c=mix(c,INKT,1.-ed(f2-.012));c=mix(c,BLAUW,1.-ed(f2));c=mix(c,INKT,1.-ed(f1-ln));vec3 v=mix(TEAL,WIT,(1.-ed(abs(abs(q.y-.075)-.011)-.0035)));v=mix(v,TEAL*1.18,(1.-ed(length(fract(q*26.)-.5)/26.-.0045))*step(q.y,.05));c=mix(c,v,1.-ed(f1));}
  // de plaat
  q=p-P;float d=length(q),R=.545+l*.012;
  c=mix(c,INKT,1.-ed(length(q-vec2(.016,-.020))-R-.006));c=mix(c,INKT,1.-ed(d-R-.006));
  vec2 m=rot(t*.06)*q;float a=atan(m.y,m.x)/1.0472+3.,n=floor(a),fa=(abs(fract(a)-.5)-.5)*1.0472*d;vec3 v;
  if(n<1.)v=mix(GEEL,INKT,1.-strp(m.y*26.)*1.);
  else if(n<2.){vec2 g=abs(fract(m*22.)-.5);v=mix(INKT,WIT,ed((.36-max(g.x,g.y))*.045));}
  else if(n<3.)v=mix(ROZE,vec3(.70,.18,.55),1.-ed((abs(fract((m.x+m.y)*13.)-.5)-.25)*.05));
  else if(n<4.){vec2 g=fract(rot(.5)*m*30.)-.5;v=mix(INKT,ORANJE,ed((length(g)-.24)*.033));}
  else if(n<5.){vec2 g=rot(.55)*m*15.,g2=rot(-.55)*m*15.;v=mix(INKT,TEAL,1.-ed((min(abs(fract(g.x)-.5),abs(fract(g2.x)-.5))-.09)*.066));}
  else v=mix(BLAUW,WIT,1.-ed((abs(fract(m.x*12.)-.5)-.13)*.08));
  v=mix(v,INKT,1.-ed(abs(fa)-.004));
  if(d<.36)v=mix(TEAL,INKT,.86+.14*step(.5,fract(d*44.)));
  v=mix(v,INKT,1.-ed(abs(d-.375)-.022));v=mix(v,GEEL,1.-ed(abs(d-.375)-.014));
  v=mix(v,INKT,1.-ed(abs(d-R+.012)-.020));v=mix(v,WIT,1.-ed(abs(d-R+.012)-.012));
  c=mix(c,v,1.-ed(d-R));
  // losse vormen
  if(bij(p,vec2(-.70,-.18),.27)){B0=vec2(.20,.030);R0=.011;q=rot(.35)*zweef(p,vec2(-.70,-.18),1.);V(ZI,q,ln,s,GEEL)}
  if(bij(p,vec2(-.80,-.40),.16)){R0=.105;q=zweef(p,vec2(-.80,-.40),2.);k=abs(fract(q*24.)-.5);V(CI,q,ln,s,mix(INKT,WIT,ed((.37-max(k.x,k.y))*.04)))}
  if(bij(p,vec2(-.50,-.42),.16)){R0=.085;q=zweef(p,vec2(-.50,-.42),3.);V(TR,q,ln,s,mix(ROZE,vec3(.70,.18,.55),step(q.y,-.018)))}
  if(bij(p,vec2(.13,.43),.16)){R0=.085;q=zweef(p,vec2(.13,.43),4.);V(FL,q,ln,s,GEEL)}
  if(bij(p,vec2(-.83,.10),.16)){R0=.034;q=zweef(p,vec2(-.83,.10),5.);V(CI,q,kl,s*.8,GEEL)}
  if(bij(p,vec2(.845,.30),.16)){R0=.030;q=zweef(p,vec2(.845,.30),6.);V(CI,q,kl,s*.8,ROZE)}
  if(bij(p,vec2(.80,.44),.16)){R0=.050;q=zweef(p,vec2(.80,.44),7.);V(TR,q,ln,s,mix(TEAL,WIT,step(q.x,-.004+q.y*.1)))}
  if(bij(p,vec2(.42,-.42),.16)){R0=.058;q=zweef(p,vec2(.42,-.42),8.);V(FL,q,ln,s,WIT)}
  if(bij(p,vec2(.60,-.36),.16)){R0=.030;q=zweef(p,vec2(.60,-.36),9.);V(CI,q,kl,s*.8,ORANJE)}
  if(bij(p,vec2(.86,-.06),.16)){R0=.036;q=zweef(p,vec2(.86,-.06),10.);V(TR,q,kl,s*.8,GEEL)}
  if(bij(p,vec2(.52,.455),.16)){R0=.050;q=p-vec2(.52,.455);V(ST,q,kl,s*.5,WIT)}
  if(bij(p,vec2(.855,.14),.16)){R0=.042*(1.+.25*sin(t*2.));q=p-vec2(.855,.14);V(ST,q,kl,s*.5,TEAL)}
  if(bij(p,vec2(-.845,.26),.16)){R0=.050*(1.+.25*sin(t*1.6+2.));q=p-vec2(-.845,.26);V(ST,q,kl,s*.5,WIT)}
  if(bij(p,vec2(.27,-.465),.16)){R0=.044*(1.+.25*sin(t*1.9+4.));q=p-vec2(.27,-.465);V(ST,q,kl,s*.5,WIT)}
  if(bij(p,vec2(.36,.44),.16)){R0=.010;q=p-vec2(.36,.44);V(CI,q,kl,s*.4,TEAL)}
  if(bij(p,vec2(.67,.452),.16)){R0=.010;q=p-vec2(.67,.452);V(CI,q,kl,s*.4,GEEL)}
  if(bij(p,vec2(.852,-.24),.16)){R0=.009;q=p-vec2(.852,-.24);V(CI,q,kl,s*.4,WIT)}
  return c;
}
// jaren 00: poppunk. Zwarte muur (foto), verfspetters, een geblokte plaat als sticker en krabbels met stift die 'leven'
float sg(vec2 p,vec2 a,vec2 b){vec2 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.));}
vec2 pt(float i,float r){float a=1.5708+i*2.51327;return vec2(cos(a),sin(a))*r;}
float ster5(vec2 p,float r){return min(min(sg(p,pt(0.,r),pt(1.,r)),sg(p,pt(1.,r),pt(2.,r))),min(min(sg(p,pt(2.,r),pt(3.,r)),sg(p,pt(3.,r),pt(4.,r))),sg(p,pt(4.,r),pt(0.,r)*1.12)));}
float hart(vec2 p,float r){p=p/r+vec2(0.,.55);p.x=abs(p.x);if(p.y+p.x>1.)return (length(p-vec2(.25,.75))-.35355)*r;vec2 a=p-vec2(0.,1.),b=p-.5*max(p.x+p.y,0.);return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y)*r;}
float kruis(vec2 p,float r){return min(sg(p,vec2(-r),vec2(r)),sg(p,vec2(-r,r),vec2(r*.9,-r*1.1)));}
float kroon(vec2 p,float r){return min(min(min(sg(p,vec2(-1.,-.6)*r,vec2(-1.1,.55)*r),sg(p,vec2(-1.1,.55)*r,vec2(-.45,-.05)*r)),min(sg(p,vec2(-.45,-.05)*r,vec2(0.,.8)*r),sg(p,vec2(0.,.8)*r,vec2(.45,-.05)*r))),min(min(sg(p,vec2(.45,-.05)*r,vec2(1.1,.55)*r),sg(p,vec2(1.1,.55)*r,vec2(1.,-.6)*r)),sg(p,vec2(1.05,-.6)*r,vec2(-1.05,-.62)*r)));}
float schedel(vec2 p){return min(length(p*vec2(1.,1.08)-vec2(0.,.016))-.074,dk(p+vec2(0.,.062),vec2(.036,.026))-.008);}
float blok(vec2 u){vec2 g=fract(u*.5)-.5;return step(0.,g.x*g.y);}
vec3 z00(vec2 p){
  const vec3 ROOD=vec3(.96,.16,.22),ZW=vec3(.055,.050,.062),PW=vec3(.97,.96,.93),HEM=vec3(.36,.78,.95),ZON=vec3(1.,.82,.22);
  float be=texture2D(beton,p*.62+vec2(.2,.45)).g,ko=ns(p*300.);
  vec3 c=mix(ZW*.75,vec3(.150,.140,.165),smoothstep(.22,.50,be));
  vec2 q=p-P;float d=length(q);vec2 r0=q/max(d,.001);
  // verfspetter achter de plaat
  float sp=d-(.50+.21*pow(ns(r0*6.+3.),2.2)+.10*pow(ns(r0*17.+9.),3.)+l*.015);
  vec2 ce=floor(p*13.),cf=fract(p*13.)-.5;float hr=h1(ce+3.),dr=length(cf-(vec2(h1(ce+5.),h1(ce+8.))-.5)*.48)-.24*hr*hr;
  if((ce.x+1.)/13.<.17)sp=min(sp,max(dr/13.,d-.95));
  c=mix(c,ROOD*(.80+.35*be),(1.-ed(sp))*mix(1.,.55,step(.80,ko)));
  // geblokte tape
  vec2 u=rot(-.045)*(p-vec2(.30,-.462));float tp=dk(u,vec2(1.4,.034));c=mix(c,ZW*.3,1.-ed(dk(u+vec2(-.004,.010),vec2(1.4,.034))));c=mix(c,mix(ZW,PW,blok(u/.0227)),1.-ed(tp));
  u=rot(.62)*(p-vec2(-.80,.42));tp=dk(u,vec2(.40,.030));c=mix(c,mix(ZW,ZON,step(.5,fract((u.x+u.y)*13.))),1.-ed(tp));
  // de plaat als sticker
  float R=.552+l*.012;c=mix(c,ZW*.25,(1.-smoothstep(-.004,.016,length(q-vec2(.010,-.014))-R))*.85);
  vec2 m=rot(t*.07)*q;float a=atan(m.y,m.x)/6.28318;vec3 v=PW;
  if(d<R-.020&&d>.395){vec2 g=vec2(a*44.,(d-.395)/.0457);v=mix(ZW,PW,blok(g));}
  else if(d<=.395)v=d>.375?ROOD:mix(ZW,vec3(.13,.12,.14),step(.5,fract(d*46.)));
  v=mix(v,ZW,1.-ed(abs(d-R+.020)-.0035));
  float slijt=step(.70,fb(m*15.+4.))*step(.45,ko);v=mix(v,ZW*2.2,slijt*step(.395,d)*.85);
  c=mix(c,v*vouw(p*1.3,.9),1.-ed(d-R));
  // stiftkrabbels: de lijn verspringt zes keer per seconde
  float f=floor(t*6.);vec2 w=p+(vec2(ns(p*34.+f*7.3),ns(p*34.-f*5.1))-.5)*.0075;float st=.0042+.0018*ns(p*60.),k1=9.,k2=9.,k3=9.;
  k1=min(k1,ster5(rot(.2)*(w-vec2(.825,.405)),.052));k1=min(k1,abs(flits(rot(-.2)*(w-vec2(.850,-.06)),.055)));k1=min(k1,kruis(w-vec2(.300,.462),.018));k1=min(k1,kruis(w-vec2(.345,.462),.018));k1=min(k1,kruis(w-vec2(.390,.462),.018));
  k1=min(k1,abs(length(w-vec2(.62,.455))-.020));
  k2=min(k2,abs(hart(rot(-.15)*(w-vec2(.850,.20)),.062)));k2=min(k2,min(min(sg(w,vec2(.852,.225),vec2(.842,.205)),sg(w,vec2(.842,.205),vec2(.860,.192))),sg(w,vec2(.860,.192),vec2(.848,.172))));
  k3=min(k3,kroon(rot(.12)*(w-vec2(.50,.450)),.034));k3=min(k3,kruis(w-vec2(.855,-.27),.022));
  c=mix(c,PW,1.-ed(k1-st));c=mix(c,ROOD*1.05,1.-ed(k2-st*1.15));c=mix(c,HEM,1.-ed(k3-st));
  // schedelsticker
  q=rot(.18+.05*sin(t*2.)*(1.+l*2.))*(p-vec2(-.755,-.345))/1.35;float s=schedel(q);
  c=mix(c,ZW*.25,1.-ed(schedel(q-vec2(.006,-.009))-.013));c=mix(c,ROOD,1.-ed(s-.013));c=mix(c,ZW,1.-ed(s-.004));vec3 sk=PW;
  sk=mix(sk,ZW,1.-ed(length((q-vec2(.030,.004))*vec2(1.,.9))-.019));sk=mix(sk,ZW,1.-ed(kruis(q-vec2(-.030,.005),.015)-.0052));
  sk=mix(sk,ZW,1.-ed(drieh(q+vec2(0.,.027),.011)));sk=mix(sk,ZW,(1.-ed(abs(fract(q.x/.020)-.5)*.020-.0016))*step(q.y,-.052)*step(abs(q.x),.032));
  c=mix(c,sk,1.-ed(s));
  return c;
}
// jaren 60, losse vormen: vredesteken, bloemen, ronde bril en lavalamp, als zeefdruk over de vloeistofdia
float bloem(vec2 p,float r){float s=1.0472,a=atan(p.y,p.x);p=rot(floor(a/s+.5)*s)*p;return length(p-vec2(.60*r,0.))-.37*r;}
float vrede(vec2 p,float r){float d=length(p),w=.095*r;p.x=abs(p.x);return min(abs(d-.80*r)-w,min(sg(p,vec2(0.,.8*r),vec2(0.,-.8*r)),sg(p,vec2(0.),vec2(.566,-.566)*r))-w);}
float bril(vec2 p){p.x=abs(p.x);return min(length(p-vec2(.088,0.))-.074,min(max(abs(length(p-vec2(0.,-.004))-.030)-.007,-p.y),sg(p,vec2(.155,.024),vec2(.186,.040))-.008));}
float lamp(vec2 p){float x=abs(p.x),y=p.y;
  float glas=max((x-mix(.052,.026,clamp((y+.075)/.185,0.,1.)))*.98,abs(y-.0175)-.0925);
  float dop=max((x-mix(.027,.018,clamp((y-.110)/.035,0.,1.)))*.95,abs(y-.1275)-.0175);
  float voet=max((x-(.030+.42*abs(y+.125)))*.92,abs(y+.1175)-.0425);return min(glas,min(dop,voet));}
vec3 z60(vec2 p){
  const vec3 PA=vec3(.137,.027,.204),CR=vec3(1.,.93,.815),RZ=vec3(1.,.31,.545),OR=vec3(1.,.54,.12),GL=vec3(1.,.79,.235),MU=vec3(.37,.815,.71);
  vec3 c=dia60(p);vec2 q,m,s=vec2(.009,-.011);float f,ln=.0065;
  // bloemen draaien langzaam en gaan open op de muziek
  #define BL(mm,r,w,k,h) m=mm;if(bij(p,m,(r)*1.3+.03)){float R=(r)*(1.+.04*sin(t*1.1+w)+l*.14);mat2 z=rot(t*.10*(mod(w,2.)<1.?1.:-1.)+w);q=p-m;c=mix(c,PA,1.-ed(bloem(z*(q-s),R)-ln));f=bloem(z*q,R);c=mix(c,PA,1.-ed(f-ln));c=mix(c,k,1.-ed(f));f=length(q)-.30*R;c=mix(c,PA,1.-ed(f-ln*.8));c=mix(c,h,1.-ed(f));}
  BL(vec2(-.800,-.075),.082,0.,CR,OR)
  BL(vec2(-.560,.455),.050,1.,GL,RZ)
  BL(vec2(.095,.405),.088,3.,CR,RZ)
  BL(vec2(.030,-.395),.066,2.,MU,GL)
  BL(vec2(.846,.440),.052,4.,RZ,GL)
  BL(vec2(.745,.468),.030,5.,GL,OR)
  BL(vec2(.560,-.405),.046,6.,OR,CR)
  // vredesteken
  m=vec2(-.752,.352);if(bij(p,m,.17)){q=rot(sin(t*.5)*.10)*(p-m)/(1.+l*.07);c=mix(c,PA,1.-ed(length(q-s*1.3)-.122));f=length(q)-.122;c=mix(c,PA,1.-ed(f));c=mix(c,MU,1.-ed(f+ln));
    f=vrede(q,.126);c=mix(c,PA,1.-ed(max(f-ln,length(q)-.120)));c=mix(c,CR,1.-ed(f));}
  // ronde bril, met de vloeistofdia weerspiegeld in de glazen
  m=vec2(-.655,-.385);if(bij(p,m,.23)){q=rot(.16+sin(t*.6)*.05)*(p-m);c=mix(c,PA,1.-ed(bril(q-s)-ln));f=bril(q);c=mix(c,PA,1.-ed(f-ln));c=mix(c,CR,1.-ed(f));
    vec2 g=vec2(abs(q.x)-.088,q.y);f=length(g)-.062;float u=(q.y+.010*sin(q.x*42.+t*.9))*30.-t*.35,n=floor(u);
    vec3 v=mix(dia(n-1.),dia(n),smoothstep(0.,30.*px,fract(u)));v=mix(v,CR,1.-ed(sg(vec2(q.x<0.?q.x+.088:q.x-.088,q.y),vec2(-.036,.012),vec2(-.014,.036))-.0055));c=mix(c,PA,1.-ed(f-ln*.7));c=mix(c,v,1.-ed(f));}
  // lavalamp
  m=vec2(.806,-.388);if(bij(p,m,.16)){q=(p-m)/.76;c=mix(c,PA,1.-ed(lamp(q-s)-ln));f=lamp(q);c=mix(c,PA,1.-ed(f-ln));vec3 v=GL;
    if(q.y>-.075&&q.y<.110){float k=0.;for(int i=0;i<4;i++){float n=float(i);vec2 e=q-vec2(.011*sin(t*.4+n*2.),.018+.078*sin(t*(.22+.05*n)+n*1.9));k+=(.00020-.00003*n)/max(dot(e,e),.00001);}
      k+=.00035/max(pow(q.y+.082,2.),.00001);v=mix(vec3(.42,.08,.55),RZ,smoothstep(.92,1.08,k));v=mix(v,OR,smoothstep(2.2,2.5,k));v=mix(v,CR,(1.-ed(sg(q,vec2(-.032,-.045),vec2(-.019,.060))-.0028))*.85);}
    v=mix(v,PA,1.-ed(min(abs(q.y+.075),abs(q.y-.110))-.003));c=mix(c,v,1.-ed(f));}
  return c;
}
// jaren 70: de ringen van de plaat rollen uit tot golvende banen; discobal, rolschaats, microfoon en glamsterren
vec3 band(float n){return n<1.?vec3(.965,.690,.05):n<2.?vec3(.937,.490,.055):n<3.?vec3(.86,.29,.09):n<4.?vec3(.60,.27,.14):vec3(.99,.95,.82);}
float ster5v(vec2 p,float r){const vec2 k1=vec2(.809017,-.587785),k2=vec2(-.809017,-.587785);p.x=abs(p.x);p-=2.*max(dot(k1,p),0.)*k1;p-=2.*max(dot(k2,p),0.)*k2;p.x=abs(p.x);p.y-=r;
  vec2 ba=.52*vec2(-k1.y,k1.x)-vec2(0.,1.);float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);}
float laars(vec2 p){float s=dk(p-vec2(-.040,.048),vec2(.030,.058))-.012,v=dk(p-vec2(.010,-.030),vec2(.078,.018))-.020,k=.030,h=max(k-abs(s-v),0.)/k;return min(s,v)-h*h*k*.25;}
float wielen(vec2 p){return min(min(length(p-vec2(-.052,-.104)),length(p-vec2(.066,-.104)))-.026,min(dk(p-vec2(.008,-.070),vec2(.092,.007))-.002,length(p-vec2(.108,-.080))-.014));}
float micro(vec2 p){float y=clamp((p.y+.150)/.150,0.,1.);return min(length(p-vec2(0.,.036))-.040,max(abs(p.x)-mix(.012,.025,y),abs(p.y+.075)-.075));}
vec3 z70(vec2 p){
  const vec3 BR=vec3(.110,.055,.035),CR=vec3(.99,.95,.82),GE=vec3(.965,.690,.05),OR=vec3(.937,.490,.055),RO=vec3(.86,.29,.09),TE=vec3(.31,.70,.635);
  vec2 q=p-P,v,m,s=vec2(.009,-.011);float f,ln=.006,a=atan(q.y,q.x),lq=length(q);
  // draaiende zonnestralen achter de banen
  float ray=ed((abs(fract(a*2.54648+t*.07)-.5)-.25)*.39*lq);vec3 bg=mix(BR,BR*1.85,ray*(1.-.6*smoothstep(.10,.40,p.x)));
  // de banen golven en er loopt licht doorheen
  float golf=(.012*sin(q.x*7.-t*1.5)-.032)*smoothstep(.02,.5,q.x);bool vl=q.x>0.&&-q.y+golf>.305;
  float d=vl?-q.y+golf:lq,w=.052+.003*sin(t*.8)+l*.008,e=(d-.305)/w,n=floor(e);
  vec3 c=bg;if(d<.305)c=bg*.72;else if(n<5.)c=mix(n<4.?band(n+1.):bg,band(n),smoothstep(0.,px*2.,(n+1.)*w+.305-d));
  if(d<.305)c+=.016*step(.5,fract(d*70.));
  if(d>.305&&n<5.){float L=vl?q.x:-(6.28318-mod(a+1.5708,6.28318))*.45,x=fract(L*.75-t*.28-n*.17);c=mix(c,min(c*1.12+.045,vec3(1.)),smoothstep(0.,.30,x)*(1.-smoothstep(.30,.33,x)));}
  // lichtvlekken van de discobal
  v=rot(.30)*(p-vec2(-.76,.30));v=v*vec2(5.2,6.5)+vec2(t*.42,sin(t*.2)*.5);vec2 ce=floor(v);float hh=h1(ce+4.);
  c+=vec3(1.,.86,.52)*(1.-smoothstep(.10+.10*hh,.13+.10*hh,length((fract(v)-.5)*vec2(1.,1.35))))*step(.35,hh)*(.13+l*.22)*(1.-.72*smoothstep(.10,.25,p.x));
  // sterren met banen
  #define GS(mm,r,z) m=mm;if(bij(p,m,(r)*1.25+.02)){float R=(r)*(1.+.06*sin(t*1.7+z)+l*.18);v=rot(sin(t*.6+z)*.22)*(p-m);c=mix(c,BR*.55,1.-ed(ster5v(v-s,R)-ln));f=ster5v(v,R);c=mix(c,BR*.8,1.-ed(f-ln));c=mix(c,RO,1.-ed(f));c=mix(c,OR,1.-ed(f+.10*R));c=mix(c,GE,1.-ed(f+.20*R));c=mix(c,CR,1.-ed(f+.30*R));}
  GS(vec2(.105,.385),.092,0.)
  GS(vec2(-.832,-.070),.052,1.)
  GS(vec2(-.520,.452),.044,2.)
  GS(vec2(.838,.424),.052,3.)
  GS(vec2(.752,.462),.024,4.)
  // discobal
  m=vec2(-.758+.006*sin(t*.7),.300);if(p.x<-.60&&p.y>.14){v=p-m;c=mix(c,BR*.6,1.-ed(length(v-s*1.4)-.130));if(v.y>0.)c=mix(c,BR*.6,1.-ed(abs(v.x)-.0045));
    f=length(v)-.128;c=mix(c,BR*.6,1.-ed(f-ln));
    if(f<px*2.){vec2 g=v/.128;float z=sqrt(max(0.,1.-dot(g,g))),lat=asin(clamp(g.y,-1.,1.)),ry=floor(lat*5.4),rc=cos((ry+.5)/5.4),nn=floor(4.+15.*rc),lo=(atan(g.x,z)+t*.35)/6.28318*nn*1.6;
      float hs=h1(vec2(floor(lo),ry+20.)),fl=pow(.5+.5*sin(t*2.2+hs*40.),6.);vec3 k=hs<.30?GE:hs<.52?OR:hs<.68?RO:hs<.88?CR:TE;
      k*=.42+.62*clamp(dot(vec3(g,z),vec3(-.45,.60,.66)),0.,1.)+.10*hs;k=mix(k,vec3(1.,.98,.90),fl*.75*step(.45,hs));
      vec2 r2=abs(vec2(fract(lo),fract(lat*5.4))-.5);k=mix(k,BR*.9,smoothstep(.39,.45,max(r2.x*mix(1.,.93,z),r2.y)));c=mix(c,k,1.-ed(f));}
    c=mix(c,OR,(1.-ed(dk(v-vec2(0.,.134),vec2(.017,.009))-.002)));
    for(int i=0;i<2;i++){float n2=float(i),k=pow(max(0.,sin(t*1.1+n2*2.4)),4.);v=p-m-(n2<.5?vec2(-.052,.055):vec2(.050,-.012));c=mix(c,vec3(1.,.99,.93),1.-ed(ster(v,.052*k+.0001)));}}
  // rolschaats
  m=vec2(-.690+.014*sin(t*.9),-.345);if(bij(p,m,.21)){v=rot(-.10+.07*sin(t*.9+.8))*(p-m)/1.12;f=min(laars(v),wielen(v));c=mix(c,BR*.55,1.-ed(min(laars(v-s),wielen(v-s))-ln));c=mix(c,BR*.8,1.-ed(f-ln));
    f=wielen(v);c=mix(c,GE,1.-ed(f));f=laars(v);vec3 k=CR;float u=(v.y-.020+v.x*.35)/.020;if(u>0.&&u<3.)k=mix(mix(mix(CR,GE,smoothstep(0.,.1,u)),OR,smoothstep(.95,1.05,u)),mix(RO,CR,smoothstep(2.9,3.,u)),smoothstep(1.95,2.05,u));k=mix(k,TE,1.-ed(length(v-vec2(.095,-.036))-.034));
    for(int i=0;i<4;i++){float n=float(i);k=mix(k,BR,1.-ed(sg(v,vec2(-.004+n*.017,.004-n*.0045),vec2(.004+n*.017,-.014-n*.0045))-.0026));}k=mix(k,BR,1.-ed(abs(v.y-.094)-.0022));c=mix(c,BR*.8,1.-ed(f-ln*.8));c=mix(c,k,1.-ed(f));
    for(int i=0;i<2;i++){vec2 g=v-(i==0?vec2(-.052,-.104):vec2(.066,-.104));f=length(g);c=mix(c,BR*.8,1.-ed(f-.026-ln*.8));c=mix(c,RO,1.-ed(f-.026));c=mix(c,CR,1.-ed(f-.012));g=rot(-t*2.4)*g;c=mix(c,CR,(1.-ed(abs(g.x)-.0028))*(1.-ed(f-.022)));c=mix(c,BR,1.-ed(f-.0045));}}
  // microfoon
  m=vec2(.055,-.372);if(bij(p,m,.21)){v=rot(-.75+.08*sin(t*1.2))*(p-m)/1.05;c=mix(c,BR*.55,1.-ed(micro(v-s)-ln));f=micro(v);c=mix(c,BR*.8,1.-ed(f-ln));
    vec3 k=v.y>-.004?CR*.94:BR*2.1;if(v.y>-.004){vec2 g=abs(fract(rot(.785)*v*70.)-.5);k=mix(k,BR*2.4,smoothstep(.30,.40,max(g.x,g.y)));}k=mix(k,GE,1.-ed(abs(v.y+.010)-.010));k=mix(k,OR,1.-ed(dk(v-vec2(0.,-.052),vec2(.005,.010))-.002));c=mix(c,k,1.-ed(f));}
  return c*vouw(p,.55)*(.965+.05*h1(p*900.+floor(t*12.)));
}
// jaren 90: fotokopie en gescheurd papier; knipsels die als stop-motion verspringen
vec3 z90(vec2 p){
  float fr=floor(t*6.);vec3 c=vec3(.080,.084,.056);
  vec2 q=rot(.785)*p*88.,m=p-P;float dp=length(m)+.012*(ns(p*7.)-.5),ga=atan(m.y,m.x);
  float gl=pow(abs(cos(ga-t*.12)),5.),ri=(.5+.5*sin(dp*105.-t*2.2-l*5.))*step(.13,dp)*(1.-smoothstep(.45,.56,dp));
  float vv=fb(p*1.9+vec2(4.,t*.03))*.55+ri*(.18+gl*.55);
  c=mix(c,vec3(.185,.195,.130),1.-smoothstep(.0,.09,length(fract(q)-.5)-(vv-.30)*.72));
  vec2 u=rot(-.10)*p;float ru=(ns(u*vec2(46.,46.))-.5)*.013+(ns(u*12.)-.5)*.034;
  float ts=max(u.y+.06+ru,u.x-.16+ru*1.3),t2=max(-(u.y-.33)+ru,u.x+.50+ru);
  vec3 geel=vec3(.847,1.,.165);geel*=.90+.10*step(.45,ns(p*230.+fr));geel=mix(geel,vec3(.10,.11,.05),(1.-smoothstep(.0,.1,length(fract(rot(.5)*p*60.)-.5)-((1.-smoothstep(.45,.56,dp))*(.34+.46*ri-.55*gl)+smoothstep(.45,.56,dp)*(fb(p*2.6+9.)-.52))*1.05)));
  c=mix(c,vec3(.0),(1.-smoothstep(0.,.03,ts-.006))*.6);
  c=mix(c,vec3(.95,.94,.90),1.-ed(ts-.012+ru*.5));c=mix(c,geel,1.-ed(ts));
  c=mix(c,vec3(.95,.94,.90),1.-ed(t2-.010+ru*.5));c=mix(c,vec3(1.,.45,.12),1.-ed(t2));
  // knipsels: witte scheurrand, schaduw, en drie keer per seconde een tikje verschoven
  const vec3 IN=vec3(.065,.068,.050),WI=vec3(.95,.94,.90),LM=vec3(.847,1.,.165),OJ=vec3(1.,.45,.12),TU=vec3(.385,.83,.73),LL=vec3(.89,.71,1.);
  float f3=floor(t*3.),rs=(ns(p*70.)-.5)*.010,f;vec2 v,g,mm;vec3 k9;
  #define PL(mx,ho,z) mm=mx+(vec2(h1(vec2(f3,z)),h1(vec2(f3,z+5.)))-.5)*.0065;v=rot(ho+(h1(vec2(f3,z+9.))-.5)*.055)*(p-mm)/(1.+l*.05);
  #define KN(ff,sch) c=mix(c,vec3(0.),(1.-smoothstep(0.,.022,(sch)-.010))*.6);c=mix(c,WI,1.-ed((ff)-.012-rs));
  #define SPIK(x) (1.-smoothstep(0.,.14,length(fract(rot(.6)*p*74.)-.5)-(x)))
  // smeltende smiley
  if(bij(p,vec2(-.752,.300),.26)){PL(vec2(-.752,.325),.12,1.)
    #define SMI(u) min(min(length(u)-.108,sg(u,vec2(-.060,-.05),vec2(-.060,-.128-.016*sin(t*.7)))-.017),min(sg(u,vec2(.010,-.05),vec2(.010,-.155-.022*sin(t*.5+2.)))-.020,sg(u,vec2(.066,-.04),vec2(.066,-.112-.014*sin(t*.9+4.)))-.014))
    f=SMI(v);KN(f,SMI(v-vec2(.010,-.014)))k9=mix(LM,IN,SPIK(.60*smoothstep(-.02,.15,v.x-max(v.y,-.075)-.02)*smoothstep(-.125,-.085,v.y)));
    k9=mix(k9,IN,1.-ed(length((v-vec2(-.034,.030))*vec2(1.65,1.))-.026));k9=mix(k9,IN,1.-ed(length((v-vec2(.036,.030))*vec2(1.65,1.))-.026));
    k9=mix(k9,IN,1.-ed(max(abs(length(v-vec2(0.,.010))-.066)-.0068,v.y+.012)));k9=mix(k9,IN,1.-ed(min(sg(v,vec2(-.074,-.006),vec2(-.054,-.016)),sg(v,vec2(.074,-.006),vec2(.054,-.016)))-.0052));
    k9=mix(k9,IN,1.-ed(abs(f+.006)-.0045));c=mix(c,k9,1.-ed(f));}
  // cassette met draaiende spoelen
  if(bij(p,vec2(-.655,-.372),.24)){PL(vec2(-.655,-.372),-.13,2.)v/=1.10;f=dk(v,vec2(.142,.086))-.010;KN(f,dk(v-vec2(.010,-.014),vec2(.142,.086))-.010)k9=IN*1.6;
    float e=dk(v-vec2(0.,.014),vec2(.122,.054))-.006;vec3 et=v.y>.036?WI:v.y>.028?IN:OJ;et=mix(et,IN,(1.-ed(abs(fract((v.y-.036)*62.)-.5)/62.-.0011))*step(.040,v.y)*step(abs(v.x),.100));et=mix(et,LM,step(abs(v.y+.036),.006));k9=mix(k9,et,1.-ed(e));
    e=dk(v-vec2(0.,-.004),vec2(.066,.014))-.014;k9=mix(k9,IN,1.-ed(e));k9=mix(k9,vec3(.30,.20,.13),(1.-ed(min(length(v-vec2(-.052,-.004))-.036,length(v-vec2(.052,-.004))-.026)))*(1.-ed(e+.004)));
    for(int i=0;i<2;i++){g=v-vec2(i==0?-.052:.052,-.004);float dg=length(g);g=rot(t*1.7)*g;float an=atan(g.y,g.x);k9=mix(k9,WI,1.-ed(dg-.0195));k9=mix(k9,IN,1.-ed(dg-.0135+.0045*step(.35,sin(an*6.))));}
    k9=mix(k9,IN*3.2,1.-ed(max(abs(v.x)-.088+(v.y+.060)*.4,abs(v.y+.080)-.015)));k9=mix(k9,IN,1.-ed(min(length(v-vec2(-.050,-.080)),length(v-vec2(.050,-.080)))-.0055));
    g=abs(v)-vec2(.139,.083);k9=mix(k9,WI*.7,1.-ed(length(g)-.0045));c=mix(c,k9,1.-ed(f));}
  // het oog kijkt rond en knippert
  if(bij(p,vec2(.050,.365),.21)){PL(vec2(.050,.365),.09,3.)v/=.90;f=dk(v,vec2(.140,.082))+(ns(v*26.)-.5)*.016;KN(f,dk(v-vec2(.010,-.014),vec2(.140,.082)))k9=mix(LL,IN,SPIK(.50*smoothstep(.05,.17,length(v))));
    float lid=smoothstep(.90,.96,sin(t*.9+1.))*.105,bo=length(v-vec2(0.,-.074+lid*.0))-.130,on=length(v-vec2(0.,.074))-.130,al=max(bo,on);k9=mix(k9,IN,1.-ed(al-.010));
    vec3 oo=WI;g=v-vec2(.030*sin(floor(t*.8)*2.4),.007*cos(floor(t*.8)*1.7));float dg=length(g);oo=mix(oo,IN,1.-ed(dg-.047));oo=mix(oo,mix(LM,IN,step(.55,ns(vec2(atan(g.y,g.x)*7.,2.)))*step(.026,dg)*.75),1.-ed(dg-.041));oo=mix(oo,IN,1.-ed(dg-.021-l*.012));oo=mix(oo,WI,1.-ed(length(g-vec2(-.013,.014))-.0075));
    if(v.y>.056-lid)oo=mix(LL*.62,IN,step(v.y,.062-lid));k9=mix(k9,oo,1.-ed(al));
    for(int i=0;i<5;i++){float n=float(i)-2.;g=vec2(n*.034,.056-n*n*.0072);k9=mix(k9,IN,1.-ed(sg(v,g,g+vec2(n*.007,.020))-.0034));}c=mix(c,k9,1.-ed(f));}
  // cd
  if(bij(p,vec2(.772,-.375),.15)){PL(vec2(.772,-.375),0.,4.)f=length(v)-.094;KN(f,length(v-vec2(.008,-.011))-.094)float an=atan(v.y,v.x)-t*.45,dg=length(v);k9=vec3(.78,.79,.76);
    k9=mix(k9,TU,smoothstep(.55,.62,sin(an*2.)));k9=mix(k9,LL,smoothstep(.55,.62,sin(an*2.+1.15)));k9=mix(k9,LM,smoothstep(.84,.88,sin(an*2.+.58)));k9=mix(k9,WI,smoothstep(.90,.93,sin(an*2.-1.3)));k9=mix(k9,IN,SPIK(.24)*.5);
    k9=mix(k9,WI,1.-ed(dg-.034));k9=mix(k9,IN,1.-ed(abs(dg-.034)-.002));k9=mix(k9,IN,1.-ed(dg-.014));k9=mix(k9,IN,1.-ed(abs(dg-.091)-.002));c=mix(c,k9,1.-ed(f));}
  // streepjescode en sterretje
  if(bij(p,vec2(.045,-.405),.15)){PL(vec2(.045,-.405),.20,5.)f=dk(v,vec2(.088,.050));KN(f,dk(v-vec2(.008,-.011),vec2(.088,.050)))float b9=step(.48,h1(vec2(floor(v.x*250.),3.)))*step(abs(v.x),.076)*step(-.028,v.y)*step(v.y,.042),cy=step(.42,h1(floor(v*vec2(150.,190.))))*step(abs(v.y+.040),.007)*step(abs(v.x),.066)*step(.3,fract(v.x*30.));c=mix(c,mix(WI,IN,max(b9,cy)),1.-ed(f));}
  if(bij(p,vec2(.822,.432),.12)){PL(vec2(.822,.432),t*.12,6.)
    #define AST(u) (min(sg(u,vec2(0.,-.040),vec2(0.,.040)),min(sg(u,vec2(-.035,-.020),vec2(.035,.020)),sg(u,vec2(-.035,.020),vec2(.035,-.020))))-.0125)
    f=AST(v);KN(f,AST(v-vec2(.006,-.009)))c=mix(c,OJ,1.-ed(f));}
  // plakband
  #define TAPE(mx,ho,hb) if(bij(p,mx,.13)){v=rot(ho)*(p-mx);f=max(abs(v.y)-.019,abs(v.x)-hb-.004*(abs(fract(v.y*110.)-.5)*2.));c=mix(c,c*.6,1.-smoothstep(0.,.010,f));c=mix(c,vec3(.60,.61,.57)*(.86+.22*ns(v*vec2(14.,260.))),(1.-ed(f))*.94);}
  TAPE(vec2(-.700,.452),-.55,.062)
  TAPE(vec2(.050,.446),.12,.054)
  TAPE(vec2(-.822,-.300),.80,.055)
  c*=vouw(p*1.1,1.15);c+=(h1(p*700.+fr)-.5)*.055;c+=step(.9965,h1(vec2(floor(p.x*420.),fr)))*.09;
  return c;
}
// jaren 50: atoomtijd. De plaat is de kern, elektronen draaien eromheen; boemerangs en sterren in jukeboxkleuren
float arm(vec2 p,vec2 b,float w){float h=clamp(dot(p,b)/dot(b,b),0.,1.);return length(p-b*h)-w*mix(1.,.50,h);}
float boem(vec2 p,float R,float w,float A){vec2 b=vec2(sin(A*.80),-cos(A*.80))*R;p.x=abs(p.x);float a1=arm(p,b,w),a2=arm(p,vec2(-b.x,b.y),w),k=w*1.1,h=max(k-abs(a1-a2),0.)/k;return min(a1,a2)-h*h*k*.25;}
float straal(vec2 p,float r){float a=atan(p.y,p.x),s=.7854,i=floor(a/s+.5);p=rot(i*s)*p;float L=mod(i,2.)<.5?r:r*.58;
  return min(max(abs(p.y)-.075*r*(1.-p.x/L),p.x-L)*.95,length(p-vec2(L,0.))-(mod(i,2.)<.5?.085:.055)*r);}
float baan(vec2 q,vec2 ab){float k=length(q/ab);return k*(k-1.)/max(length(q/(ab*ab)),.001);}
vec3 z50(vec2 p){
  const vec3 PET=vec3(.040,.205,.230),CR=vec3(.99,.94,.81),RO=vec3(.90,.27,.21),MO=vec3(.96,.71,.21),MI=vec3(.40,.82,.76),DK=vec3(.020,.085,.100);
  vec3 c=PET;vec2 q,s=vec2(.011,-.013);float f;
  // formica: kleine boemerangs, toon op toon
  vec2 g=p*5.2+vec2(t*.02,0.),ce=floor(g);q=rot(h1(ce)*6.28)*(fract(g)-.5-(vec2(h1(ce+3.),h1(ce+7.))-.5)*.28);
  f=abs(boem(q,.19,.050,1.05))-.011;c=mix(c,PET*1.42,1.-smoothstep(-px*5.,px*5.,f));
  // grote vormen achter de plaat
  q=rot(-.62)*(p-vec2(-.70,.40));f=boem(q,.42,.105,1.15);c=mix(c,DK,1.-ed(boem(q-s,.42,.105,1.15)));c=mix(c,RO,1.-ed(f));
  q=rot(2.35)*(p-vec2(-.66,-.41));c=mix(c,DK,1.-ed(boem(q+s,.44,.110,1.10)));c=mix(c,MO,1.-ed(boem(q,.44,.110,1.10)));
  q=rot(3.75)*(p-vec2(.055,-.375));c=mix(c,DK,1.-ed(boem(q+s,.30,.078,1.05)));c=mix(c,MI,1.-ed(boem(q,.30,.078,1.05)));
  // de plaat
  q=p-P;float d=length(q),R=.468+l*.010;
  c=mix(c,DK,1.-ed(length(q-s*1.4)-R));vec3 v=CR;vec2 m=rot(-t*.05)*q;float a=atan(m.y,m.x)/6.28318*28.,fa=fract(a)-.5;
  f=abs(fa)*.095+abs(d-.428)*.9-.0245;v=mix(v,mod(floor(a),2.)<.5?RO:MI*.86,1.-ed(f));
  if(d<.392)v=RO;if(d<.378)v=mix(vec3(.055,.050,.060),vec3(.13,.12,.13),step(.5,fract(d*46.)));
  v=mix(v,DK,1.-ed(abs(d-.392)-.0022));c=mix(c,v,1.-ed(d-R));
  // drie banen met elektronen
  for(int i=0;i<3;i++){float n=float(i);q=rot(n*1.0472+.52+t*.015)*(p-P);vec2 ab=vec2(.578,.235)*(1.+l*.02);
    f=abs(baan(q,ab));c=mix(c,DK,1.-ed(f-.0075));c=mix(c,CR,1.-ed(f-.0040));
    float h=t*(.55+.13*n)+n*2.1;vec2 e=vec2(cos(h),sin(h))*ab;f=length(q-e);vec3 k=n<.5?RO:n<1.5?MO:MI;
    c=mix(c,DK,1.-ed(f-.031));c=mix(c,k,1.-ed(f-.025));c=mix(c,CR,1.-ed(length(q-e-rot(n*1.0472+.52+t*.015)*vec2(-.008,.009))-.0055));}
  // sterren en losse vormen langs de rand
  #define S5(m,r,w,k) if(bij(p,m,.16)){q=rot(sin(t*.4+w)*.22)*(p-m);f=straal(q,(r)*(1.+.10*sin(t*1.5+w)+l*.25));c=mix(c,DK,1.-ed(straal(q-s*.45,(r)*(1.+.10*sin(t*1.5+w)+l*.25))));c=mix(c,k,1.-ed(f));}
  S5(vec2(.815,.425),.075,0.,CR) S5(vec2(.40,.455),.044,2.,MO) S5(vec2(.845,-.335),.052,4.,MI) S5(vec2(.40,-.432),.062,1.,CR)
  if(bij(p,vec2(.625,.462),.16)){q=rot(.3+sin(t*.5)*.15)*(p-vec2(.625,.462));c=mix(c,DK,1.-ed(boem(q-s*.7,.075,.021,1.1)));c=mix(c,RO,1.-ed(boem(q,.075,.021,1.1)));}
  if(bij(p,vec2(.64,-.44),.16)){q=rot(-.35+sin(t*.45+2.)*.15)*(p-vec2(.64,-.44));c=mix(c,DK,1.-ed(boem(q-s*.7,.095,.026,1.1)));c=mix(c,MO,1.-ed(boem(q,.095,.026,1.1)));}
  return c*vouw(p*1.2,.55)*(.97+.05*h1(p*800.+floor(t*8.)));
}
// vierpuntige ster en hart met een ronde rand, zodat het chroom bol staat
float ster20(vec2 p,float r){p=abs(p)/r;float k=pow(pow(p.x+.02,.62)+pow(p.y+.02,.62),1.613);return max((k-1.)*.42,max(p.x,p.y)-.97)*r;}
float hart20(vec2 p,float r){return hart(p,r*.84)-r*.10;}
// jaren 10: internet. De plaat draait in een meme in een videospeler; plaatjes en tekst komen uit één vel (textures/internet.svg)
// m: midden, h: halve maat, w: draaiing, vak: x, y, breedte, hoogte in het vel (0 tot 1, van linksboven)
vec4 plak(vec2 p,vec2 m,vec2 h,float w,vec4 vak){vec2 u=rot(w)*(p-m)/h*.5+.5,b=step(abs(u-.5),vec2(.5));u=clamp(u,.004,.996);return texture2D(vel,vec2(vak.x+u.x*vak.z,1.-vak.y-(1.-u.y)*vak.w))*b.x*b.y;}
#define PK(m,h,w,vak,al) k=plak(p,m,h,w,vak)*(al);c=c*(1.-k.a)+k.rgb;
vec3 z10(vec2 p){
  const vec3 DO=vec3(.047,.086,.133),B1=vec3(.13,.62,1.),B2=vec3(.05,.44,.86),RD=vec3(1.,.20,.24),WI=vec3(1.);
  vec2 q=p-P,v,e;vec4 k;vec3 c=DO;float f,d,a;
  // rechts: chatbehang met vage krabbels
  v=rot(.35)*p*8.5;e=floor(v);a=h1(e+6.);v=rot(a*6.28)*(fract(v)-.5)/8.5;
  f=a<.25?abs(hart(v,.030))-.0016:a<.45?abs(length(v)-.024)-.0016:a<.65?abs(drieh(v,.026))-.0016:a<.82?min(abs(dk(v,vec2(.026,.016))-.004)-.0016,length(v)-.004):min(min(abs(v.x+.008),abs(v.x-.008)),min(abs(v.y+.008),abs(v.y-.008)))-.0015;if(a>=.82)f=max(f,max(abs(v.x),abs(v.y))-.026);
  c=mix(c,DO*1.75,1.-ed(f));
  // links: het venster met de bekende draaiende meme-achtergrond
  float ra=p.x-.190;c*=1.-.55*(1.-smoothstep(0.,.045,ra))*step(0.,ra);
  if(ra<px){a=atan(q.y,q.x);d=length(q);f=(abs(fract(a*1.27324+t*.045)-.5)-.25)*.785*d;vec3 m=mix(B1,B2,ed(f));m=mix(m,WI,.30*exp(-d*3.2)+l*.10);
    vec2 g=rot(.785)*p*62.;m=mix(m,B2*.80,(1.-smoothstep(0.,.12,length(fract(g)-.5)-.44*smoothstep(.45,.95,d)))*.55);
    // balk van de videospeler
    m*=1.-.72*smoothstep(-.36,-.47,p.y);float vb=fract(t/75.+.31),xx=(p.x+.862)/1.024,by=p.y+.424;
    if(abs(by)<.02){float ln=max(abs(by)-.0042,abs(xx-.5)*1.024-.512);m=mix(m,vec3(.62,.66,.72),(1.-ed(ln))*.8);m=mix(m,vec3(.86),(1.-ed(ln))*step(xx,vb+.12)*.7);m=mix(m,RD,(1.-ed(ln))*step(xx,vb));m=mix(m,RD,1.-ed(length(vec2((xx-vb)*1.024,by))-.0115-l*.004));}
    c=mix(c,m,1.-ed(ra));c=mix(c,vec3(.02,.04,.07),1.-ed(abs(ra)-.0025));}
  PK(vec2(-.625,-.461),vec2(.240,.030),0.,vec4(0.,.8125,.5,.0625),1.)
  PK(vec2(.052,-.461),vec2(.120,.030),0.,vec4(.5,.8125,.25,.0625),1.)
  // bijschrift
  PK(vec2(-.352,.463),vec2(.380,.0356),0.,vec4(0.,.5,1.,.09375),1.)
  PK(vec2(-.318,-.318),vec2(.380,.0356),0.,vec4(0.,.59375,1.,.09375),1.)
  // reacties zweven omhoog, links en rechts van de plaat
  for(int i=0;i<9;i++){float n=float(i),li=step(5.5,n),u=t*mix(.090,.110,li)+(n-6.*li)*mix(.16667,.33333,li),kk=floor(u),ph=fract(u),ha=h1(vec2(kk,n)),hb=h1(vec2(kk+5.,n));
    vec2 m=vec2(mix(.105+.040*(ha-.5)*2.,-.845+.02*(ha-.5),li)+.014*sin(ph*11.+n*2.),mix(-.40+.70*ph,-.14+.26*ph,li));float r=(.030+.017*hb)*(smoothstep(0.,.10,ph)+.25*smoothstep(.10,.05,abs(ph-.10)))*(1.+l*.25)*mix(1.,.8,li);
    vec4 vk=ha<.22?vec4(.5,0.,.25,.25):ha<.42?vec4(.75,0.,.25,.25):ha<.55?vec4(.75,.25,.25,.25):ha<.68?vec4(.5,.25,.25,.25):ha<.86?vec4(.375,.125,.125,.125):vec4(.25,.125,.125,.125);
    PK(m,vec2(max(r,.0001)),sin(ph*9.+n)*.28,vk,smoothstep(1.,.80,ph))}
  // kat; de zonnebril zakt, blijft zitten en gaat weer omhoog
  float kn=.014*abs(sin(t*2.6))+l*.02,cy=mod(t,9.),zb=.34*(1.-smoothstep(.6,3.0,cy))+.34*smoothstep(8.2,9.,cy);v=vec2(-.758,.292+kn);
  PK(v,vec2(.130),.10,vec4(0.,0.,.25,.25),1.)
  PK(v+vec2(-.001,.0075+floor(zb*42.)/42.),vec2(.130,.065),.10,vec4(.25,0.,.25,.125),1.)
  // melding, hashtag, chat
  f=smoothstep(0.,.05,fract(t/7.))*(1.-smoothstep(.97,1.,fract(t/7.)));PK(vec2(-.708,-.300),vec2(.176,.088)*(.90+.10*f+.05*sin(f*3.14159)),-.07+.01*sin(t*.8),vec4(0.,.25,.5,.25),1.)
  PK(vec2(.090,.372),vec2(.144,.036)*(1.+.04*sin(t*2.)+l*.12),.10,vec4(0.,.6875,.5,.125),1.)
  PK(vec2(.790,.446+.004*sin(t*1.3)),vec2(.087,.029),-.05,vec4(.5,.6875,.375,.125),1.)
  // iemand is aan het typen
  v=p-vec2(.800,-.292-.003*sin(t*1.1));f=min(dk(v,vec2(.036,.004))-.024,d3(v,vec2(.030,-.014),vec2(.058,-.034),vec2(.050,.0)));c=mix(c,vec3(.03,.05,.08),1.-ed(f-.0045));c=mix(c,WI,1.-ed(f));
  for(int i=0;i<3;i++){float n=float(i),b=pow(max(0.,sin(t*4.-n*.8)),2.);c=mix(c,mix(vec3(.60,.66,.74),B2,b),1.-ed(length(v-vec2((n-1.)*.023,b*.007))-.0075));}
  // muis
  PK(vec2(.420+.100*sin(t*.37),-.290+.030*sin(t*.61+1.)),vec2(.030)*(1.-.18*step(.93,fract(t*.23))),0.,vec4(.875,.6875,.125,.125),1.)
  return c+(h1(p*700.)-.5)*.012;
}
// jaren 20: vloeibaar chroom op een korrelige gloed
vec3 chroom(vec3 n){float b=n.y+.22*n.x+.10*sin(n.x*5.+t*.5);
  vec3 c=mix(mix(vec3(.07,.05,.17),vec3(.98,.70,.88),smoothstep(0.,.95,-b)),mix(vec3(.97,.98,1.),vec3(.36,.44,.86),smoothstep(0.,.85,b)),smoothstep(-.045,.045,b));
  return mix(c,vec3(1.),smoothstep(.80,.97,b)*.9);}
vec3 bol3(vec2 g,float u){return normalize(vec3(normalize(g+1e-6)*u,sqrt(max(0.,1.-u*u))+.04));}
vec3 z20(vec2 p){
  const vec3 DO=vec3(.050,.040,.100),VU=vec3(1.,.43,.20),RO=vec3(1.,.30,.66),IJ=vec3(.42,.62,1.),LI=vec3(.80,.68,1.);
  vec2 q=p-P,v,g,m;float d=length(q),a=atan(q.y,q.x),w=fb(p*1.6+vec2(t*.05,3.)),f,u;
  float s1=.5+.5*sin(d*10.-t*.45+w*5.),s2=.5+.5*sin(d*6.5+t*.25-w*6.+2.);
  vec3 c=mix(mix(VU,RO,smoothstep(.15,.75,s1)),mix(IJ,LI,s1),smoothstep(.45,.95,s2));
  c=mix(c,DO,smoothstep(-.03,.24,p.x+.05*sin(p.y*5.+t*.3)));c+=(h1(p*640.)-.5)*.13*(1.-.6*smoothstep(0.,.25,p.x));
  // ring van chroom om de plaat
  float M=.424+.014*sin(a*3.+t*.5)+.010*sin(a*5.-t*.37),W=.046+.017*sin(a*4.+t*.6)+l*.012;f=abs(d-M)-W;
  c*=1.-.45*(1.-smoothstep(0.,.05,abs(length(q-vec2(.014,-.020))-M)-W));
  if(f<px*2.){u=clamp((d-M)/W,-1.,1.);c=mix(c,chroom(bol3(q*sign(u),abs(u))),1.-ed(f));}
  // losse stukken chroom
  #define CH(F,mm,r,z) m=mm;if(bij(p,m,(r)*1.45)){v=rot(sin(t*.5+z)*.16)*(p-m);f=F(v,r);c*=1.-.40*(1.-ed(F(v-vec2(.007,-.010),r)));if(f<px*2.){g=vec2(F(v+vec2(.003,0.),r)-F(v-vec2(.003,0.),r),F(v+vec2(0.,.003),r)-F(v-vec2(0.,.003),r));u=clamp(1.+f/((r)*.34),0.,1.);c=mix(c,chroom(bol3(g,u)),1.-ed(f));}}
  #define DRU(q,r) (length(q)-(r))
  CH(ster20,vec2(-.765,.365),.130,0.)
  CH(hart20,vec2(-.775,-.345),.135,1.)
  CH(ster20,vec2(-.600,-.420),.062,2.)
  CH(DRU,vec2(-.845,-.130),.026,3.)
  CH(DRU,vec2(-.815,-.075),.014,4.)
  CH(ster20,vec2(.105,.420),.072,5.)
  CH(hart20,vec2(.070,-.400),.075,6.)
  CH(DRU,vec2(-.050,-.440),.020,7.)
  CH(ster20,vec2(.842,.432),.052,8.)
  CH(DRU,vec2(.775,.462),.012,9.)
  CH(ster20,vec2(.815,-.385),.070,10.)
  CH(DRU,vec2(.735,-.440),.016,11.)
  return c;
}
void main(){
  // maat = hoogte van het 16:9-toneel, niet van het scherm: zo blijft alles op een hoger of breder scherm om de plaat heen staan
  float maat=min(r.y,r.x*.5625);px=1./maat;vec2 p=(gl_FragCoord.xy-.5*r)/maat;vec3 c;
  if(k<1.){ // wissel: de nieuwe wereld breekt open over de oude heen, met een gouden rand
    float d=length(p-(o-.5)*vec2(16./9.,1.));d+=(ns(p*9.)-.5)*.10+(ns(p*37.)-.5)*.03;float w=d-k*2.1+.05;if(w>.015)discard;
    c=mix(WERELD(p),vec3(1.,.77,.19),1.-ed(abs(w)-.013));if(w>0.)c=vec3(1.,.77,.19);
  }else c=WERELD(p);
  gl_FragColor=vec4(c+(h1(gl_FragCoord.xy)-.5)*.012,1.);}`;
  // Eén programma per decennium: samen in één shader kost elk beeld de rekentijd van alle werelden (scheelt de helft aan fps)
  const WERELD = ['nu', 'z60', 'z70', 'z80', 'z90', 'z00', 'z50', 'z10', 'z20'], vs = sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
  const progs = WERELD.map(w => { const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, '#define WERELD ' + w + '\n' + FRAG)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); return { pr }; });
  const pak = i => { // programma klaarzetten; de plekken van de uniforms zoeken we één keer op
    const q = progs[i]; gl.useProgram(q.pr);
    if (!q.u) { q.u = Object.fromEntries(['r', 'o', 't', 'l', 'k', 'g', 'A', 'B', 'C', 'beton', 'papier', 'vel'].map(n => [n, gl.getUniformLocation(q.pr, n)])); ['beton', 'papier', 'vel'].forEach((n, j) => gl.uniform1i(q.u[n], j)); }
    return q.u;
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  ['beton', 'papier-n'].forEach((naam, i) => {
    const tex = gl.createTexture(), im = new Image(), zet = () => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); };
    zet(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(naam === 'beton' ? [90, 90, 90] : [128, 128, 255]));
    im.onload = () => { zet(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
    im.src = '/textures/' + naam + '.jpg';
  });
  // plaatjesvel voor de jaren 10: tekeningen uit de svg, letters uit de lettertypen van de show
  const vel = document.createElement('canvas'), x = vel.getContext('2d'), blad = new Image(), vt = gl.createTexture(); vel.width = vel.height = 2048;
  const opVel = () => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, vt); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vel); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
  const zin = (s, px, py, font, kleur, rand) => { x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (rand) { x.strokeStyle = '#0b0a0d'; x.lineWidth = rand; x.strokeText(s, px, py); } x.fillStyle = kleur; x.fillText(s, px, py); };
  opVel();
  blad.onload = async () => {
    await Promise.all(['134px Anton', '900 90px Montserrat'].map(f => document.fonts.load(f))).catch(() => {});
    x.drawImage(blad, 0, 0, 2048, 2048);
    zin('1 KEER LUISTEREN', 1024, 1120, '134px Anton', '#fff', 24); zin('3 DAGEN IN JE HOOFD', 1024, 1312, '134px Anton', '#fff', 24);
    zin('Nog 1 kattenfilmpje kijken?', 512, 740, '800 58px Montserrat', '#10151d'); zin('Ja', 315, 896, '800 56px Montserrat', '#fff'); zin('Ook ja', 709, 896, '800 56px Montserrat', '#fff');
    zin('#YOLO', 512, 1540, '900 136px Montserrat', '#fff'); zin('LOL!!1!', 1410, 1512, '900 124px Montserrat', '#10151d');
    zin('1:23 / 4:13', 600, 1730, '700 64px Montserrat', '#fff'); zin('CC', 1232, 1730, '900 56px Montserrat', '#10151d');
    opVel();
  };
  blad.src = '/textures/internet.svg';
  let lv = 0;
  const size = () => { cv.width = innerWidth; cv.height = innerHeight; gl.viewport(0, 0, cv.width, cv.height); };
  addEventListener('resize', size); size();
  const teken = (i, k, t) => {
    const u = pak(i); gl.uniform2f(u.r, cv.width, cv.height); gl.uniform2f(u.o, cur.x, cur.y);
    gl.uniform3f(u.A, cur.m[0], cur.m[1], cur.m[2]); gl.uniform3f(u.B, cur.m[3], cur.m[4], cur.m[5]); gl.uniform3f(u.C, cur.m[6], cur.m[7], cur.m[8]);
    gl.uniform1f(u.k, k); gl.uniform1f(u.g, cur.g); gl.uniform1f(u.t, t); gl.uniform1f(u.l, lv); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  let warm = 0;
  gsap.ticker.add(t => {
    lv += (level() - lv) * .2;
    // de eerste beelden: elk programma alvast één pixel laten tekenen, dan hapert de eerste wissel niet
    if (warm < progs.length) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); teken(warm++, 1, t); gl.disable(gl.SCISSOR_TEST); }
    if (cur.k < 1) teken(cur.e0, 1, t);
    teken(cur.e1, cur.k, t);
  });
}
