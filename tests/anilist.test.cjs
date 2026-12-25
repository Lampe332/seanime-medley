const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm')
const {payload}=require('../klangspur.json')
function sandbox(answer){
 const memory=new Map(),seen=[]
 const box=vm.createContext({URL,console,$store:{get:k=>memory.get(k),set:(k,v)=>memory.set(k,v)},
  fetch:async(url,cfg)=>{seen.push([url,cfg]);const [status,body]=await answer(url,cfg);return {ok:status===200,status,url,headers:{},text:async()=>body,json:async()=>JSON.parse(body)}}})
 vm.runInContext(payload,box,{timeout:2000})
 return {run:code=>vm.runInContext(code,box),seen,memory}
}
const media=extra=>JSON.stringify({data:{Media:{id:7,idMal:70,countryOfOrigin:'CN',episodes:null,format:'TV',title:{native:'名'},startDate:{year:2020,month:1,day:1},...extra}}})
test('AniList wird je Anime nur einmal gefragt',async()=>{
 const soon=Math.floor(Date.now()/1000)+3600
 const {run,seen}=sandbox(async()=>[200,media({nextAiringEpisode:{episode:12,airingAt:soon}})])
 run("decode(JSON.stringify(['x','','',0,2020,true,70,true,'TV',[]].map((x,i)=>i?x:7)))")
 assert.equal((await run("Promise.all([originalVoice({id:7}),aniCount({id:7}),aniCount({idMal:70}),aniMedia({id:7})])")).slice(0,3).join(),'Chinese,11,11')
 assert.equal(await run("originalVoice({id:7})"),'Chinese')
 assert.equal(seen.length,1)
 // An episode that aired since then counts.
 assert.equal(await run(`Date.now=()=>${(soon+60)*1000};aniCount({id:7})`),12)
 assert.equal(seen.length,1)
})
test('Nach einem Fehler bei AniList bleibt eine Minute Ruhe',async()=>{
 const {run,seen}=sandbox(async()=>[429,''])
 assert.equal(await run("aniCount({id:7})"),0)
 await assert.rejects(run("originalVoice({id:8})"))
 assert.equal(seen.length,1)
})
test('Titel mit Malzeichen findet auch die Schreibweise mit x',async()=>{
 const {run}=sandbox(async()=>[500,''])
 const list=await run(`var asked=[];sources[13]=class{
  async search({query}){asked.push(query);return /×/.test(query)?[]:[{id:'a',title:'Hunter x Hunter: Greed Island Final (ITA)',subOrDub:'dub'}]}
  async findEpisodes(){return Array.from({length:14},(_,i)=>({number:i+1,id:'e'+(i+1)}))}}
  loadEpisodes(13,{id:139,romajiTitle:'HUNTER×HUNTER: Greed Island Final',englishTitle:'',episodeCount:14,status:'FINISHED',startDate:{year:2004},dub:true,synonyms:[]},'it')`)
 assert.equal(list.length,14)
 assert.equal(run('asked.join()'),'HUNTER x HUNTER: Greed Island Final')
})
// A French list of 92 episodes: the series with 62 and three OVAs with 8, 8 and 14.
function french(total){
 const show=(id,format,episodes,year,title)=>({relationType:'ADAPTATION',node:{id,type:'ANIME',format,episodes,title:{romaji:title,english:null},startDate:{year,month:3,day:1}}})
 const family=[show(139,'OVA',14,2004,'Final'),show(136,'TV',62,1999,'Serie'),show(138,'OVA',8,2003,'Greed'),show(137,'OVA',8,2002,'Yorkshin'),show(11061,'TV',148,2011,'Serie 2011')]
 return sandbox(async url=>{
  if(url.includes('anilist')){return [200,media({id:139,format:'OVA',relations:{edges:[{relationType:'ADAPTATION',node:{type:'MANGA',relations:{edges:family}}}]}})]}
  if(url.endsWith('fetch.php')){return [200,'<a href="/serie-1/" class="va-search-result"><p class="va-search-result-title">Serie (1999)</p></a>']}
  if(url.endsWith('/serie-1/')){return [200,'<a href="/serie-1/saison-1/">']}
  return [200,'<option value="https://vidmoly.biz/embed-1.html">'+Array.from({length:total},(_,i)=>`"/serie-1/saison-1/episode-${i+1}/vf/"`).join('')]
 }).run("loadEpisodes(129,{id:139,romajiTitle:'Final',englishTitle:'',episodeCount:14,status:'FINISHED',format:'OVA',startDate:{year:2004},dub:true,synonyms:[]},'fr')")
}
test('OVA am Ende einer Serienliste zählt nur bei genau passender Länge',async()=>{
 const list=await french(92)
 assert.equal(list.length,14)
 assert.ok(list[0].number===1&&list[0].id.endsWith('/episode-79/vf/')&&list[13].id.endsWith('/episode-92/vf/'))
 await assert.rejects(french(91))
 await assert.rejects(french(86))
})
test('Sehr lange Listen werden angenommen und gemerkt',async()=>{
 const {run}=sandbox(async()=>[500,''])
 const show="{id:5,romajiTitle:'Lang',englishTitle:'',episodeCount:0,status:'RELEASING',startDate:{year:1969},dub:true,synonyms:[]}"
 run(`var loads=0;sources[13]=class{async search(){return [{id:'a',title:'Lang',subOrDub:'dub'}]}
  async findEpisodes(){loads++;return Array.from({length:8000},(_,i)=>({number:i+1,id:'https://long.example/show/some-long-name/episode-'+(i+1),url:'https://long.example/show/some-long-name/episode-'+(i+1)}))}}`)
 assert.equal((await run(`episodeList(13,${show},undefined,'it')`)).length,8000)
 await run(`episodeList(13,${show},7999,'it')`)
 assert.equal(run('loads'),1)
})
