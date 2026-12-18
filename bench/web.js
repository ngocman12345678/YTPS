// Loaded only in an isolated --probe session.
setTimeout(async()=>{
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 let phase='',status='',sample=null
 const original=webState
 webState=(...args)=>{
   original(...args)
   if(args[0]===webSession)status=args[4]
 }
 addEventListener('message',e=>{
   if(e.origin!=='https://www.youtube-nocookie.com'||e.source!==$('#player')?.contentWindow)return
   if(e.data?.ftProbe)sample=e.data.ftProbe
   if(e.data?.ftSample&&window.ipc)sendHost('stats:'+JSON.stringify(e.data.ftSample))
 })
 function log(label){
   const frame=$('#player')?.getBoundingClientRect()
   sendHost('stats:'+JSON.stringify({label,phase,info:$('#webInfo').textContent.slice(0,96),
     ticket:webSession,count:tabs.length,host:webURL?new URL(webURL).hostname:'',
     filter:activeTab?.filter,status,listening,bar:$('#webBar').offsetHeight,
     width:frame?.width,height:frame?.height,frames:document.querySelectorAll('iframe').length,
     position:sample?.position,decoded:sample?.frames,resolution:sample?.height,stamp:Date.now()}))
 }
 const hd=()=>sample?.width===1920&&sample?.height===1080&&!sample.paused&&!sample.ad&&sample.frames>8&&Date.now()-sample.stamp<2400
 const light=()=>sample?.height>0&&sample.height<=360&&!sample.paused&&!sample.ad&&sample.frames>8&&Date.now()-sample.stamp<2400
 const loaded=name=>()=>status==='ready'&&webURL&&new URL(webURL).hostname.endsWith(name)
 async function step(name,action,check,seconds){
   phase=name;status='';log('start');action()
   for(let n=0;n<100&&!check();n++){
     if(['filterError','blocked','error'].includes(status))break
     await sleep(250)
   }
   if(!check()){log('failed');throw Error(name+' '+status)}
   await sleep(350)
   log('ready')
   const start=sample
   await sleep(seconds*1000)
   if(listening||name==='video'||name==='return'){
     const rect=$('#player')?.getBoundingClientRect()
     if(!(listening?light():hd())||!rect||rect.width<200||rect.height<200||sample.frames<=start.frames||sample.position<=start.position||document.querySelectorAll('iframe').length!==1)
       throw Error(name+' playback')
   }
   log('end')
 }
 try{
   if(!webMode){
     enterWeb(false)
     if(window.webkit?.messageHandlers?.unloadPlayer)return
   }
   const fb='https://www.facebook.com/',gh='https://github.com/'
   await step('empty',()=>{},()=>webMode&&tabs.length===1,5)
   await step('facebook',()=>navigateWeb(fb),()=>loaded('facebook.com')()&&light(),15)
   await step('github',()=>{newWebTab();navigateWeb(gh)},()=>loaded('github.com')()&&light(),15)
   await step('facebook2',()=>selectTab(tabs[0]),loaded('facebook.com'),8)
   await step('github2',()=>selectTab(tabs[1]),loaded('github.com'),8)
   await step('sleep',()=>newWebTab(),()=>tabs.length===3&&!webURL,8)
   closeTab(tabs[0])
   if(tabs.length!==2||activeTab!==tabs[1])throw Error('close')
   exitWeb()
   await step('video',()=>openVideo({id:'XKHEtdqhLK8',start:0},true),hd,20)
   await step('musicGithub',()=>{enterWeb(true);navigateWeb(gh)},()=>loaded('github.com')()&&light(),15)
   await step('musicFacebook',()=>{newWebTab();navigateWeb(fb)},()=>loaded('facebook.com')()&&light(),15)
   await step('return',()=>exitWeb(),()=>!webMode&&hd(),8)
   stop(false);log('pass')
 }catch(e){log('fail '+e)}
},0)
