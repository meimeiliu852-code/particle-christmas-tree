// Shared in-memory page for session and Canvas tests. No camera or network access.
import {Script,createContext} from 'node:vm'
const context2d=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},{get:(obj,k)=>obj[k]??(()=>{})})
class Node extends EventTarget{
  constructor(tag){
    super()
    this.tag=tag
    this.children=[];this.style={setProperty(k,v){this[k]=v}};this.dataset={};this.lookup=new Map()
    this.classes=new Set()
    this.classList={contains:k=>this.classes.has(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),
      toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)}
  }
  get firstElementChild(){return this.children[0]}
  get lastElementChild(){return this.children.at(-1)}
  set innerHTML(markup){
    if(this.tag==='div'&&markup.startsWith('<button'))this.append(new Node('button'),new Node('button'))
  }
  querySelector(k){if(k==='.aimed')return this.children.find(el=>el.classes.has('aimed'))||null;if(!this.lookup.has(k))this.lookup.set(k,new Node(k));return this.lookup.get(k)}
  querySelectorAll(){return this.controls??=Array.from({length:3},()=>new Node('button'))}
  replaceChildren(){this.children=[]}
  append(...nodes){for(const el of nodes){this.children.push(el);el.parent=this}}
  appendChild(el){this.append(el)}
  remove(){if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1)}
  setAttribute(k,v){this[k]=v}
  hasAttribute(k){return k in this}
  removeAttribute(k){delete this[k]}
  closest(){return null}
  focus(){}
  setPointerCapture(){}
  cloneNode(){return new Node(this.tag)}
  replaceWith(){}
  getContext(type){return type==='webgl'?null:context2d}
  toBlob(cb){cb(new Blob(['mock']))}
  play(){return Promise.resolve()}
  pause(){}
  showModal(){this.open=true}
  close(){this.open=false;this.onclose?.()}
}
export function createPage(resources,reduced,offline=false,hash=''){
  const window=new EventTarget(),document=new Node('document')
  const body=document.body=new Node('body')
  body.classList.add('pending')
  body.classList.add('opening')
  window.location={protocol:'https:',origin:'https://tree.example',hostname:'tree.example',pathname:'/demo/',search:'?private=1',hash}
  if(offline){
    body.dataset.offline='true'
    window.location={protocol:'file:',hash}
  }
  document.createElement=tag=>new Node(tag)
  document.querySelector=k=>k==='dialog[open]'?body.children.find(el=>el.open):Node.prototype.querySelector.call(document,k)
  const get=document.getElementById=id=>document.querySelector('#'+id)
  for(const k of ['hand','mode','photos'])get(k).append(new Node('span'))
  get('media').textContent=JSON.stringify(resources)
  // The entry overlay and media playback have dedicated browser checks.
  document.lookup.set('#sound-entry',null)
  document.lookup.set('#bgm',new Node('audio'))
  const events=[],streams=[],urls=new Set(),shares=[]
  let uid=0,raf,now=100
  const device={getUserMedia:async o=>{events.push(o);throw {name:'NotAllowedError'}}}
  const ctx=createContext({window,document,console,navigator:{mediaDevices:device,share:async data=>shares.push(data)},innerWidth:390,innerHeight:844,
    devicePixelRatio:2,performance:{now:()=>now},requestAnimationFrame:cb=>{raf=cb},cancelAnimationFrame(){},
    matchMedia:()=>({matches:reduced}),setTimeout,clearTimeout,setInterval,clearInterval,Blob,atob,URL:{
      createObjectURL(){const key='blob:'+(++uid);urls.add(key);return key},
      revokeObjectURL(url){urls.delete(url)}
    },Image:class extends Node{naturalWidth=1600;naturalHeight=900;async decode(){}},
    fetch(){throw Error('Unexpected connection')}})
  const inspect=src=>new Script(src).runInContext(ctx)
  window.isSecureContext=true
  return {ctx,body,document,window,get,inspect,shares,events,streams,urls,device,step:ms=>raf(now+=ms)}
}
