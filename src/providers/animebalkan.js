// Japanese audio with Serbian subtitles burned in (a few films dubbed in Serbian). From animebalkan.org's public JSON API. Own adapter.
const api='https://animebalkan.org/api/'

async function get(path){
 const res=await fetch(api+path,{timeout:8,headers:{'User-Agent':browserAgent,Accept:'application/json'}})
 if(!res.ok){throw new Error('AnimeBalkan HTTP '+res.status)}
 return res.json()
}
const plain=text=>String(text||'').toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]/g,'')
const marker=/[\s:,-]+(?:season (\d+)|(\d+)(?:st|nd|rd|th) season)\s*$/i
const unseason=text=>String(text||'').replace(marker,'')
function seasonOf(media){
 for(const title of [media.englishTitle,media.romajiTitle]){
  const m=marker.exec(title||'')
  if(m){return Number(m[1]||m[2])}
 }
 return 1
}
function titles(item){
 const list=[item.title,item.englishTitle,...String(item.japaneseTitle||'').split(' • '),...String(item.synonyms||'').split(', ')].filter(Boolean)
 // "Kusuriya no Hitorigoto (The Apothecary Diaries)", "Hunter x Hunter (1999)"
 for(const title of [...list]){
  const m=/^(.+?)\s*\(([^)]+)\)$/.exec(title)
  if(m){list.push(m[1],m[2])}
 }
 for(const title of [...list]){
  list.push(title.replace(/ x /g,'×'),title.replace(/\s*sinhronizovano$/i,''))
 }
 return [...new Set(list)]
}
// Seasons share one entry and count on. Each starts where the configuration or the first "sezona-N" address says.
function seasonRange(show,season){
 const starts=new Map([[1,1]])
 let config=show.seasonsConfig
 if(typeof config==='string'){config=JSON.parse(config)}
 for(const part of config||[]){starts.set(Number(part.season),Number(part.start))}
 if(!config){
  for(const ep of show.episodes){
   const n=Number(/-sezona-(\d+)-/.exec(ep.slug)?.[1])
   if(n>1&&!(starts.get(n)<=ep.episode_number)){starts.set(n,ep.episode_number)}
  }
 }
 const from=starts.get(season),later=[...starts.values()].filter(start=>start>from)
 return from?[from,later.length?Math.min(...later)-1:Infinity]:null
}

// Public ok.ru embeds carry their playlist in the page. Blocked videos have none.
async function okru(url){
 const text=(await (await fetch(url,{timeout:8,headers:{'User-Agent':browserAgent}})).text()).replace(/&quot;/g,'"').replace(/&amp;/g,'&')
 const found=/hlsManifestUrl\\*":\\*"(https:[^"\\]+(?:\\+u0026[^"\\]+)*)/.exec(text)?.[1]
 if(!found){return null}
 return {url:found.replace(/\\+u0026/g,'&'),type:'m3u8',quality:'auto',subtitles:[]}
}
async function archive(url){
 const name=/\/embed\/([\w.-]+)/.exec(url)?.[1]
 const {result}=await (await fetch('https://archive.org/metadata/'+name+'/files',{timeout:8})).json()
 const files=(result||[]).filter(file=>/\.mp4$/i.test(file.name))
 return files.length===1?{url:'https://archive.org/download/'+name+'/'+encodeURIComponent(files[0].name),type:'mp4',quality:'auto',subtitles:[]}:null
}

class Provider{
 async search({query,dub,media}){
  const season=seasonOf(media),year=media.startDate?.year
  const {data}=await get('animes?search='+encodeURIComponent(unseason(query).replace(/\s*\(\d{4}\)$/,'').replace(/×/g,' x ').replace(/’/g,"'")))
  const wanted=[media.romajiTitle,media.englishTitle].filter(Boolean).map(title=>plain(unseason(title)))
  const hits=[]
  for(const item of data||[]){
   if(item.isPrivate||/live action/i.test(item.type)||/^dub/i.test(item.subType)!==!!dub){continue}
   if(/movie|film/i.test(item.type)!==(media.format==='MOVIE')&&media.episodeCount!==1){continue}
   const first=Number(/\d{4}/.exec(item.releaseYear)?.[0]),id=JSON.stringify([item.slug,season,media.episodeCount||0]),names=titles(item)
   if(season>1){
    if(first<year&&names.some(name=>wanted.includes(plain(name)))){hits.push({id,title:media.romajiTitle||media.englishTitle,subOrDub:dub?'dub':'sub'})}
    continue
   }
   if(year&&first&&Math.abs(first-year)>1){continue}
   for(const title of names){hits.push({id,title,subOrDub:dub?'dub':'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const [slug,season,count]=JSON.parse(id),res=await get('animes/'+slug),show=res.data||res,range=season===1&&show.episodes.length===count?[1,Infinity]:seasonRange(show,season)
  if(!range){return []}
  const found=new Map()
  for(const ep of show.episodes){
   const n=ep.episode_number
   if(!ep.is_private&&n>=range[0]&&n<=range[1]&&!found.has(n)){found.set(n,{number:n-range[0]+1,id:String(ep.id)})}
  }
  return [...found.values()]
 }
 async findEpisodeServer(episode,server){
  const {servers}=await get('episodes/'+episode.id)
  const links=(servers||[]).map(item=>item.embed_url).filter(url=>/^https:\/\//.test(url||''))
  const file=links.find(url=>/b2_download_file_by_id|\.mp4(?:\?|$)/.test(url))
  if(file){return {server,headers:{},videoSources:[{url:file,type:'mp4',quality:'auto',subtitles:[]}]}}
  for(const url of links){
   const open=/^https:\/\/ok\.ru\/videoembed\/\d+/.test(url)?okru:/^https:\/\/archive\.org\/embed\//.test(url)?archive:null
   if(!open){continue}
   try{
    const source=await open(url)
    if(source){return {server,headers:{'User-Agent':browserAgent},videoSources:[source]}}
   }catch{}
  }
  return firstOpen(links,'https://animebalkan.org/',server)
 }
}
