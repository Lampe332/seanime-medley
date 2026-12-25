'use strict'
// The first choice starts at once, the other languages follow while the episode plays.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm')
const {payload}=require('../klangspur.json')
// `has` lists what each source has and how many milliseconds it takes: {34:['de',50]}.
function box(has,{prefs={},awake=true,setup=''}={}){
 const kept=new Map(),asked=[]
 const run=vm.createContext({URL,Date,console,setTimeout,clearTimeout,asked,$sleep(){},$store:{get:k=>kept.get(k),set:(k,v)=>kept.set(k,v)},fetch:(async()=>({})).bind(null),
  $getUserPreference:name=>({audio:'de',audio2:'en',audio3:'ja',subs:'de',...prefs})[name]})
 vm.runInContext(payload,run)
 run.has=has
 vm.runInContext(`timed=job=>job();originalVoice=async()=>'Japanese';playerProxy=async()=>'http://p';playerAddon=async()=>true;windDown=async()=>{};addSubtitles=async item=>item;openLibrary=()=>null
 within=(job,s)=>new Promise((ok,no)=>{const clock=setTimeout(()=>no(new Error('timeout')),s*1000);job.then(ok,no).finally(()=>clearTimeout(clock))})
 resolveOne=async(k,m,n,want)=>{
  const [code,wait,height=1080]=has[k]||[];asked.push(k)
  await new Promise(ok=>{setTimeout(ok,wait||5)})
  if(code!==(m.dub?want:'ja')){throw Object.assign(Error('no title found'),{missing:true})}
  return {k,sub:!m.dub,want,voice:code,order:[],languages:[],height,bandwidth:1,ownSubtitles:!m.dub,headers:{},tracks:[],timing:null,parts:null,videoSources:[{url:'https://v.example/'+k+'.m3u8',type:'m3u8',subtitles:[]}]}
 };${setup}`,run)
 const medley=vm.runInContext('new Provider()',run),say=text=>medley.search({media:{id:0},query:text+':'+Date.now()})
 const episode=(show,n)=>({number:n,id:JSON.stringify([JSON.stringify([show,'Test','',12,2020,false,1,false,'TV',[]]),n])})
 const open=async(show,n)=>{const all=[];for(const place of vm.runInContext('places',run)){try{all.push(await medley.findEpisodeServer(episode(show,n),place))}catch(error){if(place==='Auto'){throw error}}}return all}
 return {ready:awake?say('medley:awake'):null,say,open,kept,asked,run}
}
const plain=text=>text.replace(/[\u2060-\u2064]/g,''),names=all=>all.map(entry=>plain(entry.videoSources[0].quality))
test('Medley has no switch for Sub and Dub, the first choice decides',async()=>{
 const {open,run}=box({34:['de'],57:['ja']})
 assert.equal(vm.runInContext('new Provider().getSettings().supportsDub',run),false)
 assert.deepEqual(names(await open(1,1)),['German'])
 assert.deepEqual(names(await box({34:['de'],57:['ja']},{prefs:{audio:'ja'}}).open(1,1)),['Japanese'])
})
test('The first choice starts without waiting for anybody else',async()=>{
 const {open}=box({34:['de',200],36:['en',10],57:['ja',10],7:['es',3000]}),began=Date.now()
 assert.deepEqual(names(await open(1,1)),['German']);assert.ok(Date.now()-began<600)
})
test('Without the first choice the second one starts, then the third',async()=>{
 assert.deepEqual(names(await box({36:['en',30],57:['ja',10]}).open(1,1)),['English'])
 assert.deepEqual(names(await box({57:['ja',10]}).open(1,1)),['Japanese'])
})
test('A first choice that hangs does not hold the episode',async()=>{
 const began=Date.now(),{open}=box({34:['de',6000],36:['en',30]})
 assert.deepEqual(names(await open(1,1)),['English']);assert.ok(Date.now()-began<3800)
})
test('The rest follows and the running entry stays the same to the letter',async()=>{
 const {open,say}=box({34:['de',10],36:['en',10],7:['es',300],57:['ja',10],20:['it',10]})
 const [first]=await open(1,1);say('medley:more:1:1')
 const second=await open(1,1)
 assert.equal(JSON.stringify(second[0]),JSON.stringify(first))
 assert.deepEqual(names(second),['German','English','Japanese','Spanish'])
 // Slow sources come in the last round.
 say('medley:more:1:1')
 assert.deepEqual(names(await open(1,1)),['German','English','Japanese','Spanish','Italian'])
 // Nothing is asked after that. An episode from before a restart is looked up again.
 say('medley:more:1:1');assert.equal((await open(1,1)).length,5);say('medley:more:1:2');assert.equal((await open(1,2)).length,5)
})
test('A new episode ends the search for the one before',async()=>{
 const {open,say,run}=box({34:['de',10],7:['es',4000]})
 await open(1,1);say('medley:more:1:1')
 const rest=assert.rejects(open(1,1),/Another episode/)
 await new Promise(ok=>{setTimeout(ok,50)});await open(1,2);await rest
 assert.ok(run)
})
test('A language picked in the player starts for this show only',async()=>{
 const {open,say}=box({34:['de',10],36:['en',10],57:['ja',10]})
 const [german]=await open(1,1);say('medley:pick:1:english')
 assert.deepEqual(names(await open(1,2)),['English']);assert.deepEqual(names(await open(2,1)),['German'])
 say('medley:pick:1:japanese');assert.deepEqual(names(await open(1,3)),['Japanese'])
 // Seanime remembers names. The same one never fits another show.
 const [other]=await open(2,1),name=entry=>entry.videoSources[0].quality
 assert.notEqual(name(german),name(other));assert.match(german.videoSources[1].quality,/^German[\u2060-\u2064]{6} · 1080$/)
})
test('Without Medley Player every language comes at once, as before',async()=>{
 const {open}=box({34:['de',10],36:['en',10],57:['ja',10]},{awake:false})
 assert.deepEqual(names(await open(1,1)),['German','English','Japanese'])
})
test('A short wait for a sharper picture, and none once it did not help',async()=>{
 const timed=async job=>{const began=Date.now(),all=await job();return [all[0].videoSources[1].quality.split(' · ')[1],Date.now()-began]}
 const sharp=box({34:['de',10,480],32:['de',300,1080]});assert.equal((await timed(()=>sharp.open(1,1)))[0],'1080')
 const low=box({34:['de',10,480],32:['de',4000,1080]}),[height,first]=await timed(()=>low.open(1,1)),[,second]=await timed(()=>low.open(1,2))
 assert.equal(height,'480');assert.ok(first>700&&first<1300,first);assert.ok(second<400,second)
})
test('Japanese starts with the wished subtitles, burned in ones do not wait for a search',async()=>{
 const slow="addSubtitles=async item=>{await new Promise(ok=>{setTimeout(ok,2000)});return {...item,ownSubtitles:true}};var plain=resolveOne;resolveOne=async(...a)=>{const item=await plain(...a);return {...item,ownSubtitles:a[0]===36}};"
 const start=async(has,setup=slow)=>{const began=Date.now(),[first]=await box(has,{prefs:{audio:'ja'},setup}).open(1,1);return [first.videoSources[0].label.split(' ')[0],Date.now()-began]}
 assert.equal((await start({57:['ja',10],34:['ja',10],36:['ja',400]}))[0],'Anikoto')
 const [source,took]=await start({57:['ja',10],34:['ja',10]});assert.equal(source,'AniWorld');assert.ok(took<1500,took)
 assert.equal((await start({57:['ja',10]}))[0],'KickAssAnime')
})
test('German comes from AniWorld if AnimeToast is not much sharper',async()=>{
 const source=async has=>(await box(has).open(1,1))[0].videoSources[0].label.split(' ')[0]
 assert.equal(await source({32:['de',10,480],34:['de',300,480]}),'AniWorld')
 assert.equal(await source({32:['de',10,1080],34:['de',300,480]}),'AniToast')
 assert.equal(await source({32:['de',10,480],34:['de',3900,480],36:['en',10]}),'AniWorld')
 // Waiting for it never brings up the second choice.
 assert.equal(await source({32:['de',1500,480],34:['de',6000,480],36:['en',10]}),'AniToast')
 // The same without Medley Player.
 const plainly=async has=>(await box(has,{awake:false}).open(1,1))[0].videoSources[0].label.split(' ')[0]
 assert.equal(await plainly({32:['de',10,576],34:['de',3800,480]}),'AniWorld')
 assert.equal(await plainly({32:['de',300,720],34:['de',10,480]}),'AniToast')
})
test('A video that is asked for again at once comes from another source',async()=>{
 const {open,run}=box({32:['de',50,720],34:['de',10,720]}),source=async()=>(await open(1,1))[0].videoSources[0].label.split(' ')[0]
 assert.equal(await source(),'AniWorld');assert.equal(await source(),'AniToast')
 // Emptying the cache is no failure, and one source is better than none.
 vm.runInContext("episodeList=async()=>[{number:1}]",run);await vm.runInContext("new Provider()",run).findEpisodes(JSON.stringify([1,'Test','',12,2020,false,1,false,'TV',[]]))
 assert.equal(await source(),'AniWorld')
 const alone=box({34:['de',10,720],36:['en',10]});await alone.open(1,1);assert.deepEqual(names(await alone.open(1,1)),['German'])
})
test('A search that was ended leaves no list without the first choice',async()=>{
 // Seanime reads all places of an episode, even if the first one failed, and keeps what it got.
 const {open,say,kept}=box({34:['de',10],36:['en',10],20:['it',4000]}),menu=()=>[...kept].find(([key])=>key.startsWith('klangspur:menu:'))?.[1]
 await open(1,1);say('medley:more:1:1');assert.deepEqual(names(await open(1,1)),['German','English']);assert.ok(menu())
 say('medley:more:1:1');const rest=assert.rejects(open(1,1),/Another episode/)
 await new Promise(ok=>{setTimeout(ok,50)});await open(1,2);await rest
 assert.equal(menu(),null)
})
test('On a stalled line the start waits for its own search instead of a second one',async()=>{
 const {open,asked}=box({34:['de',10_000]}),began=Date.now()
 assert.deepEqual(names(await open(1,1)),['German']);assert.ok(Date.now()-began<11_000)
 // Once for the German sound, once for the version with subtitles. A second search would ask four times.
 assert.equal(asked.filter(k=>k===34).length,2)
})
test('An episode that played and is opened again keeps its source',async()=>{
 const {open,say}=box({32:['de',50,720],34:['de',10,720]}),source=async()=>(await open(1,1))[0].videoSources[0].label.split(' ')[0]
 assert.equal(await source(),'AniWorld');say('medley:plays:1:1');assert.equal(await source(),'AniWorld')
 // Another episode that played says nothing about this one.
 say('medley:plays:1:2');assert.equal(await source(),'AniToast')
})
test('A language that its own sources do not have is not waited for',async()=>{
 // The streams with many languages answer late.
 const began=Date.now(),{open}=box({57:['ja',10],114:['xx',3000],123:['xx',3000]})
 assert.deepEqual(names(await open(1,1)),['Japanese']);const took=Date.now()-began;assert.ok(took<1500,took)
})
test('What an episode lacks is not waited for in the next ones, but still looked for',async()=>{
 const {open,say,run}=box({57:['ja',10],34:['de',400]},{setup:"const first=resolveOne;resolveOne=async(k,m,n,want)=>{if(k===34&&n>=5&&want==='de'){throw Error('Medley: No clear match at this source')}return first(k,m,n,want)}"})
 await open(1,5);for(let i=0;i<2;i++){say('medley:more:1:5');await open(1,5)}
 assert.equal(vm.runInContext("knownVoices({id:1}).none.de",run),5)
 const began=Date.now();assert.deepEqual(names(await open(1,6)),['Japanese']);const took=Date.now()-began;assert.ok(took<700,took)
 // An earlier one may have it.
 assert.deepEqual(names(await open(1,4)),['German'])
})
test('After the cache was emptied the running video stays, unless it got stuck',async()=>{
 const links="const first=resolveOne;let turn=0;resolveOne=async(...a)=>{const item=await first(...a);item.videoSources[0].url='https://cdn'+(++turn)+'.example/hls/'+a[0]+(globalThis.moved||'')+'/master.m3u8?t='+turn;return item}"
 const {open,say,asked}=box({34:['de',10],36:['en',10]},{setup:links}),text=async()=>JSON.stringify((await open(1,1))[0]),one=await text()
 // It never played: a new link may help.
 assert.notEqual(await text(),one)
 const two=await text();say('medley:plays:1:1');const before=asked.length;assert.equal(await text(),two);assert.equal(asked.length,before)
 // Seanime does not say again that it plays.
 assert.equal(await text(),two);assert.equal(asked.length,before)
 // The other languages are looked for again.
 say('medley:more:1:1');assert.deepEqual(names(await open(1,1)),['German','English'])
 say('medley:plays:1:1');say('medley:stuck');assert.notEqual(await text(),two)
 // A low picture may have become better, so it is looked for, and stays if it is the same file.
 const low=box({32:['de',10,480]},{setup:links}),shown=async()=>JSON.stringify((await low.open(1,1))[0]),old=await shown()
 low.say('medley:plays:1:1');const count=low.asked.length;assert.equal(await shown(),old);assert.ok(low.asked.length>count)
 low.say('medley:plays:1:1');vm.runInContext("moved='new'",low.run);assert.notEqual(await shown(),old)
})
test('Without Medley Player a new episode does not wait for dubs its sources do not have either',async()=>{
 const time=async has=>{const began=Date.now(),{open}=box(has,{awake:false}),all=await open(1,1);return [names(all)[0],Date.now()-began]}
 const [first,took]=await time({57:['ja',10],114:['xx',7000],123:['xx',7000],9:['xx',7000]});assert.match(first,/^Japanese/);assert.ok(took<4800,took)
 // German that is only slow is still worth waiting for.
 assert.match((await time({34:['de',5500],57:['ja',10]}))[0],/^German/)
})
test('A source that does not answer does not count as a no',async()=>{
 const setup="const first=resolveOne;resolveOne=async(k,m,n,want)=>{if([34,32].includes(k)&&want==='de'){await new Promise(ok=>{setTimeout(ok,300)});throw Error('timeout aniworld.to')}return first(k,m,n,want)}"
 assert.deepEqual(names(await box({114:['de',2300],36:['en',10],57:['ja',10]},{setup}).open(1,1)),['German'])
})
