// Spanish dub (Latino first, then Castellano) and Spanish subtitles burned in from anime-jl.net. Own adapter.
const site='https://www.anime-jl.net/'

const plain=text=>text.replace(/&#0?39;|&#8217;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
const page=url=>openPage(url,site).then(res=>res.text())
// A bare "Español" at the end is the Castellano dub too.
const spoken=/\s+(?:(?:Audio\s+)?Español\s+)?(Latino|Castellano|Español)(?:\s*\(.*)?$/i
// "Name Temporada 2" is "Name Season 2" or "Name 2nd Season" on AniList.
function titles(title){
 const bare=title.replace(/\s*\(TV\)/i,'').replace(/^(.+\S)\s*\((?!\d{4}\))[^)]+\)$/,'$1')
 const m=/^(.+?) Temporada (\d+)$/i.exec(bare)
 return m?[m[1]+' Season '+m[2],m[1]+' '+m[2]+({2:'nd',3:'rd'}[m[2]]||'th')+' Season',m[1]+' '+m[2]]:[bare]
}
// Later seasons name their arc in the description: "Descargar Name: Arc Latino MEGA ..., Other name: Arc, ...".
function arcs(text){
 const list=/Descargar ([^<]+)/.exec(text)?.[1].replace(/&nbsp;/g,' ').replace(/&ntilde;/g,'ñ').split(',').slice(0,-1)||[]
 return list.map(name=>plain(name).replace(/\s+MEGA\b.*$/,'').replace(/\s+(?:Sub|Audio)\s.*$/i,'').replace(spoken,'')).filter(name=>/^[\w' !.-]{4,}: [\w' :!.-]{4,}$/.test(name))
}
class Provider{
 async search({query,dub}){
  const words=query.replace(/\s+(?:season \d+|\d+(?:st|nd|rd|th) season)$/i,'')
  const ask=text=>page(site+'animes?q='+encodeURIComponent(text)),found=new Map()
  let html=await ask(words)
  // The search only knows the site's own names, so an arc title is asked again without the arc.
  if(!html.includes("<h3 class='Title'>")&&words.includes(': ')){html=await ask(words.split(': ')[0])}
  for(const m of html.matchAll(/<a href='https:\/\/www\.anime-jl\.net\/anime\/(\d+\/[^'"\/]+)'>(?:(?!<\/a>)[\s\S])*?<h3 class='Title'>([^<]+)<\/h3>([\s\S]*?)<\/article>/g)){
   const name=plain(m[2]),voice=spoken.exec(name)?.[1].toLowerCase()
   if(!!voice!==!!dub){continue}
   const title=name.replace(spoken,'')
   if(!found.has(title)){found.set(title,{paths:[],names:/ Temporada \d+$/i.test(title)?[...titles(title),...arcs(m[3])]:titles(title)})}
   const paths=found.get(title).paths
   if(voice==='latino'){paths.unshift(m[1])}else{paths.push(m[1])}
  }
  return [...found.values()].flatMap(({paths,names})=>[...new Set(names)].map(name=>({id:JSON.stringify(paths),title:name,subOrDub:dub?'dub':'sub'})))
 }
 async findEpisodes(id){
  const lists=await Promise.all(JSON.parse(id).slice(0,2).map(async path=>{
   const rows=/var episodes = (\[\[.*?\]),?\];/.exec(await page(site+'anime/'+path).catch(()=>''))
   return new Map((rows?JSON.parse(rows[1]+']'):[]).filter(row=>Number.isInteger(Number(row[0]))).map(row=>[Number(row[0]),site+'anime/'+path+'/'+row[1]]))
  }))
  // The longer list leads, the other dialect only stands in when a player is gone.
  lists.sort((a,b)=>b.size-a.size)
  return [...lists[0].keys()].map(number=>({number,id:JSON.stringify(lists.map(list=>list.get(number)).filter(Boolean))}))
 }
 async findEpisodeServer(episode,server){
  for(const url of JSON.parse(episode.id)){
   try{
    const html=await page(url),links=[...html.matchAll(/video\[\d+\]\s*=\s*'<iframe[^>]*?src="(https:\/\/[^"]+)"/g)].map(m=>m[1])
    return await firstOpen(links,site,server)
   }catch{}
  }
  throw new Error('No open player')
 }
}
