// Russian voice-over from AniLibria's public API. Own adapter, no third-party code.
class Provider{
 constructor(){this.api='https://anilibria.top/api/v1/'}
 async get(path){
  const res=await fetch(this.api+path,{timeout:6})
  if(!res.ok){throw new Error('AniLibria HTTP '+res.status)}
  return res.json()
 }
 async search({query,dub,media}){
  if(!dub){return []}
  const found=await this.get('app/search/releases?query='+encodeURIComponent(query))
  const hits=[]
  for(const item of found||[]){
   if(item.is_blocked_by_geo||item.is_blocked_by_copyrights){continue}
   // The MyAnimeList number names the exact season, titles do not.
   const mal=item.mal?.id
   if(media.idMal&&mal&&mal!==media.idMal){continue}
   const exact=media.idMal&&mal===media.idMal
   hits.push({id:String(item.id),title:exact?media.romajiTitle:item.name?.english||'',subOrDub:'dub'})
  }
  return hits
 }
 async findEpisodes(id){
  const release=await this.get('anime/releases/'+encodeURIComponent(id))
  return (release.episodes||[]).map(ep=>({number:ep.ordinal,id:JSON.stringify([id,ep.id])}))
 }
 async findEpisodeServer(episode,server){
  const [id,wanted]=JSON.parse(episode.id)
  // Stream links are signed and expire, so they are read fresh every time.
  const release=await this.get('anime/releases/'+encodeURIComponent(id))
  const ep=(release.episodes||[]).find(x=>x.id===wanted)
  const height=[1080,720,480].find(h=>ep?.['hls_'+h])
  if(!height){throw new Error('AniLibria has no stream')}
  return {server,headers:{},videoSources:[{url:ep['hls_'+height],type:'m3u8',quality:height+'p',subtitles:[]}]}
 }
}
