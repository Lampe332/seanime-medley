// Ukrainian dub, or Japanese audio with Ukrainian subtitles burned in. From uafix.net, only titles whose player is the open zetvideo.net.
const site='https://uafix.net/'

// The site throttles quickly. One Provider serves both title queries and the list, so each page is read once.
class Pages{
 constructor(){this.seen=new Map()}
 get(url,options){
  const key=url+(options?.body||'')
  if(!this.seen.has(key)){this.seen.set(key,this.load(url,options))}
  return this.seen.get(key)
 }
 async load(url,options){
  const res=await fetch(url,{timeout:7,...options,headers:{'User-Agent':browserAgent,Referer:site,...options?.headers}})
  if(!res.ok){throw new Error('UAFIX HTTP '+res.status)}
  return res.text()
 }
}
const plain=text=>String(text||'').toLowerCase().replace(/×/g,'x').replace(/&#0?39;|[^a-z0-9]/g,'')
const marker=/[\s:,-]+(?:season (\d+)|(\d+)(?:st|nd|rd|th) season)\s*$/i
const unseason=text=>String(text||'').replace(marker,'')
function seasonOf(media){
 for(const title of [media.englishTitle,media.romajiTitle]){
  const m=marker.exec(title||'')
  if(m){return Number(m[1]||m[2])}
 }
 return 1
}
const player=text=>/<iframe[^>]*src=["'](https:\/\/zetvideo\.net\/(?:serial|vod)\/\d+)/.exec(text)?.[1]
const episodePage=(slug,season,number)=>site+'serials/'+slug+'/season-'+String(season).padStart(2,'0')+'-episode-'+String(number).padStart(2,'0')+'/'
function numbers(text,season){
 return [...text.matchAll(/season-(\d+)-episode-(\d+)\//g)].filter(m=>Number(m[1])===season).map(m=>Number(m[2]))
}

// One player lists every voice, season and file. Subtitled versions are a voice of their own.
async function listed(pages,url,season,dub){
 const text=/file:\s*'(\[[\s\S]*?\])'/.exec(await pages.get(url))?.[1]
 let best=[],rank=-1
 for(const voice of text?JSON.parse(text):[]){
  if(/субтитр/i.test(voice.title)===dub){continue}
  const part=(voice.folder||[]).find(item=>Number(/\d+/.exec(item.title)?.[0])===season)
  const list=(part?.folder||[]).filter(item=>/^https:\/\/zetvideo\.net\/.+\.m3u8$/.test(item.file)&&!/hevc|x265/i.test(item.file))
   .map(item=>({number:Number(/\d+/.exec(item.title)?.[0]),id:item.file})).filter(item=>item.number>0)
  const score=list.length*2+(/дубляж/i.test(voice.title)?1:0)
  if(list.length&&score>rank){best=list;rank=score}
 }
 return best
}

class Provider{
 constructor(){this.pages=new Pages()}
 async search({query,dub,media}){
  if(media.format==='MOVIE'){return []}
  const season=seasonOf(media),year=media.startDate?.year
  const html=await this.pages.get(site+'index.php?do=search',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:'do=search&subaction=search&story='+encodeURIComponent(unseason(query).replace(/×/g,' x ').replace(/’/g,"'").replace(/\s*\(\d{4}\)$/,''))})
  const wanted=[media.romajiTitle,media.englishTitle].filter(Boolean).map(title=>plain(unseason(title))),hits=[]
  const found=[...html.matchAll(/href="https:\/\/uafix\.net\/serials\/([\w-]+)\/">[\s\S]*?<h2>([^<]*)/g)]
   .filter(m=>!/^(?:multseial|serial|new_uaserial|pro_)/.test(m[1])).map(m=>({slug:m[1],named:m[2].split(' / ').some(name=>wanted.includes(plain(name)))}))
  // Results usually show the original title. Only without a match are other pages worth a request.
  const named=found.filter(item=>item.named),slugs=[...new Set((named.length?named:found).map(item=>item.slug))].slice(0,2)
  for(const [slug,html] of await Promise.all(slugs.map(async slug=>[slug,await this.pages.get(site+'serials/'+slug+'/').catch(()=>'')]))){
   const first=Number(/class="year">(\d{4})/.exec(html)?.[1])
   const names=(/Ориг\. назва:<\/span>([^<]+)/.exec(html)?.[1]||'').split(' / ').map(name=>name.trim()).filter(name=>/[a-z]/i.test(name))
   if(!first||(season>1?first>=year:year&&Math.abs(first-year)>1)){continue}
   const id=JSON.stringify([slug,season,!!dub,media.episodeCount||0])
   if(season>1){
    if(names.some(name=>wanted.includes(plain(name)))){hits.push({id,title:media.romajiTitle||media.englishTitle,subOrDub:dub?'dub':'sub'})}
   }else{
    for(const title of names){hits.push({id,title,subOrDub:dub?'dub':'sub'})}
   }
  }
  return hits
 }
 async findEpisodes(id){
  const [slug,season,dub,count]=JSON.parse(id),home=site+'serials/'+slug+'/',html=await this.pages.get(home)
  // The player sits on the series page, or on the episode pages. The newest one often lists all seasons.
  const newest=[...html.matchAll(/season-(\d+)-episode-(\d+)\//g)].map(m=>[Number(m[1]),Number(m[2])]).sort((a,b)=>b[0]-a[0]||b[1]-a[1])
  // Single files count only if the season's first episode is one: elsewhere players are mixed.
  let single=false
  const places=[async()=>html]
  if(newest.length){places.push(()=>this.pages.get(episodePage(slug,season,1)),()=>this.pages.get(episodePage(slug,...newest[0])))}
  for(const [index,open] of places.entries()){
   const url=player(await open().catch(()=>''))
   if(!url){continue}
   if(/\/vod\//.test(url)){single=single||index===1;continue}
   const list=await listed(this.pages,url,season,dub)
   // More files than AniList has episodes: the site counts parts together.
   if(list.length){return count&&list.length>count?[]:list}
  }
  // Single files do not name their voice. The site only offers them dubbed.
  if(!single||!dub){return []}
  const more=[...html.matchAll(/\?page=(\d+)/g)].map(m=>Number(m[1])),last=Math.min(8,Math.max(1,...more)),found=new Set(numbers(html,season))
  for(let from=2;from<=last;from+=2){
   const texts=await Promise.all([from,from+1].filter(n=>n<=last).map(n=>this.pages.get(home+'?page='+n)))
   for(const text of texts){numbers(text,season).forEach(n=>found.add(n))}
  }
  return count&&found.size>count?[]:[...found].sort((a,b)=>a-b).map(number=>({number,id:episodePage(slug,season,number)}))
 }
 async findEpisodeServer(episode,server){
  let url=episode.id
  if(!/\.m3u8$/.test(url)){
   const open=player(await this.pages.get(url))
   if(!open||!/\/vod\//.test(open)){throw new Error('UAFIX has no open player')}
   url=/file:\s*["'](https:\/\/zetvideo\.net\/[^"']+\.m3u8)["']/.exec(await this.pages.get(open))?.[1]
   if(!url){throw new Error('UAFIX has no video')}
  }
  return {server,headers:{},videoSources:[{url,type:'m3u8',quality:'auto',subtitles:[]}]}
 }
}
