// Only injected by the isolated --probe benchmark. Load a full public Reel
// (not the lightweight plugin) and Facebook's anonymous landing page.
setTimeout(async()=>{
 const pause=ms=>new Promise(ok=>setTimeout(ok,ms))
 const enabled=window.ftMeasureUltra===true
 let phase='home'
 function mark(label){
   sendHost('stats:'+JSON.stringify({label,phase,ticket:webSession,info:enabled?'ultra':'normal',
     host:webURL?new URL(webURL).hostname:'',n:tabs.length,stamp:Date.now()}))
 }
 async function sample(name,action,ms){
   phase=name;mark('start');action()
   if(['reel','facebook','github'].includes(name)){
     const hosts=name==='github'?['github.com']:['facebook.com','www.facebook.com','m.facebook.com','web.facebook.com']
     for(let i=0;i<80&&!(pageReady&&webURL);i++)await pause(200)
     if(!pageReady||!webURL||!hosts.includes(new URL(webURL).hostname))throw Error('page')
   }
   mark('ready');await pause(ms);mark('end')
 }
 try{
   if(!window.featherTemporaryWeb)throw Error('probe required')
   if(enabled&&!$('#ultraRam'))throw Error('Ultra unavailable')
   save(scope('ultraRam'),enabled)
   save(scope('autoFacebook'),false)
   save(scope('keepLive'),false) // Keep the original discard/park comparison reproducible.
   if(window.ftMeasureNavigation){
     await sample('home',()=>{},2500)
     await sample('github',()=>{newWebTab();navigateWeb('https://github.com/')},6000)
     await sample('facebook',()=>navigateWeb('https://www.facebook.com/'),8500)
     await sample('closed',()=>{while(tabs.length)closeTab(tabs[0])},3000)
     mark('pass')
     return
   }
   await sample('home',()=>{},4000)
   await sample('reel',()=>{newWebTab();navigateWeb('https://www.facebook.com/reel/1675798354236960')},11000)
   await sample('parked',()=>newWebTab(),5000)
   await sample('facebook',()=>navigateWeb('https://www.facebook.com/'),11000)
   await sample('closed',()=>{while(tabs.length)closeTab(tabs[0])},5000)
   mark('pass')
 }catch(e){mark('fail '+e.message)}
},100)
