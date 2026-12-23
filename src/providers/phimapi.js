// Vietnamese dub and Vietnamese subtitles (burned in) from KKPhim's public JSON API. Own adapter.
const api='https://phimapi.com/'
const spokenVi=/lồng tiếng|thuyết minh/i

async function get(url){
 const res=await fetch(url,{timeout:8})
 if(!res.ok){throw new Error('PhimAPI HTTP '+res.status)}
 return res.json()
}
// Database number and season of this AniList entry. It fits even when the names differ.
async function numbers(id){
 try{
  const {mappings,episodes}=await get('https://api.ani.zip/mappings?anilist_id='+id)
  return {tmdb:String(mappings.themoviedb_id||''),season:episodes?.[1]?.seasonNumber}
 }catch{return {}}
}
// "Name (Season 2)", "Name, Other name (2009)". Later seasons sometimes only carry the number in the data.
function titles(item){
 const plain=String(item.origin_name||'').replace(/\s*\(\d{4}\)/g,''),season=item.tmdb?.season
 const list=[plain,...plain.split(', ')]
 if(season>1&&!/season/i.test(plain)){list.unshift(plain+' Season '+season)}
 return list
}
class Provider{
 async search({query,dub,media}){
  const name=query.replace(/\s+(?:season \d+|\d+(?:st|nd|rd|th) season).*$|\s*\(\d{4}\)$/i,'')
  const [{data},known]=await Promise.all([get(api+'v1/api/tim-kiem?limit=30&keyword='+encodeURIComponent(name)),numbers(media.id)])
  const hits=[]
  for(const item of data?.items||[]){
   // Other shows of the same name, live action included, differ in the year.
   if(media.startDate?.year&&Math.abs(item.year-media.startDate.year)>1){continue}
   if((item.type==='single')!==(media.format==='MOVIE')&&media.episodeCount!==1){continue}
   if(dub&&!spokenVi.test(item.lang)){continue}
   const id=JSON.stringify([item.slug,!!dub]),same=known.tmdb&&known.season&&String(item.tmdb?.id)===known.tmdb&&item.tmdb.season===known.season
   for(const title of same?[media.romajiTitle]:titles(item)){hits.push({id,title,subOrDub:dub?'dub':'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const [slug,dub]=JSON.parse(id),{episodes}=await get(api+'phim/'+slug)
  const list=(episodes||[]).find(server=>(dub?spokenVi:/vietsub/i).test(server.server_name))?.server_data||[]
  // Extra entries such as "Tập 590.5" or "Tập 12-13" are not episodes of their own.
  return list.flatMap(item=>{
   const number=/^full$/i.test(item.name)?1:Number(/^\D*(\d+)$/.exec(item.name)?.[1])
   return number&&item.link_m3u8?[{number,id:item.link_m3u8}]:[]
  })
 }
 async findEpisodeServer(episode,server){
  return {server,headers:{},videoSources:[{url:episode.id,type:'m3u8',quality:'auto',subtitles:[]}]}
 }
}
