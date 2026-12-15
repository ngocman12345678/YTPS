// Only used when the executable was started with --probe.
if(location.href==='https://app.feather.tube/index.html' && window===top){
  window.addEventListener('message',e=>{
    if(e.source!==document.getElementById('player')?.contentWindow || e.origin!=='https://www.youtube-nocookie.com')return
    if(e.data?.ftSample)window.ipc.postMessage('stats:'+JSON.stringify(e.data.ftSample))
  })
  window.addEventListener('DOMContentLoaded',()=>{
    openVideo({id:'XKHEtdqhLK8',start:0},true)
    setFloat(true)
  },{once:true})
}
