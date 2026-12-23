'use strict'
const {test}=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const code=fs.readFileSync(path.join(__dirname,'../src/providers/animesalt.js'),'utf8'),site='https://animesalt.cx/'

const plain=value=>JSON.parse(JSON.stringify(value))
// Fixed answers instead of the network. An address without an answer fails like a dead page.
function start(pages){
 const calls=[],answer=async url=>{
  calls.push(url)
  if(!(url in pages)){throw new Error('404 '+url)}
  const body=pages[url]
  return {ok:true,status:200,text:async()=>body,json:async()=>JSON.parse(body)}
 }
 const Provider=vm.runInNewContext(`(()=>{${code}\nreturn Provider})()`,{openPage:answer,fetch:answer,browserAgent:'Test'})
 return {adapter:new Provider(),calls}
}
const hit=(kind,slug,name)=>`<h2 class="entry-title">${name}</h2></header><a href="${site}${kind}/${slug}/" class="lnk-blk"></a>`
const seasons=list=>'<span>2013</span>'+list.map(([n,from,to,sub])=>`<a data-season="${n}">Season ${n} • ${from}-${to} (${to-from+1})${sub?' [Sub]':''}</a>`).join('')
const mapping=(abs,season,ep,count,en)=>JSON.stringify({titles:{en},episodes:Object.fromEntries(Array.from({length:count},(_,i)=>[i+1,{seasonNumber:season,episodeNumber:ep+i,absoluteEpisodeNumber:abs+i}]))})
const media=(id,romajiTitle,englishTitle,episodeCount,year,more={})=>({id,romajiTitle,englishTitle,episodeCount,startDate:{year},format:'TV',status:'FINISHED',synonyms:[],...more})
const ask=(adapter,m,dub=true)=>adapter.search({query:m.romajiTitle,dub,audio:dub?'hi':'ja',media:m,year:m.startDate.year})
const search=words=>site+'?s='+encodeURIComponent(words),zip=id=>'https://api.ani.zip/mappings?anilist_id='+id

const titan={[search('Attack on Titan')]:hit('series','attack-on-titan','Attack on Titan'),[site+'series/attack-on-titan/']:seasons([[1,1,25],[2,1,12],[3,1,22],[4,1,30]])}
async function urls(pages,m,dub){
 const {adapter,calls}=start(pages),found=await ask(adapter,m,dub)
 if(!found.length){return {found,calls}}
 return {found,calls,list:plain(await adapter.findEpisodes(found[0].id)).map(x=>[x.number,JSON.parse(x.id).url.split('/').at(-2)])}
}

test('later parts of a season start at the right episode',async()=>{
 const m=media(104_578,'Shingeki no Kyojin 3 Part 2','Attack on Titan Season 3 Part 2',10,2019)
 const {found,list,calls}=await urls({...titan,[zip(104_578)]:mapping(50,3,13,10)},m)
 assert.equal(found.length,1);assert.equal(found[0].title,m.romajiTitle)
 assert.deepEqual([list[0],list.at(-1),list.length],[[1,'attack-on-titan-3x13'],[10,'attack-on-titan-3x22'],10])
 assert.equal(calls.length,3)
})
test('a season split differently on the site is found by its end',async()=>{
 const pages={[search('Demon Slayer')]:hit('series','demon-slayer','Demon Slayer'),[site+'series/demon-slayer/']:seasons([[1,1,26],[2,1,18],[3,1,11]]),[zip(142_329)]:mapping(34,3,1,11,'Demon Slayer')}
 const {list}=await urls(pages,media(142_329,'Kimetsu no Yaiba: Yuukaku-hen','Demon Slayer: Kimetsu no Yaiba Entertainment District Arc',11,2021))
 assert.deepEqual([list[0],list.at(-1)],[[1,'demon-slayer-2x8'],[11,'demon-slayer-2x18']])
})
test('the 1999 show is not taken for the 2011 one',async()=>{
 const pages={[search('Hunter x Hunter')]:hit('series','hunter-x-hunter','Hunter x Hunter'),[site+'series/hunter-x-hunter/']:seasons([[1,1,26],[2,27,38],[3,39,58],[4,59,75],[5,76,136],[6,137,148]]).replace('2013','2011')}
 assert.deepEqual((await urls({...pages,[zip(136)]:mapping(1,1,1,62)},media(136,'HUNTER×HUNTER','Hunter x Hunter',62,1999))).found.length,0)
 const {list}=await urls({...pages,[zip(11_061)]:mapping(1,1,1,148)},media(11_061,'HUNTER×HUNTER (2011)','Hunter x Hunter (2011)',148,2011))
 assert.deepEqual([list.length,list[26]],[148,[27,'hunter-x-hunter-2x27']])
})
test('the first half of a season needs the very year',async()=>{
 const pages=year=>({[search('SPY x FAMILY')]:hit('series','spy-x-family','Spy x Family'),[site+'series/spy-x-family/']:seasons([[1,1,25],[2,1,12]]).replace('2013',year),[zip(140_960)]:mapping(1,1,1,12)}),m=media(140_960,'SPY×FAMILY','SPY x FAMILY',12,2022)
 assert.deepEqual((await urls(pages('2022'),m)).list.at(-1),[12,'spy-x-family-1x12'])
 assert.equal((await urls(pages('2021'),m)).found.length,0)
})
test('another story of the same name is no hit',async()=>{
 const pages={[search('My Hero Academia')]:hit('series','my-hero-academia','My Hero Academia'),[site+'series/my-hero-academia/']:seasons([[1,1,13]]),[zip(1)]:mapping(1,1,1,13)}
 assert.equal((await urls(pages,media(1,'Vigilante: Boku no Hero Academia ILLEGALS','My Hero Academia: Vigilantes',13,2013))).found.length,0)
})
test('a running show leaves out the seasons without a dub',async()=>{
 const pages={[search('ONE PIECE')]:hit('series','one-piece','One Piece'),[site+'series/one-piece/']:seasons([[1,1,3],[2,4,6,true],[3,7,9]]).replace('2013','1999'),[zip(21)]:mapping(1,1,1,9)}
 const {list}=await urls(pages,media(21,'ONE PIECE','ONE PIECE',-1,1999,{status:'RELEASING'}))
 assert.deepEqual(list.map(x=>x[0]),[1,2,3,7,8,9])
})
test('without the mapping only a season of the same length counts',async()=>{
 assert.equal((await urls(titan,media(20_958,'Shingeki no Kyojin Season 2','Attack on Titan Season 2',12,2017))).list[0][1],'attack-on-titan-2x1')
 assert.equal((await urls(titan,media(99_147,'Shingeki no Kyojin Season 3','Attack on Titan Season 3',12,2018))).found.length,0)
})
test('films need title and year',async()=>{
 const pages={[search('Your Name')]:hit('movies','your-name','Your Name.')+hit('series','your-name','Your Name.'),[site+'movies/your-name/']:'<span>2016</span>'}
 const film=year=>media(21_519,'Kimi no Na wa.','Your Name.',1,year,{format:'MOVIE'})
 assert.deepEqual((await urls(pages,film(2016))).list,[[1,'your-name']])
 assert.equal((await urls(pages,film(1999))).found.length,0)
})

const hash='0123456789abcdef0123456789abcdef',home='https://play.example'
const stream=(voices,subtitle='')=>({
 [site+'episode/a-1x1/']:`<iframe src="https://other.example/e/x"></iframe><iframe src="${home}/video/${hash}"></iframe>`,
 [`${home}/player/index.php?data=${hash}&do=getVideo`]:JSON.stringify({videoSource:home+'/master.m3u8?md5=a'}),
 [home+'/master.m3u8?md5=a']:'#EXTM3U\n'+voices.map(v=>`#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",LANGUAGE="${v}",NAME="${v}",URI="x"`).join('\n'),
 [`${home}/video/${hash}`]:`var playerjsSubtitle = "${subtitle}";`
})
const play=(pages,lang)=>{const {adapter,calls}=start(pages);return adapter.findEpisodeServer({id:JSON.stringify({url:site+'episode/a-1x1/',lang})},'Test').then(x=>({video:plain(x.videoSources[0]),calls}))}
test('the stream is given only with the wished language',async()=>{
 const {video,calls}=await play(stream(['jpn','hin']),'hi')
 assert.equal(video.type,'m3u8');assert.match(video.klangspurPlaylist,/^#EXTM3U/);assert.equal(calls.length,3)
 await assert.rejects(play(stream(['jpn','hin']),'ta'),/Language missing/)
})
test('the original needs subtitles',async()=>{
 const {video,calls}=await play(stream(['jpn'],'[English]https://cdn.example/p/a.jpg'),'ja')
 assert.deepEqual(video.subtitles,[{id:'salt-0',url:'https://cdn.example/p/a.jpg#.srt',language:'English',isDefault:true}]);assert.equal(calls.length,4)
 await assert.rejects(play(stream(['jpn']),'ja'),/No subtitles/)
})
