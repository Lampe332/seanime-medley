'use strict'
const {test}=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const code=fs.readFileSync(path.join(__dirname,'../src/providers/latanime.js'),'utf8'),site='https://latanime.org/'

const plain=value=>JSON.parse(JSON.stringify(value))
function start(pages,firstOpen){
 const calls=[],answer=async url=>{
  calls.push(url)
  if(!(url in pages)){throw new Error('404 '+url)}
  return {ok:true,status:200,text:async()=>pages[url],json:async()=>JSON.parse(pages[url])}
 }
 const Provider=vm.runInNewContext(`(()=>{${code}\nreturn Provider})()`,{openPage:answer,fetch:answer,firstOpen,plainText:text=>Buffer.from(text,'base64').toString('latin1')})
 return {adapter:new Provider(),calls}
}
const hit=(slug,name,year)=>`<a href="${site}anime/${slug}"><h3 class="my-1">${name}</h3><span class="opacity-75">Anime</span><svg></svg> ${year}</span></a>`
const show=(slug,count,other='')=>`<h1 class="h2">x</h1>\n<p class="fs-6">${other}</p>`+Array.from({length:count},(_,i)=>`<a href="${site}ver/${slug}-episodio-${i+1}">`).join('')
const mapping=(abs,season,ep)=>JSON.stringify({episodes:{1:{seasonNumber:season,episodeNumber:ep,absoluteEpisodeNumber:abs}}})
const media=(id,romajiTitle,englishTitle,episodeCount,year,more={})=>({id,romajiTitle,englishTitle,episodeCount,startDate:{year},format:'TV',status:'FINISHED',synonyms:[],...more})
const search=words=>site+'buscar?q='+encodeURIComponent(words),zip=id=>'https://api.ani.zip/mappings?anilist_id='+id
async function urls(pages,m,query=m.romajiTitle){
 const {adapter,calls}=start(pages),found=await adapter.search({query,dub:true,audio:'es',media:m,year:m.startDate.year})
 return {found,calls,list:found.length?plain(await adapter.findEpisodes(found[0].id)).map(x=>[x.number,JSON.parse(x.id).map(url=>url.split('/ver/')[1])]):[]}
}

const titan={
 [search('Shingeki no Kyojin')]:hit('aot-3-2-c','Shingeki no Kyojin 3 Parte 2 Castellano',2019)+hit('aot-3','Shingeki no Kyojin S3 Latino',2018)+hit('aot-1','Shingeki no Kyojin S1 Latino',2013)+hit('aot-1-c','Shingeki no Kyojin Castellano',2013)+hit('aot-sub','Shingeki no Kyojin',2013)+hit('aot-f','Shingeki no Kyojin: The Final Season Latino',2020),
 [site+'anime/aot-1']:show('aot-1',25),[site+'anime/aot-1-c']:show('aot-1-c',25),[site+'anime/aot-3']:show('aot-3',22),[site+'anime/aot-3-2-c']:show('aot-3-2-c',10),[site+'anime/aot-f']:show('aot-f',30)
}
test('Latino leads and Castellano stands in',async()=>{
 const {found,list,calls}=await urls(titan,media(16_498,'Shingeki no Kyojin','Attack on Titan',25,2013))
 assert.equal(found[0].subOrDub,'dub');assert.deepEqual([list.length,list[0]],[25,[1,['aot-1-episodio-1','aot-1-c-episodio-1']]]);assert.equal(calls.length,3)
})
test('parts are cut out of a longer season',async()=>{
 const first=await urls(titan,media(99_147,'Shingeki no Kyojin Season 3','Attack on Titan Season 3',12,2018))
 assert.deepEqual([first.list.length,first.list.at(-1)],[12,[12,['aot-3-episodio-12']]])
 const second=await urls({...titan,[zip(104_578)]:mapping(50,3,13)},media(104_578,'Shingeki no Kyojin Season 3 Part 2','Attack on Titan Season 3 Part 2',10,2019))
 assert.deepEqual([second.list.length,second.list[0],second.calls.length],[10,[1,['aot-3-episodio-13']],3])
 const last=await urls({...titan,[zip(131_681)]:mapping(76,4,17)},media(131_681,'Shingeki no Kyojin: The Final Season Part 2','Attack on Titan Final Season Part 2',12,2022))
 assert.deepEqual(last.list[0],[1,['aot-f-episodio-17']])
})
test('another year or length is no hit',async()=>{
 const pages={[search('Hunter x Hunter')]:hit('hxh','Hunter x Hunter (2011) Latino',2011),[site+'anime/hxh']:show('hxh',148)}
 assert.equal((await urls(pages,media(136,'Hunter x Hunter','Hunter x Hunter',62,1999))).found.length,0)
 assert.equal((await urls(pages,media(11_061,'Hunter x Hunter (2011)','Hunter x Hunter (2011)',148,2011))).list.length,148)
 assert.equal((await urls(pages,media(5,'Hunter x Hunter','Hunter x Hunter',200,2011))).found.length,0)
})
test('a Spanish title counts only with the known name on its page',async()=>{
 const pages=other=>({[search('Ao no Hako')]:hit('caja','La Caja Azul Latino',2024),[site+'anime/caja']:show('caja',25,other)})
 const m=media(170_942,'Ao no Hako','Blue Box',25,2024)
 assert.equal((await urls(pages('Ao no Hako - Blue Box Audio Latino'),m)).list.length,25)
 assert.equal((await urls(pages('Otra cosa Audio Latino'),m)).found.length,0)
})
test('film and series of the same story stay apart',async()=>{
 const pages={[search('Kimetsu no Yaiba')]:hit('tv','Kimetsu no Yaiba: Mugen Ressha-hen (TV) Latino',2021)+hit('film','Kimetsu no Yaiba Movie: Mugen Ressha-hen Latino',2020),[site+'anime/tv']:show('tv',7),[site+'anime/film']:show('film',1)}
 assert.deepEqual((await urls(pages,media(112_151,'Kimetsu no Yaiba: Mugen Ressha-hen','Demon Slayer',1,2020,{format:'MOVIE'}))).list,[[1,['film-episodio-1']]])
 assert.equal((await urls(pages,media(129_874,'Kimetsu no Yaiba: Mugen Ressha-hen','Demon Slayer',7,2021))).list.length,7)
})
test('subtitled lists are never given as a dub',async()=>{
 const {adapter,calls}=start(titan)
 assert.equal((await adapter.search({query:'Shingeki no Kyojin',dub:false,audio:'ja',media:media(16_498,'Shingeki no Kyojin','Attack on Titan',25,2013)})).length,0);assert.equal(calls.length,0)
 assert.equal((await urls({[search('Kaiji')]:hit('kaiji','Kaiji',2007)},media(3002,'Kaiji','Kaiji',26,2007))).found.length,0)
})
test('a dead dialect gives way to the other one',async()=>{
 const player=link=>`<a data-player="${Buffer.from(link).toString('base64')}">x</a>`,a=site+'ver/a-episodio-1',b=site+'ver/b-episodio-1'
 const open=async(links,referer,server)=>{if(!links.includes('https://voe.sx/e/2')){throw new Error('dead')}return {server,videoSources:links}}
 const {adapter}=start({[a]:player('https://voe.sx/e/1'),[b]:player('http://x.example')+player('https://voe.sx/e/2')},open)
 assert.deepEqual(plain((await adapter.findEpisodeServer({id:JSON.stringify([a,b])},'Test')).videoSources),['https://voe.sx/e/2'])
 await assert.rejects(adapter.findEpisodeServer({id:JSON.stringify([a])},'Test'),/No open player/)
})
