// Runs the built extension in the real core of Seanime Mobile under Node, against the real sites.
// node tests/app.cjs <native folder of the app> <extension.json> <sub|dub> <AniList id>:<episode> ...
// The app folder is only read.
const path=require('node:path'),fs=require('node:fs'),Module=require('node:module'),{fileURLToPath,pathToFileURL}=require('node:url')
const [app,file,mode,...shows]=process.argv.slice(2),dub=mode==='dub'
// The core is TypeScript without file endings, Node only needs to be told where things are.
Module.registerHooks({
 resolve(name,context,next){
  const base=name.startsWith('@/')?path.join(app,'src',name.slice(2)):/^\.\.?\//.test(name)&&context.parentURL?.endsWith('.ts')?path.join(path.dirname(fileURLToPath(context.parentURL)),name):''
  const file=base&&[base+'.ts',path.join(base,'index.ts')].find(x=>fs.existsSync(x))
  return file?{url:pathToFileURL(file).href,format:'module',shortCircuit:true}:next(name,context)
 },
 load(url,context,next){
  if(!url.endsWith('.ts')){return next(url,context)}
  return {format:'module',source:Module.stripTypeScriptTypes(fs.readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true}
 }
})
async function core(){
 const load=name=>import(pathToFileURL(path.join(app,'src/core/extensions',name)).href)
 return {...await load('manage/loader.ts'),...await load('sandbox/node-engine.ts')}
}
async function anime(ids){
 const res=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'query($ids:[Int]){Page{media(id_in:$ids){id idMal status format episodes synonyms isAdult title{english romaji} startDate{year month day}}}}',variables:{ids}})})
 return new Map((await res.json()).data.Page.media.map(m=>[m.id,m]))
}
const wait=seconds=>new Promise(done=>setTimeout(done,seconds*1000))
async function main(){
 const {ExtensionLoader,nodeSandboxEngine,DEFAULT_EXTENSION_MEMORY_MB}=await core(),manifest=JSON.parse(fs.readFileSync(file,'utf8'))
 const preferences=Object.fromEntries(manifest.userConfig.fields.map(({name,default:value})=>[name,String(value??'')]))
 const media=await anime(shows.map(x=>+x.split(':')[0]))
 for(const [index,show] of shows.entries()){
  if(index){await wait(15)}
  const [id,number]=show.split(':').map(Number),m=media.get(id);let requests=0,open=0,most=0
  const place={engine:async()=>nodeSandboxEngine,log:()=>{},fetch:async(...args)=>{requests++;most=Math.max(most,++open);try{return await fetch(...args)}finally{open--}}}
  const loader=new ExtensionLoader(place,async()=>({memoryMb:DEFAULT_EXTENSION_MEMORY_MB,idleSeconds:120})),call=(...args)=>loader.call(manifest,preferences,...args)
  const marks=[],timed=async job=>{const start=Date.now();try{return await job()}finally{marks.push(((Date.now()-start)/1000).toFixed(1))}}
  console.log(`\n== ${m.title.english||m.title.romaji} ${id} F${number} ${mode}, ${manifest.version} ${path.basename(file)}`)
  try{
   const {episodeServers}=await call('getSettings')
   const input={media:{id,idMal:m.idMal,status:m.status,format:m.format,englishTitle:m.title.english,romajiTitle:m.title.romaji,episodeCount:m.episodes,synonyms:m.synonyms,isAdult:m.isAdult,startDate:m.startDate},query:m.title.romaji,dub,year:m.startDate.year}
   const [found]=await timed(()=>call('search',input)),list=await timed(()=>call('findEpisodes',found.id)),episode=list.find(x=>x.number===number)
   if(!episode){throw Error('episode missing, '+list.length+' found')}
   const answers=await timed(()=>Promise.allSettled(episodeServers.map(server=>call('findEpisodeServer',episode,server))))
   const got=answers.flatMap(x=>x.status==='fulfilled'?x.value:[])
   console.log(`search ${marks[0]} s, episodes ${marks[1]} s, stream ${marks[2]} s | ${requests} requests, at most ${most} at once | names asked: ${episodeServers.length}, answered: ${answers.filter(x=>x.status==='fulfilled').length}`)
   if(!got.length){console.log('ERROR',answers[0].reason?.message)}
   for(const {server,headers,videoSources:[video]} of got){
    const text=await fetch(video.url.split('#')[0],{headers:{...headers,Range:'bytes=0-65535'},signal:AbortSignal.timeout(15_000)}).then(async res=>video.type==='m3u8'?res.text():(void res.body?.cancel(),'HTTP '+res.status)).catch(error=>'ERROR '+error.message)
    const voices=[...text.matchAll(/#EXT-X-MEDIA:.*TYPE=AUDIO.*/g)].map(([line])=>(line.match(/NAME="([^"]*)"/)?.[1]||'?')+'/'+(line.match(/LANGUAGE="([^"]*)"/)?.[1]||'-'))
    console.log(`  ${server} | ${video.quality} | ${video.label} | ${video.type} ${text.startsWith('#EXTM3U')?'ok':text.slice(0,40).replace(/\s+/g,' ')} | subtitles ${video.subtitles?.length||0}${voices.length>1?' | tracks: '+[...new Set(voices)].join(', '):''}`)
   }
  }catch(error){console.log('ERROR',error.message,marks.join(' / '))}
  await loader.closeAll()
 }
}
main()
