// Only used when the executable was started with --probe.
if(location.href==='https://app.feather.tube/index.html' && window===top){
  window.addEventListener('message',e=>{
    if(e.source!==document.getElementById('player')?.contentWindow || e.origin!=='https://www.youtube-nocookie.com')return
    if(e.data?.ftSample)window.ipc.postMessage('stats:'+JSON.stringify(e.data.ftSample))
  })
  window.addEventListener('DOMContentLoaded',()=>{
    probeAutoLite('XKHEtdqhLK8')
    /* floating */
  },{once:true})
}
