import {readFileSync,readdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {layout,project} from '../scene.js'
import {createHandTracker} from '../gestures.js'
const html=readFileSync('打开圣诞树.html','utf8')
const code=html.split('<script id="app">')[1].split('</script>')[0]
assert.ok(html.includes("sha256-"+createHash('sha256').update(code).digest('base64')))
const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:code,encoding:'utf8'})
assert.equal(result.status,0,result.stderr)
assert.ok(!html.includes('src="./'))
assert.ok(!html.includes('href="./'))
assert.ok(!html.includes('Vibes'))
assert.ok(html.includes('<title>Merry Christmas</title>'))
assert.ok(html.includes('name="theme-color" content="#000000"'))
assert.match(html,/#stage\{[^}]*background:#000[;}]/)
assert.doesNotMatch(html,/#stage\{[^}]*gradient/)
assert.match(html,/pending:not\(\.failed\) :is\(#poster,#greeting\)/)
assert.ok(!html.includes('class="brand"')&&!html.includes('class="ornament"'))
assert.ok(html.includes("connect-src blob:;"))
assert.ok(!/https?:\/\//.test(code))
const mainSource=readFileSync('main.js','utf8'),sceneSource=readFileSync('scene.js','utf8')
const pixelBudget=Number(mainSource.match(/Math\.sqrt\((\d+)\/\(v\.w\*v\.h\)\)/)?.[1])
const snowCount=Number(sceneSource.match(/const field=Array\.from\(\{length:(\d+)\}/)?.[1])
const hazeCount=Number(sceneSource.match(/const halo=Array\.from\(\{length:(\d+)\}/)?.[1])
const softModulo=Number(sceneSource.match(/soft=i%(\d+)===0/)?.[1])
assert.ok(pixelBudget>=16400000,'High-resolution pixel budget regressed')
assert.ok(snowCount>=12400,'Snow density must not be reduced')
assert.ok(softModulo>=120,'Soft snow halos must stay restrained')
assert.ok(hazeCount>=5400,'Crisp snow haze particle count regressed')
assert.ok(sceneSource.includes('const sourceEnd=cloud.length'),'Tree detail particle pass missing')
assert.ok(mainSource.includes('Hold the golden line until real playback starts'),'Score and tree start must wait for real audio playback')
const pageHtml=readFileSync('index.html','utf8')
const sharedDemo='https://meimeiliu852-code.github.io/particle-christmas-tree/'
assert.equal((pageHtml.match(/https?:\/\//g)||[]).length,3,'Only canonical social meta uses the public URL')
assert.ok(pageHtml.includes('property="og:url" content="'+sharedDemo+'"'))
assert.ok(pageHtml.includes('property="og:image" content="'+sharedDemo+'social-card.jpg"'))
for(const file of ['style.css','album.css','main.js','scene.js','gestures.js','album.js']){
  assert.doesNotMatch(readFileSync(file,'utf8'),/https?:\/\//)
}
assert.ok(!/\b(fetch|localStorage|indexedDB|XMLHttpRequest|WebSocket|sendBeacon)\b/.test(readFileSync('album.js','utf8')))
for(const [w,h] of [[320,568],[390,844],[1024,768],[1440,900],[1920,1080],[844,390],[1280,720]]){
 const v={...layout(w,h),pitch:0,yaw:0}
 const [x,y]=project(v,0,.59,0),[bx,by]=project(v,0,-.49,0)
 assert.ok(y>0&&x<w&&by<h-45&&bx>0)
}
const modes=[],grips=[],moves=[],frames=[],zooms=[]
let time=0,mode='tree',view=null,locked=false
const tracker=createHandTracker({
 getState:()=>({mode,view,locked,busy:false}),
 onMode:m=>{mode=m;modes.push(m)},
 onPinch:g=>{grips.push(g);view=g==='close'?null:g},
 onZoom:f=>zooms.push(f),onRotate:x=>moves.push(x),onStatus:()=>{},
 onFrame:(list,active,action)=>{locked=action==='point'||(locked&&action==='aim');frames.push({list,active,action})}
})
function make(kind,offset=0){
 const point=(x,y)=>({x:1-x+offset,y})
 const pts=[point(.50,.81),point(.59,.73),point(.64,.66),point(.67,.55),point(.71,.45)]
 for(let j=0;j<4;j++){
   const x=.58-.055*j,fold=kind==='fist'||(j>0&&kind==='point')
   pts.push(point(x,.60),point(x,.49),point(x,fold?.57:.34),point(x,fold?.625:.22))
 }
 if(kind==='pinch'||kind==='fist')pts[4]={...pts[8]}
 return pts
}
function send(n,...landmarks){
 for(let i=0;i<n;i++){time+=40;tracker.update({landmarks:landmarks.reverse()},time,4/3)}
}
const open=make('open'),fist=make('fist'),grip=make('pinch'),pointer=make('point')
const other=make('open',.33),otherGrip=make('pinch',.33)
send(12,open);send(1,fist);send(6,open)
send(4,make('open',.04))
assert(moves.at(-1)<0)
assert.deepEqual(modes,['galaxy'])
send(4,open,other);send(4,open,make('open',.4));send(4,open,other)
assert(zooms[0]>1&&zooms.at(-1)<1)
send(6,pointer,other);send(20,pointer,make('fist',.33))
assert.equal(frames.at(-1).active,pointer)
assert.deepEqual(grips,[])
send(6,pointer,otherGrip);send(12,pointer,otherGrip)
assert.deepEqual(grips,['latched'])
send(8,pointer,other);send(18);send(22,fist)
assert.equal(view,'latched')
send(6,otherGrip);send(25,fist)
assert.deepEqual(grips,['latched','close'])
assert.equal(mode,'galaxy')
send(10,pointer);send(6,grip);send(4);send(4,grip)
assert.equal(view,'single')
send(12);assert.equal(view,null)
send(22,fist);assert.equal(mode,'galaxy')
send(12,open);send(13,fist);assert.equal(mode,'galaxy')
send(6,fist);assert.equal(mode,'tree')
send(5,open);send(12,pointer);send(5,grip)
tracker.reset()
assert.deepEqual(grips,['latched','close','single','close','single','close'])
assert.equal(frames.at(-1).list.length,0)
console.log('PASS  standalone syntax and CSP, 7 layouts, rotation, zoom, hand order, photo lock, release, fist protection')
