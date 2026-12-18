const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const source=require('node:fs').readFileSync(require.resolve('../ui/ultra.js'),'utf8')

function fixture(url='https://www.facebook.com/',child=false){
 const events={}, timers=new Map(), observed=new Set()
 let mutations,intersections,serial=0
 const listen=(name,fn)=>events[name]=fn
 const document={addEventListener:listen}
 const window={addEventListener:listen}
 window.top=child?{}:window
 class MutationObserver{
   constructor(fn){mutations=fn}
   observe(){} disconnect(){}
 }
 class IntersectionObserver{
   constructor(fn){intersections=fn}
   observe(v){observed.add(v)}
   unobserve(v){observed.delete(v)}
   disconnect(){observed.clear()}
 }
 const location=new URL(url)
 vm.runInNewContext(source,{window,document,location,MutationObserver,IntersectionObserver,
   innerHeight:640,setTimeout(fn){timers.set(++serial,fn);return serial},clearTimeout(id){timers.delete(id)}})
 function add(tagName,attrs={}){
   const v={nodeType:1,tagName,isConnected:true,style:{},parentElement:{closest:s=>s==='[role="feed"]'},
     matches:s=>s.includes(tagName.toLowerCase())||tagName==='DIV',
     closest:s=>s.includes('feed')?!v.outside:!!v.dialog,
     getBoundingClientRect:()=>({top:1200,bottom:1350}),
     muted:true,paused:false,preload:'auto',pause(){this.paused=true},...attrs}
   mutations?.([{addedNodes:[v],removedNodes:[]}])
   return v
 }
 return {document,location,events,timers,observed,add,
   remove(v){v.isConnected=false;mutations([{addedNodes:[],removedNodes:[v]}])},
   intersect(target,isIntersecting=false){intersections([{target,isIntersecting}])},
   flush(){for(const fn of [...timers.values()])fn();timers.clear()}}
}

test('Ultra runs only on HTTPS Facebook in the main frame, outside dedicated players and chat',()=>{
 for(const [url,child] of [['https://www.facebook.com.evil.example/'],['https://www.youtube.com/'],
   ['http://facebook.com/'],['https://facebook.com/',true]]){
   assert.deepEqual(fixture(url,child).events,{})
 }
 for(const path of ['/reel/22','/reels/','/watch','/messages/t/4','/plugins/video.php','/videos/1']){
   const f=fixture('https://www.facebook.com'+path)
   assert.equal(f.add('IMG').loading,undefined)
   assert.equal(f.add('VIDEO',{paused:true}).preload,'auto')
   assert.equal(f.observed.size,0)
 }
})
test('Ultra defers feed images and unopened video but leaves priority media and dialogs alone',()=>{
 const f=fixture('https://m.facebook.com/')
 const img=f.add('IMG')
 assert.equal(img.loading,'lazy')
 assert.equal(img.decoding,'async')
 for(const attrs of [{fetchPriority:'high'},{complete:true},{outside:true},{dialog:true}])
   assert.equal(f.add('IMG',attrs).loading,undefined)
 assert.equal(f.add('DIV').style.contentVisibility,'auto')
 assert.equal(f.add('VIDEO',{paused:true}).preload,'none')
 for(const attrs of [{autoplay:true},{readyState:2},{srcObject:{}},{outside:true},{dialog:true}])
   assert.equal(f.add('VIDEO',{paused:true,...attrs}).preload,'auto')
})
test('Only muted video far offscreen pauses after a delay, without losing the source',()=>{
 const f=fixture(),v=f.add('VIDEO',{src:'blob:fixture'})
 f.intersect(v)
 assert.equal(v.paused,false)
 f.flush()
 assert.equal(v.paused,true)
 assert.equal(v.src,'blob:fixture')
 for(const attrs of [{muted:false},{controls:true},{srcObject:{}},{seeking:true},{webkitPresentationMode:'picture-in-picture'},
   {webkitDisplayingFullscreen:true},{getBoundingClientRect:()=>({top:850,bottom:980})}]){
   const other=f.add('VIDEO',attrs)
   f.intersect(other);f.flush()
   assert.equal(other.paused,false)
 }
})
test('Recheck focus, playback, navigation and viewport when timeout fires',()=>{
 for(const change of [(f,v)=>f.intersect(v,true),(f,v)=>v.muted=false,(f,v)=>f.document.pictureInPictureElement=v,
   f=>f.location.pathname='/watch/',f=>f.document.fullscreenElement={},(f,v)=>v.dialog=true]){
   const f=fixture(),v=f.add('VIDEO')
   f.events.playing({target:v});change(f,v);f.flush()
   assert.equal(v.paused,false)
 }
})
test('Removed videos and pages release observers and timers',()=>{
 const f=fixture()
 for(const finish of [v=>f.remove(v),()=>f.events.pagehide()]){
   const v=f.add('VIDEO');f.intersect(v)
   assert.equal(f.timers.size,1)
   finish(v)
   assert.equal(f.timers.size,0)
   assert.equal(f.observed.size,0)
 }
})
