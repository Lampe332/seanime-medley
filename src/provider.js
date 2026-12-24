const adapters = {
 57: ['KickAssAnime','VidStreaming'], 12:['AnimeSalt','default'],
 34: ['AniWorld','VOE','VidMoly'], 32:['AniToast','voe'], 20:['AnimeUnion','Dub'],
 9:['AnimeGG','GG-DUB'], 7:['AnimeAV1','HLS'], 58:['LatAnime','mp4upload'],
 21:['AnimeUnity','Server3 (mp4)'], 13:['AnimeSaturn','Server 1'], 33:['AniTube','Server 1'], 101:['AniLibria','AniLibria'], 102:['Samehadaku','Samehadaku'], 103:['AnimeVost','AnimeVost'],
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
function preference(name='audio',fallback='de'){
 const k=typeof $getUserPreference==='function'?$getUserPreference(name):fallback
 return choices.has(k)?k:fallback
}
// Languages in the order the user wants them. Sub always means Japanese audio.
function wishes(m){
 if(!m.dub){return ['ja']}
 const list=[preference(),preference('audio2','en'),preference('audio3','ja')]
 return [...new Set(list.flatMap(k=>k==='none'?[]:[k==='fast'?'auto':k]))]
}
function decode(s){
 const a=JSON.parse(s)
 valid(Array.isArray(a)&&[8,10].includes(a.length)&&Number.isSafeInteger(a[0])&&a[0]>0&&a.slice(1,3).every(x=>typeof x==='string'&&x.length<320&&!/https?:\/\//i.test(x))&&typeof a[5]==='boolean')
 return {id:a[0],romajiTitle:a[1],englishTitle:a[2],episodeCount:a[3],startDate:{year:a[4]},dub:a[5],idMal:a[6],status:a[7]?'RELEASING':'FINISHED',format:a[8]||'TV',synonyms:a[9]||[],isAdult:false}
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
async function compareGroup(group,m,n,want,fast){
 const ready=[]
 const pending=group.map(k=>resolveOne(k,m,n,want).then(item=>{ready.push(item);m.quick||=item;return item}).catch(()=>null))
 if(fast&&pending.length>1){
  const first=await Promise.race(pending)
  if(first&&first.languages.length>1){return first}
 }
 // Full HD that already starts right does not need a comparison with slower sources.
 // AniZone never ends the comparison: KickAssAnime and Anikoto have more subtitles.
 const settled=item=>item.k!==114&&!item.commentary&&want!=='auto'&&item.height>=1080&&(m.dub||item.ownSubtitles)
 const quick=firstWhere(pending,settled)
 // Once one source delivers, the others get three more seconds to be better.
 if(await firstWhere(pending,Boolean)){
  const full=await within(quick,3).catch(()=>null)
  if(full){return full}
 }
 let best
 for(const item of ready){
  if(better(item,best,want)){best=item}
 }
 return best
}
// These have a list of their own for each dub language.
const perLanguage=[4,12,57]
async function episodeList(k,m,n,want=targetLanguage(m)){
 if(typeof $store==='undefined'){return loadEpisodes(k,m,want)}
 const key='klangspur:episodes:'+k+':'+(m.dub&&perLanguage.includes(k)||k===4?want:m.dub)
 const identity=JSON.stringify([m.id,m.idMal,m.episodeCount,m.status,m.romajiTitle,m.englishTitle,m.startDate.year,m.format])
 const entry=$store.get(key)
 if(entry&&entry.identity===identity&&entry.until>Date.now()){
  const list=JSON.parse(entry.data)
  if(!list){throw missing()}
  if(!n||list.some(ep=>ep.number===n)){return list}
 }
 let list
 try{list=await guarded(k,m,()=>loadEpisodes(k,m,want))}
 catch(error){
  // The source answered and does not have the show. Outages are never remembered.
  // Anikoto also answers like that while it is throttled.
  if(error.missing&&k!==36){$store.set(key,{identity,until:Date.now()+300_000,data:'null'})}
  throw error
 }
 const data=JSON.stringify(list)
 if(data.length<=256_000){
  $store.set(key,{identity,until:Date.now()+600_000,data})
 }
 return list
}
// Catalogues mark dubs in the title, e.g. "Death Note (ITA)".
function plainTitle(title){return String(title).replace(/[\s([-]+(?:ita|dublado|dub|castellano|latino|tv)[)\]]?\s*$/i,'')}
function names(list){return new Set(list.filter(Boolean).flatMap(t=>[norm(t),norm(t+' Season 1')]))}
function missing(){return Object.assign(new Error('Medley: Title not found at this source'),{missing:true})}
async function loadEpisodes(k,m,want=targetLanguage(m)){
 const a=new sources[k]()
 const dub=m.dub
 const titles=[m.romajiTitle,m.englishTitle].filter(Boolean)
 // Main titles first. Synonyms often name the whole franchise.
 const known=[names([m.romajiTitle]),names([m.englishTitle]),names([...(m.synonyms||[]),...titles.map(t=>t.replace(/\s*\(\d{4}\)$/,''))])]
 let problem
 for(const query of new Set(titles)){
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
 valid(nums.has(1)&&out.length<=3000)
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
   const second=await within(twin||open('VidMoly'),2).catch(()=>null)
   return second&&better(second,item,want)?second:item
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
 for(const src of playable.slice(0,3)){
  try{
   const info=await inspectSource(src,headers,k,m,want)
   if(better(info,best,want)){best=info}
  }catch(error){problem=error}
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
function better(a,b,want){
 if(!b){return true}
 const rank=x=>[Number(!x.commentary),Number(!!x.ownSubtitles),want==='auto'?x.languages.length:Number(x.languages.includes(want)),x.height,x.bandwidth]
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
async function probeMedia(url,headers,encrypted){
 const probe=await publicRequest(url,{headers:{...headers,Range:'bytes=0-127'},timeout:5})
 // Seanime Mobile hands out text only and cuts video data at the first zero byte,
 // so nothing may be left of a good segment. A web page always is.
 const start=probe.body||await probe.text()
 valid(probe.ok&&(probe.body?start.length>=16:start||probe.contentLength>=16)&&(encrypted||![60,123,'<','{'].includes(start[0])))
}
async function checkSegment(base,lines,headers,k){
 let encrypted=false
 const master=lines.findIndex(line=>line.startsWith('#EXT-X-STREAM-INF:'))
 if(master>=0){
  const child=localHlsUrl(base,lines[master+1])
  if(!child){return}
  const response=await publicRequest(child,{headers,timeout:3})
  valid(response.ok)
  const raw=await response.text()
  // AniZone's keys pass through Seanime's player. Encrypted bytes can start with anything.
  encrypted=k===114&&/#EXT-X-KEY:METHOD=AES-128,/.test(raw)
  valid(/^\s*#EXTM3U\s/.test(raw)&&(encrypted||!/#EXT-X-KEY:.*METHOD=(?!NONE)/.test(raw)))
  lines=raw.split(/\r?\n/).map(x=>x.trim())
  base=child
 }
 const ref=lines.find(line=>line&&!line.startsWith('#'))
 valid(ref)
 const url=localHlsUrl(base,ref)
 if(!url){return}
 await probeMedia(url,headers,encrypted)
}
function otherLanguage(){return Object.assign(new Error('Medley: Stream is in another language'),{otherLanguage:true})}
async function inspectSource(src,headers,k,m,want){
 const languages=[],label=adapters[k][0]
 let height=0,bandwidth=0,commentary=false
 if(src.type==='mp4'){
  height=Number((/(\d{3,4})p/.exec(src.quality||'')||[])[1]||0)
  await probeMedia(src.url,headers)
 }
 if(src.type==='m3u8'){
  let raw=k===12&&src.klangspurPlaylist
  if(!raw){
   const res=await publicRequest(src.url,{headers});valid(res.ok)
   raw=await res.text()
  }
  valid(/^\s*#EXTM3U\s/.test(raw)&&!/#EXT-X-(?:SESSION-)?KEY:.*METHOD=(?!NONE)/.test(raw))
  const lines=raw.split(/\r?\n/).map(x=>x.trim())
  const audio=new Map()
  for(const line of lines){
   if(!line.startsWith('#EXT-X-MEDIA:')||!/(?:[:,])TYPE=AUDIO(?:,|$)/.test(line)){continue}
   // Seanime's player picks a track by its name and may start with "Japanese Production Commentary".
   if(/NAME="[^"]*(?:commentary|descripti)/i.test(line)){commentary=true;continue}
   const f=/(?:[:,])LANGUAGE="([a-zA-Z]{2,3}(?:[-_][a-zA-Z0-9]+)*)"/.exec(line)
   const group=/GROUP-ID="([^"]+)"/.exec(line)
   if(!f||!group){continue}
   const code=languageCode(f[1])
   if(!audio.has(group[1])){audio.set(group[1],[])}
   if(code){audio.get(group[1]).push(code)}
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
   if(h>height){height=h;bandwidth=0}
   if(h===height){bandwidth=Math.max(bandwidth,bw)}
  }
  if(k>100||[7,24,32,34,36,57].includes(k)){await checkSegment(src.url,lines,headers,k)}
  valid(variants||/#EXTINF:[^\n]*\n\s*[^#\s]/.test(raw))
 }
 if(want!=='auto'&&languages.length&&!languages.includes(want)){throw otherLanguage()}
 height||=Number((/(\d{3,4})p/.exec(src.quality||'')||[])[1]||0)
 const voice=!m.dub?'ja':k===4&&want==='en'?'en':spoken[k]
 if(want!=='auto'&&!languages.length&&voice!==want){throw otherLanguage()}
 const desc=languages.length?languages.join(' / ').toUpperCase():voice?voice.toUpperCase()+' · as listed by source':'Audio not confirmed'
 // Forced and sign tracks only cover a few lines.
 const ownSubtitles=!m.dub&&(src.subtitles||[]).some(t=>subtitleCode(String(t.language||''))===subtitleWish()&&!/forced|signs/i.test(t.language))
 return {height,bandwidth,languages,k,sub:!m.dub,commentary,ownSubtitles,headers,tracks:src.subtitles||[],voice:m.dub&&languages.length<2?want:'ja',videoSources:[{url:src.url,type:src.type,quality:label+' · '+(src.quality||'Auto'),label:desc,subtitles:arrangeSubtitles(src.subtitles,m.dub&&languages.length<2?want:'ja')}]}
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
async function addSubtitles(item,m,n){
 const read=async t=>{
  const res=await publicRequest(t.url,{headers:item.headers,timeout:4});valid(res.ok)
  return lineStarts(await res.text())
 }
 // Every reference track is read once, by whoever needs it first.
 const own=new Map(),starts=t=>{if(!own.has(t.url)){own.set(t.url,read(t))}return own.get(t.url)}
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
  if(sameTiming(a,b)){found.push(...fresh)}
 }
 const library=libraryTracks(m,n,base,starts).catch(()=>[])
 await Promise.all(donors.map(k=>k===item.k?null:ask(k).catch(()=>null)))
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
  for(const group of running?groups(m,next):groups(m,next).slice(0,1)){void ask(group,next).then(item=>item&&fill(item)).catch(()=>null)}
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
   let item=await (limit?within(job,limit).catch(()=>{late.push(job);return null}):job)
   if(!item){ahead(want);continue}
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
// The player's server menu lists the languages of an episode. Seanime asks for its entries one after
// another and waits for all of them. So the first call looks for every language at once and the
// others only read what it found.
const places=['Auto',...Array.from({length:15},(_,i)=>String(i+2))]
const several='More languages (headphones menu)'
function voiceName(item){
 if(item.sub){return 'Japanese'}
 if(item.languages.length>1){return several}
 return subtitleLabels[item.languages[0]||(item.voice==='auto'?spoken[item.k]:item.voice)]||'Dub'
}
// Sources that only have this one language. Streams with several tracks always start in Japanese.
function ownDubs(m,want){
 return groups(m,want).filter(group=>!patience[group[0]]&&(group[0]===36&&group.length===1||!group.some(k=>routes.ja[0].includes(k))))
}
function otherVoices(m,n,first){
 const found=new Map(),dub={...m,dub:true,state:{},served:m.dub?m.served:null}
 const look=async(name,job)=>{const item=await job().catch(()=>null);if(item&&voiceName(item)===name){found.set(name,item)}}
 // Seanime keeps the connection of every request open for minutes. The next episodes of a show
 // therefore only ask the source that had the language, 0 stands for none.
 const key='klangspur:voices:'+m.id%16,old=$store.get(key)
 const known=old&&old.id===m.id&&old.until>Date.now()?old:{id:m.id,until:Date.now()+3*3600_000,from:{}}
 const jobs=Object.keys(routes).filter(want=>!['auto','sub','ja'].includes(want)&&known.from[want]!==0).map(want=>look(subtitleLabels[want],async()=>{
  for(const group of known.from[want]?[[known.from[want]]]:ownDubs(dub,want)){
   const item=await compareGroup(group,dub,n,want,false)
   if(item){known.from[want]=item.k;return item}
  }
  // A source that had it may just be down. It is not written off, all are asked next time.
  if(known.from[want]){delete known.from[want]}else{known.from[want]=0}
  return null
 }))
 jobs.push(look('Japanese',()=>m.dub?subtitled(m,n):first))
 // The Japanese stream often brings the other languages along.
 jobs.push(look(several,async()=>{
  const item=await(m.dub?subtitled(m,n):first)
  return item&&item.languages.length>1?null:compareGroup(routes.auto[0],dub,n,'auto',false)
 }))
 return {found,done:Promise.all(jobs),keep:()=>$store.set(key,known)}
}
// What starts by default comes first, then the wished languages, then the rest by name.
function voiceMenu(m,main,found){
 const wished=[...wishes({...m,dub:true}),'ja'].map(k=>subtitleLabels[k]),place=name=>name===several?99:wished.includes(name)?wished.indexOf(name):50
 const rest=[...found].filter(([name])=>!main||name!==voiceName(main))
 rest.sort(([a],[b])=>place(a)-place(b)||a.localeCompare(b))
 return [...(main?[[voiceName(main),main]]:[]),...rest].slice(0,places.length).map(([server,item])=>({server,headers:item.headers,videoSources:item.videoSources}))
}
// A few places are enough, the entries are read right after they were found.
function menuKey(episode){return 'klangspur:menu:'+episode.number%8}
function episodeEntries(id,m,list){
 return list.map(e=>({id:JSON.stringify([id,e.number]),number:e.number,title:m.format==='MOVIE'?'Movie':'Episode '+e.number,url:'https://anilist.co/anime/'+m.id+'#episode-'+e.number}))
}
class Provider{
 getSettings(){return {episodeServers:places,supportsDub:true}}
 async search(opts){
  const m=opts.media
  if(!m||m.isAdult!==false||!formats.has(m.format)||!m.id||!m.romajiTitle){return []}
  const id=JSON.stringify([m.id,m.romajiTitle,m.englishTitle||'',m.episodeCount||-1,m.startDate&&m.startDate.year,!!opts.dub,m.idMal||null,m.status==='RELEASING',m.format,(m.synonyms||[]).filter(t=>typeof t==='string'&&t.length<120&&norm(t)).slice(0,30)])
  return [{id,title:m.englishTitle||m.romajiTitle,url:'https://anilist.co/anime/'+m.id,subOrDub:opts.dub?'dub':'sub'}]
 }
 findEpisodes(id){return timed(()=>this.listEpisodes(id))}
 async listEpisodes(id){
  const m=decode(id)
  const seen=new Set()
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
    const complete=list=>m.status==='FINISHED'&&m.episodeCount>0&&list.length>=m.episodeCount
    const released=list=>m.status==='FINISHED'?list:list.filter(ep=>!ep.guessed)
    const pending=fresh.map(k=>episodeList(k,m,0,want).then(released).catch(()=>[]))
    const whole=await firstWhere(pending,complete)
    if(whole){return episodeEntries(id,m,whole)}
    for(const list of await Promise.all(pending)){
     if(list.length){answers++}
     if(list.length>longest.length){longest=list}
    }
    if(answers>2){return episodeEntries(id,m,longest)}
   }
  }
  return episodeEntries(id,m,longest)
 }
 findEpisodeServer(episode,server){
  const at=places.indexOf(server)
  if(at<1){return timed(()=>this.openEpisode(episode,server))}
  const menu=typeof $store==='undefined'?null:$store.get(menuKey(episode))
  valid(menu&&menu.id===episode.id&&menu.until>Date.now()&&menu.list[at])
  return JSON.parse(menu.list[at])
 }
 async openEpisode(episode,server){
  const [id,n]=JSON.parse(episode.id);valid(n===episode.number&&Number.isInteger(n)&&n>0&&['Auto','default'].includes(server))
  const m=decode(id)
  m.state={skipped:false}
  m.served=new Map()
  // Without its own clock and store Medley cannot offer a menu, then only the first choice starts.
  const begun=Date.now(),menuWorks=ownTimer&&typeof $store!=='undefined',first=pickSource(m,n)
  // The first choice gets a head start, the other languages would slow it down.
  if(menuWorks){
   if(m.dub){void subtitled(m,n)}
   await within(first,0.7).catch(()=>null)
  }
  const others=menuWorks?otherVoices(m,n,first):null
  let item=await first
  if(!item&&m.state.skipped){item=await pickSource({...m,force:true,served:null,subbed:null},n)}
  if(others){
   await windDown(others.done,Math.max(0.3,2.8-(Date.now()-begun)/1000))
   const early=m.original?.draft||m.original?.quick
   if(early&&!others.found.has('Japanese')){others.found.set('Japanese',early)}
   others.keep()
   const original=others.found.get('Japanese')
   if(original?.languages.length>1){others.found.set(several,original)}
   const menu=voiceMenu(m,item,others.found)
   $store.set(menuKey(episode),{id:episode.id,until:Date.now()+60_000,list:menu.map(entry=>JSON.stringify(entry))})
   if(menu.length){return menu[0]}
  }
  if(!item){throw new Error('Medley: No source has this episode in your languages')}
  return {server:voiceName(item),headers:item.headers,videoSources:item.videoSources}
 }
}

