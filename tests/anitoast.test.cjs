// Offline tests for the AnimeToast adapter: node --test neu/anitoast.test.cjs
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'../src/providers/anitoast.js'),'utf8'),site='https://www.animetoast.cc/'
function load(pages,ajax=()=>({success:false})){
 const calls=[]
 const openPage=async url=>{calls.push(url);const key=url.includes('/wp-json/')?'search':url.replace(site,'');if(!(key in pages)){throw new Error('HTTP 404 '+key)}return {text:async()=>typeof pages[key]==='string'?pages[key]:JSON.stringify(pages[key])}}
 const fetch=async(url,o)=>{calls.push(url);return {ok:true,text:async()=>JSON.stringify(ajax(Object.fromEntries(new URLSearchParams(o.body))))}}
 const openHost=async link=>{if(link.includes('dead')){throw new Error('dead')}return {headers:{},videoSources:[{url:link,type:'m3u8'}]}}
 const hostKind=link=>/voe\.sx/.test(link)?'voe':/vidmoly/.test(link)?'vidmoly':/mp4upload/.test(link)?'mp4upload':''
 const made=new Function('fetch','openPage','openHost','hostKind','browserAgent',source+'\nreturn {Provider,parse,label}')(fetch,openPage,openHost,hostKind,'test')
 return {...made,calls,provider:new made.Provider()}
}
const post=(slug,title,...categories)=>({slug,title:{rendered:title},categories})
const html=({year=2020,start='Winter',names=['X'],tabs=[],current,to,extra=''})=>`<p><strong>Season Start:</strong> ${start} ${year}</p>\n<p>${names.join('<br />\n')}</p>`
 +tabs.map(([name],i)=>`<a data-toggle="tab" href="#multi_link_tab${i}">${name}</a>`).join('')
 +tabs.map(([,links],i)=>`<div id="multi_link_tab${i}" class="tab-pane">`+links.map(([k,text])=>`<a class="multilink-btn btn ${k===current?'current-link':''}" href="${site}x/?link=${k}"><i class="fa fa-play"></i> ${text} </a>`).join('')+'</div>').join('')
 +(to?`<div id="player-embed" > <a href="${to}" target="_blank"></a></div>`:'')+extra
const run=(from,to,at=0)=>Array.from({length:to-from+1},(_,i)=>[at+i,'Ep. '+(from+i)])
const media=(o={})=>({id:1,romajiTitle:'Kage no Uta',englishTitle:'Shadow Song',synonyms:[],episodeCount:3,format:'TV',status:'FINISHED',...o})
const seek=(p,m,dub=true,year=2020,query=m.romajiTitle)=>p.search({query,dub,media:m,year})

test('season names are read alike',()=>{
 const {parse}=load({}),of=x=>{const {base,season,part}=parse(x);return [base,season,part].join()}
 for(const x of ['Overlord III','Overlord 3rd Season','Overlord Season 3','Overlord S3','Overlord 3','Overlord: Staffel 3','Overlord Third Season']){assert.equal(of(x),'overlord,3,1',x)}
 assert.equal(of('Mushoku Tensei II: Isekai'),'mushokutenseiisekai,2,1')
 assert.equal(of('Re:Zero 2nd Season Part 2'),'rezero,2,2')
 assert.equal(of('HUNTER×HUNTER (2011)'),'hunterxhunter,1,1')
 assert.equal(of('X: The Final Season Part 2'),'xthefinalseason,1,2')
 assert.equal(of('Mob Psycho 100'),'mobpsycho100,1,1')
 assert.notEqual(of('Hagane no Renkinjutsushi'),of('Hagane no Renkinjutsushi: FULLMETAL ALCHEMIST'))
})
test('labels',()=>{
 const {label}=load({})
 assert.deepEqual(label('Ep. 7'),{number:7});assert.deepEqual(label('Ep.1-25'),{first:1,last:25});assert.deepEqual(label('S22:E1086-'),{first:1086,last:0})
 assert.deepEqual(label('Ep.1-12 + OVA'),{first:1,last:12});assert.equal(label('Ep. 1122.5'),null)
})
test('dub and sub never mix',async()=>{
 const both=[post('dub','Kage no Uta Ger Dub',10,11),post('sub','Kage no Uta Ger Sub',1,12),post('odd','Kage no Uta Ger Dub',1,12),post('odd2','Kage no Uta Ger Sub',10,11),post('none','Kage no Uta Ger Sub',1,12,72)]
 const {provider}=load({search:both})
 assert.deepEqual((await seek(provider,media())).map(x=>JSON.parse(x.id).slug),['dub'])
 assert.deepEqual((await seek(provider,media(),false)).map(x=>JSON.parse(x.id).slug),['sub'])
})
test('another season, a film or a sequel is no match',async()=>{
 const {provider}=load({search:[post('s2','Kage no Uta 2nd Season Ger Dub',10,11),post('film','Kage no Uta Movie Ger Dub',10,13),post('next','Kage no Uta: Yoru Ger Dub',10,11)]})
 assert.deepEqual(await seek(provider,media()),[])
 assert.deepEqual((await seek(provider,media({format:'MOVIE'}))).map(x=>JSON.parse(x.id).slug),['film'])
 const later=media({romajiTitle:'Kage no Uta 2nd Season',englishTitle:'Shadow Song Season 2',synonyms:['Kage no Uta']})
 assert.deepEqual((await seek(provider,later)).map(x=>JSON.parse(x.id).slug),['s2'])
})
test('a remake is refused by its year',async()=>{
 const pages={search:[post('a','Kage no Uta Ger Dub',10,11)],'a/':html({year:2009,tabs:[['Voe',run(1,3)]]})},{provider}=load(pages)
 const [hit]=await seek(provider,media())
 await assert.rejects(provider.findEpisodes(hit.id),/another year/)
})
test('a third name needs proof on the page',async()=>{
 const pages={search:[post('a','Das Lied der Schatten Ger Dub',10,11)],'a/':html({names:['Kage no Uta','影の歌 Shadow Song'],tabs:[['Voe',run(1,3)]]})},{provider}=load(pages)
 assert.deepEqual(await seek(provider,media()),[])
 const [hit]=await seek(provider,media(),true,2020,'Shadow Song')
 assert.equal((await provider.findEpisodes(hit.id)).length,3)
 pages['a/']=html({names:['Hikari no Uta','影 Shadow Song'],tabs:[['Voe',run(1,3)]]})
 await assert.rejects(provider.findEpisodes(hit.id),/another title/)
})
test('closed hosts are left out and VOE comes first',async()=>{
 const pages={search:[post('a','Kage no Uta Ger Dub',10,11)],'a/':html({tabs:[['PlayN',run(1,3)],['Mp4Upload',run(1,3,3)],['Voe',run(1,2,6)]]}),
  'a/?link=6':html({tabs:[['Voe',run(1,2,6)]],current:6,to:'https://voe.sx/dead'}),'a/?link=3':html({tabs:[['Mp4Upload',run(1,3,3)]],current:3,to:'https://www.mp4upload.com/embed-abc.html'})},{provider,calls}=load(pages)
 const [hit]=await seek(provider,media()),list=await provider.findEpisodes(hit.id)
 assert.deepEqual(list.map(x=>x.number),[1,2,3]);assert.equal(calls.length,2)
 assert.deepEqual(JSON.parse(list[0].id).ways.map(x=>x.link),[6,3])
 const found=await provider.findEpisodeServer(list[0],'voe')
 assert.match(found.videoSources[0].url,/mp4upload/);assert.equal(found.server,'voe')
 pages['a/']=html({tabs:[['PlayN',run(1,3)],['FMoon',run(1,3,3)]]})
 await assert.rejects(provider.findEpisodes(hit.id),/no open video host/)
})
test('a joined list is opened and each episode is checked',async()=>{
 const pages={search:[post('a','Kage no Uta Ger Dub',10,11)],'a/':html({tabs:[['Voe',[[0,'Ep.1-3']]]]}),'a/?link=0':html({to:site+'500-2/?link=10'}),
  '500-2/?link=12':html({tabs:[['Voe',run(1,3,10)]],current:12,to:'https://voe.sx/three'}),'500-2/?link=11':html({tabs:[['Voe',run(4,6,10)]],current:11,to:'https://voe.sx/wrong'})},{provider,calls}=load(pages)
 const [hit]=await seek(provider,media()),list=await provider.findEpisodes(hit.id)
 assert.equal(list.length,3);assert.equal(calls.length,3)
 assert.equal((await provider.findEpisodeServer(list[2],'voe')).videoSources[0].url,'https://voe.sx/three')
 await assert.rejects(provider.findEpisodeServer(list[1],'voe'),/No open video host/)
})
test('two parts in one post are cut by the season numbers',async()=>{
 const zip=(season,from,count)=>({episodes:Object.fromEntries(Array.from({length:count},(_,i)=>[i+1,{seasonNumber:season,episodeNumber:from+i}]))}),key='https://api.ani.zip/mappings?anilist_id=1'
 const pages={search:[post('a','Kage no Uta Season 3 Ger Dub',10,11)],'a/':html({tabs:[['Voe',run(1,5)]]}),[key]:zip(3,4,2)},{provider}=load(pages)
 const [hit]=await seek(provider,media({romajiTitle:'Kage no Uta Season 3 Part 2',englishTitle:'',episodeCount:2}))
 const list=await provider.findEpisodes(hit.id)
 assert.deepEqual(list.map(x=>[x.number,JSON.parse(x.id).ways[0].link]),[[1,3],[2,4]])
 pages[key]=zip(4,4,2);await assert.rejects(provider.findEpisodes(hit.id),/differently/)
 pages[key]=zip(3,1,2);await assert.rejects(provider.findEpisodes(hit.id),/only the first part/)
})
test('long shows: joined lists wait for the click, the newest one is measured',async()=>{
 const pages={search:[post('a','Kage no Uta',10,11)],'a/':html({tabs:[['Voe',[[0,'S01:E01-3'],[1,'S02:E4-']]]]}),'a/?link=1':html({to:site+'9-2/?link=0'}),'9-2/?link=0':html({tabs:[['Voe',run(1,2)]]}),
  '9-2/?link=1':html({tabs:[['Voe',run(1,2)]],current:1,to:'https://voe.sx/five'})},{provider}=load(pages)
 const [hit]=await seek(provider,media({episodeCount:-1,status:'RELEASING'})),list=await provider.findEpisodes(hit.id)
 assert.deepEqual(list.map(x=>x.number),[1,2,3,4,5])
 assert.equal((await provider.findEpisodeServer(list[4],'voe')).videoSources[0].url,'https://voe.sx/five')
})
test('boxed player: list, episode and a new key',async()=>{
 const box=nonce=>html({extra:`<div class="simple-iframe-player" data-title="Kage no Uta Dub S1"><option value="1">1</option><option value="2">2</option></div><script>var iframe_loader = {"ajax_url":"x","nonce":"${nonce}"};</script>`})
 const pages={search:[post('a','Kage no Uta Ger Dub',10,11)],'a/':box('old')};let valid='old'
 const {provider}=load(pages,q=>q.nonce!==valid?{success:false}:q.episode?{success:true,data:{url:'https://voe.sx/e/n'+q.episode,episode:Number(q.episode)}}:{success:true,data:{episodes:[1,2,3].map(number=>({number}))}})
 const [hit]=await seek(provider,media()),list=await provider.findEpisodes(hit.id)
 assert.equal(list.length,3)
 valid='new';pages['a/']=box('new')
 assert.equal((await provider.findEpisodeServer(list[1],'voe')).videoSources[0].url,'https://voe.sx/e/n2')
 await assert.rejects(provider.findEpisodes(JSON.stringify({...JSON.parse(hit.id),dub:false})),/no open video host/)
})
test('the year keeps a sequel with the same name apart',async()=>{
 const tabs=[['Voe',run(1,3)]],pages={search:[post('one','Kage no Uta Ger Dub',10,11),post('two','Kage no Uta 2nd Season Ger Dub',10,11)],'one/':html({year:2019,start:'Winter',tabs}),'two/':html({year:2020,start:'Frühling',tabs})},{provider}=load(pages)
 const hits=await seek(provider,media({romajiTitle:'Kage no Uta?',synonyms:['Shadow Song Season 2']}))
 assert.deepEqual(hits.map(x=>[JSON.parse(x.id).slug,JSON.parse(x.id).rank]),[['one',3],['two',2]])
 await assert.rejects(provider.findEpisodes(hits[0].id),/another year/)
 assert.equal((await provider.findEpisodes(hits[1].id)).length,3)
 const late=(await seek(provider,media(),true,2018))[0].id
 assert.equal((await provider.findEpisodes(late)).length,3)
 pages['one/']=html({year:2019,start:'Herbst',tabs});await assert.rejects(provider.findEpisodes(late),/another year/)
})
test('a short link counts only while its first video opens',async()=>{
 const short='https://fs.d-ld.net/abc1',goal=to=>html({to})+`<a class="multilink-btn btn current-link" href="${site}7-2/?link=4">`
 const pages={search:[post('a','Kage no Uta Ger Dub',10,11)],'a/':html({tabs:[['Voe',[[0,'Ep.1-3 + OVA']]]]}),'a/?link=0':html({to:short}),[short]:goal('https://voe.sx/one'),
  '7-2/?link=5':html({tabs:[['Voe',run(1,3,4)]],current:5,to:'https://voe.sx/two'})},{provider}=load(pages)
 const [hit]=await seek(provider,media()),list=await provider.findEpisodes(hit.id)
 assert.equal((await provider.findEpisodeServer(list[1],'voe')).videoSources[0].url,'https://voe.sx/two')
 pages[short]=goal('https://voe.sx/dead');await assert.rejects(provider.findEpisodes(hit.id),/no open video host/)
})
