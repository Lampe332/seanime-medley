// Japanese audio with Indonesian subtitles burned in. Reads oploverz.xin with its Blogger and Filedon videos. Own adapter.
const site='https://oploverz.xin'
const agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36'

async function page(url){
 const res=await fetch(url,{timeout:9,headers:{'User-Agent':agent}})
 if(!res.ok){throw new Error('Oploverz HTTP '+res.status)}
 return res.text()
}
function plain(text){
 return text.replace(/&#0?39;|&#x27;|&#8217;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').trim()
}
// Splits a title into name and season, "S2", "Season 2" and "2nd Season" are the same.
// arc: the season is followed by its own name, as in "S3: Tenjiku-hen".
function split(title){
 let season=1
 const arc=/\bS\d+:\s*\S/.test(title)
 const name=title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\(tv\)/g,'')
  .replace(/\b(?:season\s*(\d+)|s(\d+)|(\d+)(?:st|nd|rd|th)\s+season)\b/g,(all,a,b,c)=>{season=Number(a||b||c);return ' '})
  .replace(/\s(ii|iii|iv)\s*$/,(all,roman)=>{season={ii:2,iii:3,iv:4}[roman];return ' '})
 return {name:name.replace(/[^a-z0-9]+/g,''),season,arc}
}
class Provider{
 async catalogue(){
  if(!this.shows){
   const html=await page(site+'/series')
   this.shows=[...html.matchAll(/<a href="\/series\/([\w-]+)"[^>]*>([^<]+)<\/a>/g)].map(m=>({id:m[1],...split(plain(m[2]))}))
  }
  return this.shows
 }
 async search({query,dub,media}){
  if(dub){return []}
  const names=[media?.romajiTitle,media?.englishTitle,...(media?.synonyms||[]),query].filter(Boolean)
  const wanted=names.map(split).filter(x=>x.name)
  const hits=new Map()
  for(const show of await this.catalogue()){
   if(wanted.some(x=>x.name===show.name&&(x.season===show.season||(show.arc&&x.season===1)))){hits.set(show.id,{id:show.id,title:media?.romajiTitle||query,subOrDub:'sub'})}
  }
  return [...hits.values()]
 }
 async findEpisodes(id){
  const html=await page(site+'/series/'+id)
  const episodes=new Map()
  for(const m of html.matchAll(/\bepisodeNumber:"(\d+)"/g)){
   const number=Number(m[1])
   episodes.set(number,{id:site+'/series/'+id+'/episode/'+m[1],number})
  }
  return [...episodes.values()].sort((a,b)=>a.number-b.number)
 }
 async findEpisodeServer(episode,server){
  const html=await page(episode.id)
  const embeds=/streamUrl:\[([^\]]*)\]/.exec(html)?.[1]||''
  const videoSources=[]
  for(const [,blogger] of embeds.matchAll(/url:"(https:\/\/(?:www|draft)\.blogger\.com\/video\.g\?token=[^"]+)"/g)){
   for(const m of (await page(blogger)).matchAll(/&quot;(https:[^&]+)&quot;,\[(\d+)\]/g)){
    videoSources.push({url:JSON.parse('"'+m[1]+'"'),type:'mp4',quality:{37:'1080p',22:'720p'}[m[2]]||'360p',subtitles:[]})
   }
   if(videoSources.length){break}
  }
  const filedon=/url:"(https:\/\/filedon\.co\/embed\/\w+)"/.exec(embeds)?.[1]
  if(filedon&&!videoSources.length){
   const link=/&quot;url&quot;:&quot;(https:[^&]+\.mp4\?.*?)&quot;/.exec(await page(filedon))?.[1]
   if(link){videoSources.push({url:plain(link).replace(/\\\//g,'/'),type:'mp4',quality:'auto',subtitles:[]})}
  }
  videoSources.sort((a,b)=>Number.parseInt(b.quality,10)-Number.parseInt(a.quality,10))
  if(!videoSources.length){throw new Error('Oploverz has no open stream')}
  return {server,headers:{'User-Agent':agent},videoSources}
 }
}
