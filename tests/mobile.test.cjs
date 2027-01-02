const test=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm')
const m=require('../medley.json')
// Seanime Mobile: a store and $sleep like in Seanime, but fetch is written in JavaScript.
function app(dub,setup='',native=false){
 const kept=new Map(),store={get:k=>kept.get(k),set:(k,v)=>{kept.set(k,v)}}
 const web=async(url,options)=>{if(options.signal?.aborted){throw options.signal.reason}return {ok:true,status:200,url,headers:{},text:async()=>'{}'}}
 const box=vm.createContext({URL,console,setTimeout,$sleep:()=>{},$store:store,fetch:native?web.bind(null):web,$getUserPreference:name=>({audio:dub?'de':'ja',audio2:dub?'en':'de',audio3:dub?'ja':'en',subs:'de'})[name]})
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
const servers=answer=>answer.map(entry=>entry.server)
test('App: alle Sprachen in einer Antwort, jede mit eigenen Headern und sauberer Adresse',async()=>{
 const run=app(true),answer=JSON.parse(await run("open('Auto').then(JSON.stringify)"))
 // The app hands a download the server and nothing else, so each language has to be one.
 assert.deepEqual(servers(answer),['German','English','Japanese','Korean','Spanish'])
 assert.deepEqual([...new Set(answer.map(entry=>entry.videoSources[0].quality))],['1080p'])
 for(const {headers,videoSources:[video]} of answer){
  assert.doesNotMatch(video.url,/#/)
  assert.equal(headers.Referer,'https://r'+video.url.match(/example\/(\d+)/)[1]+'.example/')
 }
 assert.deepEqual(answer.map(entry=>entry.videoSources[0].audioLanguages),[['de'],['en'],['ja'],['ko'],['es']])
 // The app asks for every server name, the first answer already holds all.
 await assert.rejects(run("(async()=>open('2'))()"))
 // Nothing starts any more once the call is over.
 await assert.rejects(run("publicRequest('https://a.example/x',{})"),/timeout/)
 await run("new Provider().findEpisodes(JSON.stringify([1,'Test','',1,2026,true,1,false])).then(()=>publicRequest('https://a.example/x',{}))")
})
test('App: mit Untertiteln beginnt der Stream mit einer Sprache, der mehrspurige nur, wenn es sonst keinen gibt',async()=>{
 const first=async setup=>servers(JSON.parse(await app(false,setup)("open('Auto').then(JSON.stringify)")))[0]
 assert.equal(await first(''),'Japanese')
 const alone=await app(false,"has={};var plain=resolveOne;resolveOne=async(k,m,n,want)=>{if(!m.dub){if(k===57){return {...stream(k,'ja',true,several),languages:several}}throw Error('fehlt')}return plain(k,m,n,want)}")("open('Auto')")
 assert.deepEqual([alone[0].server,alone[0].videoSources[0].url],['Japanese','https://a.example/57ja.m3u8'])
})
test('App: bei gleicher Sprache gewinnt der Stream ohne viele Tonspuren, am PC bleibt die Reihenfolge',()=>{
 const pick=(native,height)=>app(false,'',native)(`(()=>{const many={...stream(57,'ja',true,['ja','en','ko','de']),bandwidth:9},one={...stream(36,'ja',true,[],${height}),languages:['ja']};return better(one,many,'ja')})()`)
 assert.deepEqual([pick(false,1080),pick(false,480),pick(true,1080)],[true,false,false])
 const sharp=native=>app(false,'',native)("better(stream(36,'ja',true,[],1080),stream(57,'ja',true,[],2160),'auto')")
 assert.deepEqual([sharp(false),sharp(true)],[true,false])
})
test('App: die Zeichen einer Seite werden nicht einzeln gezählt',()=>{
 const run=native=>{let counted=0;const box=vm.createContext({URL,console,$sleep:()=>{},fetch:native?(()=>{}).bind(null):async()=>{},Buffer:Object.assign(()=>{},{byteLength:text=>{counted++;return text.length}})});vm.runInContext(m.payload,box);counted=0;vm.runInContext("Buffer.byteLength('x'.repeat(5000),'utf8');Buffer.byteLength('kurz')",box);return counted}
 assert.deepEqual([run(false),run(true)],[1,2])
})
test('App: eine Sprache, die nur mehrspurige Streams haben, kommt aus dem leichtesten',async()=>{
 const run=setup=>app(true,`has[7]=[];several=['ja','ko','it','fr','es'];var before=resolveOne;resolveOne=async(k,m,n,want)=>k===114&&want==='auto'?stream(k,'x',false,${setup}):before(k,m,n,want)`)("open('Auto').then(JSON.stringify)")
 const from=async(tracks,name)=>JSON.parse(await run(JSON.stringify(tracks))).find(entry=>entry.server===name)?.videoSources[0].url.match(/example\/(\d+)/)[1]
 assert.deepEqual([await from(['ja','it'],'Italian'),await from(['ja','ko'],'Italian')],['114','57'])
})
test('App: bei nur einer Sprache bleibt die Antwort wie bisher',async()=>{
 const answer=await app(true,"has={34:['de']};several=[];subtitled=async()=>null")("open('Auto')")
 assert.equal(answer.server,'German')
 assert.equal(answer.videoSources[0].quality,'1080p')
})
test('App: Anfragen bekommen nur die Restzeit, Warten endet mit der nächsten Antwort',async()=>{
 const run=app(true)
 run("mobileClock=()=>{};var now=1e12,seen=[];Date.now=()=>now;fetch=async(url,cfg)=>{seen.push(cfg.timeout);now+=1500;return {ok:true}};mobile.until=now+2000")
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
 assert.equal(servers(JSON.parse(await run("open('Auto').then(JSON.stringify)")))[0],'English')
 assert.deepEqual(JSON.parse(run('JSON.stringify([wishes({dub:false}),wishes({dub:true}),chosen({dub:false}).dub])')),[['ja'],['en','ja'],false])
 assert.equal(app(true,'',true)('new Provider().getSettings().supportsDub'),false)
})
test('App: ohne Origin, außer KickAssAnime braucht es, am PC unverändert',()=>{
 const names=(native,k)=>app(true,'',native)(`Object.keys(sentHeaders({k:${k},headers:{Referer:'https://a.example/',Origin:'https://a.example'}})).join()`)
 assert.deepEqual([names(false,36),names(false,57),names(true,36)],['Referer','Referer,Origin','Referer,Origin'])
})
test('App: auf einen Stream, der schnell öffnet, wird kurz gewartet',async()=>{
 const pick=async native=>{
  const run=app(false,'',native)
  run(`var give,late=new Promise(done=>{give=done});resolveOne=async(k,m,n,want)=>{if(k===57){return {...stream(k,'ja',true,['ja','en','ko','de']),languages:['ja','en']}}if(k===36){await late;return {...stream(k,'ja',true,[],1080),languages:['ja'],ownSubtitles:false}}throw Error('fehlt')}
   within=bounded=(job,seconds)=>seconds===2.5?(give(),job):Promise.reject(new Error('timeout'))`)
  return run("compareGroup([57,36],{dub:false},1,'ja',false).then(x=>x.k)")
 }
 assert.deepEqual([await pick(false),await pick(true)],[36,57])
})
test('App: eingebrannte Untertitel vor einem Stream mit vielen Tonspuren, am PC nicht',async()=>{
 const pick=(native,height)=>app(false,'',native)(`openLibrary=()=>null;resolveOne=async(k,m,n,want)=>{if(k===57){return {...stream(k,'ja',true,['ja','en','ko','de']),languages:['ja','en']}}if(k===34){return {...stream(k,'ja',true,[],${height}),languages:[]}}throw Error('fehlt')};pickSource({dub:false,state:{},served:new Map()},1).then(x=>x.k)`)
 assert.deepEqual([await pick(false,1080),await pick(false,480),await pick(true,1080)],[34,57,57])
})
test('App: das Warten auf einen schnelleren Stream hat ein Ende',()=>{
 assert.equal(app(false)("JSON.stringify([spareTime({},2.5,6),spareTime({begun:Date.now()},2.5,6),spareTime({begun:Date.now()-9000},2.5,6)])"),'[2.5,2.5,0.1]')
})
test('App: KickAssAnime bekommt keine Untertitel von Anikage',async()=>{
 const asked=async(native,k)=>{
  const web=async()=>({ok:true,text:async()=>''}),box=vm.createContext({URL,console,$sleep:()=>{},fetch:native?web.bind(null):web})
  vm.runInContext(m.payload,box)
  return vm.runInContext(`(async()=>{const seen=[];within=bounded=job=>job;donated=async k=>{seen.push(k);throw Error('fehlt')};libraryTracks=async()=>[];await addSubtitles({k:${k},headers:{},voice:'ja',tracks:[{url:'https://a.example/en',language:'English'}],videoSources:[{url:'https://a.example/v'}]},{id:1,dub:false},1);return seen.join()})()`,box)
 }
 assert.deepEqual([await asked(false,57),await asked(false,36),await asked(true,57)],['36,114','57,114,123','36,114,123'])
})
test('App: ein Stream ohne Sprachangabe gewinnt gegen viele Tonspuren, am PC zählt die Angabe',()=>{
 const pick=native=>app(false,'',native)("better({...stream(36,'ja',true,[],1080),ownSubtitles:false,languages:[]},{...stream(123,'ja',true,['ja','en','ko','de'],1080),ownSubtitles:false,languages:['ja','en','ko','de']},'ja')")
 assert.deepEqual([pick(false),pick(true)],[true,false])
 const two=native=>app(false,'',native)("better(stream(36,'ja',true,[],1080),{...stream(123,'ja',true,['ja','en'],1080),languages:['ja','en']},'ja')")
 assert.deepEqual([two(false),two(true)],[true,false])
})
test('App: auf eingebrannte Untertitel wird nur begrenzt gewartet',async()=>{
 const run=app(false,"openLibrary=()=>null;addSubtitles=async item=>item;resolveOne=async(k,m,n,want)=>{if(k===36){return {...stream(k,'ja',true,[],1080),ownSubtitles:false,languages:[]}}if(k===34){return new Promise(()=>{})}throw Error('fehlt')};bounded=(job,seconds)=>Promise.race([job,new Promise((_,no)=>setTimeout(()=>no(Error('timeout')),5))])")
 assert.equal(await run("pickSource({dub:false,state:{},served:new Map()},1).then(x=>x.k)"),36)
})
test('App: Zeitgrenzen gelten auch, wenn keine Webseite mehr antwortet',async()=>{
 const asked=[],box=vm.createContext({URL,console,$sleep:()=>{},fetch:async(url,cfg)=>{asked.push(url);await new Promise(done=>setTimeout(done,cfg.timeout*1000));throw Error('timeout')}})
 vm.runInContext(m.payload,box)
 const start=Date.now()
 assert.equal(await vm.runInContext("bounded(new Promise(()=>{}),0.8).catch(error=>error.message)",box),'timeout')
 assert.ok(Date.now()-start<1500)
 await new Promise(done=>setTimeout(done,700))
 assert.deepEqual([asked.length,new Set(asked).size],[2,1])
})
test('App: ohne Netz läuft die Uhr nicht im Kreis',async()=>{
 let asked=0;const box=vm.createContext({URL,console,$sleep:()=>{},fetch:async()=>{asked++;throw Error('offline')}})
 vm.runInContext(m.payload,box)
 vm.runInContext("void bounded(new Promise(()=>{}),5)",box)
 await new Promise(done=>setTimeout(done,50))
 assert.equal(asked,1)
})
test('App: 1080p mit wenigen Tonspuren schlägt 720p mit einer, viele Tonspuren nicht',()=>{
 const pick=(tracks,native=false)=>app(false,'',native)(`better(stream(57,'ja',true,${JSON.stringify(tracks)},1080),{...stream(36,'ja',true,[],720),languages:['ja']},'ja')`)
 assert.deepEqual([pick(['ja','en','de']),pick(['ja','en','ko','de','fr'])],[true,false])
})
test('App: Deutsch in 1080p aus einem Stream, der schon da ist, sonst bleibt der bisherige',()=>{
 const run=(height,tracks,voice='de')=>app(true,'')(`(()=>{const own={...stream(34,'${voice}',false,[],${height}),languages:['${voice}']},other=stream(123,'auto',false,${JSON.stringify(tracks)},1080),got=inFullHd(own,[other]);return got===other?voiceName(got):'eigener'})()`)
 assert.deepEqual([run(720,['ja','en','de']),run(1080,['ja','en','de']),run(720,['ja','en']),run(720,['ja','en','fr','it','de']),run(720,['ja','fr','de'],'fr')],['German','eigener','eigener','eigener','eigener'])
})
test('App: Deutsch in 1080p aus wenigen Tonspuren hält die anderen Sprachen nicht auf, viele Tonspuren schon',async()=>{
 const run=tracks=>app(true,`several=${JSON.stringify(tracks)};var plain=resolveOne;resolveOne=(k,m,n,want)=>k===34&&m.dub?new Promise(()=>{}):plain(k,m,n,want)`)("(()=>{const m={id:1,dub:true,format:'TV',status:'FINISHED',state:{},served:new Map()};return Promise.race([otherVoices(m,1,Promise.resolve(null)).main().then(()=>'fertig'),new Promise(done=>setTimeout(()=>done('wartet'),300))])})()")
 assert.deepEqual([await run(['ja','en','de']),await run(['ja','en','ko','fr','de'])],['fertig','wartet'])
})
// The first call answers with one source, the second one with everything the same search found.
const slow="var asked=0,german=0,free,held=new Promise(resolve=>{free=resolve}),plain=resolveOne;resolveOne=async(k,m,n,want)=>{asked++;german+=Number(k===34&&want==='de');if(m.dub&&!(k===34&&want==='de')){await held}return plain(k,m,n,want)};var part=(extra={})=>new Provider().findEpisodeServer({...ep,acceptsPartial:true,...extra},'Auto')"
test('App: die erste gute Quelle startet sofort, der zweite Ruf setzt dieselbe Suche fort',async()=>{
 const run=app(true,slow),first=JSON.parse(await run("part().then(JSON.stringify)"))
 assert.deepEqual([servers(first),first[0].partial,first[0].videoSources[0].url],[['German'],true,'https://a.example/34de.m3u8'])
 const asked=run('german')
 run('var rest=part({complete:true});free()')
 const all=JSON.parse(await run('rest.then(JSON.stringify)'))
 assert.deepEqual(servers(all),['German','English','Japanese','Korean','Spanish'])
 assert.equal(all[0].videoSources[0].url,first[0].videoSources[0].url)
 assert.ok(all.every(entry=>!('partial' in entry)))
 // A new search would ask AniWorld for German again.
 assert.deepEqual([run('german'),run('searches.size')],[asked,0])
})
test('App: ohne acceptsPartial kommen weiter alle Sprachen in einer Antwort',async()=>{
 const run=app(true,slow)
 run('free()')
 const all=JSON.parse(await run("open('Auto').then(JSON.stringify)"))
 assert.deepEqual(servers(all),['German','English','Japanese','Korean','Spanish'])
 assert.ok(all.every(entry=>!('partial' in entry)))
 assert.equal(run('searches.size'),0)
})
test('App: der zweite Ruf ohne laufende Suche antwortet vollständig',async()=>{
 const run=app(true,slow)
 run('free()')
 assert.deepEqual(servers(JSON.parse(await run("part({complete:true}).then(JSON.stringify)"))),['German','English','Japanese','Korean','Spanish'])
})
test('App: die nächste Folge verliert ihre Anfragen nicht, wenn die Suche davor endet',async()=>{
 const run=app(true,slow)
 await run('part()')
 run('timed(()=>{});free()')
 await run('part({complete:true})')
 await run("publicRequest('https://a.example/x',{})")
})
test('App: ein kleines Bild startet nicht vor einem scharfen, außer die Folge davor hatte auch kein besseres',async()=>{
 const low="has={34:['de'],32:['de']};several=[];var plain=resolveOne;resolveOne=async(k,m,n,want)=>{const item=await plain(k,m,n,want);if(k===34){return {...item,height:720}}if(k===32&&m.dub){await new Promise(resolve=>setTimeout(resolve,300))}return item};var part=()=>new Provider().findEpisodeServer({...ep,acceptsPartial:true},'Auto').then(JSON.stringify);"
 assert.match(JSON.parse(await app(true,low)('part()'))[0].videoSources[0].url,/32de/)
 assert.match(JSON.parse(await app(true,low+"$store.set('klangspur:voices:1',{id:1,until:Date.now()+1e6,from:{},without:[],top:{German:720}})")('part()'))[0].videoSources[0].url,/34de/)
})
test('Die Folgennummern einer langen Serie passen in den Seitenspeicher, die Nummern bleiben',()=>{
 const zip={mappings:{mal_id:21},images:[1],episodes:Object.fromEntries(Array.from({length:1180},(_,i)=>[i+1,{episodeNumber:i+1,title:{en:'T'+i},overview:'x'.repeat(1000),image:'i'}]))}
 const text=app(true)('onlyNumbers('+JSON.stringify(JSON.stringify(zip))+')'),kept=JSON.parse(text)
 assert.ok(text.length<400_000)
 assert.deepEqual([kept.mappings.mal_id,kept.episodes[1180].episodeNumber,kept.episodes[1180].title.en,kept.episodes[1].overview],[21,1180,'T1179',undefined])
})
test('App: hat niemand sonst Deutsch, wartet das kleine Bild nicht die ganze Frist',async()=>{
 const low="has={34:['de']};several=[];var plain=resolveOne;resolveOne=async(k,m,n,want)=>{if(m.dub&&want&&want!=='de'&&want!=='auto'){await new Promise(resolve=>setTimeout(resolve,4000))}const item=await plain(k,m,n,want);return k===34?{...item,height:720}:item};var part=()=>new Provider().findEpisodeServer({...ep,acceptsPartial:true},'Auto').then(JSON.stringify);"
 const run=app(true,low),begun=Date.now()
 assert.match(JSON.parse(await run('part()'))[0].videoSources[0].url,/34de/)
 assert.ok(Date.now()-begun<1500,String(Date.now()-begun))
})
test('App: die zweite Wunschsprache startet erst, wenn niemand die erste hat',async()=>{
 const late="has={57:['de'],36:['en']};several=[];var plain=resolveOne;resolveOne=async(k,m,n,want)=>{if(k===57&&m.dub){await new Promise(resolve=>setTimeout(resolve,300))}return plain(k,m,n,want)};var part=()=>new Provider().findEpisodeServer({...ep,acceptsPartial:true},'Auto').then(JSON.stringify);"
 assert.deepEqual(servers(JSON.parse(await app(true,late)('part()'))),['German'])
})
// The app sends the language that was picked last.
const wish="$store.set=(set=>(k,v)=>set(k,v&&JSON.parse(JSON.stringify(v))))($store.set);var part=extra=>new Provider().findEpisodeServer({...ep,acceptsPartial:true,...extra},'Auto').then(JSON.stringify),german={prefer:{server:'German',audio:['de']}};"
const wait=(ms,when)=>"var before=resolveOne;resolveOne=async(k,m,n,want)=>{if("+when+"){await new Promise(resolve=>setTimeout(resolve,"+ms+"))}return before(k,m,n,want)};"
test('App: die gemerkte Sprache startet auch mit dem Schalter auf Sub, die volle Liste behält ihre Quelle',async()=>{
 for(const prefer of ["{server:'German'}","{audio:['ger']}","{server:'Auto',audio:['de-DE']}","{server:'Spanish',audio:['de']}"]){
  const run=app(false,wish+wait(400,"k===34"))
  const [first,...more]=JSON.parse(await run('part({prefer:'+prefer+'})'))
  assert.deepEqual([first.server,first.partial,first.videoSources[0].url,more.length],['German',true,'https://a.example/34de.m3u8',0])
  const all=JSON.parse(await run('part({complete:true,prefer:'+prefer+'})'))
  assert.deepEqual([all[0].server,all.find(entry=>entry.server==='German').videoSources[0].url],['Japanese',first.videoSources[0].url])
  assert.equal(new Set(servers(all)).size,all.length)
 }
})
test('App: eine gemerkte Sprache außerhalb der drei wichtigsten wartet nicht auf diese, Japanisch gilt auch bei Dub',async()=>{
 const run=app(false,wish+wait(1500,"m.dub&&k!==7")),begun=Date.now()
 assert.deepEqual(servers(JSON.parse(await run("part({prefer:{server:'Spanish'}})"))),['Spanish'])
 assert.ok(Date.now()-begun<1000)
 assert.deepEqual(servers(JSON.parse(await app(true,wish)("part({prefer:{server:'Japanese'}})"))),['Japanese'])
 // Only the stream with several tracks has Korean.
 assert.deepEqual(servers(JSON.parse(await app(false,wish)("part({prefer:{server:'Korean'}})"))),['Korean'])
})
test('App: gibt es die gemerkte Sprache nicht, startet ohne lange Pause die beste andere',async()=>{
 const run=app(false,wish+"has={36:['en']};several=['ja','en'];"+wait(300,"m.dub")),begun=Date.now()
 const [first]=JSON.parse(await run('part(german)'))
 assert.deepEqual([first.server,first.partial],['Japanese',true])
 assert.ok(Date.now()-begun<2500,String(Date.now()-begun))
})
test('App: antwortet niemand zur gemerkten Sprache, startet nach sechs Sekunden die beste andere',async()=>{
 const run=app(false,wish+wait(9000,"m.dub&&want==='de'")+"fetch=(url,{timeout=1}={})=>new Promise((_,no)=>setTimeout(()=>no(Error('timeout')),timeout*1000));"),begun=Date.now()
 assert.deepEqual(servers(JSON.parse(await run('part(german)'))),['Japanese'])
 const passed=Date.now()-begun
 assert.ok(passed>=5900&&passed<7500,String(passed))
})
test('App: ohne gemerkte Sprache und ohne acceptsPartial bleibt die Antwort gleich',async()=>{
 assert.deepEqual(servers(JSON.parse(await app(false,wish+wait(300,"m.dub"))('part()'))),['Japanese'])
 const old=await app(false,wish)("open('Auto').then(JSON.stringify)")
 assert.equal(await app(false,wish)("new Provider().findEpisodeServer({...ep,...german},'Auto').then(JSON.stringify)"),old)
 assert.ok(JSON.parse(old).length>3&&!old.includes('partial'))
})
test('App: eine vorbereitete Folge sucht neu, wenn inzwischen eine andere Sprache gewählt ist',async()=>{
 const run=app(false,wish)
 assert.deepEqual(servers(JSON.parse(await run('part({ahead:true})'))),['Japanese'])
 assert.deepEqual(servers(JSON.parse(await run('part(german)'))),['German'])
})
// A download asks for one language. `asked` holds every language that was looked for.
const saves="var asked=new Set(),known=resolveOne;resolveOne=async(k,m,n,want)=>{asked.add(m.dub?want:'sub');return known(k,m,n,want)};var save=extra=>new Provider().findEpisodeServer({...ep,saves:true,...extra},'Auto').then(JSON.stringify);"
// The clock's address never answers, as in a real network.
const clock="fetch=(real=>(url,cfg={})=>url.includes('192.0.2.1')?new Promise((_,no)=>setTimeout(()=>no(Error('timeout')),cfg.timeout*1000)):real(url,cfg))(fetch);"
const urls=answer=>answer.map(entry=>entry.videoSources[0].url.slice(18,-5))
test('App: ein Download sucht nur die gewählte Sprache, auch mit dem Schalter auf Sub',async()=>{
 for(const [dub,name,first,looked] of [[true,'German','34de',['de']],[false,'German','34de',['de']],[true,'English','36en',['en']],[true,'Japanese','57ja',['sub']],[false,'Korean','57multi',['ko']]]){
  const run=app(dub,"var plain=resolveOne;resolveOne=(k,m,n,want)=>k===57&&m.dub&&want==='ko'?{...stream(k,'multi',false,several),want}:plain(k,m,n,want);"+saves)
  const all=JSON.parse(await run(`save({prefer:{server:'${name}'}})`))
  assert.deepEqual([servers(all),urls(all),run('[...asked].join()')],[[name],[first],looked.join()])
  assert.ok(!('partial' in all[0]))
 }
})
test('App: ein Download ohne gewählte Sprache nimmt die erste aus den Einstellungen',async()=>{
 for(const extra of ['{}',"{prefer:{server:'Auto'}}"]){
  for(const [dub,name] of [[true,'German'],[false,'Japanese']]){
   const run=app(dub,saves),all=JSON.parse(await run(`save(${extra})`))
   assert.deepEqual([servers(all),run('asked.size')],[[name],1])
  }
 }
 assert.deepEqual(servers(JSON.parse(await app(true,"has={36:['en']};several=[];"+saves)('save()'))),['English'])
})
test('App: fehlt die Sprache eines Downloads, kommt die volle Liste wie bisher',async()=>{
 const all=await app(true,saves)("save({prefer:{server:'Polish'}})")
 assert.equal(all,await app(true)("open('Auto').then(JSON.stringify)"))
 assert.ok(JSON.parse(all).length>3)
})
test('App: ein Download bekommt höchstens zwei Ersatzquellen derselben Sprache, langsame halten ihn nicht auf',async()=>{
 const run=app(false,"resolveOne=async(k,m,n,want)=>{if(!m.dub&&[57,36,114,123].includes(k)){return stream(k,'ja',true)}if(m.dub&&k===34){return stream(k,'de',false)}if(m.dub&&k===32){return new Promise(()=>{})}throw Error('fehlt')};"+clock+saves)
 const all=JSON.parse(await run("save({prefer:{server:'Japanese'}})"))
 assert.deepEqual([servers(all),new Set(urls(all)).size],[['Japanese','Japanese','Japanese'],3])
 assert.ok(all.every(entry=>!('partial' in entry)))
 const begun=Date.now()
 assert.deepEqual(urls(JSON.parse(await run("save({prefer:{server:'German'}})"))),['34de'])
 assert.ok(Date.now()-begun<2000,String(Date.now()-begun))
 // English has one source in front, the next ones are asked along with it.
 const two=app(true,"has={36:['en'],57:['en']};several=[];"+saves)
 assert.deepEqual(urls(JSON.parse(await two("save({prefer:{server:'English'}})"))),['36en','57en'])
})
test('App: ein kleines deutsches Bild weicht beim Download einem scharfen mit wenigen Tonspuren, es bleibt als Ersatz',async()=>{
 const low=tracks=>app(true,`resolveOne=async(k,m,n,want)=>{if(m.dub&&k===34){return stream(k,'de',false,[],720)}if(m.dub&&k===123&&want==='de'){return {...stream(k,'multi',false,${JSON.stringify(tracks)}),want}}throw Error('fehlt')};`+saves)("save({prefer:{server:'German'}})")
 assert.deepEqual(urls(JSON.parse(await low(['ja','de']))),['123multi','34de'])
 assert.deepEqual(urls(JSON.parse(await low(['ja','de','en','fr']))),['34de','123multi'])
})
test('App: das Ende eines Downloads nimmt einer laufenden Suche nicht die Anfragen',async()=>{
 const run=app(true,clock+slow)
 await run('part()')
 await run("new Provider().findEpisodeServer({...ep,saves:true,prefer:{server:'German'}},'Auto')")
 await run("publicRequest('https://a.example/x',{})")
 run('free()')
 assert.deepEqual(servers(JSON.parse(await run("part({complete:true}).then(JSON.stringify)"))),['German','English','Japanese','Korean','Spanish'])
 await run("new Provider().findEpisodeServer({...ep,saves:true},'Auto')")
 await assert.rejects(run("publicRequest('https://a.example/x',{})"),/timeout/)
})
// Every source with the resolutions of its master playlist.
const sized=(list,extra='')=>`var sizes=${JSON.stringify(list)},tried=new Set();resolveOne=async(k,m,n,want)=>{const own=sizes[k+(m.dub?want:'sub')];if(k!==57||want!=='auto'){tried.add(k)}if(!own){throw Error('fehlt')}return {...stream(k,m.dub?want:'ja',!m.dub,[],own[0]),sizes:own}};${extra}`
const shown=answer=>answer.map(entry=>[entry.server,entry.headers.Referer.slice(9,-9),entry.videoSources.map(video=>video.quality).join()])
test('App: jede Auflösung der Hauptliste steht zur Wahl, alte Apps bekommen nur die höchste',async()=>{
 const list={'34de':[1080,720,480],'36en':[1080],'57sub':[1080,360]},run=app(true,sized(list))
 const old=JSON.parse(await run("open('Auto').then(JSON.stringify)"))
 assert.deepEqual(shown(old),[['German','34','1080p'],['English','36','1080p'],['Japanese','57','1080p']])
 const all=JSON.parse(await app(true,sized(list))("new Provider().findEpisodeServer({...ep,acceptsPartial:true,complete:true},'Auto').then(JSON.stringify)"))
 assert.deepEqual(shown(all),[['German','34','1080p,720p,480p'],['English','36','1080p'],['Japanese','57','1080p,360p']])
 const videos=all[0].videoSources
 assert.equal(new Set(videos.map(video=>video.url)).size,1)
 assert.deepEqual(videos[0],old[0].videoSources[0])
 assert.deepEqual([videos[2].label.split(' · ')[1],videos[2].audioLanguages],['480p',['de']])
})
test('App: eine kleinere Auflösung kommt aus einer anderen Quelle derselben Sprache, mit deren Headern',async()=>{
 const run=app(false,sized({'57sub':[1080],'36sub':[1080,720,480],'123sub':[1080,480,360],'34de':[480]}))
 const part=JSON.parse(await run("new Provider().findEpisodeServer({...ep,acceptsPartial:true},'Auto').then(JSON.stringify)"))
 assert.ok(part[0].partial&&part.slice(1).every(entry=>!entry.partial&&entry.server===part[0].server))
 const all=JSON.parse(await run("new Provider().findEpisodeServer({...ep,acceptsPartial:true,complete:true},'Auto').then(JSON.stringify)"))
 const japanese=all.filter(entry=>entry.server==='Japanese')
 assert.equal(japanese.flatMap(entry=>entry.videoSources.map(video=>video.quality)).join(),'1080p,720p,480p,360p')
 for(const entry of japanese){assert.ok(entry.videoSources.every(video=>video.url.includes('/'+entry.headers.Referer.slice(9,-9)+'ja')))}
 assert.deepEqual(shown(all.filter(entry=>entry.server==='German')),[['German','34','480p']])
})
test('App: ohne die gewünschten Untertitel ergänzt eine Quelle nichts',()=>{
 const run=app(false),menu=own=>run(`mobileMenu([['Japanese',{...stream(57,'ja',true),sizes:[1080]}]],[{...stream(123,'ja',true),sizes:[1080,480],ownSubtitles:${own}}]).length`)
 assert.deepEqual([menu(false),menu(true)],[1,2])
})
test('App: ein Download beginnt mit der gewünschten Auflösung, sonst der nächstkleineren, sonst der nächstgrößeren',async()=>{
 const save=(list,quality)=>app(false,sized(list,saves))(`save({prefer:{server:'Japanese'${quality?`,quality:'${quality}'`:''}}})`).then(JSON.parse)
 const list={'57sub':[1080],'36sub':[1080,720],'123sub':[1080,360]}
 for(const [quality,first] of [['720p','36'],['480p','123'],['360p','123'],['240p','123'],['1080p','57'],['','57']]){
  const all=shown(await save(list,quality))
  assert.deepEqual([quality,all[0][1]],[quality,first])
  assert.ok(all.length<4&&all.every(([name])=>name==='Japanese'))
 }
})
test('App: hat die erste Gruppe die Auflösung nicht, fragt ein Download die nächsten Quellen, höchstens zwölf Sekunden',async()=>{
 const far={'57sub':[1080],'12sub':[1080,480]},run=app(false,sized(far,saves))
 assert.equal(shown(JSON.parse(await run("save({prefer:{server:'Japanese',quality:'480p'}})")))[0][1],'12')
 const plain=app(false,sized(far,saves))
 await plain("save({prefer:{server:'Japanese'}})")
 assert.equal(plain('tried.has(12)'),false)
 const hung=app(false,sized({'57sub':[1080]},"var quick=resolveOne;resolveOne=(k,...rest)=>k===12?new Promise(()=>{}):quick(k,...rest);"+clock+saves)),begun=Date.now()
 assert.equal(shown(JSON.parse(await hung("save({prefer:{server:'Japanese',quality:'480p'}})")))[0][1],'57')
 assert.ok(Date.now()-begun<14000,String(Date.now()-begun))
})
test('App: eine Quelle mit mehreren Tonspuren zählt beim Speichern wie jede andere, die App nimmt die genannte Sprache',async()=>{
 const save=tracks=>app(true,`resolveOne=async(k,m,n,want)=>{if(!m.dub||want!=='en'){throw Error('fehlt')}if(k===36){return {...stream(k,'en',false),sizes:[1080]}}if(k===57){return {...stream(k,'multi',false,${JSON.stringify(tracks)}),want,sizes:[1080,360]}}throw Error('fehlt')};`+saves)("save({prefer:{server:'English',quality:'360p'}})").then(JSON.parse).then(shown)
 assert.deepEqual(await save(['en','de']),[['English','57','1080p,360p'],['English','36','1080p']])
 assert.deepEqual(await save(['en','ja']),[['English','57','1080p,360p'],['English','36','1080p']])
})
test('App: die Auflösungen kommen aus der Hauptliste, ohne weitere Anfrage',async()=>{
 const master='#EXTM3U\n'+[[480,1],[1080,3],[720,2],[1080,4]].map(([h,w])=>'#EXT-X-STREAM-INF:BANDWIDTH='+w+'000000,RESOLUTION=1x'+h+'\n'+h+'.m3u8').join('\n')
 const run=app(false,`var asks=0;fetch=async url=>{asks++;return {ok:true,status:200,url,headers:{},text:async()=>${JSON.stringify(master)}}}`)
 const item=JSON.parse(await run("inspectSource({url:'https://a.example/m.m3u8',type:'m3u8'},{},12,{dub:false},'ja').then(JSON.stringify)"))
 assert.deepEqual([item.height,item.sizes,run('asks')],[1080,[1080,720,480],1])
})
// 57 has all twelve episodes that are out, 36 never answers.
const running="var list=n=>Array.from({length:n},(_,i)=>({number:i+1})),out=12;aniCount=async()=>out;episodeList=async k=>{if(k===57){return list(12)}if(k===114){return list(13)}if(k===123){return list(11)}await new Promise(resolve=>setTimeout(resolve,6000));return []};var show=JSON.stringify([1,'Test','',25,2026,false,1,true]),count=()=>new Provider().findEpisodes(show).then(found=>found.length);"
test('App: die Liste einer laufenden Serie ist fertig, sobald sie alle erschienenen Folgen hat',async()=>{
 const begun=Date.now()
 // An episode that is here early stays.
 assert.equal(await app(false,running)('count()'),13)
 assert.ok(Date.now()-begun<1500)
 for(const out of [14,0]){
  const start=Date.now()
  assert.equal(await app(false,running+'out='+out+';')('count()'),13)
  assert.ok(Date.now()-start>=3900,'eine Folge fehlt noch oder AniList schweigt')
 }
})
test('Anikoto fragt bei laufenden Serien gleich nach den erschienenen Folgen',async()=>{
 for(const [last,most] of [[12,4],[13,7],[11,4],[3,9]]){
  const run=app(false,"var asked=[];fetch=async url=>{const n=Number(/stream\\/ani\\/7\\/(\\d+)\\//.exec(url)?.[1]);if(n){asked.push(n)}return {ok:true,status:200,url,headers:{},text:()=>n&&n<="+last+"?'<div data-id=\"1\">':'<div>'}};aniCount=async()=>12;")
  const found=await run("(async()=>{const a=new sources[36]();return (await a.findEpisodes('mp:7$sub$ec25$pt0')).length})()")
  assert.equal(found,last)
  assert.ok(run('asked.length')<=most,last+': '+run('asked.join()'))
 }
})
test('PC: ab der zweiten Folge endet das Warten, sobald alle Sprachen der letzten da sind',async()=>{
 // Nobody ever answers for Portuguese. Spanish takes a moment and has to be in the menu all the same.
 // Seanime's fetch lets other work run in between, without that the timer below would never fire.
 const run=app(true,"var web=fetch;fetch=async(...a)=>{await new Promise(done=>setTimeout(done,1));return web(...a)};var plain=resolveOne;resolveOne=async(k,m,n,want)=>{if(want==='pt'){return new Promise(()=>{})}if(want==='es'){await new Promise(done=>setTimeout(done,700))}return plain(k,m,n,want)};var play=n=>new Provider().findEpisodeServer({number:n,id:ep.id.replace(/1]$/,n+']')},'Auto').then(()=>[...$store.get(menuKey({number:n,id:ep.id.replace(/1]$/,n+']')})).list].join())",true)
 const timed=async n=>{const from=Date.now(),answer=await run('play('+n+')');return [Date.now()-from,answer]}
 const [slow,before]=await timed(1),[fast,after]=await timed(2)
 assert.match(before,/Spanish/)
 assert.equal(after,before)
 assert.ok(slow>2500&&fast>=700&&fast<2000,slow+' '+fast)
})
