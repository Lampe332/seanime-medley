// AnimeUnity's MP4 host allows two connections at once. Picking the language again needs a third.
const adapters = {
 57: ['KickAssAnime','VidStreaming'], 12:['AnimeSalt','default'],
 34: ['AniWorld','VOE','VidMoly'], 32:['AniToast','voe'], 20:['AnimeUnion','Dub'],
 9:['AnimeGG','GG-DUB'], 7:['AnimeAV1','HLS'], 58:['LatAnime','mp4upload'],
 21:['AnimeUnity','Server1'], 13:['AnimeSaturn','Server 1'], 33:['AniTube','Server 1'], 101:['AniLibria','AniLibria'], 102:['Samehadaku','Samehadaku'], 103:['AnimeVost','AnimeVost'],
 104:['Docchi','Docchi'], 105:['Shahiid','Shahiid'], 106:['PuffyTR','PuffyTR'], 107:['PhimAPI','PhimAPI'], 108:['AnimeBalkan','AnimeBalkan'],
 109:['Voiranime','Voiranime'], 110:['AnimeWorld','AnimeWorld'], 111:['TioAnime','TioAnime'], 112:['WatchAnimeWorld','WatchAnimeWorld'], 113:['Filmpalast','Filmpalast'], 114:['AniZone','AniZone'],
 115:['Zhongwen','Zhongwen'], 116:['AnimeIL','AnimeIL'], 117:['Oploverz','Oploverz'], 118:['AnimesOnline','AnimesOnline'], 119:['AnimeJL','AnimeJL'], 120:['AnimeZone','AnimeZone'], 121:['RistoAnime','RistoAnime'], 122:['Anime108','Anime108'], 123:['Anikage','Anikage'], 124:['UAFIX','UAFIX'], 125:['AnimeJoy','AnimeJoy'], 126:['AnimeIndo','AnimeIndo'], 127:['JKAnime','JKAnime'], 128:['MeusAnimes','MeusAnimes'], 129:['VoiranimeRip','VoiranimeRip'], 130:['xCine','xCine'], 131:['StarDima','StarDima'], 36:['Anikoto','Vidstream-2','HD-2','VidPlay'], 4:['Anime-Sama','Vidmoly'], 24:['AnimeX','AnimeX Dub']
}
// Spoken language of sources without language tags. Checked by ear on samples.
const spoken={131:'ar',130:'de',129:'fr',128:'pt',127:'es',124:'uk',4:'fr',7:'es',9:'en',13:'it',20:'it',21:'it',24:'en',32:'de',33:'pt',34:'de',36:'en',58:'es',101:'ru',103:'ru',107:'vi',109:'fr',110:'it',113:'de',115:'zh',118:'pt',119:'es',122:'th',123:'en'}
// Names of subtitle tracks, used to find the viewer's own language in Sub mode.
const subtitleNames={
 de:/german|deutsch/i,en:/english/i,fr:/french|fran/i,es:/spanish|espa/i,it:/ital/i,pt:/portug/i,ar:/arab/i,
 ru:/russia/i,pl:/polish|polski/i,id:/indones/i,th:/thai/i,ko:/korea/i,hi:/hindi/i,tr:/turk/i,vi:/vietnam/i,
 zh:/chinese|mandarin/i,ms:/malay(?!al)/i,ja:/japanese/i,nl:/dutch|nederl/i,sv:/swed/i,da:/danish/i,fi:/finn/i,
 nb:/norweg|^nob/i,cs:/czech/i,sk:/slovak|^slo$/i,hu:/hungar/i,ro:/roman/i,hr:/croat/i,el:/greek/i,he:/hebrew/i,
 uk:/ukrain/i,sr:/serbian/i,tl:/[fp]ilipino|tagalog|^fil$/i,ta:/tamil/i,te:/telugu/i,
 fa:/persia|farsi/i,bg:/bulgar/i,ca:/catalan/i,bn:/bengali|bangla/i,sl:/slovenia|slovene/i,et:/estonia/i,lt:/lithuan/i,lv:/latvia/i,is:/iceland/i,
 ka:/georgian/i,mk:/macedon/i,sq:/albania/i,bs:/bosnia/i,ur:/urdu/i,si:/sinhal/i,ml:/malayalam/i,gl:/galician/i,eu:/basque/i,mn:/mongol/i
}
// Seanime's player starts with any track called "English", whatever the source marks as default.
// An invisible character inside the word leaves the choice to Medley's own subtitle setting.
const hidden='\u2060'
function quietEnglish(name){return subtitleWish()==='en'?name:name.replaceAll(/\b(e)(ng?(?:lish)?)\b/gi,'$1'+hidden+'$2')}
const subtitleLabels={de:'German',en:'English',ar:'Arabic',zh:'Chinese',da:'Danish',tl:'Filipino/Tagalog',fi:'Finnish',fr:'French',el:'Greek',he:'Hebrew',hi:'Hindi',id:'Indonesian',it:'Italian',ja:'Japanese',ko:'Korean',hr:'Croatian',ms:'Malay',nl:'Dutch',nb:'Norwegian',pl:'Polish',pt:'Portuguese',ro:'Romanian',ru:'Russian',sv:'Swedish',sk:'Slovak',es:'Spanish',ta:'Tamil',te:'Telugu',th:'Thai',cs:'Czech',tr:'Turkish',uk:'Ukrainian',hu:'Hungarian',vi:'Vietnamese',sr:'Serbian',fa:'Persian',bg:'Bulgarian',ca:'Catalan',bn:'Bengali',sl:'Slovenian',et:'Estonian',lt:'Lithuanian',lv:'Latvian',is:'Icelandic',ka:'Georgian',mk:'Macedonian',sq:'Albanian',bs:'Bosnian',ur:'Urdu',si:'Sinhala',ml:'Malayalam',gl:'Galician',eu:'Basque',mn:'Mongolian'}
function subtitleCode(name){
 name=name.replaceAll(hidden,'')
 const known=Object.keys(subtitleNames).find(k=>subtitleNames[k].test(name))
 if(known){return known}
 // Bare codes: "ger", "pt-BR", "es (Castilian)".
 const code=languageCode(/^([a-z]{2,3})(?:[-_]\w+)?(?:\s*\(|$)/i.exec(name)?.[1]||'')
 return subtitleLabels[code]?code:''
}
const regions=[[/latin/i,'Latin America'],[/bra[sz]il/i,'Brazil'],[/portugal/i,'Portugal'],[/spain|espa[nñ]a|\(european|castilian/i,'Spain'],[/tradition/i,'Traditional'],[/simplified/i,'Simplified']]
const kinds=[[/forced|signs/i,'signs only'],[/dubtitle/i,'dubtitles'],[/\b(?:sdh|cc)\b/i,'SDH'],[/\bai\b|generated/i,'auto-generated']]
// Wished language first and selected, then English, then the rest by name. Tracks that only
// translate signs come after the full ones, unless the wished language is already spoken.
function describeTrack(raw){
 const code=subtitleCode(raw),kind=kinds.find(([test])=>test.test(raw))?.[1]
 const region=code==='fr'?'':regions.find(([test])=>test.test(raw))?.[1]
 // "Hindi (Latin)" names the script.
 return {code,kind,region:region==='Latin America'&&code!=='es'?'':region}
}
function arrangeSubtitles(list,spokenCode){
 const wish=subtitleWish(),used=new Map()
 const tracks=(list||[]).filter(t=>/^https:\/\//.test(t.url)).map((t,at)=>{
  const raw=String(t.language||''),{code,kind,region}=describeTrack(raw)
  const extra=[region,kind].filter(Boolean).join(', ')
  const name=quietEnglish((subtitleLabels[code]||raw||'Subtitles')+(extra?' ('+extra+')':''))
  const count=(used.get(name)||0)+1;used.set(name,count)
  const signs=kind==='signs only',late=wish===spokenCode&&code===wish?!signs:signs
  return {url:t.url,name:count>1?name+' '+count:name,rank:[code===wish?0:code==='en'?1:2,Number(late),Number(!!kind)],at}
 })
 tracks.sort((a,b)=>a.rank[0]-b.rank[0]||(a.rank[0]===2?a.name.localeCompare(b.name):0)||a.rank[1]-b.rank[1]||a.rank[2]-b.rank[2]||a.at-b.at)
 return tracks.map((t,i)=>({id:String(i),url:t.url,language:t.name,isDefault:i===0}))
}
// Sources whose Sub version has subtitles of this language burned in.
const burned={ru:[125],uk:[124],de:[34,32],it:[21,13,110,20],es:[7,111,119,127],fr:[109,129],sr:[108],pt:[33,118,128],id:[117,102,126],zh:[115],he:[116],pl:[120,104],ar:[105,121],th:[122],tr:[106],vi:[107]}
function subtitleWish(){
 const k=typeof $getUserPreference==='function'?$getUserPreference('subs'):'de'
 return subtitleNames[k]?k:'de'
}
const formats=new Set(['TV','TV_SHORT','MOVIE','OVA','ONA','SPECIAL'])
const norm = x=>String(x||'').toLowerCase().replaceAll(/[^a-z0-9\u3040-\u9fff]/g,'')
function valid(x){if(!x){throw new Error('Medley: No clear match at this source')}}
const choices=new Set(['none','auto','fast','de','it','en','hi','ta','kn','te','es','fr','pt','ja','ar','id','ko','pl','th','tl','ru','ml','vi','zh','uk'])
function preference(name='audio',fallback='ja'){
 const k=typeof $getUserPreference==='function'?$getUserPreference(name):fallback
 return choices.has(k)?k:fallback
}
// Languages in the order the user wants them. Sub always means Japanese audio.
// What was picked in the player goes first for that show.
function wishes(m){
 if(!m.dub){return ['ja']}
 // A download needs one language, see saveEpisode().
 if(m.only){return [m.only]}
 const list=[...(m.picked?[m.picked]:[]),preference(),preference('audio2','en'),preference('audio3','ja')]
 const order=[...new Set(list.flatMap(k=>k==='none'?[]:[k==='fast'?'auto':k]))]
 // Seanime Mobile has a switch for Sub and Dub. Dub with Japanese first would be the same as Sub.
 return !ownTimer&&order[0]==='ja'&&order.length>1?[...order.slice(1),'ja']:order
}
function decode(s){
 const a=JSON.parse(s)
 valid(Array.isArray(a)&&[8,10].includes(a.length)&&Number.isSafeInteger(a[0])&&a[0]>0&&a.slice(1,3).every(x=>typeof x==='string'&&x.length<320&&!/https?:\/\//i.test(x))&&typeof a[5]==='boolean')
 if(a[6]){aniIds[a[6]]=a[0]}
 return {id:a[0],romajiTitle:a[1],englishTitle:a[2],episodeCount:a[3],startDate:{year:a[4]},dub:a[5],idMal:a[6],status:a[7]?'RELEASING':'FINISHED',format:a[8]||'TV',synonyms:a[9]||[],isAdult:false}
}
// On a computer Medley has no switch for Sub and Dub, the first choice decides. Japanese comes with subtitles.
// Seanime Mobile keeps the switch: its automatic choice leaves out sources without one.
function chosen(m){
 if(!ownTimer){return m}
 const [first]=wishes({...m,dub:true})
 return {...m,dub:!!first&&first!=='ja'}
}
// Sources that start in the language come first, multi-track streams follow.
// AnimeGG and AnimeX are slow and always come last.
const routes={
 auto:[[57,36,12,114,123],[34,32],[20]],
 de:[[34,32],[113,130],[57,36,114,123]], en:[[36],[57,12,4,114,123]], fr:[[4,109],[129],[57,36,114,123]],
 es:[[7,58],[119],[127],[57,36,114,123]], it:[[21,13,110],[57,36,114,123],[20]], pt:[[33,118],[128],[57,36,114,123]], ja:[[57,36,12,114,123]], ru:[[101],[103],[57,36,114,123]], vi:[[107],[57,36,114,123]], zh:[[115],[57,36,114,123]], th:[[122],[57,36,114,123]],
 uk:[[124],[57,36,114,123]],
 ar:[[131],[57,36,114,123]],
 // KickAssAnime, Anikoto, AniZone and Anikage bring switchable subtitles.
 sub:[[57,36,114,123],[12],[34,32],[9],[20],[24]]
}
function groups(m,want=targetLanguage(m)){
 if(!m.dub){
  const own=burned[subtitleWish()]
  if(!own){return routes.sub}
  const [first,...rest]=routes.sub
  return [first,own,...rest.filter(group=>!group.some(k=>own.includes(k)))]
 }
 const primary=routes[want]||(want==='ml'?[[12,112]]:['hi','ta','te','kn'].includes(want)?[[12,112,57,36,114,123]]:[[57,36,114,123]])
 if(['auto','en'].includes(want)){return [...primary,[9,24]]}
 // Filmpalast and xCine only have films here.
 return m.format==='MOVIE'?primary:primary.filter(group=>group[0]!==113)
}
function targetLanguage(m){return wishes(m)[0]}
// First result that passes, without waiting for the slower ones. Null if none does.
function firstWhere(pending,fits){
 return new Promise(resolve=>{
  let open=pending.length
  if(!open){resolve(null)}
  for(const job of pending){
   job.catch(()=>null).then(value=>{
    if(value&&fits(value)){resolve(value)}
    else if(--open===0){resolve(null)}
   })
  }
 })
}
// Even with time limits a dead site costs several seconds per request. A source that hung
// without a result is left out for ten minutes, for this show only. Hanging on a second
// show pauses it for all. Slow answers that work never count. Each server counts alone.
async function guarded(k,m,job,server=''){
 const store=typeof $store==='undefined'?null:$store,key='klangspur:slow:'+k+server,own=key+':'+m.id
 if(!m.force&&['klangspur:slow:'+k,key,own].some(name=>store?.get(name)>Date.now())){
  if(m.state){m.state.skipped=true}
  throw new Error('Medley: Source is paused')
 }
 const start=Date.now()
 try{return await job()}
 catch(error){
  if(store&&Date.now()-start>12_000){
   const until=Date.now()+600_000,last=store.get(key+':last')
   store.set(own,until)
   if(last&&last.id!==m.id&&last.until>Date.now()){store.set(key,until)}
   store.set(key+':last',{id:m.id,until})
  }
  throw error
 }
}
// Whether a source does not have the show in this language at all. An outage, a dead video or an
// episode that is not dubbed yet says nothing about the next episode. Sources word that in many
// ways, but once a title is found the error is always one of Medley's own. Anikoto also answers
// like a missing title while it is throttled.
function lacks(k,error){return k!==36&&(!!error?.missing||!/^Medley|timeout|HTTP (?!404)|status|fail|fetch|connect|unavailable|block|pause/i.test(error?.message||'fail'))}
// The same for a single episode: the source answered, and this one is not there.
function saysNo(k,error){return lacks(k,error)||!!error?.missing||/^Medley: (?:No clear match|Title not found|Several entries|Stream is in another)|not found/i.test(error?.message||'')}
// AnimeToast puts German sound on the Japanese picture: opening and narrator of One Piece stay Japanese for
// two minutes. AniWorld has the version from German television.
function fromTelevision(item,ready){
 return item?.k===32&&!item.sub&&ready.find(other=>other.k===34&&!other.commentary&&other.height*1.3>=item.height)||item
}
async function compareGroup(group,m,n,want,fast){
 const ready=[]
 const pending=group.map(k=>resolveOne(k,m,n,want).then(item=>{ready.push(item);m.quick||=item;m.arrived?.(k,want,m.dub,item);return item}).catch(error=>{m.arrived?.(k,want,m.dub);if(!lacks(k,error)){m.unsure=true}if(!saysNo(k,error)){(m.silent||=new Set()).add(want)}return null}))
 if(fast&&pending.length>1){
  const first=await Promise.race(pending)
  if(first&&first.languages.length>1){return first}
 }
 // Full HD that already starts right does not need a comparison with slower sources.
 // AniZone never ends the comparison: KickAssAnime and Anikoto have more subtitles.
 const settled=item=>item.k!==114&&!item.commentary&&want!=='auto'&&item.height>=1080&&opensFast(item)&&(m.dub||item.ownSubtitles)
 const quick=firstWhere(pending,settled)
 // Once one source delivers, the others get three more seconds to be better. If the first one took
 // long already, as with shows of a thousand episodes, they get less.
 if(await firstWhere(pending,Boolean)){
  const full=await bounded(quick,m.begun?Math.min(3,Math.max(0.5,3.5-(Date.now()-m.begun)/1000)):3).catch(()=>null)
  if(full){return fromTelevision(full,ready)}
 }
 let best
 for(const item of ready){
  if(better(item,best,want)){best=item}
 }
 // A stream that opens slowly costs the phone more than a short wait for one that does not.
 if(best&&!opensFast(best)){
  best=await bounded(firstWhere(pending,x=>opensFast(x)&&x.height>=720&&!x.commentary),spareTime(m,2.5,6)).catch(()=>null)||best
 }
 // After a restart AniWorld reads every season of a long show first.
 if(m.dub&&best?.k===32&&best.height<720&&group.includes(34)){
  await bounded(pending[group.indexOf(34)],m.begun?Math.max(0.1,4.5-(Date.now()-m.begun)/1000):1.5).catch(()=>null)
 }
 return fromTelevision(best,ready)
}
// These have a list of their own for each dub language.
const perLanguage=[4,12,57]
const loading=new Map(),parsed=new Map()
async function episodeList(k,m,n,want=targetLanguage(m)){
 if(typeof $store==='undefined'){return loadEpisodes(k,m,want)}
 const key='klangspur:episodes:'+k+':'+(m.dub&&perLanguage.includes(k)||k===4?want:m.dub)+':'+m.id%4
 const identity=JSON.stringify([m.id,m.idMal,m.episodeCount,m.status,m.romajiTitle,m.englishTitle,m.startDate.year,m.format])
 const entry=$store.get(key)
 // The list itself is fresh after ten minutes, an episode that starts only needs its entry.
 if(entry&&entry.identity===identity&&entry.until>Date.now()&&(n||!(entry.fresh<Date.now()))){
  // A start asks for the same lists dozens of times, with a thousand episodes each that adds up.
  const same=parsed.get(key),list=same?.until===entry.until&&same.identity===identity?same.list:JSON.parse(entry.data)
  parsed.set(key,{identity,until:entry.until,list})
  if(!list){throw missing()}
  if(!n||list.some(ep=>ep.number===n)){return list}
 }
 let list
 try{
  if(ownTimer){list=await guarded(k,m,()=>loadEpisodes(k,m,want))}
  else{
   // In Seanime Mobile a list goes on loading after the page has its episodes. Who starts one then waits for it.
   const name=key+identity
   if(!loading.has(name)){loading.set(name,guarded(k,m,()=>loadEpisodes(k,m,want)).finally(()=>loading.delete(name)))}
   list=await loading.get(name)
  }
 }
 catch(error){
  // The source answered and does not have the show. Outages are never remembered.
  // Anikoto also answers like that while it is throttled.
  if(error.missing&&k!==36){$store.set(key,{identity,until:Date.now()+300_000,data:'null'})}
  throw error
 }
 const data=JSON.stringify(list)
 if(data.length<=2_000_000){
  $store.set(key,{identity,until:Date.now()+2*3_600_000,fresh:Date.now()+600_000,data})
 }
 return list
}
// Catalogues mark dubs in the title, e.g. "Death Note (ITA)".
function plainTitle(title){return String(title).replace(/[\s([-]+(?:ita|dublado|dub|castellano|latino|tv)[)\]]?\s*$/i,'')}
// Most sites write "Hunter x Hunter" and find nothing for "HUNTER×HUNTER".
function lettered(title){return title.replace(/\s*×\s*/g,' x ').trim()}
function names(list){return new Set(list.filter(Boolean).flatMap(t=>[t,lettered(t)]).flatMap(t=>[norm(t),norm(t+' Season 1')]))}
function missing(){return Object.assign(new Error('Medley: Title not found at this source'),{missing:true})}
async function loadEpisodes(k,m,want=targetLanguage(m)){
 const a=new sources[k]()
 const dub=m.dub
 const titles=[m.romajiTitle,m.englishTitle].filter(Boolean)
 // Main titles first. Synonyms often name the whole franchise.
 const known=[names([m.romajiTitle]),names([m.englishTitle]),names([...(m.synonyms||[]),...titles.map(t=>t.replace(/\s*\(\d{4}\)$/,''))])]
 // Extra episodes often have a bare main title, sites file them under the full name.
 const full=/^(?:OVA|ONA|SPECIAL)$/.test(m.format)?(m.synonyms||[]).filter(t=>t.length>15&&/^[ -~×]+$/.test(t)).slice(0,1):[]
 let problem
 for(const query of new Set([...titles,...full].flatMap(t=>[lettered(t),t]))){
  try{
   const found=await a.search({query,dub,audio:want,media:m,year:m.startDate.year})
   const usable=(found||[]).filter(x=>x.id&&x.subOrDub!==(dub?'sub':'dub'))
   for(const set of known){
    const ids=new Set(usable.flatMap(x=>set.has(norm(x.title))||set.has(norm(plainTitle(x.title)))?[x.id]:[]))
    // Some sites list a show twice. The episode count tells which entry is right.
    const lists=await Promise.all([...ids].slice(0,3).map(id=>a.findEpisodes(id).then(list=>checkedList(list,m)).catch(error=>{problem=error;return null})))
    const fitting=lists.filter(Boolean)
    if(fitting.length===1){return fitting[0]}
    if(fitting.length){throw new Error('Medley: Several entries match')}
   }
  }catch(error){problem=error}
 }
 throw problem||missing()
}
function checkedList(list,m){
 const nums=new Set(),out=[]
 for(const ep of list||[]){
  if(!Number.isInteger(ep.number)||ep.number<=0){continue}
  valid(!nums.has(ep.number));nums.add(ep.number);out.push(ep)
 }
 const last=Math.max(...nums)
 valid(nums.has(1)&&out.length<=10_000)
 if(m.status==='FINISHED'&&m.episodeCount>0){
  // Dubs of recent shows are still being released after the original run ended.
  const lagging=m.dub&&m.startDate.year>=new Date().getFullYear()-1&&nums.size<m.episodeCount
  valid(last===nums.size&&(lagging||nums.size===m.episodeCount))
 }
 if(m.status==='RELEASING'&&m.episodeCount>0){valid(last<=m.episodeCount)}
 return out.sort((x,y)=>x.number-y.number)
}
async function resolveOne(k,m,n,want=targetLanguage(m)){
 // Without the episode no server of this source can help.
 valid((await episodeList(k,m,n,want)).some(ep=>ep.number===n))
 const servers=!m.dub&&k===24?['AnimeX Sub']:!m.dub&&k===9?['GG-SUB']:adapters[k].slice(1)
 for(const server of servers){
  // 2026-12-17: mismatched audio/video durations on this VOE dub only.
  if(server==='VOE'&&m.id===20&&n===1){continue}
  const open=name=>guarded(k,m,()=>resolveServer(k,m,n,want,name),name)
  try{
   const sharper=m.dub&&k===34&&server==='VOE'
   // Movies are often low on VOE, VidMoly is asked along with it.
   const twin=sharper&&m.format==='MOVIE'&&open('VidMoly').catch(()=>null)
   const item=await open(server)
   if(!sharper||item.height>=720){return item}
   // AniWorld: some low episodes are sharper on VidMoly than on VOE. From 720p on the wait is not worth it.
   const second=await within(twin||open('VidMoly'),m.low?.[want]?0.1:m.rush?0.8:2).catch(()=>null)
   // VidMoly's servers are the slower ones, a little more height is not worth that.
   return second&&second.height>=item.height*1.3&&better(second,item,want)?second:item
  }
  // All servers of a source carry the same audio.
  catch(error){if(error&&error.otherLanguage){throw error}}
 }
 throw new Error('Medley: No server could be reached')
}
async function resolveServer(k,m,n,want,server){
 // A source that failed once in this call is not asked again for the next language.
 const key=k+server+(perLanguage.includes(k)?want:'')
 m.served||=new Map()
 if(!m.served.has(key)){m.served.set(key,serverOf(k,m,n,want,server))}
 const {playable,headers}=await m.served.get(key)
 let best,problem
 for(const job of playable.slice(0,3).map(src=>inspectSource(src,headers,k,m,want).then(info=>({info}),error=>({error})))){
  const {info,error}=await job
  if(error){problem=error}
  else if(better(info,best,want)){best=info}
 }
 if(!best){throw problem||new Error('Medley: No stream found')}
 return best
}
async function serverOf(k,m,n,want,server){
 const ep=(await episodeList(k,m,n,want)).find(x=>x.number===n);valid(ep)
 const result=await new sources[k]().findEpisodeServer(ep,server)
 const headers={}
 for(const name of Object.keys(result.headers||{})){if(/^(referer|origin|user-agent|accept|sec-fetch-(?:site|mode|dest))$/i.test(name)&&!/[\r\n]/.test(result.headers[name])){headers[name]=result.headers[name]}}
 const playable=(result.videoSources||[]).filter(v=>/^https:\/\/[a-z0-9.-]+(?::\d+)?\//i.test(v.url)&&['m3u8','mp4'].includes(v.type)&&(k!==9||(/^https:\/\/www\.animegg\.org\/play\//.test(v.url)&&result.server===server)))
 valid(playable.length)
 return {playable,headers}
}
// Seanime Mobile opens every track of a stream before the first picture, about half a second each, and keeps loading
// all of them while it plays. Of several resolutions it takes the highest, 4K is too much for most phones.
const opensFast=x=>ownTimer||(x.order||[]).length<4&&!(x.height>1080)
// Waiting for a faster one must not take longer than it saves: `end` counts from the start of the search.
const spareTime=(m,most,end)=>m.begun?Math.min(most,Math.max(0.1,end-(Date.now()-m.begun)/1000)):most
const severalTracks=x=>(x.order||[]).length>1
// One track is lighter than several, but only among pictures of the same size.
const lightness=x=>ownTimer||!opensFast(x)||x.height<720?0:(x.height<1080?1:3)+Number(!severalTracks(x))
function better(a,b,want){
 if(!b){return true}
 const rank=x=>[Number(!x.commentary),Number(!!x.ownSubtitles),lightness(x),want==='auto'?x.languages.length:Number(x.languages.includes(want)),x.height,ownTimer?0:-(x.order||[]).length,x.bandwidth]
 const left=rank(a),right=rank(b)
 for(let i=0;i<left.length;i++){if(left[i]!==right[i]){return left[i]>right[i]}}
 return false
}
function languageCode(code){
 const key=code.toLowerCase().split(/[-_]/)[0]
 return ({ger:'de',deu:'de',jpn:'ja',eng:'en',fra:'fr',fre:'fr',ita:'it',spa:'es',por:'pt',hin:'hi',tam:'ta',tel:'te',kan:'kn',pol:'pl',ara:'ar',ind:'id',kor:'ko',tha:'th',fil:'tl',tgl:'tl',mal:'ml',zho:'zh',chi:'zh',cmn:'zh',vie:'vi',tur:'tr',ukr:'uk',msa:'ms',may:'ms',ben:'bn',mar:'mr',heb:'he',hun:'hu',nld:'nl',dut:'nl',cat:'ca',swe:'sv',ces:'cs',cze:'cs',ron:'ro',rum:'ro',rus:'ru',fas:'fa',per:'fa',bul:'bg',ell:'el',gre:'el',hrv:'hr',srp:'sr',fin:'fi',dan:'da',nor:'nb',slk:'sk',slv:'sl',est:'et',lit:'lt',lav:'lv',isl:'is',kat:'ka',mkd:'mk',sqi:'sq',bos:'bs',urd:'ur',sin:'si',glg:'gl',eus:'eu',mon:'mn',und:'',mul:'',zxx:''})[key] ?? key
}
function localHlsUrl(base,ref){
 const origin=base.match(/^https:\/\/[^/]+/)[0]
 if(ref.startsWith(origin+'/')){return ref}
 if(/^(?:[a-z]+:|\/\/)|\\/i.test(ref)){return null}
 if(ref.startsWith('/')){return origin+ref}
 const path=base.split(/[?#]/)[0]
 return path.slice(0,path.lastIndexOf('/')+1)+ref
}
// Some hosts label video as text/html, so look at the bytes, not at the label.
// Returns the time stamp the segment starts with, or null.
async function probeMedia(url,headers,encrypted){
 const probe=await publicRequest(url,{headers:{...headers,Range:'bytes=0-'+(ownTimer?2255:127)},timeout:5})
 // Seanime Mobile hands out text only and cuts video data at the first zero byte,
 // so nothing may be left of a good segment. A web page always is.
 const start=probe.body||await probe.text()
 valid(probe.ok&&(probe.body?start.length>=16:start||probe.contentLength>=16)&&(encrypted||![60,123,'<','{'].includes(start[0])))
 return probe.body&&!encrypted?firstStamp(start):null
}
// Seconds of the first picture or sound in an MPEG-TS segment. Everything else has none.
function firstStamp(bytes){
 for(let at=0;at+188<=bytes.length&&bytes[at]===0x47;at+=188){
  const p=at+4+(bytes[at+3]&0x20?1+bytes[at+4]:0)
  if(!(bytes[at+1]&0x40)||!(bytes[at+3]&0x10)||p+14>at+188||bytes[p]||bytes[p+1]||bytes[p+2]!==1||!(bytes[p+7]&0x80)){continue}
  return ((bytes[p+9]>>1&7)*2**30+(bytes[p+10]<<22|(bytes[p+11]>>1)<<15|bytes[p+12]<<7|bytes[p+13]>>1))/90_000
 }
 return null
}
// Length and start of a stream, to tell whether the sound of another one fits. Null if it cannot
// serve as a second sound track: Only MPEG-TS in one piece plays next to a strange picture.
function streamTiming(raw,start){
 if(start===null||/#EXT-X-(?:DISCONTINUITY|MAP)\b|#EXT-X-KEY:.*METHOD=(?!NONE)/.test(raw)||!/#EXT-X-ENDLIST/.test(raw)){return null}
 let length=0
 for(const m of raw.matchAll(/#EXTINF:([\d.]+)/g)){length+=Number(m[1])}
 return {length,start}
}
// VidMoly's servers send anything from 1 to 70 Mbit/s. The player starts with the largest picture
// and only steps down once its first piece is there, so on a slow server the screen stays black.
// Half a megabyte tells them apart.
async function tooSlow(url,headers){
 return within(publicRequest(url,{headers:{...headers,Range:'bytes=0-524287'},timeout:5}),1.1).then(()=>false,error=>error.message==='timeout')
}
// Returns the timing, and the smaller picture if the server is too slow for the large one.
async function checkSegment(base,lines,headers,k){
 let encrypted=false,small=null
 const master=lines.findIndex(line=>line.startsWith('#EXT-X-STREAM-INF:'))
 if(master>=0){
  const child=localHlsUrl(base,lines[master+1])
  if(!child){return {}}
  if(/\.urlset\/master\.m3u8/.test(base)){
   const width=line=>Number(/[:,]BANDWIDTH=(\d+)/.exec(line)?.[1]||0)
   const last=lines.findLastIndex(line=>line.startsWith('#EXT-X-STREAM-INF:')),url=localHlsUrl(base,lines[last+1])
   if(url&&width(lines[last])<width(lines[master])){small={url,height:Number(/RESOLUTION=\d+x(\d+)/.exec(lines[last])?.[1]||0)}}
  }
  const response=await publicRequest(child,{headers,timeout:3})
  valid(response.ok)
  const raw=await response.text()
  // AniZone's keys pass through Seanime's player. Encrypted bytes can start with anything.
  encrypted=k===114&&/#EXT-X-KEY:METHOD=AES-128,/.test(raw)
  valid(/^\s*#EXTM3U\s/.test(raw)&&(encrypted||!/#EXT-X-KEY:.*METHOD=(?!NONE)/.test(raw)))
  // Never split a playlist by a pattern: Seanime Mobile tries it at every single character.
  lines=raw.split('\n').map(x=>x.trim())
  base=child
 }
 const ref=lines.find(line=>line&&!line.startsWith('#'))
 valid(ref)
 const url=localHlsUrl(base,ref)
 if(!url){
  // Segments on another host are not checked, only their start is read.
  const start=ownTimer&&/^https:\/\//.test(ref)?await probeMedia(ref,headers,encrypted).catch(()=>null):null
  return {timing:streamTiming(lines.join('\n'),start)}
 }
 const slow=small&&tooSlow(url,headers),start=await probeMedia(url,headers,encrypted)
 return {small:await slow?small:null,timing:streamTiming(lines.join('\n'),start)}
}
function otherLanguage(){return Object.assign(new Error('Medley: Stream is in another language'),{otherLanguage:true})}
async function inspectSource(src,headers,k,m,want){
 const languages=[],label=adapters[k][0]
 let height=0,bandwidth=0,commentary=false,order=[],parts=null,timing=null,sizes=[]
 if(src.type==='mp4'){
  height=Number((/(\d{3,4})p/.exec(src.quality||'')||[])[1]||0)
  await probeMedia(src.url,headers)
 }
 if(src.type==='m3u8'){
  let raw=k===12&&src.klangspurPlaylist,base=src.url,best
  if(!raw){
   const res=await publicRequest(src.url,{headers});valid(res.ok)
   raw=await res.text();base=res.url||base
  }
  valid(/^\s*#EXTM3U\s/.test(raw)&&!/#EXT-X-(?:SESSION-)?KEY:.*METHOD=(?!NONE)/.test(raw))
  const lines=raw.split('\n').map(x=>x.trim())
  // The player counts the tracks of one group, so every track keeps its place there.
  const audio=new Map(),spots=new Map()
  for(const line of lines){
   if(!line.startsWith('#EXT-X-MEDIA:')||!/(?:[:,])TYPE=AUDIO(?:,|$)/.test(line)){continue}
   const at=/GROUP-ID="([^"]+)"/.exec(line)?.[1],spot={name:(/[:,]NAME="([^"]*)"/.exec(line)?.[1]||'')+'-'+(/[:,]LANGUAGE="([^"]*)"/.exec(line)?.[1]||''),code:''}
   ;(spots.get(at)||spots.set(at,[]).get(at)).push(spot)
   // Seanime's player picks a track by its name and may start with "Japanese Production Commentary".
   if(/NAME="[^"]*(?:commentary|descripti)/i.test(line)){commentary=true;continue}
   const f=/(?:[:,])LANGUAGE="([a-zA-Z]{2,3}(?:[-_][a-zA-Z0-9]+)*)"/.exec(line)
   const group=/GROUP-ID="([^"]+)"/.exec(line)
   if(!f||!group){continue}
   const code=languageCode(f[1])
   if(!audio.has(group[1])){audio.set(group[1],[])}
   if(code){audio.get(group[1]).push(code);spot.code=code}
  }
  let variants=0
  for(let i=0;i<lines.length;i++){
   const line=lines[i]
   if(!line.startsWith('#EXT-X-STREAM-INF:')||!lines[i+1]||lines[i+1].startsWith('#')){continue}
   variants++
   const group=/AUDIO="([^"]+)"/.exec(line)
   const codes=group?audio.get(group[1])||[]:[]
   for(const code of codes){if(!languages.includes(code)){languages.push(code)}}
   if(want!=='auto'&&!codes.includes(want)&&audio.size){continue}
   const h=Number((/RESOLUTION=\d+x(\d+)/.exec(line)||[])[1]||0)
   const bw=Number((/(?:[:,])BANDWIDTH=(\d+)/.exec(line)||[])[1]||0)
   // Asked for no language in particular, a smaller picture only counts with the same languages.
   const voices=want==='auto'?codes.join():''
   sizes.push({h,voices})
   if(h>height||!order.length){sizes.voices=voices;order=spots.get(group?.[1])||[];best=group?.[1]}
   if(h>height){height=h;bandwidth=0}
   if(h===height){bandwidth=Math.max(bandwidth,bw)}
  }
  if(k>100||[4,7,24,32,34,36,57].includes(k)){
   const {small,timing:measured}=await checkSegment(src.url,lines,headers,k)||{}
   timing=measured||null
   if(small){src={...src,url:small.url};height=small.height;bandwidth=0;sizes=[]}
  }
  if(ownTimer){parts=hlsParts(lines,base,best,src.url)}
  valid(variants||/#EXTINF:[^\n]*\n\s*[^#\s]/.test(raw))
 }
 if(want!=='auto'&&languages.length&&!languages.includes(want)){throw otherLanguage()}
 // Seanime's proxy drops doubles and sorts the tracks by name and language. Only streams with
 // headers go through it.
 if(Object.keys(headers).length){order=order.filter((x,i)=>order.findIndex(y=>y.name===x.name)===i).toSorted((a,b)=>a.name<b.name?-1:Number(a.name>b.name))}
 order=order.map(x=>x.code)
 height||=Number((/(\d{3,4})p/.exec(src.quality||'')||[])[1]||0)
 sizes=[...new Set([height,...sizes.filter(x=>x.voices===sizes.voices&&x.h<height).map(x=>x.h)])].filter(Boolean).sort((a,b)=>b-a)
 const voice=!m.dub?'ja':k===4&&want==='en'?'en':spoken[k]
 if(want!=='auto'&&!languages.length&&voice!==want){throw otherLanguage()}
 const desc=languages.length?languages.join(' / ').toUpperCase():voice?voice.toUpperCase()+' · as listed by source':'Audio not confirmed'
 // Forced and sign tracks only cover a few lines.
 const ownSubtitles=!m.dub&&(src.subtitles||[]).some(t=>subtitleCode(String(t.language||''))===subtitleWish()&&!/forced|signs/i.test(t.language))
 return {height,sizes,bandwidth,languages,order,k,want,parts,timing,sub:!m.dub,commentary,ownSubtitles,headers,tracks:src.subtitles||[],voice:m.dub&&languages.length<2?want:'ja',videoSources:[{url:src.url,type:src.type,quality:label+' · '+(src.quality||'Auto'),label:desc,subtitles:arrangeSubtitles(src.subtitles,m.dub&&languages.length<2?want:'ja')}]}
}
// Start times of the spoken lines, from VTT, SRT or ASS.
function lineStarts(text){
 const out=[]
 for(const m of text.matchAll(/(?:(\d+):)?(\d\d):(\d\d[.,]\d+)\s*-->/g)){out.push(Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3].replace(',','.')))}
 for(const m of text.matchAll(/^Dialogue: \d+,(\d+):(\d\d):(\d\d\.\d+),/gm)){out.push(Number(m[1])*3600+Number(m[2])*60+Number(m[3]))}
 return out.sort((a,b)=>a-b)
}
// True if both files belong to the same cut of the episode. Unrelated ones share about 15 percent.
function sameTiming(a,b){
 if(Math.min(a.length,b.length)<20){return false}
 const [few,many]=a.length<b.length?[a,b]:[b,a]
 let hits=0,at=0
 for(const time of few){
  while(at<many.length&&many[at]<time-0.35){at++}
  if(many[at]<=time+0.35){hits++}
 }
 return hits/few.length>=0.6
}
// Adds languages from other sources to the chosen stream. Only tracks whose timing was compared
// with one the stream already has, and only if they load with the headers of this stream.
const donors=[57,36,114,123]
function knownTracks(list){
 return list.flatMap(t=>{
  const x=describeTrack(String(t.language||''))
  return x.code&&/^https:\/\//.test(t.url)?[{t,...x,label:[x.code,x.region,x.kind].join()}]:[]
 })
}
// Several tracks of one language without a note: one with a handful of lines next to a full one
// only translates signs. Only the wished language and English are looked at.
async function markSigns(item,starts){
 const plain=knownTracks(item.tracks).filter(x=>!x.kind),signs=new Set()
 await Promise.all([...new Set([subtitleWish(),'en'])].map(async code=>{
  const same=plain.filter(x=>x.code===code).slice(0,4)
  if(same.length<2){return}
  const counts=await within(Promise.all(same.map(x=>starts(x.t).then(list=>list.length,()=>null))),2).catch(()=>[])
  if(Math.max(...counts)<100){return}
  same.forEach((x,i)=>{if(counts[i]>0&&counts[i]<20){signs.add(x.t)}})
 }))
 if(!signs.size){return item}
 const tracks=item.tracks.map(t=>signs.has(t)?{...t,language:t.language+' (signs only)'}:t),[video]=item.videoSources
 return {...item,tracks,videoSources:[{...video,subtitles:arrangeSubtitles(tracks,item.voice)}]}
}
async function readStarts(t,headers){
 const res=await publicRequest(t.url,{headers,timeout:4});valid(res.ok)
 return lineStarts(await res.text())
}
// Every reference track is read once, by whoever needs it first.
function startsOf({headers}){
 const own=new Map()
 return t=>{if(!own.has(t.url)){own.set(t.url,readStarts(t,headers))}return own.get(t.url)}
}
async function addSubtitles(item,m,n){
 const read=t=>readStarts(t,item.headers),starts=startsOf(item)
 item=await markSigns(item,starts)
 const mine=knownTracks(item.tracks),base=mine.filter(x=>!x.kind)
 if(!base.length){return item}
 const known=new Set(mine.map(x=>x.label)),found=[]
 const ask=async k=>{
  const {playable}=await within(donated(k,m,n),4)
  const fresh=knownTracks(playable[0].subtitles||[])
  // English exists nearly everywhere and is compared first.
  const partner=a=>fresh.find(b=>!b.kind&&b.code===a.code),first=base.find(a=>a.code==='en'&&partner(a))||base.find(partner)
  const pair=first&&[first,partner(first)]
  if(!pair||fresh.every(x=>known.has(x.label))){return}
  const [a,b]=await within(Promise.all([starts(pair[0].t),read(pair[1].t)]),4)
  if(!sameTiming(a,b)){return}
  // One source can use several hosts, and some only answer their own player. A single refused file ends
  // a whole download in Seanime Mobile, so every host has to open once.
  const host=x=>x.t.url.split('/')[2],open=new Set([host(pair[1])])
  await Promise.all([...new Map(fresh.map(x=>[host(x),x])).values()].filter(x=>!open.has(host(x))).map(x=>read(x.t).then(()=>open.add(host(x)),()=>null)))
  found.push(...fresh.filter(x=>open.has(host(x))))
 }
 const library=libraryTracks(m,n,base,starts).catch(()=>[])
 // Anikage's subtitles refuse the Origin that goes with KickAssAnime there, see sentHeaders().
 const refused=k=>k===item.k||!ownTimer&&item.k===57&&k===123
 await Promise.all(donors.map(k=>refused(k)?null:ask(k).catch(()=>null)))
 found.push(...await library)
 const extra=[]
 for(const x of found){if(!known.has(x.label)){known.add(x.label);extra.push(x.t)}}
 if(!extra.length){return item}
 const tracks=[...item.tracks,...extra],[video]=item.videoSources
 return {...item,tracks,ownSubtitles:item.ownSubtitles||(!m.dub&&extra.some(t=>{const x=describeTrack(t.language);return x.code===subtitleWish()&&x.kind!=='signs only'})),
  videoSources:[{...video,subtitles:arrangeSubtitles(tracks,item.voice)}]}
}
// The Sub version of a source, even when the stream itself is a dub.
async function donated(k,m,n){
 const sub=m.dub?{...m,dub:false}:m,ep=(await episodeList(k,sub,n,'ja')).find(x=>x.number===n);valid(ep)
 const server=adapters[k][1]
 if(!m.dub&&m.served?.has(k+server)){return m.served.get(k+server)}
 const {videoSources}=await guarded(k,sub,()=>new sources[k]().findEpisodeServer(ep,server),server)
 valid(videoSources?.length)
 return {playable:videoSources}
}
// These can hang for half a minute. The next language must not wait for them that long.
// AnimeUnion's normal answers take up to six seconds, the others are quicker.
const patience={9:5,20:7,24:5}
// The subtitled version next to a dub. Its draft plays, but may still lack subtitles of other sources.
function subtitled(m,n){
 if(!m.subbed){
  m.original={...m,dub:false,served:null,draft:null,quick:null}
  m.subbed=pickSource(m.original,n).catch(()=>null)
 }
 return m.subbed
}
async function pickSource(m,n){
 let foreignSubs
 const late=[]
 // Dubs often come without any track to compare with, they open the library only when needed.
 if(!m.dub){m.library||=openLibrary(m,n)}
 const own=m.dub?null:burned[subtitleWish()]
 // New episodes often have no dub yet. Japanese then means the subtitled version.
 const list=wishes(m)
 // Sources with burned-in subtitles are asked right away, about half of the shows need them.
 const early=own?compareGroup(own,m,n,list[0],false).catch(()=>null):null
 const jobs=new Map()
 const ask=(group,want)=>{
  const key=want+group
  if(!jobs.has(key)){jobs.set(key,compareGroup(group,m,n,want,m.dub&&preference()==='fast'))}
  return jobs.get(key)
 }
 const filled=new Map()
 const fill=item=>{
  if(!filled.has(item)){filled.set(item,addSubtitles(item,m,n).catch(()=>item))}
  return filled.get(item)
 }
 // Dubs that the best sources lack rarely turn up later. Meanwhile the next language gets ready.
 const ahead=want=>{
  const next=list[list.indexOf(want)+1],running=m.status==='RELEASING'
  if(!m.dub||!next){return}
  if(running&&list.includes('ja')){void subtitled(m,n)}
  if(next==='ja'){return}
  for(const group of running?groups(m,next):groups(m,next).slice(0,1)){
   void ask(group,next).then(item=>{if(item){return fill(item)}if(group===groups(m,next)[0]&&!m.silent?.has(next)){(m.lacking||=new Set()).add(next)}}).catch(()=>null)
  }
 }
 for(const want of list){
  if(m.dub&&want==='ja'){
   const item=await subtitled(m,n)
   if(item){return item}
  }
  for(const group of groups(m,want)){
   // The sources with the wished subtitles have been asked, the others cannot add any.
   if(foreignSubs&&group!==own){break}
   const job=group===own?early:ask(group,want),limit=group!==own&&patience[group[0]]
   // On a phone a good picture does not wait longer than five seconds for one with burned-in subtitles.
   const enough=!ownTimer&&foreignSubs&&group===own
   let item=await (limit?within(job,limit).catch(()=>{late.push(job);return null}):enough?bounded(job,spareTime(m,5,5)).catch(()=>null):job)
   if(!item){
    if(!limit&&group===groups(m,want)[0]&&!m.silent?.has(want)){(m.lacking||=new Set()).add(want)}
    ahead(want)
    continue
   }
   // Burned-in subtitles in the wished language start at once, a stream with many tracks does not.
   const burnt=own&&group!==own&&!opensFast(item)&&await bounded(early,spareTime(m,1.5,7)).catch(()=>null)
   if(burnt&&opensFast(burnt)&&burnt.height>=720){return m.draft=burnt}
   m.draft||=item
   item=await fill(item)
   // Burned-in subtitles in the wished language beat switchable ones without it.
   if(own&&!item.ownSubtitles&&!own.includes(item.k)){foreignSubs||=item;continue}
   return item
  }
 }
 if(foreignSubs){return foreignSubs}
 // Nobody else has it: now the slow ones may finish.
 for(const job of late){
  const item=await job.catch(()=>null)
  if(item){return fill(item)}
 }
 return null
}
// The player's menu for video sources lists the languages of an episode. Seanime asks for its entries one after
// another and waits for all of them. So the first call looks for every language at once and the
// others only read what it found.
const places=['Auto',...Array.from({length:23},(_,i)=>String(i+2))]
function voiceName(item){
 if(item.sub){return 'Japanese'}
 if(item.languages.length>1){return subtitleLabels[item.languages.includes(item.want)?item.want:item.languages.includes('ja')?'ja':item.languages[0]]||'Dub'}
 return subtitleLabels[item.languages[0]||(item.voice==='auto'?spoken[item.k]:item.voice)]||'Dub'
}
// Sources that start in the language on their own. The others have several tracks.
function ownDubs(m,want){
 return groups(m,want).filter(group=>!patience[group[0]]&&(group[0]===36&&group.length===1||!group.some(k=>routes.ja[0].includes(k))))
}
// Too slow for the first round, only asked when there is time.
const slowDubs={en:[[9],[24]],it:[[20]]}
const mainVoices=['Japanese','English','German']
function knownVoices(m){
 const old=$store.get('klangspur:voices:'+m.id%16)
 return old?.without&&old.id===m.id&&old.until>Date.now()?old:{id:m.id,until:Date.now()+3*3600_000,from:{},without:[]}
}
// `before` holds what an earlier round found. Then only the rest is asked, slow sources included.
// `wish` is looked for before all others. 'all' reports that nobody is left who could have a language.
function otherVoices(m,n,first,before,wish,started){
 // Without begun: they are cut off by the clock anyway and keep the full time to find a better picture.
 const found=new Map(before?.found),more=[...(before?.more||[])],drafts=[],dub={...m,dub:true,begun:0,state:{},served:m.dub&&m.served||new Map()}
 const look=async(name,job)=>{const item=await job().catch(()=>null);if(item&&voiceName(item)===name){found.set(name,item)}}
 // Seanime keeps the connection of every request open for minutes. The next episodes of a show
 // therefore start with the source that had the language, 0 stands for none.
 const key='klangspur:voices:'+m.id%16,known=knownVoices(m)
 const seek=want=>look(subtitleLabels[want],async()=>{
  // Each language has its own draft, see keep().
  const own={...dub,quick:null,unsure:false},asked=[],last=known.from[want]
  drafts.push([subtitleLabels[want],own])
  const others=(before&&last===0?slowDubs[want]:[...ownDubs(dub,want),...(before&&slowDubs[want]||[])]).map(group=>group.filter(k=>k!==last)).filter(group=>group.length)
  for(const group of last?[[last],...others]:others){
   asked.push(compareGroup(group,own,n,want,false))
   // A slow site must not hold up the next ones, there are only about two seconds.
   const item=await bounded(firstWhere(asked,Boolean),group[0]===last?1:0.4).catch(()=>null)
   if(item){known.from[want]=item.k;return item}
  }
  const item=await firstWhere(asked,Boolean)
  if(item){known.from[want]=item.k}else if(!last&&!own.unsure){known.from[want]=0}
  return item
 })
 // On a phone a language inside a stream with many tracks does not count, its own stream runs much lighter.
 // In Full HD with a few tracks it does.
 const counts=x=>ownTimer||opensFast(x)&&x.height>=1080
 const has=name=>found.has(name)||drafts.some(([own,{quick}])=>own===name&&quick&&voiceName(quick)===name)||[...found.values(),...more].some(item=>counts(item)&&(item.order||[]).some(code=>subtitleLabels[code]===name))
 const wanted=Object.keys(routes).filter(want=>!['auto','sub','ja'].includes(want)&&!found.has(subtitleLabels[want])&&(known.from[want]!==0||before&&slowDubs[want])),leads=want=>want===wish||mainVoices.includes(subtitleLabels[want])
 // Streams with many languages fill the gaps. Every site has others, so all of them count.
 // Anikoto is asked for English anyway. Only 30 requests run at a time, so what most viewers want comes first.
 const report=(job,want,spoken=true)=>{void job.then(()=>m.arrived?.('all',want,spoken));return job}
 const several=()=>routes.auto[0].filter(k=>k!==36&&!known.without.includes(k)&&!more.some(item=>item.k===k)).map(k=>resolveOne(k,dub,n,'auto').then(item=>{more.push(item);m.arrived?.(k,'auto',true,item)}).catch(error=>{if(lacks(k,error)){known.without.push(k)}}))
 const lead=wanted.filter(leads).sort((a,b)=>Number(b===wish)-Number(a===wish)).map(want=>report(seek(want),want))
 if(!found.has('Japanese')){lead.push(report(look('Japanese',()=>m.dub?subtitled(m,n):first),'ja',false))}
 const streams=several()
 void report(Promise.all(streams),'auto')
 lead.push(...streams)
 // The last episode of the show already had nobody with it, or only streams with several tracks have it.
 if(wish&&wish!=='ja'&&!wanted.includes(wish)){m.arrived?.('all',wish,true)}
 // Settles once the main languages are there or nobody is looking for them any more.
 const main=()=>new Promise(resolve=>{
  const check=()=>{if(mainVoices.every(has)){resolve()}}
  check()
  lead.forEach(job=>job.then(check))
  void Promise.all(lead).then(resolve)
 })
 // A phone works through all answers one by one. The first picture and the main languages would wait for
 // forty other sources there.
 const turn=ownTimer?null:bounded(Promise.all([main(),started]),2.5).catch(()=>null)
 const seen=wanted.filter(want=>!leads(want)&&known.from[want]),later=new Map(wanted.filter(want=>!leads(want)).map(want=>[want,turn?turn.then(()=>seek(want)):seek(want)]))
 const jobs=[...lead,...later.values()]
 // Settles once everything that the last episode of the show had is there. Null for a show without one.
 const again=seen.length?Promise.all([...lead,...seen.map(want=>later.get(want))]):null
 const keep=()=>{
  // Time is up: what a language has so far beats waiting for something better.
  for(const [name,{quick}] of drafts){if(quick&&!found.has(name)&&voiceName(quick)===name){found.set(name,quick)}}
  $store.set(key,known)
 }
 // When the last source answered. After a while without any the rest rarely has something.
 let last=Date.now()
 jobs.forEach(job=>job.then(()=>{last=Date.now()}))
 return {found,more,jobs,done:Promise.all(jobs),again,main,keep,silent:()=>(Date.now()-last)/1000}
}
// All entries carry the same server name, then the player itself offers them. The one above the
// player only says where to look. Medley Player waits for this very text.
// Without that add-on the menu writes the playlist itself, see withVoices().
function menuEntry([name,item],text){
 const source=adapters[item.k][0],[video]=item.videoSources
 // Seanime always starts streams with several tracks in Japanese. The add-on Medley Player reads
 // the number of the wanted track from the address and switches to it.
 const track=(item.order||[]).length>1?item.order.findIndex(code=>subtitleLabels[code]===name):-1
 // Seanime's player decides by the address. After an HLS stream it takes an address ending in .mp4
 // for HLS as well: no picture, and the sound goes on for good. Any other ending makes it look again.
 // Without .m3u8 in the address it may also build the video twice, and the one it drops is heard in
 // the background. HLS gets the ending. MP4 is safe if that look takes over 100 ms, which it does
 // through Seanime's proxy. Any header sends the video there.
 const mp4=video.type==='mp4',url=mp4?video.url+'#video':track>=0?video.url+'#audio'+track+'.m3u8':video.url.includes('.m3u8')?video.url:video.url+'#.m3u8'
 const headers=mp4&&!Object.keys(item.headers).length?{Accept:'*/*'}:item.headers
 return {server:text,headers,videoSources:[{...video,url,quality:name,label:item.height?source+' · '+item.height+'p':source}]}
}
// The pictures, sound tracks and subtitles of a playlist with full addresses.
function hlsParts(lines,base,best,only){
 const tracks=[],subtitles=[],variants=[],full=ref=>/^https:\/\//.test(ref)?ref:localHlsUrl(base,ref)
 const value=(line,name)=>new RegExp('[:,]'+name+'="([^"]*)"').exec(line)?.[1]
 for(let i=0;i<lines.length;i++){
  const line=lines[i],ref=value(line,'URI'),name=value(line,'NAME')||''
  if(/^#EXT-X-MEDIA:.*TYPE=AUDIO/.test(line)&&value(line,'GROUP-ID')===best&&!/commentary|descripti/i.test(name)){tracks.push({code:languageCode(value(line,'LANGUAGE')||''),name,url:ref?full(ref):''})}
  if(/^#EXT-X-MEDIA:.*TYPE=SUBTITLES/.test(line)&&ref){subtitles.push({line,url:full(ref)})}
  if(line.startsWith('#EXT-X-STREAM-INF:')&&lines[i+1]&&!lines[i+1].startsWith('#')){variants.push({line:line.replace(/,(?:AUDIO|CLOSED-CAPTIONS)=(?:"[^"]*"|NONE)/g,''),group:value(line,'AUDIO'),url:full(lines[i+1]),width:Number(/[:,]BANDWIDTH=(\d+)/.exec(line)?.[1]||0)})}
 }
 // On a slow server only the small picture is left. Other groups may have other languages.
 const small=variants.find(x=>x.url===only),used=small?[small]:variants.filter(x=>x.group===best)
 if(!variants.length){used.push({line:'#EXT-X-STREAM-INF:BANDWIDTH=4000000',url:only,width:4_000_000})}
 return used.length&&[...used,...subtitles].every(x=>x.url)&&tracks.every(x=>x.url!==null)?{tracks,subtitles,variants:used}:null
}
// Seanime's player fetches streams that need headers through Seanime itself. A playlist written here
// has to name that place. In a browser "http:/api" stands for the server the page came from, whatever
// its address. The desktop app is no such page, but its server always has this port. With a
// password or on another port the menu stays as it is without a playlist of its own.
const seanimeHere='http://127.0.0.1:43211'
async function playerProxy(){
 const key='klangspur:proxy',old=$store.get(key)
 if(old&&old.until>Date.now()){return old.base}
 let base=''
 try{
  const res=await fetch(seanimeHere+'/api/v1/status',{noCloudflareBypass:true,credentials:'omit',timeout:1}),{data}=await res.json()
  if(data.serverHasPassword===false){base=(data.isDesktopSidecar?seanimeHere:'http:')+'/api/v1/proxy'}
 }catch{}
 $store.set(key,{base,until:Date.now()+(base?600_000:60_000)})
 return base
}
// Medley Player 2 splits the player's menu in two: the headphones hold the languages, the film
// button the resolutions. It needs both in one list. Nobody else would understand that list.
async function playerAddon(){
 const key='klangspur:player',old=$store.get(key)
 if(old&&old.until>Date.now()){return old.on}
 let on=false
 try{
  const res=await fetch(seanimeHere+'/api/v1/extensions/list',{noCloudflareBypass:true,credentials:'omit',timeout:1}),{data}=await res.json()
  on=data.some(x=>x.id==='medley-player'&&parseInt(x.version)>=2)
 }catch{}
 $store.set(key,{on,until:Date.now()+(on?60_000:5000)})
 return on
}
// Name and address of every sound track. An empty address is the sound of the picture itself.
function soundTracks(name,{parts}){
 if(parts.tracks.length<2){return [[name,parts.tracks[0]?.url||'']]}
 const all=new Map()
 for(const track of parts.tracks){
  const label=[subtitleLabels[track.code],track.name].find(x=>x&&!all.has(x))
  if(label){all.set(label,track.url)}
 }
 return [...all]
}
// The player lines tracks up by their time stamps. Another cut or another start is heard too early or late.
function sameCut(a,b){return !!a.timing&&!!b.timing&&Math.abs(a.timing.length-b.timing.length)<=0.3&&Math.abs(a.timing.start-b.timing.start)<=0.15}
// All languages that fit the picture of an entry, its own ones first.
function allSounds(name,item,pool){
 const own=soundTracks(name,item),sounds=new Map(own.map(([label,url])=>[label,{url,headers:item.headers}]))
 if(own.some(([label])=>label===name)){
  for(const [voice,donor] of pool){
   if(donor===item||!donor.parts||!sameCut(item,donor)){continue}
   for(const [label,url] of soundTracks(voice,donor)){
    // Only the sound is played, so the smallest picture around it will do.
    if(label!=='Dub'&&!sounds.has(label)){sounds.set(label,{url:url||donor.parts.variants.toSorted((a,b)=>a.width-b.width)[0].url,headers:donor.headers})}
   }
  }
 }
 return sounds
}
// Seanime itself loads the subtitles, not the page. It needs the whole address.
function subtitlesThrough(list,headers){const through=throughProxy(seanimeHere+'/api/v1/proxy');return (list||[]).map(t=>({...t,url:through(t.url,headers)}))}
function throughProxy(proxy){return (url,headers)=>Object.keys(headers).length?proxy+'?url='+encodeURIComponent(url)+'&headers='+encodeURIComponent(JSON.stringify(headers)):url}
function playlistAddress(lines){return 'data:application/vnd.apple.mpegurl;charset=utf-8,'+encodeURIComponent(lines.join('\n'))+'#.m3u8'}
// For Medley Player: one language as "German" and once more for each resolution as "German · 720".
// Without the "p", or Seanime would look for 720p in every other language as well.
function withPictures([name,item],text,proxy){
 const {parts,headers}=item,[video]=item.videoSources,source=adapters[item.k][0],through=throughProxy(proxy)
 const sound=parts&&(parts.tracks.length?soundTracks(name,item).find(([label])=>label===name):[name,''])
 const heights=new Map()
 for(const x of parts?.variants||[]){
  const height=Number(/RESOLUTION=\d+x(\d+)/.exec(x.line)?.[1]||0),other=heights.get(height)
  if(height&&!(other?.width>x.width)){heights.set(height,x)}
 }
 if(!sound||heights.size<2||Object.keys(headers).length&&!proxy){
  const plain=menuEntry([name,item],text),[only]=plain.videoSources
  // The same video under a second address, so that even a single one gets its line in both menus.
  return {...plain,videoSources:[only,{...only,url:only.url+'#one'+(only.type==='mp4'?'':'.m3u8'),quality:name+' · '+(item.height||'Original'),label:item.height?item.height+'p':'Original'}]}
 }
 const write=variants=>playlistAddress(['#EXTM3U',
  ...(parts.tracks.length?['#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="medley",NAME="'+name+'",DEFAULT=YES,AUTOSELECT=YES'+(sound[1]?',URI="'+through(sound[1],headers)+'"':'')]:[]),
  ...parts.subtitles.map(({line,url})=>line.replace(/URI="[^"]*"/,()=>'URI="'+through(url,headers)+'"')),
  ...variants.flatMap(({line,url})=>[line+(parts.tracks.length?',AUDIO="medley"':''),through(url,headers)])])
 const base={...video,subtitles:subtitlesThrough(video.subtitles,headers)}
 return {server:text,headers:{},videoSources:[{...base,url:write(parts.variants),quality:name,label:source+' · '+item.height+'p'},
  ...[...heights].sort(([a],[b])=>b-a).map(([height,x])=>({...base,url:write([x]),quality:name+' · '+height,label:height+'p'}))]}
}
// One entry as a playlist with every language that fits, for the headphones icon of Seanime's player.
// Null if there is only one.
function withVoices([name,item],pool,places,proxy){
 const through=throughProxy(proxy)
 const wished=x=>x.ownSubtitles||knownTracks(x.tracks||[]).some(t=>t.code===subtitleWish())
 const rate=x=>{const sounds=x.parts?allSounds(name,x,pool):new Map();return {x,sounds:sounds.has(name)?sounds:new Map()}}
 let best=rate(item)
 // Another picture may take over if it is as good and brings more languages.
 for(const [voice,x] of pool){
  if(x.height<item.height||wished(item)&&!wished(x)||voice!==name&&!(x.order||[]).some(code=>subtitleLabels[code]===name)){continue}
  const next=rate(x)
  if(next.sounds.size>Math.max(1,best.sounds.size)){best=next}
 }
 const {x,sounds}=best,[video]=x.videoSources
 if(sounds.size<2){return null}
 // Seanime prefers Japanese by name over the default of the playlist. A soft hyphen is never seen
 // but keeps it from finding the name, so the language of the entry starts.
 const place=label=>places.includes(label)?places.indexOf(label):50,quiet=label=>(label===name?label:label.slice(0,1)+'\u00AD'+label.slice(1)).replaceAll('"',"'")
 const lines=['#EXTM3U',
  ...[...sounds].sort(([a],[b])=>place(a)-place(b)).map(([label,{url,headers}])=>'#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="medley",NAME="'+quiet(label)+'",DEFAULT='+(label===name?'YES':'NO')+',AUTOSELECT=YES'+(url?',URI="'+through(url,headers)+'"':'')),
  ...x.parts.subtitles.map(({line,url})=>line.replace(/URI="[^"]*"/,()=>'URI="'+through(url,x.headers)+'"')),
  ...x.parts.variants.flatMap(({line,url})=>[line+',AUDIO="medley"',through(url,x.headers)])]
 const subtitles=subtitlesThrough(video.subtitles,x.headers),source=adapters[x.k][0]
 return {headers:{},videoSources:[{...video,subtitles,url:playlistAddress(lines),quality:name,label:x.height?source+' · '+x.height+'p':source}]}
}
// The original sound of Chinese and Korean shows is not Japanese, but no source says so.
async function originalVoice(m){
 const {countryOfOrigin}=await aniMedia(m)
 return {CN:'Chinese',TW:'Chinese',KR:'Korean'}[countryOfOrigin]||'Japanese'
}
// Seanime Mobile leaves out Origin when Medley checks an address, but sends it when it plays or saves the episode.
// Some subtitle hosts refuse it then, and one refused file ends the whole download. Only KickAssAnime needs it.
function sentHeaders({k,headers}){
 return ownTimer||k===57?headers:Object.fromEntries(Object.entries(headers||{}).filter(([name])=>name.toLowerCase()!=='origin'))
}
// Seanime Mobile lists the languages of all servers under "Audio" and switches the server along with the language.
// A download only knows that server, so every language is a server of its own. With one name for all of them
// each download took the first language, whatever was heard.
// From 4.6.4 on the app plays and saves the resolution an entry names. Older ones always take the highest, so they
// only get that one. With a `pool` every resolution is listed, and its streams add those that are missing below the first.
function mobileMenu(list,pool){
 return list.flatMap(([name,item])=>{
  // From 4.6.2 on the app lists these under "Audio", older ones show the servers.
  const audioLanguages=Object.keys(subtitleLabels).filter(code=>subtitleLabels[code]===name)
  const rows=(pool?sizesOf(item):[item.height]).map(height=>({x:item,height})),entries=[]
  const rivals=(pool||[]).filter(x=>sameVoice(x,item,name)&&(readable(x)||!readable(item))).sort((a,b)=>better(a,b,audioLanguages[0])?-1:1)
  for(const x of rivals){
   for(const height of sizesOf(x)){if(height<item.height&&!rows.some(row=>alike(row.height,height))){rows.push({x,height})}}
  }
  // Headers belong to an entry, so every change of the source starts a new one under the same name.
  let last
  for(const {x,height} of rows.sort((a,b)=>b.height-a.height)){
   const source=adapters[x.k][0],size=height?height+'p':''
   if(x!==last){entries.push({server:name,headers:sentHeaders(x),videoSources:[]});last=x}
   entries.at(-1).videoSources.push({...x.videoSources[0],audioLanguages,quality:size||'Auto',label:size?source+' · '+size:source})
  }
  return entries
 })
}
const sizesOf=x=>x.sizes?.length?x.sizes:[x.height]
// 1036 and 1040 lines are the same resolution to a viewer.
const alike=(a,b)=>Math.abs(a-b)<=Math.max(a,b)*0.05
// Has subtitles in the wished language, as a track or burned in.
const readable=x=>!x.sub||!!x.ownSubtitles||!!burned[subtitleWish()]?.includes(x.k)
// Whether another stream brings the language of this entry. Original sound goes by other names for Chinese shows.
function sameVoice(x,item,name){
 return !x.commentary&&!!x.sub===!!item.sub&&(x.sub||(x.languages.length>1?x.languages.some(code=>subtitleLabels[code]===name):voiceName(x)===name))
}
// How far a stream is from the wished resolution: a smaller one is the next best, it never costs more data.
function distance(x,wish){
 return Math.min(...sizesOf(x).map(h=>h&&alike(h,wish)?0:gap(h,wish)))
}
const gap=(h,wish)=>!h?1e5:h<=wish?wish-h:1e4+h-wish
// Only for Seanime Mobile. AniWorld is asked first for German and often ends at 720p. A stream with a few tracks
// that is here anyway and has German in Full HD takes over. No other language: a download there always takes
// the German track of such a stream, whatever is heard.
function inFullHd(item,pool){
 if(!item||voiceName(item)!=='German'||!item.height||item.height>=1080){return item}
 const sharp=pool.find(x=>severalTracks(x)&&!x.commentary&&x.height>=1080&&opensFast(x)&&x.order.includes('de'))
 return sharp?Object.assign(sharp,{want:'de'}):item
}
// What starts by default comes first, then the wished languages, then the rest by name.
function voiceList(m,main,found,more=[],original='Japanese'){
 const wished=[...wishes({...m,dub:true}),'ja'].map(k=>subtitleLabels[k]),place=name=>wished.includes(name)?wished.indexOf(name):50
 const all=new Map(found)
 // Languages without a video of their own come from the streams with several tracks.
 for(const item of [main,found.get('Japanese'),...found.values(),...more]){
  if(!item){continue}
  for(const name of (item.order||[]).length>1?item.order.map(code=>subtitleLabels[code]):[voiceName(item)]){
   if(name&&name!=='Dub'&&!all.has(name)){all.set(name,item)}
  }
 }
 const rest=[...all].filter(([name])=>!main||name!==voiceName(main))
 rest.sort(([a],[b])=>place(a)-place(b)||a.localeCompare(b))
 const list=[...(main?[[voiceName(main),main]]:[]),...rest].map(([name,item])=>[name==='Japanese'&&item.sub&&!item.languages.includes('ja')?original:name,item])
 return list.filter(([name],i)=>list.findIndex(([other])=>other===name)===i).slice(0,places.length)
}
function voiceMenu(m,main,found,more=[],original='Japanese',proxy='',addon=false){
 const list=voiceList(m,main,found,more,original),names=list.map(([name])=>name)
 if(addon){return list.map(entry=>withPictures(entry,menuText,proxy))}
 const pool=[...list,...[...found.values(),...more].filter(x=>!x.sub||x.languages.includes('ja')).map(x=>[voiceName(x),x])]
 const own=list.map(entry=>proxy?withVoices(entry,pool,names,proxy):null)
 // Medley Player knows both texts. It then turns the menu with all languages into the only one.
 const text=own.some(Boolean)?'Languages: bottom right in the player':menuText
 return list.map((entry,i)=>own[i]?{server:text,...own[i]}:menuEntry(entry,text)).map((entry,i,list)=>list.length>1?entry:{...entry,server:entry.videoSources[0].quality+' only'})
}
// The first picture. With Medley Player nobody has to wait for all languages: the first choice starts
// as soon as one source has it, everything else follows while the episode plays, see moreVoices().
// The next choice only takes over if no source has the one before, or if those take too long.
async function firstPicture(m,n){
 const begun=Date.now(),left=seconds=>Math.max(0.1,seconds-(Date.now()-begun)/1000),{from,low}=knownVoices(m),running=[]
 m.low=low
 // New episodes are dubbed months later. What an earlier or the same episode did not have is not waited for.
 const {none={}}=knownVoices(m),missing=want=>none[want]&&n>=none[want]
 const list=wishes(m).filter(want=>from[want]!==0),[lead,...rest]=[...list.filter(want=>!missing(want)),...list.filter(missing)]
 // Once the sources that start in a language do not have it, the others rarely do. They get one more second.
 const seek=want=>{
  const state={},job=(want==='ja'?quickSub(m,n):quickDub(m,n,want,state)).catch(()=>null)
  const own=state.own?Promise.race([job,state.own.then(items=>!items||items.some(Boolean)?job:null)]):job
  running.push({job,own,state,answer:own.then(item=>item||bounded(job,1).catch(()=>null))})
 }
 if(lead){
  seek(lead)
  // A short head start, the others would slow it down.
  const item=await bounded(running[0].own,0.6).catch(()=>null)
  if(item){return item}
 }
 rest.forEach(seek)
 for(const {answer,state} of running){
  let item=await bounded(answer,left(3.2)).catch(()=>null)
  if(!item&&state.low){item=await bounded(answer,left(4.6)).catch(()=>null)}
  if(item){return item}
 }
 // On a stalled line starting all over would take longer still.
 return bounded(firstWhere(running.map(({job})=>job),Boolean),left(startLimit+5)).catch(()=>null)
}
// The best of what is there, after a short wait if the first one is not sharp. If that did not help,
// the next episodes of the show start without it.
async function sharpest(m,asked,ready,want,state={}){
 // After 3.2 seconds the next language would start.
 const jobs=[...asked.values()],begun=m.begun||Date.now(),left=(limit=3)=>Math.max(0.05,limit-(Date.now()-begun)/1000)
 let first=await firstWhere(jobs,Boolean)
 const sharp=item=>item.height>=720&&!item.commentary
 if(first?.k===32){
  // Two minutes in the wrong language are worse than a second more, see firstPicture().
  state.low=first.height<720
  await bounded(asked.get(34)||Promise.resolve(),state.low?left(4.3):Math.min(1.5,left())).catch(()=>null)
  first=fromTelevision(first,ready)
 }
 if(!first||sharp(first)){return first}
 if(!m.low?.[want]){await bounded(firstWhere(jobs,sharp),Math.min(0.8,left())).catch(()=>null)}
 const best=ready.reduce((x,item)=>better(item,x,want)&&(sharp(item)||x.k!==34)?item:x,first)
 if(!sharp(best)){
  const known=knownVoices(m)
  $store.set('klangspur:voices:'+m.id%16,{...known,low:{...known.low,[want]:true}})
 }
 return best
}
async function quickDub(m,n,want,state={}){
 const all=groups(m,want).flat(),failed=all.filter(k=>k===m.failed)
 const own=groups(m,want)[0]
 const ask=list=>{
  // Only a clear no counts. A source that does not answer may still have it.
  const ready=[],unsure=new Set(),jobs=new Map(list.map(k=>[k,resolveOne(k,m,n,want).then(item=>{ready.push(item);return item}).catch(error=>{if(!saysNo(k,error)){unsure.add(k)};return null})]))
  state.own=Promise.all(own.map(k=>jobs.get(k))).then(items=>own.some(k=>unsure.has(k))?null:items)
  return sharpest(m,jobs,ready,want,state)
 }
 return await ask(all.filter(k=>k!==m.failed))||(failed.length?ask(failed):null)
}
// Japanese with the wished subtitles: switchable ones first, then burned in, then those of other sources.
async function quickSub(m,n){
 const sub={...m,dub:false,served:new Map()},own=burned[subtitleWish()]||[],ready=[]
 sub.library=openLibrary(sub,n)
 const ask=k=>resolveOne(k,sub,n,'ja').then(item=>{if(!own.includes(k)){ready.push(item)}return item}).catch(()=>null)
 const soft=routes.sub[0].filter(k=>k!==m.failed).map(ask),hard=own.filter(k=>k!==m.failed).map(ask)
 const right=item=>item.ownSubtitles&&item.height>=720
 const signs=item=>bounded(markSigns(item,async t=>{const res=await publicRequest(t.url,{headers:item.headers,timeout:2});valid(res.ok);return lineStarts(await res.text())}),1.5).catch(()=>item)
 if(await firstWhere([...soft,...hard],Boolean)){
  const good=await bounded(firstWhere(soft,right),1).catch(()=>null)
  if(good){return signs(good)}
  // Looking for matching subtitles elsewhere takes longer than starting with burned in ones.
  const burnt=await bounded(firstWhere(hard,Boolean),0.3).catch(()=>null)
  if(burnt){return burnt}
  await firstWhere(soft,Boolean)
  if(ready.length){
   const best=ready.reduce((x,item)=>better(item,x,'ja')?item:x)
   return best.ownSubtitles?signs(best):bounded(addSubtitles(best,sub,n),2.5).catch(()=>best)
  }
 }
 return await firstWhere(hard,Boolean)||firstWhere(routes.sub.slice(1).flat().filter(k=>!own.includes(k)).map(ask),Boolean)
}
// Seanime remembers the picked entry by its name, for all shows. With these invisible characters a name only
// fits the same show again, so every other one starts in the first choice.
function branded(entry,id){
 let seed=$store.get('klangspur:session'),mark=''
 if(!seed){seed=1+Date.now()%9973;$store.set('klangspur:session',seed)}
 for(let x=(id*31+seed)%15_625,i=0;i<6;i++,x=Math.floor(x/5)){mark+=String.fromCharCode(0x2060+x%5)}
 return {...entry,videoSources:entry.videoSources.map(video=>({...video,quality:video.quality.replace(/( · \S+)?$/,rest=>mark+rest)}))}
}
// Medley Player writes these into Seanime's search for a provider, nobody else can talk to Medley:
// "medley:awake", "medley:more:<show>:<episode>" before it asks for the rest of the languages, and
// "medley:pick:<show>:<language>", and "medley:plays:<show>:<episode>" once there is a picture, "medley:stuck" if it stops for good. A time stamp follows, as Seanime answers the same words by itself.
function message(text){
 const [,kind,id,value]=text.split(':')
 if(kind==='awake'){$store.set('klangspur:awake',Date.now()+180_000)}
 if(kind==='more'){$store.set('klangspur:more',{id:Number(id),n:Number(value),until:Date.now()+15_000})}
 if(kind==='plays'){$store.set('klangspur:plays',{id:Number(id),n:Number(value),at:Date.now()})}
 if(kind==='stuck'){$store.set('klangspur:plays',null)}
 if(kind==='pick'){$store.set('klangspur:pick:'+id%64,{id:Number(id),code:Object.keys(subtitleLabels).find(code=>subtitleLabels[code].toLowerCase()===value.toLowerCase())})}
 return []
}
async function withPick(m){
 const pick=$store.get('klangspur:pick:'+m.id%64)
 if(pick?.id!==m.id||!pick.code){return m}
 // The original sound of a Chinese show is called Chinese, but it is the subtitled version.
 const original=['zh','ko'].includes(pick.code)&&await bounded(originalVoice(m),1).catch(()=>'')===subtitleLabels[pick.code]
 return chosen({...m,picked:original?'ja':pick.code})
}
function firstKey(episode){return 'klangspur:first:'+episode.number%8}
const menuText='Languages: in the player'
// The same file has another host and another key each time it is looked up.
function sameFile(a,b){
 const file=item=>JSON.stringify([item.k,voiceName(item),item.height,item.videoSources[0].url.replace(/^https:\/\/[^/]+|\?[^#]*/g,'')])
 return file(a)===file(b)
}
async function startPicture(episode,m,n){
 const turn=Date.now(),before=$store.get(firstKey(episode));$store.set('klangspur:turn',turn)
 // Seanime asks again within seconds if a video does not play. Then another source has to help.
 // After its cache was emptied it asks for the list first, that says nothing about the video. Neither does
 // an episode that was opened again although it played.
 const plays=$store.get('klangspur:plays'),played=plays?.id===m.id&&plays.n===n&&plays.at>=before?.at
 if(before?.id===episode.id&&turn-before.at<20_000&&!played&&!($store.get('klangspur:listed:'+m.id%16)>before.at)){m.failed=JSON.parse(before.item).k}
 // Seanime builds the player anew for every change of the entry. After its cache was emptied it has already
 // started the old one again, so a video that played stays: at once if nothing better can turn up, else if
 // the search ends at the same file. The other languages are looked for again in any case.
 const old=played&&before.id===episode.id&&before.until>Date.now()&&JSON.parse(before.item)
 const keep=()=>{
  // Seanime does not report the same video a second time, so what it said about it stays true.
  $store.set(firstKey(episode),{id:episode.id,at:before.at,until:before.until,dub:m.dub,item:before.item,entry:before.entry})
  return JSON.parse(before.entry)
 }
 if(old&&voiceName(old)===subtitleLabels[wishes(m)[0]]&&(old.k===34||old.height>=720)){return keep()}
 const original=originalVoice(m).catch(()=>'Japanese'),proxy=playerProxy(),item=await firstPicture(m,n)
 if(!item){return null}
 if(old&&sameFile(old,item)){return keep()}
 const [[name]]=voiceList(m,item,new Map(),[],await bounded(original,0.2).catch(()=>'Japanese'))
 const entry=JSON.stringify(branded(withPictures([name,item],menuText,await bounded(proxy,0.3).catch(()=>'')),m.id))
 $store.set(firstKey(episode),{id:episode.id,at:turn,until:Date.now()+3600_000,dub:m.dub,item:JSON.stringify(item),entry})
 return JSON.parse(entry)
}
// The rest of the languages, in two rounds: the usual sources, then the slow ones. The running entry
// stays the same to the letter, so Seanime only changes the menu and the picture goes on.
async function moreVoices(episode,m,n){
 const kept=()=>{const entry=$store.get(firstKey(episode));return entry?.id===episode.id&&entry.until>Date.now()?entry:null}
 // Seanime was started again and still has the first language from before.
 if(!kept()){await startPicture(episode,{...await withPick(m),begun:Date.now(),rush:true},n)}
 const saved=kept();valid(saved)
 if(saved.done){$store.set(menuKey(episode),{id:episode.id,until:Date.now()+60_000,list:saved.list});return JSON.parse(saved.entry)}
 const turn=$store.get('klangspur:turn'),item=JSON.parse(saved.item),before=saved.before&&JSON.parse(saved.before)
 m={...m,dub:saved.dub}
 const original=originalVoice(m).catch(()=>'Japanese'),proxy=playerProxy(),others=otherVoices(m,n,Promise.resolve(item),before)
 const until=Date.now()+(before?14_000:5000)
 // Without its menu nothing of this search is left. Seanime would keep the other languages for a quarter of
 // an hour, but not the first one.
 const current=()=>{if($store.get('klangspur:turn')!==turn){$store.set(menuKey(episode),null);throw new Error('Medley: Another episode started')}}
 let done=false
 while(!done&&Date.now()<until){
  done=await bounded(others.done.then(()=>true),0.5).catch(()=>false)
  // Another episode starts, it needs the line for itself.
  current()
 }
 await windDown(Promise.resolve(),0.1)
 others.keep()
 const menu=voiceMenu(m,item,others.found,others.more,await bounded(original,0.3).catch(()=>'Japanese'),await bounded(proxy,0.3).catch(()=>''),true).map(entry=>branded(entry,m.id))
 current()
 // Any of these may be playing by now, so they keep their place and new ones go to the end.
 const list=saved.list||[saved.entry],names=new Set(list.map(entry=>JSON.parse(entry).videoSources[0].quality))
 list.push(...menu.filter(entry=>!names.has(entry.videoSources[0].quality)).map(entry=>JSON.stringify(entry)))
 list.length=Math.min(list.length,places.length)
 // Everybody was asked and had time to answer: the next episodes need not wait for what is missing here.
 if(before&&done){
  const known=knownVoices(m),none={...known.none},there=new Set(list.map(entry=>JSON.parse(entry).videoSources[0].quality.replace(/[\u2060-\u2064]/g,'').split(' · ')[0]))
  for(const want of wishes({...m,dub:true}).filter(want=>subtitleLabels[want]&&want!=='ja')){
   if(!there.has(subtitleLabels[want])){none[want]=Math.min(n,none[want]||n)}
   else if(none[want]<=n){delete none[want]}
  }
  $store.set('klangspur:voices:'+m.id%16,{...known,none})
 }
 $store.set(menuKey(episode),{id:episode.id,until:Date.now()+60_000,list})
 $store.set(firstKey(episode),{...saved,list,done:!!before,before:JSON.stringify({found:[...others.found],more:others.more})})
 return JSON.parse(saved.entry)
}
// A few places are enough, the entries are read right after they were found.
function menuKey(episode){return 'klangspur:menu:'+episode.number%8}
function episodeEntries(id,m,list){
 return list.map(e=>({id:JSON.stringify([id,e.number]),number:e.number,title:m.format==='MOVIE'?'Movie':'Episode '+e.number,url:'https://anilist.co/anime/'+m.id+'#episode-'+e.number}))
}
// Seanime Mobile from 4.6.4 on takes the first good picture at once and asks for everything else while it
// plays. The search goes on in the meantime, the second call only waits for its end.
const searches=new Map()
// The language that was picked last. The app sends the name from an earlier answer or the codes of the audio.
function pickedVoice({prefer}){
 if(!prefer){return null}
 const codes=Array.isArray(prefer.audio)?prefer.audio.map(code=>languageCode(String(code))):[]
 // The language heard in this very show beats the server, which the app keeps for all shows.
 return codes.find(code=>subtitleLabels[code])||Object.keys(subtitleLabels).find(code=>subtitleLabels[code]===prefer.server)||null
}
// The app waits eight seconds for that language. Then something else has to start.
const wishLimit=6000
function newSearch(episode){
 const own=burned[subtitleWish()]||[],ready=[],answered=new Set()
 let ring=()=>{},seen,start
 const search={until:Date.now()+60_000,ready,over:false,given:null,decided:null,prefer:pickedVoice(episode),wish:null,seen:new Promise(resolve=>{seen=resolve}),started:new Promise(resolve=>{start=resolve})}
 search.arrived=(k,want,dub,item)=>{answered.add(k+want+dub);if(item){ready.push({item,want,dub,at:Date.now()});seen()}ring()}
 search.follow=(m,first)=>{search.m=m;search.wish=search.prefer===wishes(m)[0]?null:search.prefer;void first.then(item=>{search.decided=item;ring()},()=>null);ring()}
 // Whether a sharper picture can still come: from the language's own sources or as a stream with a few tracks. Of
 // those with several only Anikage opens fast enough, the others do not count, see inFullHd().
 const sharper=(want,dub,{without=[]})=>!answered.has('all'+want+dub)||dub&&!without.includes(123)&&!answered.has('123autotrue')&&!answered.has('allautotrue')
 const good=({item,want,dub,at},rivals,known)=>{
  const {top={},starts={}}=known
  if(item.commentary||item.k===114||!opensFast(item)||!dub&&!item.ownSubtitles&&!own.includes(item.k)){return false}
  const age=Date.now()-at,passed=Date.now()-search.m.begun,name=heightName(item),pending=(...list)=>list.some(k=>!answered.has(k+want+dub))
  // Switchable subtitles are nicer than burned-in ones, AniWorld is better than AnimeToast, see fromTelevision().
  // What the last episode started with does not wait again.
  if(!dub&&!item.ownSubtitles&&age<250&&starts[name]!==item.k&&pending(57,36)||dub&&item.k===32&&age<800&&pending(34)){return false}
  if(item.height>=1080||item.height>=top[name]){return true}
  // A lower picture waits for a sharper one. How long depends on what the last episode of the show had.
  return item.height>=720&&(passed>=(top[name]?3500:name==='German'?2500:1800)||!sharper(want,dub,known))
 }
 const best=(list,mine,want)=>fromTelevision(list.map(x=>x.item).reduce((best,item)=>better(item,best,want)?item:best),mine.map(x=>x.item))
 const inLanguage=(want,dub,known)=>{
  const mine=ready.filter(x=>x.dub===dub&&x.want===want)
  // A stream with a few tracks that has German in Full HD counts as well, see inFullHd().
  const sharp=dub&&want==='de'&&inFullHd({want,languages:['de'],height:1},ready.filter(x=>x.want==='auto').map(({item})=>({...item})))
  if(sharp?.videoSources&&!mine.some(({item})=>item.height>=1080)){return {mine,item:sharp}}
  const fine=mine.filter(x=>good(x,mine,known))
  return {mine,item:fine.length?best(fine,mine,want):null}
 }
 // The picked language, also with the switch on Sub: the full list has every dub there, too.
 // Without an item, `none` tells that nobody has it or that it takes too long.
 const wished=(want,m,known)=>{
  const dub=want!=='ja',passed=Date.now()-m.begun,all=answered.has('all'+want+dub),{mine,item}=inLanguage(want,dub,known)
  if(item){return {item}}
  if(mine.length&&(all||passed>=3500)){return {item:best(mine,mine,want)}}
  const waiting=passed<wishLimit&&!(all&&(!dub||answered.has('allautotrue')))
  if(waiting){return {}}
  const [stream]=dub?ready.filter(x=>x.want==='auto'&&x.item.order?.includes(want)).map(x=>x.item).sort((a,b)=>lightness(b)-lightness(a)||a.order.length-b.order.length):[]
  return stream?{item:{...stream,want}}:{none:true}
 }
 const pick=()=>{
  const {m,decided}=search
  if(!m){return null}
  const known=knownVoices(m)
  if(search.wish){
   const {item,none}=wished(search.wish,m,known)
   if(!none){return item}
   search.wish=null
  }
  for(const want of wishes(m)){
   const dub=m.dub&&want!=='ja',{mine,item}=inLanguage(want,dub,known)
   if(item){return item}
   // The next language only starts once nobody has this one, or if that takes too long.
   const none=groups({...m,dub},want).flat().every(k=>answered.has(k+want+dub))
   if(mine.length||!none&&!(m.lacking?.has(want)&&Date.now()-m.begun>=3500)){break}
  }
  // The comparison is over. Only German can still get sharper.
  const late=decided&&heightName(decided)==='German'&&!(decided.height>=1080||decided.height>=known.top?.German)
  return decided&&(!late||!sharper('de',true,known)||Date.now()-m.begun>=(known.top?.German?3500:2500))?decided:null
 }
 search.first=async()=>{
  while(!search.over){
   const item=pick()
   if(item){start();return item}
   // Every answer of any source ends the wait, and a picture may only be short of a moment.
   await bounded(new Promise(resolve=>{ring=resolve}),0.1).catch(()=>null)
  }
  return null
 }
 // The app may prepare the next episode while this one still collects its languages.
 searches.delete(episode.id)
 for(const [id,old] of searches){if(searches.size>2||old.until<Date.now()){searches.delete(id)}}
 searches.set(episode.id,search)
 return search
}
function heightName(item){return (item.sub?'sub ':'')+voiceName(item)}
async function oneEntry(m,item,pool=[]){
 // A track with a handful of lines must not pass for the subtitles.
 const marked=item.sub?await bounded(markSigns(item,startsOf(item)),0.8).catch(()=>item):item
 const name=voiceName(marked)==='Japanese'&&marked.sub&&!marked.languages.includes('ja')?await bounded(originalVoice(m),0.4).catch(()=>'Japanese'):voiceName(marked)
 return mobileMenu([[name,marked]],pool)
}
// A download of Seanime Mobile plays one language, so nobody looks for the others. That is a fraction of the
// requests. Null if nobody has the language.
async function savedEntries(episode){
 const [id,n]=JSON.parse(episode.id);valid(n===episode.number&&Number.isInteger(n)&&n>0)
 const show=chosen(decode(id)),picked=pickedVoice(episode)
 // Chinese and Korean shows list their original sound under that name.
 const origin=picked&&['zh','ko'].includes(picked)&&await bounded(originalVoice(show),2).catch(()=>null)
 const want=origin&&origin===subtitleLabels[picked]?'ja':picked
 const m={...show,...(want?{dub:want!=='ja',only:want}:{}),state:{skipped:false},served:new Map(),begun:Date.now()}
 const ready=[],answered=new Set();let ring=()=>{},sharper
 m.arrived=(k,lang,dub,item)=>{
  answered.add(k)
  if(item){ready.push(item)}
  // Streams with a few tracks are often sharper than a small German picture, see inFullHd().
  if(item&&!sharper&&voiceName(item)==='German'&&item.height&&item.height<1080){sharper=compareGroup(groups(m,'de').at(-1),m,n,'de',false).catch(()=>null)}
  ring()
 }
 // A language with a single source in front would have nothing to fall back on. That source often has Full HD only,
 // so a smaller wish asks the others at once: on a slow connection they would come too late after it.
 const wish=Number(/\d{3,4}(?=p)/i.exec(episode.prefer?.quality||'')?.[0]||0)
 const [lead,...rest]=groups(m),spare=m.dub&&lead.length<2?rest.flat().filter(k=>!patience[k]).slice(0,wish&&wish<1000?9:2):[]
 if(spare.length){void compareGroup(spare,{...m},n,wishes(m)[0],false).catch(()=>null)}
 let item=await pickSource(m,n)
 if(!item){return null}
 const name=voiceName(item)
 if(sharper&&item.height<1080){
  await bounded(sharper,spareTime(m,3,7)).catch(()=>null)
  const sharp=inFullHd(item,ready)
  if(sharp!==item){item=await addSubtitles(sharp,m,n).catch(()=>sharp)}
 }
 const code=item.sub?'ja':item.want
 const closer=(a,b)=>wish&&distance(a,wish)-distance(b,wish)||(better(a,b,code)?-1:1)
 if(wish&&distance(item,wish)){
  const all=()=>ready.filter(x=>sameVoice(x,item,name)),exact=()=>all().some(x=>!distance(x,wish))
  // The sources in front do not have that resolution, so the ones behind them are asked as well.
  const base=item.sub&&m.dub?{...m,dub:false,served:new Map()}:m,order=groups(base,code)
  const next=order.slice(order.findIndex(group=>group.includes(item.k))+1).flat().filter(k=>!spare.includes(k)&&!answered.has(k))
  // On a slow connection the small version answers late. The big one instead would cost several times the data.
  const asked=[...(order.find(group=>group.includes(item.k))||[]),...spare,...next],end=Date.now()+spareTime(m,12,15)*1000
  if(next.length&&!exact()){void compareGroup(next,{...base},n,code,false).catch(()=>null)}
  while(!exact()&&Date.now()<end&&asked.some(k=>!answered.has(k))){
   await bounded(new Promise(resolve=>{ring=resolve}),0.3).catch(()=>null)
  }
  const [near]=all().sort(closer)
  if(near&&distance(near,wish)<distance(item,wish)){
   const filled=await bounded(addSubtitles(near,base,n),spareTime(m,3,17)).catch(()=>near)
   // A smaller file is no help without the subtitles.
   if(readable(filled)||!readable(item)){item=filled}
  }
 }
 // The app moves on to these if the first one refuses. Only what is here or about to answer counts.
 const others=()=>ready.filter((x,i)=>x.k!==item.k&&!x.commentary&&!!x.sub===!!item.sub&&voiceName(x)===name&&ready.findIndex(y=>y.k===x.k&&voiceName(y)===name)===i)
 const rivals=[...(groups(m,code).find(group=>group.includes(item.k))||[]),...spare],end=Date.now()+1000
 while(!others().length&&Date.now()<end&&rivals.some(k=>k!==item.k&&!answered.has(k))){
  await bounded(new Promise(resolve=>{ring=resolve}),0.3).catch(()=>null)
 }
 const spares=others().sort(closer).slice(0,2)
 const [first,...more]=await Promise.all([item,...spares].map(x=>oneEntry(m,x)))
 // The app picks the nearest resolution among all entries. A stream without the subtitles
 // may only stand in for the first one, so what it has closer to the wish stays out.
 const least=Math.min(...sizesOf(item).map(h=>gap(h,wish)))
 const kept=(list,x)=>!wish||readable(x)||!readable(item)?list
  :list.map(entry=>({...entry,videoSources:entry.videoSources.filter(v=>gap(parseInt(v.quality)||0,wish)>=least)})).filter(entry=>entry.videoSources.length)
 return [...first,...more.flatMap((list,i)=>kept(list,spares[i]))]
}
let saving=0
// Seconds until an episode has to start.
const startLimit=9
class Provider{
 getSettings(){return {episodeServers:places,supportsDub:!ownTimer}}
 async search(opts){
  const m=opts.media
  if(!m?.id&&/^medley:/.test(opts.query||'')&&typeof $store!=='undefined'){return message(opts.query)}
  if(!m||m.isAdult!==false||!formats.has(m.format)||!m.id||!m.romajiTitle){return []}
  const id=JSON.stringify([m.id,m.romajiTitle,m.englishTitle||'',m.episodeCount||-1,m.startDate&&m.startDate.year,!!opts.dub,m.idMal||null,m.status==='RELEASING',m.format,(m.synonyms||[]).filter(t=>typeof t==='string'&&t.length<120&&norm(t)).slice(0,30)])
  return [{id,title:m.englishTitle||m.romajiTitle,url:'https://anilist.co/anime/'+m.id,subOrDub:opts.dub?'dub':'sub'}]
 }
 findEpisodes(id){return timed(()=>this.listEpisodes(id))}
 async listEpisodes(id){
  const m=chosen(decode(id))
  if(typeof $store!=='undefined'){$store.set('klangspur:listed:'+m.id%16,Date.now())}
  // The subtitled version has every episode, a dub is often some weeks behind.
  if(ownTimer&&m.dub&&wishes(m).includes('ja')){
   // The start needs these lists next, what is loaded by then is kept.
   for(const k of groups(m)[0]){void episodeList(k,m,0).catch(()=>null)}
   const list=await this.gather(id,{...m,dub:false})
   if(list.length){return list}
  }
  const list=await this.gather(id,m)
  // In Seanime Mobile requests go on after the call. The start needs these lists next.
  if(!ownTimer&&list.length&&typeof $store!=='undefined'){
   const next=wishes(m)[1],early=m.dub?next&&next!=='ja'?groups(m,next)[0]:[]:burned[subtitleWish()]||[]
   for(const k of early){void episodeList(k,m,0,m.dub?next:undefined).catch(()=>null)}
   void originalVoice(m).catch(()=>null)
  }
  return list
 }
 async gather(id,m){
  const seen=new Set()
  const begun=Date.now()
  // Only AniList knows how many episodes of a running show are out. A list with all of them is complete.
  const out=m.status==='RELEASING'?aniCount(m):null
  let longest=[],answers=0
  for(const want of wishes(m)){
   let queue=groups(m,want)
   // A running show never has a complete list. If the first group is too small to end the search,
   // the next one is needed anyway and is asked at the same time.
   if(m.status==='RELEASING'&&queue.length>1&&answers+queue[0].length<3){queue=[[...queue[0],...queue[1]],...queue.slice(2)]}
   for(const group of queue){
    const fresh=group.filter(k=>!seen.has(k))
    fresh.forEach(k=>seen.add(k))
    // Running shows and unfinished dubs: one source may know far fewer episodes than others.
    const complete=list=>list.length>0&&(m.status==='FINISHED'&&m.episodeCount>0&&list.length>=m.episodeCount||list.out>0&&list.length>=list.out)
    const released=list=>m.status==='FINISHED'?list:list.filter(ep=>!ep.guessed)
    // A dead site takes 13 seconds per title. Once a list is there, the others get four more.
    const lists=[],pending=fresh.map(k=>episodeList(k,m,0,want).then(released).catch(()=>[]).then(list=>{lists.push(list);return list}))
    if(!longest.length){await firstWhere(pending,list=>list.length)}
    const counted=out?pending.map(job=>job.then(async list=>Object.assign([...list],{out:await out}))):pending
    const whole=await bounded(firstWhere(counted,complete),4).catch(()=>null)
    // An episode that came early is in the lists that are here as well.
    if(whole){return episodeEntries(id,m,lists.reduce((best,list)=>list.length>best.length?list:best,whole))}
    for(const list of lists){
     if(list.length){answers++}
     if(list.length>longest.length){longest=list}
    }
    if(answers>2||(ownTimer&&longest.length&&Date.now()-begun>8000)){return episodeEntries(id,m,longest)}
   }
  }
  return episodeEntries(id,m,longest)
 }
 findEpisodeServer(episode,server){
  const at=places.indexOf(server)
  // An error after 25 seconds can be tried again, the app itself would only give up after a minute.
  if(at<1&&!ownTimer&&episode.acceptsPartial&&typeof $store!=='undefined'){return this.inParts(episode,server)}
  if(at<1&&!ownTimer&&episode.saves&&typeof $store!=='undefined'){return timed(()=>bounded(this.saveEpisode(episode,server),25))}
  if(at<1){return timed(()=>ownTimer?this.openEpisode(episode,server):bounded(this.openEpisode(episode,server),25))}
  const menu=typeof $store==='undefined'?null:$store.get(menuKey(episode))
  valid(menu&&menu.id===episode.id&&menu.until>Date.now()&&menu.list[at])
  return JSON.parse(menu.list[at])
 }
 async saveEpisode(episode,server){
  const turn=mobile.turn
  saving++
  try{
   const list=await bounded(savedEntries(episode),19).catch(()=>null)
   // Without the language the answer stays what it was before.
   if(!list){return await this.openEpisode(episode,server)}
   return list
  }finally{
   saving--
   // What is still on its way is not needed, unless an episode that plays or saves waits for its own answers.
   if(mobile.turn===turn&&!saving&&![...searches.values()].some(search=>!search.over)){mobile.until=1}
  }
 }
 async inParts(episode,server){
  const old=searches.get(episode.id),known=old?.until>Date.now()?old:null
  if(episode.complete){
   // The search from before answers. If it is gone or found nothing, this is a call like any other.
   const list=known&&await bounded(known.all,25).catch(()=>null)
   searches.delete(episode.id)
   return list||timed(()=>bounded(this.openEpisode(episode,server),25))
  }
  // Another language may have been picked since the episode was prepared.
  if(known&&!known.over&&known.prefer===pickedVoice(episode)){return known.answer}
  const search=newSearch(episode)
  search.all=timed(()=>this.openEpisode(episode,server,search)).finally(()=>{search.over=true})
  const first=search.first().then(async item=>{
   if(!item){return search.all}
   search.given=item
   const [entry,...rest]=await oneEntry(search.m,item,search.ready.map(x=>x.item))
   return [{...entry,partial:true},...rest]
  }).catch(()=>search.all)
  search.answer=bounded(Promise.race([first,search.all]),25)
  return search.answer
 }
 async openEpisode(episode,server,search){
  const [id,n]=JSON.parse(episode.id);valid(n===episode.number&&Number.isInteger(n)&&n>0&&['Auto','default'].includes(server))
  let m=chosen(decode(id))
  const turn=mobile.turn
  if(ownTimer&&typeof $store!=='undefined'){
   const ask=$store.get('klangspur:more')
   if(ask?.id===m.id&&ask.n===n&&ask.until>Date.now()){
    $store.set('klangspur:more',null)
    return moreVoices(episode,{...m,state:{},served:new Map()},n)
   }
   if($store.get('klangspur:awake')>Date.now()){
    m={...await withPick(m),state:{skipped:false},served:new Map(),begun:Date.now(),rush:true}
    const entry=await startPicture(episode,m,n)
    if(entry){return entry}
   }
  }
  m.state={skipped:false}
  m.served||=new Map()
  // The new app can choose among all resolutions, so every stream that turns up is kept for them.
  const pool=search?.ready||[],sized=!ownTimer&&(episode.acceptsPartial||episode.saves)
  m.arrived=search?.arrived||(sized?(k,want,dub,item)=>{if(item){pool.push({item})}}:null)
  // Without a store Medley cannot offer a menu, then only the first choice starts.
  const begun=m.begun=Date.now(),menuWorks=typeof $store!=='undefined',first=pickSource(m,n)
  // The first choice gets a head start, the other languages would slow it down.
  const original=menuWorks&&originalVoice(m).catch(()=>'Japanese'),proxy=menuWorks&&ownTimer&&playerProxy(),addon=menuWorks&&ownTimer&&playerAddon()
  if(menuWorks){
   if(m.dub){void subtitled(m,n)}
   search?.follow(m,first)
   // If something else than the comparison chose is playing, it needs the subtitles of the others as well.
   if(search){search.filled=first.then(item=>search.given&&!!search.given.sub===!m.dub&&item&&item.videoSources[0].url!==search.given.videoSources[0].url?addSubtitles(search.given,m,n):null).catch(()=>null)}
   if(search?.wish){
    // Chinese and Korean shows list their original sound under that name.
    void original.then(name=>{if(name!=='Japanese'&&name===subtitleLabels[search.wish]){search.wish=m.dub?'ja':null}})
   }else{await bounded(search?Promise.race([first,search.seen]):first,0.7).catch(()=>null)}
  }
  const others=menuWorks?otherVoices(m,n,first,null,search?.wish,search?.started):null
  // On a stalled line the first choice may take a minute. Then the episode starts with what is there.
  const over=()=>(Date.now()-begun)/1000
  let late=false,item=null
  // New episodes have no dub yet. If the usual sources of a language say so and the next one is there,
  // nobody waits for the rest of them.
  const next=()=>{
   for(const want of wishes(m)){
    const found=others.found.get(subtitleLabels[want])
    if(found||!m.lacking?.has(want)){return found}
   }
  }
  const quick=others&&await bounded(first.then(item=>({item})),Math.max(0.3,3.5-over())).catch(()=>null)
  if(quick){item=quick.item}
  else if(!others||!(item=next()||null)){
   item=await (others?bounded(first,Math.max(1,startLimit-over())):first).catch(()=>{late=true;return null})
  }
  if(late){
   item=m.draft||m.quick
   if(!item){
    others.keep()
    const any=await firstWhere([first,...others.jobs.map(job=>job.then(()=>others.found.size>0||others.more.length>0))],Boolean)
    item=any?.videoSources?any:m.dub?null:others.found.get('Japanese')
   }
  }
  if(!late&&!item&&m.state.skipped){item=await pickSource({...m,force:true,served:null,subbed:null},n)}
  if(others){
   const passed=()=>(Date.now()-begun)/1000
   if(ownTimer){
    // Once every language of the last episode is there, new ones only get a moment.
    let known=await bounded(Promise.race([others.done.then(()=>false),...(others.again?[others.again.then(()=>true)]:[])]),Math.max(0.3,2.8-passed())).catch(()=>false)
    while(known&&passed()<2.8&&others.silent()<0.4){known=await bounded(others.done.then(()=>false),0.2).catch(()=>true)}
    // Up to 1.5 seconds more if one of the main languages is still on its way.
    await windDown(others.main(),Math.max(0,4.3-passed())).catch(()=>null)
   }else{
    // The app asks when the page opens and cannot add a language later. So all of them get the same time.
    // After a first answer the next call may be running already, then the time is up to that one.
    if(mobile.turn===turn){mobile.until=Date.now()+Math.max(1,8-passed())*1000}
    await bounded(others.main(),Math.max(0.3,6.5-passed())).catch(()=>null)
    let done=false
    while(!done&&passed()<8&&others.silent()<1.5){done=await bounded(others.done.then(()=>true),0.5).catch(()=>false)}
   }
   const early=m.original?.draft||m.original?.quick
   if(early&&!others.found.has('Japanese')){others.found.set('Japanese',early)}
   others.keep()
   const origin=await bounded(original,0.3).catch(()=>'Japanese'),given=search?.given&&await bounded(search.filled,0.5).catch(()=>null)
   // Seanime Mobile takes all streams of a server in one answer.
   if(!ownTimer){
    if(mobile.turn===turn){mobile.until=1}
    item=inFullHd(item,others.more)
    if(others.found.has('German')){others.found.set('German',inFullHd(others.found.get('German'),others.more))}
    // What plays already stays in the list, unless there is something sharper.
    if(given&&item&&voiceName(item)===voiceName(given)&&item.height<=given.height&&(given.ownSubtitles||!item.ownSubtitles)){item=given}
    // The picked language plays while something else is the first choice.
    if(given&&item&&voiceName(item)!==voiceName(given)&&!(others.found.get(voiceName(given))?.height>given.height)){others.found.set(voiceName(given),given)}
    item||=search?.given||null
    const tops=search?[item,others.found.get(subtitleLabels[search.prefer])].filter(x=>x?.height):[]
    if(tops.length){const known=knownVoices(m);$store.set('klangspur:voices:'+m.id%16,{...known,top:{...known.top,...Object.fromEntries(tops.map(x=>[heightName(x),x.height]))},starts:{...known.starts,...(search.given?{[heightName(search.given)]:search.given.k}:{})}})}
    // A language that only streams with several tracks have comes from the lightest of them.
    const lightest=others.more.toSorted((a,b)=>lightness(b)-lightness(a)||(a.order||[]).length-(b.order||[]).length)
    const all=mobileMenu(voiceList(m,item,others.found,lightest,origin),sized?pool.map(x=>x.item):undefined)
    if(all.length>1||sized&&all.length){return all}
    item||=others.found.values().next().value||others.more[0]
   }
   const menu=ownTimer?voiceMenu(m,item,others.found,others.more,origin,await bounded(proxy,0.3).catch(()=>''),await bounded(addon,0.3).catch(()=>false)):[]
   if(ownTimer){$store.set(menuKey(episode),{id:episode.id,until:Date.now()+60_000,list:menu.map(entry=>JSON.stringify(entry))})}
   if(menu.length){return menu[0]}
  }
  if(!item){throw new Error('Medley: No source has this episode in your languages')}
  return {server:voiceName(item),headers:sentHeaders(item),videoSources:item.videoSources}
 }
}

