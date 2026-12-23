// Japanese audio with Spanish subtitles burned in from tioanime.com. Own adapter.
const site='https://tioanime.com/'

const plain=text=>text.replace(/&#0?39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').trim()
class Provider{
 async search({query,dub}){
  if(dub){return []}
  const html=await (await openPage(site+'directorio?q='+encodeURIComponent(query),site)).text(),hits=[]
  for(const m of html.matchAll(/<article class="anime">\s*<a href="\/anime\/([^"]+)">[\s\S]*?<h3 class="title">([^<]+)</g)){
   // Spanish dubs are separate entries named "Latino" or "Castellano".
   if(!/latino|castellano/i.test(m[2]+m[1])){hits.push({id:m[1],title:plain(m[2]),subOrDub:'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const html=await (await openPage(site+'anime/'+id,site)).text()
  const list=/var episodes\s*=\s*\[([\d,\s]*)\]/.exec(html)?.[1].split(',').map(Number).filter(Boolean)||[]
  return [...new Set(list)].map(number=>({number,id:site+'ver/'+id+'-'+number}))
 }
 async findEpisodeServer(episode,server){
  const html=await (await openPage(episode.id,site)).text()
  const list=JSON.parse(/var videos\s*=\s*(\[\[.*?\]\]);/.exec(html)?.[1]||'[]')
  return firstOpen(list.map(item=>item[1]),site,server)
 }
}
