// Italian dub and Italian subtitles burned in from animeworld.ac, direct MP4 files. Own adapter.
const site='https://www.animeworld.ac/'

const plain=text=>text.replace(/&#x27;|&#0?39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').trim()
// The site writes "Name 2" where AniList has "Name 2nd Season" or "Name Season 2".
const season=/\s+(?:season (\d+)|(\d+)(?:st|nd|rd|th) season)$/i
function titles(title){
 const m=/^(.+?) ([2-9])$/.exec(title)
 return m?[title,m[1]+' Season '+m[2],m[1]+' '+m[2]+({2:'nd',3:'rd'}[m[2]]||'th')+' Season']:[title]
}
class Provider{
 async search({query,dub}){
  const words=query.replace(season,' $1$2').trim()
  const html=await (await openPage(site+'search?keyword='+encodeURIComponent(words),site)).text(),hits=[]
  for(const m of html.matchAll(/<a href="(\/play\/[^"]+)" data-jtitle="([^"]*)" class="name">([^<]*)</g)){
   const mark=/\s*\(ITA\)/i
   if((mark.test(m[2])||mark.test(m[3]))!==!!dub){continue}
   for(const title of new Set([m[2],m[3]].flatMap(name=>titles(plain(name).replace(mark,''))))){hits.push({id:m[1],title,subOrDub:dub?'dub':'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const html=await (await openPage(site.slice(0,-1)+id,site)).text(),found=new Map()
  for(const m of html.matchAll(/data-id="([^"]+)" data-episode-num="(\d+)"/g)){
   if(!found.has(Number(m[2]))){found.set(Number(m[2]),m[1])}
  }
  return [...found].map(([number,key])=>({number,id:key}))
 }
 async findEpisodeServer(episode,server){
  const file=(await (await openPage(site+'api/episode/info?id='+episode.id,site)).json()).grabber
  if(!/^https:\/\/[^?]+\.mp4/.test(file||'')){throw new Error('AnimeWorld has no open file')}
  await probeMedia(file,{Referer:site})
  return {server,headers:{Referer:site},videoSources:[{url:file,type:'mp4',quality:'auto',subtitles:[]}]}
 }
}
