// Videos with several audio tracks and subtitles from anizone.to. Own adapter. The videos use plain
// HLS encryption: the playlist names the key and the player fetches it like any other file.
const site='https://anizone.to/'

async function page(path){
 const res=await fetch(site+path,{timeout:8,headers:{'User-Agent':browserAgent}})
 if(!res.ok){throw new Error('AniZone HTTP '+res.status)}
 return res.text()
}
// The pages carry their data as an escaped JSON string inside JSON.parse('...').
function data(html,before){
 const at=html.indexOf(before+"JSON.parse('")
 if(at<0){return null}
 const from=at+before.length+12
 return JSON.parse(JSON.parse('"'+html.slice(from,html.indexOf("')",from))+'"'))
}
const plain=text=>String(text||'').toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]/g,'')
const unseason=text=>String(text||'').replace(/[\s:,-]+(?:(?:season|part|cour) \d+|\d+(?:st|nd|rd|th) (?:season|part|cour)).*$/i,'')
const unyear=text=>String(text||'').replace(/\s*\(\d{4}\)$/,'')

class Provider{
 async search({query,dub,media}){
  const full=unyear(unseason(query)).replace(/×/g,' x ').replace(/[’']/g,'`'),short=full.split(':')[0].trim()
  const ask=async text=>{
   const html=await page('anime?search='+encodeURIComponent(text))
   return {list:data(html,'items: ')||[],more:/hasMore: true/.test(html)}
  }
  let found=await ask(short.length>3?short:full)
  if(found.more&&short!==full){found=await ask(full)}
  const hits=[],year=media.startDate?.year
  const bases=[media.romajiTitle,media.englishTitle].filter(Boolean).map(title=>plain(unyear(unseason(title))))
  for(const item of found.list){
   if(year&&item.start_year&&Math.abs(item.start_year-year)>1){continue}
   if((item.type==='Movie')!==(media.format==='MOVIE')&&media.episodeCount!==1){continue}
   const id=JSON.stringify([item.slug,item.episode_count||0]),titles=[item.main_title,...Object.values(item.title_list||{})]
   for(const title of new Set(titles)){
    hits.push({id,title,subOrDub:dub?'dub':'sub'})
    if(/ x /.test(title)){hits.push({id,title:title.replace(/ x /g,'×'),subOrDub:dub?'dub':'sub'})}
   }
   // Later seasons are called "Name (2026)" here and "Name 2nd Season" on AniList.
   const dated=titles.some(title=>/\(\d{4}\)$/.test(title)&&bases.includes(plain(unyear(title))))
   if(dated&&item.start_year===year){hits.push({id,title:media.romajiTitle||media.englishTitle,subOrDub:dub?'dub':'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const [slug,count]=JSON.parse(id),html=await page('anime/'+slug)
  const list=(data(html,'items: ')||[]).filter(item=>/^\d+$/.test(item.slug)&&item.videos_count>0).map(item=>Number(item.slug))
  const episodes=list.map(number=>({number,id:'anime/'+slug+'/'+number}))
  // Only 24 are listed at once. The addresses are plain numbers, the catalogue knows the total.
  // For running shows that total includes episodes the site does not have.
  if(/hasMore: true/.test(html)){for(let n=Math.max(0,...list)+1;n<=count;n++){episodes.push({number:n,id:'anime/'+slug+'/'+n,guessed:true})}}
  return episodes
 }
 async findEpisodeServer(episode,server){
  const player=data(await page(episode.id),'vidstackPlayer(')
  const subtitles=(player?.subtitles||[]).filter(track=>track.file&&track.language).map((track,i)=>({
   id:String(i),url:track.file,isDefault:false,
   language:track.language+' ('+track.title+(track.forced==='yes'?' Forced':'')+')'
  }))
  return {server,headers:{Referer:site},videoSources:[{url:player?.src||'',type:'m3u8',quality:'auto',subtitles}]}
 }
}
