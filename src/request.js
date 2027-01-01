const publicRequest = (address, options) => {
  if (!/^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?::\d+)?(?:[/?#]|$)/.test(String(address))) {throw new Error("public_https_required");}
  const cfg = Object.assign({}, options || {}, {noCloudflareBypass:true,credentials:"omit"});
  const h=cfg.headers||{};
  for (const k of Object.keys(h)) {if (/^(?:authorization|cookie|proxy-authorization)$/i.test(k)) {throw new Error("private_header");}}
  cfg.timeout=Math.min(9,Math.max(1,Number(cfg.timeout)||9));
  const load=()=>address!=='https://kaa.al/api/fsearch'||typeof $store==='undefined'?patient(address,cfg):searchKaa(address,cfg);
  const post=String(cfg.method||'GET').toUpperCase()!=='GET';
  return !cataloguePage.test(address)||(post&&!address.endsWith('/fsearch'))?load():sharedPage(address+(post?' '+String(cfg.body):''),load);
};

// Search results, show pages and episode lists. The same ones are needed several times during one
// call and again when an episode starts right after its list. Nothing here holds stream links.
const cataloguePage=/^https:\/\/(?:aniworld\.to\/(?:api\/search\/|anime\/[^/?]+(?:\/staffel-\d+)?$)|raw\.githubusercontent\.com\/|www\.animetoast\.cc\/(?:\?s=[^&]*$|[a-z0-9-]+\/$)|kaa\.al\/api\/(?:fsearch$|show\/[^/]+\/(?:language$|episodes\?))|anizone\.to\/anime(?:\?|\/[^/?]+$)|anikage\.cc\/api\/media\/anime\/(?:browse\?|[^/]+\/episodes$)|animesalt\.cx\/(?:\?s=|series\/|movies\/)|latanime\.org\/(?:buscar\?q=|anime\/)|plyr\.animex\.one\/e\/|pp\.animex\.one\/rest\/api\/(?:episodes|servers)\?|api\.ani\.zip\/)/
const pages={call:-1,open:new Map()}
// 48 fixed places keep the memory small. A page that lands on a taken place replaces the old one.
function pageSlot(key){
  let sum=0
  for(let i=0;i<key.length;i++){sum=(sum*31+key.charCodeAt(i))%1_000_003}
  return 'klangspur:page:'+sum%48
}
async function sharedPage(key,load){
  // Requests of an earlier call never answer, see limited().
  if(pages.call!==timer.call){pages.call=timer.call;pages.open=new Map()}
  const {open}=pages
  if(!open.has(key)){open.set(key,readPage(key,load))}
  const now=open.get(key)
  try{
    const page=await now
    // Seanime Mobile has no calls to count, there only running requests are shared.
    if(!ownTimer||page.status===429||page.status>=500){open.delete(key)}
    return {...page,text:async()=>page.raw,json:async()=>JSON.parse(page.raw)}
  }catch(error){open.delete(key);throw error}
}
// A show with a thousand episodes is 1.6 million characters there, most of it descriptions that nobody reads. Every
// source that counts its episodes loaded and parsed all of it again, as it was too long to be kept.
function onlyNumbers(raw){
  if(raw.length<50_000){return raw}
  try{
    const data=JSON.parse(raw)
    for(const ep of Object.values(data.episodes||{})){for(const name of ['overview','summary','image','rating']){delete ep[name]}}
    delete data.images
    return JSON.stringify(data)
  }catch{return raw}
}
async function readPage(key,load){
  const store=typeof $store==='undefined'?null:$store,slot=pageSlot(key),old=store?.get(slot)
  if(old&&old.key===key&&old.until>Date.now()){return {ok:true,status:200,url:old.url,headers:{},raw:old.raw}}
  const res=await load(),body=await res.text(),raw=key.startsWith('https://api.ani.zip/')&&res.status===200?onlyNumbers(body):body
  if(store&&res.status===200&&raw.length<=400_000){store.set(slot,{key,until:Date.now()+120_000,url:res.url,raw})}
  return {ok:res.ok,status:res.status,url:res.url,headers:res.headers,raw}
}

// Seanime ignores `timeout` and waits 35 seconds for a dead connection. Its extensions have no
// timer either. A request that is cancelled before it starts sends nothing, but hands control back
// to Seanime. Together with short sleeps that makes a clock for as long as requests are open.
// It must not start while Seanime is still running the call itself, see timed(). Without timed()
// that is certain after the first real answer. Seanime Mobile keeps timeouts itself.
const timer={waiting:new Set(),on:false,ready:false,over:false,closing:false,call:0,open:0,running:0,busy:0,queue:[],sites:{}}
const ownTimer=typeof $sleep==='function'&&/\[native code\]/.test(Function.prototype.toString.call(fetch))
async function tick(){
  timer.open++
  await fetch('https://1.1.1.1/',{signal:{aborted:true,reason:'tick'}}).catch(()=>{})
  timer.open--
}

async function runClock(){
  if(timer.on||!timer.ready){return}
  timer.on=true
  const {call}=timer
  let last=Date.now()
  while(true){
    await tick()
    // Never go on once the call is over: Seanime hands this runtime to the next one.
    if(timer.call!==call){return}
    const now=Date.now(),blocked=now-last>1000?now-last:0
    last=now
    for(const item of timer.waiting){
      // A source that sleeps on its own stops everything, answers included. On a computer that is busy
      // with something else this happens all the time, so the extra time has an end.
      const spare=item.spare??3000,extra=Math.min(blocked,spare)
      item.spare=spare-extra
      item.until+=extra
      if(now>item.until){timer.waiting.delete(item);item.expire()}
    }
    if(!timer.waiting.size){break}
    $sleep(15)
  }
  timer.on=false
}
function limited(address,cfg){
  if(!ownTimer){return ticking(address,cfg)}
  return new Promise((resolve,reject)=>{
    // Slower sources stop once the call is over.
    if(timer.over||timer.closing){return}
    const {call}=timer,site=String(address).split('/')[2]
    const free=()=>{
      if(item.done||timer.call!==call){return}
      item.done=true
      if(item.sent){timer.busy--;timer.sites[site]--}
      sendNext()
    }
    const item={until:0,expire:()=>{free();reject(new Error('timeout '+site))}}
    // Answers for a call that is already over are dropped.
    const settle=give=>(value)=>{
      timer.open--
      // The place of an old request is free again for the call that runs now.
      if(timer.call!==call){sendNext();return}
      timer.running--
      free()
      timer.waiting.delete(item)
      timer.ready=true
      give(value)
      void runClock()
    }
    const send=()=>{
      // It may have waited too long for a place.
      if(item.done){return}
      item.sent=true
      item.until=Date.now()+cfg.timeout*1000
      timer.waiting.add(item)
      timer.open++
      timer.running++
      timer.busy++
      timer.sites[site]=(timer.sites[site]||0)+1
      fetch(address,cfg).then(settle(resolve)).catch(settle(reject))
      void runClock()
    }
    if(roomLeft()){send();return}
    item.until=Date.now()+cfg.timeout*1000
    timer.waiting.add(item)
    timer.queue.push({send,site})
    void runClock()
  })
}
// Seanime runs at most 50 requests at a time and dead ones keep their place for half a minute, also
// those of earlier calls. If all are taken even the clock stops, so some always stay free.
function roomLeft(){return timer.busy<30&&timer.open<44}
// The site with the fewest running requests is next. A long show has twenty pages at some sites, and
// the one request of another source would wait for all of them.
function sendNext(){
  while(timer.queue.length&&!timer.closing&&!timer.over&&roomLeft()){
    const load=timer.queue.map(({site})=>timer.sites[site]||0)
    timer.queue.splice(load.indexOf(Math.min(...load)),1)[0].send()
  }
}
// Gives up waiting for something that would only be a bonus.
function within(job,seconds){
  if(!ownTimer){return job}
  return new Promise((resolve,reject)=>{
    const item={until:Date.now()+seconds*1000,expire:()=>reject(new Error('timeout'))}
    timer.waiting.add(item)
    void runClock()
    job.then(resolve).catch(reject).finally(()=>timer.waiting.delete(item))
  })
}
// Seanime Mobile gives extensions no timer, but it keeps the timeout of every request. So each answer
// is a tick there: waiting ends with the first one after the deadline. Once `until` is set, requests
// only get the time that is left and none starts later.
const mobile={waiting:new Set(),until:0,clock:false,turn:0}
// Without an answer there would be no tick, and one site that never replies held up everything for a minute.
// Nobody lives at this address, it is reserved for documentation. Asking it just takes until the timeout.
async function mobileClock(){
  if(mobile.clock){return}
  mobile.clock=true
  for(let turns=0;mobile.waiting.size&&turns<80;turns++){
    const start=Date.now()
    try{await fetch('https://192.0.2.1/',{timeout:0.5,noCloudflareBypass:true})}catch{}
    mobile.waiting.forEach(check=>check())
    // Without a network it fails at once and is no clock.
    if(Date.now()-start<200){break}
  }
  mobile.clock=false
}
// For every page without a stated length Seanime Mobile counts the bytes one character at a time. With the
// ten million characters of a start that took longer than everything else together, and nobody reads the number.
if(!ownTimer&&typeof Buffer==='function'){
  const count=Buffer.byteLength
  Buffer.byteLength=(text,...rest)=>typeof text==='string'&&text.length>2000?text.length:count(text,...rest)
}
function ticking(address,cfg){
  const left=mobile.until?(mobile.until-Date.now())/1000:cfg.timeout
  if(left<=0){return Promise.reject(new Error('timeout'))}
  return fetch(address,{...cfg,timeout:Math.min(cfg.timeout,Math.max(0.5,left))}).finally(()=>mobile.waiting.forEach(check=>check()))
}
// Like within(), but also counts in Seanime Mobile.
function bounded(job,seconds){
  if(ownTimer){return within(job,seconds)}
  const until=Date.now()+seconds*1000
  return new Promise((resolve,reject)=>{
    const check=()=>{if(Date.now()>=until){mobile.waiting.delete(check);reject(new Error('timeout'))}}
    mobile.waiting.add(check)
    void mobileClock()
    job.then(resolve,reject).finally(()=>mobile.waiting.delete(check))
  })
}
// Extra work may go on for some seconds. Then nothing new starts and running requests get a last
// moment, so that hardly any is left when the call ends.
async function windDown(job,seconds){
  await within(job,seconds).catch(()=>null)
  timer.closing=true
  const until=Date.now()+900
  while(timer.running&&Date.now()<until){
    $sleep(5)
    await tick()
  }
}
// Single connections stall now and then, a second one usually answers at once.
async function patient(address,cfg){
  try{return await limited(address,{...cfg,timeout:Math.min(5,cfg.timeout)})}
  catch(error){
    if(!/^timeout |timed? ?out|aborted/i.test(error&&error.message)){throw error}
    return limited(address,cfg)
  }
}
// Marks one call from Seanime. Clock and open requests end with it.
function nextCall(over){
  timer.call++
  timer.waiting.clear()
  timer.on=false
  timer.ready=!over
  timer.over=over
  timer.closing=false
  timer.running=0
  timer.busy=0
  timer.queue=[]
  timer.sites={}
}
// Seanime runs a call on one thread and all answers on another, without a lock. It also hands a
// runtime to the next call while old requests are open. Both threads at once crash it. So the
// call itself only sends this request and everything else happens on the answer thread. The method
// is invalid, nothing leaves the computer, but packing the body takes about 5 ms. By then the
// call has returned.
const handOver={method:'NO GO',noCloudflareBypass:true,body:{pause:ownTimer?'x'.repeat(3e6):''}}
async function runCall(job){
  nextCall(false)
  try{return await job()}
  finally{
    nextCall(true)
    // Most open requests end within a moment, then nothing is left for the next call to meet.
    const until=Date.now()+300
    while(timer.open&&Date.now()<until){
      $sleep(5)
      await tick()
    }
  }
}
function timed(job){
  if(!ownTimer){mobile.until=0;mobile.turn++;return job()}
  return new Promise((resolve,reject)=>{
    const begin=()=>{runCall(job).then(resolve,reject)}
    fetch('https://1.1.1.1/',handOver).then(begin,begin)
  })
}

async function searchKaa(address,cfg){
  const key='klangspur:kaa:retry'
  if($store.get(key)>Date.now()){throw new Error('KAA temporarily unavailable')}
  try{
    const res=await patient(address,{...cfg,timeout:Math.min(4,cfg.timeout)})
    if(res.status===429||res.status===403||res.status>=500){
      $store.set(key,Date.now()+(res.status===429?120_000:30_000))
    }
    return res
  }catch(error){
    // A request that Medley itself cut short says nothing about the site.
    if(!mobile.until){$store.set(key,Date.now()+30_000)}
    throw error
  }
}

// Sources report every step. Seanime writes each line to its log and hands it on, nobody reads it.
const quiet={log(){},info(){},warn(){},error(){},debug(){}}

// Everything Medley wants to know from AniList about a show, in one request that all of it shares.
const aniQuery='id idMal format countryOfOrigin episodes nextAiringEpisode{episode airingAt} title{native} startDate{year month day} relations{edges{relationType node{type relations{edges{relationType node{id type format episodes title{romaji english} startDate{year month day}}}}}}}'
const aniOpen={call:-1,jobs:new Map()}
const aniIds={}
async function aniMedia({id,idMal}){
  id=id||aniIds[idMal]
  // Requests of an earlier call never answer, see limited().
  if(aniOpen.call!==timer.call){aniOpen.call=timer.call;aniOpen.jobs=new Map()}
  const {jobs}=aniOpen,name=id?String(id):'m'+idMal
  if(!jobs.has(name)){jobs.set(name,askAniList(id,idMal,name))}
  try{return await jobs.get(name)}
  finally{if(!ownTimer){jobs.delete(name)}}
}
async function askAniList(id,idMal,name){
  const store=typeof $store==='undefined'?null:$store,key='klangspur:anilist:'+(id?id%64:'m'+idMal%64),old=store?.get(key)
  if(old&&old.name===name&&old.until>Date.now()){return JSON.parse(old.data)}
  // AniList allows few requests. After a failure everybody does without it for a minute.
  if(store?.get('klangspur:anilist:retry')>Date.now()){throw new Error('AniList temporarily unavailable')}
  const query='{Media('+(id?'id:'+Number(id):'idMal:'+Number(idMal))+',type:ANIME){'+aniQuery+'}}'
  let res
  try{
    res=await limited('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({query}),timeout:4,noCloudflareBypass:true,credentials:'omit'})
    if(!res.ok){throw new Error('HTTP '+res.status+' AniList')}
  }catch(error){
    // A request that Medley itself cut short says nothing about AniList.
    if(!mobile.until){store?.set('klangspur:anilist:retry',Date.now()+60_000)}
    throw error
  }
  const media=JSON.parse(await res.text()).data.Media
  const data={...media,relations:undefined,family:aniFamily(media)}
  store?.set(key,{name,until:Date.now()+6*3_600_000,data:JSON.stringify(data)})
  return data
}
// The series and extra episodes made from the same book, by date. Only extra episodes need them.
function aniFamily(media){
  if(!/^(?:OVA|ONA|SPECIAL)$/.test(media.format)){return []}
  const found=new Map()
  for(const {relationType,node} of media.relations?.edges||[]){
    if(node.type!=='MANGA'||!/^(?:ADAPTATION|SOURCE)$/.test(relationType)){continue}
    for(const {relationType:kind,node:show} of node.relations?.edges||[]){
      const {year,month,day}=show.startDate||{}
      if(kind==='ADAPTATION'&&show.type==='ANIME'&&/^(?:TV|OVA|ONA|SPECIAL)$/.test(show.format)&&year&&month){
        found.set(show.id,{id:show.id,format:show.format,episodes:show.episodes||0,year,date:year*10_000+month*100+(day||0),titles:[show.title.romaji,show.title.english].filter(Boolean)})
      }
    }
  }
  return [...found.values()].sort((a,b)=>a.date-b.date)
}
// Episodes that are already out, 0 if AniList does not say.
async function aniCount(show){
  try{
    const {episodes,nextAiringEpisode:next}=await aniMedia(show)
    // The answer is some hours old, the next episode may be out by now.
    const out=next?next.episode-(next.airingAt*1000<Date.now()?0:1):0
    return out||episodes||0
  }catch{return 0}
}
