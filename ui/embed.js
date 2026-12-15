// Hide all default YouTube embed overlays (both legacy .ytp-* and unified ytm* controls),
// keeping only the video stream, captions/subtitles, and error screens.
(()=>{
 if(window===top)return
 const okHost=location.origin==='https://www.youtube.com'||location.origin==='https://www.youtube-nocookie.com'
 if(!okHost||!location.pathname.startsWith('/embed/'))return
 const css=[
  // Legacy desktop embed overlays inside .html5-video-player
  '.html5-video-player > :not(.html5-video-container):not(.ytp-caption-window-container):not(.ytp-subtitles-player-content):not(.ytp-error):not(.ytp-error-content)',
  '.ytp-chrome-top,.ytp-chrome-bottom,.ytp-gradient-top,.ytp-gradient-bottom',
  '.ytp-pause-overlay,.ytp-pause-overlay-container,.ytp-expand-pause-overlay',
  '.ytp-youtube-button,.ytp-watermark,.ytp-share-button,.ytp-share-button-visible',
  '.ytp-bezel,.ytp-bezel-text-wrapper,.ytp-large-play-button,.ytp-endscreen-content',
  '.ytp-ce-element,.ytp-paid-content-overlay,.ytp-cards-teaser,.ytp-cued-thumbnail-overlay',
  // Unified / 2026 embed overlays rendered outside .html5-video-player
  '#player-control-overlay',
  '.player-controls-overlay',
  '.player-controls-content',
  '.player-controls-background',
  '.player-controls-background-container',
  '.player-controls-top',
  '.player-controls-middle',
  '.player-controls-bottom',
  '.ytmWatchPlayerControlsHost',
  '.ytmVideoInfoContainer',
  '.ytmVideoInfoChannelContainer',
  '.ytmVideoInfoVideoTitleContainer',
  '.ytmFullscreenRelatedVideosEntryPointViewModelHost',
  '.watch-on-youtube-button',
  '.circle-buttons',
  '.icon-share_arrow',
  '.player-control-play-pause-icon',
  '.ytwPlayerMiddleControlsA11ySeekButton',
  '.endscreen-element',
  '.ytm-autonav-endscreen-countdown-container',
  '.ytm-endscreen-overlay',
  'ytm-custom-control',
  'ytm-endscreen-overlay',
  'a[href*="feature=endscreen"]',
  '.media-item-thumbnail-container',
  '.media-item-metadata'
 ].join(',')+'{display:none!important;opacity:0!important;visibility:hidden!important;pointer-events:none!important}'+
 '.html5-video-player,body,html{background:#000!important}'
 function inject(){
  let s=document.getElementById('ft-clean-embed')
  if(!s){
   const root=document.head||document.documentElement
   if(!root)return
   s=document.createElement('style')
   s.id='ft-clean-embed'
   root.appendChild(s)
  }
  if(s.textContent!==css)s.textContent=css
 }
 inject()
 document.addEventListener('DOMContentLoaded',inject,{once:true})
 const mo=new MutationObserver(inject)
 mo.observe(document.documentElement||document,{childList:true,subtree:true})
 setTimeout(()=>mo.disconnect(),20000)
})()
