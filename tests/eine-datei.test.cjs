// One file is enough: the provider writes the playlist for the headphones icon itself.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm')
const {payload}=require('../klangspur.json')
function box(fetch=async()=>{throw Error('no network')},store=new Map()){
 const context=vm.createContext({URL,console,$sleep:()=>{},$getUserPreference:()=>undefined,$store:{get:k=>store.get(k),set:(k,v)=>{store.set(k,v)}},fetch:fetch.bind(null)})
 vm.runInContext(payload,context)
 return code=>vm.runInContext(code,context)
}
const items=`
const master=(at,list)=>hlsParts(['#EXTM3U',...list.map(([code,name])=>'#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="'+name+'",LANGUAGE="'+code+'",URI="'+code+'.m3u8"'),
 '#EXT-X-STREAM-INF:BANDWIDTH=900,RESOLUTION=1920x1080,AUDIO="a",CLOSED-CAPTIONS=NONE','big.m3u8','#EXT-X-STREAM-INF:BANDWIDTH=100,RESOLUTION=640x360,AUDIO="a"','small.m3u8'],at,'a',at)
const plain=at=>hlsParts(['#EXTM3U','#EXTINF:4,','1.ts'],at,undefined,at)
const item=(k,voice,parts,timing,more)=>({k,want:voice,voice,languages:[voice],order:[],height:1080,headers:{Referer:'https://r.example/'},tracks:[],parts,timing,videoSources:[{type:'m3u8',url:'https://x.example/',subtitles:[{url:'https://s.example/a.vtt',language:'English'}]}],...more})
const two=item(36,'en',master('https://a.example/m/master.m3u8',[['ja','Japanese'],['en','English']]),{length:1420,start:1.48},{languages:['ja','en'],order:['ja','en']})
const read=entry=>decodeURIComponent(entry.videoSources[0].url.split(',').slice(1).join(',').replace(/#\\.m3u8$/,'')).split('\\n')
const sounds=entry=>read(entry).filter(x=>x.includes('TYPE=AUDIO')).map(x=>/NAME="([^"]*)"/.exec(x)[1].replace('\\u00AD','')+(x.includes('DEFAULT=YES')?'*':'')).join()
`
test('Alle passenden Sprachen stehen in einer Liste, die gewählte startet',()=>{
 const run=box()
 run(items+`var ru=item(101,'ru',plain('https://b.example/ru.m3u8'),{length:1420.1,start:1.40}),fr=item(102,'fr',plain('https://b.example/fr.m3u8'),{length:1420,start:0.1}),de=item(34,'de',plain('https://b.example/de.m3u8'),null)
 var pool=[['English',two],['Russian',ru],['French',fr],['German',de],['Japanese',two]],names=pool.map(x=>x[0]),make=name=>withVoices(pool.find(x=>x[0]===name),pool,names,'http:/api/v1/proxy')`)
 assert.equal(run("sounds(make('English'))"),'English*,Russian,Japanese')
 assert.equal(run("sounds(make('Japanese'))"),'English,Russian,Japanese*')
 // Another start of the time stamps or none at all: no second sound track.
 assert.equal(run("make('French')"),null)
 assert.equal(run("make('German')"),null)
 // Russian brings its own sound, the picture around it needs no address of its own.
 assert.ok(run("read(make('Russian')).some(x=>/NAME=\"Russian\",DEFAULT=YES,AUTOSELECT=YES$/.test(x))"))
})
test('Die Liste läuft über den Proxy von Seanime und trägt keine eigenen Header',()=>{
 const run=box()
 run(items+"var made=withVoices(['English',two],[['English',two]],['English'],'http:/api/v1/proxy')")
 assert.equal(run('JSON.stringify(made.headers)'),'{}')
 assert.match(run('made.videoSources[0].url'),/^data:application\/vnd\.apple\.mpegurl;charset=utf-8,.*#\.m3u8$/)
 assert.match(run('made.videoSources[0].subtitles[0].url'),/^http:\/\/127\.0\.0\.1:43211\/api\/v1\/proxy\?url=https%3A%2F%2Fs\.example%2Fa\.vtt&headers=/)
 assert.equal(run("read(made).filter(x=>!x.startsWith('#')).join()"),['big','small'].map(x=>'http:/api/v1/proxy?url='+encodeURIComponent('https://a.example/m/'+x+'.m3u8')+'&headers='+encodeURIComponent('{"Referer":"https://r.example/"}')).join())
 assert.ok(!run("read(made).join().includes('CLOSED-CAPTIONS')"))
 // Seanime would start Japanese if it found the name.
 assert.ok(run("read(made).some(x=>x.includes('NAME=\"J\\u00ADapanese\"'))"))
})
test('Ein gleich gutes Bild mit mehr Sprachen springt ein, ein schlechteres nicht',()=>{
 const run=box()
 run(items+`var many=height=>item(114,'de',master('https://z.example/master.m3u8',[['ja','Japanese'],['de','German'],['it','Italian']]),null,{languages:['ja','de','it'],order:['ja','de','it'],height})
 var de=item(34,'de',plain('https://b.example/de.m3u8'),null,{height:720}),make=other=>withVoices(['German',de],[['German',de],['Italian',other]],['German','Italian'],'http:/api/v1/proxy')`)
 assert.equal(run('sounds(make(many(1080)))'),'German*,Italian,Japanese')
 assert.equal(run('make(many(480))'),null)
 // Also if the first one already has two, or the list would shrink with the pick.
 assert.equal(run("sounds(withVoices(['Japanese',two],[['Japanese',two],['Italian',many(1080)]],['Japanese'],'http:/api/v1/proxy'))"),'Japanese*,German,Italian')
})
test('Zeitstempel und Länge: nur unverschlüsseltes MPEG-TS am Stück zählt',()=>{
 const run=box(),bytes=new Uint8Array(376).fill(255),pts=133_200
 bytes.set([0x47,0x40,0,0x10],0)
 bytes.set([0x47,0x41,0,0x10,0,0,1,0xE0,0,0,0x80,0x80,5,0x21|(pts>>>30)<<1,pts>>>22&255,(pts>>>15&127)<<1|1,pts>>>7&255,(pts&127)<<1|1],188)
 run('var bytes='+JSON.stringify([...bytes]))
 assert.equal(run('firstStamp(bytes)'),1.48)
 assert.equal(run("firstStamp([0,0,0,24,102,116,121,112])"),null)
 const list=extra=>JSON.stringify('#EXTM3U\n'+extra+'#EXTINF:4.5,\n1.ts\n#EXTINF:3,\n2.ts\n#EXT-X-ENDLIST')
 assert.equal(run(`JSON.stringify(streamTiming(${list('')},1.48))`),'{"length":7.5,"start":1.48}')
 for(const extra of ['#EXT-X-MAP:URI="i.mp4"\n','#EXT-X-DISCONTINUITY\n','#EXT-X-KEY:METHOD=AES-128,URI="k"\n']){assert.equal(run(`streamTiming(${list(extra)},1.48)`),null)}
})
test('Browser, Desktop-App, Passwort und fremder Port',async()=>{
 const ask=data=>box(async()=>{if(!data){throw Error('refused')}return {json:async()=>({data})}})('playerProxy()')
 assert.equal(await ask({serverHasPassword:false,isDesktopSidecar:false}),'http:/api/v1/proxy')
 assert.equal(await ask({serverHasPassword:false,isDesktopSidecar:true}),'http://127.0.0.1:43211/api/v1/proxy')
 assert.equal(await ask({serverHasPassword:true,isDesktopSidecar:true}),'')
 assert.equal(await ask(null),'')
})
test('Ohne Proxy bleibt das Menü wie bisher und das alte Zusatz-Plugin findet seinen Text',()=>{
 const run=box()
 run(items+"var menu=proxy=>voiceMenu({dub:true},two,new Map([['Japanese',two]]),[],'Japanese',proxy).map(x=>x.server+' '+x.videoSources[0].url.slice(-15)).join()")
 assert.match(run("menu('')"),/^Languages: in the player .*#audio1\.m3u8,Languages: in the player .*#audio0\.m3u8$/)
 assert.doesNotMatch(run("menu('http:/api/v1/proxy')"),/in the player http|#audio/)
 assert.match(run("menu('http:/api/v1/proxy')"),/^Languages: bottom right in the player /)
})
