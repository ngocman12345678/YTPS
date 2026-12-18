const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const {runInNewContext} = require('node:vm')
const script = readFileSync(join(__dirname,'../ui/switch.js'), 'utf8')

function driver(){
  const rows=[],timers=new Map(),frame={contentWindow:{}}
  let now=0,listener,nextId=0
  const ctx={
    player:{isMuted:()=>true,getVideoData:()=>({video_id:ctx.actual})},
    document:{querySelectorAll:()=>Array(ctx.count)},
    $:()=>ctx.count?frame:null, performance:{now:()=>now}, Date,
    openVideo:(item,probe)=>{
      assert.equal(probe,true)
      ctx.current=item
      ctx.actual=item.id
      ctx.count=1
    },
    stop:()=>{ctx.count=0},
    sendHost:s=>rows.push(JSON.parse(s.slice(6))),
    addEventListener:(_,fn)=>listener=fn,
    playing:true,pendingSwitch:false,
    setTimeout(fn,ms){timers.set(++nextId,{fn,ms});return nextId},
    clearTimeout(id){timers.delete(id)}
  }
  runInNewContext(script,ctx)
  function sample(time,frames,values={},override={}){
    now+=800
    listener({
      origin:'https://www.youtube-nocookie.com',source:frame.contentWindow,
      data:{ftProbe:{width:1920,height:1080,position:time,ready:4,frames,...values}},...override
    })
  }
  function advance(){
    assert.equal(timers.size,1)
    const [id,timer]=timers.entries().next().value
    timers.delete(id)
    now+=timer.ms;timer.fn()
  }
  return {ctx,rows,sample,advance}
}

test('switch measurement requires two moving 1080p samples for the target, then releases the frame',()=>{
  const {rows,sample,advance}=driver()
  for(let i=0;i<21;i++){
    sample(.5,15);sample(1.3,39)
    assert.equal(rows.at(-1).ok,true)
    assert.equal(rows.at(-1).reused,i>0)
    advance()
  }
  assert.equal(rows.filter(r=>r.event==='result').length,21)
  assert.equal(rows.at(-1).event,'done')
  assert.equal(rows.at(-1).iframes,0)
})
test('switch driver rejects stale frames, loading, ads, pauses, stalled decoding and lower resolutions',()=>{
  const {ctx,rows,sample,advance}=driver()
  sample(.3,7,{}, {source:{}})
  sample(.6,8,{}, {origin:'https://example.org'})
  ctx.actual='wrong-video'
  sample(.9,9);sample(1.2,11)
  ctx.actual=ctx.current.id
  for(const state of [{ad:true},{paused:true},{width:1280,height:720},{ready:2},{error:1}]){
    sample(1.5,30,state);sample(2.3,55,state)
  }
  sample(3,61);sample(3.8,61)
  ctx.count=2
  sample(4.6,90)
  assert.equal(rows.length,1)
  advance()
  assert.equal(rows.at(-1).ok,false)
  assert.equal(rows.at(-1).peakFrames,2)
})

