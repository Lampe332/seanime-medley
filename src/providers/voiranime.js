// French dub (VF) and French subtitles burned in (VOSTFR) from voiranime.cx. Own adapter.
const site='https://voiranime.cx/'

const plain=text=>text.replace(/&#8217;|&#0?39;/g,"'").replace(/&#8211;/g,'-').replace(/&amp;/g,'&').trim()
// The site writes "Name 2" where AniList has "Name 2nd Season" or "Name Season 2".
const season=/\s+(?:season (\d+)|(\d+)(?:st|nd|rd|th) season)$/i
function titles(title){
 const m=/^(.+?) ([2-9])$/.exec(title)
 return m?[title,m[1]+' Season '+m[2],m[1]+' '+m[2]+({2:'nd',3:'rd'}[m[2]]||'th')+' Season']:[title]
}
class Provider{
 async search({query,dub}){
  // A search page holds ten entries, so films can hide the series. Its address follows the title.
  const words=query.replace(season,' $1$2')
  const slug=words.normalize('NFKD').toLowerCase().replace(/['’.]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+(dub?'-vf':'')
  const get=url=>openPage(url,site).then(res=>res.text())
  const [html,direct]=await Promise.all([get(site+'?post_type=wp-manga&s='+encodeURIComponent(words)),get(site+'anime/'+slug+'/').catch(()=>'')])
  const hits=[],name=/<title>Regarder gratuitement (.+?) en HD/.exec(direct)?.[1]
  const own=name?'<a href="'+site+'anime/'+slug+'/">'+name+'</a>':''
  for(const m of (own+html).matchAll(/<a href="https:\/\/voiranime\.cx\/anime\/([^"\/]+)\/"[^>]*>([^<]+)<\/a>/g)){
   const title=plain(m[2]),french=/\s*\(VF\)$/i
   if(french.test(title)!==!!dub){continue}
   for(const name of titles(title.replace(french,'').replace(/\s*\(VOSTFR\)$/i,''))){hits.push({id:JSON.stringify([m[1],!!dub]),title:name,subOrDub:dub?'dub':'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const [slug,dub]=JSON.parse(id),html=await (await openPage(site+'anime/'+slug+'/',site)).text(),found=new Map()
  // The language stands at the end of every episode address.
  for(const m of html.matchAll(/href="(https:\/\/voiranime\.cx\/anime\/([^"\/]+)\/[^"\/]*?-(\d+)-(vf|vostfr)\/)"/g)){
   if(m[2]===slug&&(m[4]==='vf')===dub&&!found.has(Number(m[3]))){found.set(Number(m[3]),m[1])}
  }
  return [...found].map(([number,url])=>({number,id:url}))
 }
 async findEpisodeServer(episode,server){
  const html=await (await openPage(episode.id,site)).text()
  const list=/thisChapterSources\s*=\s*(\{.*?\});/.exec(html)?.[1]||''
  // voembed.net is VidMoly under another name.
  const links=[...list.replaceAll('\\/','/').matchAll(/src=\\"([^"\\]+)/g)].map(m=>m[1].replace('//voembed.net/','//vidmoly.biz/'))
  return firstOpen(links,site,server)
 }
}
