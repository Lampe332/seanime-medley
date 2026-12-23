// German dubs of anime films from filmpalast.to, hosted at VOE. Films only, one German track. Own adapter.
const site='https://filmpalast.to/'

const plain=text=>text.replace(/&#0?39;|&#x27;|’/g,"'").replace(/&quot;/g,'"').replace(/&auml;/g,'ä').replace(/&ouml;/g,'ö').replace(/&uuml;/g,'ü').replace(/&amp;/g,'&').replace(/\s*\((?:19|20)\d\d\)$/,'').trim()
const key=text=>text.toLowerCase().replace(/[^a-z0-9äöüß]/g,'')
class Provider{
 async search({query,dub,media,year}){
  if(!dub||media.format!=='MOVIE'||!year){return []}
  // German titles are often only among the synonyms.
  const names=[query,...(media.synonyms||[])].filter(x=>/^[\x20-\x7eäöüÄÖÜß’–]+$/.test(x)&&x.length>3),known=new Set(names.map(key)),hits=new Map()
  for(const name of [...new Set(names)].slice(0,8)){
   const res=await openPage(site+'search/title/'+encodeURIComponent(name.replace(/[/:!?.]+/g,' ').replace(/\s+/g,' ').trim()),site).catch(()=>null)
   if(!res){continue}
   for(const m of (await res.text()).matchAll(/<a href="\/\/filmpalast\.to\/stream\/([a-z0-9-]+)" class="rb" title="([^"]*)"/g)){
    const title=plain(m[2]),short=title.split(/\s+[-–]\s+/)[0]
    const match=[title,short].find(x=>known.has(key(x)))
    if(match&&!/-s\d+e\d+$/.test(m[1])){hits.set(m[1],match)}
   }
   if(hits.size){break}
  }
  return [...hits.keys()].map(slug=>({id:slug+'|'+year,title:query,subOrDub:'dub'}))
 }
 async findEpisodes(id){
  const [slug,year]=id.split('|'),html=await (await openPage(site+'stream/'+slug,site)).text()
  // Remakes and live-action films share titles, so the year has to fit.
  const release=(/ffentlicht: (\d{4})/.exec(html)||[])[1],tag=(/id="release_text"[^>]*>([^&<]*)/.exec(html)||[])[1]||''
  if(Math.abs(Number(release)-Number(year))>1||!/[. ]German[. ]/i.test(tag)||/[. ]Sub(?:bed)?[. ]/i.test(tag)){throw new Error('Filmpalast lists another film')}
  const links=[...new Set([...html.matchAll(/href="(https:\/\/(?:voe\.sx|vidmoly\.[a-z]+|uqload\.[a-z]+)\/[^"]+)"/g)].map(m=>m[1]))]
  if(!links.length){throw new Error('Filmpalast has no open video host')}
  return [{number:1,id:JSON.stringify(links)}]
 }
 async findEpisodeServer(episode,server){return firstOpen(JSON.parse(episode.id),site,server)}
}
