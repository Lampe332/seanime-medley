// French dub (VF) and French subtitles burned in (VOSTFR) from voiranime.rip. Own adapter.
const site='https://voiranime.rip/'

const plain=text=>text.replace(/&#8217;|&#0?39;|’/g,"'").replace(/&amp;/g,'&').trim()
const key=text=>plain(text).toLowerCase().replace(/[^a-z0-9]/g,'')
const season=/\s+(?:season (\d+)|(\d+)(?:st|nd|rd|th) season)$/i
// Shows the site files under a French or shorter name, some arcs under a season number.
const french={attackontitan:'LAttaque des Titans',theapothecarydiaries:"Les Carnets de l'apothicaire",frierenbeyondjourneysend:'Frieren',tokyorevengerswarofthethreetitansarc:['Tokyo Revengers',4]}
// These lists continue with the OVAs after the last TV episode.
const lengths={'hunter-x-hunter-1999-1':62,'steinsgate-1':24}
// VidMoly runs under several names, VOE under made-up ones that keep the video id.
const players=html=>[...new Set([...html.matchAll(/<option value="(https:\/\/[^"]+)"/g)].map(m=>m[1]
 .replace(/\/\/(?:ansembed|voembed)\.net\//,'//vidmoly.biz/')
 .replace(/^https:\/\/[a-z]{12,}\.com\/e\/([a-z0-9]{12})$/,'https://voe.sx/e/$1')))]
class Provider{
 async search({query,dub,year,media}){
  let base=plain(query),wanted=1
  const alias=french[key(base.replace(season,''))],numbered=season.exec(base)
  if(numbered){wanted=Number(numbered[1]||numbered[2]);base=base.replace(season,'')}
  if(alias){[base,wanted]=Array.isArray(alias)?alias:[alias,wanted]}
  // The search only finds plain letters, not the multiplication sign of some titles.
  base=base.replace(/×/g,' x ').replace(/\s+/g,' ')
  const undated=text=>text.replace(/\s*\(\d{4}\)$/,'')
  // The site sets its colons apart, so only the longest part of a title is asked for.
  const part=undated(base).split(/\s*:\s*/).sort((a,b)=>b.length-a.length)[0]
  const res=await publicRequest(site+'template-php/defaut/fetch.php',{method:'POST',headers:{'User-Agent':browserAgent,'Content-Type':'application/x-www-form-urlencoded',Referer:site},body:'query='+encodeURIComponent(part)})
  const hits=[]
  for(const [,slug,name] of (await res.text()).matchAll(/<a href="\/([^"\/]+)\/" class="va-search-result"[\s\S]*?va-search-result-title">([^<]+)</g)){
   // Remakes carry their year, which has to be the year of this show.
   const title=plain(name),dated=/\s*\((\d{4})\)$/.exec(title)
   if((dated&&Number(dated[1])!==year)||key(undated(title))!==key(undated(base))){continue}
   const html=await (await openPage(site+slug+'/',site)).text()
   const parts=[...new Set([...html.matchAll(/href="\/([^"\/]+)\/([^"\/]+)\/"/g)].filter(m=>m[1]===slug).map(m=>m[2]))]
   const sagas=parts.filter(part=>/^saga-\d+-.*-episode-\d+-a/.test(part))
   const own=wanted===1&&sagas.length?sagas:parts.filter(part=>part==='saison-'+wanted||part==='saison-'+wanted+'-avec-fillers'||(wanted===1&&(part==='avec-fillers'||key(part)===key(title)))).slice(0,1)
   if(own.length){hits.push({id:JSON.stringify([slug,own,!!dub]),title:query,subOrDub:dub?'dub':'sub'})}
  }
  if(!hits.length&&media&&/^(?:OVA|ONA|SPECIAL)$/.test(media.format)){return this.appended(query,dub,media)}
  return hits
 }
 // Some lists go on with the OVAs after the last TV episode. The place of an OVA is only certain if
 // the lengths of the series and of everything made after it add up to exactly this list.
 async appended(query,dub,media){
  const {family}=await aniMedia(media),at=family.findIndex(show=>show.id===media.id)
  let from=at-1
  while(from>=0&&family[from].format!=='TV'){from--}
  if(from<0){return []}
  let sum=0,skip=0
  const totals=[]
  for(let i=from;i<family.length;i++){
   if(!family[i].episodes||(i>from&&family[i].date===family[i-1].date)){break}
   if(i===at){skip=sum}
   sum+=family[i].episodes
   if(i>=at){totals.push(sum)}
  }
  if(!totals.length){return []}
  for(const title of new Set(family[from].titles)){
   const found=await this.search({query:title,dub,year:family[from].year})
   if(found.length){return found.map(hit=>({...hit,title:query,id:JSON.stringify([...JSON.parse(hit.id),{skip,count:family[at].episodes,totals}])}))}
  }
  return []
 }
 async findEpisodes(id){
  const [slug,parts,dub,range]=JSON.parse(id),lang=dub?'vf':'vostfr',found=new Map()
  await Promise.all(parts.map(async part=>{
   const start=Number(/-episode-(\d+)-a/.exec(part)?.[1]||1),home=site+slug+'/'+part+'/'
   // A part that is missing in this language has no page, any other error counts.
   const page=await openPage(home+'episode-'+start+'/'+lang+'/',site).catch(error=>{if(/\b404\b/.test(error.message)){return null}throw error})
   if(!page){return}
   const html=await page.text()
   // Without a player on the first page this language does not exist.
   if(!players(html).length){return}
   for(const m of html.matchAll(/\/episode-(\d+)\/(vf|vostfr)\/"/g)){
    const number=Number(m[1])
    if(m[2]===lang&&(range||number<=(lengths[slug]||9999))){found.set(number,home+'episode-'+number+'/'+lang+'/')}
   }
  }))
  const list=[...found].sort((a,b)=>a[0]-b[0]).map(([number,url])=>({number,id:url}))
  if(!range){return list}
  if(!range.totals.includes(list.length)||list.at(-1).number!==list.length){return []}
  const own=list.slice(range.skip,range.skip+range.count).map(ep=>({...ep,number:ep.number-range.skip}))
  // The language can end with the TV series.
  return players(await (await openPage(own[0].id,site)).text()).length?own:[]
 }
 async findEpisodeServer(episode,server){
  return firstOpen(players(await (await openPage(episode.id,site)).text()),site,server)
 }
}
