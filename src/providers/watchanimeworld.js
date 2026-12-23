// Hindi, Tamil, Telugu and other Indian dubs from watchanimeworld.ro, one stream with several audio tracks. Own adapter.
const site='https://watchanimeworld.ro/',player='https://player.nekomux.com/'

const plain=text=>text.replace(/&#0?39;|&#8217;|’/g,"'").replace(/&#8211;/g,'-').replace(/&quot;/g,'"').replace(/&amp;/g,'&').trim()
const key=text=>text.toLowerCase().replace(/[^a-z0-9]/g,'')
const ending={1:'st',2:'nd',3:'rd'}
class Provider{
 async search({query,dub,audio}){
  if(!dub||!audio||audio==='auto'){return []}
  const base=query.replace(/\s+(?:season \d+|\d+(?:st|nd|rd|th) season)$/i,'')
  const html=await (await openPage(site+'?s='+encodeURIComponent(base),site)).text(),hits=[]
  const shows=[...html.matchAll(/<a href="https:\/\/watchanimeworld\.ro\/([a-z0-9-]+)\/" itemprop="url" title="([^"]*)" class="tip"/g)]
  for(const [,slug,name] of shows.filter(x=>key(plain(x[2]))===key(base)).slice(0,2)){
   const page=await (await openPage(site+slug+'/',site)).text(),seasons=new Map(),title=plain(name)
   for(const m of page.matchAll(/watchanimeworld\.ro\/([a-z0-9-]+)-season-(\d+)-episode-(\d+)\/"/g)){
    if(m[1]!==slug){continue}
    if(!seasons.has(Number(m[2]))){seasons.set(Number(m[2]),new Set())}
    seasons.get(Number(m[2])).add(Number(m[3]))
   }
   // A show whose numbers run on across seasons is one AniList entry.
   const running=[...seasons].some(([n,list])=>n>1&&!list.has(1))
   if(running){hits.push({id:JSON.stringify([audio,slug,[...seasons].map(([n,list])=>[n,[...list]])]),title,subOrDub:'dub'});continue}
   for(const [n,list] of seasons){
    const id=JSON.stringify([audio,slug,[[n,[...list]]]])
    for(const label of n===1?[title]:[title+' Season '+n,title+' '+n+(ending[n]||'th')+' Season']){hits.push({id,title:label,subOrDub:'dub'})}
   }
  }
  return hits
 }
 async findEpisodes(id){
  const [audio,slug,seasons]=JSON.parse(id)
  return seasons.flatMap(([season,list])=>list.map(number=>({number,id:JSON.stringify([audio,slug+'-season-'+season+'-episode-'+number])}))).sort((a,b)=>a.number-b.number)
 }
 async findEpisodeServer(episode,server){
  const [audio,slug]=JSON.parse(episode.id)
  const page=await (await openPage(site+slug+'/',site)).text()
  const frame=/https:\/\/player\.nekomux\.com\/episode\/\d+/.exec(page)
  if(!frame){throw new Error('Watch Anime World has no player')}
  const url=(await (await openPage(frame[0]+'/source',player)).json()).url
  if(!/^https:\/\//.test(url||'')){throw new Error('Watch Anime World has no open stream')}
  const list=await (await openPage(url,player)).text()
  // The stream starts in Hindi. Without the wished track the player would stay there.
  if(!list.split('\n').some(line=>/TYPE=AUDIO/.test(line)&&line.includes('LANGUAGE="'+audio+'"'))){throw new Error('Watch Anime World lacks this language')}
  return {server,headers:{Referer:player},videoSources:[{url,type:'m3u8',quality:'auto',subtitles:[]}]}
 }
}
