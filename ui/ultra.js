// Only installed in the unprivileged browser, never in the YouTube shell.
// Work on the feed, leaving the dedicated video player, calls and chat alone.
(()=>{
 if(window!==window.top||location.protocol!=='https:'||
    !['www.facebook.com','web.facebook.com','m.facebook.com','facebook.com'].includes(location.hostname))return
 const feed='[role="feed"],[role="main"] [role="article"],[role="main"] [data-pagelet^="FeedUnit_"]'
 const ignore='[role="dialog"],[contenteditable="true"],[role="complementary"]'
 const target='img,video,[role="article"],[data-pagelet^="FeedUnit_"]'
 let watched=new WeakSet()
 const pending=new Map()
 function inFeed(node){
   return !/^\/(?:reels?|watch|videos|plugins|messages|live|video\.php)(?:\/|$)/.test(location.pathname)&&
     node.isConnected&&node.closest(feed)&&!node.closest(ignore)
 }
 // Don't unload sources or touch an audible, user-controlled or floating video.
 function eligible(v){
   return inFeed(v)&&v.muted&&!v.controls&&!v.srcObject&&!v.seeking&&
     !document.fullscreenElement&&!document.webkitFullscreenElement&&
     document.pictureInPictureElement!==v&&!v.webkitDisplayingFullscreen&&
     (!v.webkitPresentationMode||v.webkitPresentationMode==='inline')
 }
 function cancel(v){
   clearTimeout(pending.get(v));pending.delete(v)
 }
 function defer(v){
   if(!eligible(v)||pending.has(v))return
   pending.set(v,setTimeout(()=>{
     pending.delete(v)
     if(!eligible(v))return
     const r=v.getBoundingClientRect()
     if(r.bottom>=-240&&r.top<=innerHeight+240)return
     if(!v.paused)v.pause()
     if(v.preload!=='none')v.preload='none'
   },650))
 }
 const videos=new IntersectionObserver(entries=>{
   for(const e of entries){
     const v=e.target
     if(!v.isConnected){videos.unobserve(v);watched.delete(v);cancel(v)}
     else if(e.isIntersecting)cancel(v)
     else defer(v)
   }
 },{rootMargin:'240px 0px'})
 function prepare(node){
   if(!inFeed(node))return
   if(node.tagName==='IMG'){
     if(!node.complete&&node.fetchPriority!=='high'){
       node.loading='lazy';node.decoding='async'
     }
   }else if(node.tagName==='VIDEO'){
     if(!watched.has(node)){watched.add(node);videos.observe(node)}
     if(node.paused&&!node.readyState&&!node.autoplay&&!node.srcObject)node.preload='none'
   }else if(node.parentElement?.closest('[role="feed"]')&&!node.parentElement.closest('[role="article"],[data-pagelet^="FeedUnit_"]')){
     // Keep scroll geometry, text selection and the DOM intact.
     if(!node.style.contentVisibility){
       node.style.containIntrinsicSize='auto 500px'
       node.style.contentVisibility='auto'
     }
   }
 }
 function scan(root,removed){
   if(root.nodeType!==1||(!removed&&!root.isConnected))return
   const visit=removed?v=>{if(watched.has(v)){cancel(v);videos.unobserve(v);watched.delete(v)}}:prepare
   const selector=removed?'video':target
   if(root.matches(selector))visit(root)
   if(root.childElementCount)root.querySelectorAll(selector).forEach(visit)
 }
 const observer=new MutationObserver(changes=>{
   // React can insert a whole subtree in a single batch. Scan each root once.
   const added=new Set()
   for(const change of changes){
     for(const node of change.removedNodes)if(!node.isConnected)scan(node,true)
     for(const node of change.addedNodes)if(node.nodeType===1&&node.isConnected)added.add(node)
   }
   for(const node of added){
     let parent=node.parentElement
     while(parent&&!added.has(parent))parent=parent.parentElement
     if(!parent)scan(node,false)
   }
 })
 function start(){
   observer.observe(document,{childList:true,subtree:true})
   if(document.documentElement)scan(document.documentElement,false)
 }
 document.addEventListener('playing',e=>{
   if(e.target.tagName==='VIDEO'&&eligible(e.target))defer(e.target)
 },true)
 window.addEventListener('pagehide',()=>{
   observer.disconnect();videos.disconnect();watched=new WeakSet()
   for(const v of pending.keys())cancel(v)
 })
 window.addEventListener('pageshow',e=>{if(e.persisted)start()})
 start()
})()
