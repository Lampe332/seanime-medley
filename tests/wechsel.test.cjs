const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const load=()=>{
 const heard={},jumps=[],clocks=new Set()
 const videoCore={addEventListener:(name,f)=>{heard[name]=f},setAudioTrack(){},seekTo:t=>{jumps.push(t)},getCurrentPlaybackInfo(){}}
 const dom={onReady(){},onMainTabReady(){},observe:()=>[()=>{}],query:async()=>[],createElement:async()=>({id:'pe-medley',setInnerHTML(){},remove(){}})}
 const box=vm.createContext({$ui:{register:f=>f({dom,videoCore,setInterval(){},screen:{onNavigate(){},loadCurrent(){}},fetch:()=>new Promise(()=>{}),setTimeout:f=>{clocks.add(f);return ()=>clocks.delete(f)}})}})
 vm.runInContext(require('../medley-player.json').payload+';init()',box)
 // Seanime hands over the start position as an object around the number.
 const open=(id,start,{episode=9,provider='klangspur'}={})=>heard['video-loaded']({playbackId:id,clientId:'a',state:{playbackInfo:{initialState:start&&{...start,currentTime:new Number(start.currentTime)},onlinestreamParams:{mediaId:1,episodeNumber:episode,provider}}}})
 const ready=(id,at=0)=>heard['video-can-play']({playbackId:id,clientId:'a',currentTime:at})
 const seeked=(id,at,name='video-seeked')=>heard[name]({playbackId:id,clientId:'a',currentTime:at})
 // Seanime reports it twice, the first time without a length.
 const metadata=id=>{for(const duration of [0,1400]){heard['video-loaded-metadata']({playbackId:id,clientId:'a',currentTime:0,duration})}}
 const wait=()=>{const due=[...clocks];clocks.clear();for(const f of due){f()}}
 return {open,ready,seeked,jumps,metadata,wait}
}
test('Zwei Sprachwechsel kurz nacheinander behalten die Position',()=>{
 const {open,ready,seeked,jumps}=load()
 open('de');ready('de');seeked('de',300);seeked('de',301,'video-status')
 open('ru',{currentTime:0,paused:true})
 open('en',{currentTime:0,paused:true});assert.deepEqual(jumps,[])
 ready('en');assert.deepEqual(jumps,[301])
 // The next change may come before the video is back at its position.
 seeked('en',0);open('it',{currentTime:0,paused:true});ready('it');ready('it')
 assert.deepEqual(jumps,[301,301])
})
test('Ein normaler Wechsel bleibt Sache von Seanime',()=>{
 const {open,ready,jumps}=load()
 open('de');ready('de');open('en',{currentTime:120,paused:false});ready('en')
 assert.deepEqual(jumps,[])
})
test('Andere Folge, neu geöffnete Folge, anderer Provider und eigenes Spulen an den Anfang springen nie',()=>{
 for(const [start,options] of [[{currentTime:0},{episode:10}],[undefined,{}],[{currentTime:0},{provider:'anderer'}]]){
  const {open,ready,seeked,jumps}=load()
  open('de');ready('de');seeked('de',300);open('x',start,options);ready('x')
  open('y',{currentTime:0},options);ready('y')
  assert.deepEqual(jumps,[])
 }
 const {open,ready,seeked,jumps}=load()
 open('de');ready('de');seeked('de',300);open('en',{currentTime:300});ready('en');seeked('en',300);seeked('en',0)
 open('it',{currentTime:0,paused:true});ready('it')
 assert.deepEqual(jumps,[])
})
test('Nach einem Bildfehler geht es an der alten Stelle weiter, höchstens zweimal',()=>{
 const {open,ready,seeked,jumps,metadata,wait}=load()
 open('de');metadata('de');ready('de');seeked('de',300)
 open('pt',{currentTime:300,paused:false});metadata('pt');ready('pt');assert.deepEqual(jumps,[])
 metadata('pt');assert.deepEqual(jumps,[300])
 // Later on the beginning may be reported before the error.
 seeked('pt',400,'video-status');seeked('pt',0,'video-status');metadata('pt');assert.deepEqual(jumps,[300,400])
 metadata('pt');wait();assert.deepEqual(jumps,[300,400])
 for(const [at,provider] of [[2,'klangspur'],[300,'anderer']]){
  const other=load()
  other.open('de',undefined,{provider});other.metadata('de');other.ready('de');other.seeked('de',at);other.metadata('de');other.wait()
  assert.deepEqual(other.jumps,[])
 }
})
test('Fehlt am Anfang der Ton, springt der Player darüber hinweg',()=>{
 const {open,ready,seeked,jumps,metadata,wait}=load()
 open('en');metadata('en');wait();assert.deepEqual(jumps,[3])
 wait();wait();assert.deepEqual(jumps,[3,16])
 open('de');metadata('de');ready('de');wait();seeked('de',300);assert.deepEqual(jumps,[3,16])
 open('en',{currentTime:300,paused:false});metadata('en');wait();ready('en',300);wait()
 assert.deepEqual(jumps,[3,16,300])
})
test('AnimeUnity kommt als HLS, der MP4-Server lehnt die dritte Verbindung ab',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../src/provider.js'),'utf8')
 assert.match(source,/21:\['AnimeUnity','Server1'\]/)
 assert.match(fs.readFileSync(path.join(__dirname,'../src/providers/animeunity.ts'),'utf8'),/episodeServers: \["Server1"/)
})
