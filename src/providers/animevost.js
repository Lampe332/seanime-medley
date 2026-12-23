// Russian voice-over from AnimeVost's public API. Own adapter, no third-party code.
class Provider{
 async post(path,body){
  const res=await fetch('https://api.animevost.org/v1/'+path,{method:'POST',timeout:6,headers:{'Content-Type':'application/x-www-form-urlencoded'},body})
  if(!res.ok){throw new Error('AnimeVost HTTP '+res.status)}
  return res.json()
 }
 async search({query,dub,media}){
  if(!dub){return []}
  const {data}=await this.post('search','name='+encodeURIComponent(query))
  const hits=[]
  for(const item of data||[]){
   // "Russian name / Original name [1-28 из 28]"
   const title=/\/\s*([^/]+?)\s*\[/.exec(item.title)?.[1]
   const year=Number(item.year)
   if(!title||(year&&media.startDate?.year&&Math.abs(year-media.startDate.year)>1)){continue}
   hits.push({id:String(item.id),title,subOrDub:'dub'})
  }
  return hits
 }
 async findEpisodes(id){
  const list=await this.post('playlist','id='+encodeURIComponent(id))
  return list.map(item=>({
   number:Number(/^\d+/.exec(item.name)?.[0])||(list.length===1?1:0),
   id:JSON.stringify([item.hd,item.std])
  }))
 }
 async findEpisodeServer(episode,server){
  const [hd,std]=JSON.parse(episode.id)
  const videoSources=[[hd,'720p'],[std,'480p']].flatMap(([url,quality])=>url?[{url:url.replace(/^http:/,'https:'),type:'mp4',quality,subtitles:[]}]:[])
  return {server,headers:{},videoSources}
 }
}
