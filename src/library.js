// Subtitles in many more languages, from the open OpenSubtitles library that Stremio uses.
const libraryNames={pob:'por (Brazil)',pom:'por',spl:'spa (Latin America)',zho:'zho (Simplified)',zht:'zho (Traditional)'}
// Streams mostly bring these themselves, so they are fetched last.
const usual=new Set(['en','de','fr','es','it','pt','ar','ru'])
async function loadJson(url){const res=await publicRequest(url,{timeout:3});valid(res.ok);return JSON.parse(await res.text())}
// Everything the library has for this episode. Its seasons follow IMDb, not AniList.
async function libraryList(m,n){
 const {mappings,episodes}=await loadJson('https://api.ani.zip/mappings?anilist_id='+m.id)
 const show=mappings?.imdb_id,ep=episodes?.[n]
 if(!/^tt\d+$/.test(show)){return []}
 // A wrong guess does no harm, the timing check drops it.
 const place=m.format==='MOVIE'?'movie/'+show:'series/'+show+':'+(ep?.seasonNumber??1)+':'+(ep?.episodeNumber??n)
 const {subtitles}=await loadJson('https://opensubtitles-v3.strem.io/subtitles/'+place+'.json')
 // zhe and zhc are bilingual and Cantonese, no label fits them.
 // Seanime Mobile tells formats apart by the end of the address when it saves an episode.
 return (subtitles||[]).filter(x=>!/^zh[ce]$/.test(x.lang)&&!/forced|signs/i.test(x.subtitleFileName)).map(x=>({language:libraryNames[x.lang]||x.lang,url:x.url+'#.srt'}))
}
// Three tries for the wished language, then one per language, then second tries.
function libraryOrder(list){
 const wish=subtitleWish(),turns=new Map()
 return knownTracks(list).map((x,at)=>{
  const turn=turns.get(x.label)||0;turns.set(x.label,turn+1)
  return {...x,rank:(x.code===wish&&turn<3?-1:turn)*1e4+(usual.has(x.code)?5e3:0)+at}
 }).sort((a,b)=>a.rank-b.rank).slice(0,25)
}
// Starts loading while the sources are still being compared.
function openLibrary(m,n){
 const key='klangspur:library:'+m.id+':'+n,store=typeof $store==='undefined'?null:$store,entry=store?.get(key)
 const shelf=entry&&entry.until>Date.now()?JSON.parse(entry.data):{list:null,lines:{}}
 shelf.until=Infinity
 shelf.save=()=>{if(shelf.list){store?.set(key,{until:Date.now()+600_000,data:JSON.stringify({list:shelf.list,lines:shelf.lines})})}}
 const fill=async()=>{
  shelf.list||=await libraryList(m,n)
  const open=libraryOrder(shelf.list).filter(x=>!shelf.lines[x.t.url])
  // The library allows about six new files at once and four more per second.
  const load=async()=>{
   while(open.length&&Date.now()<shelf.until){
    const {t}=open.shift(),res=await publicRequest(t.url,{timeout:3}).catch(()=>null)
    if(res?.ok){shelf.lines[t.url]=lineStarts(await res.text())}
    // Without a clock there is no way to wait, so a refusal ends it.
    if(!ownTimer){if(res?.status===429){return}continue}
    await within(new Promise(()=>{}),res?.status===429?1:0.4).catch(()=>null)
   }
  }
  await Promise.all([load(),load(),load()])
 }
 shelf.done=fill().catch(()=>null)
 return shelf
}
// Every file was made for some other release, so each one is compared with the stream's own tracks.
async function libraryTracks(m,n,base,starts){
 const shelf=m.library||=openLibrary(m,n)
 // Whatever is there by then counts, the next start has the rest.
 const wait=base.some(x=>x.code===subtitleWish())?0.5:1
 shelf.until=Math.min(shelf.until,Date.now()+wait*1000)
 // Translators split lines differently, a second own track catches more matches.
 const own=[...base].sort((a,b)=>Number(b.code==='en')-Number(a.code==='en')).slice(0,2)
 const [refs]=await Promise.all([within(Promise.all(own.map(x=>starts(x.t).catch(()=>[]))),4),within(shelf.done,wait).catch(()=>null)])
 shelf.save()
 return libraryOrder(shelf.list||[]).filter(x=>refs.some(ref=>sameTiming(shelf.lines[x.t.url]||[],ref)))
}
