// Player controls in the embed's page world, shared by WKWebView and WebView2.
(()=>{
 if(window===top)return
 const okHost=location.origin==='https://www.youtube.com'||location.origin==='https://www.youtube-nocookie.com'
 if(!okHost||!location.pathname.startsWith('/embed/'))return
 const PARENT='https://app.feather.tube'

 // Bound already-played MSE data only. Leave the current segment and forward buffer alone.
 // Keep a weak reference so a video change cannot retain the previous media source.
 let trimEnabled=false
 function trackBuffers(){
   if(typeof WeakRef!=='function')return
   const sources=new Set()
   const protos=[window.MediaSource?.prototype,window.ManagedMediaSource?.prototype]
   for(const proto of new Set(protos)){
     if(!proto||!Object.hasOwn(proto,'addSourceBuffer'))continue
     const add=proto.addSourceBuffer
     const seen=new WeakSet()
     proto.addSourceBuffer=function(...args){
       const buffer=Reflect.apply(add,this,args)
       if(!seen.has(this)){
         seen.add(this)
         sources.add(new WeakRef(this))
       }
       return buffer
     }
   }
   // remove() may cut through the next keyframe. Leave low-bitrate streams to
   // the engine, and never evict during the first 25 s after a format change.
   let last=0,holdUntil=0
   document.addEventListener('resize',e=>{
     if(e.target.tagName==='VIDEO')holdUntil=performance.now()+25000
   },true)
   document.addEventListener('timeupdate',e=>{
     if(!trimEnabled)return
     const video=e.target,now=performance.now()
     if(video.tagName!=='VIDEO'||video.paused||video.seeking||video.readyState<3||now<holdUntil||now-last<4500)return
     if(!video.videoHeight||video.videoHeight<=360)return
     last=now
     if(!Number.isFinite(video.duration)||video.mediaKeys||video.currentTime<21||document.querySelector('.ad-showing'))return
     try{if(getMp()?.getVideoData?.()?.isLive)return}catch{return}
     for(const ref of sources)if(!ref.deref())sources.delete(ref)
     const active=[...sources].map(ref=>ref.deref()).filter(source=>source?.readyState==='open')
     if(active.length!==1)return
     const source=active[0]
     if(!Number.isFinite(source.duration)||Math.abs(source.duration-video.duration)>1||source.sourceBuffers.length>2)return
     // Retain a keyframe margin when seeking backwards. Higher resolutions
     // have the largest per-second footprint, so reclaim their history first.
     const end=video.currentTime-(video.videoHeight>=720?14:24)
     const buffers=Array.from(source.sourceBuffers)
     if(buffers.some(b=>b.updating))return
     for(const buf of buffers){
       try{
         if(buf.updating||!buf.buffered.length||buf.buffered.start(0)>end-5)continue
         if(buf.buffered.end(buf.buffered.length-1)<video.currentTime+10)continue
         buf.remove(0,end)
       }catch{}
     }
   },true)
 }
 try{trackBuffers()}catch{}


 function getMp(){
   const mp=document.getElementById('movie_player')
   return mp&&typeof mp.getOption==='function'?mp:null
 }

 // The outer iframe API can list formats even when its quality setter has no effect.
 // Read back the preference separately from the stream currently being decoded.
 let qualityRequest=0,qualityTimer
 function qualityState(level){
   const mp=document.getElementById('movie_player')
   if(!mp)return
   let levels=[],current='',preferred='',failed=false
   const ad=!!mp.classList?.contains('ad-showing')
   const writable=!ad&&typeof mp.setPlaybackQualityRange==='function'
   try{
     levels=[...new Set(mp.getAvailableQualityLevels?.()||[])].filter(q=>q!=='auto'&&/^(tiny|small|medium|large|highres|hd\d{3,4})$/.test(q))
     if(level){
       if(!writable||(level!=='auto'&&!levels.includes(level)))failed=true
       else{
         mp.setPlaybackQualityRange(level,level)
         mp.setPlaybackQuality?.(level)
       }
     }
     current=mp.getPlaybackQuality?.()||''
     preferred=mp.getPreferredQuality?.()||''
   }catch{failed=true}
   const video=document.querySelector('video')
   const size=video?.videoHeight?Math.min(video.videoHeight,video.videoWidth):0
   parent.postMessage({ftVideo:mp.getVideoData?.()?.video_id,ftQualityState:{levels,current,preferred,size,writable,failed,ad,request:qualityRequest}},PARENT)
 }
 function refreshQuality(){
   clearTimeout(qualityTimer)
   qualityTimer=setTimeout(()=>qualityState(),32)
 }
 for(const event of ['loadedmetadata','resize','playing']){
   document.addEventListener(event,e=>{if(e.target.tagName==='VIDEO')refreshQuality()},true)
 }
 function trackId(t){
   if(!t)return ''
   return String(t.vss_id||t.vssId||(t.languageCode||'')+':'+(t.kind||'')+':'+(t.name?.simpleText||t.name||''))
 }

 function textOf(n){
   if(!n)return ''
   if(typeof n==='string')return n
   if(typeof n.simpleText==='string')return n.simpleText
   if(Array.isArray(n.runs))return n.runs.map(r=>r.text||'').join('')
   return ''
 }

 function readTracks(mp){
   const seen=new Set(),out=[]
   const push=(t,fromPr)=>{
     if(!t||!t.languageCode)return
     const id=trackId(t)
     if(!id||seen.has(id))return
     seen.add(id)
     const base=(fromPr?textOf(t.name):(t.displayName||t.languageName||t.languageCode)||'').trim()||String(t.languageCode)
     const asr=t.kind==='asr'
     const label=asr&&!/tự động|auto/i.test(base)?base+' (tự động)':base
     const raw=fromPr?{
       languageCode:String(t.languageCode),
       kind:t.kind||'',
       vss_id:t.vssId||id,
       name:textOf(t.name)
     }:t
     out.push({id,code:String(t.languageCode),label:label.slice(0,56),asr,raw})
   }
   try{
     const list=mp.getOption('captions','tracklist')
     if(Array.isArray(list))for(const t of list)push(t,false)
   }catch{}
   try{
     const prTracks=mp.getPlayerResponse?.()?.captions?.playerCaptionsTracklistRenderer?.captionTracks
     if(Array.isArray(prTracks))for(const t of prTracks)push(t,true)
   }catch{}
   return out
 }

 function sendState(){
   const mp=getMp()
   if(!mp)return
   const tracks=readTracks(mp)
   let enabled=false,activeId=''
   try{
     const cur=mp.getOption('captions','track')
     const hasCur=!!(cur&&cur.languageCode)
     enabled=typeof mp.isSubtitlesOn==='function'?!!mp.isSubtitlesOn():hasCur
     if(enabled&&hasCur){
       activeId=trackId(cur)
       if(!tracks.some(t=>t.id===activeId)){
         const match=tracks.find(t=>t.code===cur.languageCode&&(t.asr===(cur.kind==='asr')))||tracks.find(t=>t.code===cur.languageCode)
         if(match)activeId=match.id
       }
     }
   }catch{}
   window.parent.postMessage({
     ftVideo:mp.getVideoData?.()?.video_id,
     ftCcState:{
       enabled,
       activeId,
       tracks:tracks.map(({id,code,label,asr})=>({id,code,label,asr}))
     }
   },PARENT)
 }

 function setOff(mp){
   try{
     mp.setOption('captions','track',{})
     if(typeof mp.isSubtitlesOn==='function'&&mp.isSubtitlesOn()&&typeof mp.toggleSubtitles==='function'){
       mp.toggleSubtitles()
     }
   }catch{}
   setTimeout(sendState,100)
 }

 function setTrack(mp,wantedId,prefCode){
   const tracks=readTracks(mp)
   if(!tracks.length)return sendState()
   let pick=wantedId?tracks.find(t=>t.id===wantedId||t.code===wantedId):null
   if(!pick&&prefCode)pick=tracks.find(t=>t.code===prefCode&&!t.asr)||tracks.find(t=>t.code===prefCode)
   if(!pick)pick=tracks.find(t=>t.code==='vi'&&!t.asr)||tracks.find(t=>t.code==='vi')||tracks.find(t=>t.code==='en'&&!t.asr)||tracks[0]
   try{
     if(mp.loadModule)mp.loadModule('captions')
     if(typeof mp.toggleSubtitlesOn==='function')mp.toggleSubtitlesOn()
     else if(typeof mp.isSubtitlesOn==='function'&&!mp.isSubtitlesOn()&&typeof mp.toggleSubtitles==='function')mp.toggleSubtitles()
     mp.setOption('captions','track',pick.raw)
   }catch{}
   setTimeout(sendState,150)
 }

 window.addEventListener('message',e=>{
   if(e.origin!==PARENT||e.source!==parent||!e.data)return
   if(typeof e.data.ftTrim==='boolean'){trimEnabled=e.data.ftTrim;return}
   if(typeof e.data.ftReset==='string'){
     const mp=getMp()
     if(!mp||mp.getVideoData?.()?.video_id!==e.data.ftReset)return
     clearTimeout(qualityTimer)
     qualityRequest=0
     refreshQuality()
     return
   }
   const {ftQuality,request,level}=e.data
   if(ftQuality==='query')return qualityState()
   if(ftQuality==='set'&&Number.isSafeInteger(request)&&request>qualityRequest&&typeof level==='string'&&level){
     qualityRequest=request
     qualityState(level)
     refreshQuality()
     return
   }
   if(typeof e.data.ftCc!=='string')return
   const mp=getMp()
   if(!mp)return
   const cmd=e.data.ftCc
   if(cmd==='query')sendState()
   else if(cmd==='off')setOff(mp)
   else if(cmd==='set')setTrack(mp,String(e.data.id||''),String(e.data.pref||''))
   else if(cmd==='toggle'){
     let on=false
     try{on=typeof mp.isSubtitlesOn==='function'?!!mp.isSubtitlesOn():!!mp.getOption('captions','track')?.languageCode}catch{}
     if(on)setOff(mp)
     else setTrack(mp,String(e.data.id||''),String(e.data.pref||''))
   }
 })

 let tries=0
 const poll=setInterval(()=>{
   tries++
   const mp=getMp()
   if(mp){
     const tracks=readTracks(mp)
     if(tracks.length||tries>=16){
       sendState()
       if(tracks.length||tries>=24)clearInterval(poll)
     }
   }else if(tries>=24)clearInterval(poll)
 },500)
})()
