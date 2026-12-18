const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {runInNewContext}=require('node:vm')

const ui=readFileSync(join(__dirname,'../ui/index.html'),'utf8')
const quality=ui.slice(ui.indexOf('function qualityHeight'),ui.indexOf('function sendCc'))
function controls(){
  const frames=[],prefs=new Map()
  let profile='a'
  function menu(){
    return {dataset:{},options:[],replaceChildren(...options){this.options=options},setAttribute(){},removeAttribute(){},blur(){}}
  }
  const main=menu(),floating=menu()
  const player={contentWindow:{postMessage:m=>frames.push(m)}}
  const scope=key=>profile+'_'+key
  const context={
    scope, read:key=>prefs.get(key),save:(key,v)=>prefs.set(key,v),
    $:q=>({'#ytQuality':main,'#pipQuality':floating,'#player':player})[q],
    Option:class{constructor(text,value){Object.assign(this,{text,value})}},
    embedOrigin:'https://www.youtube-nocookie.com',clearTimeout(){},setTimeout(){},
    statusText(){},bumpControls(){},feedback(){}
  }
  runInNewContext(quality,context)
  function next(p){
    if(p)profile=p
    runInNewContext('resetQuality();savedQuality=preferredQuality()',context)
  }
  function report(extra={}){
    context.renderQuality({request:0,levels:['medium','hd720','hd1080'],preferred:'auto',current:'medium',writable:true,...extra})
  }
  function select(level,m=main){m.value=level;m.onchange()}
  return {main,floating,report,next,frames,select,read:context.preferredQuality,eco:context.setEconomy}
}
test('only confirmed manual quality is saved, scoped to the active profile',()=>{
  const c=controls()
  c.next();c.report();c.select('hd1080',c.floating)
  assert.equal(c.read(),'auto')
  c.report({request:1,preferred:'hd1080'})
  assert.equal(c.read(),'hd1080')
  assert.equal(c.main.value,c.floating.value)
  c.next('b');c.report()
  assert.equal(c.read(),'auto')
  c.next('a');c.report()
  assert.equal(c.frames.at(-1).level,'hd1080')
})
test('uses the best lower format for this video without losing the preference',()=>{
  const c=controls()
  c.next();c.report();c.select('hd1080');c.report({request:1,preferred:'hd1080'})
  c.next();c.report({levels:['medium','hd1440','hd720']})
  assert.equal(c.frames.at(-1).level,'hd720')
  c.report({request:1,levels:['medium','hd720'],preferred:'hd720'})
  assert.equal(c.read(),'hd1080')
  c.next();c.report()
  assert.equal(c.frames.at(-1).level,'hd1080')
  c.report({request:1,preferred:'hd1080'})
  c.select('auto')
  c.report({request:2,preferred:'auto'})
  assert.equal(c.read(),'auto')
})
test('an obsolete response and a refused selection cannot replace a saved choice',()=>{
  const c=controls()
  c.next();c.report();c.select('hd720');c.report({request:1,preferred:'hd720'})
  c.select('medium');c.select('hd1080')
  c.report({request:2,preferred:'medium'})
  c.report({request:3,failed:true,preferred:'hd720'})
  assert.equal(c.read(),'hd720')
  assert.equal(c.main.value,'hd720')
})

const bridge=readFileSync(join(__dirname,'../ui/embed-bridge.js'),'utf8')
function media(){
  const calls=[],listeners={}
  const parent={postMessage(){}}
  const origin='https://app.feather.tube'
  let now=0
  const buffer={updating:false,buffered:{length:1,start:()=>0,end:()=>150},remove:(a,b)=>calls.push([a,b])}
  class MediaSource{
    readyState='open'
    duration=300
    sourceBuffers=[]
    addSourceBuffer(){this.sourceBuffers.push(buffer);return buffer}
  }
  const document={
    addEventListener(name,fn){const before=listeners[name];listeners[name]=e=>{before?.(e);fn(e)}},
    getElementById:()=>null,querySelector:()=>null
  }
  const window={MediaSource,addEventListener:document.addEventListener}
  runInNewContext(bridge,{window,document,parent,top:parent,performance:{now:()=>now},
    location:{origin:'https://www.youtube.com',pathname:'/embed/aqz-KE-bpKQ'},
    setInterval(){},setTimeout(){},clearTimeout(){}})
  const source=new MediaSource()
  source.addSourceBuffer()
  const tick=(props={})=>{
    now+=13000
    listeners.timeupdate({target:{tagName:'VIDEO',videoHeight:1080,readyState:4,currentTime:75,duration:300,...props}})
  }
  const enable=(enabled,src=parent)=>listeners.message({source:src,origin,data:{ftTrim:enabled}})
  return {source,buffer,tick,enable,calls,resize:()=>listeners.resize({target:{tagName:'VIDEO'}})}
}
test('only the app can enable trimming, preserving 14s at 1080p behind and all forward data',()=>{
  const m=media()
  m.enable(true,{})
  m.tick()
  assert.deepEqual(m.calls,[])
  m.enable(true)
  m.tick()
  assert.deepEqual(m.calls,[[0,61]])
  m.enable(false)
  m.tick()
  assert.equal(m.calls.length,1)
})
test('no buffer changes while seeking, paused, busy, live, encrypted or short of forward data',()=>{
  const m=media()
  m.enable(true)
  for(const options of [{seeking:true},{paused:true},{mediaKeys:{}},{duration:Infinity},{currentTime:149},{readyState:2},{currentTime:10}])m.tick(options)
  m.buffer.updating=true;m.tick()
  assert.deepEqual(m.calls,[])
})


test('temporary quality selects lowest available and restores confirmed choice, without saving the override',()=>{
 const c=controls()
 const levels=['hd1080','medium','tiny','small']
 c.next();c.report({levels})
 c.select('hd1080');c.report({levels,request:1,preferred:'hd1080'})
 c.eco(true)
 assert.equal(c.frames.at(-1).level,'tiny')
 c.report({levels,request:2,preferred:'tiny',current:'tiny'})
 assert.equal(c.read(),'hd1080')
 c.eco(true);assert.equal(c.frames.length,2)
 c.eco(false);assert.equal(c.frames.at(-1).level,'hd1080')
 c.report({levels,request:3,preferred:'hd1080'})
 assert.equal(c.main.value,'hd1080')
})
test('Auto survives a rapid round trip with stale low-resolution confirmations',()=>{
 const c=controls()
 c.next();c.report()
 c.eco(true);c.eco(false)
 assert.deepEqual(c.frames.map(v=>v.level),['medium','auto'])
 c.report({request:1,preferred:'medium'})
 c.report({request:2,preferred:'auto'})
 assert.equal(c.main.value,'auto')
 assert.equal(c.read(),'auto')
})
test('economy applies on the next track and waits for an ad to finish',()=>{
 const c=controls()
 c.next();c.eco(true);c.report({ad:true,writable:false})
 assert.equal(c.frames.filter(f=>f.level).length,0)
 c.report({levels:['hd720','small']})
 assert.equal(c.frames.at(-1).level,'small')
 c.next();c.report({levels:['medium','hd1080','tiny']})
 assert.equal(c.frames.at(-1).level,'tiny')
 c.eco(false);assert.equal(c.frames.at(-1).level,'auto')
})

test('low-resolution playback never trims long keyframe groups near the playhead',()=>{
 const m=media()
 m.enable(true)
 for(const videoHeight of [0,144,240,360])m.tick({videoHeight})
 assert.equal(m.calls.length,0)
 m.resize()
 m.tick({videoHeight:1080})
 assert.equal(m.calls.length,0)
 m.tick({videoHeight:1080})
 assert.deepEqual(m.calls,[[0,61]])
})
