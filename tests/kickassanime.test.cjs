const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const code=fs.readFileSync(__dirname+'/../src/providers/kickassanime.js','utf8')
const json=value=>({ok:true,status:200,json:async()=>value,text:async()=>String(value)})
function make(answer){
 const calls=[],box=vm.createContext({browserAgent:'test',fetch:async(address,options={})=>{
  calls.push(address);const value=answer(address,options)
  return value===undefined?{ok:false,status:404,text:async()=>'',json:async()=>({})}:json(value)
 }})
 vm.runInContext(code+'\nglobalThis.site1=new Provider()',box)
 return {site:box.site1,calls}
}
const copy=value=>JSON.parse(JSON.stringify(value))
const entry=(slug,title,title_en,type,year,episode_count,locales=['ja-JP','en-US'])=>({slug,title,title_en,type,year,episode_count,locales})
const media=(romajiTitle,englishTitle,year,episodeCount,format='TV',status='FINISHED')=>({id:1,romajiTitle,englishTitle,startDate:{year},episodeCount,format,status,synonyms:[]})
const search=(result,show,options={})=>make(()=>({result})).site.search({query:show.romajiTitle,media:show,dub:false,audio:'ja',...options})

const yaiba=[
 entry('tv','Kimetsu no Yaiba','Demon Slayer','tv',2019,26),
 entry('film','Kimetsu no Yaiba Movie: Mugen Ressha-hen','Demon Slayer - The Movie: Mugen Train','movie',2020,1),
 entry('arc','Kimetsu no Yaiba: Mugen Ressha-hen','Demon Slayer Mugen Train Arc','tv',2021,7),
 entry('ent','Kimetsu no Yaiba: Yuukaku-hen','Demon Slayer Entertainment District Arc','tv',2022,11)]
test('Film, arc and season are told apart',async()=>{
 const find=async show=>copy(await search(yaiba,show)).map(hit=>hit.id)
 assert.deepEqual(await find(media('Kimetsu no Yaiba','Demon Slayer: Kimetsu no Yaiba',2019,26)),['tv/ja-JP/26/exact//'])
 assert.deepEqual(await find(media('Kimetsu no Yaiba: Mugen Ressha-hen','Demon Slayer -Kimetsu no Yaiba- The Movie: Mugen Train',2020,1,'MOVIE')),['film/ja-JP/1/exact//'])
 assert.deepEqual(await find(media('Kimetsu no Yaiba: Mugen Ressha-hen','X',2021,7)),['arc/ja-JP/7/exact//'])
 assert.deepEqual(await find(media('Kimetsu no Yaiba: Yuukaku-hen','X',2021,11)),['ent/ja-JP/11/exact//'])
})
test('Wrong year, wrong length and a doubled entry give no hit',async()=>{
 const show=media('Hunter x Hunter','Hunter x Hunter',1999,62)
 assert.equal((await search([entry('new','Hunter x Hunter (2011)',null,'tv',2011,148)],show)).length,0)
 assert.equal((await search([entry('a','Hunter x Hunter',null,'tv',1999,148)],show)).length,0)
 const same=entry('a','Hunter x Hunter',null,'tv',1999,62)
 assert.equal((await search([same,{...same,slug:'b'}],show)).length,0)
 assert.equal((await search([{...same,locales:[]}],show)).length,0)
})
test('Version in brackets and spelled out season count as the same title',async()=>{
 assert.equal((await search([entry('t','Tokyo Revengers: Santen Sensou-hen (Uncensored)',null,'tv',2026,0)],media('Tokyo Revengers: Santen Sensou-hen','x',2026,13)))[0].title,'Tokyo Revengers: Santen Sensou-hen')
 assert.equal((await search([entry('t','Ao no Hako 2nd Season',null,'tv',2026,0)],media('Ao no Hako Season 2','x',2026,12))).length,1)
})
test('Dub takes the wanted language, then English, never Japanese',async()=>{
 const show=media('A','B',2020,12),pick=async(locales,audio)=>copy(await search([entry('a','A','B','tv',2020,12,locales)],show,{dub:true,audio})).map(hit=>hit.id.split('/')[1]+hit.subOrDub)
 assert.deepEqual(await pick(['ja-JP','en-US','es-419'],'es'),['es-419dub'])
 assert.deepEqual(await pick(['ja-JP','en-US'],'de'),['en-USdub'])
 assert.deepEqual(await pick(['ja-JP'],'en'),[])
 assert.deepEqual(await pick(['ja-JP'],'ja'),[])
})
test('Last search round also asks for the start of the title',async()=>{
 const asked=[],{site}=make((address,options)=>{const {query}=JSON.parse(options.body);asked.push(query);return {result:query==='Kimetsu no Yaiba'?yaiba:[]}})
 const show=media('Kimetsu no Yaiba: Mugen Ressha-hen','Demon Slayer: Mugen Train',2020,1,'MOVIE')
 assert.equal((await site.search({query:show.romajiTitle,media:show})).length,0)
 assert.equal(asked.length,1)
 assert.equal((await site.search({query:show.englishTitle,media:show})).length,1)
})
const ep=(n,slug='s'+n)=>({episode_number:n,episode_string:String(n).padStart(2,'0'),slug})
const list=async(result,count)=>copy(await make(()=>({current_page:1,pages:[{number:1}],result})).site.findEpisodes('show/en-US/'+count))
test('Episodes: film from 0, continued count, specials and doubles',async()=>{
 assert.deepEqual(await list([ep(0)],1),[{number:1,id:'show/en-US/00/s0/'}])
 assert.deepEqual((await list([ep(25),ep(26)],2)).map(e=>e.number),[1,2])
 assert.deepEqual((await list([ep(0),ep(1),ep(2),ep(2,'again'),ep(1.5)],2)).map(e=>e.number),[1,2])
})
test('Long list loads all pages',async()=>{
 const {site,calls}=make(address=>{const page=Number(/page=(\d+)/.exec(address)?.[1]||1);return {current_page:1,pages:[1,2,3].map(number=>({number})),result:[ep(page*2-1),ep(page*2)]}})
 assert.deepEqual(copy(await site.findEpisodes('show/ja-JP/-1')).map(e=>e.number),[1,2,3,4,5,6])
 assert.equal(calls.length,3)
})
const page=(manifest,tracks=[])=>`<astro-island uid="1" props="${JSON.stringify({manifest:[0,manifest],subtitles:[1,tracks.map(([name,src])=>[0,{name:[0,name],src:[0,src]}])]}).replaceAll('"','&quot;')}">`
const vid={name:'VidStreaming',src:'https://player/vid'},cat={name:'CatStream',src:'https://player/cat'},bird={name:'BirdStream',src:'https://player/bird'}
test('Player page gives stream, headers and every subtitle',async()=>{
 const {site}=make(address=>address.includes('/episode/')?{servers:[bird,vid]}:page('//hls/a.m3u8',[['English','https:///subs/a.srt'],['ภาษาไทย','https://subs/b.vtt']]))
 const got=copy(await site.findEpisodeServer({id:'show/ja-JP/01/s1'},'Test')),[video]=got.videoSources
 assert.deepEqual(got.headers,{Referer:'https://krussdomi.com/',Origin:'https://krussdomi.com'})
 assert.equal(video.url,'https://hls/a.m3u8')
 assert.deepEqual(video.subtitles.map(t=>[t.language,t.url]),[['English','https://subs/a.srt'],['ภาษาไทย','https://subs/b.vtt']])
})
test('Dead VidStreaming moves on to CatStream',async()=>{
 const {site}=make(address=>address.includes('/episode/')?{servers:[cat,vid]}:address.endsWith('/vid')?page('https://hls/dead.m3u8'):address.endsWith('/cat')?page('https://hls/cat.m3u8'):undefined)
 assert.equal((await site.findEpisodeServer({id:'show/ja-JP/01/s1'},'Test')).videoSources[0].url,'https://hls/cat.m3u8')
})
const audio=(...codes)=>'#EXTM3U\n'+codes.map(code=>'#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="x",LANGUAGE="'+code+'",URI="x"').join('\n')
const dubbed=(tracks,englishServers)=>make(address=>address.includes('lang=en-US')?{result:[ep(1,'eng')]}:address.includes('lang=ja-JP')?{result:[ep(1,'jpn')]}
 :address.endsWith('ep-01-eng')?{servers:englishServers}:address.endsWith('ep-01-jpn')?{servers:[vid]}:address.includes('/episode/')?{servers:[]}:address.includes('hls')?tracks:page('https://hls/a.m3u8')).site
test('Empty dub entry falls back to English, then to a Japanese entry with a proven dub track',async()=>{
 const ask=(id,...rest)=>dubbed(...rest).findEpisodeServer({id},'Test')
 assert.equal((await ask('show/es-ES/01/spa/es','',[vid])).videoSources.length,1)
 assert.equal((await ask('show/en-US/01/eng/en',audio('jpn','eng'),[])).videoSources.length,1)
 await assert.rejects(ask('show/en-US/01/eng/en',audio('jpn'),[]),/no video/)
 await assert.rejects(ask('show/en-US/01/eng/en','#EXTM3U',[]),/no video/)
 await assert.rejects(ask('show/ja-JP/01/jpn/en',audio('jpn'),[vid]),/no video/)
 assert.equal((await ask('show/ja-JP/01/jpn/de',audio('jpn','ger'),[])).videoSources.length,1)
 assert.equal((await ask('show/ja-JP/01/jpn/','',[])).videoSources.length,1)
})
test('Short dub list is filled up, extras behind the known length are dropped',async()=>{
 const site=make(address=>({current_page:1,pages:[{number:1}],result:address.includes('en-US')?[ep(1,'eng')]:[ep(1),ep(2),ep(3)]})).site
 assert.deepEqual(copy(await site.findEpisodes('show/en-US/2/exact/en/fill')).map(e=>e.id),['show/en-US/01/eng/en','show/ja-JP/02/s2/en'])
 assert.equal((await site.findEpisodes('show/en-US/2/exact/en/')).length,1)
 assert.equal((await site.findEpisodes('show/ja-JP/2///')).length,3)
})

test('A long list needs one request, the page of an episode is opened to play it',async()=>{
 const {site,calls}=make(address=>{const n=Number(/ep=(\d+)/.exec(address)?.[1]||1),page=n>2?2:1;return {current_page:page,pages:[{number:1,eps:[1,2]},{number:2,eps:[3,4,4.5]}],result:page>1?[ep(3),ep(4)]:[ep(1),ep(2)]}})
 const list=copy(await site.findEpisodes('show/en-US/4'))
 assert.deepEqual(list.map(x=>x.number),[1,2,3,4]);assert.equal(calls.length,1)
 await site.findEpisodeServer(list[3],'VidStreaming').catch(()=>null)
 assert.match(calls[1],/episodes\?ep=4&lang=en-US/);assert.match(calls[2],new RegExp('episode/ep-'+ep(4).episode_string+'-'+ep(4).slug))
})
