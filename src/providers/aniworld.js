// German dubs and subtitles from aniworld.to, hosted at VOE and VidMoly. Own adapter.
// AniWorld cuts shows into other seasons than AniList. The episode titles in api.ani.zip tell
// which rows of a show belong to an entry, the IMDb number tells whether it is the right show.
const site='https://aniworld.to'

const plain=text=>(text||'').replace(/&#0?39;|&#x27;|[’‘`´]/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/×/g,'x').trim()
const split=text=>plain(text).replace(/\[[^\]]*\]/g,' ').normalize('NFD').replace(/[\u0300-\u036f']/g,'').toLowerCase().split(/[^a-z0-9ß]+/).filter(Boolean)
// Long shows compare the same titles over and over and Seanime runs scripts slowly: One Piece took
// seconds. So each title is taken apart only once.
const taken=new Map()
function parts(text){
 let entry=taken.get(text)
 if(!entry){
  const list=split(text)
  entry={list,set:new Set(list),key:list.join('').replace(/^the(?=.)/,'')}
  if(taken.size>=6000){taken.clear()}
  taken.set(text,entry)
 }
 return entry
}
const words=text=>parts(text).list
const key=text=>parts(text).key
// Share of common words, 0 to 1. Romanised names and translations vary a little.
function alike(a,b){
 const x=parts(a).set,y=parts(b).set
 if(!x.size||!y.size){return 0}
 return key(a)===key(b)?1:2*[...x].filter(word=>y.has(word)).length/(x.size+y.size)
}
// The show's name without season, part or subtitle.
function shorten(name){
 const cut=plain(name).replace(/\s*[:(-]?\s*(?:\b(?:the )?final season|\bseason \d|\b\d+(?:st|nd|rd|th) season|\bpart \d|\bcour \d|\b[iv]+$| \d$|\(\d{4}\)).*$/i,'').split(/:\s| -|- | – |~/)[0].replace(/[.!?\s]+$/,'')
 return cut.length>2?cut:plain(name)
}
function pause(seconds){
 if(typeof $store!=='undefined'){$store.set('klangspur:slow:34',Date.now()+(seconds||60)*1000)}
 throw new Error('AniWorld asks for a pause')
}
async function load(path){
 const res=await publicRequest(site+path,{timeout:7,headers:{'User-Agent':browserAgent,Referer:site+'/'}})
 if(res.status===429){
  pause(Number(res.headers?.['Retry-After']||res.headers?.['retry-after']))
 }
 if(res.status===404){return null}
 if(!res.ok){throw new Error('HTTP '+res.status+' aniworld.to')}
 return res
}
// The dub and the subtitles of a show need the same pages at the same time. Taking twenty of them
// apart holds up all answers for a second, so the result is kept for a minute.
const ready=new Map()
async function once(name,load,read){
 const kept=()=>{const entry=ready.get(name);return entry&&entry.until>Date.now()&&entry.value}
 const raw=!kept()&&await load()
 if(kept()){return kept()}
 const value=raw&&read(raw)
 if(value){
  if(ready.size>=60){ready.clear()}
  ready.set(name,{until:Date.now()+60_000,value})
 }
 return value
}
const titles={eng:/episode-title-eng"[^>]*title="([^"]*)"/,ger:/episode-title-ger"[^>]*title="([^"]*)"/}
// One season page: the show's name, year and IMDb number, its seasons and episodes.
function readShow(html){
 // The links to the seasons stand above the episodes. A page has up to a million characters.
 const at=html.indexOf('<tr'),top=at<0?html:html.slice(0,at)
 const rows=[]
 for(const part of html.split('<tr').slice(1)){
  const path=/\/anime\/[^/'"]+\/staffel-\d+\/episode-\d+/.exec(part)?.[0]
  if(!path){continue}
  const title=kind=>plain(titles[kind].exec(part)?.[1])
  const chips=part.split('lang-chip lang-chip--').slice(1).filter(chip=>chip.includes('#icon-flag-german"'))
  const english=title('eng')
  rows.push({path,english,german:title('ger'),note:Number(/\[(?:JP )?Episode 0*(\d+)\]/i.exec(english)?.[1]||0),
   dub:chips.some(chip=>chip.startsWith('dub')),sub:chips.some(chip=>chip.startsWith('sub')),coming:/class="[^"]*\bupcoming\b/.test(part.slice(0,300))})
 }
 return {rows,name:plain(/<h1[^>]*>([^<]*)</.exec(html)?.[1]),year:Number(/href="\/jahr\/(\d{4})"/.exec(html)?.[1]),
  imdb:/imdb\.com\/title\/(tt\d+)/.exec(html)?.[1],seasons:[...new Set([...top.matchAll(/href="\/anime\/[^"/]+\/staffel-(\d+)"/g)].map(m=>Number(m[1])))].sort((a,b)=>a-b)}
}
// AniWorld counts the halves of a long episode as two, the note "[Episode 12]" has the real number.
// Null unless every row has a note and they run upwards from 1. An episode in parts is left out,
// no part is the whole episode.
function countByNote(rows){
 const halves=new Map()
 let last={note:0}
 for(const row of rows){
  if(!row.note||row.note<last.note||(!last.note&&row.note!==1)||(row.note===last.note&&halfName(row)!==halfName(last))){return null}
  halves.set(row.note,(halves.get(row.note)||0)+1)
  last=row
 }
 return halves.size?new Map(rows.filter(row=>halves.get(row.note)===1).map(row=>[row.note,row])):null
}
const halfName=row=>key(row.english.replace(/\([^)]*\)/g,''))
// Names such as "Episode 5" say nothing.
const named=title=>/^(?:(?:episode|folge|tba|tbd)\s*\d*)?$/i.test(plain(title))?'':title
const sameTitle=(row,wanted)=>Math.max(alike(row.english,wanted.english),alike(row.german,wanted.german))>=0.6
// Finds the run of rows whose titles are those of the entry. Returns the rows by episode number
// and how many of the titles that can be compared agree.
function findRun(rows,wanted,starts){
 const places=new Map(),tries=new Set(starts)
 rows.forEach((row,at)=>[row.english,row.german].forEach(title=>key(title)&&places.set(key(title),at)))
 wanted.forEach((item,i)=>[item.english,item.german].forEach(title=>places.has(key(title))&&tries.add(places.get(key(title))-i)))
 let best={hits:0,seen:0,share:0,late:0,run:new Map()}
 for(const start of tries){
  const pairs=wanted.map((item,i)=>[item,rows[start+i]]).filter(pair=>pair[1])
  const seen=pairs.filter(([item,row])=>(item.english&&key(row.english))||(item.german&&key(row.german)))
  const hits=seen.map(([item,row])=>sameTitle(row,item)),count=hits.filter(Boolean).length
  // A row too many in the middle would move the rest, so the second half counts on its own.
  const second=hits.slice(Math.floor(hits.length/2))
  if(count>best.hits||!best.run.size){best={hits:count,seen:seen.length,share:count/(seen.length||1),late:second.filter(Boolean).length/(second.length||1),run:new Map(pairs.map(([item,row])=>[item.n,row]))}}
 }
 return best
}

class Provider{
 async search({dub,media}){
  const zip=await this.numbers(media.id)
  const names=[media.englishTitle,media.romajiTitle,zip.titles.de,zip.titles.en,...(media.synonyms||[]).filter(name=>/^[\x20-\u024f’‘–]+$/.test(name))].filter(Boolean).map(plain)
  const known=new Set(names.map(key)),short=new Set(names.map(name=>key(shorten(name))))
  const opening=zip.wanted[0],first=!opening||(opening.season||1)===1&&(opening.episode||1)===1,film=media.format==='MOVIE'
  // A film is often listed at its show, whose name is the start of the film's.
  const starts=film?names.slice(0,2).map(name=>name.split(' ').slice(0,4).join(' ')):[]
  starts.forEach(name=>short.add(key(name)))
  const tried=new Set()
  let problem=new Error('AniWorld does not list this show')
  for(const term of [...new Set([...names.map(shorten).slice(0,film?3:6),...starts,...names])].slice(0,6)){
   const res=await load('/api/search/suggest?term='+encodeURIComponent(term))
   const shows=(res&&(await res.json()).shows||[]).map(show=>{
    const titles=[show.name,show.alt].map(key).filter(Boolean),far=media.startDate.year?show.year-media.startDate.year:0
    const rank=titles.some(t=>known.has(t))?3:titles.some(t=>short.has(t))?2:titles.some(t=>[...short].some(s=>t.startsWith(s)||s.startsWith(t)))?1:0
    return {slug:/^\/anime\/([^/]+)$/.exec(show.url)?.[1],rank:rank+(first&&Math.abs(far)<2?2:0),far}
   }).filter(show=>show.slug&&show.rank&&!tried.has(show.slug)&&show.far<2&&(!first||film||show.far>-3)).sort((a,b)=>b.rank-a.rank).slice(0,3)
   for(const {slug} of shows){
    tried.add(slug)
    const id=JSON.stringify({slug,dub,film,id:media.id,count:media.episodeCount,year:media.startDate.year,names:names.slice(0,8)})
    try{await this.findEpisodes(id);return [{id,title:media.romajiTitle,url:site+'/anime/'+slug,subOrDub:dub?'dub':'sub'}]}
    catch(error){problem=error;if(/pause|no German/.test(error.message)){throw error}}
   }
  }
  throw problem
 }
 // What the entry's episodes are called and where TheTVDB has them.
 async numbers(id){
  const load=async()=>{const res=await publicRequest('https://api.ani.zip/mappings?anilist_id='+id,{timeout:6});return res.ok&&res.text()}
  return await once('zip:'+id,load,text=>this.readNumbers(JSON.parse(text)))||this.readNumbers({})
 }
 readNumbers(data){
  const wanted=Object.entries(data.episodes||{}).filter(([n])=>Number(n)>0).map(([n,ep])=>({n:Number(n),season:ep.seasonNumber,episode:ep.episodeNumber,english:named(ep.title?.en),german:named(ep.title?.de)})).sort((a,b)=>a.n-b.n)
  return {titles:data.titles||{},imdb:data.mappings?.imdb_id,wanted}
 }
 findEpisodes(id){
  this.lists||={}
  return this.lists[id]||=this.list(JSON.parse(id))
 }
 async list(entry){
  const zip=await this.numbers(entry.id),wanted=entry.count>0?zip.wanted.slice(0,entry.count):zip.wanted
  const found=entry.film||(wanted.length&&wanted.every(item=>item.season===0))?await this.findExtras(entry,zip,wanted):await this.findSeries(entry,zip,wanted)
  const has=([,row])=>entry.dub?row.dub:row.sub,out=[...found].filter(([,row])=>!row.coming),german=out.filter(has)
  // German for some episodes of a finished show: all are listed, the missing ones fail when opened
  // and Medley asks another source for them. New dubs still grow, there the list tells how far they are.
  const partly=german.length&&out.length===entry.count&&!(entry.dub&&entry.year>=new Date().getFullYear()-1)
  const list=(partly?out:german).map(([number,row])=>({number,id:row.path+'|'+(entry.dub?'dub':'sub'),title:'Episode '+number,url:site+row.path}))
  if(!list.length){throw new Error('AniWorld has no German '+(entry.dub?'dub':'subtitles')+' here')}
  return list
 }
 async show(slug,season){
  const path='/anime/'+slug+(season===1?'':'/staffel-'+season)
  return once(path,async()=>(await load(path))?.text(),readShow)
 }
 async findSeries(entry,zip,wanted){
  const seasons=new Set(wanted.map(item=>item.season).filter(Boolean)),only=seasons.size<2?[...seasons][0]||1:1
  const page=await this.show(entry.slug,only)||(only>1?await this.show(entry.slug,1):null)
  if(!page){throw new Error('AniWorld page is gone')}
  const proven=Boolean(zip.imdb)&&page.imdb===zip.imdb
  const other=Boolean(zip.imdb&&page.imdb)&&!proven,known=proven||!other&&entry.names.some(name=>key(name)===key(page.name))&&Math.abs(page.year-entry.year)<2
  // Without names to compare only the place counts. Later seasons may have another number here.
  const single=page.seasons.filter(Boolean).length<2&&page.rows.length===entry.count&&wanted[0]?.episode===1
  const fits=(best,rows)=>best.seen>2?best.share>=(known?0.4:other?0.75:0.6)&&best.late>=(known?0.3:0.5):known&&(best.seen?best.hits===best.seen||only===1&&best.hits>0:only===1||rows.length===wanted.length)
  const starts=rows=>{const at=rows.findIndex(row=>row.path.endsWith('/staffel-'+only+'/episode-'+(wanted[0]?.episode||1)));return at<0?[]:[at]}
  if(seasons.size<2){
   const best=findRun(page.rows,wanted,starts(page.rows))
   if(best.run.size&&(fits(best,page.rows)||known&&single)){return best.run}
  }
  // The entry lies elsewhere or spans several seasons.
  const others=page.seasons.filter(n=>n&&!page.rows[0]?.path.includes('/staffel-'+n+'/'))
  const pages=[page,...await Promise.all(others.map(n=>this.show(entry.slug,n)))]
  const number=row=>Number(/staffel-(\d+)/.exec(row.path)[1])
  const rows=pages.filter(Boolean).sort((a,b)=>number(a.rows[0]||{path:'staffel-0'})-number(b.rows[0]||{path:'staffel-0'})).flatMap(one=>one.rows)
  const whole=(wanted[0]?.season||1)===1&&(wanted[0]?.episode||1)===1
  const noted=whole&&known&&countByNote(rows.filter(row=>!row.coming))
  if(noted){return noted}
  const best=findRun(rows,wanted,whole?[0]:[])
  if(!fits(best,rows)){throw new Error('AniWorld lists other episodes')}
  return best.run
 }
 // Films have a page of their own or stand among the extras of their show, as do OVAs.
 async findExtras(entry,zip,wanted){
  if(entry.film){
   const page=await this.show(entry.slug,1),named=page&&entry.names.some(name=>key(name)===key(page.name))&&Math.abs(page.year-entry.year)<2
   if(page&&page.rows.length===1&&(page.imdb&&page.imdb===zip.imdb||named)){return new Map([[1,page.rows[0]]])}
   if(page&&!page.seasons.includes(0)){throw new Error('AniWorld lists another film')}
  }
  const page=await this.show(entry.slug,0),rows=page?.rows||[]
  const titles=entry.film?[{n:1,names:entry.names}]:wanted.map(item=>({n:item.n,names:[item.english,item.german]}))
  // Words of the show's name and those most extras share say nothing about the film.
  const often=new Map()
  rows.forEach(row=>new Set([...words(row.english),...words(row.german)]).forEach(word=>often.set(word,(often.get(word)||0)+1)))
  const empty=new Set([...words(page?.name),'the','a','movie','film','gekijouban',...[...often].filter(([,n])=>n>2&&n>rows.length/3).map(([word])=>word)])
  const core=text=>[...new Set(words(plain(text).replace(/\b(?:movie|film) \d+/i,'')).filter(word=>!empty.has(word)))].sort().join(' ')
  const found=new Map()
  for(const {n,names} of titles){
   const cores=new Set(names.map(core).filter(Boolean)),fit=rows.filter(row=>cores.has(core(row.english||row.german)))
   // "The Movie" alone has no such words, there the whole title has to be the same.
   const whole=new Set(names.map(key)),same=rows.filter(row=>[row.english,row.german].some(title=>key(title)&&whole.has(key(title))))
   const [hit,more]=fit.length?fit:same
   if(hit&&!more){found.set(n,hit)}
  }
  if(found.size<titles.length){throw new Error('AniWorld lists other extras')}
  return found
 }
 async findEpisodeServer(episode,server){
  const [path,kind]=episode.id.split('|'),res=await load(path)
  if(!res){throw new Error('AniWorld episode is gone')}
  const html=await res.text()
  // Links open freely only while the page says so.
  if(/data-redirect-gate-tier="([^"]*)"/.exec(html)?.[1]!=='none'){throw new Error('AniWorld asks for a check')}
  const label=kind==='dub'?'Deutsch · Synchron':'Deutsch · Untertitel',wanted=/^(?:voe|vidmoly)$/i.test(server)?[server.toLowerCase()]:['voe','vidmoly']
  const links=html.split('data-play-url="').slice(1).map(part=>({url:plain(part.slice(0,part.indexOf('"'))),host:/data-provider-name="([^"]*)"/.exec(part)?.[1].toLowerCase(),label:plain(/data-language-label="([^"]*)"/.exec(part)?.[1])}))
  let problem=new Error('AniWorld has no such host for this version')
  for(const host of wanted){
   for(const link of links.filter(one=>one.host===host&&one.label===label&&one.url.startsWith('/r?')).slice(0,2)){
    try{return {...await this.follow(host,link.url),server}}catch(error){problem=error;if(/pause/.test(error.message)){throw error}}
   }
  }
  throw problem
 }
 // The link leads straight to the host's page, but the answer does not tell its address.
 async follow(host,path){
  try{
   if(host==='voe'){return await readVoe(site+path,site+'/')}
   const video=await readVidmoly(site+path,site+'/')
   return {...video,headers:{...video.headers,Referer:'https://vidmoly.me/'}}
  }catch(error){
   if(/HTTP 429 aniworld/.test(error.message)){pause()}
   throw error
  }
 }
}
