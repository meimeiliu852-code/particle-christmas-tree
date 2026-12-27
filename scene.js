// World coordinates use the tree height as one unit. The same projection
// is used for GPU particles, flat artwork and the local photo carousel.
const TAU = Math.PI * 2, {sin,cos,pow,sqrt,abs,max,min} = Math
export const clamp = (n,l=0,h=1) => max(l,min(h,n))
export const ease = (a,b,t) => { const v=clamp((t-a)/(b-a));return v*v*(3-2*v) }
const lerp = (a,b,t)=>a+(b-a)*t
function rng(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export function layout(w,h) {
  const tall=w/h<=1.06
  const size=tall?min(w*1.04,h*(h<670?.49:.54)):min(h*(h<540?.645:.67),max(80,(h-(h<540?69:134))*.89),w*.56)
  const x=tall?w*.5:w*.623
  const y=tall ? h*(h<670?.51:.542) : h*(h<540?.465:.46)
  return {w,h,tall,size,x,y}
}
export function project(v,x,y,z) {
  const xx=x*cos(v.yaw)+z*sin(v.yaw), zz=z*cos(v.yaw)-x*sin(v.yaw)
  const yy=y*cos(v.pitch)-zz*sin(v.pitch), depth=zz*cos(v.pitch)+y*sin(v.pitch)
  const k=2.7/(2.7-depth)
  return [v.x+xx*k*v.size,v.y-yy*k*v.size,depth,k]
}
// The single S-shaped light that leads the build. The same formula is mirrored
// in the vertex shader so emitted particles start on the visible star trail.
function guidePoint(p) {
  const u=clamp(p), a=TAU*1.55*u-.3
  const taper=1-.88*ease(.80,1,u)
  const amp=(.40*(1-.84*u)+.075)*(1-.18*u)*taper
  return [amp*sin(a),-.545+1.085*u,.075*cos(a)*(1-.82*ease(.80,1,u))]
}
// Raise the lowest boughs to leave a clear view of the trunk and roots.
const branchY=y=>.49+(y-.49)*.89
const ground=-.538
const starRadius=.0477
// Each scallop hangs between two branch tips. Its lights open out in both
// directions from the lowest point, with a small delay between neighboring arcs.
function strand(tier,arc,u){
  const n=7-tier, t=(tier+.56)/5, a=(arc+u)*TAU/n+tier*1.84-.52
  const dip=sin(u*Math.PI), height=t-.061*dip*(1-t*.5)+.013*sin(a*2+3*tier)
  const radius=.392*pow(1-height,.91)+.009+.012*dip
  const cue=7.53+tier*.355+.27*(1+cos((arc+.5)*TAU/n+tier*1.84))+.54*abs(2*u-1)
  return [sin(a)*radius,branchY(-.45+.939*height),cos(a)*radius,cue]
}
function buildCloud(small) {
  const r=rng(24122026),g=()=>r()+r()+r()-1.5
  const cloud=[], colors={}
  const rgb = code => colors[code] ||= [0,2,4].map(i=>parseInt(code.slice(i,i+2),16)/255)
  // Each record packs position + size, color + brightness, star field + seed,
  // and growth cue, smoke radius, smoke angle, rendering style.
  function put(x,y,z,size,color,alpha,cue,kind=0) {
    if(kind===0)y=branchY(y)
    const rad=pow(r(),.66)*1.16+.02,angle=rad*5.4+Math.floor(r()*4)*TAU/4+g()*.46
    const q=r(),a=r()*TAU
    cloud.push(x,y,z,size,...rgb(color),alpha,
      rad*cos(angle),g()*(.13+rad*.15),rad*sin(angle),q,
      cue,sqrt(r())*.455,a,kind)
  }
  const needle=['075533','1d7451','0c5343','157059','166752','173e6a','0b6657','134165','33896f','156648','0c674d','156f68','1b7a80','1b557b','25806b']
  const ice=['8ed8c7','7bcbd5','eef7ff','b9d7ea','69c5a5','ffe1a6','c8f0e2','d6e0ec']
  const petal=['e25d60','ea7444','d38e32','d6475d','215791','357967']
  const choose=a=>a[Math.floor(r()*a.length)]
  // Overlapping whorls of curved boughs. Short side shoots carry needles,
  // with sparse highlights concentrated at the tips of each branch.
  for(let tier=0;tier<12;tier++){
    const t=tier/11,outer=.36*pow(1-t,.88)+.027
    const y0=-.463+t*.897
    const count=Math.floor(29-19*t)
    for(let j=0;j<count;j++){
      const a=(j+r()*.62)*TAU/count+tier*2.4
      const reach=outer*(.86+.16*r()), sag=(.14-.085*t)*(.76+.45*r())
      const turn=g()*.43, yend=y0+g()*(.048-.032*t)
      const accent=choose(needle), bright=choose(ice),lum=.64+.56*r()
      const needles=Math.floor((small?318:490)*(1.18-.62*t))
      for(let n=0;n<needles;n++){
        const u=pow(r(),.73), side=g()*(1-u*.86)
        const aa=a+turn*u+side*.38,rad=reach*u+g()*.022
        const yy=yend+sag*(pow(1-u,1.65)-.13*sin(u*3.5))+.026*abs(side)+g()*(.025-.017*t)
        const x=sin(aa)*rad,z=cos(aa)*rad
        const lit=r()<.055+.105*u
        put(x,yy,z,(.94+r()**3*2.27)*(1.07-.29*t),lit?bright:r()<.68?accent:choose(needle),
          (.32+.62*r())*(.52+.48*u)*lum,4.48+(.47+yy)*2.65+g()*.23)
      }
      if(r()<.57){
        const u=.77+r()*.22, aa=a+turn*u
        const x=sin(aa)*reach*u,z=cos(aa)*reach*u, yc=yend+sag*(1-u)**2+.018
        const hue=choose(petal)
        for(let b=0;b<(small?33:55);b++)
          put(x+g()*.032,yc+g()*.024,z+g()*.03,1.2+r()*2.6,hue,.85,4.72+(yc+.45)*2.65+g()*.2)
      }
    }
  }
  // Crystal edges delineate the tiers even at small screen sizes.
  for(let j=0;j<11;j++){
    const t=j/11, width=.36*pow(1-t,.88)+.027
    for(let i=0;i<(small?685:1180)*(1.3-t);i++){
      const a=r()*TAU, d=r(), amp=sin(18*a+j*3.8)
      const rad=width*(.97-.22*d+.04*amp)+g()*.012
      const y=-.463+t*.897+d*d*(.07-.04*t)+.011*amp+g()*.013
      put(sin(a)*rad,y,cos(a)*rad,.76+2*r()**3,
        r()<.13?'ffe0a6':choose(ice),.38+.48*r(),4.48+(.47+y)*2.65+g()*.16)
    }
  }
  // Ridged amber bark and spreading roots, in the same 3D space as the crown.
  const bark=['6f331f','b56d38','844026','c48a55','613024','e4ad71']
  for(let ridge=0;ridge<32;ridge++){
    const theta=ridge*TAU/32,hue=choose(bark)
    for(let i=0;i<(small?85:145);i++){
      const u=r(),a=theta+.08*sin(9*u+theta)+g()*.087
      const radius=.028+.013*(1-u)+.014*(1-u)**7+.003*cos(7*a)+.004*g()
      const y=ground+u*.229
      const edge=r()<.042
      put(radius*sin(a),y,radius*cos(a),.8+r()*1.55,edge?'ffdaa3':hue,
        (edge?.94:.38+r()*.28)*(1-ease(.61,1,u)),3.62+u*.74+g()*.17,4)
    }
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12,reach=.06+r()*.075
    for(let j=0;j<80;j++){
      const t=r(),d=.025+reach*t,b=a+.32*t+.12*g()
      put(d*sin(b),ground+.082*(1-t)**4+g()*.007,d*cos(b),.6+r()*1.35,
        choose(bark),.7*(1-t),3.63+t*.32,4)
    }
  }
  // Amber, gold and champagne points trace the ribbons.
  const ribbon=['ffce3b','ffb827','ffec9b','ffcf4a','ffc02b','ffb122','ffdf62']
  const bulbTones=['ffda61','ffbd21','ffe491','ffa820','ffca45']
  for(let tier=0;tier<5;tier++)for(let arc=0;arc<7-tier;arc++){
    const count=(small?430:660)*(1-tier*.112)
    for(let n=0;n<count;n++){
      const u=r(),[x,y,z,cue]=strand(tier,arc,u)
      const w=r()<.49?.0028:.017
      put(x+g()*w,y+g()*w,z+g()*w,.72+r()**2*2.1,
        choose(ribbon),.52+.40*r(),cue+g()*.19,1)
    }
    const bulbs=11-tier
    for(let j=0;j<bulbs;j++){
      const [x,y,z,cue]=strand(tier,arc,(j+.5)/bulbs)
      put(x,y,z,2.8+3.6*r()**2,choose(bulbTones),.98,cue,2)
    }
  }
  for(let i=0;i<1250;i++){
    const t=r(),a=r()*TAU,rad=(.034+.34*(1-t))*(.76+.28*r())
    put(rad*cos(a),branchY(t*.91-.46),rad*sin(a),1+r()**4*4,r()<.8?'fff1c8':choose(petal),.63+r()*.37,5.2+t*2.4+r(),r()<.21?2:1)
  }
  // Low orbit of glitter, with a faint broken reflection under the tree.
  for(let i=0;i<(small?4200:8700);i++){
    const a=r()*TAU,rad=r()<.54?.42+g()*.057:r()*.685
    put(rad*cos(a),ground+g()*.012+.16*rad*sin(a),rad*sin(a),.6+r()**5*2.5,
      r()<.69?'ffce78':'58b9ab',.18+r()**2*.64,3.13+r()*.61,3)
  }
  // Independent samples leave every original needle, bulb and cue untouched.
  const frost=rng(918024), end=cloud.length
  for(let i=0;i<end;i+=16){
    if(cloud[i+15]!==0 || frost()>.47)continue
    const facet=frost()<.039, d=.0022+.007*frost()
    const x=cloud[i]+d*(frost()-.5),y=cloud[i+1]+d*(frost()-.31),z=cloud[i+2]+d*(frost()-.5)
    const tone=facet?[.72,.99,.88]:cloud.slice(i+4,i+7)
    cloud.push(x,y,z,facet?1.65+frost():.78+.78*frost(),...tone,
      facet?.56:cloud[i+7]*.72,cloud[i+8],cloud[i+9],cloud[i+10],frost(),
      cloud[i+12],cloud[i+13],cloud[i+14]+.018,0)
  }
  // Positions are specified on the visible canopy, between the scallops.
  // Pick depth from the bough envelope so that decorations rotate with it.
  const ornaments=[
    [-.021,.400,.011], [.055,.347,.013],[-.064,.319,.010,1],
    [-.095,.265,.018],[.013,.260,.008,2],[.113,.244,.009],
    [-.048,.207,.011],[.076,.185,.016,1],[-.135,.151,.007,2],
    [.154,.139,.017],[.006,.128,.014],[-.084,.091,.008,2],
    [.104,.067,.009],[-.187,.054,.012,1],[-.129,.005,.019],
    [.041,.001,.008,2],[.203,-.016,.012],[.143,-.045,.007,2],
    [-.029,-.068,.013,1],[-.229,-.088,.016],[-.171,-.118,.007,2],
    [.093,-.106,.020],[.262,-.129,.009,1],[-.083,-.146,.011],
    [.187,-.168,.011],[-.274,-.202,.008,2],[-.126,-.217,.017,1],
    [.013,-.219,.016],[.255,-.239,.018],[-.214,-.265,.020],
    [-.056,-.280,.008,2],[.142,-.285,.013,1],[.310,-.302,.008,2],
    [-.331,-.319,.012],[-.156,-.342,.011],[.082,-.351,.019],
    [.226,-.359,.008,2],[-.018,-.385,.010,1],[.322,-.376,.012]
  ]
  const glitter=rng(36417)
  const rubySets=[
    ['720512','a30819','cf1021','ec1f2c','ff4a39'],
    ['860910','b41412','dc2518','f13d21','ff642d'],
    ['5c0616','82091f','aa0d2b','d11437','f03a46'],
    ['7c080c','aa0e14','d2151d','ec242b','ff4e43']
  ]
  const pearl=['8e8276','b8c3cc','d9e5ee','fff1cf','fffdf4']
  const baseCount=cloud.length
  for(let i=0;i<baseCount;i+=16){
    if(cloud[i+15]!==0)continue
    // Keep the canopy emerald-peacock, with blue kept as a jewel accent.
    if(cloud[i+5]>cloud[i+4]&&cloud[i+4]<.6){
      cloud[i+5]*=.90
      cloud[i+6]*=.88
    }
  }
  const ornamentStart=cloud.length
  for(const [ornamentIndex,[sx0,sy0,radius0,type=0]] of ornaments.entries()){
    const radius=radius0*(.84+.36*glitter())
    const sx=sx0+(glitter()-.5)*.014, sy=sy0+(glitter()-.5)*.011
    const z=sqrt(max(.001,(.413*(.5-sy)+.022)**2-(.91*sx)**2))*.94
    const inv=1-z/2.7, x=sx*inv,y=sy*inv,R=radius*inv
    const cue=6.8+sy*2.4
    for(let i=0;i<baseCount;i+=16){
      if(cloud[i+15]!==0)continue
      const dx=cloud[i]-sx*(1-cloud[i+2]/2.7)
      if(abs(dx)>2.4*radius)continue
      const dy=cloud[i+1]-sy*(1-cloud[i+2]/2.7)
      cloud[i+7]*=.21+.79*ease(.48,1.94,sqrt(dx*dx+dy*dy)/radius)
    }
    const cluster=type===2?[[0,0,.94],[-1.48,.76,.67],[1.23,1.02,.8],[.52,-1.27,.57]]:[[0,0,1]]
    const palette=type===1?pearl:rubySets[(ornamentIndex+(type===2?2:0))%rubySets.length]
    for(const [ox,oy,f] of cluster){
      const n=Math.round((small?.78:1)*(28+455000*R*R*f*f))
      for(let p=0;p<n;p++){
        const a=glitter()*TAU,d=sqrt(glitter())*(.9+.16*glitter())
        const u=cos(a)*d,v=sin(a)*d,w=sqrt(max(0,1-d*d))
        const light=clamp(.14+.42*w+.34*v-.28*u+.24*(glitter()-.5))
        const hotspot=(u+.34)**2+(v-.43)**2<.072&&glitter()>.34
        const spec=hotspot||glitter()<.075
        let tone=palette[min(4,Math.floor(light*5.1))]
        if(spec){
          const pick=glitter()
          tone=type===1?'ffffff':pick<.40?'eef6ff':pick<.74?'fff0c6':'ffd07f'
        }
        put(x+R*(ox+f*u),y+R*(oy+f*v),z+R*w*f,
          spec?1.85+glitter()*.9:1.18+1.9*glitter()**2,tone,
          type===1?.82+.18*glitter():.72+.28*glitter(),cue,1)
      }
    }
    if(type!==2){
      const caps=['fff3cd','ffd584','e8f2ff','ffc66b']
      for(let p=0;p<12;p++)put(x+R*.33*(glitter()-.5),y+R*(1+.16*glitter()),z,
        1.05+glitter()*.9,choose(caps),.84,cue,1)
    }
  }

  // Wrap the ornaments around the tree. Two more copies of each complete
  // cluster, turned 120 and 240 degrees, cover the sides and back while
  // retaining the front's spacing, pearl drops, colour and sparkle.
  const ornamentEnd=cloud.length
  for(const angle of [Math.PI*2/3,Math.PI*4/3]){
    const ca=cos(angle), sa=sin(angle)
    for(let i=ornamentStart;i<ornamentEnd;i+=16){
      const gx=cloud[i+8],gz=cloud[i+10]
      cloud.push(cloud[i]*ca+cloud[i+2]*sa,cloud[i+1],-cloud[i]*sa+cloud[i+2]*ca,cloud[i+3],
        cloud[i+4],cloud[i+5],cloud[i+6],cloud[i+7],
        gx*ca+gz*sa,cloud[i+9],-gx*sa+gz*ca,cloud[i+11],cloud[i+12],cloud[i+13],
        cloud[i+14]+angle,cloud[i+15])
    }
  }

  // Detail pass: keep every original tree point and cue intact, then add crisp
  // micro-particles around the same geometry. Density replaces wide glow with
  // many sharp, individually legible points. Snow layers are not touched.
  const sourceEnd=cloud.length, micro=rng(25072026)
  for(let i=0;i<sourceEnd;i+=16){
    const k=cloud[i+15]
    cloud[i+3]*=k===2?.50:k===0?.84:k===1?.82:k===3?.78:.84
    if(k!==2)continue
    const ox=cloud[i],oy=cloud[i+1],oz=cloud[i+2],size=cloud[i+3]
    const bits=small?2:4
    for(let b=1;b<bits;b++){
      const a=micro()*TAU,d=(.003+.0055*micro())*(size/3)
      cloud.push(ox+cos(a)*d,oy+sin(a)*d*.76,oz+sin(a)*d,
        size*(.34+.18*micro()),...cloud.slice(i+4,i+7),
        cloud[i+7]*(.84+.10*micro()),cloud[i+8],cloud[i+9],cloud[i+10],
        micro(),cloud[i+12]+.008,cloud[i+13],cloud[i+14],2)
    }
  }
  const keepNeedle=small?.68:.94, keepAccent=small?.54:.78, keepGround=small?.20:.27
  for(let i=0;i<sourceEnd;i+=16){
    const k=cloud[i+15]
    if(k===2)continue
    const keep=k===0?keepNeedle:k===1?keepAccent:k===3?keepGround:k===4?.08:0
    if(!keep||micro()>keep)continue
    const copies=(k===0||k===1)&&micro()<(k===0?(small?.28:.68):(small?.36:.72))?2:1
    for(let c=0;c<copies;c++){
      const a=micro()*TAU
      const d=k===0?(.0010+.0048*micro())*(c+1):k===1?(.0010+.0036*micro())*(c+1):(.004+.012*micro())
      const x=cloud[i]+cos(a)*d,y=cloud[i+1]+sin(a)*d*(k===3||k===4?1:.74),z=cloud[i+2]+sin(a)*d
      let r0=cloud[i+4],g0=cloud[i+5],b0=cloud[i+6]
      if(k===0&&micro()<.085){
        const pick=micro()
        if(pick<.30){r0=.76;g0=.98;b0=.92}else if(pick<.56){r0=.91;g0=.96;b0=1}else if(pick<.80){r0=.99;g0=.94;b0=.78}else{r0=.98;g0=.78;b0=.34}
      }else if(k===1&&micro()<.08){r0=.99;g0=.92;b0=.74}
      const base=k===0?.26:k===1?.40:.31
      cloud.push(x,y,z,base+micro()*(k===0?.36:k===1?.58:.50),r0,g0,b0,
        clamp(cloud[i+7]*(k===1?.70+.30*micro():(k===0?.68+.32*micro():.55+.42*micro())),.18,1),
        cloud[i+8],cloud[i+9],cloud[i+10],micro(),cloud[i+12],cloud[i+13],cloud[i+14]+.006,
        k===0?0:k===3?3:k===4?4:1)
    }
  }

  // High-resolution fill: add one very small crisp needle grain around most
  // original needle sites. This restores fullness and colour depth through
  // particle count, while each point stays smaller and carries less halo.
  const fill=rng(25072027)
  for(let i=0;i<sourceEnd;i+=16){
    if(cloud[i+15]!==0||fill()>(small?.58:.94))continue
    const a=fill()*TAU,d=.0015+.0065*fill()
    const x=cloud[i]+cos(a)*d,y=cloud[i+1]+sin(a)*d*.76,z=cloud[i+2]+sin(a)*d
    let r0=cloud[i+4],g0=cloud[i+5],b0=cloud[i+6]
    if(fill()<.075){
      const pick=fill()
      if(pick<.35){r0=.79;g0=.98;b0=.92}else if(pick<.68){r0=.93;g0=.97;b0=1}else{r0=.99;g0=.93;b0=.75}
    }
    cloud.push(x,y,z,.26+.46*fill(),r0,g0,b0,
      clamp(cloud[i+7]*(.74+.24*fill()),.18,1),
      cloud[i+8],cloud[i+9],cloud[i+10],fill(),cloud[i+12],cloud[i+13],cloud[i+14]+.003,0)
  }
  return new Float32Array(cloud)
}
// A bough releases in patches. Both tests use continuous functions of
// the original 3D coordinates, with no split at the middle of the screen.
function trajectories(points,free){
  const out=new Float32Array(points.length/2)
  for(let i=0,j=0;i<points.length;i+=16,j+=8){
    const x=points[i],y=points[i+1],z=points[i+2],q=points[i+11]
    const rim=.032+.415*max(0,.465-y)
    const edge=clamp((.64*abs(x)+.36*Math.hypot(x,z))/rim)
    const a=sin(8.7*x+5.6*y-4.8*z+.63)
    const b=cos(5.1*x-9.2*y+6.2*z+1.21)
    const c=sin(13.5*x+12.7*y+5.8*z+1.1*a)
    const ripples=sin(27*x+18*y-13*z+1.3*b)
    let start,dx,dy,dz,bx,by
    if(!free){
      // Uneven fronts peel off individual branch tips and catch a crosswind.
      const patch=clamp(.52+.21*a+.17*b+.12*c+.085*ripples)
      const tangent=x/(rim+.028)
      start=.075+.235*(1-edge)+.132*patch+.112*q*q
      dx=.79*tangent+.45*b-.37+.26*c
      dy=.24+.34*a-.29*b+.155*c+.14*z
      dz=.38*c-.34*a+z*.81
      bx=.16*a-.17*b-.22*tangent
      by=.20*tangent+.17*b+.09*ripples
    }else{
      // Oblique gusts cross through the canopy, with different wind at each depth.
      start=.015+.139*(1+b)+.068*(1+c)+.135*q*q
      dx=-.34+.90*a-.33*b+.22*c
      dy=.13+.44*b-.23*c+.13*a+.075*ripples
      dz=.44*c+.37*b+.17*z
      bx=.21*b-.16*c
      by=.22*a+.097*ripples
    }
    const spread=.93+.16*q+.11*ripples
    out[j]=start
    out[j+1]=dx*spread
    out[j+2]=dy*spread
    out[j+3]=dz
    out[j+4]=bx
    out[j+5]=by
    out[j+6]=.18*a+.12*b
    out[j+7]=.55+.075*a+.10*q
  }
  return out
}

const vert=`
precision highp float;
attribute vec4 pos,col,gal,fx,path,bend;
uniform vec4 frame,view,move;
uniform float time,age,amount,scale,grow;
varying vec4 tint;
varying float kind;
void main(){
 float q=gal.w,k=fx.w;
 float targetU=clamp((pos.y+.55)/1.09,0.,1.);
 float delay=k<.5?.012:k<1.5?.072:k<2.5?.098:k<3.5?.032:0.;
 float raw=clamp((grow-.10-(targetU+delay-.015))/.115,0.,1.);
 float progress=raw*raw*(3.-2.*raw);
 if(progress<=0.){
   gl_Position=vec4(2.,2.,0.,1.);
   gl_PointSize=1.;
   tint=vec4(0.);
   kind=k;
   return;
 }
 vec3 pt=pos.xyz;
 if(progress<1. && amount*12.<1.){
   float a=fx.z+time*.7+q*1.5;
   float sAng=6.2831853*1.55*targetU-.3;
   float taper=1.-.88*smoothstep(.80,1.,targetU);
   float sAmp=(.40*(1.-.84*targetU)+.075)*(1.-.18*targetU)*taper;
   vec3 guide=vec3(sAmp*sin(sAng),-.545+1.085*targetU,.075*cos(sAng)*(1.-.82*smoothstep(.80,1.,targetU)));
   float loose=.118*fx.y*(1.-progress);
   vec3 source=guide+vec3(cos(a)*loose,sin(a)*loose*.68,sin(a)*loose);
   float glide=sin(3.14159265*progress);
   pt=mix(source,pos.xyz,progress);
   pt+=vec3(cos(fx.z+time*.8),.26*sin(fx.z*1.3+time*.6),sin(fx.z+time*.8))*fx.y*glide*(.30+.64*q);
 }
 float transition=1.,shimmer=0.,inSky=0.;
 float morph=smoothstep(.58,.99,amount);
 if(amount>0.){
   vec3 formed=pt;
   float u=clamp((amount-.09-path.x)/bend.w,0.,1.);
   float flight=u*u*(2.8-1.8*u);
   float arc=3.35*flight*(1.-flight);
   vec3 swept=pos.xyz+path.yzw*flight+bend.xyz*arc;
   swept+=gal.xyz*flight*(.003+.061*flight*flight);
   float fade=1.-smoothstep(.68+.13*q,1.06,u);
   float born=smoothstep(.52+.18*q,.97+.05*q,amount);
   float b=time*.054;
   vec3 nebula=vec3(gal.x*cos(b)+gal.z*sin(b),gal.y,gal.z*cos(b)-gal.x*sin(b));
   nebula.y+=.009*sin(time*.052+q*6.283);
   float handoff=clamp(path.x+.78*bend.w,.58,.97);
   inSky=step(handoff,amount);
   transition=mix(fade*(1.-smoothstep(handoff-.15,handoff,amount)),born*smoothstep(handoff,handoff+.18,amount),inSky);
   vec3 galaxyPt=mix(swept,nebula+(.18*(1.-born))*path.yzw,inSky);
   pt=mix(formed,galaxyPt,clamp(amount*12.,0.,1.));
   shimmer=smoothstep(.02,.22,u)*(1.-smoothstep(.22,.54,u));
 }
 float x=pt.x*move.x+pt.z*move.y;
 float z=pt.z*move.x-pt.x*move.y;
 // Outward-facing ornaments show from the viewer's side of the tree.
 float facing=z/max(.05,length(pt.xz));
 float y=pt.y*move.z-z*move.w;
 z=pt.y*move.w+z*move.z;
 float fac=2.7/max(.62,2.7-z);
 vec2 p=view.xy+vec2(x,-y)*view.z*fac;
 gl_Position=vec4(p*frame.xy+vec2(-1.,1.),0.,1.);
 float pulse=sin(time*(1.2+q*1.71)+q*730.)*.5+.5;
 float behind=1.-smoothstep(-.16,.12,z);
 float bright=mix(.24+.76*progress,1.,morph);
 float vis=smoothstep(.012,.40,progress);
 if(k>.5) vis=progress*(k>3.5?1.-.17*morph:k>2.5?1.-.24*morph:1.);
 if(k>.5 && k<2.5)vis*=1.+.72*exp(-pow((progress-.18)*4.2,2.));
 float brightSide=mix(1.-behind*(k>.5?.89:.65),.84,morph);
 if(k>3.5) brightSide=.95;

 vec3 jewel=q<.17?vec3(1.,.17,.28):q<.34?vec3(1.,.67,.18):q<.51?vec3(.16,.86,.60):
       q<.68?vec3(.20,.60,1.):q<.84?vec3(.81,.29,.96):vec3(1.,.46,.56);
 vec3 pigment=mix(mix(vec3(.97,.71,.36),col.rgb,bright),jewel,morph*.90);
 float power=vis*col.a*brightSide*(.90+.32*pulse);
 if(k<.5 && col.g>col.r && col.g>col.b*.91 && col.r<.6) power*=mix(.70,1.,morph);
 float frostSize=1.;
 if(k<.5) {
   power*=1.60*(1.00+.46*pow(pulse,9.));
   // Thin the white frost inside the crown while keeping glints on branch tips.
   if(col.r>.60 && col.g>.70 && col.b>.60){
     float rim=.032+.415*max(0.,.465-pos.y);
     float edge=smoothstep(.28,.94,length(pos.xz)/rim);
     float keep=step(q,.36+.34*edge);
     power*=mix(keep*(.74+.20*edge),1.,morph);
     frostSize=mix(.87,1.,morph);
   }
 }
 if(k>.5 && k<1.5) power*=1.30*mix(smoothstep(.08,.47,facing),1.,morph);
 if(k>1.5 && k<2.5) power*=1.28*(.94+.34*pulse);

 power*=transition*(1.+.34*shimmer*(1.-inSky)+.82*smoothstep(.20,.49,amount)*(1.-smoothstep(.67,.98,amount)));
 power*=1.+.46*morph*(1.-.28*smoothstep(.80,1.,amount));
 tint=vec4(pigment,power);
 kind=k;
 float sz=pos.w*fac*scale*(.80+.20*brightSide)*(1.-.22*morph);
 float kindScale=(k>1.5 && k<2.5)?2.55:(k>.5 && k<1.5)?1.42:(k<.5?1.08:1.22);
 gl_PointSize=max(frame.z,sz*kindScale*frostSize);
}
`
const frag=`
precision mediump float;
varying vec4 tint;
varying float kind;
void main(){
 vec2 p=gl_PointCoord-.5;
 float d=dot(p,p)*4.;
 if(d>=1.) discard;
 float core=1.-smoothstep(.12,.46,d);
 float halo=.07*(1.-d)*(1.-d);
 float a=clamp(core*.96+halo,0.,1.);
 vec3 c=tint.rgb;
 if(kind>1.5 && kind<2.5) {
   float body=1.-smoothstep(.025,.19,d);
   c=mix(c*vec3(1.,.82,.59),vec3(1.,.97,.84),body);
   a=clamp(body*.97+.07*exp(-d*17.)+.016*(1.-d)*(1.-d),0.,1.);
 }
 // Premultiplied colors require nonzero coverage on all compositors.
 vec3 light=c*a*tint.a;
 gl_FragColor=vec4(light,max(light.r,max(light.g,light.b)));
}
`
function initGL(canvas,points) {
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,powerPreference:'high-performance'})
  if(!gl) return null
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,source);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(program,sh)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW)
  ;['pos','col','gal','fx'].forEach((name,i)=>{
    const a=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,64,i*16)
  })

  const paths=[false].map(free=>{
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,trajectories(points,free),gl.STATIC_DRAW)
    return buffer
  })
  const coords=['path','bend'].map(name=>gl.getAttribLocation(program,name))
  let selected=-1
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
  let verified=false
  const U={}
  for(const name of ['frame','view','move','time','age','amount','scale','grow'])U[name]=gl.getUniformLocation(program,name)
  return v=>{
    const {w,h,x,y,size,yaw,pitch,dpr,time,age,amount}=v

    if(selected!==v.variant){
      selected=v.variant
      gl.bindBuffer(gl.ARRAY_BUFFER,paths[selected])
      coords.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,i*16)})
    }
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if(age<2.75)return
    gl.uniform4f(U.frame,2/w,-2/h,max(1.35,dpr*.72),0)
    gl.uniform4f(U.view,x,y,size,0)
    gl.uniform4f(U.move,cos(yaw),sin(yaw),cos(pitch),sin(pitch))
    gl.uniform1f(U.time,time);gl.uniform1f(U.age,age);gl.uniform1f(U.amount,amount);gl.uniform1f(U.grow,v.grow||0)
    gl.uniform1f(U.scale,dpr*pow(size/620,.9))
    gl.drawArrays(gl.POINTS,0,points.length/16)
    if(!verified&&age>=7.7&&amount===0&&size>=100){
      // Pay for a single small readback only when the middle branches have formed.
      const side=min(64,canvas.width,canvas.height)
      const pixels=new Uint8Array(side*side*4)
      const left=clamp(Math.round(x*dpr-side/2),0,canvas.width-side)
      const bottom=clamp(Math.round((h-y)*dpr-side/2),0,canvas.height-side)
      gl.readPixels(left,bottom,side,side,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(!pixels.some((n,i)=>i%4===3&&n>3))throw Error('Particle buffer is transparent')
      verified=true
    }
  }
}

// Keep a stable sample of fine grains. Larger ornaments, bulbs and the trunk
// are retained in full, so the sample cannot flicker or change during rotation.
function canvasPoints(cloud){
  const rand=rng(251226), compact=cloud.length/16<450000
  // The GPU path is retired at this point. Compact its source in place to
  // avoid allocating a second full-size array on memory-constrained devices.
  const sample=cloud
  let n=0
  for(let i=0;i<cloud.length;i+=16){
    const kind=cloud[i+15],size=cloud[i+3]
    const rate=kind===0 ? (size<.75 ? (compact ? .24 : .065) : (compact ? .56 : .27))
      : kind===1&&size<.9 ? .45 : kind===3 ? .48 : 1
    if(rate<1 && rand()>rate)continue
    for(let j=0;j<16;j++)sample[n+j]=cloud[i+j]
    // Compensate for fewer samples without turning fine frost into large blobs.
    sample[n+3]*=min(1.55,pow(rate,-.32))
    sample[n+7]*=min(1.65,pow(rate,-.29))
    n+=16
  }
  return sample.slice(0,n)
}

// Rasterize into one reusable additive buffer instead of issuing a separate
// Canvas drawing command for every particle. Black is neutral in screen mode.
function software(canvas,cloud) {
  const c=canvas.getContext('2d')
  const points=canvasPoints(cloud),paths=trajectories(points,false)
  const jewels=[[1,.17,.28],[1,.67,.18],[.16,.86,.60],[.20,.60,1],[.81,.29,.96],[1,.46,.56]]
  let frame,pixels,width,height
  function add(offset,r,g,b,weight){
    pixels[offset]+=r*weight
    pixels[offset+1]+=g*weight
    pixels[offset+2]+=b*weight
    pixels[offset+3]=255
  }
  function dot(x,y,radius,r,g,b){
    if(x+radius<0||y+radius<0||x-radius>=width||y-radius>=height)return
    // Subpixel grains share their energy between the four surrounding pixels.
    if(radius<=1.15&&x>=0&&y>=0&&x<width-1&&y<height-1){
      const u=x|0,v=y|0,dx=x-u,dy=y-v,i=(v*width+u)*4
      const energy=1.53*radius*radius
      add(i,r,g,b,(1-dx)*(1-dy)*energy)
      add(i+4,r,g,b,dx*(1-dy)*energy)
      add(i+4*width,r,g,b,(1-dx)*dy*energy)
      add(i+4*width+4,r,g,b,dx*dy*energy)
      return
    }
    const x0=max(0,Math.ceil(x-radius)),x1=min(width-1,Math.floor(x+radius))
    const y0=max(0,Math.ceil(y-radius)),y1=min(height-1,Math.floor(y+radius))
    const inv=1/(radius*radius)
    for(let v=y0;v<=y1;v++){
      const dy=(v-y)*(v-y)*inv
      for(let u=x0;u<=x1;u++){
        const a=1-dy-(u-x)*(u-x)*inv
        if(a>0)add((v*width+u)*4,r,g,b,a)
      }
    }
  }
  return v=>{
    if(!frame||width!==canvas.width||height!==canvas.height){
      width=canvas.width;height=canvas.height
      frame=c.createImageData(width,height)
      pixels=frame.data
    }
    pixels.fill(0)
    const m=v.amount,morph=ease(.58,.99,m),grow=v.grow??1.14
    const time=v.time,ct=cos(time*.054),st=sin(time*.054)
    const cy=cos(v.yaw),sy=sin(v.yaw),cp=cos(v.pitch),sp=sin(v.pitch)
    const ratio=width/v.w,ratioY=height/v.h,scale=ratio*pow(v.size/620,.9)
    const fineRadius=clamp(.38*ratio,.62,1)
    const surge=1+.82*ease(.20,.49,m)*(1-ease(.67,.98,m))
    for(let i=0;i<points.length;i+=16){
      const k=points[i+15],q=points[i+11]
      let x=points[i],y=points[i+1],z=points[i+2],fade=1
      const targetU=clamp((y+.55)/1.09)
      const delay=k<.5?.012:k<1.5?.072:k<2.5?.098:k<3.5?.032:0
      const f=ease(targetU+delay+.085,targetU+delay+.200,grow)
      if(f<=.008)continue
      if(f<1 && m*12<1){
        const [gx,gy,gz]=guidePoint(targetU),a=points[i+14]+time*.7+q*1.5
        const loose=.118*points[i+13]*(1-f),spin=points[i+14]+time*.8
        const glide=sin(Math.PI*f)*points[i+13]*(.30+.64*q)
        x=lerp(gx+cos(a)*loose,x,f)+cos(spin)*glide
        y=lerp(gy+sin(a)*loose*.68,y,f)+.26*sin(spin*1.3+time*.6)*glide
        z=lerp(gz+sin(a)*loose,z,f)+sin(spin)*glide
      }
      if(m>0){
        const j=i/2,launch=paths[j],duration=paths[j+7],handoff=clamp(launch+.78*duration,.58,.97)
        const gx=points[i+8],gy=points[i+9],gz=points[i+10]
        if(m>=handoff){
          const born=ease(.52+.18*q,.97+.05*q,m),dist=.18*(1-born)
          fade=born*ease(handoff,handoff+.18,m)
          x=gx*ct+gz*st+dist*paths[j+1]
          y=gy+.009*sin(time*.052+q*TAU)+dist*paths[j+2]
          z=gz*ct-gx*st+dist*paths[j+3]
        }else{
          const phase=clamp((m-.09-launch)/duration),step=phase*phase*(2.8-1.8*phase)
          const arc=3.35*step*(1-step),breeze=.003*step+.061*step**3
          fade=(1-ease(.68+.13*q,1.06,phase))*(1-ease(handoff-.15,handoff,m))
          x+=paths[j+1]*step+paths[j+4]*arc+gx*breeze
          y+=paths[j+2]*step+paths[j+5]*arc+gy*breeze
          z+=paths[j+3]*step+paths[j+6]*arc+gz*breeze
        }
        if(fade<.003)continue
      }
      const side=z*cy-x*sy,depth=side*cp+y*sp,fac=2.7/max(.62,2.7-depth)
      const u=(v.x+(x*cy+z*sy)*fac*v.size)*ratio
      const b=(v.y-(y*cp-side*sp)*fac*v.size)*ratioY
      const shade=k===4?.95:lerp(1-(1-ease(-.16,.12,depth))*(k===0?.65:.89),.84,morph)
      const pulse=.5+.5*sin(time*(1.2+q*1.71)+q*730)
      let power=points[i+7]*shade*fade*surge*(.90+.32*pulse)*(1+.36*morph)
      let size=points[i+3]*scale*fac*(.80+.20*shade)*(1-.22*morph)
      let red=points[i+4],green=points[i+5],blue=points[i+6]
      if(k===0){
        power*=1.68*ease(.012,.40,f)
        if(green>red&&green>blue*.91&&red<.6)power*=.70+.30*morph
        if(red>.60&&green>.70&&blue>.60){
          const rim=.032+.415*max(0,.465-points[i+1])
          const edge=ease(.28,.94,Math.hypot(points[i],points[i+2])/rim)
          power*=lerp(q<=.36+.34*edge ? .74+.20*edge : 0,1,morph)
          size*=lerp(.87,1,morph)
        }
      }else{
        power*=f*(k===1?1.30:k===2?1.28:.95)
        if(k===1)power*=lerp(ease(.08,.47,depth/max(.05,Math.hypot(x,z))),1,morph)
      }
      if(power<.003)continue
      if(morph>0){
        const tone=jewels[q<.17?0:q<.34?1:q<.51?2:q<.68?3:q<.84?4:5]
        red=lerp(red,tone[0],.90*morph)
        green=lerp(green,tone[1],.90*morph)
        blue=lerp(blue,tone[2],.90*morph)
      }
      const radius=max(fineRadius,size*(k===0?.43:k===1?.56:k===2?.64:.48))
      power*=255
      dot(u,b,radius,red*power,green*power,blue*power)
    }
    c.putImageData(frame,0,0)
  }
}
function glow(c,x,y,r,color,strength=1,ratio=1){
  if(r<.01||strength<=0)return
  c.save();c.translate(x,y);c.scale(1,ratio)
  const grad=c.createRadialGradient(0,0,0,0,0,r)
  for(const [at,level] of [[0,1],[.08,.52],[.20,.14],[.38,.025],[1,0]])
    grad.addColorStop(at,'rgba('+color+','+clamp(level*strength)+')')
  c.fillStyle=grad;c.fillRect(-r,-r,r*2,r*2);c.restore()
}
function glint(c,x,y,r,strength,color='#ffecc1'){
  c.save();c.translate(x,y);c.globalAlpha*=clamp(strength)
  c.fillStyle=color
  c.beginPath()
  for(let i=0;i<8;i++){
    const a=i*TAU/8,k=i%2?.09:1
    c.lineTo(cos(a)*r*k,sin(a)*r*k*1.22)
  }
  c.closePath();c.fill();c.restore()
}
// A single continuous particle body. Points are sampled uniformly inside the
// ten triangles that tile the filled five-point star, with no edge stroke.
function starDust(){
  const r=rng(71579)
  const vertex=i=>{
    const a=i*TAU/10-Math.PI/2, k=i%2?.435:1
    return [k*cos(a),k*sin(a)]
  }
  const triangle=(a,b,d)=>{
    let u=r(),v=r()
    if(u+v>1){u=1-u;v=1-v}
    return [a[0]+u*(b[0]-a[0])+v*(d[0]-a[0]),a[1]+u*(b[1]-a[1])+v*(d[1]-a[1])]
  }
  return Array.from({length:3000},()=>{
    const i=Math.floor(r()*10),t=.06+r()*.94
    const [x,y]=triangle([0,0],vertex(i),vertex(i+1))
    const radius=Math.hypot(x,y)
    return [
      x,y,
      .011+.019*r()**.75+.006*(1-radius),
      r()*TAU,
      r(),
      radius
    ]
  })
}
// The tip reaches grow=1 at 3.951 s, age=7.491. Hold for 120 ms, then form the star in 280 ms.
const tipAge=7.491, starStart=tipAge+.144, starFull=starStart+.336
const lightStart=starStart+.16
function crown(c,v,star){
  const [x,y]=project(v,0,.524,0)
  const pop=ease(starStart,starFull,v.age)*(1-ease(.12,.51,v.amount))
  if(!pop)return
  const flash=1-ease(starFull-.08,starFull+.97,v.age),r=v.size*starRadius*(1+.08*flash)
  c.save()
  c.globalAlpha=pop
  glow(c,x,y,r*2.35,'255,184,49',.11+.075*flash+.010*sin(v.time*2.4))
  glow(c,x,y,r*2.65,'255,217,84',.085,.017)
  c.globalCompositeOperation='source-over'
  for(const [u,b,k,a,q,dist] of star){
    const pulse=.54+.46*cos(a+v.time*(1.15+q*1.8))
    const focus=1+(1-pop)*(.34+.72*q)
    const drift=.006*sin(a+v.time*1.5)
    const px=x+r*(u*focus+drift)
    const py=y+r*(b*focus+drift*cos(a))
    const size=max(.45/v.dpr,r*k*(.72+.16*pulse))
    c.globalAlpha=pop*(.36+.64*pulse)*(1-.18*dist)
    c.fillStyle=q<.24?'#ffc549':q<.52?'#ffd85c':q<.79?'#ffe673':q<.92?'#fff2a9':'#fff8d7'
    c.beginPath();c.arc(px,py,size,0,TAU);c.fill()
  }
  c.globalAlpha=pop
  c.restore()
}
function twinkles(c,v,specks) {
  if(v.age<7.15 || v.amount>.92)return
  let i=0
  for(let tier=0;tier<5;tier++)for(let arc=0;arc<7-tier;arc++){
    for(let j=0;j<5;j++){
      const [a,d,q]=specks[i++]
      const [u,b,depth,cue]=strand(tier,arc,(j+.5)/5)
      if(v.age<cue-.2)continue
      const shimmer=pow(max(0,sin(a+v.time*(.75+d*.72))),18)
      const spark=Math.exp(-((v.age-cue-.16)**2)*25)
      const phase=max(shimmer*ease(cue,cue+.5,v.age),spark)
      if(phase<.04)continue
      const [x,y,z]=project(v,u,b,depth)
      const visible=phase*(1-v.amount)*ease(-.04,.065,z)
      const radius=v.size*(.008+.014*q)
      glow(c,x,y,radius*2.0,'255,213,164',visible*.14)
      glint(c,x,y,radius,visible,i%3===0?'#ffe48b':i%3===1?'#ffbf33':'#fff1b2')
    }
  }
}
function intro(c,v,dust) {
  const t=v.age, s=v.size, g=clamp(v.grow||0)
  if(t>11.92)return
  const fade=1-ease(10.52,11.82,t)
  if(fade<=0)return

  // First spark at the root: a small breathing point rather than a lens flare.
  const seed=ease(2.78,3.08,t)*(1-ease(3.04,3.34,t))
  if(seed>0){
    const [sx,sy]=project(v,...guidePoint(0)), beat=.84+.16*sin(t*8.2)
    glow(c,sx,sy,s*.078,'255,184,98',seed*.22*beat,.88)
    glow(c,sx,sy,s*.034,'255,238,198',seed*.52*beat)
    glint(c,sx,sy,s*.018*beat,seed*.95)
  }

  if(g>0 && t<11.88){
    const head=project(v,...guidePoint(g))
    const steps=max(1,Math.ceil(164*g)), lk=clamp(s/520,.92,1.24)
    c.save();c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round'

    // Three stroke passes: restrained warm breath, luminous filament, crisp core.
    for(let pass=0;pass<3;pass++){
      c.lineWidth=(pass===0?3.8:pass===1?1.55:.82)*lk
      for(let i=0;i<steps;i++){
        const u0=g*i/steps,u1=g*(i+1)/steps,um=(u0+u1)*.5
        const behind=(g-um)/(g+.001), core=pow(1-behind,2.35)
        const beat=.75+.25*sin(t*4.3+um*22)
        const alpha=pass===0?fade*(.045*core+.005):pass===1?fade*(.20*core+.018):fade*(.94*core+.18)
        c.globalAlpha=clamp(alpha*beat)
        c.strokeStyle=pass===0?'#ffb967':pass===1?'#ffdca3':'#fffbe9'
        const a=project(v,...guidePoint(u0)),b=project(v,...guidePoint(u1))
        c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()
      }
    }
    c.restore()

    // Crisp stardust peels off the moving trail; no blur filter is used on particles.
    c.save();c.globalCompositeOperation='lighter'
    for(let i=0;i<dust.length;i++){
      const [a,d,q]=dust[i]
      const back=pow(q,.76)*.50
      if(back>g+.006)continue
      const u=clamp(g-back)
      const p0=project(v,...guidePoint(u)),p1=project(v,...guidePoint(min(1,u+.007)))
      let tx=p1[0]-p0[0],ty=p1[1]-p0[1]
      const len=Math.hypot(tx,ty)||1;tx/=len;ty/=len
      const phase=t*(2.1+d*3.2)+a
      const spread=s*(.0032+.028*d)*(.20+back*2.1)
      const side=cos(phase)*spread*.78,along=sin(phase*.73)*spread*.32
      const peel=pow(max(0,sin(3.14159*clamp(back/.50))),1.2)*(.011+.054*d*d)*s
      const px=p0[0]-ty*side+tx*along+cos(a*3.1+t*.9)*peel
      const py=p0[1]+tx*side+ty*along+sin(a*2.7+t*.8)*peel*.8
      const life=pow(clamp(1-back/.53),1.15)
      const twinkle=.58+.42*sin(a*5.3+t*(2.2+d*2.8))
      c.globalAlpha=clamp(fade*life*(.22+.72*d)*twinkle)
      c.fillStyle=q<.18?'#ffe2a6':q<.69?'#fff8e1':q<.92?'#9decda':'#ff8893'
      const size=.55+1.35*d*d
      c.beginPath();c.arc(px,py,size,0,TAU);c.fill()
      if(d>.90&&q<.09){c.globalAlpha*=.86;glint(c,px,py,size*2.4,.78*fade*life,i%4===0?'#eaf4ff':'#ffe4ae')}
    }
    c.restore()

    const headAlpha=fade*(1-ease(starStart-.02,starStart+.16,t))
    if(headAlpha>.01){
      const [hx,hy]=head, crown=clamp((g-.985)/.015), beat=.91+.09*sin(t*6.4)
      glow(c,hx,hy,s*.083,'255,176,78',(.17-.05*crown)*headAlpha*beat)
      glow(c,hx,hy,s*.042,'255,224,164',(.39-.09*crown)*headAlpha*beat)
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=headAlpha
      c.fillStyle='#fffdf1';c.beginPath();c.arc(hx,hy,max(1.55,s*.0029)*(1-.18*crown),0,TAU);c.fill();c.restore()
      glint(c,hx,hy,s*(.022-.004*crown)*beat,headAlpha*(.96-.16*crown))
    }
  }

  // Bridge the tip and the star with a brief burst of gathering sparks.
  const gather=ease(tipAge,starStart,t)*(1-ease(starStart,starFull-.055,t))
  if(gather>0){
    const [cx,cy]=project(v,0,.524,0), closing=1-ease(tipAge+.04,starStart+.10,t)
    glow(c,cx,cy,s*.090,'255,189,104',.11*gather)
    glow(c,cx,cy,s*.040,'255,229,179',.25*gather)
    c.save();c.globalCompositeOperation='lighter'
    for(let i=0;i<64;i++){
      const a=i*2.399963+t*.56, jitter=.58+.42*abs(sin(i*4.9+t*1.6))
      const r=s*(.011+.030*closing+.009*jitter)*jitter
      const px=cx+cos(a)*r,py=cy+sin(a)*r*.92
      c.globalAlpha=clamp(gather*(.20+.48*(.5+.5*sin(i*3.7+t*3.3))))
      c.fillStyle=i%5===0?'#fff8df':i%3===0?'#ffd58d':'#fff0c8'
      c.beginPath();c.arc(px,py,.60+.70*(i%3),0,TAU);c.fill()
    }
    c.restore()
    glint(c,cx,cy,s*.026*(.78+.22*closing),gather*.94)
  }
}
// Prepaint the flake cores once. All snow layers share the same crisp sprites; haze comes from particle count, not wide blur.
function snowField(){
  const r=rng(8181)
  function flake(rgb,soft){
    const sprite=document.createElement('canvas')
    sprite.width=sprite.height=48
    const ctx=sprite.getContext('2d'),g=ctx.createRadialGradient(24,24,0,24,24,24)
    const stops=soft?[[0,.58],[.34,.44],[.56,.12],[1,0]]:[[0,1],[.14,1],[.18,.94],[.23,.60],[.32,.14],[.48,.025],[.68,0],[1,0]]
    for(const [k,a] of stops)g.addColorStop(k,'rgba('+rgb+','+a+')')
    ctx.fillStyle=g;ctx.fillRect(0,0,48,48)
    return sprite
  }
  const pearl=flake('255,253,246',false),gold=flake('255,215,148',false),near=flake('255,246,224',true)
  const ice=flake('222,244,255',false)
  const field=Array.from({length:12400},(_,i)=>{
    const depth=r()**1.94,soft=i%131===0
    return {x:r(),y:r(),phase:TAU*r(),depth,wind:r()*2-1,speed:.013+depth*.061+(soft?.058:0),
      radius:soft?10+r()**2*17:2.2+r()**3*3.2+depth*8.1,soft,icon:soft?near:r()<.14?gold:r()<.26?ice:pearl}
  })
  const close=Array.from({length:320},()=>[r(),r(),r(),r(),r(),r()])
  const halo=Array.from({length:5400},()=>[r(),r(),r(),r(),r()])
  return (back,front,v)=>{
    const {w,h,time,age,x,y,size,amount,tall}=v
    if(age<=.34)return
    const reveal=ease(.34,3.4,age)*.24+ease(2.96,7.95,age)*.76
    const count=Math.floor(clamp(w*h/125,2550,field.length))
    const scale=clamp(Math.sqrt(w*h/850000),.87,1.46)
    const wind=sin(time*.39)*.024
    const peak=1+.26*Math.exp(-((age-starFull)**2)*3)
    back.save();front.save()
    for(let i=0;i<count;i++){
      const f=field[i],z=f.depth,ph=f.phase
      const drift=(sin(time*(.41+.33*z)+ph)*(.01+.023*z)+wind+f.wind*.008*time)*h
      const px=((f.x*(w+60)+drift+v.yaw*z*18)%(w+60)+w+60)%(w+60)-30
      const py=((f.y+time*f.speed+.004*sin(time+ph))%1)*(h+60)-30
      const pulse=.5+.5*sin(time*(.92+z*1.8)+ph*4)
      const cone=clamp(.5+(py-y)/size)
      const shade=ease(-.065,.13,abs(px-x)/size-.365*cone)
      const inFront=f.soft||z>.93
      const visibility=lerp(inFront?.28:.68,1,shade)
      const strength=reveal*visibility*(.35+.63*pulse)*peak
      const c=inFront?front:back
      c.globalAlpha=min(1,strength*(f.soft?.36:.47+.34*z))
      const d=f.radius*scale
      if(d<4.7){
        c.fillStyle='#fffbeb'
        c.fillRect(px,py,d*.21,d*.21)
      }else{
        c.drawImage(f.icon,px-d/2,py-d/2,d,d)
        if(z>.78&&pulse>.938&&!f.soft)glint(c,px,py,d*.62,(pulse-.938)*13)
      }
    }
    // Bright near flakes cross the focal plane at slightly different speeds.
    const nearCount=Math.min(close.length,Math.round(count*.026))
    for(let i=0;i<nearCount;i++){
      const [a,b,z,d,seed,phase]=close[i]
      const fall=b+time*(.092+.09*z)
      const py=(fall%1)*(h+76)-38
      const gust=.055*sin(phase*TAU+time*.81)+.016*cos(time*1.65+seed*TAU)
      const px=a*(w+90)-45+h*gust
      const edge=ease(-.06,.16,abs(px-x)/size-.365*clamp(.5+(py-y)/size))
      const focus=.5+.5*sin(time*(.83+z)+seed*TAU)
      const r=(9+8*d+3*(1-focus))*scale
      front.globalAlpha=clamp(reveal*(.42+.47*focus)*(.18+.82*edge))
      front.drawImage(i%5?pearl:ice,px-r/2,py-r/2,r,r*1.08)
    }
    // A deep veil of finer, windblown sparks follows the outline of the boughs.
    const haze=ease(3.55,7.95,age)*(1-amount)
    if(haze>0){
      const n=w<620?2700:halo.length
      for(let i=0;i<n;i++){
        const [a,b,q,d,f]=halo[i]
        const u=(b+time*(.018+.036*f))%1
        const angle=a*TAU+time*.11+.35*sin(5*u+a*8)
        const radius=.066+.39*u+.42*q*q
        const px=x+size*radius*cos(angle),py=y+size*(u*1.11-.605+.084*radius*sin(angle))
        const pulse=.5+.5*sin(a*77+time*(1+d*2.4))
        const z=(2.8+d*d*5.6)*scale
        back.globalAlpha=min(1,haze*peak*(.075+.60*pulse)*ease(0,.12,u)*(1-ease(.91,1,u)))
        back.drawImage(f<.32?gold:pearl,px-z/2,py-z/2,z,z)
      }
    }
    // Light travels out from the topper. Nearby flakes catch it first.
    if(age>lightStart&&age<lightStart+1.71&&amount<.9){
      const [sx,sy]=project(v,0,.524,0)
      const t=(age-lightStart)/1.71
      const distance=size*(.045+1.27*t)
      const fade=ease(0,.09,t)*(1-ease(.55,1,t))*(1-amount)
      for(const [a,b,q,d,f] of halo){
        const px=x+size*(a-.5)*1.72,py=y+size*(b-.55)*1.21
        const delta=(Math.hypot(px-sx,py-sy)-distance)/size
        if(abs(delta)>.16)continue
        const light=fade*Math.exp(-delta*delta*170)*(.20+.54*f)
        const width=(4+q*q*13)*scale
        front.globalAlpha=light
        front.drawImage(d<.74?gold:pearl,px-width/2,py-width/2,width,width)
        if(q>.94)glint(front,px,py,width*.54,light)
      }
    }
    back.restore();front.restore()
  }
}
export function createScene() {
  const sky=document.querySelector('#sky'), lights=document.querySelector('#lights')
  let canvas=document.querySelector('#particles')
  const b=sky.getContext('2d'),c=lights.getContext('2d'),r=rng(8645)
  const dust=Array.from({length:1500},()=>[r()*TAU,r()**2,r()])
  const star=starDust()
  const drawSnow=snowField()
  let clouds=buildCloud(matchMedia('(pointer:coarse)').matches || innerWidth<730)
  let render
  try{if(globalThis.location?.hash!=='#canvas')render=initGL(canvas,clouds)}catch(e){console.warn('Canvas fallback',e)}
  function useCanvas(){
    if(!clouds)return
    const next=canvas.cloneNode()
    canvas.replaceWith(next);canvas=next
    sizeParticles(sky.width,sky.height)
    render=software(canvas,clouds)
    clouds=null
    document.body.dataset.renderer='canvas'
  }
  if(!render)useCanvas()
  else {
    document.body.dataset.renderer='webgl'
    canvas.addEventListener('webglcontextlost',useCanvas,{once:true})
  }
  // Limit only the CPU buffer. The star, light trail and snow stay full resolution.
  function sizeParticles(w,h){
    const scale=min(1,Math.sqrt(2100000/(w*h)))
    canvas.width=max(1,Math.round(w*scale))
    canvas.height=max(1,Math.round(h*scale))
  }
  function resize(v){
    for(const el of [lights,sky]){
      el.width=Math.round(v.w*v.dpr);el.height=Math.round(v.h*v.dpr)
    }
    if(document.body.dataset.renderer==='canvas')sizeParticles(sky.width,sky.height)
    else {canvas.width=sky.width;canvas.height=sky.height}
    for(const el of [b,c])el.setTransform(v.dpr,0,0,v.dpr,0,0)
  }
  function draw(v){
    const {time,age,amount,size,x,y,w,h}=v
    b.clearRect(0,0,w,h);c.clearRect(0,0,w,h)
    const fade=ease(2.8,5.7,age)*(1-ease(.08,.44,amount))
    const [cx,cy]=project(v,0,ground,0)
    const rootLight=ease(3.5,4.4,age)*(1-ease(.12,.42,amount))
    glow(b,cx,cy-size*.039,size*.080,'220,135,64',rootLight*.13,1.6)
    glow(b,cx,cy,size*.62,'240,161,62',fade*.12,.077)
    glow(b,cx,cy,size*.27,'255,212,119',fade*.22,.034)
    drawSnow(b,c,v)
    if(age>4.5 && amount<.44){
      for(let i=0;i<11;i++){
        const u=i/11-.46
        const [tx,ty]=project(v,0,branchY(u),0)
        const width=size*(.46-u)*.471+size*.03
        const light=ease(4.5+(u+.46)*2.65,5.25+(u+.46)*2.65,age)*(1-ease(.12,.44,amount))
        glow(b,tx,ty,width,'5,115,76',light*.0665,.32)
      }
    }
    try{render(v)}catch(error){
      if(document.body.dataset.renderer!=='webgl')throw error
      console.warn('Switching to Canvas',error)
      useCanvas()
      render(v)
    }
    intro(c,v,dust)
    twinkles(c,v,dust)
    crown(c,v,star)
  }
  return {resize,draw}
}
