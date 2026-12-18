// Load all 15 public pages before timing. Never inject into a regular session.
setTimeout(async()=>{
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const urls=[]
 for(let i=0;i<5;i++){
   urls.push('https://www.facebook.com/'+['','watch/','groups/','marketplace/','gaming/'][i],
     'https://github.com/'+['','explore','trending','rust-lang/rust','microsoft/vscode'][i],
     'https://www.youtube.com/'+['','results?search_query=music','@YouTube','results?search_query=github','@Google'][i])
 }
 const short=!!window.ftQuick
 const pages=[],tickets=[]
 let start=0,doc=null,media=null
 function emit(label,data={}){
   sendHost('stats:'+JSON.stringify({label,stamp:Date.now(),ms:start?Math.round(performance.now()-start):null,
     n:tabs.length,index:tabs.indexOf(activeTab),ticket:webSession,host:webURL?new URL(webURL).hostname:'',
     ...data}))
 }
 async function wait(test,limit){
   const end=performance.now()+limit
   while(!test()&&performance.now()<end)await delay(80)
   return !!test()
 }
 window.benchDocument=(id,values)=>{if(id===webSession)doc=values}
 addEventListener('message',e=>{
   if(e.origin!=='https://www.youtube-nocookie.com'||e.source!==$('#player')?.contentWindow)return
   if(e.data?.ftProbe)media=e.data.ftProbe
   if(e.data?.ftSample&&window.ipc)sendHost('stats:'+JSON.stringify(e.data.ftSample))
 })
 async function inspect(i){
   if(!await wait(()=>pageReady&&webURL&&new URL(webURL).hostname===new URL(urls[i]).hostname, start?5000:20000))return null
   doc=null
   webCommand('document')
   if(!await wait(()=>doc!==null,4000))return null
   return doc
 }
 try{
   if(!window.featherTemporaryWeb||!keepLive()||!ultraEnabled())throw Error('probe policy')
   emit('config',{short,attached:!!window.ftAttached,video:'XKHEtdqhLK8'})
   openVideo({id:'XKHEtdqhLK8',start:0},true)
   await wait(()=>media?.frames>8&&!media.paused,12000)
   emit('player',{height:media?.height,frames:media?.frames})
   for(let i=0;i<urls.length;i++){
     newWebTab();navigateWeb(urls[i])
     const data=await inspect(i)
     if(!data||!data[0]||!data[1]||!data[2]||data[4])throw Error('setup '+i+' '+JSON.stringify(data))
     pages.push(data);tickets.push(webSession)
     emit('setup',{data})
   }
   if(tabs.length!==15||new Set(tickets).size!==15)throw Error('unique tabs')
   await delay(2500)
   const rounds=short?1:2,slot=short?2000:20000
   start=performance.now();emit('begin')
   for(let step=0;step<rounds*urls.length;step++){
     await delay(Math.max(0,start+slot*step-performance.now()))
     const i=step%urls.length, t=performance.now()
     selectTab(tabs[i])
     const data=await inspect(i)
     // WebKit rounds timeOrigin independently on successive reads (observed ±1ms).
     // The random, document-local marker is never recreated on a resumed page.
     const same=!!data&&data[1]===pages[i][1]&&data[2]===1&&!data[4]
     emit('visit',{step,i,data,same,originDelta:data?data[0]-pages[i][0]:null,ok:same&&webSession===tickets[i]&&tabs.length===15,latency:Math.round(performance.now()-t)})
     if(!short&&i===14){
       await delay(Math.max(0,start+slot*(step+1)-9000-performance.now()))
       exitWeb();emit('player-tab')
     }
   }
   await delay(Math.max(0,start+slot*rounds*urls.length-performance.now()))
   emit('end')
   while(tabs.length)closeTab(tabs[0])
   stop(false);await delay(5000);emit('pass')
 }catch(e){emit('fail',{error:String(e)})}
},100)
