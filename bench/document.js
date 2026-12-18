// Only used by an explicit probe. Return numbers, never form data, text or URLs.
(()=>{
 const key='__ftRetentionProbe'
 if(!Object.hasOwn(globalThis,key)){
   Object.defineProperty(globalThis,key,{value:Math.floor(Math.random()*2147483646)+1})
 }
 const fb=location.hostname==='www.facebook.com'
 const has=selector=>!!document.querySelector(selector)
 const login=has('input[type=password],form[action*="/login/"]')
 const timeline=fb&&has('[role=feed],[role=main] [role=article],[data-pagelet^=FeedUnit_]')
 const account=fb&&has('a[href*="/me/"],a[href*="/friends/"],a[href*="/messages/"],[aria-label="Account"],[aria-label="Tài khoản"],[data-pagelet="LeftRail"]')
 const signed=fb&&!login&&location.pathname==='/'&&timeline&&account
 const content=fb?signed:location.hostname==='github.com'
   ?has('a[href*="/tree/"],a[href*="/blob/"]')&&has('main, [role=main]')
   :location.hostname==='www.youtube.com'&&has('a[href^="/watch?"],a[href*="youtube.com/watch?"]')
 return [Math.round(performance.timeOrigin),globalThis[key],
   Number(!!document.body?.childElementCount),Number(login),
   Number(/captcha|unusual traffic|access denied|something went wrong|just a moment/i.test(document.title)),
   Number(signed),Number(timeline),Number(account),Number(content)]
})()
