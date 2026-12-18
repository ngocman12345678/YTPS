setTimeout(async()=>{
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 if(!webMode){enterWeb();return}
 let status=''
 const native=webState
 webState=(...args)=>{native(...args);if(args[0]===webSession&&(args[4]!=='ready'||args[1]))status=args[4]}
 function log(label){sendHost('stats:'+JSON.stringify({phase:'rules',label,info:status,blocked:activeTab.filter,session:webSession}))}
 async function check(action,expectReady){
    status=''
    action()
    for(let i=0;i<45&&!['error','ready','blocked','filterError'].includes(status);i++)await pause(200)
    log('check')
    if(expectReady?status!=='ready':!['error','blocked'].includes(status))throw Error(status)
 }
 try{
   await check(()=>navigateWeb('example.com'),false)
   await check(toggleFilter,true)
   await check(toggleFilter,false)
   log('pass')
 }catch(e){log('fail '+e)}
},0)
