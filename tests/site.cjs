const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const out='artifacts'
fs.mkdirSync(out,{recursive:true})
const test=process.argv[2]||'all'
const local='http://127.0.0.1:4173/'
const origin=process.env.SITE_URL||local
async function run(){
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const errors=[]
try{
for(const [name,width,height,dpr] of [['wide',1440,900,1],['phone',390,844,2],['compact',320,568,1],['land',844,390,1],['tablet',860,1024,1]]){
 if(test!=='all'&&test!=='views'&&test!==name)continue
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,isMobile:name!=='wide',hasTouch:name!=='wide',locale:'zh-CN'})
 p.on('pageerror',e=>{errors.push(e.message);console.log(e)})
 p.on('console',e=>{if(['error','warning'].includes(e.type()))console.log(name,e.text().slice(0,300))})
 const screenshot=async label=>p.screenshot({path:out+'/'+name+'-'+label+'.png',timeout:10000})
 await p.goto(origin,{waitUntil:'load'})
 await p.locator('#sound-entry').click({timeout:4000})
 await p.evaluate(()=>document.fonts.ready)
 await p.locator('#skip').click({timeout:4000})
 await p.waitForTimeout(1850)
 console.log(name,await p.locator('body').getAttribute('data-renderer'))
 await screenshot('tree')
 if(['wide','phone'].includes(name)){
  await p.locator('#mode').click()
  await p.waitForTimeout(2070)
  await screenshot('galaxy')
  await p.locator('#mode').click()
  await p.locator('#photos').click()
  await p.waitForTimeout(300)
  await screenshot('photos')
  await p.keyboard.press('Escape')
 }
 await p.close()
}
if(test==='all'||test==='canvas'){
 const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:2})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(origin+'#tree')
 await p.locator('#sound-entry').click({timeout:4000})
 await p.waitForSelector('body:not(.pending)')
 if(await p.evaluate(()=>document.body.dataset.renderer==='webgl')){
  // Simulate a lost graphics context, even on a browser without the optional
  // WEBGL_lose_context extension. The replacement canvas must be usable.
  await p.evaluate(()=>{
   const el=document.querySelector('#particles')
   const loss=el.getContext('webgl').getExtension('WEBGL_lose_context')
   if(loss)loss.loseContext()
   else el.dispatchEvent(new Event('webglcontextlost'))
  })
 }
 await p.waitForSelector('body[data-renderer=canvas]:not(.pending)')
 const visible=()=>p.waitForFunction(()=>{
  const layer=document.querySelector('#particles')
  const x=Math.floor(layer.width*(document.body.classList.contains('galaxy')||innerWidth<=innerHeight*1.06 ? .5 : .623))
  const y=Math.floor(layer.height*.46)
  return layer.getContext('2d').getImageData(x-50,y-50,100,100).data.some((v,i)=>i%4===1&&v>45)
 },null,{polling:120,timeout:6000})
 await visible()
 await p.locator('#mode').click()
 await p.waitForSelector('body.galaxy')
 await p.setViewportSize({width:390,height:844})
 await p.waitForTimeout(1600)
 await visible()
 await p.locator('#mode').click()
 await p.waitForTimeout(1600)
 await visible()
 await p.close()
 console.log('PASS  Canvas recovery, resize, galaxy and tree')
}
assert.deepEqual(errors,[])
}finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
