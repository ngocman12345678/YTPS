// Explicit --signed-hd test. Only ticket 1 uses the existing Facebook web profile.
setTimeout(async()=>{
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const quick=!!window.ftQuick,light=!window.ftFullWeb
 const urls=['https://www.facebook.com/',
   ...['rust-lang/rust','microsoft/vscode','golang/go','apple/swift','torvalds/linux',
       'python/cpython','nodejs/node','facebook/react','vuejs/core','denoland/deno','git/git']
       .map(repo=>'https://github.com/'+repo)]
 urls.splice(4,0,'https://www.youtube.com/results?search_query=music')
 urls.splice(11,0,'https://www.youtube.com/results?search_query=web+development')
 let start=0,media,doc
 if(window.ftTwenty)urls.push(...['vitejs/vite','flutter/flutter','angular/angular','sveltejs/svelte','redis/redis']
   .map(repo=>'https://github.com/'+repo))
 const count=urls.length
 const pages=[],tickets=[]
 const emit=(label,details={})=>sendHost('stats:'+JSON.stringify({label,stamp:Date.now(),
   ms:start?Math.round(performance.now()-start):null,n:tabs.length,index:tabs.indexOf(activeTab),
   ticket:webSession,host:webURL?new URL(webURL).hostname:'',...details}))
 window.benchDocument=(id,values)=>{if(id===webSession)doc=values}
 addEventListener('message',e=>{
   if(e.origin!=='https://www.youtube-nocookie.com'||e.source!==$('#player')?.contentWindow)return
   if(e.data?.ftProbe)media=e.data.ftProbe
   if(e.data?.ftSample&&window.ipc)sendHost('stats:'+JSON.stringify(e.data.ftSample))
 })
 const hd=()=>media?.width===1920&&media.height===1080&&!media.paused&&!media.error&&!media.ad&&
   media.frames>10&&media.ready>=3&&Date.now()-media.stamp<3500
 async function inspect(i){
   doc=null
   const end=performance.now()+(start?8000:24000)
   do{
     if(pageReady&&webURL&&new URL(webURL).hostname===new URL(urls[i]).hostname)webCommand('document')
     await pause(350)
     if(doc?.[8]&&!doc[4])break
   }while(performance.now()<end)
   return doc
 }
 try{
   if(!window.featherTemporaryWeb||!keepLive()||!ultraEnabled()||tabs.length)throw Error('policy')
   save(scope('keepQuality'),true)
   save(scope('githubRead'),light)
   emit('config',{short:quick,signedHD:true,githubRead:light,webTabs:count,video:'XKHEtdqhLK8'})
   for(let i=0;i<urls.length;i++){
     newWebTab();navigateWeb(urls[i])
     const data=await inspect(i)
     if(i===0){
       emit('authentication',{signals:data?.slice(3)})
       if(!data?.[5])throw Error('Facebook session not confirmed')
       if(window.ftCheckFB){emit('pass');return}
     }
     if(!data?.[2]||data[4]||!data[8])throw Error('content '+i+' '+JSON.stringify(data?.slice(2)))
     pages.push(data);tickets.push(webSession)
     emit('setup',{data})
     if(!i){
       exitWeb();openVideo({id:'XKHEtdqhLK8',start:0},true)
       const deadline=performance.now()+45000
       while(!hd()&&performance.now()<deadline)await pause(300)
       if(!hd())throw Error('initial 1080p')
       emit('player',{height:media.height,frames:media.frames})
     }
   }
   if(tabs.length!==count||new Set(tickets).size!==count)throw Error('unique tabs')
   const deadline=performance.now()+35000
   let anchor
   while(performance.now()<deadline){
     if(!hd())anchor=null
     else if(!anchor)anchor=media
     else if(media.position-anchor.position>4&&media.frames>anchor.frames)break
     await pause(250)
   }
   if(!hd()||!anchor||media.position-anchor.position<=4)throw Error('background HD unstable')
   const slots=quick?count:count*2+2,slot=quick?3200:600000/slots
   start=performance.now();emit('begin')
   for(let step=0;step<slots;step++){
     await pause(Math.max(0,start+slot*step-performance.now()))
     const i=step<count*2?step%count:slots-1-step
     selectTab(tabs[i])
     const data=await inspect(i)
     const ok=!!data&&data[1]===pages[i][1]&&data[2]===1&&!data[4]&&data[8]===1&&
       webSession===tickets[i]&&tabs.length===count
     emit('visit',{step,i,data,ok,hd:!!hd()})
   }
   await pause(Math.max(0,start+slots*slot-performance.now()))
   emit('end')
   while(tabs.length)closeTab(tabs.at(-1))
   stop(false);await pause(5000);emit('pass')
 }catch(e){emit('fail',{error:String(e)})}
},100)
