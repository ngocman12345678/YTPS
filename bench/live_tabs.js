// Runs only in the isolated app benchmark. No access to an existing profile.
setTimeout(async()=>{
 const keep=window.ftLiveTabs
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const info=keep?'keep':'discard'
 let phase='initial'
 const mark=label=>sendHost('stats:'+JSON.stringify({label,phase,ticket:webSession,info,stamp:Date.now()}))
 async function visit(name,action,host,ms){
   phase=name;mark('start');action()
   if(host){
     for(let i=0;i<150&&!(pageReady&&webURL&&new URL(webURL).hostname===host);i++)await wait(100)
     if(!pageReady||!webURL||new URL(webURL).hostname!==host)throw Error('timeout')
   }
   mark('ready');await wait(ms);mark('end')
 }
 try{
   if(!window.featherTemporaryWeb)throw Error('probe required')
   save(scope('keepLive'),keep)
   if(keepLive()!==keep)throw Error('policy')
   const fb='www.facebook.com',gh='github.com'
   await visit('facebook',()=>{newWebTab();navigateWeb('https://'+fb+'/')},fb,3500)
   const first=activeTab,firstID=webSession
   await visit('github',()=>{newWebTab();navigateWeb('https://'+gh+'/')},gh,4500)
   const second=activeTab,secondID=webSession
   await visit('facebook2',()=>selectTab(first),fb,5000)
   if((webSession===firstID)!==keep)throw Error('first')
   await visit('youtube',()=>exitWeb(),null,2500)
   await visit('github2',()=>selectTab(second),gh,3500)
   if((webSession===secondID)!==keep)throw Error('second')
   await visit('facebook3',()=>selectTab(first),fb,4000)
   if((webSession===firstID)!==keep)throw Error('return')
   await visit('closed',()=>{closeTab(second);closeTab(first)},null,3000)
   mark('pass')
 }catch(e){mark('fail '+e.message)}
},100)
