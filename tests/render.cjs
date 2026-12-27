// Optional visual check for the actual Canvas renderer with @napi-rs/canvas.
const {createCanvas}=require('@napi-rs/canvas')
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs')
const assert=require('node:assert/strict')
const canvas=()=>Object.assign(createCanvas(1,1),{cloneNode:canvas,replaceWith(next){layers['#particles']=next}})
const layers={'#sky':canvas(),'#lights':canvas(),'#particles':canvas()}
const getContext=layers['#particles'].getContext.bind(layers['#particles'])
layers['#particles'].getContext=t=>t==='webgl'?null:getContext(t)
global.document={body:{dataset:{}},querySelector:key=>layers[key],createElement:canvas}
global.matchMedia=()=>({matches:false})
global.innerWidth=1200
async function run(){
  const {layout,createScene,clamp}=await import('../scene.js')
  const scene=createScene()
  assert.equal(document.body.dataset.renderer,'canvas')
  mkdirSync('artifacts',{recursive:true})
  const hero={...layout(1000,1200),size:900,x:500,y:590,time:7.8,age:12.12,grow:1.14,yaw:0,pitch:0,dpr:1,amount:0}
  scene.resize(hero)
  scene.draw(hero)
  const poster=createCanvas(1000,1200)
  const bg=poster.getContext('2d')
  bg.fillStyle='#000'
  bg.fillRect(0,0,1000,1200)
  bg.globalCompositeOperation='screen'
  for(const el of Object.values(layers))bg.drawImage(el,0,0)
  if(process.argv.includes('--poster'))writeFileSync('tree.webp',poster.toBuffer('image/webp',93))
  writeFileSync('artifacts/tree-preview.jpg',poster.toBuffer('image/jpeg',92))
  for(const [w,h] of [[1180,760],[390,844],[320,568],[844,390],[860,1024]]){
    const v={...layout(w,h),time:0,yaw:0,pitch:0,dpr:1,amount:0}
    scene.resize(v)
    const sheet=createCanvas(w===1180?1200:w,w===1180?774:h)
    const ctx=sheet.getContext('2d')
    const frames=w===1180?[.35,1.83,3.42,3.95,4.35,5.2,6.68,7.8,10]:[7.8]
    for(const [i,time] of frames.entries()){
      const t=clamp((time-.22)/4.33)
      v.time=time
      v.age=2.75+time*1.2
      v.grow=1.14*(t*.82+.18*t*t*(3-2*t))
      if(time===10){v.amount=1;v.pitch=-.48;v.size*=.96;v.y=h/2;v.x=w/2}
      scene.draw(v)
      ctx.save()
      if(frames.length>1){
        ctx.translate(i%3*400,Math.floor(i/3)*258)
        ctx.scale(400/w,258/h)
      }
      ctx.fillStyle='#000';ctx.fillRect(0,0,w,h)
      ctx.globalCompositeOperation='screen'
      for(const el of Object.values(layers))ctx.drawImage(el,0,0)
      ctx.restore()
      if(time===7.8&&w===1180){
        const tree=createCanvas(w,h),c=tree.getContext('2d')
        c.fillStyle='#000';c.fillRect(0,0,w,h)
        c.globalCompositeOperation='screen'
        for(const el of Object.values(layers))c.drawImage(el,0,0)
        writeFileSync('artifacts/canvas-tree.png',tree.toBuffer('image/png'))
      }
    }
    assert.ok(layers['#particles'].getContext('2d').getImageData(0,0,w,h).data
      .some((v,i)=>i%4===1&&v>60),'Missing green or gold particles at '+w+'px')
    const img=sheet.toBuffer('image/png')
    assert.ok(img.length>10000)
    writeFileSync('artifacts/canvas-'+w+'.png',img)
  }
  console.log('PASS  Canvas animation, galaxy and 5 viewport sizes')
  // Run the entire standalone entry, including the first real draw. No fake draw().
  const {Script}=require('node:vm')
  const {createPage}=await import('./page.mjs')
  const html=readFileSync('打开圣诞树.html','utf8')
  const app=html.split('<script id="app">')[1].split('</script>')[0]
  const resources=JSON.parse(html.split('id="media">')[1].split('</script>')[0])
  const {ctx:host,document:page,body,step,inspect:state}=createPage(resources,false,true,'#canvas')
  const elements={'#sky':canvas(),'#lights':canvas(),'#particles':canvas()}
  elements['#particles'].getContext=()=>null
  const query=page.querySelector,create=page.createElement
  page.querySelector=k=>elements[k]||query(k)
  page.createElement=k=>k==='canvas'?canvas():create(k)
  new Script(app).runInContext(host)
  assert.equal(body.dataset.renderer,'canvas')
  assert.ok(!body.classes.has('pending'))
  const particles=layers['#particles']
  const first=createCanvas(780,1688),paint=first.getContext('2d')
  const countAlpha=(layer,x,y,w,h)=>layer.getContext('2d').getImageData(x,y,w,h).data
    .reduce((n,v,i)=>n+(i%4===3&&v>10?1:0),0)
  const capture=()=>{
    paint.globalCompositeOperation='source-over'
    paint.fillStyle='#000';paint.fillRect(0,0,780,1688)
    paint.globalCompositeOperation='screen'
    for(const layer of [elements['#sky'],particles,elements['#lights']])paint.drawImage(layer,0,0)
    return first
  }
  assert.equal(countAlpha(particles,0,0,780,1688),0)
  assert.equal(state('playing'),true)
  const preview=process.argv.includes('--preview')
  const fps=preview?20:5
  const width=360,height=540
  const frame=createCanvas(width,height),ctx=frame.getContext('2d')
  if(preview)mkdirSync('artifacts/sequence',{recursive:true})
  for(let i=0;i<=8*fps;i++){
    if(i>0)step(1000/fps)
    if(i===fps*.4){
      assert.ok(countAlpha(elements['#lights'],0,1100,780,360)>10,'Gold trail missing')
      assert.equal(countAlpha(particles,260,700,260,400),0)
    }
    if(i===2*fps){
      assert.ok(countAlpha(particles,260,1110,260,220)>1000,'Lower branches missing')
      assert.equal(countAlpha(particles,260,510,260,100),0,'Crown formed too early')
    }
    if(preview){
      ctx.drawImage(capture(),0,321,780,1170,0,0,width,height)
      writeFileSync('artifacts/sequence/'+String(i).padStart(3,'0')+'.png',frame.toBuffer('image/png'))
    }
  }
  const lit=countAlpha(particles,260,700,260,400)
  assert.ok(lit>3000,'blank final frame')
  assert.ok(countAlpha(particles,365,1345,50,42)>300,'Trunk missing')
  const sky=elements['#sky']
  const snow=[countAlpha(sky,0,0,780,360),countAlpha(sky,0,380,135,680),countAlpha(sky,645,380,135,680)]
  console.log('Snow pixels above the star and on both sides',snow)
  assert.ok(snow.every(n=>n>1500),'Snow field missing')
  assert.ok(countAlpha(elements['#lights'],345,402,90,90)>1200,'Topper missing')
  assert.equal(state('playing'),false)
  writeFileSync('artifacts/offline-frame.png',capture().toBuffer('image/png'))
  state("setMode('galaxy')")
  for(let i=0;i<8;i++)step(200)
  assert.equal(state('v.amount'),1)
  assert.ok(countAlpha(particles,100,690,580,308)>4000,'Galaxy missing')
  console.log('PASS  offline gold trail → branches → star → galaxy, tree center pixels:',lit)
}
run().catch(e=>{console.error(e);process.exitCode=1})
