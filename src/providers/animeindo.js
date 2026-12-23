// Indonesian subtitles (burned in) from anime-indo.lol. Own adapter.
const site='https://anime-indo.lol'
const plain=text=>text.replace(/&#0?39;|&#821[67];/g,"'").replace(/&#8211;/g,'-').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
const page=url=>openPage(url,site+'/').then(res=>res.text())

// The site's own player names a playlist with up to 1080p in its page.
async function own(link){
 const file=/"(https:\/\/hls\.xtwap\.top\/[^"]+\.m3u8)"/.exec(await page(link))?.[1]
 if(!file){throw new Error('No open playlist')}
 const found=give(file,'m3u8','auto','https://play.xtwap.top/'),list=await publicRequest(file,{headers:found.headers,timeout:5})
 if(!list.ok||!(await list.text()).includes('#EXTM3U')){throw new Error('Dead playlist')}
 return found
}
class Provider{
 async search({query,dub}){
  if(dub){return []}
  const words=query.replace(/[^A-Za-z0-9]+/g,' ').trim()
  const html=await page(site+'/search/'+encodeURIComponent(words).replace(/%20/g,'+')+'/')
  return [...html.matchAll(/<a href="(\/anime\/[^"]+)">([^<]+)</g)].filter(m=>!/live.action/i.test(m[1])).map(m=>({id:m[1],title:plain(m[2]),subOrDub:'sub'}))
 }
 async findEpisodes(id){
  const html=await page(site+id),list=new Map()
  for(const m of html.matchAll(/<a href="(\/[^"\/]+\/)"[^>]*>\s*(?:Ep(?:isode)?\.?\s*)?(\d+)\s*(?:END)?\s*</gi)){
   if(!list.has(Number(m[2]))){list.set(Number(m[2]),m[1])}
  }
  return [...list].map(([number,url])=>({number,id:url})).sort((a,b)=>a.number-b.number)
 }
 async findEpisodeServer(episode,server){
  const html=await page(site+episode.id)
  const links=[...html.matchAll(/data-video="([^"]+)"/g)].map(m=>/https:\/\/www\.yourupload\.com\/embed\/\w+/.exec(m[1])?.[0]||m[1])
  for(const link of links.filter(x=>/^https:\/\/play\.xtwap\.top\/(?:cepat2|hls)\.php\?/.test(x))){
   try{return {...await own(link.replaceAll('&amp;','&')),server}}catch{}
  }
  try{return await firstOpen(links,site+'/',server)}
  catch(error){
   // Last resort: the plain 360p file behind the site's B-TUBE button.
   const tube=links.find(x=>/^https:\/\/play\.xtwap\.top\/btube3\.php\?/.test(x))
   const file=tube&&/<source src="(https:\/\/[^"\/]+\.googlevideo\.com\/[^"]+)"/.exec(await page(tube))?.[1]
   if(!file){throw error}
   const found=give(file.replaceAll('&amp;','&'),'mp4','360p','https://play.xtwap.top/')
   await probeMedia(file,found.headers)
   return {...found,server}
  }
 }
}
