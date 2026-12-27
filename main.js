import {createScene,layout,project,ease,clamp} from './scene.js'
import {createGestures} from './gestures.js'
import {createAlbum} from './album.js'

const $ = id=>document.getElementById(id)
const body=document.body,stage=$('stage'), guide=$('guide'), greeting=$('greeting')

// One light touch unlocks sound and starts both the clock and the animation.
// Browsers require this gesture before allowing audible autoplay.
const bgm=$('bgm'), soundEntry=$('sound-entry')
let awaitingEntry=!!soundEntry, bgmStarted=false
function setupEntryArt(screen){
  const canvas=screen.querySelector('#entry-canvas'),c=canvas.getContext('2d'),TAU=Math.PI*2
  let w=0,h=0,dpr=1,frame=0,start=performance.now(),leaving=false,leaveAt=0,dead=false,px=.5,py=.5,tx=.5,ty=.5
  function resize(){dpr=Math.min(2,devicePixelRatio||1);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  function glow(x,y,r,color,alpha){
    if(alpha<=0||r<=0)return
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${color},${alpha})`);g.addColorStop(.22,`rgba(${color},${alpha*.48})`);g.addColorStop(.58,`rgba(${color},${alpha*.10})`);g.addColorStop(1,`rgba(${color},0)`)
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  function sparkle(x,y,r,alpha,rot=0){
    if(r<=0||alpha<=0)return
    c.save();c.translate(x,y);c.rotate(rot);c.globalCompositeOperation='lighter';c.fillStyle=`rgba(255,232,162,${alpha})`
    c.beginPath();c.moveTo(0,-r);c.quadraticCurveTo(r*.075,-r*.075,r,0);c.quadraticCurveTo(r*.075,r*.075,0,r);c.quadraticCurveTo(-r*.075,r*.075,-r,0);c.quadraticCurveTo(-r*.075,-r*.075,0,-r);c.fill()
    c.globalAlpha=.55;c.rotate(.78);const q=r*.36;c.beginPath();c.moveTo(0,-q);c.quadraticCurveTo(q*.08,-q*.08,q,0);c.quadraticCurveTo(q*.08,q*.08,0,q);c.quadraticCurveTo(-q*.08,q*.08,-q,0);c.quadraticCurveTo(-q*.08,-q*.08,0,-q);c.fill();c.restore()
  }
  function goldline(t,now){
    // Pure black, one warm-gold S-filament. No background colour or extra ornament.
    c.setTransform(dpr,0,0,dpr,0,0);c.globalCompositeOperation='source-over';c.globalAlpha=1;c.fillStyle='#000';c.fillRect(0,0,w,h)
    const base=Math.min(w,h),cx=w*.5,cy=h*.5+(py-.5)*7
    const span=Math.min(w*.68,base*.84),amp=Math.min(h*.105,92)*(1+(px-.5)*.045)*(1+.028*Math.sin(t*.72))
    const l=leaving?Math.min(1,(now-leaveAt)/560):0,expand=1+l*1.35
    const pt=u=>[cx+(u-.5)*span,cy-Math.sin((u-.5)*TAU)*amp*expand+Math.sin(t*.56+u*2.8)*2.4*(1-l)]
    // A fine continuous gold thread, fading into black at both tips.
    const grad=c.createLinearGradient(cx-span*.5,0,cx+span*.5,0)
    grad.addColorStop(0,'rgba(255,197,84,0)');grad.addColorStop(.10,'rgba(235,172,64,.21)');grad.addColorStop(.32,'rgba(255,211,119,.62)');grad.addColorStop(.5,'rgba(255,225,158,.76)');grad.addColorStop(.68,'rgba(255,211,119,.62)');grad.addColorStop(.90,'rgba(235,172,64,.21)');grad.addColorStop(1,'rgba(255,197,84,0)')
    c.save();c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round';c.strokeStyle=grad;c.lineWidth=1.15;c.beginPath();for(let i=0;i<=200;i++){const [x,y]=pt(i/200);i?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()
    // One tiny champagne-gold glint travels along the thread, leaving only a short gold trail.
    const head=(t*.092+now*0.000092)%1,n=50
    for(let i=0;i<n;i++){
      const u1=(head-i/200+1)%1,u0=(head-(i+1)/200+1)%1,a=.86*Math.pow(1-i/n,2.35)*(1-l*.92)
      const [x0,y0]=pt(u0),[x1,y1]=pt(u1)
      c.strokeStyle=`rgba(${i<5?'255,232,174':'255,203,105'},${a})`;c.lineWidth=.8+(1-i/n)*1.85;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()
    }
    const [hx,hy]=pt(head)
    glow(hx,hy,base*.050*(1+.12*Math.sin(t*1.8)),'255,196,83',(.18+.025*Math.sin(t*1.8))*(1-l))
    glow(hx,hy,base*.018,'255,224,151',.30*(1-l))
    sparkle(hx,hy,base*.0105*(1+.09*Math.sin(t*2.2)),.96*(1-l),t*.12)
    c.restore()
  }
  let previous=start
  function loop(now){
    if(dead)return
    const dt=Math.min(50,now-previous);previous=now
    const k=1-Math.exp(-dt*.012);px+=(tx-px)*k;py+=(ty-py)*k
    goldline((now-start)/1000,now)
    frame=requestAnimationFrame(loop)
  }
  const move=e=>{tx=e.clientX/w;ty=e.clientY/h},leave=()=>{tx=.5;ty=.5}
  screen.addEventListener('pointermove',move);screen.addEventListener('pointerleave',leave);window.addEventListener('resize',resize)
  resize();frame=requestAnimationFrame(loop)
  return ()=>{
    if(leaving)return
    leaving=true;leaveAt=performance.now();screen.classList.add('leaving')
    setTimeout(()=>{dead=true;cancelAnimationFrame(frame);screen.remove();window.removeEventListener('resize',resize)},520)
  }
}
const closeEntry=soundEntry?setupEntryArt(soundEntry):()=>{}
let entryStarting=false
function playBgm(){if(bgm){const pending=bgm.play();if(pending)pending.catch(()=>{});return pending}}
function revealOpening(){
  if(!awaitingEntry)return
  awaitingEntry=false
  closeEntry()
}
function enterWithSound(){
  if(!awaitingEntry||entryStarting)return
  entryStarting=true
  if(!bgm)return revealOpening()
  bgm.muted=false;bgm.volume=1;bgm.currentTime=0;bgmStarted=true
  let request
  try{request=bgm.play()}catch{return revealOpening()}
  // Hold the golden line until real playback starts, even on a slow network.
  if(request&&typeof request.then==='function')request.then(revealOpening,revealOpening)
  else revealOpening()
}
if(soundEntry){
  soundEntry.addEventListener('click',enterWithSound)
  soundEntry.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();enterWithSound()}})
}
if(bgm)document.addEventListener('visibilitychange',()=>{if(document.hidden)bgm.pause();else if(bgmStarted&&!awaitingEntry)playBgm()})
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
// Renderer selection (#canvas) is independent of the opening sequence.
const entry=window.location?.hash
const direct=entry==='#tree'||(reduced&&entry!=='#intro')
const scene=createScene()
const startAge=2.75, ageRate=1.2, openingDuration=7.8, restScale=1.10, mix=(a,b,t)=>a+(b-a)*t
let elapsed=0
const v={time:0,age:direct?13:startAge,grow:direct?1.14:0,amount:0,yaw:0,pitch:0,variant:0}
let base, targetYaw=0,targetPitch=0,zoom=1,targetZoom=1,morph=0,mode='tree',cam=false
let last=0,playing=true,notifyTimer,grabbed=null,aim=null,auto=0
const blocked=()=>!!document.querySelector('dialog[open]')
const defaultHint='拖动旋转 · 双击切换场景'
// Keep the controls and their accessible names available in both views.
let hints=false
function toggleHints(){
  hints=!hints
  body.classList.toggle('with-hints',hints)
  $('hints').setAttribute('aria-pressed',String(hints))
  $('hints').setAttribute('aria-label',hints?'隐藏文字提示':'显示文字提示')
  if(!hints)$('toast').classList.remove('show')
}
$('hints').onclick=toggleHints
function notify(message,important=false) {
  $('toast').classList.toggle('important',important)
  clearTimeout(notifyTimer)
  $('toast').textContent=message
  $('toast').classList.add('show')
  notifyTimer=setTimeout(()=>$('toast').classList.remove('show'),3000)
}
const share=$('share')
if(window.location.protocol==='https:' && !['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)){
  share.hidden=false
  share.onclick=async()=>{
    const url=window.location.origin+window.location.pathname
    if(navigator.share){
      try{return await navigator.share({title:'Merry Christmas',url})}
      catch(error){if(error.name==='AbortError')return}
    }
    try{
      await navigator.clipboard.writeText(url)
      notify('已复制网址，不含照片',true)
    }catch{window.prompt('复制网站链接，链接不含照片',url)}
  }
}
const pointer=$('pointer')
let picked=null,lastAim=-Infinity,orbit=0,aimIntro=false
function clearAim(){
  aim=null;lastAim=-Infinity
  picked?.classList.remove('aimed')
  picked=null
  pointer.hidden=true
  $('memories').classList.remove('seeking')
}
function aimAt(points){
  if(!points||mode!=='galaxy'||v.amount<.9||blocked()||!album.cards.length)return clearAim()
  lastAim=performance.now()
  const x=clamp((1-points[8].x-.07)/.86,0,1)*v.w
  const y=clamp((points[8].y-.07)/.81,0,1)*v.h
  aim=aim?{x:mix(aim.x,x,.61),y:mix(aim.y,y,.61)}:{x,y}
  refreshPointer()
}
function refreshPointer(){
  if(!aim)return
  if(blocked()||mode!=='galaxy'||!cam||performance.now()-lastAim>720)return clearAim()
  const reach=clamp(Math.min(v.w,v.h)*.073,34,90)
  let near=null,best=reach
  for(const card of album.cards){
    if(card.style.visibility!=='visible')continue
    const d=Math.hypot(aim.x-card.cx,aim.y-card.cy)-(card===picked?8:0)
    if(d<best){best=d;near=card}
  }
  if(near!==picked){
    picked?.classList.remove('aimed')
    picked=near
    picked?.classList.add('aimed')
  }
  const x=clamp(picked?.cx??aim.x,15,v.w-15),y=clamp(picked?.cy??aim.y,15,v.h-15)
  pointer.hidden=false
  $('memories').classList.add('seeking')
  pointer.classList.toggle('lock',!!picked)
  if(picked)pointer.dataset.label='第 '+(Number(picked.dataset.index)+1)+' 项 · 另一手捏合查看'
  pointer.classList.toggle('flip',y>v.h-130)
  pointer.classList.toggle('left',x<100)
  pointer.classList.toggle('right',x>v.w-100)
  pointer.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'
}
const monitor=$('monitor'), skeleton=$('skeleton')
const lines=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]
function drawHands(list,active,action,aspect){
  if(action==='point')aimAt(active)
  else if(['tree','zoom','galaxy','pinch','view'].includes(action))clearAim()
  if(action==='fist'&&monitor.dataset.action!=='fist')notify('保持握拳 0.65 秒，回到圣诞树',true)
  if(monitor.dataset.action==='fist'&&action!=='fist')$('toast').classList.remove('show')
  if(cam&&!aimIntro&&mode==='galaxy'&&album.count&&v.amount>.9&&!blocked()&&action==='galaxy'){
    aimIntro=true;notify('右手食指瞄准，金圈出现后左手捏合',true)
  }
  if(aim)$('toast').classList.remove('show')
  const c=skeleton.getContext('2d'),w=skeleton.width,h=skeleton.height
  c.clearRect(0,0,w,h)
  monitor.dataset.action=action
  if(action==='point'&&mode==='tree')$('tracking').textContent='张掌进入星河'
  if(action==='point'&&mode==='galaxy')$('tracking').textContent=picked?'另一手捏合查看':'食指瞄准'
  if(!list.length)return
  const space=hints&&!album.viewing?64:0
  const width=Math.min(w,(h-space)*aspect),height=width/aspect
  const x=p=>w/2+(.5-p.x)*width,y=p=>(h-space)/2+(p.y-.5)*height
  c.lineCap=c.lineJoin='round'
  for(const hand of list){
    const selected=active===hand
    const accent=['pinch','aim','view'].includes(action)?'#ffdf9d':'#98f6d8'
    c.globalAlpha=selected?1:.46
    c.lineWidth=selected?3:2
    c.strokeStyle=selected?accent:'#c5d6df'
    c.beginPath()
    for(const [start,...chain] of lines){
      c.moveTo(x(hand[start]),y(hand[start]))
      for(const j of chain)c.lineTo(x(hand[j]),y(hand[j]))
    }
    c.stroke()
    hand.forEach((p,i)=>{
      const tip=i>0&&i%4===0
      c.fillStyle=tip?'#fffef1':'#d7eae4'
      c.beginPath();c.arc(x(p),y(p),tip?5:3.25,0,Math.PI*2);c.fill()
    })
    if(selected&&(action==='pinch'||action==='aim')){
      c.beginPath()
      c.arc((x(hand[4])+x(hand[8]))/2,(y(hand[4])+y(hand[8]))/2,15,0,Math.PI*2)
      c.stroke()
    }
  }
  c.globalAlpha=1
}

const album=createAlbum({
  notify,
  onChange(n){
    $('photos').lastElementChild.textContent=n?'相册 '+n:'添加影像'
    clearAim()
  },
  onViewer(open){
    clearAim()
    if(!open)grabbed=null
    if(cam)(open?$('photo-viewer'):body).append(monitor)
  }
})
function placePhotos(dt){
  if(!album.cards.length)return
  const fade=ease(.85,1,v.amount)
  if(!aim&&!blocked())orbit+=dt*(reduced?.06:1)*.054
  const particle=Math.max(1.35/v.dpr,.72,.93*Math.pow(v.size/620,.9))
  album.cards.forEach((card,i)=>{
    if(mode!=='galaxy'||!fade){card.style.visibility='hidden';card.classList.remove('aimed');return}
    const b=i*2.4+orbit+.42
    const r=.22+.14*(i%5)
    const [x,y,z]=project(v,Math.sin(b)*r,.25*Math.sin(i*1.97+.52),Math.cos(b)*r)
    card.cx=x;card.cy=y
    card.style.setProperty('--diameter',(particle*card.multiplier).toFixed(2)+'px')
    card.style.visibility=x>10&&x<v.w-10&&y>12&&y<v.h-77?'visible':'hidden'
    card.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'
    card.style.opacity=fade*(.94+.06*z)
  })
  refreshPointer()
}
function scaleView(factor){
  if(playing||blocked())return
  targetZoom=mode==='galaxy'?clamp(targetZoom*factor,.42,3.2):clamp(targetZoom*factor,.58,2.05)
}
function setMode(next) {
  if(blocked()||playing||next===mode)return
  clearAim()
  mode=next
  body.classList.toggle('galaxy',mode==='galaxy')
  $('mode').lastElementChild.textContent=mode==='galaxy'?'聚成树形':'散为星河'
  targetPitch=next==='galaxy'?-.48:0;targetZoom=1
}
function toggleMode(){setMode(mode==='tree'?'galaxy':'tree')}
function rotate(dx,dy){
  if(playing||blocked()||aim)return
  targetYaw+=dx
  targetPitch=clamp(targetPitch+dy,-.56,.56)
}
const hands=createGestures({
  onMode:setMode,onRotate:rotate,onFrame:drawHands,
  onZoom(factor){if(mode==='galaxy')scaleView(factor)},
  getState:()=>({mode,view:grabbed,locked:!!picked&&performance.now()-lastAim<720,busy:playing||(blocked()&&!grabbed)}),
  onPinch(type){
    if(type==='close'){if(grabbed)album.release();return}
    if(blocked()||playing||mode!=='galaxy'||!picked||performance.now()-lastAim>=720)return
    if(!picked.isConnected||picked.style.visibility!=='visible')return
    const id=Number(picked.dataset.index)
    clearAim()
    album.focus(id)
    if(album.viewing){
      grabbed=type
      $('view-tip').textContent=type==='latched'?'松开可继续看 · 再捏一次返回星河':'松开手指返回星河'
    }
  },
  onStatus(state,message){
    cam=!['off','error'].includes(state)
    monitor.hidden=!cam
    body.classList.toggle('camera',cam)
    monitor.dataset.state=state
    $('tracking').textContent=message
    if(!cam){clearAim();aimIntro=false;body.append(monitor)}
    $('hand').classList.toggle('on',cam)
    $('hand').setAttribute('aria-pressed',String(cam))
    $('hand').lastElementChild.textContent=cam?(state==='loading'?'取消开启':'关闭手势'):'开启手势'
    $('instruction').classList.toggle('active',cam)
    $('instruction').textContent=cam?'食指瞄准 · 另一手捏合 · 单手张掌后握拳成树':defaultHint
    $('hand').classList.toggle('error',state==='error')
    $('hand').setAttribute('aria-label',state==='error'?message:$('hand').lastElementChild.textContent)
    if(!cam)notify(message,state==='error')
  }
})
let forceDraw=true
function resize(){
  forceDraw=true
  base=layout(innerWidth,innerHeight)
  Object.assign(v,base)
  // Supersample 1x displays and use native 2x/3x density within the pixel budget.
  const ratio=Math.min(3,Math.max(2,devicePixelRatio||1))
  v.dpr=Math.min(ratio,Math.sqrt(16400000/(v.w*v.h)))
  scene.resize(v)
}
function finish(){
  playing=false
  elapsed=openingDuration
  v.time=Math.max(v.time,openingDuration)
  v.age=Math.max(12.12,v.age);v.grow=1.14
  targetYaw=targetPitch=auto=0
  zoom=targetZoom=1
  morph=0;v.amount=0
  v.yaw=0;v.pitch=0
  greeting.style.opacity=''
  greeting.style.transform=''
  body.classList.remove('opening')
  $('base').inert=false
}
function replay(){
  hands.stop();setMode('tree')
  last=elapsed=0;v.time=0;v.age=startAge;v.grow=0
  touches.clear();tap=lastTap=null
  targetYaw=targetPitch=auto=0
  v.yaw=v.pitch=v.amount=morph=0
  targetZoom=zoom=1
  v.x=base.x;v.y=base.y;v.size=base.size*1.066
  greeting.style.opacity='0'
  greeting.style.transform='translate(-50%, calc(-50% + 12px))'
  playing=true
  $('base').inert=true
  body.classList.add('opening')
  $('toast').classList.remove('show')
}
$('hand').onclick=()=>{if(cam)hands.stop();else hands.start()}
$('mode').onclick=toggleMode
$('photos').onclick=()=>album.open(mode)
$('help').onclick=()=>guide.showModal()
guide.onclick=e=>{
  const r=guide.getBoundingClientRect()
  if(e.target.closest('button')||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close()
}
$('skip').onclick=finish
$('replay').onclick=replay
const touches=new Map()
let tap, lastTap, distance
const gap=()=>{
  const [a,b]=Array.from(touches.values())
  return Math.hypot(a.x-b.x,a.y-b.y)
}
stage.onpointerdown=e=>{
  if(e.target.closest('button')||e.button!==0||playing)return
  stage.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(touches.size===2){distance=gap();tap=null;lastTap=null}
  else tap={x:e.clientX,y:e.clientY,time:performance.now()}
}
stage.onpointermove=e=>{
  const old=touches.get(e.pointerId)
  if(!old)return
  const x=e.clientX,y=e.clientY
  touches.set(e.pointerId,{x,y})
  if(touches.size>1){
    const d=gap()
    if(distance>5)scaleView(d/distance)
    distance=d
  }else{
    if(tap&&Math.hypot(x-tap.x,y-tap.y)>7)tap=null
    rotate((x-old.x)*4.4/base.size,(y-old.y)*1.8/base.size)
  }
}
stage.onpointerup=e=>{
  if(!touches.delete(e.pointerId))return
  if(tap&&performance.now()-tap.time<320){
    if(lastTap&&tap.time-lastTap.time<350&&Math.hypot(tap.x-lastTap.x,tap.y-lastTap.y)<28){
      toggleMode();lastTap=null
    }else lastTap=tap
  }
  tap=null
}
stage.onpointercancel=stage.onlostpointercapture=e=>{touches.delete(e.pointerId)}
stage.addEventListener('wheel',e=>{
  if(playing||blocked())return
  e.preventDefault()
  scaleView(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0018)))
},{passive:false})
window.addEventListener('keydown',e=>{
  if(blocked()||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='KeyH'&&!e.repeat){toggleHints();return}
  if(e.code==='Escape'||e.code==='Home'){
    if(playing)finish()
    else {targetYaw=targetPitch=auto=0;targetZoom=1;setMode('tree')}
    return
  }
  if(e.target.closest('button')&&['Space','Enter'].includes(e.code))return
  if(e.code==='Space'){e.preventDefault();playing?finish():toggleMode()}
  if(e.code==='ArrowLeft')rotate(-.38,0)
  if(e.code==='ArrowRight')rotate(.38,0)
  if(e.code==='KeyR')replay()
})
window.addEventListener('resize',resize)
// Monitor changes can alter density without changing the CSS viewport.
function watchDensity(){
  const query=matchMedia('(resolution: '+(devicePixelRatio||1)+'dppx)')
  query.addEventListener?.('change',()=>{resize();watchDensity()},{once:true})
}
watchDensity()
document.addEventListener('visibilitychange',()=>{
  last=0
  touches.clear()
  tap=lastTap=null
})
let failed=false
function update(now){
  if(failed)return
  requestAnimationFrame(update)
  if(document.hidden||awaitingEntry)return
  // Keep WebGL synchronized with the display, including 90/120/144 Hz panels.
  if(last&&now-last<32&&((reduced&&!playing)||body.dataset.renderer==='canvas'))return
  const dt=last?Math.min(.25,(now-last)/1000):0
  last=now
  if(blocked()&&!forceDraw)return
  forceDraw=false
  if(!blocked()){
    if(playing){
      elapsed+=dt
      v.time=elapsed
      v.age=startAge+elapsed*ageRate
      const tx=clamp((Math.min(elapsed,openingDuration)-.22)/4.33)
      const head=tx*.82+.18*tx*tx*(3-2*tx)
      v.grow=1.14*head
      const title=ease(6.68,7.38,elapsed)
      greeting.style.opacity=title.toFixed(3)
      greeting.style.transform='translate(-50%, calc(-50% + '+((1-ease(6.68,7.55,elapsed))*12).toFixed(2)+'px))'
      if(elapsed>=openingDuration)finish()
    }else{
      v.time+=dt*(reduced?.06:1)
      if(v.age<12)v.age+=dt
      v.grow=1.14
    }
    if(mode==='galaxy'&&!touches.size&&!cam&&!reduced)auto+=dt*.069
  }
  const target=mode==='tree'?0:1
  morph=reduced?target:clamp(morph+(target===1?1:-1)*dt*(cam?1.38:.8))
  v.amount=ease(0,1,morph)
  body.classList.toggle('zoomed',zoom>1.22)
  if(playing){
    const g=Math.min(elapsed,openingDuration), cam=ease(.05,7.18,g), settle=1-cam
    v.yaw=mix(-.058,.002,cam)+.0075*Math.sin(g*.43+.7)*settle
    v.pitch=mix(.024,-.006,cam)+.0045*Math.sin(g*.52+.4)*settle
    zoom=1
    v.x=base.x-base.size*.016*settle
    v.y=base.y+base.size*.022*settle
    v.size=base.size*(1.066+.034*cam+.0032*Math.sin(g*.58-.3)*settle)
  }else{
    const easeIn=aim?0:1-Math.exp(-dt*(cam?15:9))
    v.yaw+=(targetYaw+auto-v.yaw)*easeIn
    v.pitch+=(targetPitch-v.pitch)*easeIn
    zoom+=(targetZoom-zoom)*easeIn
    const rest=1+(restScale-1)*(1-v.amount)
    const focus=Math.max(v.amount,ease(1,1.55,zoom))
    v.x=base.x+(base.w/2-base.x)*focus
    v.y=base.y+(base.h/2-base.y)*v.amount
    v.size=base.size*rest*zoom*(1-v.amount*(v.tall?.26:.04))
  }
  try{
    scene.draw(v)
    body.classList.remove('pending')
  }catch(error){
    body.classList.add('pending')
    body.classList.add('failed')
    console.error(error)
    hands.stop()
    failed=true
    return
  }
  if(mode==='galaxy'&&v.amount===1&&!blocked()&&!aim)album.rotatePhotos(dt)
  placePhotos(dt)
}
resize()
if(direct)finish()
else $('base').inert=true
// Draw synchronously even if the tab's animation clock starts late.
update(performance.now())
