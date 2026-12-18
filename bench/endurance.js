// Timed portion begins only after all sixteen public pages have loaded.
setTimeout(async()=>{
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const urls=['https://www.facebook.com/','https://github.com/',
   ...['Computer','Internet','Web_browser','Memory','Video','Music','Software','Mathematics','Physics','Biology','Astronomy','Earth','Moon','Sun'].map(s=>'https://en.wikipedia.org/wiki/'+s)]
 let sample=null,status='',offset=-1,begin=0,step=-1
 const now=()=>Date.now()
 function log(label,extra={}){
   const frame=$('#player')?.getBoundingClientRect()
   sendHost('stats:'+JSON.stringify({label,stamp:now(),elapsed:begin?(now()-begin)/1000:null,
     step,session:webSession,n:tabs.length,index:tabs.indexOf(activeTab),host:webURL?new URL(webURL).hostname:'',
     listening:webMode&&!!current,position:sample?.position,h:sample?.height,frames:sample?.frames,
     target:appliedQuality,decodedHeight,w:frame?.width,playerHeight:frame?.height,...extra}))
 }
 const prev=webState
 webState=(...args)=>{
   prev(...args)
   if(args[0]===webSession&&(args[4]!=='ready'||args[1]))status=args[4]
 }
 window.benchOffset=(id,y)=>{if(id===webSession)offset=y}
 addEventListener('message',e=>{
   if(e.origin!=='https://www.youtube-nocookie.com'||e.source!==$('#player')?.contentWindow)return
   if(e.data?.ftProbe)sample=e.data.ftProbe
   if(e.data?.ftSample&&window.ipc)sendHost('stats:'+JSON.stringify(e.data.ftSample))
 })
 async function wait(test,ms){
   const end=now()+ms
   while(!test()&&now()<end)await pause(100)
   return !!test()
 }
 async function readY(){
   offset=-1;webCommand('measure')
   await wait(()=>offset>=0,1600)
   return offset
 }
 const moving=()=>sample&&sample.frames>10&&!sample.ad&&!sample.paused&&!sample.error&&now()-sample.stamp<2600
 const hd=()=>moving()&&sample.height===1080
 const low=()=>moving()&&sample.height<=360&&sample.height>0
 async function ready(){
   return wait(()=>status==='ready'&&webURL&&pageReady,14000)
 }
 try{
   openVideo({id:'XKHEtdqhLK8',start:0},true)
   if(!await wait(hd,40000))throw Error('initial HD')
   log('hd')
   enterWeb()
   for(let i=0;i<urls.length;i++){
     if(i)newWebTab()
     status=''
     navigateWeb(urls[i])
     if(!await ready()){
       log('retry',{status})
       status='';navigateWeb(urls[i])
       if(!await ready())throw Error('load tab '+i+' '+status)
     }
     if(i>=2){
       const y=200+i*16
       webCommand('restore:'+y);await pause(450)
       log('setup',{y:await readY(),goal:y})
     }else log('setup')
   }
   if(!await wait(low,12000))log('low-pending')
   begin=now();log('begin')
   // 20 slots, 30s each. Keep 16 records while switching, including when returning to video.
   const plan=[-1,0,1,2,3,-1,4,5,6,7,-1,8,9,10,11,-1,12,13,14,15]
   for(step=0;step<plan.length;step++){
     const i=plan[step]
     await pause(Math.max(0,begin+step*30000-now()))
     const started=now()
     status=''
     const change=i<0||!webMode
     if(i<0)exitWeb()
     else if(!webMode){
       enterWeb()
       if(activeTab!==tabs[i])selectTab(tabs[i])
     }else selectTab(tabs[i])
     log('switch',{to:i})
     if(change){
       const ok=await wait(i<0?hd:low,13000)
       log('quality',{ok,ms:now()-started})
     }
     if(i>=0){
       const ok=await wait(()=>status==='ready'&&pageReady,Math.min(12000,Math.max(0,started+22000-now())))
       if(!ok)log('page-error',{status})
       else if(i>=2){
         await pause(1100)
         const y=await readY()
         log('scroll',{y,goal:200+i*16,stored:activeTab.y})
       }
     }
     log('settled')
   }
   await pause(Math.max(0,begin+600000-now()))
   log('end')
   exitWeb()
   log('restored',{ok:await wait(hd,15000)})
   stop(false);log('pass')
 }catch(e){log('fail',{error:String(e)})}
},0)
