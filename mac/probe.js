// Only installed with --probe in an isolated WKContentWorld.
if (location.hostname === 'www.youtube-nocookie.com') {
  // Selection is performed by the same controls as interactive playback.
  const period=800
  let sample=0
  setInterval(()=>{
    const v=document.querySelector('video')
    const stats={stamp:Date.now(),width:v?.videoWidth,height:v?.videoHeight,position:v?.currentTime,
      bufferedStart:v?.buffered.length?v.buffered.start(0):null,
      bufferedEnd:v?.buffered.length?v.buffered.end(v.buffered.length-1):null,
      paused:v?.paused,ready:v?.readyState,frames:v?.getVideoPlaybackQuality?.().totalVideoFrames,
      ad:!!document.querySelector('.ad-showing'),error:v?.error?.code||0}
    window.parent.postMessage({ftProbe:stats},'https://app.feather.tube')
    if(++sample%2===0)window.webkit.messageHandlers.stats.postMessage(JSON.stringify(stats))
  },period)
}
