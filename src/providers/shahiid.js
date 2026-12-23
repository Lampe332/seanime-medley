// Japanese audio with Arabic subtitles burned in. Own adapter, no third-party code.
const site='https://shahiid-anime.net/'

async function page(url){return (await openPage(url,site)).text()}
function episodeLinks(html){
 const found=new Map()
 for(const m of html.matchAll(/href="(https:\/\/shahiid-anime\.net\/episodes\/[^"]+)"/g)){
  const number=Number(/الحلقة-(\d+)/.exec(decodeURI(m[1]))?.[1])
  if(number&&!found.has(number)){found.set(number,m[1])}
 }
 return found
}
// Later episodes usually differ only in the number. The last one has extra words
// in its address and is reached through the link on the page before it.
async function laterPage(url,at,wanted){
 const same=number=>page(encodeURI(decodeURI(url).replace(/الحلقة-0*\d+/,'الحلقة-'+number)))
 try{return await same(wanted)}
 catch{
  const next=episodeLinks(wanted-1===at?await page(url):await same(wanted-1)).get(wanted)
  if(!next){throw new Error('Shahiid episode missing')}
  return page(next)
 }
}
class Provider{
 async search({query,dub,media}){
  if(dub){return []}
  const html=await page(site+'?s='+encodeURIComponent(query)),hits=new Map()
  for(const m of html.matchAll(/href="(https:\/\/shahiid-anime\.net\/seasons\/[^"]+)"/g)){
   // The address holds the original name between Arabic words.
   const title=decodeURI(m[1]).split('/').at(-2).split('-').filter(word=>/^[\w.:!]+$/.test(word)).join(' ').replace(/ tv$/i,'')
   const total=media.status==='FINISHED'?media.episodeCount:0
   if(title){hits.set(m[1],{id:JSON.stringify([m[1],total]),title,subOrDub:'sub'})}
  }
  return [...hits.values()]
 }
 async findEpisodes(id){
  const [url,total]=JSON.parse(id)
  const links=episodeLinks(await page(url)),numbers=[...links.keys()],last=Math.max(...numbers)
  const list=numbers.map(number=>({number,id:JSON.stringify([links.get(number),number,number])}))
  // The season page stops after about 20 entries.
  if(last>=19&&total>last&&total<=100){
   for(let number=last+1;number<=total;number++){list.push({number,id:JSON.stringify([links.get(last),last,number])})}
  }
  return list
 }
 async findEpisodeServer(episode,server){
  const [url,at,wanted]=JSON.parse(episode.id)
  const html=at===wanted?await page(url):await laterPage(url,at,wanted)
  const frame=/https:\/\/share4max\.com\/iframe\/\w+/.exec(html)?.[0]
  if(!frame){throw new Error('Shahiid has no player')}
  const shell=JSON.parse(/<script[^>]*data-page[^>]*>([\s\S]*?)<\/script>/.exec(await (await openPage(frame,site)).text())[1])
  const res=await fetch(frame,{timeout:7,headers:{
   'User-Agent':browserAgent,Referer:frame,'X-Requested-With':'XMLHttpRequest','X-Inertia':'true','X-Inertia-Version':shell.version,
   'X-Inertia-Partial-Component':shell.component,'X-Inertia-Partial-Data':'streams'
  }})
  const files=(await res.json()).props?.streams?.data||[]
  return firstOpen(files.flatMap(file=>file.mirrors.map(mirror=>mirror.link)),'https://share4max.com/',server)
 }
}
