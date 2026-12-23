class Provider extends Catalogue {
 async search(opts){
  if(!opts.dub){return []}
  const mode=opts.audio==='en'?'va':'vf'
  const hits=await super.search(opts)
  return hits.filter(hit=>hit.title.endsWith(': Saison 1')&&/\/saison1\/(vostfr|vf|va)\/?$/.test(hit.id))
   .map(hit=>({...hit,title:hit.title.replace(/: Saison 1$/,''),id:hit.id.replace(/(vostfr|vf|va)\/?$/,mode+'/'),subOrDub:'dub'}))
 }
 async findEpisodeServer(episode,server){
  const {base,lang,index}=JSON.parse(episode.id)
  if(!['va','vf'].includes(lang)||index+1!==episode.number){return null}
  const links=await this.loadLang(base,lang)
  const readers=parseLecteurs(await this.fetchPage(pageUrl(base,lang)))
  for(const list of links?.lists||[]){
   const id=list[index]
   const host=links.meta[id]?.[0]
   if(!host||serverNameFor(host,readers).toLowerCase()!=='vidmoly'){continue}
   const url=await this.resolveLink(base,lang,id)
   if(!/^https:\/\/(?:[a-z0-9-]+\.)?(?:ansembed\.net|vidmoly\.[a-z]+)\//i.test(url)){continue}
   const video=await extractVidmoly(url,lang.toUpperCase())
   if(video.sources.length){video.sources[0].quality='Auto '+lang.toUpperCase();return {server,headers:video.headers,videoSources:video.sources}}
  }
  return null
 }
}
