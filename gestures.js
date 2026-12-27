// Mirror coordinates only for display and motion. Pose recognition doesn't rely
// on a left/right classification, which can flip when a hand turns sideways.
const clamp = (n, limit) => Math.min(limit, Math.max(-limit, n))
function readHand(points, aspect) {
  if (!points || points.length!==21 || !points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))) return null
  const distance=(i,j)=>Math.hypot((points[i].x-points[j].x)*aspect,points[i].y-points[j].y)
  const length=distance(0,9), width=distance(5,17)
  const size=Math.max((length+width)*.5,.78*length,.82*width)
  if(size<.034)return null
  let straight=0,bent=0,indexStraight=false
  for(const root of [5,9,13,17]){
    const pip=root+1,tip=root+3
    const chain=distance(root,pip)+distance(pip,root+2)+distance(root+2,tip)
    const extension=distance(root,tip)/Math.max(.001,chain)
    const reach=(distance(0,tip)-distance(0,pip))/size
    if(extension>.79&&reach>.13){straight++;if(root===5)indexStraight=true}
    else if(extension<.73||reach<-.02||distance(root,tip)<.32*size)bent++
  }
  const center=axis=>[0,5,9,13,17].reduce((s,i)=>s+points[i][axis],0)/5
  const fist=bent>=3&&straight===0
  // Thumb and index overlap in projection in a fist; require space from palm.
  const gap=distance(4,8)/size
  const canPinch=(!fist||distance(8,0)>length*1.14) && distance(8,0)>length*.89 && distance(4,0)>length*.74 &&
    (straight>=1||distance(8,5)>.5*size)
  return {points,size,gap,canPinch,pointing:indexStraight&&bent>=2,x:1-center('x'),y:center('y'),
    pose:fist?'tree':straight>=3?'galaxy':null}
}

export function createHandTracker({onMode,onRotate,onZoom=()=>{},onPinch,onStatus,onFrame=()=>{},getState=()=>({mode:"tree",view:null,locked:false,busy:false})}) {
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  function nearest(list,ref,limit=.28){
    if(!ref)return null
    let best=null
    for(const h of list){
      const d=distance(h,ref)
      if(d<limit){limit=d;best=h}
    }
    return best
  }
  const open=h=>h.pose==='galaxy'&&h.gap>.58
  const point=h=>h.pointing&&h.gap>.37
  const touching=h=>h.canPinch&&h.gap<.36
  let aimHand,aimTime,anchor,spread,status,lastTime,openAt,armed,fistAt,soloAt
  let grip,gripAt,gripType,releaseAt,unlocked,quiet,pairedUntil,lastTouch,viewWas,firstView
  function resetMotion(){
    anchor=null;spread=0;openAt=fistAt=null
  }
  function resetGrip(){grip=null;gripAt=null;gripType=null}
  function reset(){
    aimHand=null;aimTime=soloAt=lastTime=lastTouch=-Infinity
    viewWas=status=null;firstView=quiet=pairedUntil=0
    releaseAt=null;unlocked=armed=false
    resetMotion();resetGrip()
  }
  reset()
  function update(result,time,aspect=1){
    const list=(result.landmarks||[]).map(p=>readHand(p,aspect)).filter(Boolean)
    const {mode,view,locked,busy}=getState()
    const dt=time-lastTime
    lastTime=time
    if(dt>320){resetMotion();resetGrip();releaseAt=null;armed=false}
    if(time-aimTime>720)aimHand=null
    if(list.length===2){pairedUntil=time+450;armed=false}
    if(list.length!==1)soloAt=-Infinity
    else if(soloAt===-Infinity)soloAt=time
    function frame(action,active,message){
      if(message!==status){
        status=message
        onStatus(list.length?'tracking':'ready',message)
      }
      onFrame(list.map(h=>h.points),active?.points,action,aspect)
    }
    function viewTransition(){
      resetMotion();resetGrip();armed=false;aimHand=null
      releaseAt=null;unlocked=false;quiet=time+350;firstView=time
      lastTouch=time;viewWas=view
    }
    if(viewWas!==view)viewTransition()
    if(busy){
      resetMotion();resetGrip();armed=false;aimHand=null
      return frame('idle',null,'关闭窗口后继续')
    }
    if(view){
      // A single-hand hold releases on separation. Two-hand viewing stays open
      // until fingers are visibly separated and a fresh pinch is completed.
      const contact=list.find(touching)
      if(view==='single'){
        const holding=list.find(h=>h.gap<.54&&h.canPinch)
        if(holding)lastTouch=time
        if(time-lastTouch>(list.length?180:380))onPinch('close')
        return frame('pinch',holding,'松开放回星河')
      }
      if(!unlocked){
        const separate=!list.length||(list.every(h=>h.gap>.55)&&list.some(h=>open(h)||point(h)||h.canPinch))
        if(separate){
          if(releaseAt===null)releaseAt=time
          if(time-releaseAt>=(list.length?135:650))unlocked=true
        }else releaseAt=null
      }
      if(unlocked&&time-firstView>=300&&contact){
        if(!grip||distance(contact,grip)>.27)gripAt=time
        grip=contact
        if(time-gripAt>=90){onPinch('close');resetGrip();quiet=time+500}
      }else resetGrip()
      return frame('view',contact||list[0],unlocked?'再捏一次返回':'松手后继续查看')
    }
    if(!list.length){
      resetMotion();resetGrip();armed=false
      return frame('idle',null,'请让手掌完整入镜')
    }
    // Assign roles by the extended index and continuity, never by detection order.
    const prior=nearest(list,aimHand)
    const pointers=list.filter(point)
    const pointer=mode==='galaxy'?(nearest(pointers,aimHand)||pointers.find(h=>!touching(h))):null
    const previous=pointer||prior
    const partner=list.find(h=>h!==previous&&touching(h))
    const dual=!!(locked&&aimHand&&partner&&(previous||time<pairedUntil))
    const one=!!(locked&&aimHand&&list.length===1&&time>=pairedUntil&&prior&&touching(prior))
    const confirm=dual?partner:one?prior:null
    if(confirm&&time>=quiet){
      const type=dual?'latched':'single'
      if(!grip||gripType!==type||distance(grip,confirm)>.28)gripAt=time
      grip=confirm;gripType=type
      armed=false;resetMotion()
      if(time-gripAt>=80){
        onPinch(type)
        lastTouch=time;resetGrip();quiet=time+300
      }
      return frame('aim',confirm,'正在确认')
    }
    resetGrip()
    if(pointer&&time>=quiet){
      aimHand=pointer;aimTime=time
      resetMotion();armed=false
      return frame('point',pointer,locked?'另一手捏合查看':'食指瞄准')
    }
    const pair=list.length===2&&list.every(open)
    const hand=list[0]
    if(list.some(touching)||time<quiet){
      armed=false;resetMotion()
      return frame('wait',list.find(touching)||hand,'先用食指瞄准')
    }
    if(pair){
      aimHand=null;anchor=null;fistAt=null
      if(openAt===null)openAt=time
      if(mode==='tree'&&time-openAt>=90)onMode('galaxy')
      const gap=Math.hypot((hand.x-list[1].x)*aspect,hand.y-list[1].y)
      if(mode==='galaxy'&&gap>.13){
        if(spread&&Math.abs(gap-spread)>.009){
          onZoom(Math.max(.78,Math.min(1.28,gap/spread)))
          spread=gap
        }
        if(!spread)spread=gap
      }else spread=0
      return frame('zoom',hand,'双掌开合 · 缩放星河')
    }
    spread=0
    if(list.length===2){
      resetMotion()
      return frame('wait',prior||hand,'食指瞄准 · 另一手捏合')
    }
    if(open(hand)){
      if(openAt===null)openAt=time
      if(time-openAt>=90&&mode==='tree')onMode('galaxy')
      if(time-openAt>=160&&time-soloAt>=160&&mode==='galaxy'){
        armed=true;aimHand=null
      }
    }else openAt=null
    if(hand.pose==='tree'&&mode==='galaxy'){
      anchor=null
      if(!armed){fistAt=null;return frame('wait',hand,'先单手张掌，再握拳')}
      if(fistAt===null)fistAt=time
      if(time-fistAt>=650){
        armed=false;fistAt=null;onMode('tree')
        return frame('tree',hand,'握拳 · 成树')
      }
      return frame('fist',hand,'握拳保持 0.65 秒')
    }
    fistAt=null
    const moving=mode==='tree'?hand.pose==='tree':open(hand)&&time-openAt>=90
    if(moving){
      if(anchor&&dt<245){
        const dx=hand.x-anchor.x,dy=hand.y-anchor.y
        const delta=Math.hypot(dx,dy),dead=Math.max(.0035,hand.size*.022)
        if(delta>.3)anchor=null
        else if(delta>dead){
          const gain=(1-Math.exp(-dt/(delta>.035?34:75)))*(1-dead/delta)
          anchor.x+=dx*gain;anchor.y+=dy*gain
          onRotate(clamp(dx*gain*6.8,.46),clamp(dy*gain*1.65,.14))
        }
      }
      if(!anchor)anchor={x:hand.x,y:hand.y}
    }else anchor=null
    if(open(hand)&&time-openAt>=150)return frame('galaxy',hand,'张掌 · 星河')
    return frame(moving?'tree':'wait',hand,moving?'握拳 · 成树':'等待手势')
  }
  return {update,reset(){
    if(getState().view)onPinch('close')
    reset();onFrame([],null,'idle',1)
  }}
}

// Called by the classic worker (MediaPipe's WASM loader uses importScripts)
// and as a compatibility fallback on devices without worker WebGL.
export async function createDetector() {
  const {FilesetResolver, HandLandmarker} = await import('./vendor/vision_bundle.mjs')
  const assets = new URL('./vendor/', import.meta.url)
  const files = await FilesetResolver.forVisionTasks(new URL('wasm', assets).href)
  return HandLandmarker.createFromOptions(files, {
    baseOptions: {
      modelAssetPath: new URL('hand_landmarker.task', assets).href,
      delegate: 'CPU'
    },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.46,
    minHandPresenceConfidence: 0.46,
    minTrackingConfidence: 0.45
  })
}

function stopTracks(stream) {
  stream?.getTracks().forEach(track => track.stop())
}

function cameraError(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError': return '未获摄像头权限，可用触控或鼠标'
    case 'NotFoundError': return '没有找到摄像头，可用触控或鼠标'
    case 'NotReadableError': return '摄像头被占用，请稍后重试'
    default: return '摄像头启动失败，可用触控或鼠标'
  }
}

export function createGestures({onMode, onRotate, onZoom, onPinch, onStatus, onFrame, getState}) {
  const tracker = createHandTracker({onMode, onRotate, onZoom, onPinch, onStatus, onFrame, getState})
  let active
  function stop(reason) {
    if (!active) return
    const session = active
    active = null
    window.removeEventListener('pagehide', session.hide)
    document.removeEventListener('visibilitychange', session.hide)
    cancelAnimationFrame(session.raf)
    clearTimeout(session.deadline)
    clearTimeout(session.stall)
    session.worker?.terminate()
    stopTracks(session.stream)
    session.video.pause()
    session.video.srcObject = null
    session.video.remove()
    session.detector?.close()
    tracker.reset()
    session.finish()
    if (typeof reason === 'string') onStatus('error', reason)
    else onStatus('off', '手势已关闭')
  }

  async function start() {
    if (active) return active.ready
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      onStatus('error', window.isSecureContext ? '浏览器不支持摄像头' : '请通过 HTTPS 或本机地址开启手势')
      return
    }
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.className = 'camera-source'
    video.setAttribute('aria-hidden','true')
    const session = {video, hide: e => {
      if (e.type === 'pagehide' || document.hidden) stop()
    }}
    active = session
    session.ready = new Promise(resolve => { session.finish = resolve })
    document.addEventListener('visibilitychange', session.hide)
    window.addEventListener('pagehide', session.hide)
    onStatus('loading', '请允许使用摄像头')
    const fail = message => { if (active === session) stop(message) }

    function begin() {
      if (active !== session) return
      clearTimeout(session.deadline)
      clearTimeout(session.stall)
      onStatus('ready', '请让手掌完整入镜')
      session.finish()
      let lastTime = -1, lastFrame = -Infinity, busy = false
      const worker = session.worker
      const receive = (result, time) => {
        if (active !== session || worker !== session.worker) return
        busy = false
        clearTimeout(session.stall)
        tracker.update(result, time, video.videoWidth / video.videoHeight)
      }
      if (worker) worker.onmessage = ({data}) => {
        if (data.error) fallback()
        else receive(data.result, data.time)
      }
      // Use the newest frame only. Never queue work when inference runs slowly.
      async function loop(time) {
        if (active !== session || worker !== session.worker) return
        session.raf = requestAnimationFrame(loop)
        if (busy || video.readyState < 2 || video.currentTime === lastTime ||
            time - lastFrame < (worker ? 30 : 45)) return
        lastFrame = time
        lastTime = video.currentTime
        busy = true
        try {
          if (worker) {
            session.stall=setTimeout(fallback,2500)
            const frame = await createImageBitmap(video)
            if (active !== session || worker !== session.worker) return frame.close()
            worker.postMessage({frame, time}, [frame])
          } else {
            receive(session.detector.detectForVideo(video, time), time)
          }
        } catch {
          if (worker) fallback()
          else fail('手势识别中断，请重新开启')
        }
      }
      session.raf = requestAnimationFrame(loop)
    }

    async function fallback() {
      if (active !== session || session.fallback) return
      session.fallback = true
      clearTimeout(session.deadline)
      clearTimeout(session.stall)
      session.worker?.terminate()
      session.worker = null
      tracker.reset()
      onStatus('loading', '正在启动本地识别')
      session.deadline = setTimeout(() => fail('手势加载超时，请重试'), 45000)
      try {
        const detector = await createDetector()
        if (active !== session) return detector.close()
        session.detector = detector
        begin()
      } catch {
        fail('无法加载手势模型，可用触控或鼠标')
      }
    }

    async function enable() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false, video: {
            facingMode: 'user', width: {ideal: 640}, height: {ideal: 480},
            frameRate: {ideal: 30, max: 30}
          }
        })
        // Permission can arrive after the user cancels the request.
        if (active !== session) return stopTracks(stream)
        session.stream = stream
        stream.getVideoTracks()[0].onended = () => fail('摄像头已断开')
        video.srcObject = stream
        document.body.appendChild(video)
        await video.play()
      } catch (error) {
        return fail(cameraError(error))
      }
      if (active !== session) return
      if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) return fallback()
      onStatus('loading', '正在加载本地手势模型')
      try {
        const worker = new Worker(new URL('./gestures-worker.js', import.meta.url))
        session.worker = worker
        session.deadline = setTimeout(fallback, 12000)
        worker.onerror = fallback
        worker.onmessage = ({data}) => {
          if (session.worker !== worker) return
          if (data.ready) begin()
          else fallback()
        }
      } catch {
        fallback()
      }
    }
    enable()
    return session.ready
  }
  return {start, stop}
}
