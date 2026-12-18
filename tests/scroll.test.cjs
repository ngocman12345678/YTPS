const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const source=fs.readFileSync(path.join(__dirname,'../ui/scroll.js'),'utf8')
function page(max){
 const actions={},timers=new Map()
 let last=0,count=0
 const window={
   scrollY:0,
   scrollTo({top,behavior}){
     assert.equal(behavior,'instant')
     count++;this.scrollY=Math.min(top,max)
   },
   addEventListener:(name,handler)=>actions[name]=handler,
   removeEventListener:name=>delete actions[name]
 }
 vm.runInNewContext(source.replace('__OFFSET__','471'),{
   window,setTimeout(fn){timers.set(++last,fn);return last},
   clearTimeout(id){timers.delete(id)}
 })
 return {window,actions,timers,count:()=>count,resize:n=>max=n,advance(){
    const callbacks=[...timers.values()]
    timers.clear();callbacks.forEach(f=>f())
 }}
}
test('restoration finishes on first frame when the document is tall enough',()=>{
 const p=page(1000)
 assert.equal(p.window.scrollY,471)
 assert.equal(p.count(),1)
 assert.equal(p.timers.size,0)
 assert.equal(Object.keys(p.actions).length,0)
})
test('late content can expand before the next attempt',()=>{
 const p=page(10)
 p.resize(1000);p.advance()
 assert.equal(p.window.scrollY,471)
 assert.equal(p.count(),2)
 assert.equal(p.timers.size,0)
})
test('scroll restoration stops on user input or document unload',()=>{
 for(const event of ['pointerdown','wheel','touchstart','keydown','pagehide']){
   const p=page(100)
   p.actions[event]();p.window.scrollY=15
   p.resize(1000);p.advance()
   assert.equal(p.window.scrollY,15)
   assert.equal(p.timers.size,0)
 }
})
test('a shorter document does not leave a timer running',()=>{
 const p=page(0)
 for(let i=0;i<15;i++)p.advance()
 assert.equal(p.count(),8)
 assert.equal(p.timers.size,0)
 assert.equal(Object.keys(p.actions).length,0)
})
