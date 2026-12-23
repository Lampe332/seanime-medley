// Japanese audio with Polish subtitles burned in, from Docchi's public API. Own adapter.
const api='https://api.docchi.pl/v1/'

async function get(path){
 const res=await fetch(api+path,{timeout:9})
 if(!res.ok){throw new Error('Docchi HTTP '+res.status)}
 return res.json()
}
// The whole catalogue is one list. Only number and address are kept, for six hours.
async function catalogue(){
 const key='klangspur:docchi',store=typeof $store==='undefined'?null:$store
 const entry=store?.get(key)
 if(entry&&entry.until>Date.now()){return JSON.parse(entry.data)}
 const map={}
 for(const item of await get('series/list')){map[item.mal_id]=item.slug}
 store?.set(key,{until:Date.now()+21_600_000,data:JSON.stringify(map)})
 return map
}
class Provider{
 async search({dub,media}){
  if(dub||!media.idMal){return []}
  const slug=(await catalogue())[media.idMal]
  return slug?[{id:slug,title:media.romajiTitle,subOrDub:'sub'}]:[]
 }
 async findEpisodes(id){
  const list=await get('episodes/count/'+id)
  return [...new Set(list.map(ep=>Number(ep.anime_episode_number)))].map(number=>({number,id:JSON.stringify([id,number])}))
 }
 async findEpisodeServer(episode,server){
  const [slug,number]=JSON.parse(episode.id)
  const list=await get('episodes/find/'+slug+'/'+number)
  return firstOpen(list.map(item=>item.player),'https://docchi.pl/',server)
 }
}
