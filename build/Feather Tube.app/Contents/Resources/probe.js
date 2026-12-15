// Only installed with --probe in an isolated WKContentWorld.
if (location.hostname === 'www.youtube-nocookie.com') {
  const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const label = x=>(x.innerText||x.ariaLabel||'').trim()
  const items = ()=>[...document.querySelectorAll('button,[role=menuitem],[role=menuitemradio],[role=radio],[role=button],option,[role=option],.ytp-menuitem')].filter(x=>x.offsetWidth||x.tagName==='OPTION')
  async function selectQuality(){
    const video=document.querySelector('video')
    if(!video || video.videoHeight===1080)return
    document.querySelector('.player-settings-icon,.ytp-settings-button')?.click()
    await wait(600)
    items().find(x=>/Chất lượng|Quality|[0-9]{3,4}p/.test(label(x)))?.click()
    await wait(600)
    const hd=items().find(x=>label(x).startsWith('1080p')&&!label(x).includes('Premium'))
    if(hd?.tagName==='OPTION'){
      hd.parentElement.value=hd.value
      hd.parentElement.dispatchEvent(new Event('change',{bubbles:true}))
    }else hd?.click()
    await wait(650)
    if(video.paused){video.muted=true;await video.play()}
    await wait(1600)
    if(video.paused){video.muted=true;await video.play()}
  }
  setTimeout(selectQuality,5500)
  setInterval(()=>{
    const v=document.querySelector('video')
    const stats={stamp:Date.now(),width:v?.videoWidth,height:v?.videoHeight,position:v?.currentTime,
      paused:v?.paused,ready:v?.readyState,frames:v?.getVideoPlaybackQuality?.().totalVideoFrames,
      ad:!!document.querySelector('.ad-showing'),error:v?.error?.code||0}
    window.webkit.messageHandlers.stats.postMessage(JSON.stringify(stats))
  },2000)
}
