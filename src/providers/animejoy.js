// Russian subtitles (burned in) from animejoy.ru. Own adapter.
const site='https://animejoy.ru/'
const plain=text=>text.replace(/&#0?39;|&#821[67];/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
// Newer titles mix in Cyrillic letters that only look Latin.
const latin=text=>text.replace(/[АВЕКМНОРСТУХаеорсухіԁһ]/g,x=>'ABEKMHOPCTYXaeopcyxidh'['АВЕКМНОРСТУХаеорсухіԁһ'.indexOf(x)])
// Players that name their file openly, best first. Kodik, VK, Sibnet (always 403) and token players are left out.
const known=[/^https:\/\/animejoya\.ru\/player\//,/cda\.pl\//,/^https:\/\/fsst\.online\/embed\//,/^https:\/\/ok\.ru\/videoembed\//,/^https:\/\/dzen\.ru\/embed\//]
const rank=link=>known.findIndex(test=>test.test(link))

async function open(link){
 const kind=rank(link)
 if(kind===0){
  const file=/[?&]file=(https:\/\/[^&]+\.(?:mp4|m3u8))/.exec(link)?.[1]
  if(!file){throw new Error('No open file')}
  return give(file,file.endsWith('m3u8')?'m3u8':'mp4','auto','https://animejoya.ru/')
 }
 if(kind===1){return openHost(link,site)}
 const html=await (await openPage(link,site)).text()
 if(kind===3){
  const file=/(?:hlsManifestUrl|ondemandHls)\\?&quot;:\\?&quot;(https:.+?)\\?&quot;/.exec(html)?.[1]
  if(!file){throw new Error('OK has no open stream')}
  return give(file.replace(/\\+u0026|&amp;/g,'&'),'m3u8','auto','https://ok.ru/')
 }
 if(kind===4){
  const file=/"url":"(https:[^"]+)","type":"hls"/.exec(html)?.[1]
  if(!file){throw new Error('Dzen has no open stream')}
  return give(file.replaceAll('\\u0026','&').replaceAll('\\/','/'),'m3u8','auto','https://dzen.ru/')
 }
 const files=[...(/file:"([^"]+)"/.exec(html)?.[1]||'').matchAll(/\[(\d+p)\](https:\/\/[^,\s]+)/g)]
 if(!files.length){throw new Error('AllVideo has no open stream')}
 const last=files[files.length-1]
 // The player has moved, and its files refuse the old address as referer.
 return give(last[2],'mp4',last[1],'https://'+last[2].split('/')[2].replace(/^www\./,'')+'/')
}
class Provider{
 async search({query,dub}){
  if(dub){return []}
  const words=query.replace(/[^A-Za-z0-9]+/g,' ').trim()
  let found=await this.hits(words,1)
  const parts=list=>list.filter(x=>x.from)
  // One Piece is cut into numbered entries, the oldest one sits on the second result page.
  if(parts(found).length&&!parts(found).some(x=>x.from===1)){found=found.concat(await this.hits(words,2))}
  // Ten hits a page, newest first: old main series such as Naruto come after their films.
  const plainly=text=>text.toLowerCase().replace(/[^a-z0-9]/g,'')
  for(let number=2;number<4&&found.length===10*(number-1)&&!found.some(x=>plainly(x.title)===plainly(query));number++){
   found=found.concat(await this.hits(words,number))
  }
  const whole=found.filter(x=>!x.from)
  for(const title of new Set(parts(found).map(x=>x.title))){
   const list=parts(found).filter(x=>x.title===title).sort((a,b)=>a.from-b.from)
   if(list.every((x,i)=>x.from===(i?list[i-1].to+1:1))){whole.push({id:list.map(x=>x.id).join(','),title})}
  }
  return whole.map(({id,title})=>({id,title,subOrDub:'sub'}))
 }
 async hits(words,number){
  const next=number>1?'&full_search=0&search_start='+number+'&result_from='+(number*10-9):''
  const res=await fetch(site+'index.php?do=search',{method:'POST',timeout:7,headers:{'User-Agent':browserAgent,'Content-Type':'application/x-www-form-urlencoded',Referer:site},body:'do=search&subaction=search'+next+'&story='+encodeURIComponent(words)})
  if(!res.ok){throw new Error('AnimeJoy HTTP '+res.status)}
  const html=await res.text()
  return [...html.matchAll(/<h2 class="ntitle"><a href="https:\/\/animejoy\.ru\/[^"\/]+\/(\d+)-[^"]*">([^<]*)<\/a><\/h2>\s*<h2 class="romanji">([^<]+)</g)].map(m=>{
   const part=/\((\d+)\s*(?:-\s*(\d+)|\+)\)/.exec(m[2])
   return {id:m[1],title:latin(plain(m[3])),from:part?Number(part[1]):0,to:Number(part?.[2])||0}
  })
 }
 async findEpisodes(id){
  const ids=id.split(','),lists=await Promise.all(ids.map(x=>this.playlist(x))),all=lists.flat().sort((a,b)=>a.number-b.number)
  if(ids.length>1&&all.some((x,i)=>x.number!==i+1)){throw new Error('AnimeJoy parts do not fit')}
  return all
 }
 async playlist(id){
  const res=await openPage(site+'engine/ajax/playlists.php?news_id='+id+'&xfield=playlist',site)
  const html=(await res.json()).response||'',list=new Map(),films=[]
  for(const m of html.matchAll(/<li data-file="([^"]+)"[^>]*>([^<]*)/g)){
   const link=m[1].replaceAll('&amp;','&').replace(/^\/\//,'https://')
   if(rank(link)<0){continue}
   const number=Number(/^\s*(\d+)\s*(?:серия|$)/i.exec(m[2])?.[1])
   if(!number){films.push(link);continue}
   if(!list.has(number)){list.set(number,[])}
   list.get(number).push(link)
  }
  if(!list.size&&films.length&&films.length<=known.length){list.set(1,films)}
  return [...list].map(([number,links])=>({number,id:JSON.stringify(links.sort((a,b)=>rank(a)-rank(b)))})).sort((a,b)=>a.number-b.number)
 }
 async findEpisodeServer(episode,server){
  for(const link of JSON.parse(episode.id)){
   try{
    const found=await open(link),source=found.videoSources[0]
    if(source.type==='mp4'){await probeMedia(source.url,found.headers)}
    else{
     const list=await publicRequest(source.url,{headers:found.headers,timeout:5})
     if(!list.ok||!(await list.text()).includes('#EXTM3U')){continue}
    }
    return {...found,server}
   }catch{}
  }
  throw new Error('No open player')
 }
}
