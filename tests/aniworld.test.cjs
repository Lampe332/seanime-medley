// Offline tests of the AniWorld adapter: node --test tests/aniworld.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'../src/providers/aniworld.js'),'utf8')

const row=(slug,[season,episode,english,german='',versions='dub sub',state=''])=>`<tr class="episode-row ${state}" onclick="window.location='/anime/${slug}/staffel-${season}/episode-${episode}'"><strong class="episode-title-ger" title="${german}"></strong><span class="x episode-title-eng" title="${english}"></span>${versions.split(' ').filter(Boolean).map(v=>`<span class="lang-chip lang-chip--${v.replace('en-','')}"><use href="#icon-flag-${v.startsWith('en-')?'english':'german'}"></use></span>`).join('')}</tr>`
const page=(slug,name,year,imdb,seasons,rows)=>`<h1 class="series-hero__title">${name}</h1><a href="/jahr/${year}"></a><a href="https://www.imdb.com/title/${imdb}"></a>${seasons.map(n=>`<a href="/anime/${slug}/staffel-${n}"></a>`).join('')}<table><tr><th></th></tr>${rows.map(r=>row(slug,r)).join('')}</table>`
const zip=(imdb,episodes,titles={})=>({titles,mappings:{imdb_id:imdb},episodes:Object.fromEntries(episodes.map(([season,episode,en,de],i)=>[i+1,{seasonNumber:season,episodeNumber:episode,title:{en,de}}]))})
const media=(id,name,count,year,more={})=>({id,romajiTitle:name,englishTitle:name,synonyms:[],episodeCount:count,startDate:{year},format:'TV',status:'FINISHED',...more})

// answers: address without the host -> text, object or status number
function setup(answers){
 const asked=[],stored={},played=[]
 const publicRequest=async url=>{
  asked.push(url)
  const body=answers[url.replace('https://aniworld.to','').replace('https://api.ani.zip/mappings?anilist_id=','zip:')]??(url.includes('/api/search/')?{shows:[]}:404)
  const status=typeof body==='number'?body:200
  return {ok:status===200,status,headers:{'Retry-After':'90'},url,text:async()=>typeof body==='object'?JSON.stringify(body):String(body),json:async()=>body}
 }
 const host=name=>async url=>{played.push(name+' '+url);if(answers[url.replace('https://aniworld.to','')]===429){throw new Error('HTTP 429 aniworld.to')}return {headers:{Referer:'https://x/'},videoSources:[{url:name}]}}
 const box=vm.createContext({publicRequest,browserAgent:'test',readVoe:host('voe'),readVidmoly:host('vidmoly'),$store:{set:(k,v)=>{stored[k]=v}},console})
 vm.runInContext(source+'\nglobalThis.out={Provider,countByNote,shorten,alike,readShow}',box)
 return {...box.out,asked,stored,played}
}
async function numbers(answers,entry,dub=true){
 const {Provider}=setup(answers),provider=new Provider(),[hit]=await provider.search({dub,media:entry})
 assert.equal(hit.title,entry.romajiTitle)
 return Object.fromEntries((await provider.findEpisodes(hit.id)).map(e=>[e.number,e.id.replace(/^\/anime\//,'')]))
}
const found=(slug,name,year,alt)=>({shows:[{name,alt,year,url:'/anime/'+slug}]})
const list=(season,names,from=1)=>names.map((name,i)=>[season,from+i,name])

test('halves of a long episode are left out and the count goes on',()=>{
 const {countByNote,readShow}=setup({})
 const count=rows=>{const map=countByNote(readShow(page('a','A',2000,'tt1',[1],rows)).rows);return map&&[...map.keys()]}
 assert.deepEqual(count([[1,1,'Start [Episode 1]'],[1,2,'Lang (1) [Episode 2]'],[1,3,'Lang (2) [Episode 2]'],[2,1,'Danach [JP Episode 3]']]),[1,3])
 assert.equal(count([[1,1,'Start [Episode 1]'],[1,2,'Ohne']]),null)
 assert.equal(count([[1,1,'Start [Episode 2]']]),null)
 assert.equal(count([[1,1,'Start [Episode 1]'],[1,2,'A [Episode 3]'],[1,3,'B [Episode 2]']]),null)
 assert.equal(count([[1,1,'Start [Episode 1]'],[1,2,'Eins [Episode 2]'],[1,3,'Zwei [Episode 2]']]),null)
})
test('season names are cut from the search term',()=>{
 const {shorten}=setup({})
 assert.deepEqual(['Attack on Titan Season 3 Part 2','Attack on Titan Final Season','Kimi no Hero 2nd Season','Blue Box Season 2','Hunter x Hunter (2011)','ONE PIECE'].map(shorten),['Attack on Titan','Attack on Titan','Kimi no Hero','Blue Box','Hunter x Hunter','ONE PIECE'])
})
const names=['Red Dawn','Blue Night','Green Hill','White Snow','Black Rain','Golden Sun']
test('a second half starts in the middle of the season',async()=>{
 const answers={'zip:2':zip('tt1',list(1,names.slice(3),4)),'/api/search/suggest?term=Show':found('show','Show',2020),'/anime/show':page('show','Show',2020,'tt1',[1],list(1,names))}
 assert.deepEqual(await numbers(answers,media(2,'Show Part 2',3,2021)),{1:'show/staffel-1/episode-4|dub',2:'show/staffel-1/episode-5|dub',3:'show/staffel-1/episode-6|dub'})
})
test('a season with another number is found by its episode titles',async()=>{
 const answers={'zip:3':zip('tt1',list(3,names.slice(0,3))),'/api/search/suggest?term=Show':found('show','Show',2018),
  '/anime/show/staffel-3':page('show','Show',2018,'tt1',[1,2,3],list(3,['Lost','Ship','Tower'])),'/anime/show/staffel-2':page('show','Show',2018,'tt1',[1,2,3],list(2,names.slice(0,3))),'/anime/show':page('show','Show',2018,'tt1',[1,2,3],list(1,['One','Two','Three']))}
 assert.deepEqual(await numbers(answers,media(3,'Show Season 3',3,2021)),{1:'show/staffel-2/episode-1|dub',2:'show/staffel-2/episode-2|dub',3:'show/staffel-2/episode-3|dub'})
})
test('a show of the same name with other episodes is refused',async()=>{
 const answers={'zip:4':zip('tt1',list(1,names)),'/api/search/suggest?term=Show':found('show','Show',2020),'/anime/show':page('show','Show',2020,'tt9',[1],list(1,['Lost','Ship','Tower','Sea','Moon','Star']))}
 await assert.rejects(numbers(answers,media(4,'Show',6,2020)),/other episodes/)
})
test('dub and subtitles never stand in for each other, upcoming and English rows are left out',async()=>{
 const rows=[[1,1,names[0],'','dub sub'],[1,2,names[1],'','sub en-dub'],[1,3,names[2],'','dub sub','upcoming'],[1,4,names[3],'','en-sub']]
 const answers={'zip:5':zip('tt1',list(1,names.slice(0,4))),'/api/search/suggest?term=Show':found('show','Show',2020),'/anime/show':page('show','Show',2020,'tt1',[1],rows)}
 assert.deepEqual(await numbers(answers,media(5,'Show',4,2020)),{1:'show/staffel-1/episode-1|dub'})
 assert.deepEqual(await numbers(answers,media(5,'Show',4,2020),false),{1:'show/staffel-1/episode-1|sub',2:'show/staffel-1/episode-2|sub'})
})
test('films come from their own page or from the extras of the show',async()=>{
 const film={format:'MOVIE'},whole=[[0,1,'Complete Movie']]
 const own={'zip:6':zip('tt6',whole),'/api/search/suggest?term=Your%20Name':found('your-name','Your Name.',2016),'/anime/your-name':page('your-name','Your Name.',2016,'tt6',[1],[[1,1,'Your Name.[Movie]']])}
 assert.deepEqual(await numbers(own,media(6,'Your Name.',1,2016,film)),{1:'your-name/staffel-1/episode-1|dub'})
 const extra={'zip:7':zip('tt7',whole),'/api/search/suggest?term=Show':found('show','Show',2019),'/anime/show':page('show','Show',2019,'tt1',[0,1],list(1,names)),'/anime/show/staffel-0':page('show','Show',2019,'tt1',[0,1],[[0,1,'Night Train [Movie]'],[0,2,'Day Train [Movie]']])}
 assert.deepEqual(await numbers(extra,media(7,'Show: Night Train',1,2020,film)),{1:'show/staffel-0/episode-1|dub'})
 await assert.rejects(numbers(extra,media(7,'Show: Other Train',1,2020,film)),/other extras/)
})
test('numbered volumes count by place only while the show has one season of that length',async()=>{
 const wanted=[1,2,3].map(n=>[1,n,'Volume '+n]),rows=['One','Two','Three'].map((n,i)=>[1,i+1,'Show '+n])
 const answers=seasons=>({'zip:9':zip('tt1',wanted),'/api/search/suggest?term=Show':found('show','Show',2006),'/anime/show':page('show','Show',2006,'tt1',seasons,rows)})
 assert.equal(Object.keys(await numbers(answers([0,1]),media(9,'Show',3,2006))).length,3)
 await assert.rejects(numbers(answers([1,2]),media(9,'Show',3,2006)),/other episodes/)
})
test('a film is looked up at its show',async()=>{
 const answers={'zip:10':zip('tt7',[[0,7,'Complete Movie']]),'/api/search/suggest?term=No%20Game%2C%20No%20Life':found('no-game','No Game No Life',2014),'/anime/no-game':page('no-game','No Game No Life',2014,'tt1',[0,1],list(1,names)),'/anime/no-game/staffel-0':page('no-game','No Game No Life',2014,'tt1',[0,1],[[0,1,'No Game No Life Zero [Movie]']])}
 assert.deepEqual(await numbers(answers,media(10,'No Game, No Life Zero',1,2017,{format:'MOVIE'})),{1:'no-game/staffel-0/episode-1|dub'})
})
const button=(token,host,label)=>`<button data-play-url="/r?t=${token}" data-provider-name="${host}" data-language-label="${label}"></button>`
const open=(gate='none')=>button('a','VOE','Deutsch · Synchron')+button('b','Vidmoly','Deutsch · Synchron')+button('c','VOE','Deutsch · Untertitel')+button('d','Vidmoly','Englisch · Untertitel')+`<div data-redirect-gate-tier="${gate}"></div>`
test('the asked host and version are opened, nothing else',async()=>{
 const {Provider,played}=setup({'/e':open()}),provider=new Provider()
 assert.equal((await provider.findEpisodeServer({id:'/e|dub'},'VidMoly')).videoSources[0].url,'vidmoly')
 assert.equal((await provider.findEpisodeServer({id:'/e|sub'},'VOE')).videoSources[0].url,'voe')
 assert.deepEqual(played,['vidmoly https://aniworld.to/r?t=b','voe https://aniworld.to/r?t=c'])
 await assert.rejects(provider.findEpisodeServer({id:'/e|sub'},'VidMoly'),/no such host/)
})
test('a check in front of the links is not passed',async()=>{
 const {Provider,played}=setup({'/e':open('turnstile')})
 await assert.rejects(new Provider().findEpisodeServer({id:'/e|dub'},'VOE'),/asks for a check/)
 assert.equal(played.length,0)
})
test('HTTP 429 is noted for Medley and thrown at once',async()=>{
 const {Provider,stored,asked}=setup({'zip:8':zip('tt1',list(1,names)),'/api/search/suggest?term=Show':429,'/e':open(),'/r?t=a':429})
 await assert.rejects(new Provider().search({dub:true,media:media(8,'Show',6,2020)}),/pause/)
 assert.equal(asked.length,2)
 assert.ok(stored['klangspur:slow:34']>Date.now()+80_000)
 await assert.rejects(new Provider().findEpisodeServer({id:'/e|dub'},'VOE'),/pause/)
 assert.ok(stored['klangspur:slow:34']<Date.now()+61_000)
})
test('a finished show with German for some episodes is listed in full, a new dub only as far as it goes',async()=>{
 const rows=[[1,1,names[0],'','dub sub'],[1,2,names[1],'','sub'],[1,3,names[2],'','en-sub']]
 const answers=year=>({'zip:6':zip('tt1',list(1,names.slice(0,3))),'/api/search/suggest?term=Show':found('show','Show',year),'/anime/show':page('show','Show',year,'tt1',[1],rows)})
 const now=new Date().getFullYear()
 assert.deepEqual(Object.keys(await numbers(answers(2001),media(6,'Show',3,2001))),['1','2','3'])
 assert.deepEqual(Object.keys(await numbers(answers(2001),media(6,'Show',3,2001),false)),['1','2','3'])
 assert.deepEqual(Object.keys(await numbers(answers(now),media(6,'Show',3,now))),['1'])
 rows.forEach(entry=>{entry[4]='en-sub'})
 await assert.rejects(numbers(answers(2001),media(6,'Show',3,2001)),/no German dub/)
})
test('a long show takes every title and page apart only once, for dub and subtitles together',async()=>{
 const episodes=Array.from({length:600},(_,i)=>[i<300?1:2,i%300+1,'Story number '+i+' of many','Geschichte '+i]),half=n=>page('long','Long',1999,'tt1',[1,2],episodes.filter(([season])=>season===n))
 const {Provider}=setup({'zip:9':zip('tt1',episodes),'/api/search/suggest?term=Long':found('long','Long',1999),'/anime/long':half(1),'/anime/long/staffel-2':half(2)})
 // normalize() runs once per title that is taken apart, exec() on a row once per title and page.
 const count=Provider.constructor("let n=0;const own=String.prototype.normalize;String.prototype.normalize=function(...a){n++;return own.apply(this,a)};return ()=>n")()
 const lists=await Promise.all([true,false].map(async dub=>{const p=new Provider(),[hit]=await p.search({dub,media:media(9,'Long',600,1999)});return p.findEpisodes(hit.id)}))
 assert.deepEqual(lists.map(all=>all.length),[600,600])
 assert.ok(count()<1300,String(count()))
})
