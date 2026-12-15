// Safe parent <-> YouTube embed captions bridge (page world, scoped to /embed/).
(()=>{
 if(window===top)return
 const okHost=location.origin==='https://www.youtube.com'||location.origin==='https://www.youtube-nocookie.com'
 if(!okHost||!location.pathname.startsWith('/embed/'))return
 const PARENT='https://app.feather.tube'

 function getMp(){
   const mp=document.getElementById('movie_player')
   return mp&&typeof mp.getOption==='function'?mp:null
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
     if(mp.loadModule)mp.loadModule('captions')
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
   if(e.origin!==PARENT||!e.data||typeof e.data.ftCc!=='string')return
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
