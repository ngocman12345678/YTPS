// Only used by an explicit probe. Return numbers, never form data, text or URLs.
(()=>{
 const key='__ftRetentionProbe'
 if(!Object.hasOwn(globalThis,key)){
   Object.defineProperty(globalThis,key,{value:Math.floor(Math.random()*2147483646)+1})
 }
 return [Math.round(performance.timeOrigin),globalThis[key],
   Number(!!document.body?.childElementCount),Number(!!document.querySelector('input[type=password]')),
   Number(/captcha|unusual traffic|access denied|something went wrong|just a moment/i.test(document.title))]
})()
