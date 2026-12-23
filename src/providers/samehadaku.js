// Japanese audio with Indonesian subtitles burned in. Own adapter, no third-party code.
const site='https://v1.samehadaku.si'
const agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36'

async function page(url){
 const res=await fetch(url,{timeout:7,headers:{'User-Agent':agent,Referer:site+'/'}})
 if(!res.ok){throw new Error('Samehadaku HTTP '+res.status)}
 return res.text()
}
function plain(text){
 return text.replace(/&#8211;|&ndash;/g,'-').replace(/&#8217;|&#0?39;/g,"'").replace(/&amp;/g,'&').trim()
}
class Provider{
 async search({query,dub}){
  if(dub){return []}
  const html=await page(site+'/daftar-anime-2/?title='+encodeURIComponent(query)+'&order=title')
  const hits=new Map()
  for(const m of html.matchAll(/href="https:\/\/v1\.samehadaku\.si\/anime\/([\w-]+)\/"[^>]*title="([^"]*)"/g)){
   hits.set(m[1],{id:m[1],title:plain(m[2]),subOrDub:'sub'})
  }
  return [...hits.values()]
 }
 async findEpisodes(id){
  const html=await page(site+'/anime/'+id+'/')
  const episodes=new Map()
  // The visible number has to match the link, other shows are linked on the page too.
  for(const m of html.matchAll(/href="(https:\/\/v1\.samehadaku\.si\/[\w-]*episode-(\d+)[\w-]*\/)"[^>]*>\s*(\d+)\s*<\/a>/g)){
   const number=Number(m[2])
   if(number===Number(m[3])&&!episodes.has(number)){episodes.set(number,{id:m[1],number})}
  }
  return [...episodes.values()]
 }
 async findEpisodeServer(episode,server){
  const html=await page(episode.id)
  const embeds=[...html.matchAll(/data-embed="([^"]+)"/g)].map(m=>/src=&quot;(.*?)&quot;/.exec(m[1])?.[1]||'')
  const videoSources=[]
  const add=(url,quality)=>videoSources.push({url,type:'mp4',quality,subtitles:[]})
  for(const url of embeds.filter(x=>/^https:\/\/s0\.wibufile\.com\/.+\.mp4$/.test(x))){
   add(url,/FULLHD|1080p/i.test(url)?'1080p':/MP4HD|720p/i.test(url)?'720p':'480p')
  }
  const blogger=embeds.find(x=>x.startsWith('https://www.blogger.com/video.g?token='))
  if(blogger&&!videoSources.length){
   for(const m of (await page(blogger)).matchAll(/&quot;(https:[^&]+)&quot;,\[(\d+)\]/g)){
    add(JSON.parse('"'+m[1]+'"'),m[2]==='22'?'720p':'360p')
   }
  }
  const drives=embeds.flatMap(x=>/^https:\/\/pixeldrain\.com\/u\/(\w+)/.exec(x)?.[1]||[])
  if(drives.length&&!videoSources.length){add('https://pixeldrain.com/api/file/'+drives.at(-1),'auto')}
  videoSources.sort((a,b)=>Number.parseInt(b.quality,10)-Number.parseInt(a.quality,10))
  if(!videoSources.length){throw new Error('Samehadaku has no open stream')}
  return {server,headers:{'User-Agent':agent},videoSources}
 }
}
