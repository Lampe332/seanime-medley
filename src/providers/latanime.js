// Spanish dub from latanime.org, Latino first, then Castellano. Own adapter.
const site='https://latanime.org/'

const plain=text=>text.replace(/&#0?39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
const page=url=>openPage(url,site).then(res=>res.text())
const key=text=>String(text||'').normalize('NFD').toLowerCase().replace(/×/g,'x').replace(/[^a-z0-9\u3040-\u9fff]/g,'')
const spoken=/\s+(?:Audio\s+)?(Latino|Castellano)\b.*$/i

// "Name S3", "Name 3 Parte 2", "Name Season 3 Part 2" and "Name: The Final Season" as name, season and part.
function split(title){
 let season=0,part=0
 const name=String(title||'').replace(/\((?:\d{4}|TV)\)|\bredoblaje\b|\b\d+p\b/gi,' ')
  .replace(/\b(?:part|parte|cour) (\d+)|\b(\d+)(?:st|nd|rd|th) (?:part|cour)\b/gi,(_,a,b)=>{part=Number(a||b);return ' '})
  .replace(/\b(?:the )?final season\b/gi,()=>{season='final';return ' '})
  .replace(/\b(?:season|temporada) (\d+)|\b(\d+)(?:st|nd|rd|th) season\b|\bS(\d+)\b/gi,(_,a,b,c)=>{season=Number(a||b||c);return ' '})
  .replace(/\b(?:the )?(?:movie|pel[ií]cula)(?=\s*(?::|$))/gi,' ').replace(/[\s:-]+$/,'').trim()
 // A lone small number at the end is a season on this site: "Name 2".
 return {name,season,part}
}
function lone(info){
 const m=!info.season&&/^(.*\D)\s([2-9])$/.exec(info.name)
 return m?{name:m[1],season:Number(m[2]),part:info.part}:info
}
const head=title=>split(title).name.split(/: | -/)[0].replace(/[.!]+$/,'').trim()
// Every name on a title line: "One - Other", "One / Other", "One (Other)".
const pieces=text=>[text,...text.split(/ [-/] /),...[...text.matchAll(/\(([^)]{5,})\)/g)].map(m=>m[1])].flatMap(name=>{const info=split(name);return [key(info.name),key(lone(info).name)]})

class Provider{
 async search({query,dub,media,year}){
  // Medley only uses the dubs of this site.
  if(!dub){return []}
  const titles=[media.romajiTitle,media.englishTitle,...(media.synonyms||[])].filter(Boolean),known=new Set(titles.map(title=>key(split(title).name)).filter(Boolean))
  const marks=[media.romajiTitle,media.englishTitle].filter(Boolean).map(split)
  const season=marks.map(x=>x.season).find(Boolean)||1,part=marks.map(x=>x.part).find(Boolean)||1
  const wanted=media.startDate?.year||year,film=media.format==='MOVIE',open=media.status!=='FINISHED'||wanted>=new Date().getFullYear()-1
  const html=await page(site+'buscar?q='+encodeURIComponent(head(query)))
  const shows=[...html.matchAll(/href="https:\/\/latanime\.org\/anime\/([^"]+)"(?:(?!<\/a>)[\s\S])*?<h3[^>]*>([^<]*)<\/h3>(?:(?!<\/a>)[\s\S])*?opacity-75">[^<]*<(?:(?!<\/a>)[\s\S])*?<\/svg>\s*(\d*)/g)].flatMap(m=>{
   const title=plain(m[2]),voice=spoken.exec(title)?.[1].toLowerCase(),from=Number(m[3])
   if(!voice||!from||!wanted||(film?/\(TV\)/i:/\b(?:movie|pel[ií]cula)\b/i).test(title)){return []}
   const own=title.replace(spoken,''),info=lone(split(own)),named=pieces(own).some(name=>known.has(name))
   const near=Math.abs(from-wanted)<=1,same=(info.season||1)===season&&(info.part||1)===part
   // direct: this very season. Otherwise a list that holds it further back.
   const direct=near&&same
   const holds=!direct&&!film&&from<=wanted+1&&!info.part&&((season!==1&&!info.season)||((info.season||1)===season&&part>1))
   if(!direct&&!holds){return []}
   return [{slug:m[1],voice,named,direct,info,away:Math.abs(from-wanted),again:/redoblaje/i.test(title)}]
  })
  const rank=x=>(x.named?0:4)+(x.direct?0:2)+(x.away?0.5:0)+(x.again?1:0)
  const best=voice=>shows.filter(x=>x.voice===voice).sort((a,b)=>rank(a)-rank(b))[0]
  const latino=best('latino'),castellano=best('castellano')
  const load=async show=>{
   const text=await page(site+'anime/'+show.slug),line=/<h1 class="h2">[^<]*<\/h1>\s*<p[^>]*>([^<]*)/.exec(text)?.[1]||''
   if(!show.named&&!pieces(plain(line).replace(spoken,'')).some(name=>known.has(name))){return null}
   const found=[...text.matchAll(/\/ver\/([^"]+)-episodio-(\d+)"/g)]
   return found.length?{path:found[0][1],numbers:[...new Set(found.map(m=>Number(m[2])))].sort((a,b)=>a-b)}:null
  }
  const cut=(list,shift)=>{
   if(!list||(film&&list.numbers.length!==1)){return null}
   const numbers=list.numbers.filter(n=>n>shift&&(media.episodeCount<=0||!media.episodeCount||n<=shift+media.episodeCount))
   const whole=numbers.length&&numbers[0]===shift+1&&(open||!(media.episodeCount>0)||numbers.length===media.episodeCount)
   return whole?{path:list.path,shift,numbers}:null
  }
  // A longer list starts with the first part, so only later parts need the mapping.
  const later=async show=>{
   const [list,zip]=await Promise.all([load(show),fetch('https://api.ani.zip/mappings?anilist_id='+media.id).then(res=>res.ok?res.json():null)])
   const first=zip?.episodes?.['1'],place=show.info.season?first?.episodeNumber:first?.absoluteEpisodeNumber
   return place>1?cut(list,place-1):null
  }
  const direct=show=>show?load(show).then(list=>cut(list,0)).catch(()=>null):null
  let lists=[]
  if(latino&&!latino.direct){lists=[await later(latino).catch(()=>null)]}
  if(!lists.some(Boolean)){
   lists=await Promise.all([latino?.direct?direct(latino):null,castellano?.direct?direct(castellano):null])
   if(!lists.some(Boolean)&&castellano&&!castellano.direct){lists=[await later(castellano)]}
  }
  lists=lists.filter(Boolean)
  return lists.length?[{id:JSON.stringify(lists),title:media.romajiTitle,subOrDub:'dub'}]:[]
 }
 async findEpisodes(id){
  const episodes=new Map()
  for(const {path,shift,numbers} of JSON.parse(id)){
   for(const n of numbers){episodes.set(n-shift,[...(episodes.get(n-shift)||[]),site+'ver/'+path+'-episodio-'+n])}
  }
  return [...episodes].map(([number,urls])=>({number,id:JSON.stringify(urls)}))
 }
 async findEpisodeServer(episode,server){
  for(const url of JSON.parse(episode.id)){
   try{
    const html=await page(url),links=[...html.matchAll(/data-player="([^"]+)"/g)].map(m=>plainText(m[1]).trim()).filter(link=>link.startsWith('https://'))
    return await firstOpen(links,site,server)
   }catch{}
  }
  throw new Error('No open player')
 }
}
