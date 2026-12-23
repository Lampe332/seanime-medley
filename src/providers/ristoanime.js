// Japanese audio with Arabic subtitles burned in, from ristoanime.cc. Own adapter.
const site='https://ristoanime.cc/'
const ordinals=['الاول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن']

async function page(url){return (await openPage(url,site)).text()}
function plain(text){return String(text||'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g,'')}
// The original name stands between Arabic words.
function original(text){
 return text.replace(/&amp;/g,'&').replace(/&#0?39;|&#8217;/g,"'").replace(/&#8211;/g,'-').replace(/[\u0600-\u06ff]+/g,' ').replace(/\s+/g,' ').trim()
}
function seasonNumber(label){
 const digits=/الموسم\s+(\d+)/.exec(label)?.[1]
 if(digits){return Number(digits)}
 const text=label.replaceAll('أ','ا').replace('التاني','الثاني')
 return ordinals.findIndex(word=>text.includes(word))+1
}
// All seasons share one page there. Name and number come from AniList's titles.
function wantedSeasons(titles){
 return titles.flatMap(title=>{
  const m=/^(.+?)[\s:,-]+(?:season\s+(\d+)|(\d+)(?:st|nd|rd|th)\s+season)$/i.exec(title||'')
  return m?[{title,base:m[1],season:Number(m[2]||m[3])}]:[]
 })
}
// Only the box with this season's episodes. The page also links new episodes of other shows.
function episodes(html){
 const found=new Map()
 for(const m of html.matchAll(/<a[^>]*href="(https:\/\/ristoanime\.cc\/[^"]+)"[^>]*>\s*الحلقة\s*<em>\s*(\d+)\s*<\/em>/g)){
  if(!found.has(Number(m[2]))){found.set(Number(m[2]),m[1])}
 }
 return [...found].map(([number,id])=>({number,id}))
}
class Provider{
 async search({query,dub,media}){
  if(dub){return []}
  const titles=[query,media.englishTitle,media.romajiTitle,...(media.synonyms||[])],later=wantedSeasons(titles),hits=[]
  const html=await page(site+'?s='+encodeURIComponent(wantedSeasons([query])[0]?.base||query.replace(/\s*\(\d{4}\)$/,'')))
  for(const m of html.matchAll(/<div class="MovieItem"><a href="(https:\/\/ristoanime\.cc\/series\/[^"]+)">([\s\S]*?)<\/a>/g)){
   const title=original(/<h4>([^<]*)/.exec(m[2])?.[1]||''),first=/class="year">\s*(\d+)/.exec(m[2])?.[1]
   const same=later.find(x=>plain(x.base)===plain(title)),dated=title+' ('+first+')'
   const name=same?same.title:titles.some(x=>plain(x)===plain(dated))?dated:title
   if(title){hits.push({id:JSON.stringify([m[1],same?.season||1]),title:name,subOrDub:'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const [url,wanted]=JSON.parse(id),html=await page(url)
  const seasons=[...html.matchAll(/<li class="([^"]*)"><a[^>]*data-season="(\d+)"[^>]*>([^<]*)/g)]
  if(!seasons.length){
   if(wanted>1){throw new Error('RistoAnime season missing')}
   return episodes(html)
  }
  const fitting=seasons.filter(m=>seasonNumber(m[3])===wanted)
  if(fitting.length!==1){throw new Error('RistoAnime season missing')}
  const res=await fetch(site+'wp-content/themes/TopAnime/Ajaxt/Single/Episodes.php',{method:'POST',timeout:7,body:'season='+fitting[0][2]+'&post_id=0',headers:{
   'User-Agent':browserAgent,Referer:site,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded'
  }})
  if(!res.ok){throw new Error('RistoAnime HTTP '+res.status)}
  return episodes(await res.text())
 }
 async findEpisodeServer(episode,server){
  const html=await page(episode.id.replace(/\/?$/,'/watch/'))
  const links=[...html.matchAll(/data-watch="([^"]+)"/g)].map(m=>m[1].replace(/(sendvid\.com\/embed\/\w+)\.html/,'$1'))
  return firstOpen(links,site,server)
 }
}
