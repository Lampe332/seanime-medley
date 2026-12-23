// German dubs of anime films from the open catalogue of xcine.ru, hosted at VOE and MixDrop. Films only. Own adapter.
const site='https://xcine.ru/'

const key=text=>String(text).toLowerCase().replace(/[^a-z0-9äöüß]/g,'')
// MixDrop writes its file address into a packed script.
async function openMixdrop(url){
 const html=await (await openPage(url,site)).text()
 const packed=/\}\('([\s\S]*?)',(\d+),\d+,'([\s\S]*?)'\.split\('\|'\)/.exec(html)
 if(!packed){throw new Error('MixDrop has no open stream')}
 const words=packed[3].split('|'),radix=Number(packed[2])
 const file=/MDCore\.wurl="([^"]+)"/.exec(packed[1].replace(/\w+/g,word=>words[parseInt(word,radix)]||word))?.[1]
 if(!file){throw new Error('MixDrop has no open stream')}
 const found=give(file.replace(/^\/\//,'https://'),'mp4','auto','https://mixdrop.ag/')
 await probeMedia(found.videoSources[0].url,found.headers)
 return found
}
class Provider{
 async search({query,dub,media,year}){
  if(!dub||media.format!=='MOVIE'||!year){return []}
  // German titles are often only among the synonyms.
  const names=[...new Set([query,...(media.synonyms||[])])].filter(x=>/^[\x20-\x7eäöüÄÖÜß’–]+$/.test(x)&&x.length>3),known=new Set(names.map(key))
  for(const name of names.slice(0,8)){
   // The search wants the words in a row, so only the longest part of a title is asked for.
   const part=name.split(/\s*[:–.]\s*|\s+-|-\s+/).sort((a,b)=>b.length-a.length)[0].trim()
   const res=await openPage(site+'data/browse/?lang=2&keyword='+encodeURIComponent(part)+'&type=&order_by=&page=1',site).catch(()=>null)
   if(!res){continue}
   const hits=((await res.json()).movies||[]).filter(m=>!/ - Staffel \d+$/.test(m.title)&&Math.abs(Number(m.year)-year)<=1&&[m.title,m.title.split(/\s*[:–]\s+|\.\s+/)[0]].some(x=>known.has(key(x))))
   if(hits.length){return [{id:JSON.stringify(hits.slice(0,3).map(m=>m._id)),title:query,subOrDub:'dub'}]}
  }
  return []
 }
 async findEpisodes(id){
  const links=new Set()
  for(const one of JSON.parse(id)){
   const film=await (await openPage(site+'data/watch/?_id='+one,site)).json()
   for(const s of film.streams||[]){
    const link=String(s.stream).trim()
    // Upload names tell subtitled releases apart.
    if(!s.deleted&&/^https:\/\/(?:voe\.sx|mixdrop\.[a-z]+)\//.test(link)&&!/[. ](?:sub(?:bed)?|omu)[. ]/i.test(s.release||'')){links.add(link.replace(/mixdrop\.[a-z]+/,'mixdrop.ag'))}
   }
  }
  if(!links.size){throw new Error('xCine has no open video host')}
  return [{number:1,id:JSON.stringify([...links])}]
 }
 async findEpisodeServer(episode,server){
  const links=JSON.parse(episode.id),mix=links.filter(x=>x.includes('//mixdrop.')).slice(0,3)
  const found=await firstOpen(links.filter(x=>!mix.includes(x)),site,server).catch(()=>null)
  if(found){return found}
  for(const link of mix){
   const file=await openMixdrop(link).catch(()=>null)
   if(file){return {...file,server}}
  }
  throw new Error('No open video host')
 }
}
