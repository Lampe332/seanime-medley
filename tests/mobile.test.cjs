const test=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm')
const m=require('../klangspur.json')
// Seanime Mobile: a store and $sleep like in Seanime, but fetch is written in JavaScript.
function app(dub,setup='',native=false){
 const kept=new Map(),store={get:k=>kept.get(k),set:(k,v)=>{kept.set(k,v)}}
 const web=async(url,options)=>{if(options.signal?.aborted){throw options.signal.reason}return {ok:true,status:200,url,headers:{},text:async()=>'{}'}}
 const box=vm.createContext({URL,console,$sleep:()=>{},$store:store,fetch:native?web.bind(null):web,$getUserPreference:name=>({audio:dub?'de':'ja',audio2:dub?'en':'de',audio3:dub?'ja':'en',subs:'de'})[name]})
 vm.runInContext(m.payload,box)
 vm.runInContext(`addSubtitles=async item=>item;openLibrary=()=>null
 var stream=(k,name,sub,order=[],height=1080)=>({k,sub,languages:order,order,want:sub?'ja':name,voice:name,height,bandwidth:1,ownSubtitles:sub,headers:{Referer:'https://r'+k+'.example/'},tracks:order.length?[{url:'https://a.example/de.vtt',language:'German'}]:[],videoSources:[{url:'https://a.example/'+k+name+'.m3u8',type:'m3u8',quality:'1080p',subtitles:[]}]})
 var has={34:['de'],36:['en'],7:['es']},several=['ja','en','ko']
 resolveOne=async(k,m,n,want)=>{
  if(!m.dub){if(k===57){return stream(k,'ja',true)}throw Error('fehlt')}
  if(k===57&&want==='auto'&&several.length){return stream(k,'multi',false,several)}
  if(has[k]?.includes(want)){return stream(k,want,false)}
  throw Error('fehlt')
 };${setup}
 var ep={number:1,id:JSON.stringify([JSON.stringify([1,'Test','',1,2026,${dub},1,false]),1])},open=server=>new Provider().findEpisodeServer(ep,server)`,box)
 return code=>vm.runInContext(code,box)
}
const qualities=answer=>answer.map(entry=>entry.videoSources[0].quality)
test('App: alle Sprachen in einer Antwort, jede mit eigenen Headern und sauberer Adresse',async()=>{
 const run=app(true),answer=JSON.parse(await run("open('Auto').then(JSON.stringify)"))
 assert.deepEqual(qualities(answer),['German','Several languages, see Audio','English','Japanese','Spanish'])
 assert.deepEqual([...new Set(answer.map(entry=>entry.server))],['Languages: in the player'])
 for(const {headers,videoSources:[video]} of answer){
  assert.doesNotMatch(video.url,/#/)
  assert.equal(headers.Referer,'https://r'+video.url.match(/example\/(\d+)/)[1]+'.example/')
 }
 assert.deepEqual(answer.map(entry=>entry.videoSources[0].audioLanguages),[['de'],['ja','en','ko'],['en'],['ja'],['es']])
 // The app asks for every server name, the first answer already holds all.
 await assert.rejects(run("(async()=>open('2'))()"))
 // Nothing starts any more once the call is over.
 await assert.rejects(run("publicRequest('https://a.example/x',{})"),/timeout/)
 await run("new Provider().findEpisodes(JSON.stringify([1,'Test','',1,2026,true,1,false])).then(()=>publicRequest('https://a.example/x',{}))")
})
test('App: mit Untertiteln beginnt der mehrspurige Stream, aber nur wenn er nichts verschlechtert',async()=>{
 const first=async setup=>qualities(JSON.parse(await app(false,setup)("open('Auto').then(JSON.stringify)")))[0]
 assert.equal(await first(''),'Several languages, see Audio')
 assert.equal(await first("several=['en','ko']"),'Japanese')
 assert.equal(await first("several=['ja','ja']"),'Japanese')
 const plain="var before=resolveOne;resolveOne=(...a)=>before(...a).then(x=>x.order.length?{...x,"
 assert.equal(await first(plain+'height:720}:x)'),'Japanese')
 assert.equal(await first(plain+'tracks:[]}:x)'),'Japanese')
})
test('App: weitere mehrspurige Streams nur für Sprachen, die sonst fehlen',async()=>{
 const run=setup=>app(true,`var before=resolveOne;resolveOne=async(k,m,n,want)=>k===114&&want==='auto'?stream(k,'x',false,${setup}):before(k,m,n,want)`)("open('Auto').then(JSON.stringify)")
 assert.equal(qualities(JSON.parse(await run("['ja','ko']"))).filter(name=>name.startsWith('Several')).length,1)
 assert.deepEqual(qualities(JSON.parse(await run("['ja','it']"))).filter(name=>name.startsWith('Several')),['Several languages, see Audio','Several languages, see Audio (2)'])
})
test('App: bei nur einer Sprache bleibt die Antwort wie bisher',async()=>{
 const answer=await app(true,"has={34:['de']};several=[];subtitled=async()=>null")("open('Auto')")
 assert.equal(answer.server,'German')
 assert.equal(answer.videoSources[0].quality,'1080p')
})
test('App: Anfragen bekommen nur die Restzeit, Warten endet mit der nächsten Antwort',async()=>{
 const run=app(true)
 run("var now=1e12,seen=[];Date.now=()=>now;fetch=async(url,cfg)=>{seen.push(cfg.timeout);now+=1500;return {ok:true}};mobile.until=now+2000")
 assert.equal(await run("(async()=>{const never=bounded(new Promise(()=>{}),2.5).catch(error=>error.message);for(let i=0;i<2;i++){await publicRequest('https://a.example/'+i,{timeout:4})}return never})()"),'timeout')
 assert.equal(run('seen.join()'),'2,0.5')
 await assert.rejects(run("publicRequest('https://a.example/3',{})"),/timeout/)
})
test('PC: das Menü bleibt, wie es war',async()=>{
 const run=app(true,'',true)
 const list=JSON.parse(await run("(async()=>{const list=[await open('Auto')];for(const at of places.slice(1,5)){list.push(await open(at))}return JSON.stringify(list)})()"))
 assert.deepEqual(list.map(({server,headers,videoSources:[{url,quality,label}]})=>[server,headers.Referer,url,quality,label].join(' | ')),[
  'Languages: in the player | https://r34.example/ | https://a.example/34de.m3u8 | German | AniWorld · 1080p',
  'Languages: in the player | https://r36.example/ | https://a.example/36en.m3u8 | English | Anikoto · 1080p',
  'Languages: in the player | https://r57.example/ | https://a.example/57ja.m3u8 | Japanese | KickAssAnime · 1080p',
  'Languages: in the player | https://r57.example/ | https://a.example/57multi.m3u8#audio2.m3u8 | Korean | KickAssAnime · 1080p',
  'Languages: in the player | https://r7.example/ | https://a.example/7es.m3u8 | Spanish | AnimeAV1 · 1080p'
 ])
})
test('App: der Schalter für Sub und Dub bleibt, Dub ist nie die Untertitelfassung',async()=>{
 const run=app(true,"$getUserPreference=name=>({audio:'ja',audio2:'en',audio3:'ja',subs:'de'})[name]")
 assert.equal(run('new Provider().getSettings().supportsDub'),true)
 assert.equal(qualities(JSON.parse(await run("open('Auto').then(JSON.stringify)")))[0],'English')
 assert.deepEqual(JSON.parse(run('JSON.stringify([wishes({dub:false}),wishes({dub:true}),chosen({dub:false}).dub])')),[['ja'],['en','ja'],false])
 assert.equal(app(true,'',true)('new Provider().getSettings().supportsDub'),false)
})
