// Portuguese dub (dublado) and Portuguese subtitles burned in (legendado) from animesonline.cloud. Own adapter.
const site='https://animesonline.cloud/'

const plain=text=>text.replace(/&#8217;|&#0?39;/g,"'").replace(/&#8211;/g,'-').replace(/&quot;/g,'"').replace(/&amp;/g,'&').trim()
const page=url=>openPage(url,site).then(res=>res.text())
// The site writes "Name 2" where AniList has "Name 2nd Season" or "Name Season 2".
const season=/\s+(?:season (\d+)|(\d+)(?:st|nd|rd|th) season)$/i
function titles(title){
 const m=/^(.+?) ([2-9])$/.exec(title)
 return m?[title,m[1]+' Season '+m[2],m[1]+' '+m[2]+({2:'nd',3:'rd'}[m[2]]||'th')+' Season']:[title]
}
// Players of one page: open mp4 files and Blogger. Folders named "Dub" or "Dublado" hold the dub.
function players(html,dub,named){
 const files=[],blogs=[]
 for(const m of html.matchAll(/(?:<source|class="animeq-player__iframe")[^>]*?src="([^"]+)/g)){
  const url=m[1].replaceAll('&amp;','&')
  if(/^https:\/\/animeflix\.blog\/.+\.mp4$/.test(url)){files.push(url)}
  if(/^https:\/\/www\.blogger\.com\/video\.g\?token=/.test(url)){blogs.push(url)}
 }
 const spoken=url=>/\/Dub(?:lado)?\/|[ -]Dub(?:lado)?\//i.test(decodeURI(url))
 // On a page for both languages only the folder tells them apart, Blogger has no label.
 const both=!named&&/<source[^>]*src="[^"]*Dub(?:lado)?\//i.test(html)
 return {files:files.filter(url=>named||spoken(url)===dub),blogs:both||(dub&&!named)?[]:blogs}
}
class Provider{
 async search({query,dub,year}){
  const html=await page(site+'?s='+encodeURIComponent(query.replace(season,' $1$2'))),hits=[]
  for(const m of html.matchAll(/<div class="title">\s*<a href="https:\/\/animesonline\.cloud\/((?:anime|filme)\/[^"\/]+)\/?">([^<]+)<\/a>([\s\S]{0,300})/g)){
   const found=plain(m[2]).replace(/\s*-\s*Todos os Epis[oó]dios$/i,''),named=/\s+Dublado$/i.test(found)
   if(named&&!dub){continue}
   const title=found.replace(/\s+Dublado$/i,'').replace(/\bFriere\b/,'Frieren')
   const made=Number(/<span class="year">(\d{4})/.exec(m[3])?.[1])
   // Later seasons often carry the year of the first one.
   if(made&&year&&Math.abs(made-year)>1&&!/\b(?:\d|season)\b/i.test(title)){continue}
   for(const name of titles(title)){hits.push({id:JSON.stringify([m[1],!!dub,named]),title:name,subOrDub:dub?'dub':'sub',named})}
  }
  // A separate dub entry comes before the page for both languages.
  const own=new Set(hits.filter(hit=>hit.named).map(hit=>hit.title))
  return hits.filter(hit=>hit.named||!own.has(hit.title))
 }
 async findEpisodes(id){
  const [path,dub,named]=JSON.parse(id),slug=path.split('/')[1],prefix=slug.replace(/-todos-os-episodios$/,'')
  if(path.startsWith('filme/')){return [{number:1,id:JSON.stringify([site+path,dub,named])}]}
  const found=new Map()
  const collect=html=>{
   for(const m of html.matchAll(/href=['"](https:\/\/animesonline\.cloud\/episodio\/([^'"\/]+)-episodio-(\d+))\/?['"]/g)){
    if((m[2]===prefix||m[2]===slug)&&!found.has(Number(m[3]))){found.set(Number(m[3]),m[1])}
   }
  }
  collect(await page(site+path))
  // Single dubbed episodes are sometimes filed under the subtitled entry.
  if(named&&found.size&&Math.max(...found.keys())!==found.size){collect(await page(site+path.replace(/-dublado$/,'')).catch(()=>''))}
  if(dub&&!named&&found.has(1)&&!players(await page(found.get(1)),dub,named).files.length){return []}
  return [...found].map(([number,url])=>({number,id:JSON.stringify([url,dub,named])}))
 }
 async findEpisodeServer(episode,server){
  const [url,dub,named]=JSON.parse(episode.id),{files,blogs}=players(await page(url),dub,named)
  // Blogger answers at once, animeflix.blog can take many seconds.
  for(const link of blogs){
   try{return {server,headers:{'User-Agent':browserAgent},videoSources:await blogger(link)}}catch{}
  }
  for(const file of files){
   const headers={'User-Agent':browserAgent,Referer:site}
   try{await probeMedia(file,headers);return {server,headers,videoSources:[{url:file,type:'mp4',quality:'auto',subtitles:[]}]}}catch{}
  }
  throw new Error('No open player')
 }
}
