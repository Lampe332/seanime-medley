const test=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const m=require('../klangspur.json')
const ctx=vm.createContext({fetch:()=>{throw Error('Offline')},URL,console})
const provider=()=>vm.runInContext('new Provider()',ctx)
vm.runInContext(m.payload,ctx,{timeout:2000})
test('Name, eingebettetes Icon und eigenständige Laufzeit',()=>{
 assert.equal(m.id,'klangspur')
 assert.match(m.icon,/^data:image\/png;base64,[A-Za-z0-9+/]+=*#medley\.png$/)
 assert.ok(m.notes.includes('Medley Player'))
 assert.deepEqual(Buffer.from(new URL(m.icon).pathname.split(',')[1],'base64'),fs.readFileSync(__dirname+'/../assets/medley-160.png'))
 // The only local address is Seanime itself, see playerProxy().
 assert.doesNotMatch(m.payload.replace("const seanimeHere='http://127.0.0.1:43211'",''),/localhost|127\.0\.0\.1|45262|tools\.preview/)
 assert.equal(Object.keys(require('../src/index.json')).length,45)
 assert.equal(provider().getSettings().episodeServers[0],'Auto')
})
test('Getrennte Aufrufe, Serien-ID, Dub und Sub',async()=>{
 const media={id:154_587,romajiTitle:'Sousou no Frieren',format:'TV',status:'FINISHED',episodeCount:28,startDate:{year:2023},isAdult:false}
 for(const dub of [true,false]){
  const [hit]=await provider().search({media,dub})
  assert.equal(JSON.parse(hit.id)[0],media.id)
  assert.equal(hit.subOrDub,dub?'dub':'sub')
 }
 assert.equal((await provider().search({media:{...media,isAdult:true}})).length,0)
})
test('Kein fremder Server und keine abweichende Folgennummer',async()=>{
 await assert.rejects(provider().findEpisodeServer({id:'["123",1]',number:2},'Auto'))
 await assert.rejects(provider().findEpisodeServer({id:'["123",1]',number:1},'Fremd'))
})
function sandbox(audio,raw){
 const box=vm.createContext({URL,console,$getUserPreference:()=>audio,fetch:async()=>({ok:true,text:async()=>raw})})
 vm.runInContext(m.payload,box)
 return code=>vm.runInContext(code,box)
}
const resolveFirst="new Provider().findEpisodeServer({number:1,id:JSON.stringify([JSON.stringify([1,'Test','',1,2026,true,1,false]),1])},'Auto')"
const master='#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",LANGUAGE="deu-DE"\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="b",LANGUAGE="eng"\n#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080,AUDIO="b"\nb.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1280x720,AUDIO="a"\na.m3u8'
const inspect="checkSegment=async()=>{};inspectSource({type:'m3u8',url:'https://test.example/master'}, {},57,{dub:true},preference())"
test('Nur passende HLS-Gruppe für die Qualitätswertung',async()=>{
 const a=await sandbox('de',master)(inspect)
 assert.equal(a.height,720)
 assert.equal(a.bandwidth,2_000_000)
 await assert.rejects(sandbox('de',master.replace('deu-DE','fra'))(inspect))
})
test('Keine leere oder verschlüsselte Playlist',async()=>{
 for(const raw of ['#EXTM3U\n',master+'\n#EXT-X-KEY:METHOD=AES-128']){await assert.rejects(sandbox('de',raw)(inspect))}
})
test('Sprachcodes und alle Manifestoptionen',()=>{
 const run=sandbox('auto',master)
 assert.equal(run("['ara','ind','kor','pol','tha','fil','rus','und'].map(languageCode).join()"),'ar,id,ko,pl,th,tl,ru,')
 for(const opt of m.userConfig.fields[0].options){assert.equal(sandbox(opt.value,master)('preference()'),opt.value)}
})
test('Deutsch startet bei deutschen Quellen, KickAssAnime springt erst danach ein',async()=>{
 for(const [offline,expected] of [['[]',34],['[32,34]',57]]){
  const result=await sandbox('de',master)(`resolveOne=async k=>{if(${offline}.includes(k))throw Error('offline');return {languages:k===57?['de']:[],height:k===34?1080:720,bandwidth:1,headers:{},videoSources:[k]}}
  new Provider().findEpisodeServer({number:1,id:JSON.stringify([JSON.stringify([1,'A','',1,2024,true,1,false]),1])},'Auto')`)
  assert.equal(result.videoSources[0],expected)
 }
})
test('KAA probiert nach leerer Suche englischen Titel und verwirft doppelte Treffer',async()=>{
 const run=sandbox('auto',master)
 const call="episodeList(57,{romajiTitle:'Original',englishTitle:'Alias',startDate:{},dub:true})"
 assert.equal((await run(`sources[57]=class {async search({query}){if(query==='Original')throw Error('ERROR: no anime found');return [{id:1,title:query}]} async findEpisodes(){return [{number:1}]}}; `+call)).length,1)
 await assert.rejects(run(`sources[57]=class {async search(){return [{id:1,title:'Alias'},{id:2,title:'Alias'}]} async findEpisodes(){return [{number:1}]}}; `+call))
})
test('Folgenlisten werden je Serie und Modus wiederverwendet, fehlende Folgen neu gesucht',async()=>{
 const run=sandbox('auto',master)
 run(`var $store=new Map(),calls=0,media={id:1,startDate:{year:2026},dub:true,status:'RELEASING'}
 loadEpisodes=async()=>[{number:++calls}]`)
 await run('episodeList(34,media)')
 await run('episodeList(34,media,1)')
 assert.equal(run('calls'),1)
 await run('episodeList(34,media,2)')
 await run('episodeList(34,{...media,dub:false})')
 await run('episodeList(34,{...media,id:2})')
 run("$store.get('klangspur:episodes:34:true').until=0")
 await run('episodeList(34,{...media,id:2})')
 assert.equal(run('calls'),5)
})
test('Serverausfall und abweichende Tonspur lassen geprüfte Alternative zu',async()=>{
 const run=sandbox('de',master)
 const result=await run(`resolveOne=async k=>{if(k!==32)throw Error('offline');return {languages:['de'],height:720,headers:{},videoSources:[k]}}
 new Provider().findEpisodeServer({number:1,id:JSON.stringify([JSON.stringify([1,'A','',1,2024,true,1,false]),1])},'Auto')`)
 assert.equal(result.videoSources[0],32)
})
test('Anime-Sama akzeptiert nur VF der ersten Staffel und verwirft VOSTFR',async()=>{
 const run=sandbox('fr',master)
 const hits=await run(`const sama=new sources[4]()
 Object.getPrototypeOf(Object.getPrototypeOf(sama)).search=async()=>[
 {title:'Death Note: Saison 1',id:'catalogue/death-note/saison1/vostfr/'},
 {title:'Death Note: Saison 2',id:'catalogue/death-note/saison2/vostfr/'},
 {title:'Death Note: Saison 1',id:'catalogue/death-note/saison2/vf/'}]
 sama.search({dub:true})`)
 assert.equal(hits.length,1)
 assert.equal(hits[0].title,'Death Note')
 assert.equal(hits[0].id,'catalogue/death-note/saison1/vf/')
 assert.equal(await run("sama.findEpisodeServer({number:1,id:JSON.stringify({index:0,lang:'vostfr'})},'Vidmoly')"),null)
 assert.equal(run("groups({dub:true}).flat().join()"),'4,109,129,57,36,114,123')
 assert.equal(run("groups({dub:false}).flat().includes(4)"),false)
})
test('Anime-Sama übernimmt weder falsche Folgen noch abweichende Sprachcodes',async()=>{
 const run=sandbox('fr',master)
 assert.equal(await run("new sources[4]().findEpisodeServer({number:2,id:JSON.stringify({index:0,lang:'vf'})},'Vidmoly')"),null)
 await assert.rejects(run(inspect.replace('57','4')))
})
test('KAA pausiert bei Rate-Limit und bleibt bei normalem Suchfehler erreichbar',async()=>{
 const run=sandbox('auto',master)
 run(`var $store=new Map(),requests=0
 fetch=async(_,options)=>({status:++requests===1?404:429,text:async()=>String(options.timeout)})`)
 const call="publicRequest('https://kaa.al/api/fsearch',{})"
 assert.equal(await (await run(call)).text(),'4')
 assert.equal((await run(call)).status,429)
 await assert.rejects(run(call))
 assert.equal(run('requests'),2)
 run('$store.clear()')
 await run(call)
 assert.equal(run('requests'),3)
})
test('Französisch wartet bei Full-HD VF nicht auf weitere Anbieter',async()=>{
 const run=sandbox('fr',master)
 await run(`var attempts=[]
 resolveOne=async k=>{attempts.push(k);return {k,languages:[],height:1080,videoSources:[k]}}
 new Provider().findEpisodeServer({number:1,id:JSON.stringify([JSON.stringify([1,'A','',1,2024,true,1,false]),1])},'Auto')`)
 // Both French sources are asked together, the multi-track ones are not needed.
 assert.equal(run('attempts.join()'),'4,109')
})
test('Schnell kann starten, während der zweite Vergleich noch läuft',async()=>{
 const run=sandbox('fast',master)
 const first=await run(`resolveOne=async k=>k===12?{k,languages:['ja','en']}:new Promise(()=>{})
 compareGroup([57,12],{},1,'auto',true)`)
 assert.equal(first.k,12)
 assert.equal(run('targetLanguage({dub:true})'),'auto')
 assert.equal(run('targetLanguage({dub:false})'),'ja')
})
test('Schnell wartet bei einer einzelnen Spur auf die mehrsprachige Alternative',async()=>{
 const run=sandbox('fast',master)
 const result=await run(`resolveOne=async k=>({k,languages:k===57?['ja']:['fr','ja']})
 compareGroup([57,12],{},1,'auto',true)`)
 assert.equal(result.k,12)
})
test('Englisch wechselt bei Ausfall und fehlendem EN-Tag bis zu AnimeGG',async()=>{
 const run=sandbox('en',master.replace('eng','fra'))
 const result=await run(`var calls=[]
 resolveOne=async (k,m,n,want)=>{
   calls.push(k)
   if([24,36,12,4,123].includes(k))throw Error('HTTP 503')
   probeMedia=async()=>{}
   return inspectSource({url:'https://test.example/media',type:k===57?'m3u8':'mp4'},{},k,{dub:true},want)
 }
 `+resolveFirst)
 assert.equal(run('calls.join()'),'36,57,12,4,114,123,9,24')
 assert.match(result.videoSources[0].quality,/AnimeGG/)
})
test('Rangliste geht Sprache für Sprache weiter und fragt tote Quellen nur einmal',async()=>{
 const run=sandbox('de',master)
 const result=await run(`var tried=[];probeMedia=async()=>{}
 $getUserPreference=name=>({audio:'de',audio2:'es',audio3:'none'})[name]
 episodeList=async k=>{tried.push(k);if(k!==58)throw Error('offline');return [{number:1}]}
 sources[58]=class{async findEpisodeServer(){return {videoSources:[{type:'mp4',url:'https://a1.test.example:183/a.mp4'}]}}}
 `+resolveFirst)
 assert.equal(run('wishes({dub:true}).join()'),'de,es')
 assert.equal(run('[...new Set(tried)].join()'),'34,32,7,58,57,36,114,123')
 assert.match(result.videoSources[0].label,/^ES/)
})
test('Filme behalten Format und Titelvarianten, Synchro-Zusätze stören nicht',async()=>{
 const run=sandbox('it',master)
 const [hit]=await run("new Provider().search({dub:true,media:{id:5,romajiTitle:'Kimi no Na wa.',synonyms:['Your Name'],format:'MOVIE',status:'FINISHED',episodeCount:1,startDate:{year:2016},isAdult:false}})")
 const list=await run(`sources[21]=class{async search(){return [{id:1,title:'Your Name (ITA)'}]} async findEpisodes(){return [{number:1}]}}
 loadEpisodes(21,decode(${JSON.stringify(hit.id)}),'it')`)
 assert.equal(list.length,1)
 assert.equal(run("plainTitle('Italian Days')"),'Italian Days')
 const season=await run(`sources[21]=class{async search(){return [{id:1,title:'Kusuriya'},{id:3,title:'Kusuriya 3'}]} async findEpisodes(id){return [{number:1,id}]}}
 loadEpisodes(21,{romajiTitle:'Kusuriya 3',synonyms:['Kusuriya'],startDate:{},dub:true},'it')`)
 assert.equal(season[0].id,3)
})
test('Unfertige Synchro zählt nur bei neuen Serien und ohne Lücken',async()=>{
 const run=sandbox('de',master)
 const call=(year,nums)=>run(`sources[32]=class{async search(){return [{id:1,title:'Neu'}]} async findEpisodes(){return [${nums}].map(number=>({number}))}}
 loadEpisodes(32,{romajiTitle:'Neu',status:'FINISHED',episodeCount:12,startDate:{year:${year}},dub:true})`)
 const now=new Date().getFullYear()
 assert.equal((await call(now,'1,2,3')).length,3)
 await assert.rejects(call(now,'1,3'))
 await assert.rejects(call(2010,'1,2,3'))
})
test('AniWorld weicht bei VOE-Ausfall auf VidMoly aus',async()=>{
 const run=sandbox('de',master)
 const result=await run(`var asked=[];probeMedia=async()=>{}
 episodeList=async()=>[{number:1}]
 sources[34]=class{async findEpisodeServer(ep,server){asked.push(server);if(server==='VOE')throw Error('503');return {videoSources:[{type:'mp4',url:'https://media.example/a.mp4'}]}}}
 resolveOne(34,{id:1,dub:true},1,'de')`)
 assert.equal(run('asked.join()'),'VOE,VidMoly')
 assert.equal(result.k,34)
})
test('Untertitel richten sich nach der ersten Wunschsprache',()=>{
 assert.equal(sandbox('de',master)("groups({dub:false}).flat().join()"),'57,36,114,123,34,32,12,9,20,24')
 assert.equal(sandbox('en',master)("groups({dub:false}).flat().join()"),'57,36,114,123,12,34,32,9,20,24')
 assert.equal(sandbox('es',master)("groups({dub:false}).flat().join()"),'57,36,114,123,7,111,119,127,12,34,32,9,20,24')
 const subs=m.userConfig.fields.find(f=>f.name==='subs').options.map(o=>o.value)
 assert.equal(sandbox('de',master)(`${JSON.stringify(subs)}.every(k=>subtitleNames[k])`),true)
})
test('Sub nimmt umschaltbare deutsche Untertitel vor eingebrannten und die vor fremden',async()=>{
 const id="JSON.stringify([JSON.stringify([1,'A','',1,2024,false,1,false]),1])"
 for(const [own,alive,expected] of [[true,[57,34],57],[false,[57,34],34],[false,[57],57]]){
  const result=await sandbox('de',master)(`resolveOne=async k=>{if(!${JSON.stringify(alive)}.includes(k))throw Error('offline');return {k,ownSubtitles:k===57&&${own},languages:['ja'],height:1080,bandwidth:1,headers:{},videoSources:[k]}}
  new Provider().findEpisodeServer({number:1,id:${id}},'Auto')`)
  assert.equal(result.videoSources[0],expected)
 }
})
test('Samehadaku listet nur eigene Folgen und kommt nur bei indonesischen Untertiteln dran',async()=>{
 const run=sandbox('id',master)
 const list=await run(`var same=new sources[102]()
 fetch=async()=>({ok:true,text:async()=>'<a href="https://v1.samehadaku.si/test-episode-1/" class="x"> 1 </a><a href="https://v1.samehadaku.si/test-episode-2-end/">2</a><a href="https://v1.samehadaku.si/other-episode-9/">Other Episode 9</a>'})
 same.findEpisodes('test')`)
 assert.equal(list.map(x=>x.number).join(),'1,2')
 assert.equal(run("groups({dub:false}).flat().includes(102)"),true)
 assert.equal(sandbox('de',master)("groups({dub:false}).flat().includes(102)"),false)
})
test('Ohne passende Untertitel endet die Suche nach den dafür zuständigen Quellen',async()=>{
 const run=sandbox('id',master)
 await run(`var asked=[]
 resolveOne=async k=>{asked.push(k);if(k!==57)throw Error('offline');return {k,ownSubtitles:false,languages:['ja'],height:1080,bandwidth:1,headers:{},videoSources:[k]}}
 new Provider().findEpisodeServer({number:1,id:JSON.stringify([JSON.stringify([1,'A','',1,2024,false,1,false]),1])},'Auto')`)
 assert.equal(run('asked.join()'),'117,102,126,57,36,114,123')
})
test('Doppelte Katalogeinträge entscheidet die Folgenzahl, Suchfehler stoppen nicht',async()=>{
 const run=sandbox('de',master)
 const list=await run(`sources[32]=class{
  async search({query}){if(query==='Romaji')throw Error('HTTP 404');return [{id:1,title:'English'},{id:12,title:'English TV'}]}
  async findEpisodes(id){return Array.from({length:id},(_,i)=>({number:i+1,id}))}}
 loadEpisodes(32,{romajiTitle:'Romaji',englishTitle:'English',status:'FINISHED',episodeCount:12,startDate:{year:2010},dub:true})`)
 assert.equal(list.length,12)
 assert.equal(list[0].id,12)
})
const listCall=(running,sizes)=>sandbox('de',master)(`var asked=[]
 episodeList=async k=>{asked.push(k);return Array.from({length:(${JSON.stringify(sizes)})[k]||0},(_,i)=>({number:i+1}))}
 new Provider().findEpisodes(JSON.stringify([1,'A','',12,2024,true,1,${running}])).then(list=>[list.length,asked.join()])`)
test('Laufende Serien zeigen die längste Folgenliste, fertige die erste vollständige',async()=>{
 assert.deepEqual([...await listCall(true,{34:3,32:5,57:11})],[11,'34,32,57,36,114,123'])
 assert.deepEqual([...await listCall(false,{34:12,57:12})],[12,'34,32'])
})
const thirdChoice=third=>sandbox('de',master)(`$getUserPreference=name=>({audio:'de',audio2:'none',audio3:'${third}',subs:'de'})[name]
 resolveOne=async (k,m)=>{if(m.dub||k!==34)throw Error('offline');return {k,languages:[],height:720,headers:{},videoSources:['sub']}}
 `+resolveFirst)
test('Ohne Synchro kommt bei Japanisch in der Rangliste die Untertitelfassung',async()=>{
 assert.equal((await thirdChoice('ja')).videoSources[0],'sub')
 await assert.rejects(thirdChoice('none'))
})
test('Full HD in der Wunschsprache wartet nicht auf hängende Quellen',async()=>{
 const result=await sandbox('de',master)(`resolveOne=k=>k===32?new Promise(()=>{}):Promise.resolve({k,languages:['de'],height:1080,headers:{},videoSources:[k]})
 `+resolveFirst)
 assert.equal(result.videoSources[0],34)
})
test('Hängende Quellen pausieren nur für die Serie, erst ab der zweiten für alle',async()=>{
 const run=sandbox('de',master)
 const seen=await run(`var $store=new Map(),now=1e12,asked=[],hang=true;Date.now=()=>now;otherVoices=()=>({found:new Map(),more:[],done:Promise.resolve(),main:()=>Promise.resolve(),keep(){}});mobileMenu=()=>[];subtitled=async()=>null
 episodeList=async()=>[{number:1}];resolveServer=async k=>{asked.push(k);if(k===34&&hang){now+=20_000;throw Error('timeout')}if(k!==34&&k!==57)throw Error('offline');return {k,languages:['de'],height:720,headers:{},videoSources:[k]}}
 const play=async id=>{asked=[];const r=await new Provider().findEpisodeServer({number:1,id:JSON.stringify([JSON.stringify([id,'Test','',1,2026,true,1,false]),1])},'Auto');return [r.videoSources[0],asked.includes(34)]}
 ;(async()=>{const out=[await play(1),await play(1)];hang=false;out.push(await play(2));hang=true;out.push(await play(3));hang=false;out.push(await play(4));return JSON.stringify(out)})()`)
 // Show 1 hangs and is skipped there, show 2 still starts at AniWorld, after show 3 it is paused for show 4 as well.
 assert.equal(seen,JSON.stringify([[57,true],[57,false],[34,true],[57,true],[57,false]]))
})
test('Pausierte Quellen werden ohne Alternative wieder gefragt, langsame Treffer nie pausiert',async()=>{
 const run=sandbox('de',master)
 const seen=await run(`var $store=new Map(),now=1e12,fail=false;Date.now=()=>now;otherVoices=()=>({found:new Map(),more:[],done:Promise.resolve(),main:()=>Promise.resolve(),keep(){}});mobileMenu=()=>[];subtitled=async()=>null
 episodeList=async()=>[{number:1}];resolveServer=async k=>{if(k!==34)throw Error('offline');now+=20_000;if(fail)throw Error('timeout');return {k,languages:['de'],height:720,headers:{},videoSources:[k]}}
 const play=()=>new Provider().findEpisodeServer({number:1,id:JSON.stringify([JSON.stringify([1,'Test','',1,2026,true,1,false]),1])},'Auto').then(r=>r.videoSources[0],()=>0)
 ;(async()=>{const out=[await play(),$store.size];fail=true;out.push(await play());fail=false;out.push(await play());return JSON.stringify(out)})()`)
 assert.equal(seen,'[34,0,0,34]')
})
test('Tote Verbindung endet nach dem Zeitlimit, der zweite Versuch zählt',async()=>{
 // A bound function looks native, as Seanime's own fetch does. $sleep moves the clock.
 const sent=[];let now=1e12,ticks=0
 const web=(url,options)=>{
  if(options.signal?.aborted){ticks++;return Promise.reject(options.signal.reason)}
  sent.push(url)
  return url.includes('stumm')||(url.includes('zweiter')&&!sent.slice(0,-1).includes(url))?new Promise(()=>{}):Promise.resolve({ok:true,status:200})
 }
 const box=vm.createContext({URL,console,$sleep:ms=>{now+=ms},fetch:web.bind(null),jetzt:()=>now})
 vm.runInContext(m.payload+';Date.now=()=>jetzt()',box)
 const run=code=>vm.runInContext(code,box)
 // Before the first real answer the clock must stand still.
 const early=run("publicRequest('https://zweiter.example/a',{timeout:5})")
 await new Promise(resolve=>{setTimeout(resolve,10)})
 assert.equal(ticks,0)
 await run("publicRequest('https://schnell.example/a')")
 assert.equal((await early).status,200)
 assert.equal(sent.filter(url=>url.includes('zweiter')).length,2)
 assert.ok(now-1e12>=5000&&now-1e12<5200)
 await assert.rejects(run("publicRequest('https://stumm.example/a',{timeout:3})"),/timeout stumm\.example/)
 assert.equal(run('timer.waiting.size'),0)
 // Once Seanime's call is over, the clock stops and late answers are dropped.
 const before=now
 assert.equal(await run("timed(async()=>{void publicRequest('https://stumm.example/b').catch(()=>{});await publicRequest('https://schnell.example/b');return 7})"),7)
 const after=ticks
 await new Promise(resolve=>{setTimeout(resolve,20)})
 assert.ok(now-before<400&&ticks-after<=1)
 assert.equal(run('timer.on||timer.ready||timer.waiting.size>0'),false)
 // Seanime's own thread only hands the call over. After its end nothing new is sent.
 run('var began=false;var call=timed(async()=>{began=true})')
 assert.equal(run('began'),false)
 await run('call')
 assert.equal(run('began'),true)
 const total=sent.length
 run("void publicRequest('https://schnell.example/c')")
 assert.equal(sent.length,total)
})
test('Tote Quellen halten die Folgenliste nicht auf, eine längere Liste darf nachkommen',async()=>{
 let now=1e12
 const web=(url,options)=>options.signal?.aborted?Promise.reject(options.signal.reason):Promise.resolve({ok:true,status:200})
 const box=vm.createContext({URL,console,$sleep:ms=>{now+=ms},fetch:web.bind(null),jetzt:()=>now})
 vm.runInContext(m.payload+';Date.now=()=>jetzt()',box)
 // One source answers after a second, one with more episodes two seconds later, the rest is dead.
 const list=await vm.runInContext(`const nums=n=>Array.from({length:n},(_,i)=>({number:i+1,id:'x'})),after=(s,list)=>within(new Promise(()=>{}),s).catch(()=>list)
 episodeList=k=>k===114?after(1,nums(20)):k===57?after(3,nums(24)):after(13,[]).then(()=>{throw Error('timeout')})
 new Provider().findEpisodes(JSON.stringify([1,'Test','',40,2026,false,1,true]))`,box)
 assert.equal(list.length,24)
 assert.ok(now-1e12<13000,'dauerte '+(now-1e12))
})
test('Fehlende Serien werden gemerkt, Ausfälle nicht',async()=>{
 const run=sandbox('de',master)
 const seen=await run(`var $store=new Map(),asked=0,down=false
 sources[34]=class{async search(){asked++;if(down)throw Error('HTTP 500');return []}}
 const m={id:9,romajiTitle:'Fehlt',episodeCount:1,startDate:{},dub:true},ask=()=>resolveOne(34,m,1,'de').catch(()=>0)
 ;(async()=>{const out=[];await ask();out.push(asked);await ask();out.push(asked);$store.clear();down=true;await ask();out.push(asked);await ask();out.push(asked);return out.join()})()`)
 assert.equal(seen,'1,1,2,3')
})
test('Untertitel: Wunschsprache zuerst und als Standard, Namen auf Englisch',()=>{
 const run=vm.createContext({URL,console,$getUserPreference:name=>name==='subs'?'de':undefined,fetch:()=>{}})
 vm.runInContext(m.payload,run)
 const names=(list,spoken='ja')=>JSON.parse(vm.runInContext(`JSON.stringify(arrangeSubtitles(${JSON.stringify(list.map(language=>({url:'https://x.example/'+language,language,isDefault:language==='English'})))},'${spoken}').map(t=>[t.language,t.isDefault]))`,run))
 assert.deepEqual(names(['English','French','German (Forced)','German (CC)','German','ger','fil','Portuguese (Brazil | CC)','Kasachisch']),[
  ['German',true],['German 2',false],['German (SDH)',false],['German (signs only)',false],['E\u2060nglish',false],
  ['Filipino/Tagalog',false],['French',false],['Kasachisch',false],['Portuguese (Brazil, SDH)',false]])
 // With German audio the track for signs is enough.
 assert.equal(names(['German','German (Forced)'],'de')[0][0],'German (signs only)')
 assert.deepEqual(names(['French','English'])[0],['E\u2060nglish',true])
 // Every language of the setting is recognised and has a name.
 for(const {value,label} of m.userConfig.fields[3].options){
  assert.equal(vm.runInContext(`subtitleLabels['${value}']`,run),label)
  assert.equal(vm.runInContext(`subtitleCode('${value}')`,run),value)
 }
})
// Seanime's player splits names like this and starts the first track with one of these words.
const starts=name=>(name.toLowerCase().match(/[a-z0-9\u00C0-\u00FF]+/g)||[]).some(word=>['en','eng','english'].includes(word))
test('Player startet Englisch nur dann von selbst, wenn es gewünscht ist',()=>{
 const raw=['German','English','English','English (Signs)','English (CC)','eng','en-US','British English','Portuguese (Brazil)']
 for(const wish of ['de','fr','en']){
  const run=vm.createContext({URL,console,$getUserPreference:name=>name==='subs'?wish:undefined,fetch:()=>{}})
  vm.runInContext(m.payload,run)
  const tracks=JSON.parse(vm.runInContext(`JSON.stringify(arrangeSubtitles(${JSON.stringify(raw.map((language,i)=>({url:'https://x.example/'+i,language})))},'ja'))`,run))
  const names=tracks.map(t=>t.language)
  assert.equal(names.findIndex(starts),wish==='en'?0:-1)
  assert.deepEqual(names.filter(x=>/^E/.test(x)).map(x=>x.replaceAll('\u2060','')),['English','English 2','English 3','English 4','English 5','English (SDH)','English (signs only)'])
  assert.equal(names.some(x=>x.includes('\u2060')),wish!=='en')
  // Medley still knows its own names.
  assert.deepEqual(names.map(x=>vm.runInContext(`(x=>[x.code,x.kind,x.region])(describeTrack(${JSON.stringify(x)}))`,run).join()).filter(x=>x.startsWith('en')),['en,,','en,,','en,,','en,,','en,,','en,SDH,','en,signs only,'])
  assert.equal(vm.runInContext('Object.entries(subtitleLabels).every(([code,name])=>subtitleCode(name)===code&&subtitleCode(quietEnglish(name))===code)',run),true)
 }
})
// Thirty lines, moved by some seconds.
const timedFile=shift=>'WEBVTT\n'+Array.from({length:30},(_,i)=>{const at=10+i*7.3+shift;return `\n00:${String(Math.floor(at/60)).padStart(2,'0')}:${(at%60).toFixed(3).padStart(6,'0')} --> 00:59:00.000\nx\n`}).join('')
test('Fremde Untertitel kommen nur dazu, wenn ihre Zeiten zum Stream passen',async()=>{
 const box=vm.createContext({URL,console,$getUserPreference:name=>name==='subs'?'hu':undefined,fetch:async url=>({ok:true,text:async()=>timedFile(url.includes('spaet')?3:0.1)})})
 vm.runInContext(m.payload,box)
 const run=(host,dub=false)=>vm.runInContext(`(async()=>{
  donated=async k=>({playable:[{subtitles:k===114?[{url:'https://${host}/en',language:'en (English)'},{url:'https://${host}/hu',language:'hu (Magyar)'},{url:'https://${host}/de',language:'de (Deutsch)'}]:[]}]})
  const item={k:57,headers:{},ownSubtitles:false,voice:'ja',tracks:[{url:'https://a.example/en',language:'English'},{url:'https://a.example/de',language:'German'}],videoSources:[{url:'https://a.example/v'}]}
  const r=await addSubtitles(item,{id:1,dub:${dub}},1);return JSON.stringify([r.ownSubtitles,(r.videoSources[0].subtitles||[]).map(t=>t.language)])})()`,box)
 assert.equal(await run('passt.example'),'[true,["Hungarian","E\u2060nglish","German"]]')
 assert.equal(await run('spaet.example'),'[false,[]]')
})
// The library: a mapping, a list and the files, each file with its own shift in seconds.
function librarySandbox(files,list=()=>JSON.stringify({subtitles:files.map(([lang,shift],i)=>({lang,url:`https://subs.example/${i}/${shift}`}))})){
 const asked=[],box=vm.createContext({URL,console,$getUserPreference:name=>name==='subs'?'hu':undefined,fetch:async url=>{
  asked.push(url)
  const text=url.includes('ani.zip')?JSON.stringify({mappings:{imdb_id:'tt1'},episodes:{1:{seasonNumber:2,episodeNumber:13}}}):url.includes('strem.io')?list():timedFile(Number.parseFloat(url.split('/').pop())||0)
  return {ok:true,text:async()=>text}
 }})
 vm.runInContext(m.payload,box)
 return {asked,add:(m={},tracks=[{url:'https://a.example/en',language:'English'}])=>vm.runInContext(`(async()=>{
  donated=async()=>{throw Error('offline')}
  const m={id:1,dub:false,format:'TV',...${JSON.stringify(m)}}
  const r=await addSubtitles({k:57,headers:{},ownSubtitles:false,voice:'ja',tracks:${JSON.stringify(tracks)},videoSources:[{url:'https://a.example/v'}]},m,1)
  return JSON.stringify([r.ownSubtitles,(r.videoSources[0].subtitles||[]).map(t=>t.language)])})()`,box).then(JSON.parse)}
}
test('Bibliothek: nur Dateien mit passenden Zeiten kommen dazu, die Wunschsprache hat drei Versuche',async()=>{
 const {asked,add}=librarySandbox([['hun',3],['fas',0.1],['bul',3],['hun',0.1],['pob',0],['zht',0],['eng',0],['zhe',0]])
 assert.deepEqual(await add(),[true,['Hungarian','E\u2060nglish','Chinese (Traditional)','Persian','Portuguese (Brazil)']])
 assert.ok(asked.includes('https://opensubtitles-v3.strem.io/subtitles/series/tt1:2:13.json'))
 const film=librarySandbox([['hun',0]])
 assert.equal((await film.add({format:'MOVIE'}))[0],true)
 assert.ok(film.asked.includes('https://opensubtitles-v3.strem.io/subtitles/movie/tt1.json'))
})
test('Bibliothek: höchstens 25 Dateien, ohne Vergleichsspur keine, Ausfall stört nicht',async()=>{
 const {asked,add}=librarySandbox(Array.from({length:60},(_,i)=>[['hun','ron','fas'][i%3],3]))
 assert.deepEqual(await add(),[false,[]])
 assert.equal(asked.filter(url=>url.includes('subs.example')).length,25)
 assert.deepEqual(await librarySandbox([['hun',0]]).add({},[{url:'https://a.example/x',language:'English (Signs)'}]),[false,[]])
 assert.deepEqual(await librarySandbox([],()=>{throw Error('offline')}).add(),[false,[]])
})
test('Fehlt die Sprache auf einem Server, werden die anderen derselben Quelle nicht gefragt',async()=>{
 const seen=await sandbox('de',master)(`var asked=[]
 episodeList=async()=>[{number:1}];resolveServer=async(k,m,n,want,server)=>{asked.push(server);throw want==='de'?otherLanguage():Error('offline')}
 ;(async()=>{for(const want of ['de','en']){await resolveOne(36,{id:1,dub:true},1,want).catch(()=>0)}return asked.join()})()`)
 assert.equal(seen,'Vidstream-2,Vidstream-2,HD-2,VidPlay')
})
function probeAnswer(answer){
 const box=vm.createContext({URL,console,fetch:async()=>({ok:true,...answer})})
 vm.runInContext(m.payload,box)
 return vm.runInContext("probeMedia('https://x.example/seg.ts',{})",box)
}
test('Die Segmentprüfung kommt auch mit reinem Text zurecht, wie in Seanime Mobile',async()=>{
 await probeAnswer({text:async()=>'G@\u0011'})
 await probeAnswer({text:async()=>'',contentLength:128})
 await assert.rejects(probeAnswer({text:async()=>'',contentLength:0}))
 await probeAnswer({body:Buffer.alloc(40,0x47)})
 await assert.rejects(probeAnswer({text:async()=>'<html>'+'x'.repeat(40)}))
 await assert.rejects(probeAnswer({body:Buffer.from('<html>'+'x'.repeat(40))}))
})
test('Laufende Serie ohne Synchro: Untertitelfassung wird schon neben Englisch gesucht',async()=>{
 const seen=await sandbox('de',master)(`var log=[];wishes=m=>m.dub?['de','en','ja']:['ja']
 resolveOne=async(k,m,n,want)=>{log.push(want+(m.dub?'':'-sub'));if(m.dub)throw Error('offline');return {k,languages:['ja'],height:1080,ownSubtitles:true,headers:{},videoSources:[k]}}
 const play=(status)=>{log=[];return pickSource({id:1,romajiTitle:'A',dub:true,status,format:'TV',startDate:{}},1).then(r=>[r.k,log.indexOf('ja-sub')<log.lastIndexOf('en'),log.includes('ja')])}
 ;(async()=>JSON.stringify([await play('RELEASING'),await play('FINISHED')]))()`)
 assert.equal(seen,'[[57,true,false],[57,false,false]]')
})
test('AniLibria nimmt nur die Staffel mit passender MyAnimeList-Nummer',async()=>{
 const run=sandbox('ru',master)
 const hits=await run(`var lib=new sources[101]();lib.get=async()=>[{id:1,mal:{id:10},name:{english:'Test'}},{id:2,mal:{id:20},name:{english:'Test 2nd Season'}}]
 lib.search({query:'Test',dub:true,media:{idMal:20,romajiTitle:'Test 2'}})`)
 assert.equal(JSON.stringify(hits),'[{"id":"2","title":"Test 2","subOrDub":"dub"}]')
 assert.equal(run("groups({dub:true}).flat().join()"),'101,103,57,36,114,123')
})
test('AnimeAV1 liefert ohne Synchro nie heimlich die Untertitelfassung',()=>{
 assert.doesNotMatch(m.payload,/listIndex = embeds\["SUB"\]/)
 assert.match(m.payload,/throw new Error\("no dub"\)/)
})
test('Kein stiller Wechsel auf fremde Sprache, wenn alle Angebote unpassend sind',async()=>{
 const run=sandbox('en',master.replace('eng','jpn'))
 await assert.rejects(run(`resolveOne=k=>inspectSource({url:'https://test.example/media',type:'m3u8'},{},k,{dub:true},'en')
 `+resolveFirst))
})
test('Anime-Sama trennt englische und französische Folgenlisten',async()=>{
 const run=sandbox('en',master)
 const ids=await run(`var $store=new Map(),media={id:1,dub:true,startDate:{},romajiTitle:'Test',episodeCount:1,status:'FINISHED'}
 Object.getPrototypeOf(sources[4].prototype).search=async()=>[{title:'Test: Saison 1',id:'catalogue/test/saison1/vostfr/'}]
 sources[4].prototype.findEpisodes=async id=>[{id,number:1}]
 ;(async()=>{
  const en=await episodeList(4,media)
  $getUserPreference=()=>'fr'
  const fr=await episodeList(4,media)
  return [en[0].id,fr[0].id]
 })()`)
 assert.match(ids[0],/\/va\/$/)
 assert.match(ids[1],/\/vf\/$/)
})
test('AnimeGG liefert bei fehlendem Dub nie den Sub-Tab',async()=>{
 const run=sandbox('en','<div id="subbed-Animegg"><iframe src="/embed/1"></iframe></div>')
 await assert.rejects(run("new sources[9]().findEpisodeServer({url:'https://www.animegg.org/test'},'GG-DUB')"),/iframe/)
})
test('Die ersten Anbieter verhindern unnötige Zugriffe auf Reserven',async()=>{
 const run=sandbox('en',master)
 await run(`var calls=[]
 resolveOne=async k=>{calls.push(k);return {languages:['en'],height:720,bandwidth:100,headers:{},videoSources:[k]}}
 `+resolveFirst)
 assert.equal(run("calls.join()"),'36')
})
test('AnimeGG bleibt hinter den bewährten englischen Angeboten',()=>{
 const run=sandbox('en',master)
 assert.equal(run("JSON.stringify(groups({dub:true}))"),'[[36],[57,12,4,114,123],[9,24]]')
 assert.equal(run("groups({dub:false}).flat().includes(4)"),false)
 assert.equal(sandbox('de',master)("groups({dub:true}).flat().includes(9)"),false)
})
test('Unerreichbares erstes Segment verwirft den VOE-Kandidaten',async()=>{
 const run=sandbox('de',master)
 const call="checkSegment('https://test.example/sub/master.m3u8',['#EXTM3U','#EXTINF:4,','part.m4s'],{})"
 await assert.rejects(run("fetch=async()=>({ok:false,status:403});"+call))
 await assert.rejects(run("fetch=async()=>({ok:true,body:'<html>'.repeat(50)});"+call))
 await run("fetch=async(url,o)=>({ok:url.endsWith('/sub/part.m4s')&&o.headers.Range==='bytes=0-127',status:206,body:new Uint8Array(128)});"+call)
 assert.equal(run("localHlsUrl('https://test.example/master','https://other.example/part')"),null)
})
test('Verschlüsselte Videos nur von AniZone und nur mit offen genannter AES-Adresse',async()=>{
 const main='#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="German",LANGUAGE="de",URI="de.m3u8"\n#EXT-X-STREAM-INF:BANDWIDTH=9,RESOLUTION=1920x1080,AUDIO="a"\nv/list.m3u8\n'
 const run=(k,method,first)=>{
  const list='#EXTM3U\n#EXT-X-KEY:METHOD='+method+',URI="../k.key",IV=0x1\n#EXTINF:9,\n0.ts\n'
  const box=vm.createContext({URL,console,fetch:async url=>url.endsWith('.ts')?{ok:true,body:Buffer.alloc(32,first)}:{ok:true,text:async()=>url.endsWith('list.m3u8')?list:main}})
  vm.runInContext(m.payload,box)
  return vm.runInContext("inspectSource({url:'https://x.example/m.m3u8',type:'m3u8'},{},"+k+",{id:1,dub:true},'de')",box)
 }
 // The first encrypted byte may look like the start of a web page.
 assert.equal((await run(114,'AES-128',60)).height,1080)
 await assert.rejects(run(114,'SAMPLE-AES',60))
 await assert.rejects(run(57,'AES-128',71))
 await assert.rejects(run(114,'NONE',60))
})
const guessedCount=running=>sandbox('de',master)(`loadEpisodes=async k=>{if(k!==114)throw Error('offline');return Array.from({length:40},(_,i)=>({number:i+1,id:'x',guessed:i>23}))}
 new Provider().listEpisodes(JSON.stringify([1,'Test','',40,2026,true,1,${running}])).then(list=>list.length)`)
test('Geratene Folgen von AniZone stehen bei laufenden Serien nicht in der Liste',async()=>{
 assert.equal(await guessedCount(true),24)
 assert.equal(await guessedCount(false),40)
})
test('AniZone beendet den Vergleich nicht vor Quellen mit mehr Untertiteln',async()=>{
 const pick=await sandbox('de',master)(`resolveOne=async k=>{if(k===57){await Promise.resolve();await Promise.resolve();await Promise.resolve()}return {k,languages:['ja'],height:1080,bandwidth:k===57?2:1,ownSubtitles:true}}
 compareGroup([57,114],{dub:false},1,'ja',false).then(item=>item.k)`)
 assert.equal(pick,57)
})
const track=(code,name)=>`#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",LANGUAGE="${code}",NAME="${name}",URI="${code}.m3u8"\n`
test('Streams mit Audiokommentar kommen nur dran, wenn es nichts anderes gibt',async()=>{
 const end='#EXT-X-STREAM-INF:BANDWIDTH=1,RESOLUTION=1920x1080,AUDIO="a"\nv.m3u8\n'
 const list='#EXTM3U\n'+track('ja','Japanese')+track('ko','Japanese Production Commentary')+end
 const run=sandbox('de',list)
 const info=await run("checkSegment=async()=>{};inspectSource({type:'m3u8',url:'https://test.example/master'},{},57,{dub:false},'ja')")
 assert.equal(info.commentary,true)
 assert.equal(info.languages.join(),'ja')
 const pick=await run(`resolveOne=async k=>({k,commentary:k===123,ownSubtitles:k===123,languages:['ja'],height:k===123?2160:720,bandwidth:1})
 Promise.all([compareGroup([123,57],{dub:false},1,'ja',false),compareGroup([123],{dub:false},1,'ja',false)]).then(list=>list.map(x=>x.k).join())`)
 assert.equal(pick,'57,123')
})
// Looks native, as Seanime's own fetch does.
const answer=function(){return Promise.resolve({ok:this.ok,status:200})},reachable=answer.bind({ok:true})
// Runs the payload with a clock that only moves while something waits.
async function clockbox(){
 const box=vm.createContext({URL,console,$sleep:ms=>{box.now+=ms},fetch:reachable,now:1e12})
 vm.runInContext(m.payload+';Date.now=()=>now',box)
 await vm.runInContext("publicRequest('https://schnell.example/a')",box)
 box.start=box.now
 // Answers as soon as the clock has moved that far.
 box.after=(ms,value)=>new Promise(resolve=>{let looks=200;const look=()=>{if(box.now-box.start>=ms){resolve(value)}else if(looks--){setTimeout(look,1)}};look()})
 return box
}
const slowFirst="wishes=()=>['en','fr'];groups=(m,want)=>want==='en'?[[slow]]:[[4]];addSubtitles=async item=>item;"
test('Langsame Quellen halten die nächste Sprache nur begrenzt auf',async()=>{
 for(const [slow,limit] of [[9,5000],[20,7000],[24,5000]]){
  const box=await clockbox()
  box.slow=slow
  const k=await vm.runInContext(slowFirst+"compareGroup=group=>group[0]===4?Promise.resolve({k:4}):after(30_000,{k:slow});pickSource({dub:true},1).then(x=>x.k)",box)
  assert.equal(k,4)
  assert.ok(box.now-box.start>=limit&&box.now-box.start<limit+400,String(box.now-box.start))
 }
})
test('Was nur AnimeUnion hat, geht durch das Zeitlimit nicht verloren',async()=>{
 for(const dub of [true,false]){
  const box=await clockbox()
  box.slow=20
  const k=await vm.runInContext(slowFirst+`compareGroup=group=>group[0]===4?Promise.resolve(null):after(7000,{k:20});pickSource({dub:${dub}},1).then(x=>x.k)`,box)
  assert.equal(k,20)
 }
})
test('Alle anderen Namen kommen bei den Quellen an',async()=>{
 const synonyms=[...Array.from({length:11},(_,i)=>'Zweitname '+'abcdefghijk'[i].repeat(4)),'Detektiv Conan']
 const [hit]=await provider().search({media:{id:235,romajiTitle:'Meitantei Conan',format:'TV',status:'RELEASING',startDate:{year:1996},isAdult:false,synonyms},dub:true})
 assert.ok(hit.id.includes('Detektiv Conan'))
})
const lineFile=count=>'WEBVTT\n'+Array.from({length:count},(_,i)=>`\n00:${String(Math.floor(i/60)).padStart(2,'0')}:${String(i%60).padStart(2,'0')}.000 --> 00:59:00.000\nx\n`).join('')
test('Kurze Spur neben einer vollen heißt "signs only"',async()=>{
 const asked=[],box=vm.createContext({URL,console,$getUserPreference:name=>name==='subs'?'de':undefined,fetch:async url=>{asked.push(url);return {ok:true,text:async()=>lineFile(Number(url.split('/').pop()))}}})
 vm.runInContext(m.payload,box)
 const mark=tracks=>vm.runInContext(`markSigns({voice:'ja',tracks:${JSON.stringify(tracks.map(([language,lines])=>({language,url:'https://a.example/'+language.length+'/'+lines})))},videoSources:[{url:'v'}]},t=>publicRequest(t.url,{}).then(r=>r.text()).then(lineStarts)).then(x=>JSON.stringify(x.tracks.map(t=>t.language)))`,box).then(JSON.parse)
 assert.deepEqual(await mark([['German',12],['German',300],['French',5],['French',300]]),['German (signs only)','German','French','French'])
 assert.equal(asked.length,2)
 // No long track next to it, or just one track: nothing is known, nothing is loaded for one.
 assert.deepEqual(await mark([['English',12],['English',30]]),['English','English'])
 asked.length=0
 assert.deepEqual(await mark([['English',12],['German',300]]),['English','German'])
 assert.equal(asked.length,0)
})
const pick=async(voe,vidmoly,format='TV')=>{
 const box=await clockbox()
 const out=await vm.runInContext(`asked=[];episodeList=async()=>[{number:1}];resolveServer=async(k,m,n,want,name)=>{asked.push(name);return name==='VOE'?{k,name,height:${voe},bandwidth:0,languages:['de']}:${vidmoly}}
  resolveOne(34,{id:1,dub:true,format:'${format}'},1,'de').then(x=>x.name+' '+asked.length)`,box)
 return [out,box.now-box.start]
}
const second=height=>`{k,name,height:${height},bandwidth:0,languages:['de']}`
test('AniWorld: VidMoly wird nur unter 720p verglichen und kostet höchstens zwei Sekunden',async()=>{
 assert.equal((await pick(720,second(2160)))[0],'VOE 1')
 assert.equal((await pick(480,second(1080)))[0],'VidMoly 2')
 assert.equal((await pick(480,second(360)))[0],'VOE 2')
 // Movies ask both at once, the better one still wins.
 assert.equal((await pick(480,second(688),'MOVIE'))[0],'VidMoly 2')
 assert.equal((await pick(720,second(1080),'MOVIE'))[0],'VOE 2')
 assert.equal((await pick(480,'Promise.reject(new Error(1))','MOVIE'))[0],'VOE 2')
 const [name,waited]=await pick(480,'after(30_000,null)')
 assert.equal(name,'VOE 2')
 assert.ok(waited>=2000&&waited<2400,String(waited))
})
test('Gleiche Katalogseiten werden nur einmal geladen, Fehler und Streams nie gemerkt',async()=>{
 const run=sandbox('de',master)
 run(`var $store=new Map(),count=0,status=200
 fetch=async url=>{count++;return {ok:status===200,status,url,headers:{},text:async()=>'{"n":'+count+'}'}}`)
 const page="publicRequest('https://kaa.al/api/show/a/language')"
 assert.equal(await run(`Promise.all([${page},${page}]).then(async([a,b])=>(await a.json()).n+(await b.text()))`),'1{"n":1}')
 assert.equal(await run(page+'.then(r=>r.text())'),'{"n":1}')
 assert.equal(run('count'),1)
 run('$store.clear();status=503;count=0')
 for(let i=0;i<2;i++){assert.equal((await run(page).catch(()=>({status:503}))).status,503)}
 assert.ok(run('count')>1)
 assert.equal(run('$store.size'),0)
 run('status=200;count=0')
 for(let i=0;i<2;i++){await run("publicRequest('https://kaa.al/api/show/a/episode/ep-1-x')")}
 assert.equal(run('count'),2)
})
const playAhead=german=>{
 const run=sandbox('de',master)
 return run(`var seen=[];$getUserPreference=name=>({audio:'de',audio2:'en',audio3:'none',subs:'de'})[name]
 addSubtitles=async item=>item
 compareGroup=async(group,m,n,want)=>{seen.push(want+group);if(want==='en'){return {k:57,languages:['en'],height:1080,videoSources:['en']}}
  if(group.includes(34)){return null}
  for(let i=0;i<20;i++){await null}
  seen.push('de fertig');return ${german}?{k:57,languages:['de'],height:720,videoSources:['de']}:null}
 pickSource({id:1,dub:true,status:'FINISHED',startDate:{}},1).then(r=>r.videoSources[0]+(seen.findIndex(x=>x.startsWith('en'))<seen.indexOf('de fertig')))`)
}
test('Nächste Sprache läuft schon an, die Rangliste gilt trotzdem',async()=>{
 assert.equal(await playAhead(true),'detrue')
 assert.equal(await playAhead(false),'entrue')
})
test('Laufende Serien fragen die ersten zwei Gruppen zugleich',async()=>{
 const run=sandbox('de',master)
 const seen=await run(`var seen=[],open=true;episodeList=async k=>{seen.push(k);if(k===34){for(let i=0;i<20;i++){await null}open=false}else{seen.push(open)}return k===57?[{number:1},{number:2}]:[{number:1}]}
 new Provider().listEpisodes(JSON.stringify([1,'Test','',-1,2026,true,1,true])).then(list=>[list.length,seen.slice(seen.indexOf(57),seen.indexOf(57)+2)].join())`)
 assert.equal(seen,'2,57,true')
})
test('KickAssAnime und AnimeSalt werden für jede Wunschsprache eigens gefragt',async()=>{
 for(const k of [57,12]){
  const run=sandbox('es',master)
  const asked=await run(`var $store=new Map(),asked=[];sources[${k}]=class{async search({audio,dub}){asked.push(audio);return [{id:audio,title:'Test',subOrDub:dub?'dub':'sub'}]}async findEpisodes(id){return [{number:1,id}]}
   async findEpisodeServer(ep){return {videoSources:[{type:'m3u8',url:'https://a.example/'+ep.id}]}}}
  inspectSource=async src=>({url:src.url,height:1,bandwidth:0,languages:[]})
  var m={id:1,romajiTitle:'Test',dub:true,status:'FINISHED',episodeCount:1,startDate:{year:2020}}
  Promise.all(['es','en'].map(want=>resolveServer(${k},m,1,want,'x').then(x=>x.url.slice(-2)))).then(async found=>{await episodeList(${k},m,1,'es');return JSON.stringify([found,asked])})`)
  assert.deepEqual(JSON.parse(asked),[['es','en'],['es','en']])
 }
})
// Runs one call like Seanime: the first entry searches, the others only read.
async function menu(dub,setup='',then=''){
 const web=(url,options)=>options.signal?.aborted?Promise.reject(options.signal.reason):Promise.resolve({ok:true,status:200})
 const kept=new Map(),store={get:k=>kept.get(k),set:(k,v)=>kept.set(k,v)}
 const box=vm.createContext({URL,console,$sleep:()=>{},$store:store,fetch:web.bind(null),$getUserPreference:name=>({audio:'de',audio2:'en',audio3:'ja',subs:'de'})[name]})
 vm.runInContext(m.payload,box)
 return vm.runInContext(`addSubtitles=async item=>item;openLibrary=()=>null;
 var stream=(k,name,sub,languages=[],voice=name)=>({k,sub,languages,order:languages,want:sub?'ja':name,voice,height:1080,bandwidth:1,ownSubtitles:true,headers:{},tracks:[],videoSources:[{url:'https://a.example/'+k+name,subtitles:[]}]})
 var has={34:['de'],36:['en'],7:['es'],101:['ru']}
 resolveOne=async(k,m,n,want)=>{
  if(!m.dub){if(k===57){return stream(k,'ja',true)}throw Error('fehlt')}
  if(k===57&&want==='auto'){return stream(k,'multi',false,['ja','ko'],'ja')}
  if(has[k]?.includes(want)){return stream(k,want,false)}
  throw Error('fehlt')
 };${setup}
 (async()=>{const p=new Provider(),names=[],ep={number:1,id:JSON.stringify([JSON.stringify([1,'Test','',1,2026,${dub},1,false]),1])}
  for(const place of p.getSettings().episodeServers){try{names.push((await p.findEpisodeServer(ep,place)).videoSources[0].quality)}catch{names.push('-')}}
  ${then}
  let other;try{other=p.findEpisodeServer({number:9,id:ep.id.replace('[1,','[2,')},'2').server}catch{other='-'}
  return [names.filter(x=>x!=='-').join(),names.indexOf('-')===names.filter(x=>x!=='-').length,other].join('|')
 })()`,box)
}
test('Der Player bekommt jede gefundene Sprache, im Dub-Modus zuerst die Wunschsprache',async()=>{
 assert.equal(await menu(true),'German,English,Japanese,Korean,Russian,Spanish|true|-')
})
test('Synchros stehen auch im Sub-Modus im Menü, Japanisch startet',async()=>{
 assert.equal(await menu(false),'Japanese,German,English,Korean,Russian,Spanish|true|-')
})
test('Fehlen alle Wunschsprachen, bleiben die anderen wählbar',async()=>{
 assert.equal(await menu(true,"has={7:['es']};var before=resolveOne;resolveOne=async(k,m,n,want)=>{if(k===57){throw Error('fehlt')}return before(k,m,n,want)}"),'Spanish|true|-')
})
test('Höchstens 30 Anfragen laufen zugleich, die übrigen warten',async()=>{
 let open=0,most=0
 const web=async(url,options)=>{
  if(options.signal?.aborted){throw options.signal.reason}
  open++;most=Math.max(most,open)
  for(let i=0;i<50;i++){await null}
  open--
  return {ok:true,status:200}
 }
 const box=vm.createContext({URL,console,$sleep:()=>{},fetch:web.bind(null)})
 vm.runInContext(m.payload,box)
 assert.equal(await vm.runInContext("nextCall(false);Promise.all(Array.from({length:80},(_,i)=>publicRequest('https://a.example/'+i))).then(all=>all.length)",box),80)
 assert.equal(most,30)
})
test('Die nächste Folge fragt nur noch Quellen, die eine Sprache hatten',async()=>{
 const seen=await menu(true,"var asked=[],plain=resolveOne;resolveOne=async(k,m,n,want)=>{asked.push(want+k);return plain(k,m,n,want)};var log=()=>asked.splice(0);",
  `const first=log().length;await p.findEpisodeServer({number:2,id:ep.id.replace(/1]$/,'2]')},'Auto');const again=log();return [first>again.length+10,again.includes('ru101'),again.includes('it21')].join()`)
 assert.equal(seen,'true,true,false')
})
test('Sprachen, die nur in einem Stream mit mehreren Tonspuren stecken, stehen einzeln im Menü',async()=>{
 const setup="var asked=0;has={36:['en']};resolveOne=async(k,m,n,want)=>{if(want==='auto'){asked++}if(!m.dub&&k===57){return stream(k,'ja',true,['ja','','it','fr','ko'])}if(m.dub&&k===36&&want==='en'){return stream(k,'en',false,['ja','en'])}throw Error('fehlt')};"
 const seen=await menu(false,setup,'const all=[];for(const place of p.getSettings().episodeServers){try{const v=(await p.findEpisodeServer(ep,place)).videoSources[0];all.push(v.quality+(/#audio\\d+/.exec(v.url)||""))}catch{}}return all.join()')
 assert.equal(seen,'Japanese#audio0,English#audio1,French#audio3,Italian#audio2,Korean#audio4')
})
test('Im Player stehen Sprache, Quelle und Auflösung, alle unter demselben Server',async()=>{
 const seen=await menu(true,'','const a=await p.findEpisodeServer(ep,"Auto"),b=p.findEpisodeServer(ep,"2");return [a.server===b.server,a.videoSources[0].quality,a.videoSources[0].label,b.videoSources[0].quality].join()')
 assert.equal(seen,'true,German,AniWorld · 1080p,English')
})
test('Das Player-Plugin ändert nur bei Medley etwas und stellt die gewählte Tonspur ein',async()=>{
 const player=require('../medley-player.json'),written=[];let changed,menus=[]
 assert.deepEqual(player.plugin,{version:'1',permissions:{scopes:['playback']}})
 const dom={onReady:f=>{dom.ready=f},createElement:async()=>({setInnerHTML:x=>written.push(x)}),query:async at=>menus.slice(at.includes(' + ')?1:0,at.includes(' + ')?2:1),observe:(at,f)=>{changed=f}}
 const show=async(...names)=>{menus=names.map(name=>({innerHTML:'<span>'+name+'</span>'}));changed([]);await new Promise(setImmediate)}
 const heard={},set=[];let playbackId=''
 const videoCore={addEventListener:(name,f)=>{heard[name]=f},setAudioTrack:n=>{set.push(n)}}
 const box=vm.createContext({$ui:{register:f=>f({dom,videoCore})}})
 vm.runInContext(player.payload+';init()',box)
 await dom.ready()
 const now=()=>(written.at(-1).includes('"Audio"')?'audio ':'')+(written.at(-1).includes('{display:none}\n')||/^\.UI-BasicField[^{]*\{display:none\}/.test(written.at(-1))?'hidden':'')
 await show('AniToast','VOE');assert.equal(written.at(-1),'')
 // The languages of an older Medley are only above the player.
 await show('Medley','German');assert.equal(written.at(-1),'')
 await show('Medley');assert.equal(now(),'hidden')
 await show('Medley','Japanese only');assert.equal(now(),'hidden')
 await show('Medley','Languages: in the player');assert.equal(now(),'audio hidden')
 const count=written.length;await show('Medley','Languages: in the player');assert.equal(written.length,count)
 await show('AniToast','VOE');assert.equal(written.at(-1),'')
 // After a reload the page has nothing left and gets the style again.
 await show('Medley','Languages: bottom right in the player');assert.equal(now(),'audio hidden')
 await show('Medley','Languages: in the player');await dom.ready()
 assert.equal(now(),'audio hidden');assert.equal(written.length,count+3)
 // Seanime's own choice is corrected, but never without end.
 playbackId='http://127.0.0.1/api/v1/proxy?url='+encodeURIComponent('https://a.example/x#audio2.m3u8')+'&headers=%7B%7D'
 heard['video-loaded']({playbackId});heard['video-can-play']({playbackId});heard['video-audio-track']({playbackId,trackNumber:0});heard['video-audio-track']({playbackId,trackNumber:2})
 assert.deepEqual(set,[2,2])
 for(let i=0;i<20;i++){heard['video-audio-track']({playbackId,trackNumber:0})}
 assert.equal(set.length,8)
 playbackId='https://a.example/x.m3u8';heard['video-can-play']({playbackId})
 assert.equal(set.length,8)
})
test('MP4 nach HLS: die Adresse lässt den Player die Art des Videos neu prüfen',async()=>{
 const seen=await menu(true,"var plain=resolveOne;resolveOne=async(k,m,n,want)=>{const item=await plain(k,m,n,want);item.videoSources[0]={...item.videoSources[0],type:k===101?'mp4':'m3u8',url:'https://a.example/'+k+(k===101?'.mp4':k===36?'/stream':'.m3u8')};return item};",
  'const urls=[];for(const place of p.getSettings().episodeServers){try{const r=await p.findEpisodeServer(ep,place);urls.push(r.videoSources[0].url+(Object.keys(r.headers).length?"|proxy":""))}catch{}}return urls.join(" ")')
 // The check in Seanime's player, video-core-hls.ts.
 assert.doesNotMatch(seen.split(' ').find(url=>url.includes('/101')),/\.(mp4|avi|3gp|ogg)($|\?)/i)
 assert.match(seen,/\/101\.mp4#video\|proxy( |$)/)
 assert.match(seen,/\/34\.m3u8( |$)/)
 assert.match(seen,/\/36\/stream#\.m3u8( |$)/)
})
test('Tonspuren zählen so, wie Seanimes Proxy sie sortiert, ohne Proxy wie in der Playlist',async()=>{
 const line=(name,lang)=>`#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="${name}",LANGUAGE="${lang}",URI="${lang}.m3u8"`
 const raw=['#EXTM3U',line('Japanese','ja'),line('English','en'),line('English','en'),line('Commentary','ja'),line('Deutsch','ger'),'#EXT-X-STREAM-INF:BANDWIDTH=1,RESOLUTION=1920x1080,AUDIO="a"','v.m3u8'].join('\n')
 const order=headers=>sandbox('de',raw)(`checkSegment=async()=>{};inspectSource({type:'m3u8',url:'https://test.example/master'},${headers},57,{dub:true},'de').then(x=>x.order.join())`)
 assert.equal(await order("{Referer:'https://test.example/'}"),',de,en,ja')
 assert.equal(await order('{}'),'ja,en,en,,de')
})
test('Bei nur einer Sprache bleibt das Menü im Player bei der Auflösung',async()=>{
 const one="has={7:['es']};var before=resolveOne;resolveOne=async(k,m,n,want)=>{if(k===57){throw Error('fehlt')}return before(k,m,n,want)};"
 assert.equal(await menu(true,one,'return (await p.findEpisodeServer(ep,"Auto")).server'),'Spanish only')
 assert.equal(await menu(true,'','return (await p.findEpisodeServer(ep,"Auto")).server'),'Languages: in the player')
})
// Looks for the other languages of an episode, with sources that only exist here.
async function voices(setup,then){
 const box=await clockbox()
 box.saved=new Map();box.$store={get:key=>box.saved.get(key),set:(key,value)=>{box.saved.set(key,value)}}
 return vm.runInContext(`ownDubs=(m,want)=>want==='fr'?[[109],[129]]:[];subtitled=async()=>null;
  const item=(k,want,order)=>({k,want,voice:want,order,languages:order||[want],height:1080,headers:{},videoSources:[{type:'m3u8',url:'https://a.example/'+k+'.m3u8'}]})
  const gone=Object.assign(Error('no title found'),{missing:true})
  const look=async(n,seconds)=>{const s=otherVoices({id:7,dub:true},n,Promise.resolve(null));await within(s.done,seconds).catch(()=>null);s.keep();return voiceMenu({dub:true},null,s.found,s.more).map(e=>e.videoSources[0].quality+'/'+e.videoSources[0].label.split(' ')[0]).sort().join()}
  ${setup};(async()=>{${then}})()`,box)
}
test('Eine langsame Quelle hält die nächste mit derselben Sprache nicht auf',async()=>{
 const slow="resolveOne=async(k,m,n,want)=>{if(k===109){return after(9000,item(109,'fr'))}if(k===129){return item(129,'fr')}throw gone}"
 assert.equal(await voices(slow,'return look(1,2)'),'French/VoiranimeRip')
 // Something better may still come, but at the end of the time the first answer counts.
 const draft="ownDubs=(m,want)=>want==='fr'?[[109,129]]:[];resolveOne=async(k,m,n,want)=>{if(k===109){return after(9000,item(109,'fr'))}if(k===129){return {...item(129,'fr'),height:720}}throw gone}"
 assert.equal(await voices(draft,'return look(1,2)'),'French/VoiranimeRip')
})
test('Mehrere Quellen mit vielen Tonspuren ergänzen sich im Menü',async()=>{
 const many="resolveOne=async(k,m,n,want)=>{if(want!=='auto'){throw gone}if(k===57){return item(57,'auto',['ja','en'])}if(k===123){return item(123,'auto',['ja','hi','xx','ta'])}throw gone}"
 const seen=await voices(many,'return look(1,2)')
 assert.deepEqual(seen.split(',').map(entry=>entry.split('/')[0]),['English','Hindi','Japanese','Tamil'])
})
test('Nur eine sicher fehlende Serie wird gemerkt, nicht eine fehlende Folge',async()=>{
 const reply=error=>`let open=false;resolveOne=async(k,m,n,want)=>{if(want==='fr'&&k===109&&open){return item(109,'fr')}throw want==='fr'&&!open?${error}:gone}`
 const twice="const a=await look(7,2);open=true;return a+'|'+await look(6,2)"
 assert.equal(await voices(reply("Error('Medley: No clear match at this source')"),twice),'|French/Voiranime')
 assert.equal(await voices(reply("Error('HTTP 503')"),twice),'|French/Voiranime')
 assert.equal(await voices(reply('gone'),twice),'|')
 assert.equal(await voices(reply("Error('AniWorld has no German dub')"),twice),'|')
})
test('Ist der Server zu langsam für das große Bild, nimmt Medley das kleine',async()=>{
 const list='#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=4900000,RESOLUTION=1920x1080\nn/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=430000,RESOLUTION=852x480\nl/index.m3u8'
 const run=(slow,file)=>sandbox('fr',list)(`fetch=async url=>({ok:true,status:200,text:async()=>/master/.test(url)?${JSON.stringify(list)}:/index/.test(url)?'#EXTM3U\\n#EXTINF:10,\\nseg.ts':'GGGGGGGGGGGGGGGGGGGG'});tooSlow=async()=>${slow};inspectSource({type:'m3u8',url:'https://test.example/hls2/a_,n,l,${file}/master.m3u8?t=1'},{},109,{dub:true},'fr').then(x=>x.height+' '+x.videoSources[0].url)`)
 assert.equal(await run(true,'.urlset'),'480 https://test.example/hls2/a_,n,l,.urlset/l/index.m3u8')
 assert.equal(await run(false,'.urlset'),'1080 https://test.example/hls2/a_,n,l,.urlset/master.m3u8?t=1')
 assert.equal(await run(true,''),'1080 https://test.example/hls2/a_,n,l,/master.m3u8?t=1')
})
// Requests to tot.example stay open until release() is called.
function queueBox(){
 const sent=[],held=[];let now=1e12
 const web=(url,options)=>{
  if(options.signal?.aborted){return Promise.reject(options.signal.reason)}
  sent.push(url.split('/')[2])
  return url.includes('tot.')?new Promise(resolve=>{held.push(()=>resolve({ok:true,status:200}))}):Promise.resolve({ok:true,status:200})
 }
 const box=vm.createContext({URL,console,$sleep:ms=>{now+=ms},fetch:web.bind(null),jetzt:()=>now})
 vm.runInContext(m.payload+";Date.now=()=>jetzt();var ask=(n,site,timeout=9)=>Promise.all(Array.from({length:n},(_,i)=>publicRequest('https://'+site+'/'+i,{timeout}).then(()=>'ok',error=>error.message)))",box)
 return {sent,release:n=>held.splice(0,n).forEach(give=>give()),run:code=>vm.runInContext(code,box),pause:()=>new Promise(resolve=>{setTimeout(resolve,10)})}
}
test('Eine einzelne Anfrage wartet nicht auf die vielen Seiten einer langen Serie',async()=>{
 const {sent,release,run,pause}=queueBox()
 run("nextCall(false);void ask(60,'tot.example');void ask(1,'kurz.example')")
 assert.equal(sent.length,30)
 release(1);await pause()
 assert.equal(sent[30],'kurz.example')
})
test('Tote Anfragen früherer Abrufe nehmen der Uhr nie den letzten Platz',async()=>{
 const {sent,release,run,pause}=queueBox()
 run("nextCall(false);void ask(30,'tot.example');nextCall(true);nextCall(false);void ask(30,'tot.example')")
 // Two of the 44 places belong to the clocks of both calls.
 assert.equal(sent.length,42)
 // What finds no place gives up in time instead of waiting for the dead ones.
 assert.equal((await run("ask(1,'kurz.example',2)"))[0],'timeout kurz.example')
 assert.equal(sent.includes('kurz.example'),false)
 // An old request that ends makes room for the call that runs now.
 run("nextCall(true);nextCall(false);var late=ask(1,'kurz.example')")
 release(5);await pause()
 assert.equal((await run('late'))[0],'ok')
})
test('Auf Japanisch, Englisch und Deutsch wartet der Start etwas länger, auf andere Sprachen nicht',async()=>{
 const open=async(delays)=>{
  const box=await clockbox()
  box.$store={get:()=>undefined,set:(key,value)=>{if(key.startsWith('klangspur:menu')){box.menu=value.list.map(entry=>JSON.parse(entry).videoSources[0].quality).join()}}}
  // Sources answer exactly when the clock gets there.
  const due=[]
  box.$sleep=ms=>{box.now+=ms;for(const job of due.filter(({at})=>at<=box.now)){due.splice(due.indexOf(job),1);job.give()}}
  box.after=(ms,value)=>ms?new Promise(resolve=>{due.push({at:box.start+ms,give:()=>resolve(value)})}):Promise.resolve(value)
  box.delays=delays
  await vm.runInContext(`addSubtitles=async item=>item;openLibrary=()=>null;
   resolveOne=async(k,m,n,want)=>{
    const code=m.dub?{36:'en',34:'de',7:'es'}[k]:k===57&&'ja'
    if(!code||m.dub&&code!==want){throw Object.assign(Error('no title found'),{missing:true})}
    return after(delays[code]||0,{k,sub:!m.dub,want,voice:code,order:[],languages:[code],height:1080,bandwidth:1,ownSubtitles:true,headers:{},tracks:[],videoSources:[{type:'m3u8',url:'https://a.example/'+k+'.m3u8'}]})
   };new Provider().openEpisode({number:1,id:JSON.stringify([JSON.stringify([1,'Test','',1,2020,false,1,false]),1])},'Auto')`,box)
  return [box.menu,Math.round((box.now-box.start)/500)/2]
 }
 assert.deepEqual(await open({de:3800,es:9000}),['Japanese,German,English',4])
 assert.deepEqual(await open({es:3800}),['Japanese,German,English',3])
 const [menu,seconds]=await open({de:9000})
 assert.equal(menu,'Japanese,English,Spanish')
 assert.ok(seconds<=5.5,String(seconds))
})
test('Bittet AniWorld um eine Pause, gilt Deutsch nicht als fehlend',()=>{
 assert.equal(sandbox('de',master)("lacks(34,Error('AniWorld asks for a pause'))"),false)
})
test('AnimeAV1 gibt ohne spanische Synchro nicht die japanische Fassung aus',()=>{
 assert.match(m.payload,/hasDub\(slug, episodes\[0\]\.number\)\)\) \{\s*return \[\];/)
 assert.doesNotMatch(m.payload,/no tiene doblaje/)
})
test('Der Originalton chinesischer Serien heißt nicht Japanisch',async()=>{
 const name='const all=[];for(const place of p.getSettings().episodeServers){try{const v=(await p.findEpisodeServer(ep,place)).videoSources[0];all.push(v.quality+" "+/\\d+/.exec(v.url))}catch{}}return all.join()'
 const land=country=>`originalVoice=((own)=>async m=>{const plain=fetch;fetch=async()=>({ok:true,status:200,text:async()=>'{"data":{"Media":{"countryOfOrigin":"${country}"}}}'});try{return await own(m)}finally{fetch=plain}})(originalVoice);`
 assert.match(await menu(false,land('CN'),name),/^Chinese 57,/)
 assert.match(await menu(true,land('KR'),name),/Korean 57/)
 assert.match(await menu(false,land('JP'),name),/^Japanese 57,/)
 // A track that says it is Japanese is one.
 const own="var plainOne=resolveOne;resolveOne=async(k,m,n,want)=>!m.dub&&k===57?stream(k,'ja',true,['ja','zh']):plainOne(k,m,n,want);"
 assert.match(await menu(false,land('CN')+own,name),/^Japanese 57,.*Chinese 57/)
})
