// Evaluated by the native host in the active page. The host substitutes a bounded integer.
(()=>{
 const y=__OFFSET__
 let stopped=false,attempt=0,timer
 const signals=['pointerdown','touchstart','wheel','keydown','pagehide']
 function stop(){
   stopped=true;clearTimeout(timer)
   for(const name of signals)window.removeEventListener(name,stop,true)
 }
 function apply(){
   if(stopped)return
   window.scrollTo({left:0,top:y,behavior:'instant'})
   if(Math.abs(window.scrollY-y)<2||++attempt===8){stop();return}
   timer=setTimeout(apply,Math.min(650,attempt*90))
 }
 for(const name of signals)window.addEventListener(name,stop,{capture:true,passive:true})
 apply()
})()
