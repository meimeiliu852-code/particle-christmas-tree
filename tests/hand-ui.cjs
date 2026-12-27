// Run against the local build. Fake media only. No access to a physical camera.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const host=process.env.SITE_URL||'http://127.0.0.1:4173/'
async function test(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
 try{
 for(const offline of [false,true]){
   const p=await browser.newPage({viewport:offline?{width:390,height:844}:{width:1280,height:800}})
   const errors=[]
   p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
   p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,230))})
   await p.addInitScript(()=>{
     window.framesInferred=0
     window.workerErrors=[]
     window.draws=0
     const clear=CanvasRenderingContext2D.prototype.clearRect
     CanvasRenderingContext2D.prototype.clearRect=function(...args){
       if(this.canvas.id==='skeleton')window.draws++
       return clear.apply(this,args)
     }
     const NativeWorker=window.Worker
     window.Worker=class extends NativeWorker{
       constructor(...args){
         super(...args)
         this.addEventListener('message',e=>{
           if(e.data.result?.landmarks)window.framesInferred++
           if(e.data.error)window.workerErrors.push(e.data.error)
         })
       }
     }
   })
   const url=offline?pathToFileURL(resolve('打开圣诞树.html')).href:host
   await p.goto(url+'#intro',{waitUntil:'load'})
   await p.locator('#sound-entry').click({timeout:5000})
   await p.waitForSelector('body:not(.pending)',{timeout:9000})
   await p.waitForTimeout(540)
   await p.screenshot({path:'artifacts/'+(offline?'small':'wide')+'-opening.png'})
   await p.locator('#skip').click({timeout:5000})
   await p.locator('#hand').click({timeout:5000})
   await p.waitForFunction(()=>['ready','tracking','error'].includes(document.querySelector('#monitor').dataset.state),null,{timeout:31000})
   await p.waitForTimeout(1800)
   const report=await p.evaluate(()=>({renderer:document.body.dataset.renderer,state:document.querySelector('#monitor').dataset.state,frames:window.framesInferred,draws:window.draws,errors:window.workerErrors,label:document.querySelector('#tracking').textContent}))
   console.log(offline?'offline':'web',report)
   await p.screenshot({path:'artifacts/'+(offline?'small':'wide')+'-waiting.png'})
   assert.notEqual(report.state,'error')
   assert(report.draws>2,'No model output reached preview')
   assert(report.frames>2,'Worker unavailable')
   await p.locator('#hand').click()
   assert.equal(await p.locator('video.camera-source').count(),0)
   assert.equal(await p.locator('#monitor').isVisible(),false)
   assert.deepEqual(errors,[])
   await p.close()
 }
 const p=await browser.newPage({viewport:{width:1280,height:800}})
 p.on('pageerror',e=>console.log(e.message))
 await p.addInitScript(()=>{
   window.Worker=class {
     constructor(){setTimeout(()=>this.onmessage({data:{ready:true}}),30)}
     terminate(){}
     postMessage({time,frame}){
       frame.close()
       const target=document.querySelector('.memory-card')
       const aim=window.pose==='point'||window.pose==='pinch'
       const tx=aim?.07+.86*target.cx/innerWidth:.47,ty=aim?.07+.81*target.cy/innerHeight:.22
       const pt=(x,y)=>({x:1-tx+(x-.64)*.6,y:ty+(y-.225)*.6})
       const points=[pt(.5,.86),pt(.59,.77),pt(.65,.67),pt(.71,.57),pt(.745,.45)]
       for(let j=0;j<4;j++){
         const x=.6-.064*j,fold=window.pose==='fist'||(aim&&j>0)
         points.push(pt(x,.6),pt(x,.49),pt(x,fold?.53:.35),pt(x+.04-.031*j,fold?.61:.17+Math.abs(j-1)*.055))
       }
       if(window.pose==='pinch')points[4]={...points[8]}
       setTimeout(()=>this.onmessage({data:{time,result:{landmarks:window.pose?[points]:[]}}}),12)
     }
   }
 })
 await p.goto(host+'#tree')
 await p.locator('#sound-entry').click()
 await p.locator('#photo-album input').setInputFiles('tree.webp')
 await p.waitForSelector('#memories .memory-card',{state:'attached'})
 await p.locator('#hints').click()
 await p.locator('#hand').click()
 const pose=async (value,action)=>{
   await p.evaluate(v=>window.pose=v,value)
   await p.waitForSelector('#monitor[data-action="'+action+'"]',{timeout:4500})
 }
 await pose('open','galaxy')
 await p.waitForSelector('body.galaxy')
 await p.waitForTimeout(1200)
 await p.screenshot({path:'artifacts/gesture-open.png'})
 await pose('point','point')
 await p.waitForSelector('#pointer.lock')
 await pose('pinch','pinch')
 await p.waitForSelector('#photo-viewer[open] #monitor')
 await p.screenshot({path:'artifacts/gesture-pinch.png'})
 await pose('open','galaxy')
 await p.waitForTimeout(250)
 await pose('fist','tree')
 await p.waitForSelector('body:not(.galaxy)')
 await p.waitForTimeout(1200)
 await p.screenshot({path:'artifacts/gesture-tree.png'})
 await p.setViewportSize({width:390,height:844})
 await pose('open','galaxy')
 await p.waitForTimeout(900)
 await p.screenshot({path:'artifacts/gesture-mobile.png'})
 await pose(null,'idle')
 await p.locator('#hand').click()
 console.log('PASS mirrored skeleton, open / pinch / close / fist / loss / off')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
