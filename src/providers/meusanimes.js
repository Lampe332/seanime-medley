// Portuguese dub (dublado) and Portuguese subtitles burned in (legendado) from meusanimes.blog. Own adapter.
const site='https://meusanimes.blog/',player='https://serv01.meusdoramas.club/'

const plain=text=>text.replace(/&#8217;|&#0?39;/g,"'").replace(/&#8211;/g,'-').replace(/&quot;/g,'"').replace(/&amp;/g,'&').trim()
const page=url=>openPage(url,site).then(res=>res.text())
const season=/\s+(?:season (\d+)|(\d+)(?:st|nd|rd|th) season)$/i
// Pages that append a later run or an extra to season 1: last episode of the real season.
const last={'demon-slayer-kimetsu-no-yaiba':26,'steinsgate':24}
const frame=/<iframe[^>]*src="https:\/\/serv01\.meusdoramas\.club\/#\/video\/(\d+)\/(\d+)\/(\d+)/

class Provider{
 async search({query,dub,year}){
  const asked=season.exec(query),part=Number(asked?.[1]||asked?.[2]||1)
  const words=query.replace(season,'').replace(/×/g,' x ').replace(/\s*\(\d{4}\)$/,'')
  const html=await page(site+'?s='+encodeURIComponent(words+(dub?' dublado':''))),hits=[]
  for(const m of html.matchAll(/<div class="title">\s*<a href="https:\/\/meusanimes\.blog\/([^"]+?)\/?">([^<]+)<\/a>([\s\S]{0,300})/g)){
   const found=plain(m[2]),spoken=/\s*[([]?Dublado[)\]]?$/i
   if(spoken.test(found)!==!!dub){continue}
   const made=Number(/<span class="year">(\d{4})/.exec(m[3])?.[1])
   if(part===1&&made&&year&&Math.abs(made-year)>1){continue}
   const title=found.replace(spoken,'').replace(/\s*Legendado$/i,''),id=JSON.stringify([m[1],part])
   // One page holds all seasons, the wanted one is picked from its list.
   const names=part===1?[title]:[title+' Season '+part,title+' '+part+({2:'nd',3:'rd'}[part]||'th')+' Season']
   for(const name of names){hits.push({id,title:name,subOrDub:dub?'dub':'sub'})}
  }
  return hits
 }
 async findEpisodes(id){
  const [path,part]=JSON.parse(id),html=await page(site+path+'/'),found=new Map(),end=part===1&&last[path.replace(/^a\//,'').replace(/-dublado$/,'')]||Infinity
  for(const m of html.matchAll(/class='numerando'>(\d+) - (\d+)<\/div>\s*<div class='episodiotitle'>\s*<a href='(https:\/\/meusanimes\.blog\/e\/[^']+)'/g)){
   if(Number(m[1])===part&&Number(m[2])<=end&&!found.has(Number(m[2]))){found.set(Number(m[2]),m[3])}
  }
  if(!found.size&&part===1&&frame.test(html)){return [{number:1,id:site+path+'/'}]}
  return [...found].map(([number,url])=>({number,id:url}))
 }
 async findEpisodeServer(episode,server){
  const m=frame.exec(await page(episode.id))
  if(!m){throw new Error('No open player')}
  const res=await openPage(player+'posts/get-video.php?episode_number='+m[3]+'&season_number='+m[2]+'&tmdb='+m[1],player)
  const link=(await res.json()).videoUrl
  if(typeof link!=='string'||!/^https:\/\/www\.blogger\.com\/video\.g\?token=/.test(link)){throw new Error('No open player')}
  return {server,headers:{'User-Agent':browserAgent},videoSources:await blogger(link)}
 }
}
