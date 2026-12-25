// Videos in several languages with many subtitles from kaa.al. Own adapter. The site names its shows
// like MyAnimeList and says which languages have videos. The player page holds stream and subtitles.
const site='https://kaa.al/',player='https://krussdomi.com/'
const english='en-US',original=['ja-JP','zh-CN','ko-KR']

async function ask(address,options={}){
 const res=await fetch(address,{timeout:9,...options,headers:{Referer:site,'User-Agent':browserAgent,...options.headers}})
 if(!res.ok){throw new Error('KickAssAnime HTTP '+res.status)}
 return res
}
const show=async path=>(await ask(site+'api/show/'+path)).json()
const listPage=(slug,language,extra)=>show(slug+'/episodes?ep=1&lang='+language+extra)

const plain=title=>(title||'').normalize('NFKD').toLowerCase().replace(/×/g,'x').replace(/\([^)]*\)/g,' ')
 .replace(/(\d+)(?:st|nd|rd|th) season/g,'season $1').replace(/\b(?:the|movie|tv)\b/g,' ')
 .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]+/g,'')
const kinds={MOVIE:['movie'],TV:['tv','ona'],TV_SHORT:['tv','ona'],ONA:['ona','tv'],OVA:['ova','special'],SPECIAL:['special','ova','ona']}

function matches(entry,media){
 const years=Math.abs(entry.year-(media.startDate?.year||entry.year)),own=[plain(entry.title),plain(entry.title_en)].filter(Boolean)
 const has=titles=>titles.map(plain).some(name=>name&&own.includes(name))
 // A show can start in December and count for the next year. Synonyms are looser, so there the year must fit.
 if(years>1||!(has([media.romajiTitle,media.englishTitle])||!years&&has(media.synonyms||[]))){return false}
 if(!(kinds[media.format]||kinds.TV).includes(entry.type)){return false}
 return !(entry.episode_count>0&&media.episodeCount>0&&media.status==='FINISHED'&&entry.episode_count!==media.episodeCount)
}
function pickLanguage(locales,dub,audio){
 const wanted=dub?[locales.find(code=>audio&&audio!=='ja'&&code.startsWith(audio+'-')),english]:original
 return wanted.find(code=>code&&locales.includes(code))
}

// The film can be episode 0, and a later season can go on counting where the last one ended.
// If the site names the same length, further episodes are extras.
function numbered(list,count,exact){
 const seen={},whole=list.filter(({episode_number:n})=>Number.isInteger(n)&&!seen[n]&&(seen[n]=true)).sort((a,b)=>a.episode_number-b.episode_number)
 const first=whole.length?whole[0].episode_number:1,last=whole.length?whole[whole.length-1].episode_number:0
 const shift=last-first+1===whole.length&&whole.length===count?first-1:0
 return whole.map(entry=>({...entry,number:entry.episode_number-shift})).filter(entry=>entry.number>0&&!(exact&&entry.number>count))
}

// Page data comes as [0,value] and [1,[entries]].
function unpack(value){
 if(Array.isArray(value)&&value.length===2&&value[0]===0){return unpack(value[1])}
 if(Array.isArray(value)&&value.length===2&&value[0]===1){return value[1].map(unpack)}
 return value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,entry])=>[key,unpack(entry)])):value
}
const address=text=>text.replace(/^(?:https?:)?\/+/,'https://')
const streamHeaders={Referer:player,Origin:player.slice(0,-1)}

async function openPlayer(source){
 const html=await (await ask(address(source))).text()
 const props=[...html.matchAll(/<astro-island[^>]* props="([^"]*)"/g)].map(found=>found[1]).find(text=>text.includes('manifest'))
 if(!props){return null}
 const {manifest,subtitles}=unpack(JSON.parse(props.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')))
 if(!manifest||!/\.m3u8(?:\?|$)/.test(manifest)){return null}
 return {url:address(manifest),type:'m3u8',quality:'auto',subtitles:(subtitles||[]).filter(track=>track.src).map((track,i)=>({
  id:String(i),url:address(track.src),language:track.name||track.language||'Unknown',isDefault:false
 }))}
}
// Audio languages as the playlist writes them.
const audioCodes={de:'de|ger|deu',es:'es|spa',fr:'fr|fre|fra',pt:'pt|por',it:'it|ita',pl:'pl|pol',ru:'ru|rus',ar:'ar|ara',hi:'hi|hin',zh:'zh|chi|zho',ko:'ko|kor'}
const hasDub=(text,want)=>new RegExp('TYPE=AUDIO[^\\n]*LANGUAGE="(?:en|eng|'+(audioCodes[want]||'en')+')[-"]').test(text)

async function openEpisode(path,want=''){
 const {servers=[]}=await show(path)
 const wanted=['VidStreaming','CatStream'].flatMap(name=>servers.filter(entry=>entry.name===name&&entry.src))
 for(const {src} of wanted){
  const video=await openPlayer(src).catch(()=>null)
  if(!video){continue}
  // The last server needs no check, Medley reads the playlist itself.
  if(!want&&src===wanted[wanted.length-1].src){return video}
  const text=await fetch(video.url,{timeout:9,headers:streamHeaders}).then(res=>res.ok?res.text():'').catch(()=>'')
  if(text.startsWith('#EXTM3U')&&(!want||hasDub(text,want))){return video}
 }
 return null
}

class Provider{
 async search({query,dub,audio,media}){
  const {romajiTitle,englishTitle}=media,names=[romajiTitle,englishTitle].filter(Boolean),texts=[query]
  // The site finds only what it has word for word, so the last round also asks for the start of the title.
  if(query!==romajiTitle||!englishTitle||plain(romajiTitle)===plain(englishTitle)){texts.push(...names.map(name=>name.split(/:| -/)[0]))}
  for(const text of new Set(texts.map(name=>name.replace(/×/g,' x ').replace(/[‘’]/g,"'").trim()))){
   const {result=[]}=await (await ask(site+'api/fsearch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:text,page:1})})).json()
   const found=result.filter(entry=>matches(entry,media))
   if(found.length>1){return []}
   const language=found.length&&pickLanguage(found[0].locales||[],dub,audio)
   if(language){return [{id:[found[0].slug,language,media.episodeCount,found[0].episode_count===media.episodeCount?'exact':'',dub?audio||'en':'',dub&&media.status==='FINISHED'&&found[0].locales.includes(original[0])?'fill':''].join('/'),title:romajiTitle,subOrDub:dub?'dub':'sub'}]}
   if(found.length){return []}
  }
  return []
 }
 async findEpisodes(id){
  const [slug,language,length,exact,want,fill]=id.split('/'),count=Number(length)
  const load=async code=>{
   const first=await listPage(slug,code,'')
   // The first answer names the episodes of every page. A page is only opened to play one of them.
   const others=await Promise.all((first.pages||[]).filter(page=>page.number!==first.current_page).map(page=>page.eps?{result:page.eps.map(n=>({episode_number:n,episode_string:String(n),slug:''}))}:listPage(slug,code,'&page='+page.number)))
   return numbered([first,...others].flatMap(page=>page.result||[]),count,exact)
    .map(entry=>({number:entry.number,id:[slug,code,entry.episode_string,entry.slug,want].join('/')}))
  }
  const list=await load(language)
  if(!fill||list.length>=count){return list}
  // Some dubs are listed for the first episodes only, while the Japanese entries carry the dub as a second track.
  const known=new Set(list.map(entry=>entry.number))
  return [...list,...(await load(original[0])).filter(entry=>!known.has(entry.number))]
 }
 async findEpisodeServer(episode,server){
  const [slug,language,number,known,want]=episode.id.split('/'),first=language===original[0]&&want
  const listed=known?null:(await show(slug+'/episodes?ep='+number+'&lang='+language)).result.find(entry=>entry.episode_number===Number(number))
  const text=listed?.episode_string||number,key=listed?.slug||known
  let video=await openEpisode(slug+'/episode/ep-'+text+'-'+key,first)
  // Some versions are listed without a server. English comes next, then the Japanese entry if it names a dub track.
  for(const code of want&&!first?[english,original[0]]:[]){
   if(video||code===language){continue}
   const list=await show(slug+'/episodes?ep='+text+'&lang='+code).catch(()=>null)
   const same=(list?.result||[]).find(entry=>entry.episode_string===text)
   video=same&&await openEpisode(slug+'/episode/ep-'+text+'-'+same.slug,code===original[0]?want:'')
  }
  if(!video){throw new Error('KickAssAnime has no video')}
  return {server,headers:streamHeaders,videoSources:[video]}
 }
}
