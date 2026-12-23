// Arabic dubs from stardima.com. Own adapter.
const site='https://www.stardima.com/',player='https://v2.hyperwatching.com/'

async function ask(url,referer=site){
 const res=await publicRequest(url,{timeout:7,headers:{'User-Agent':browserAgent,Referer:referer,Accept:'application/json','X-Requested-With':'XMLHttpRequest'}})
 if(!res.ok){throw new Error('StarDima HTTP '+res.status)}
 return res.json()
}
function key(text){return String(text||'').normalize('NFKC').toLowerCase().replace(/×/g,'x').replace(/\s*\(\d{4}\)$/,'').replace(/[^a-z0-9]+/g,'')}
// "X Season 2" and "X 2nd Season" are season 2 on the page of X.
function split(title){
 const m=/^(.+?)[\s:,-]+(?:season\s+(\d+)|(\d+)(?:st|nd|rd|th)\s+season)$/i.exec(title||'')
 return m?{title,base:m[1],season:Number(m[2]||m[3])}:{title,base:title,season:1}
}
class Provider{
 async search({query,dub,media}){
  if(!dub){return []}
  const wanted=[query,media.romajiTitle,media.englishTitle,...(media.synonyms||[])].filter(key).map(split)
  const base=split(query).base.replace(/\s*\(\d{4}\)$/,''),hits=[]
  // The site writes a real times sign, and its search needs the exact text.
  const words=[...new Set([base,base.replace(/ x /gi,' × '),base.split(/[:!?]/)[0].trim()])]
  for(const word of words){
   const list=(await ask(site+'search?query='+encodeURIComponent(word))).videos||[]
   const shows=list.filter(v=>v.is_series&&/\/tvshow\/[^/]+$/.test(v.url)&&/^مدبلج/.test(v.video_quality||''))
   const checked=await Promise.all(shows.slice(0,5).map(async show=>{
    const html=await (await openPage(show.url,site)).text()
    // Arabic name first, then the original ones.
    const names=(/property="og:title" content="([^"]*)/.exec(html)?.[1]||'').replace(/&amp;/g,'&').replace(/&#0?39;/g,"'").split('|').map(key).filter(Boolean)
    const same=wanted.find(x=>names.includes(key(x.base)))
    // A first season must also share the year, so remakes stay apart.
    if(!same||(same.season===1&&media.startDate?.year&&Number(show.year)!==media.startDate.year)){return null}
    const play=html.match(/https:\/\/www\.stardima\.com\/tvshow\/[^"\/]+\/play\/\d+/)?.[0]
    return play&&{id:JSON.stringify([play,same.season,media.episodeCount||0]),title:same.title,subOrDub:'dub'}
   }))
   hits.push(...checked.filter(Boolean))
   if(hits.length){break}
  }
  return hits
 }
 async findEpisodes(id){
  const [play,wanted,total]=JSON.parse(id),html=await (await openPage(play,site)).text()
  const seasons=new Map(),earlier=[]
  for(const m of html.matchAll(/data-season-id="(\d+)"[^>]*?data-season-number="([^"]*)"/g)){
   const number=Number(/(?:^|\bS|الموسم\s*)0*(\d+)/i.exec(m[2])?.[1])
   // The same page can also hold subtitled seasons.
   if(m[2].includes('مترجم')){continue}
   if(number&&!seasons.has(number)){seasons.set(number,m[1])}
   if(!seasons.has(wanted)&&!/ova|movie|special/i.test(m[2])){earlier.push(m[1])}
  }
  if(!seasons.has(wanted)){throw new Error('StarDima season missing')}
  const load=async season=>((await ask(site+'series/season/'+season,play)).episodes||[]).filter(e=>e.watch_url).sort((a,b)=>a.episode_number-b.episode_number)
  // Later seasons may count on from the ones before. All of those must be there to prove it.
  if(wanted>1){
   const list=await load(seasons.get(wanted)),skip=(list[0]?.episode_number||1)-1
   if(skip){
    const before=await Promise.all([...new Set(earlier)].map(load))
    if(before.reduce((sum,x)=>sum+x.length,0)!==skip){throw new Error('StarDima season numbering unclear')}
   }
   return list.map(e=>({number:e.episode_number-skip,id:e.watch_url}))
  }
  const found=[]
  // Long shows are one AniList entry but several seasons there.
  for(let season=wanted;seasons.has(season);season++){
   const before=found.length?found[found.length-1].number:0
   const list=await load(seasons.get(season))
   const shift=before&&list[0]?.episode_number<=before?before:0
   for(const e of list){found.push({number:e.episode_number+shift,id:e.watch_url})}
   if(total>0&&found.length>=total){break}
  }
  // Hunter x Hunter 1999 runs straight into its 8-part OVA there.
  return total===62&&found.length===70?found.slice(0,62):found
 }
 async findEpisodeServer(episode,server){
  const video=/hyperwatching\.com\/watch\/(\w+)/.exec(episode.id)?.[1]
  if(!video){throw new Error('StarDima has no video')}
  const html=(await (await openPage(episode.id,site)).text()).replaceAll('&quot;','"')
  const entry=[...html.matchAll(/"id":(\d+),"server_id":\d+,"name":"(Uqload|Voe|Vidmoly|Mp4upload)"/gi)]
  const links=await Promise.all(entry.map(m=>ask(player+'embed/'+video+'/server/'+m[1]+'/url',episode.id).then(x=>x.watch_url).catch(()=>'')))
  return firstOpen(links.filter(Boolean),player,server)
 }
}
