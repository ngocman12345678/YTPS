// Only injected into a temporary profile with --probe --switch.
;(()=>{
 const ids=['XKHEtdqhLK8','aqz-KE-bpKQ','DHjqpvDnNGE']
 let step=-1,started,previous,timeout,frame,lastFrame,latest,finished=false,peakFrames=0
 const send=record=>sendHost('stats:'+JSON.stringify({...record,stamp:Date.now(),step}))
 function load(){
   step++
   if(step>20){
     stop(false)
     send({event:'done',iframes:document.querySelectorAll('iframe').length})
     return
   }
   previous=latest=null;finished=false
   started=performance.now()
   openVideo({id:ids[step%ids.length],start:0},true)
   frame=$('#player')
   peakFrames=document.querySelectorAll('iframe').length
   send({event:'start',video:current.id})
   timeout=setTimeout(()=>finish(false),19000)
 }
 function finish(ok){
   if(finished)return
   finished=true
   clearTimeout(timeout)
   const active=$('#player')
   const actual=player?.getVideoData?.()?.video_id||''
   send({event:'result',ok,video:ids[step%ids.length],actual,ms:Math.round(performance.now()-started),
     reused:!!lastFrame&&lastFrame===active,retried:frame!==active,peakFrames,
     height:latest?.height,width:latest?.width,position:latest?.position,frames:latest?.frames,
     error:latest?.error||0,muted:player?.isMuted?.()===true})
   lastFrame=active
   setTimeout(load,100)
 }
 addEventListener('message',e=>{
   if(finished||e.origin!=='https://www.youtube-nocookie.com'||e.source!==$('#player')?.contentWindow||!e.data?.ftProbe)return
   const st=latest=e.data.ftProbe
   peakFrames=Math.max(peakFrames,document.querySelectorAll('iframe').length)
   const id=player?.getVideoData?.()?.video_id
   if(!playing||pendingSwitch||id!==ids[step%ids.length]||st.paused||st.ad||st.error||
      st.ready<3||st.width!==1920||st.height!==1080||st.position<=0||st.position>(performance.now()-started)/1000+1){
     previous=null
     return
   }
   if(previous&&st.position>previous.position+.15&&st.frames>previous.frames&&peakFrames===1)finish(true)
   else previous=st
 })
 load()
})()

