// Hindi, Tamil, Telugu, Malayalam, Kannada, English and Japanese on one multi-track stream from animesalt.cx. Own adapter.
const site='https://animesalt.cx/'
const tracks={hi:'hin',ta:'tam',te:'tel',ml:'mal',kn:'kan',en:'eng',ja:'jpn'}

const plain=text=>text.replace(/&#0?39;|&#8217;|&#8216;/g,"'").replace(/&#821[12];/g,'-').replace(/&quot;|&#822[01];/g,'"').replace(/&amp;|&#0?38;/g,'&').replace(/<[^>]+>/g,'').trim()
const page=url=>openPage(url,site).then(res=>res.text())
const key=text=>String(text||'').normalize('NFD').toLowerCase().replace(/×/g,'x').replace(/[^a-z0-9\u3040-\u9fff]/g,'')
const mark=/\b(?:season \d+|\d+(?:st|nd|rd|th) season|(?:the )?final season|part \d+|\d+(?:st|nd|rd|th) part|cour \d+|\d+(?:st|nd|rd|th) cour)\b/gi
const bare=text=>String(text||'').replace(/\((?:\d{4}|TV)\)/gi,'').replace(/\b(?:the )?movie\b/gi,'').replace(mark,'').replace(/[\s:-]+$/,'').trim()
const head=text=>bare(text).split(/: | -|: ?$/)[0].replace(/[‘’]/g,"'").replace(/[.!]+$/,'').trim()
const seasonOf=text=>{const m=/\bseason (\d+)|\b(\d+)(?:st|nd|rd|th) season/i.exec(text||'');return m?Number(m[1]||m[2]):0}
// "Show: Some Arc" may stand for a later part of "Show", "Show: Another Story" may not.
const arc=/(?:\barc\b|\bhen\b|-hen\b|\bchapter\b|\bcour\b)/i

// One row per episode: place in the whole show, season and number on the site.
function rowsOf(html,skipSub){
 const rows=new Map(),ends=new Set()
 let last=0
 for(const m of html.matchAll(/data-season="(\d+)"[^>]*>\s*Season \d+[^<\d]*(\d+)\s*-\s*(\d+)\s*\((\d+)\)([^<]*)</g)){
  const [season,from,to,count]=m.slice(1,5).map(Number)
  if(!season||to<from){continue}
  // Either every season starts at 1 or the numbers run on through the whole show.
  const shift=from>1?0:last,whole=count===to-from+1
  // Seasons marked [Sub] only have Japanese players.
  if(whole&&!(skipSub&&/\[Sub\]/i.test(m[5]))){
   for(let e=from;e<=to;e++){if(!rows.has(e+shift)){rows.set(e+shift,[season,e])}}
  }
  last=Math.max(last,to+shift);ends.add(last)
 }
 return {rows,ends,last}
}
// Where the AniList entry starts in the whole show and how far it goes.
function blockOf(show,media,zip,later,cut,open,sameYear){
 const {rows,ends,last}=show,known=media.episodeCount>0
 const own=Object.keys(zip?.episodes||{}).filter(name=>/^\d+$/.test(name)).length,count=known?media.episodeCount:own
 const first=zip?.episodes?.['1'],same=(place,ep)=>{const row=rows.get(place);return !!row&&!!ep&&row[0]===ep.seasonNumber&&row[1]===ep.episodeNumber}
 let start=first?.absoluteEpisodeNumber||0
 if(!start&&first){for(const [place] of rows){if(same(place,first)){start=place;break}}}
 if(!start){
  // Without the mapping only a whole season of exactly this length is certain.
  const wanted=media.titleSeason||1
  if(cut||!known){return null}
  const own=[...rows].filter(([,row])=>row[0]===wanted).map(([place])=>place)
  if(own.length===count){return [own[0],own.at(-1)]}
  return !media.titleSeason&&last===count?[1,last]:null
 }
 if((later||cut)&&start===1){return null}
 const end=known?start+count-1:last
 if(end>last&&!open){return null}
 const stop=Math.min(end,last)
 if(stop<start){return null}
 // The site may keep two seasons as one, then the end has to be the end of a season.
 if(start>1&&!ends.has(start-1)&&!same(start,first)&&!(known&&stop===end&&ends.has(end))){return null}
 if(open||ends.has(stop)){return [start,stop]}
 // A first half of a season needs the very year too, or an older show of the same name would fit.
 return (start>1||sameYear)&&!cut&&same(start,first)&&same(stop,zip.episodes[count])?[start,stop]:null
}
async function getVideo(html){
 const m=/<iframe[^>]*?src="(https:\/\/[^/"]+)\/video\/([0-9a-f]{32})/.exec(html)
 if(!m){throw new Error('No open player')}
 const res=await fetch(m[1]+'/player/index.php?data='+m[2]+'&do=getVideo',{method:'POST',headers:{'User-Agent':browserAgent,'X-Requested-With':'XMLHttpRequest',Referer:m[1]+'/video/'+m[2]}})
 const url=res.ok&&(await res.json()).videoSource
 if(!/^https:\/\/[^"\s]+\.m3u8/.test(url||'')){throw new Error('No open stream')}
 return {url,player:m[1]+'/video/'+m[2]}
}
// The files are SRT with an image name, the player goes by the ending.
async function subtitlesOf(player){
 const list=/playerjsSubtitle\s*=\s*"([^"]*)"/.exec(await page(player))?.[1]||''
 // The first English file is the full one, the others can be signs or captions.
 const files=[...list.matchAll(/\[([^\]]+)\](https:\/\/[^,"\s]+)/g)],main=files.findIndex(m=>/english/i.test(m[1]))
 return files.map((m,i)=>({id:'salt-'+i,url:m[2]+'#.srt',language:m[1],isDefault:i===main}))
}
class Provider{
 async search({query,dub,audio,media,year}){
  const film=media.format==='MOVIE',names=[media.englishTitle,media.romajiTitle].filter(Boolean)
  // The site uses English names, so they are asked first.
  const words=head(names.length>1&&query===media.romajiTitle?names[0]:names.at(-1))
  const [html,zip]=await Promise.all([
   page(site+'?s='+encodeURIComponent(words)),
   film?null:fetch('https://api.ani.zip/mappings?anilist_id='+media.id).then(res=>res.ok?res.json():null).catch(()=>null)
  ])
  const all=[...names,...(media.synonyms||[]),zip?.titles?.en].filter(Boolean),full=new Set(all.map(text=>key(bare(text))).filter(Boolean))
  const cuts=new Set(all.flatMap(text=>{const at=bare(text).lastIndexOf(': ');return at>0&&arc.test(text.slice(at))?[key(bare(text).slice(0,at))]:[]}))
  const found=[...html.matchAll(/class="entry-title"[^>]*>([\s\S]*?)<\/h2>[\s\S]*?href="https:\/\/animesalt\.cx\/(series|movies)\/([^/"]+)\/"/g)]
   .filter(m=>(m[2]==='movies')===film).map(m=>({name:key(bare(plain(m[1]))),slug:m[3]}))
  const exact=found.filter(x=>full.has(x.name)),cut=!exact.length,fits=cut&&!film?found.filter(x=>cuts.has(x.name)):exact
  if(new Set(fits.map(x=>x.slug)).size!==1){return []}
  const {slug}=fits[0],show=await page(site+(film?'movies/':'series/')+slug+'/')
  const shown=Number(/>\s*((?:19|20)\d\d)\s*</.exec(show.replace(/<(script|style)[\s\S]*?<\/\1>/g,''))?.[1]||0),wanted=media.startDate?.year||year
  const give=list=>[{id:JSON.stringify({slug,lang:dub?audio:'ja',list}),title:media.romajiTitle,subOrDub:dub?'dub':'sub'}]
  if(film){return shown&&wanted&&Math.abs(shown-wanted)>1?[]:give([[1]])}
  const running=media.status!=='FINISHED',open=running||wanted>=new Date().getFullYear()-1
  const list=rowsOf(show,running),titleSeason=Math.max(...names.map(seasonOf))
  const later=titleSeason>1||names.some(text=>/final season|\bpart [2-9]|[2-9](?:nd|rd|th) (?:part|cour)|\bcour [2-9]/i.test(text))
  const block=blockOf(list,{...media,titleSeason},zip,later,cut,open,!!shown&&shown===wanted)
  if(!block||(block[0]===1&&shown&&wanted&&Math.abs(shown-wanted)>1)){return []}
  const rows=[...list.rows].filter(([place])=>place>=block[0]&&place<=block[1]).map(([place,[s,e]])=>[place-block[0]+1,s,e])
  return rows.length?give(rows):[]
 }
 async findEpisodes(id){
  const {slug,lang,list}=JSON.parse(id)
  return list.map(([number,s,e])=>({number,id:JSON.stringify({url:site+(s?'episode/'+slug+'-'+s+'x'+e:'movies/'+slug)+'/',lang})}))
 }
 async findEpisodeServer(episode,server){
  const {url,lang}=JSON.parse(episode.id),video=await getVideo(await page(url))
  const headers={'User-Agent':browserAgent}
  const [list,subtitles]=await Promise.all([
   fetch(video.url,{headers}).then(res=>{if(!res.ok){throw new Error('Stream '+res.status)}return res.text()}),
   lang==='ja'?subtitlesOf(video.player):[]
  ])
  const voices=[...list.matchAll(/TYPE=AUDIO[^\n]*?LANGUAGE="(\w+)"/g)].map(m=>m[1])
  if(tracks[lang]&&!voices.includes(tracks[lang])){throw new Error('Language missing')}
  if(lang==='ja'&&!subtitles.length){throw new Error('No subtitles')}
  return {server,headers,videoSources:[{url:video.url,type:'m3u8',quality:'auto',subtitles,klangspurPlaylist:list}]}
 }
}
