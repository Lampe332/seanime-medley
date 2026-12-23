// Spanish subtitles (burned in) and Latin American dub from jkanime.net. Own adapter.
const site='https://jkanime.net/'
const plain=text=>text.replace(/&#0?39;|&#821[67];/g,"'").replace(/&#8211;/g,'-').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
const page=url=>openPage(url,site).then(res=>res.text())

// Both of the site's own players name the playlist in their page.
async function own(link){
 const file=/(?:url:|loadSource\(|src=)\s*'(https:\/\/[^']+\.m3u8[^']*)'/.exec(await page(link))?.[1]
 if(!file){throw new Error('No open playlist')}
 const found=give(file.replaceAll('&amp;','&'),'m3u8','auto',site),list=await publicRequest(found.videoSources[0].url,{headers:found.headers,timeout:5})
 if(!list.ok||!(await list.text()).includes('#EXTM3U')){throw new Error('Dead playlist')}
 return found
}
// The page tags every player: 1 is Japanese with Spanish subtitles, 3 the Latin American dub.
const players=(html,lang)=>[...html.matchAll(/data-id="(\d+)" class="servers btn-show lg_(\d)\b/g)].filter(m=>m[2]===lang).map(m=>m[1])
class Provider{
 async search({query,dub}){
  // The site finds "Steins;Gate" only with its semicolon.
  const words=query.replace(/[^A-Za-z0-9;]+/g,' ').trim(),lang=dub?'3':'1'
  const html=await page(site+'buscar/'+encodeURIComponent(words)+'/')
  return [...html.matchAll(/<h5><a\s+href="(https:\/\/jkanime\.net\/[^"\/]+\/)">([^<]+)</g)].map(m=>({id:lang+'|'+m[1],title:plain(m[2]),subOrDub:dub?'dub':'sub'}))
 }
 async findEpisodes(id){
  const [lang,url]=id.split('|'),html=await page(url)
  // Running shows link their newest episode, finished ones state the count.
  const last=Number(/href="https:\/\/jkanime\.net\/[^"\/]+\/(\d+)\/" id="uep"/.exec(html)?.[1]||/<span>Episodios:<\/span>\s*(\d+)/.exec(html)?.[1]||0)
  if(!last||!players(await page(url+'1/'),lang).length){return []}
  return Array.from({length:last},(_,i)=>({number:i+1,id:lang+'|'+url+(i+1)+'/'}))
 }
 async findEpisodeServer(episode,server){
  const [lang,url]=episode.id.split('|'),html=await page(url)
  for(const number of players(html,lang)){
   const link=new RegExp("video\\["+number+"\\] = '<iframe[^>]* src=\"(https://jkanime\\.net/jkplayer/umv?\\?[^\"]+)\"").exec(html)?.[1]
   if(link){try{return {...await own(link.replaceAll('&amp;','&')),server}}catch{}}
  }
  const list=/var servers = (\[.*?\]);/.exec(html)?.[1]
  const links=(list?JSON.parse(list):[]).filter(x=>String(x.lang)===lang).map(x=>CryptoJS.enc.Utf8.stringify(CryptoJS.enc.Base64.parse(x.remote)).trim())
  return firstOpen(links,site,server)
 }
}
