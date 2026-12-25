'use strict'
// The add-on Medley Player with a page that only knows the menus above the player.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm')
const player=require('../medley-player.json')
const settle=async()=>{for(let i=0;i<12;i++){await new Promise(setImmediate)}}
function start({mainTab=true}={}){
 const written=[],heard={},watched=[],set=[],ready=[],asked=[],told=[],marked=[],scripts=[];let menus=[],style=null,playing,time=1e6,navigate,every,answer={ok:false}
 const clocks=new Set()
 const dom={onReady:f=>{ready.push(f)},onMainTabReady:f=>{ready.push(f)},observe:(at,f)=>{const entry=[at,f];watched.push(entry);return [()=>watched.splice(watched.indexOf(entry),1)]},
  createElement:async kind=>kind==='script'?{setText:x=>scripts.push(x)}:mainTab?style={id:'pe-medley-1',setInnerHTML:x=>written.push(x),remove(){style=null}}:new Promise(()=>{}),
  query:async at=>{if(!mainTab){return new Promise(()=>{})}if(at.startsWith('style')){return style?[style]:[]}if(at==='body'){return [{append(){}}]}if(!at.startsWith('[data-vc-element="inline-layout-actions"]')){return []}if(at.includes('> button')){return [{innerHTML:'<svg/>Cache',setAttribute(){marked.push('Cache')}},{innerHTML:'<svg/>Switch to dub',setAttribute(...a){marked.push(a.join('='))}}]}return menus.slice(at.includes(' + ')?1:0,at.includes(' + ')?2:1)}}
 const videoCore={addEventListener:(name,f)=>{heard[name]=f},setAudioTrack:n=>{set.push(n)},seekTo(){},getCurrentPlaybackInfo:()=>playing}
 const screen={onNavigate:f=>{navigate=f},loadCurrent(){navigate({pathname:'/entry'})}}
 const box=vm.createContext({$app:{invalidateClientQuery:keys=>told.push(keys)},$ui:{register:f=>f({dom,videoCore,screen,setInterval:f=>{every=f},fetch:async(url,{body})=>{asked.push([url.split('/').pop(),JSON.parse(body)]);return typeof answer==='function'?answer(JSON.parse(body)):answer},setTimeout:f=>{clocks.add(f);return ()=>clocks.delete(f)}})},Date:{now:()=>time}})
 vm.runInContext(player.payload+';init()',box)
 const above=async(...names)=>{menus=names.map(name=>({innerHTML:'<span>'+name+'</span>'}));time+=3000;every();await settle()}
 const info=(provider,sources,chosen=0)=>({onlinestreamParams:{provider,mediaId:1,episodeNumber:1},selectedVideoSource:chosen,videoSources:sources.map(([resolution,label],index)=>({index,resolution,label}))})
 const open=async(...args)=>{const playbackInfo=info(...args);heard['video-loaded']({playbackId:'x',clientId:'a',state:{playbackInfo}});await settle();heard['video-can-play']({playbackId:'x',currentTime:0});await settle()}
 return {ready,scripts,marked,watched,clock:async()=>{const due=[...clocks];clocks.clear();for(const f of due){f()}await settle()},asked,told,settle,leave:()=>navigate({pathname:'/entry'}),answer:x=>{answer=x},above,open,heard,set,info,css:()=>written.at(-1)||'',reload:async()=>{style=null;for(const f of ready){f()}await settle()},arrive:async()=>{mainTab=true;for(const f of ready){f()}time+=3100;const due=[...clocks];clocks.clear();for(const f of due){f()}await settle()},old:x=>{playing=x}}
}
const list=[['German','AniWorld · 1080p'],['German · 1080','1080p'],['German · 480','480p'],['English','Anikoto · 720p'],['English · 720','720p']]
const headphones=/label\[data-medley="audio"\]\{display:flex\}/,hidden=/UI-BasicField__field:first-child \+ \.UI-BasicField__field\{display:none\}/

test('It asks for playback and for Seanime on this computer, nothing else',()=>{
 const {scopes,allow}=player.plugin.permissions
 assert.deepEqual(scopes,['playback']);assert.deepEqual(Object.keys(allow).toSorted(),['networkAccess','unsafeFlags']);assert.deepEqual(allow.unsafeFlags.map(x=>x.flag),['dom-script-manipulation'])
 assert.deepEqual(allow.networkAccess.allowedDomains,['http://127.0.0.1:43211/api/v1/onlinestream/'])
 for(const [url] of player.payload.matchAll(/https?:\/\/[^"'`\s$]+/g)){assert.match(url,/^http:\/\/(?:127\.0\.0\.1:43211|www\.w3\.org\/2000\/svg)$/)}
 assert.ok(parseInt(player.version)>=2)
 assert.doesNotMatch(player.payload,/console\./)
})
test('Both buttons are there with Medley, for one language as well, and with nobody else',async()=>{
 const page=start()
 await page.above('Medley','Languages: in the player');await page.open('klangspur',list)
 assert.match(page.css(),headphones);assert.match(page.css(),hidden)
 await page.open('klangspur',[['Japanese','Anikoto · 480p'],['Japanese · 480','480p']]);assert.match(page.css(),headphones)
 // Another provider, even while Seanime still names the video of before.
 page.old(page.info('klangspur',list))
 await page.above('AniToast','VOE');assert.doesNotMatch(page.css(),headphones);assert.doesNotMatch(page.css(),hidden)
 await page.open('AniToast',[['1080p','x'],['720p','y']]);assert.doesNotMatch(page.css(),headphones)
 await page.above('Medley','Languages: in the player');await page.open('klangspur',list);assert.match(page.css(),headphones)
})
test('The film button shows the resolutions of the running language only',async()=>{
 const page=start();await page.above('Medley','Languages: in the player');await page.open('klangspur',list,2)
 // Seanime lists upside down: German is the last of five.
 const shown=/> :not\(([^{]*)\)\{display:none\}/.exec(page.css())[1]
 assert.equal(shown,':nth-child(5),:nth-child(4),:nth-child(3)')
 for(const text of ['Quality','Auto','1080p','480p']){assert.ok(page.css().includes('content:"'+text+'"'),text)}
 assert.ok(!page.css().includes('content:"720p"'))
})
test('It sets itself up after a reload and in a window that becomes the main one later',async()=>{
 const page=start({mainTab:false});await page.open('klangspur',list);assert.equal(page.css(),'')
 await page.arrive();assert.match(page.css(),headphones)
 const again=start();await again.above('Medley','Languages: in the player');await again.open('klangspur',list);await again.reload();assert.match(again.css(),headphones)
})
test('The wanted track is set again, but not without end',()=>{
 const {heard,set}=start(),playbackId='http://127.0.0.1/api/v1/proxy?url='+encodeURIComponent('https://a.example/x#audio2.m3u8')+'&headers=%7B%7D'
 heard['video-loaded']({playbackId});heard['video-can-play']({playbackId});heard['video-audio-track']({playbackId,trackNumber:0});heard['video-audio-track']({playbackId,trackNumber:2})
 assert.deepEqual(set,[2,2])
 for(let i=0;i<20;i++){heard['video-audio-track']({playbackId,trackNumber:0})}
 assert.equal(set.length,8)
 heard['video-can-play']({playbackId:'https://a.example/x.m3u8'});assert.equal(set.length,8)
})
test('Nothing watches the page while it is built, only while a video of Medley runs',async()=>{
 const page=start();await page.above('Medley');assert.equal(page.watched.length,0);assert.doesNotMatch(page.css(),/:has\(/)
 await page.open('klangspur',list);assert.equal(page.watched.length,2);assert.match(page.css(),headphones)
 page.leave();assert.equal(page.watched.length,0);assert.doesNotMatch(page.css(),/:has\(/)
 // The page only changed its address, the video goes on.
 page.heard['video-status']({playbackId:'x',currentTime:9,duration:1400});await page.settle();assert.equal(page.watched.length,2)
 await page.open('AniToast',[['1080p','x']]);assert.equal(page.watched.length,0)
})
test('It gets the other languages while the first one plays, and again if the video comes back without them',async()=>{
 const page=start(),more=list.map(([quality,label])=>({quality,label}))
 page.answer(body=>({ok:true,json:()=>({data:{videoSources:more}}),body}))
 await page.open('klangspur',list.slice(0,3));await page.settle()
 const kinds=page.asked.map(([path,body])=>path==='search'?body.query.replace(/:\d+$/,''):path+(body.refresh?' neu':''))
 // That a video plays is told as well, wherever it lands between the others.
 assert.equal(kinds.filter(kind=>kind==='medley:plays:1:1').length,1)
 assert.deepEqual(kinds.filter(kind=>!/plays/.test(kind)),['medley:awake','medley:awake','medley:more:1:1','episode-source neu','medley:more:1:1','episode-source neu'])
 // The second round found nothing new, so Seanime does not load the list again.
 assert.deepEqual(JSON.parse(JSON.stringify(page.told)),[['ONLINESTREAM-get-online-stream-episode-source']])
 const others=()=>page.asked.filter(([,body])=>!/awake|plays/.test(body.query)).length
 await page.open('klangspur',list);assert.equal(others(),4)
 await page.open('klangspur',list.slice(0,3));await page.settle();assert.equal(others(),8)
 await page.open('klangspur',list);assert.equal(others(),8)
})
test('It tells Medley what was picked, and gets the next episode ready near the end',async()=>{
 const page=start(),mark='\u2061\u2060\u2064\u2060\u2060\u2062',info=page.info('klangspur',list.map(([name,label])=>[name.replace(/^(\w+)/,'$1'+mark),label]),3)
 info.onlinestreamParams.quality='English'+mark;info.playlistExternalEpisodeNumbers=[1,2]
 page.heard['video-loaded']({playbackId:'y',clientId:'a',state:{playbackInfo:info}});page.heard['video-can-play']({playbackId:'y',currentTime:0});await page.settle()
 assert.match(page.asked.filter(([,body])=>!/medley:plays/.test(body.query)).at(-1)[1].query,/^medley:pick:1:English:\d+$/)
 const count=page.asked.length,status=(currentTime,duration=1400)=>page.heard['video-status']({playbackId:'y',currentTime,duration})
 status(1000);assert.equal(page.asked.length,count);status(1200);status(1201);await page.settle()
 assert.equal(page.asked.length,count+1);assert.equal(page.asked.at(-1)[1].episodeNumber,2);assert.equal(page.asked.at(-1)[1].refresh,undefined)
})
test('A video that fails keeps its menu, a page that is left does not',async()=>{
 const page=start();await page.open('klangspur',list);page.heard['video-terminated']({});assert.equal(page.watched.length,0)
 await page.clock();assert.equal(page.watched.length,2);assert.match(page.css(),headphones)
 page.heard['video-terminated']({});page.leave();await page.clock();assert.equal(page.watched.length,0)
})
test('The switch for Sub and Dub goes away with Medley',async()=>{
 const page=start()
 await page.above('AniToast','VOE');assert.deepEqual(page.marked,[]);assert.doesNotMatch(page.css(),/data-medley="switch"/)
 await page.above('Medley');assert.deepEqual([...new Set(page.marked)],['data-medley=switch']);assert.match(page.css(),/data-medley="switch"\]\{display:none\}/)
})
test('Leaving before all languages are there does not leave the episode with one',async()=>{
 const page=start(),more=list.map(([quality,label])=>({quality,label}));let give
 page.answer(body=>body.refresh?new Promise(ok=>{give=()=>ok({ok:true,json:()=>({data:{videoSources:more}})})}):{ok:true})
 await page.open('klangspur',list.slice(0,3));await page.settle()
 const other=page.info('klangspur',list);other.onlinestreamParams.episodeNumber=2
 page.heard['video-loaded']({playbackId:'z',clientId:'a',state:{playbackInfo:other}});give();await page.settle();assert.equal(page.told.length,0)
 const count=page.asked.length;await page.open('klangspur',list.slice(0,3));await page.settle();assert.ok(page.asked.length>count)
})
test('Without any event from Seanime it finds the video on its own',async()=>{
 const page=start(),info=page.info('klangspur',list.slice(0,3));page.old({...info,id:'v1'});await page.above('Medley')
 assert.match(page.css(),headphones);assert.ok(page.asked.some(([path])=>path==='episode-source'))
 const count=page.asked.length;await page.above('Medley');assert.equal(page.asked.length,count)
 page.old({...page.info('AniToast',[['1080p','x']]),id:'v2'});await page.above('AniToast');assert.equal(page.watched.length,0)
})
test('All rows of a list together ask the plugins once, everything else goes out untouched',async()=>{
 const page=start();await page.settle();assert.equal(page.scripts.length,1)
 const sent=[];class WebSocket{readyState=1;send(x){sent.push(x)}}
 const box=vm.createContext({WebSocket,setTimeout,clearTimeout});box.window=box;for(let i=0;i<2;i++){vm.runInContext(page.scripts[0],box)}
 const socket=new WebSocket(),ask=type=>JSON.stringify({type:'plugin',payload:{type,extensionId:'',payload:{}}}),word='action:episode-grid-item-menu-items:render'
 const batch=(...types)=>JSON.stringify({type:'plugin',payload:{type:'client:batch-events',payload:{events:types.map(type=>({type}))}}})
 for(let i=0;i<1180;i++){socket.send(i%2?ask(word):batch(word))}
 socket.send(ask('tray:open'));socket.send(batch(word,'tray:open'));assert.equal(sent.length,2)
 await new Promise(ok=>{setTimeout(ok,160)});assert.equal(sent.length,3);assert.equal(sent[2],ask(word))
})
test('A show that was once set to Dub gets its languages where the page reads them',async()=>{
 const page=start(),info=page.info('klangspur',list.slice(0,3));info.onlinestreamParams.dubbed=true
 page.heard['video-loaded']({playbackId:'d',clientId:'a',state:{playbackInfo:info}});await page.settle()
 assert.deepEqual(page.asked.filter(([path])=>path==='episode-source').map(([,body])=>body.dubbed),[false])
})
test('The script for long lists is there as soon as a page reports, and a video tells once that it plays',async()=>{
 const page=start();await page.settle();const before=page.scripts.length
 page.ready.forEach(f=>f());await page.settle();assert.ok(page.scripts.length>before)
 const info=page.info('klangspur',list.slice(0,3));page.heard['video-loaded']({playbackId:'p',clientId:'a',state:{playbackInfo:info}});await page.settle()
 for(let i=0;i<3;i++){page.heard['video-can-play']({playbackId:'p',currentTime:1})}
 await page.settle();assert.equal(page.asked.filter(([,body])=>/medley:plays:/.test(body?.query)).length,1)
})
test('It tells Medley about a video that stands still, not about a paused one',async()=>{
 const stuck=page=>page.asked.filter(([,body])=>/medley:stuck/.test(body?.query)).length
 const watch=async paused=>{
  const page=start();page.heard['video-loaded']({playbackId:'s',clientId:'a',state:{playbackInfo:page.info('klangspur',list)}});page.heard['video-can-play']({playbackId:'s',currentTime:1})
  for(let i=1;i<6;i++){page.heard['video-status']({playbackId:'s',currentTime:i*3,duration:1400,paused:false});await page.above('Medley')}
  assert.equal(stuck(page),0)
  for(let i=0;i<14;i++){page.heard['video-status']({playbackId:'s',currentTime:15,duration:1400,paused});await page.above('Medley')}
  return stuck(page)
 }
 assert.equal(await watch(false),1);assert.equal(await watch(true),0)
})
