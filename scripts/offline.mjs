// Assemble a file:// edition with embedded fonts, WASM and model.
// Blob workers are created only from these checked-in sources.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=file=>readFileSync(file,'utf8')
const b64=file=>readFileSync(file).toString('base64')
const style=(read('style.css')+read('album.css')).replace('./fonts/cormorant-garamond.woff2','data:font/woff2;base64,'+b64('fonts/cormorant-garamond.woff2'))
const payload={
 vision:b64('vendor/vision_bundle.mjs'),model:b64('vendor/hand_landmarker.task'),
 simd:b64('vendor/wasm/vision_wasm_internal.wasm'),simdJS:b64('vendor/wasm/vision_wasm_internal.js'),
 plain:b64('vendor/wasm/vision_wasm_nosimd_internal.wasm'),plainJS:b64('vendor/wasm/vision_wasm_nosimd_internal.js')
}
const loader=`
function embedded(key,type){
  if(!files[key]){
    if(typeof loadPayload==="function")loadPayload()
    const raw=atob(payload[key])
    const buf=new Uint8Array(raw.length)
    for(let i=0;i<buf.length;i++)buf[i]=raw.charCodeAt(i)
    blobs[key]=new Blob([buf],{type})
    files[key]=URL.createObjectURL(blobs[key])
    delete payload[key]
  }
  return files[key]
}
async function createDetector(){
  const {FilesetResolver,HandLandmarker}=await import(embedded('vision','text/javascript'))
  const variant=await FilesetResolver.isSimdSupported()?'simd':'plain'
  const binary=embedded(variant,'application/wasm')
  const wasmLoaderPath=embedded(variant+'JS','text/javascript')
  return HandLandmarker.createFromOptions({wasmLoaderPath,wasmBinaryPath:binary},{
    baseOptions:{modelAssetPath:embedded('model','application/octet-stream'),delegate:'CPU'},
    runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.46,
    minHandPresenceConfidence:.46,minTrackingConfidence:.45
  })
}
`
const worker=read('gestures-worker.js').replace("const {createDetector} = await import('./gestures.js')",'')
const workerSource='const payload={},files=Object.create(null),blobs=Object.create(null);'+loader+';self.onmessage=({data})=>{for(const [key,blob] of Object.entries(data))files[key]=URL.createObjectURL(blob);'+worker+'\n}'
const gestures=read('gestures.js').replace(/export async function createDetector[\s\S]*?\n\}/,loader)
  .replace("new Worker(new URL('./gestures-worker.js', import.meta.url))", "new Worker(localWorker(embedded));worker.postMessage(blobs)")
const setup=`
const files=Object.create(null),blobs=Object.create(null)
let payload
function loadPayload(){
  if(payload)return
  const el=document.getElementById('media')
  payload=JSON.parse(el.textContent)
  el.remove()
}
function localWorker(embedded){
 loadPayload()
 for(const key of ['vision','simdJS','plainJS'])embedded(key,'text/javascript')
 for(const key of ['simd','plain'])embedded(key,'application/wasm')
 embedded('model','application/octet-stream')
 if(!files.worker) files.worker=URL.createObjectURL(new Blob([${JSON.stringify(workerSource)}],{type:'text/javascript'}))
 return files.worker
}
`
const script=setup+[read('scene.js'),gestures,read('album.js')].map((src,i)=>{
 const names=['createScene,layout,project,ease,clamp','createGestures','createAlbum'][i]
 return '\nconst {'+names+'}=(()=>{\n'+src.replace(/^export /gm,'')+'\nreturn {'+names+'}})()\n'
}).join('')+read('main.js').replace(/^import .*$/gm,'')
const sha=createHash('sha256').update(script).digest('base64')
const html=read('index.html')
 .replace(/<link rel="(preload|stylesheet)".*\n/g,'')
 .replace('<body class="opening pending">','<body class="opening pending" data-offline="true">')
 .replace('./tree.webp','data:image/webp;base64,'+b64('tree.webp'))
 .replace('./icon.svg','data:image/svg+xml;base64,'+b64('icon.svg'))
 .replace('./Fantasy-on-Jupiter.mp3','data:audio/mpeg;base64,'+b64('Fantasy-on-Jupiter.mp3'))
 .replace('default-src \'self\'; script-src \'self\'','default-src \'none\'; script-src \'sha256-'+sha+'\' blob:')
 .replace("connect-src 'self';","connect-src blob:; font-src data:;")
 .replace("worker-src 'self'","worker-src blob:")
 .replace('<script type="module" src="./main.js"></script>',()=>'<style>'+style+'</style>')
 .replace('</body>',()=>'<script type="application/json" id="media">'+JSON.stringify(payload)+'</script>\n<script id="app">'+script+'</script></body>')
writeFileSync('打开圣诞树.html',html)
