// Japanese and English videos from animex.one. Own adapter. The site lists AniList numbers, so titles
// need no guessing. Only the server that the site plays without a signed address is used.
const site='https://animex.one/',store='https://pp.animex.one/rest/api/',open='nero'

async function read(address,timeout=9){
 const res=await fetch(address,{timeout,headers:{Referer:site,'User-Agent':browserAgent}})
 if(res.status===404){return null}
 if(!res.ok){throw new Error('AnimeX HTTP '+res.status)}
 return res.json()
}
// Page data is a flat list in which objects and lists point to other places.
function showIn(page,number){
 for(const node of page?.nodes||[]){
  const data=node?.data||[],show=data.find(entry=>entry&&data[entry.anilistId]===number&&typeof data[entry.id]==='string')
  if(show){return {id:data[show.id],servers:mode=>(data[data[show.servers]?.[mode+'Providers']]||[]).map(place=>data[data[place].id])}}
 }
 return null
}
async function lookup(number,mode){
 try{
  const show=showIn(await read('https://plyr.animex.one/e/'+number+'/1/__data.json?lang='+mode,4),number)
  return show&&{id:show.id,servers:show.servers(mode)}
 }catch(error){
  // The player pages are down at times. The page of the show knows the name as well.
  if(/HTTP 429/.test(error.message)){throw error}
  const show=showIn(await read(site+'anime/x-'+number+'/__data.json'),number)
  const list=show&&await read(store+'servers?id='+encodeURIComponent(show.id)+'&epNum=1')
  return show&&{id:show.id,servers:(list?.[mode+'Providers']||[]).map(entry=>entry.id)}
 }
}

class Provider{
 async search({dub,media}){
  const mode=dub?'dub':'sub',show=await lookup(media.id,mode)
  if(!show?.servers.includes(open)){return []}
  return [{id:[show.id,mode,media.episodeCount].join('/'),title:media.romajiTitle,subOrDub:mode}]
 }
 async findEpisodes(id){
  const [show,mode,count]=id.split('/'),list=await read(store+'episodes?id='+encodeURIComponent(show))||[]
  // Season 3 of Attack on Titan also lists part 2, which has an entry of its own.
  return list.filter(entry=>entry[mode==='dub'?'hasDub':'hasSub']&&entry.number>0&&!(count>0&&entry.number>count))
   .map(({number})=>({number,id:show+'/'+mode+'/'+number}))
 }
 async findEpisodeServer(episode,server){
  const [show,mode,number]=episode.id.split('/')
  const data=await read(store+'sources?id='+encodeURIComponent(show)+'&epNum='+number+'&type='+mode+'&providerId='+open)
  const source=(data?.sources||[]).find(entry=>/^https:/.test(entry.url||'')&&/mpegurl/i.test(entry.type||''))
  if(!source){throw new Error('AnimeX has no open video')}
  const subtitles=(data.tracks||[]).filter(track=>track.url&&track.label&&!/thumbnail/i.test(track.kind+track.url)).map((track,i)=>({
   id:String(i),url:track.url,language:track.label,isDefault:false
  }))
  return {server,headers:{Referer:data.headers?.Referer||site},videoSources:[{url:source.url,type:'m3u8',quality:'auto',subtitles}]}
 }
}
