// import {createAlbum} from './album.js' and link album.css. Requires #memories and img-src blob:.
// createAlbum({onChange(count), notify(message), onViewer(isViewing)}) returns:
// open(mode='tree'), focus(index=0), release(), get cards(), get count(), get viewing().
// Galaxy markers are tiny colored points with no image URLs.
// Preview = #photo-viewer dialog, management = #photo-album. Both match dialog[open].
// Local memory only. No network, local storage or backend. Only the open grid and viewer have live media URLs.

const pageSize = 24, sceneSize = 16
const icon = (path, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
const closeIcon = icon('M5 5l14 14M5 19L19 5')
const imageIcon = icon('M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2ZM2 17l6-6 5 5 3-3 6 6M17 8a1.5 1.5 0 1 0 0 .1', 23)

function dialog(id, name, markup) {
  const el = document.createElement('dialog')
  el.id = id
  el.setAttribute('aria-label', name)
  el.innerHTML = markup
  document.body.append(el)
  return el
}

// Use a compact grid thumbnail. Play videos and animated images from the original file.
async function processPhoto(file, edge) {
  if (file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name)) throw new Error('Unsupported format')
  const video = /^video\//.test(file.type) || /\.(mp4|m4v|mov|webm|ogv)$/i.test(file.name)
  const source = video ? document.createElement('video') : new Image()
  const local = URL.createObjectURL(file)
  const canvas = document.createElement('canvas')
  try {
    if(video){
      source.muted=true
      source.playsInline=true
      source.preload='auto'
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('Video timeout')),12000)
        source.onloadeddata=()=>{clearTimeout(timer);resolve()}
        source.onerror=()=>{clearTimeout(timer);reject(new Error('Unsupported video'))}
        source.src=local
      })
    }else{
      source.src=local
      await source.decode()
    }
    const w=video?source.videoWidth:source.naturalWidth,h=video?source.videoHeight:source.naturalHeight
    if (!w || !h) throw new Error('Empty image')
    const encode = async (longEdge, quality) => {
      const scale = Math.min(1, longEdge / Math.max(w, h))
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      const ctx = canvas.getContext('2d', {alpha: false})
      ctx.fillStyle = '#faf5e8'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (!blob) throw new Error('Cannot encode image')
      return blob
    }
    return {blob: await encode(edge, edge>300 ? .91 : .85), w, h, video, animated:!video && (/^image\/(gif|webp|apng|png|avif)$/i.test(file.type)||/\.(gif|webp|apng|png|avif)$/i.test(file.name))}
  } finally {
    canvas.width = canvas.height = 0
    source.removeAttribute('src')
    if(video)source.load()
    URL.revokeObjectURL(local)
  }
}

export function createAlbum({onChange = () => {}, notify = () => {}, onViewer = () => {}} = {}) {
  const layer = document.querySelector('#memories')
  const cards = []
  const items = []
  const album = dialog('photo-album', '我的相册', `
    <section class="album-panel">
      <header>
        <h2>我的相册</h2><span class="album-count"></span>
        <button type="button" aria-label="关闭相册" class="album-icon album-close">${closeIcon}</button>
      </header>
      <p class="album-private">${icon('M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3', 16)}
        <span>仅在此设备上显示，数量不限，分享链接不含相册。刷新或关闭后清空。</span>
      </p>
      <input type="file" accept="image/*,video/*,.heif,.heic" multiple hidden />
      <button type="button" class="album-add" autofocus>${imageIcon}<span>添加照片、动图或视频</span></button>
      <p role="status" class="album-status"></p>
      <div class="album-grid"></div>
      <div class="pages" hidden>
        <button type="button" class="page-prev" aria-label="上一页">‹</button>
        <output></output>
        <button type="button" class="page-next" aria-label="下一页">›</button>
      </div>
      <footer>
        <button type="button" class="album-clear">清空相册</button>
        <button type="button" class="album-done">回到圣诞树</button>
      </footer>
    </section>`)
  const viewer = dialog('photo-viewer', '照片预览', `
    <button type="button" class="album-icon album-close" aria-label="关闭照片" autofocus>${closeIcon}</button>
    <figure class="album-picture"><img draggable="false" alt="" /><video hidden muted loop playsinline></video></figure>
    <span id="view-tip"></span>
    <div class="album-controls">
      <button type="button" class="album-icon" aria-label="上一张">${icon('M15 5l-7 7 7 7')}</button>
      <output aria-live="polite"></output>
      <button type="button" class="album-icon play-album" aria-label="自动播放"></button>
      <button type="button" class="album-icon" aria-label="下一张">${icon('M9 5l7 7-7 7')}</button>
    </div>`)
  const grid = album.querySelector('.album-grid')
  const add = album.querySelector('.album-add')
  const input = album.querySelector('input')
  const clear = album.querySelector('.album-clear')
  const status = album.querySelector('.album-status')
  const photo = viewer.querySelector('img'), movie=viewer.querySelector('video')
  const [prev, play, next] = viewer.querySelectorAll('.album-controls button')
  let index = 0, loading = false, cancelled = false, confirmTimer = null, startPoint = null

  const pages=album.querySelector('.pages')
  let page=0, start=0, rotation=0, highRes, preview, revision=0, timer
  const gridUrls=[]
  function stopSlide(){
    clearInterval(timer)
    timer=null
    play.setAttribute('aria-label','自动播放')
    play.innerHTML=icon('M7 4v16l13-8Z')
  }
  play.onclick=()=>{
    if(timer)return stopSlide()
    play.innerHTML=icon('M8 5v14M16 5v14')
    play.setAttribute('aria-label','暂停播放')
    timer=setInterval(()=>{if(!document.hidden)show(index+1)},3600)
  }
  stopSlide()
  function clearPhoto(){
    revision++
    if(movie.hasAttribute('src')){
      movie.pause()
      movie.removeAttribute('src')
      movie.load()
    }
    movie.hidden=true
    photo.hidden=false
    photo.removeAttribute('src')
    for(const url of [highRes,preview])if(url)URL.revokeObjectURL(url)
    highRes=preview=null
  }
  // Only decode one large photo at a time, even during rapid swipes.
  let pending, decoding=false
  async function enlarge(file,token){
    pending={file,token}
    if(decoding)return
    decoding=true
    try{
      while(pending){
        const current=pending
        pending=null
        if(current.token!==revision)continue
        try{
          const {blob}=await processPhoto(current.file,1920)
          if(current.token===revision)photo.src=highRes=URL.createObjectURL(blob)
        }catch{ /* Keep the thumbnail if the original is no longer readable. */ }
      }
    }finally{decoding=false}
  }
  function show(i) {
    clearPhoto()
    index = ((i % items.length) + items.length) % items.length
    const item=items[index], token=revision
    if(item.video){
      photo.hidden=true
      movie.hidden=false
      movie.muted=true
      movie.src=preview=URL.createObjectURL(item.file)
      movie.play().catch(()=>{if(token===revision)movie.controls=true})
    }else if(item.animated){
      photo.src=preview=URL.createObjectURL(item.file)
    }else{
      photo.src=preview=URL.createObjectURL(item.blob)
      enlarge(item.file,token)
    }
    photo.alt = `第 ${index + 1} 张照片`
    viewer.querySelector('output').textContent = `${index + 1} / ${items.length}`
    prev.hidden = play.hidden = next.hidden = items.length === 1
  }

  function focus(i = 0, fromGrid = false) {
    if (viewer.open || (album.open && !fromGrid)) return
    if (loading) return notify('请先完成或停止导入',true)
    if (!items.length) return notify('先在相册里添加照片、动图或视频')
    viewer.classList.toggle('held',!fromGrid)
    show(Number.isInteger(i) ? i : 0)
    viewer.showModal()
    onViewer(true)
  }

  function release() {
    if (!viewer.open) return
    viewer.close()
    stopSlide()
    clearPhoto()
    startPoint = null
    onViewer(false)
  }

  viewer.querySelector('.album-close').onclick = release
  viewer.oncancel = e => { e.preventDefault(); release() }
  prev.onclick = () => show(index - 1)
  next.onclick = () => show(index + 1)
  viewer.onkeydown = e => {
    if(viewer.classList.contains('held'))return
    if(e.key===' ' && !play.hidden && e.target.tagName!=='BUTTON'){e.preventDefault();play.onclick()}
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      show(index + (e.key === 'ArrowRight' ? 1 : -1))
    }
    e.stopPropagation()
  }
  viewer.onpointerdown = e => {
    if(viewer.classList.contains('held'))return
    if (!e.isPrimary || e.target.closest('button, .album-controls')) return
    startPoint = {x: e.clientX, y: e.clientY, id: e.pointerId, background: e.target === viewer}
  }
  viewer.onpointercancel = () => { startPoint = null }
  viewer.onpointerup = e => {
    if (startPoint?.id !== e.pointerId) return
    const dx = e.clientX - startPoint.x, dy = e.clientY - startPoint.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(index + (dx > 0 ? -1 : 1))
    if (startPoint.background && e.target === viewer && Math.hypot(dx,dy) < 10) release()
    startPoint = null
  }

  function disarm() {
    clearTimeout(confirmTimer)
    confirmTimer = null
    clear.textContent = '清空相册'
  }

  function clearUrls(group){
    for(const url of group)URL.revokeObjectURL(url)
    group.length=0
  }
  function thumbnail(item,group){
    const img=new Image()
    img.src=URL.createObjectURL(item.blob)
    group.push(img.src)
    img.alt=''
    img.draggable=false
    img.width=item.w
    img.height=item.h
    return img
  }
  function sceneCards(){
    for(const card of cards)card.remove()
    cards.length=0
    for(let j=0;j<Math.min(sceneSize,items.length);j++){
      const i=(start+j)%items.length
      const card=document.createElement('span')
      card.className='memory-card'
      card.style.visibility='hidden'
      card.dataset.index=i
      const tones=['#79edff','#ffac72','#ee96ff','#7ef6c0','#ff83a0','#abafff','#ffdc83']
      card.style.color=tones[i%tones.length]
      card.multiplier=2+((i*17+7)%23)/22
      layer.append(card)
      cards.push(card)
    }
  }
  function rotatePhotos(dt){
    if(items.length<=sceneSize||loading||album.open||viewer.open)return
    rotation+=dt
    if(rotation<12||layer.querySelector('.aimed'))return
    rotation=0
    start=(start+sceneSize)%items.length
    sceneCards()
  }
  function renderGrid(){
    grid.replaceChildren()
    clearUrls(gridUrls)
    page=Math.min(page,Math.max(0,Math.ceil(items.length/pageSize)-1))
    pages.hidden=items.length<=pageSize
    pages.querySelector('output').textContent=(page+1)+' / '+Math.ceil(items.length/pageSize)
    pages.querySelector('.page-prev').disabled=page===0
    pages.querySelector('.page-next').disabled=(page+1)*pageSize>=items.length
    if(!album.open)return
    for(let i=page*pageSize;i<Math.min((page+1)*pageSize,items.length);i++){
      const row=document.createElement('div')
      row.className='album-tile'
      if(items[i].video)row.dataset.video='true'
      row.innerHTML='<button type="button"></button><button type="button" class="album-icon">'+icon('M6 6l12 12M6 18L18 6',16)+'</button>'
      row.firstElementChild.append(thumbnail(items[i],gridUrls))
      row.firstElementChild.setAttribute('aria-label','查看第 '+(i+1)+' 张照片')
      row.lastElementChild.setAttribute('aria-label','移除第 '+(i+1)+' 张照片')
      row.firstElementChild.onclick=()=>focus(i,true)
      row.lastElementChild.onclick=()=>{
        if(loading)return
        items.splice(i,1)
        disarm()
        status.textContent=''
        refresh()
        const pos=Math.min(i-page*pageSize,grid.children.length-1)
        ;(grid.children[pos]?.lastElementChild||add).focus()
      }
      grid.append(row)
    }
  }
  for(const [selector,step] of [['.page-prev',-1],['.page-next',1]]){
    pages.querySelector(selector).onclick=()=>{
      page=Math.max(0,page+step)
      renderGrid()
      grid.scrollTop=0
    }
  }
  function sync(){
    album.querySelector('.album-count').textContent=items.length+' 项'
    grid.inert=loading
    pages.inert=loading
    clear.disabled=loading||!items.length
    add.disabled=loading&&cancelled
    add.querySelector('span').textContent=loading?(cancelled?'正在停止…':'停止导入'):'添加照片、动图或视频'
  }
  function refresh(){
    start=rotation=0
    sync()
    sceneCards()
    renderGrid()
    onChange(items.length)
  }
  async function load(files){
    if(loading||viewer.open||!files.length)return
    cancelled=false
    loading=true
    disarm()
    sync()
    let added=0,failed=0
    try{
      for(const [i,file] of files.entries()){
        if(cancelled)break
        status.textContent='本机处理中 · '+(i+1)+' / '+files.length
        try{
          items.push({...await processPhoto(file,256),file})
          added++
        }catch{failed++}
        if(i===0||i%pageSize===pageSize-1){
          sync()
          if(!cards.length||cards.length<sceneSize)sceneCards()
          if(album.open&&page*pageSize+pageSize>=items.length)renderGrid()
        }
      }
    }finally{
      loading=false
      if(added)page=Math.max(0,Math.ceil(items.length/pageSize)-1)
      grid.scrollTop=0
      refresh()
      status.textContent=[cancelled&&'已停止',added&&('已添加 '+added+' 项'),failed&&(failed+' 项无法读取，请尝试 JPG、GIF 或 MP4')].filter(Boolean).join(' · ')
      if(!album.open)notify(status.textContent,!!failed)
    }
  }

  add.onclick = () => {
    if(!loading)return input.click()
    cancelled=true
    sync()
  }
  input.onchange = () => {
    const files = [...input.files]
    input.value = ''
    load(files)
  }
  album.ondragover = e => { e.preventDefault() }
  album.ondrop = e => {
    e.preventDefault()
    load([...e.dataTransfer.files])
  }
  clear.onclick = () => {
    if(loading)return
    if (!confirmTimer) {
      clear.textContent = '确认清空？'
      confirmTimer = setTimeout(disarm, 3500)
      return
    }
    disarm()
    items.length=0
    refresh()
    status.textContent = '已清空相册，原文件不受影响'
    add.focus()
  }
  album.onclose = ()=>{disarm();renderGrid()}
  album.onclick = e => { if (e.target === album) album.close() }
  album.querySelector('.album-close').onclick = album.querySelector('.album-done').onclick = () => album.close()
  album.onkeydown = e => e.stopPropagation()

  return {
    open(mode = 'tree') {
      release()
      if (album.open) return
      album.querySelector('.album-done').textContent = mode === 'galaxy' ? '回到星河' : '回到圣诞树'
      if (!loading) status.textContent = ''
      sync()
      album.showModal()
      renderGrid()
    },
    rotatePhotos,
    focus: i => focus(i),
    release,
    get count() { return items.length },
    get cards() { return cards },
    get viewing() { return viewer.open },
  }
}
