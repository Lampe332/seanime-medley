// Japanese audio with Polish subtitles burned in, and Polish dubbing, from the open catalogue of animezone.pl. Own adapter.
const site='https://animezone.pl/'

async function ask(query,variables){
 const res=await fetch(site+'api/graph?_locale=pl',{method:'POST',timeout:7,body:JSON.stringify({query,variables}),headers:{
  'User-Agent':browserAgent,Referer:site,'Content-Type':'application/json'
 }})
 if(!res.ok){throw new Error('AnimeZone HTTP '+res.status)}
 const data=(await res.json()).data
 if(!data){throw new Error('AnimeZone gave no data')}
 return data
}
const readers=[
 ['https://www.cda.pl/video/',async url=>{
  const html=await (await openPage('https://ebd.cda.pl/800x450/'+url.split('/').pop(),site)).text()
  const video=JSON.parse(/player_data=(['"])([\s\S]*?)\1/.exec(html)[2].replaceAll('&quot;','"')).video
  if(video.manifest_drm_proxy||video.manifest_drm_header){return null}
  return [video.file,'https://ebd.cda.pl/']
 }],
 ['https://vidara.to/e/',async url=>{
  const res=await fetch('https://vidara.to/api/stream',{method:'POST',timeout:7,body:JSON.stringify({filecode:url.split('/').pop(),device:'web'}),headers:{
   'User-Agent':browserAgent,Referer:url,'Content-Type':'application/json'
  }})
  return res.ok?[(await res.json()).streaming_url,'https://vidara.to/']:null
 }],
 ['https://rumble.com/embed/',async url=>{
  const html=await (await openPage(url,site)).text()
  const file=/"hls":\{"url":"(https:[^"]+\.m3u8[^"]*)"/.exec(html)
  return file&&[file[1].replaceAll('\\/','/'),'https://rumble.com/']
 }]
]
async function readPlayer(url){
 const [file,home]=await readers.find(([start])=>url.startsWith(start))[1](url)||[]
 if(!/^https:\/\/.+\.m3u8/.test(file||'')){return null}
 const found=give(file,'m3u8','auto',home),list=await publicRequest(file,{headers:found.headers,timeout:5})
 return list.ok&&(await list.text()).includes('#EXTM3U')?found:null
}
class Provider{
 async search({query,dub}){
  const data=await ask(`query($q:String!){serieSearch(input:{query:$q pagination:{page:1 limit:25} filter:{kind:WATCHABLE}}){items{slug title subtitle}}}`,{q:query})
  return data.serieSearch.items.map(x=>({
   id:JSON.stringify([x.slug,!!dub]),title:[x.title,x.subtitle].find(t=>t?.toLowerCase()===query.toLowerCase())||x.title,subOrDub:dub?'dub':'sub'
  }))
 }
 async findEpisodes(id){
  const [slug,dub]=JSON.parse(id),found=[]
  let polish=0
  // 25 per page is their limit. The first page tells how many there are.
  const load=async page=>(await ask(`query($s:String!,$p:Int!){singleSerieEpisodes(serie:{slug:$s} pagination:{page:$p limit:25} sort:{field:INDEX direction:ASC}){pagination{pages} items{index hasPlayableSources audioLanguages{code} subtitleLanguages{language}}}}`,{s:slug,p:page})).singleSerieEpisodes
  const first=await load(1),pages=[first]
  for(let next=2;next<=first.pagination.pages;next+=6){
   const count=Math.min(6,first.pagination.pages-next+1)
   pages.push(...await Promise.all(Array.from({length:count},(_,i)=>load(next+i))))
  }
  for(const x of pages.flatMap(p=>p.items)){
   const languages=dub?(x.audioLanguages||[]).map(l=>l.code):(x.subtitleLanguages||[]).map(l=>l.language)
   if(languages.includes('pl')){polish++}
   found.push({number:x.index,id:JSON.stringify([slug,x.index,dub])})
  }
  // A few gaps are fine, those episodes fall through to the next source.
  return polish>=found.length*0.8?found:[]
 }
 async findEpisodeServer(episode,server){
  const [slug,index,dub]=JSON.parse(episode.id)
  const data=await ask(`query($s:String!,$e:Int!){singleEpisodePlayableSources(serie:{slug:$s},episodeIndex:$e){items{resolution dubbingLanguage{code} language{code} server{pattern} code ai}}}`,{s:slug,e:index})
  // Human translations first, then the sharper picture.
  const fitting=data.singleEpisodePlayableSources.items
   .filter(x=>dub?x.dubbingLanguage?.code==='pl':x.language?.code==='pl'&&x.dubbingLanguage?.code==='ja')
   .sort((a,b)=>a.ai-b.ai||b.resolution-a.resolution)
  // hosts.js reads the video number from the plain CDA address.
  const links=fitting.map(x=>x.server.pattern.replace('https://ebd.cda.pl/620x395/','https://www.cda.pl/video/').replace('{CODE}',x.code)).filter(url=>!/[{}]/.test(url))
  try{return await firstOpen(links,site,server)}
  catch(error){
   // Players hosts.js does not know. Each one names its playlist openly.
   const more=links.filter(url=>readers.some(([start])=>url.startsWith(start))).slice(0,6)
   const tried=await Promise.all(more.map(url=>readPlayer(url).catch(()=>null))),found=tried.find(Boolean)
   if(!found){throw error}
   return {...found,server}
  }
 }
}
