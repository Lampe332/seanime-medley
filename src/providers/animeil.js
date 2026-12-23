// Japanese audio with Hebrew subtitles burned in. Reads the public Stremio addon of AnimeIL-TV. Own adapter.
const addon='https://addon.animeil.qzz.io'

async function read(path){
 const res=await fetch(addon+path,{timeout:9,headers:{Accept:'application/json'}})
 if(!res.ok){throw new Error('AnimeIL HTTP '+res.status)}
 return res.json()
}
// Splits a title into name and season, 0 means that the title names no season.
function split(title){
 let season=0
 const name=title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\(tv\)/g,'')
  .replace(/\b(?:season\s*(\d+)|s(\d+)|(\d+)(?:st|nd|rd|th)\s+season)\b/g,(all,a,b,c)=>{season=Number(a||b||c);return ' '})
  .replace(/\s(ii|iii|iv)\s*$/,(all,roman)=>{season={ii:2,iii:3,iv:4}[roman];return ' '})
 return {name:name.replace(/[^a-z0-9]+/g,''),season}
}
// Episode ids by season. A season with a gap is dropped, its numbers would be wrong.
function seasons(videos){
 const all=new Map()
 for(const v of videos||[]){
  if(v.season>0&&v.episode>0){
   if(!all.has(v.season)){all.set(v.season,new Map())}
   all.get(v.season).set(v.episode,v.id)
  }
 }
 for(const [season,list] of all){
  if(!list.has(1)||Math.max(...list.keys())!==list.size){all.delete(season)}
 }
 return all
}
// The addon counts seasons like IMDb. Finds the first and last season that hold exactly the wanted episodes.
function range(all,season,media){
 const want=media?.episodeCount||0
 let sum=0
 for(let last=season||1;all.has(last);last++){
  sum+=all.get(last).size
  if(sum===want){return [season||1,last]}
  if(want&&sum>want){return null}
 }
 return sum&&media?.status==='RELEASING'?[season||1,Math.max(...all.keys())]:null
}
class Provider{
 async catalogue(type){
  const id=type==='movie'?'AnimeIL-TV%20Movies':'AnimeIL-TV%20Series'
  const {metas}=await read('/catalog/'+type+'/'+id+'.json')
  return (metas||[]).map(x=>({id:x.id,...split(x.name.split('//').pop())})).filter(x=>x.name&&/^tt\d+$/.test(x.id))
 }
 async search({query,dub,media}){
  if(dub){return []}
  const type=media?.format==='MOVIE'?'movie':'series'
  const wanted=[media?.romajiTitle,media?.englishTitle,...(media?.synonyms||[]),query].filter(Boolean).map(split).filter(x=>x.name)
  const season=Math.max(0,...wanted.map(x=>x.season))
  const title=media?.romajiTitle||query
  this.shows=this.shows||{}
  const shows=this.shows[type]=this.shows[type]||await this.catalogue(type)
  const exact=shows.filter(s=>wanted.some(x=>x.name===s.name))
  if(type==='movie'){return exact.map(s=>({id:s.id+'|movie',title,subOrDub:'sub'}))}
  // Arcs such as "Demon Slayer: Kimetsu no Yaiba Entertainment District Arc" start with the name of the show.
  const arcs=exact.length?[]:shows.filter(s=>s.name.length>5&&wanted.some(x=>x.name.startsWith(s.name)))
  const hits=[]
  for(const show of [...exact,...arcs].slice(0,3)){
   const {meta}=await read('/meta/series/'+show.id+'.json')
   const all=seasons(meta?.videos)
   let found=null
   if(exact.length||season){found=range(all,season,media)}
   else{
    const same=[...all].filter(([number,list])=>number>1&&list.size===media?.episodeCount)
    if(same.length===1){found=[same[0][0],same[0][0]]}
   }
   if(found){hits.push({id:show.id+'|'+found.join('|'),title,subOrDub:'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const [show,first,last]=id.split('|')
  if(first==='movie'){return [{id:'movie/'+show,number:1}]}
  const all=seasons((await read('/meta/series/'+show+'.json')).meta?.videos)
  const episodes=[]
  for(let season=Number(first);season<=Number(last);season++){
   const list=all.get(season)||new Map()
   for(let n=1;n<=list.size;n++){episodes.push({id:'series/'+list.get(n),number:episodes.length+1})}
  }
  return episodes
 }
 async findEpisodeServer(episode,server){
  const {streams}=await read('/stream/'+episode.id.replace(/:/g,'%3A')+'.json')
  // The listed subtitle files only say that the text is part of the picture.
  // The server anilser4 refuses every visitor with a Cloudflare block and is left out.
  const videoSources=(streams||[]).filter(x=>/^https:\/\/(?!anilser4\.)\S+\.(?:m3u8|mp4)(?:\?|$)/.test(x.url||''))
   .map(x=>({url:x.url,type:/\.mp4/.test(x.url)?'mp4':'m3u8',quality:'auto',subtitles:[]}))
  if(!videoSources.length){throw new Error('AnimeIL has no open stream')}
  return {server,headers:{},videoSources}
 }
}
