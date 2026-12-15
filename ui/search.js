// Temporary YouTube reader (home, search, related, and login completion).
// Returns only structured video metadata and non-sensitive signed-in display info.
(()=>{
 if(window!==top || location.origin!=='https://www.youtube.com')return
 const path=location.pathname
 const kind=path==='/results'?'search':path==='/watch'?'related':(path==='/'||path.startsWith('/feed/'))?'home':''
 if(!kind)return

 // Prevent any video from playing in background watch/home worker pages.
 const muteVideos=()=>{
   for(const v of document.querySelectorAll('video')){
     try{v.muted=true;v.pause()}catch{}
   }
 }
 if(kind==='related'){
   muteVideos()
   setInterval(muteVideos,300)
 }

 function send(value){
   if(window.webkit?.messageHandlers?.selection)window.webkit.messageHandlers.selection.postMessage(value)
   else if(window.ipc)window.ipc.postMessage(value)
 }

 function safeAvatar(raw){
   if(typeof raw!=='string'||!raw)return ''
   try{
     const u=new URL(raw.startsWith('//')?'https:'+raw:raw)
     if(u.protocol!=='https:')return ''
     if(!['yt3.ggpht.com','yt3.googleusercontent.com'].includes(u.hostname))return ''
     return u.href.slice(0,260)
   }catch{return ''}
 }

 function clean(s,max=180){
   return typeof s==='string'?s.replace(/[\x00-\x1f\u202a-\u202e\s]+/g,' ').trim().slice(0,max):''
 }

 function textOf(node){
   if(!node)return ''
   if(typeof node==='string')return clean(node)
   if(typeof node.simpleText==='string')return clean(node.simpleText)
   if(typeof node.content==='string')return clean(node.content)
   if(Array.isArray(node.runs))return clean(node.runs.map(r=>r.text||'').join(''))
   return ''
 }

 function extractJsonAfter(src,marker){
   const idx=src.indexOf(marker)
   if(idx<0)return null
   let i=src.indexOf('{',idx+marker.length)
   if(i<0)return null
   let depth=0,inStr=false,esc=false
   for(let j=i;j<src.length;j++){
     const c=src[j]
     if(inStr){
       if(esc)esc=false
       else if(c==='\\')esc=true
       else if(c==='"')inStr=false
       continue
     }
     if(c==='"'){inStr=true;continue}
     if(c==='{')depth++
     else if(c==='}'){
       depth--
       if(depth===0){
         try{return JSON.parse(src.slice(i,j+1))}catch{return null}
       }
     }
   }
   return null
 }

 function readInitialData(){
   for(const s of document.scripts){
     const t=s.textContent||''
     if(t.includes('var ytInitialData =')){
       const data=extractJsonAfter(t,'var ytInitialData =')
       if(data)return data
     }
     if(t.includes('window["ytInitialData"] =')){
       const data=extractJsonAfter(t,'window["ytInitialData"] =')
       if(data)return data
     }
   }
   return null
 }

 function detectAuth(data){
   let signedIn=false,name='',avatar=''
   for(const s of document.scripts){
     const t=s.textContent||''
     if(t.includes('"LOGGED_IN":true')){signedIn=true;break}
     if(t.includes('"LOGGED_IN":false')){signedIn=false;break}
   }
   const buttons=data?.topbar?.desktopTopbarRenderer?.topbarButtons
   if(Array.isArray(buttons)){
     for(const b of buttons){
       const menu=b?.topbarMenuButtonRenderer
       if(menu?.avatar?.thumbnails?.length){
         signedIn=true
         avatar=safeAvatar(menu.avatar.thumbnails[menu.avatar.thumbnails.length-1]?.url||menu.avatar.thumbnails[0]?.url)
         name=clean(menu.accessibility?.accessibilityData?.label||'',80)
       }
     }
   }
   const avatarImg=document.querySelector('#avatar-btn img, ytd-topbar-menu-button-renderer img#img')
   if(avatarImg){
     signedIn=true
     if(!avatar)avatar=safeAvatar(avatarImg.getAttribute('src')||'')
     if(!name)name=clean(avatarImg.getAttribute('alt')||'',80)
   }
   if(document.querySelector('a[href*="accounts.google.com/ServiceLogin"]')){
     if(!avatarImg)signedIn=false
   }
   return {signedIn,user:signedIn?{name,avatar}:null}
 }

 const MEMBER_RE=/MEMBERS_ONLY|MEMBERS_FIRST|SPONSORSHIP_STAR|COMMERCE_BADGE_STYLE_TYPE_MEMBERS|\bmembers?\s*(only|first)\b|dành cho hội viên|chỉ dành cho hội viên|hội viên đầu tiên/i
 const LIVE_RE=/BADGE_STYLE_TYPE_LIVE_NOW|THUMBNAIL_OVERLAY_TIME_STATUS_STYLE_LIVE|THUMBNAIL_BADGE_STYLE_LIVE|"style":"LIVE"|"overlayStyle":"LIVE"|LIVE_NOW|người đang xem|\bwatching\b/i
 function matchRenderer(node,re){
   if(!node||typeof node!=='object')return false
   try{
     const s=JSON.stringify(node,(k,v)=>k==='title'||k==='headline'||k==='descriptionSnippet'||k==='thumbnails'||k==='navigationEndpoint'?undefined:v)
     return !!s&&re.test(s)
   }catch{return false}
 }

 function pushRow(rows,limit,item){
   if(!item||typeof item.id!=='string'||!/^[-\w]{11}$/.test(item.id)||rows.has(item.id))return
   const title=clean(item.title,180)
   if(title.length<2||/^[\d: ]+$/.test(title))return
   const meta=clean(item.meta,90)
   const duration=clean(item.duration,18)
   const live=Boolean(item.live)||/người đang xem|\bwatching\b/i.test(meta)||/^(live|trực tiếp)$/i.test(duration)
   const row={
     id:item.id,
     title,
     channel:clean(item.channel,90),
     avatar:safeAvatar(item.avatar),
     duration:live?'':duration,
     meta
   }
   if(item.members)row.members=true
   if(live)row.live=true
   rows.set(item.id,row)
   return rows.size>=limit
 }

 function extractFromRenderer(obj,rows,limit){
   if(!obj||typeof obj!=='object'||rows.size>=limit)return
   if(obj.adSlotRenderer||obj.promotedSparklesWebRenderer||obj.promotedVideoRenderer)return

   const vr=obj.videoRenderer||obj.compactVideoRenderer||obj.gridVideoRenderer
   if(vr&&vr.videoId){
     const thumbs=vr.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail?.thumbnails
       ||vr.channelThumbnail?.thumbnails||[]
     const avatar=thumbs[0]?.url||''
     const metaParts=[textOf(vr.shortViewCountText)||textOf(vr.viewCountText),textOf(vr.publishedTimeText)].filter(Boolean)
     const dur=textOf(vr.lengthText)||(vr.thumbnailOverlays||[]).map(o=>textOf(o?.thumbnailOverlayTimeStatusRenderer?.text)).find(Boolean)||''
     const members=matchRenderer(vr,MEMBER_RE)
     const live=matchRenderer(vr,LIVE_RE)
     pushRow(rows,limit,{
       id:vr.videoId,
       title:textOf(vr.title),
       channel:textOf(vr.ownerText)||textOf(vr.longBylineText)||textOf(vr.shortBylineText),
       avatar,
       duration:dur,
       meta:metaParts.join(' · '),
       members,
       live
     })
     return
   }

   const lv=obj.lockupViewModel
   if(lv&&lv.contentId&&/^[-\w]{11}$/.test(lv.contentId)){
     const md=lv.metadata?.lockupMetadataViewModel
     const title=textOf(md?.title)
     const metaRows=md?.metadata?.contentMetadataViewModel?.metadataRows||[]
     const parts=[]
     for(const r of metaRows){
       for(const p of r?.metadataParts||[]){
         const tx=textOf(p?.text)
         if(tx)parts.push(tx)
       }
     }
     const channel=parts[0]||''
     const meta=parts.slice(1,3).join(' · ')
     const avSources=md?.image?.decoratedAvatarViewModel?.avatar?.avatarViewModel?.image?.sources||[]
     const avatar=avSources[0]?.url||''
     let duration=''
     const overlays=lv.contentImage?.thumbnailViewModel?.overlays||[]
     for(const o of overlays){
       const badges=o?.thumbnailOverlayBadgeViewModel?.thumbnailBadges||[]
       for(const b of badges){
         const tx=clean(b?.thumbnailBadgeViewModel?.text||'',18)
         if(tx&&/\d/.test(tx)){duration=tx;break}
       }
       if(duration)break
     }
     const members=matchRenderer(lv,MEMBER_RE)
     const live=matchRenderer(lv,LIVE_RE)
     pushRow(rows,limit,{id:lv.contentId,title,channel,avatar,duration,meta,members,live})
     return
   }

   const rv=obj.reelItemRenderer
   if(rv&&rv.videoId){
     pushRow(rows,limit,{
       id:rv.videoId,
       title:textOf(rv.headline),
       channel:'',
       avatar:'',
       duration:'Shorts',
       meta:textOf(rv.viewCountText)
     })
     return
   }

   if(Array.isArray(obj)){
     for(const x of obj){
       extractFromRenderer(x,rows,limit)
       if(rows.size>=limit)return
     }
     return
   }
   for(const k of Object.keys(obj)){
     if(k==='topbar'||k==='header'||k==='microformat'||k==='playerOverlays')continue
     extractFromRenderer(obj[k],rows,limit)
     if(rows.size>=limit)return
   }
 }

 function fromInitialData(data,limit){
   const rows=new Map()
   if(!data)return []
   if(kind==='related'){
     const sec=data?.contents?.twoColumnWatchNextResults?.secondaryResults?.secondaryResults?.results
     if(sec)extractFromRenderer(sec,rows,limit)
   } else if(kind==='home'){
     const tabs=data?.contents?.twoColumnBrowseResultsRenderer?.tabs||[]
     const activeTab=tabs.find(t=>t?.tabRenderer?.selected)||tabs[0]
     const grid=activeTab?.tabRenderer?.content?.richGridRenderer?.contents
     if(Array.isArray(grid)){
       for(const entry of grid){
         if(entry?.richSectionRenderer)continue
         if(entry?.richItemRenderer?.content)extractFromRenderer(entry.richItemRenderer.content,rows,limit)
         else if(Array.isArray(entry?.richGridRowRenderer?.contents)){
           for(const cell of entry.richGridRowRenderer.contents){
             if(cell?.richItemRenderer?.content)extractFromRenderer(cell.richItemRenderer.content,rows,limit)
             if(rows.size>=limit)break
           }
         }
         if(rows.size>=limit)break
       }
     }
     if(!rows.size)extractFromRenderer(data?.contents,rows,limit)
   } else {
     extractFromRenderer(data?.contents,rows,limit)
   }
   return Array.from(rows.values())
 }

 function fromDom(limit){
   const rows=new Map()
   const root=kind==='related'?(document.querySelector('#related, ytd-watch-next-secondary-results-renderer')||document):document
   for(const a of root.querySelectorAll('a[href*="/watch?"],a[href^="/shorts/"]')){
     let u
     try{u=new URL(a.href)}catch{continue}
     if(u.origin!==location.origin)continue
     const id=u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.split('/')[2]
     if(!id||!/^[-\w]{11}$/.test(id)||rows.has(id))continue
     const card=a.closest('ytd-video-renderer,ytd-rich-item-renderer,ytd-compact-video-renderer,yt-lockup-view-model,ytm-video-with-context-renderer,ytm-compact-video-renderer,ytm-video-renderer')||a.parentElement
     if(!card||card.closest('ytd-ad-slot-renderer,ytm-promoted-video-renderer'))continue
     if(kind==='home'&&card.closest('ytd-rich-section-renderer'))continue
     const title=(card.querySelector('h3, #video-title, .yt-lockup-metadata-view-model__title, .media-item-headline, .compact-media-item-headline')?.textContent||a.title||a.innerText||a.getAttribute('aria-label')||'').trim()
     const channel=(card.querySelector('a[href^="/@"], #channel-name #text, #channel-name, .yt-content-metadata-view-model__metadata-row span')?.textContent||'').trim()
     const avatarEl=card.querySelector('yt-img-shadow#avatar img, #channel-thumbnail img, yt-avatar-shape img, img[src*="yt3.ggpht.com"], img[src*="yt3.googleusercontent.com"]')
     const avatar=avatarEl?.getAttribute('src')||''
     const duration=(card.querySelector('ytd-thumbnail-overlay-time-status-renderer #text, badge-shape .badge-shape-wiz__text, .yt-badge-shape__text')?.textContent||'').trim()
     const metaNodes=Array.from(card.querySelectorAll('#metadata-line span, .yt-content-metadata-view-model__metadata-row:nth-child(2) span')).map(n=>clean(n.textContent,40)).filter(Boolean)
     const meta=metaNodes.slice(0,2).join(' · ')
     const members=!!card.querySelector('.badge-style-type-members-only, [aria-label*="Members only"], [aria-label*="Members first"], [aria-label*="hội viên"], [aria-label*="Hội viên"]')
       || Array.from(card.querySelectorAll('ytd-badge-supported-renderer, badge-shape, .yt-badge-shape__text, .yt-content-metadata-view-model__metadata-row')).some(n=>MEMBER_RE.test(n.textContent||''))
     const live=!!card.querySelector('.badge-style-type-live-now, [overlay-style="LIVE"], [aria-label*="LIVE"], [aria-label*="Trực tiếp"]')
       || Array.from(card.querySelectorAll('ytd-badge-supported-renderer, badge-shape, .yt-badge-shape__text')).some(n=>/^(live|trực tiếp)$/i.test(clean(n.textContent,24)))
     if(pushRow(rows,limit,{id,title,channel,avatar,duration,meta,members,live}))break
   }
   return Array.from(rows.values())
 }

 const currentWatchId=kind==='related'?new URLSearchParams(location.search).get('v')||'':''
 const limit=kind==='home'?30:24
 let attempts=0,sent=false

 function emit(items,auth){
   if(sent)return
   sent=true
   const filtered=currentWatchId?items.filter(x=>x.id!==currentWatchId):items
   const payload={kind,signedIn:auth.signedIn,user:auth.user,items:filtered}
   send('list:'+(auth.signedIn?'1:':'0:')+btoa(unescape(encodeURIComponent(JSON.stringify(payload)))))
 }

 const tick=setInterval(()=>{
   const data=readInitialData()
   const auth=detectAuth(data)
   let items=fromInitialData(data,limit)
   if(items.length<6){
     const domItems=fromDom(limit)
     if(domItems.length>items.length)items=domItems
   }
   const minWanted=kind==='related'?6:8
   if(items.length>=minWanted || (++attempts>=10 && items.length>0) || attempts>=28){
     clearInterval(tick)
     emit(items,auth)
   }
 },350)
})()
