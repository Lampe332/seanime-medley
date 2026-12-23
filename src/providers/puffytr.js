// Japanese audio with Turkish subtitles burned in. Own adapter, no third-party code.
const site='https://puffytr.com/'

async function ajax(url){
 const res=await fetch(url,{timeout:7,headers:{'User-Agent':browserAgent,Referer:site,'X-Requested-With':'XMLHttpRequest',Accept:'application/json'}})
 if(!res.ok){throw new Error('PuffyTR HTTP '+res.status)}
 return res.json()
}
// The player address forwards to the host. Only the target is needed here.
async function target(id){
 const res=await fetch(site+'player/'+id,{timeout:7,redirect:'manual',headers:{'User-Agent':browserAgent,Referer:site}})
 return res.headers?.Location||res.headers?.location||''
}
class Provider{
 async search({query,dub}){
  if(dub){return []}
  const html=await (await openPage(site+'arama?q='+encodeURIComponent(query),site)).text(),hits=[]
  for(const m of html.matchAll(/class="v3-catalog-poster" href="https:\/\/puffytr\.com\/([\w-]+)" aria-label="([^"]+) anime detayları"/g)){
   hits.push({id:m[1],title:m[2].replaceAll('&#039;',"'").replaceAll('&amp;','&'),subOrDub:'sub'})
  }
  return hits
 }
 async findEpisodes(id){
  const html=await (await openPage(site+id,site)).text(),found=new Map()
  for(const m of html.matchAll(/https:\/\/puffytr\.com\/([\w-]+?)-(\d+)-bolum[\w-]*/g)){
   if(m[1]===id&&!found.has(Number(m[2]))){found.set(Number(m[2]),m[0])}
  }
  return [...found].map(([number,url])=>({number,id:url}))
 }
 async findEpisodeServer(episode,server){
  const html=await (await openPage(episode.id,site)).text()
  const teams=[...html.matchAll(/data-sources="(https:\/\/puffytr\.com\/bolum\/\d+\/cevirmen\/\d+)"/g)].map(m=>m[1])
  const lists=await Promise.all(teams.slice(0,6).map(team=>ajax(team).catch(()=>({}))))
  const order=['sendvid','yourupload','mp4upload','vidmoly','uqload','voe']
  const rank=video=>order.indexOf(video.name.trim().toLowerCase())
  const videos=lists.flatMap(list=>list.videos||[]).filter(video=>rank(video)>=0).sort((a,b)=>rank(a)-rank(b)).slice(0,12)
  const links=await Promise.all(videos.map(video=>target(video.id).catch(()=>'')))
  return firstOpen(links,site,server)
 }
}
