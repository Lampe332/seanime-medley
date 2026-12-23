const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const code=fs.readFileSync(__dirname+'/../src/providers/animex.js','utf8')
function make(answer){
 const box=vm.createContext({browserAgent:'test',fetch:async address=>{const value=answer(address);return {ok:typeof value!=='number',status:typeof value==='number'?value:200,json:async()=>value}}})
 vm.runInContext(code+'\nglobalThis.site1=new Provider()',box)
 return box.site1
}
const copy=value=>JSON.parse(JSON.stringify(value)),media={id:7,romajiTitle:'Titel',episodeCount:2}
// Flat page data: 0 show, 1 id, 2 AniList number, 3 servers, 4 sub list, 5 dub list, 6 server, 7 its name.
const page=(anilist,server='nero',dub=[6])=>({nodes:[null,{data:[{id:1,anilistId:2,servers:3},'titel-abc',anilist,{subProviders:4,dubProviders:5},[6],dub,{id:7},server]}]})
test('Hit only with the same AniList number and the open server',async()=>{
 const find=async(value,dub=true)=>copy(await make(()=>value).search({dub,media}))
 assert.deepEqual(await find(page(7)),[{id:'titel-abc/dub/2',title:'Titel',subOrDub:'dub'}])
 assert.deepEqual(await find(page(8)),[])
 assert.deepEqual(await find(page(7,'yuki')),[])
 assert.deepEqual(await find(page(7,'nero',[])),[])
 assert.equal((await find(page(7,'nero',[]),false))[0].subOrDub,'sub')
 assert.deepEqual(await find(404),[])
 await assert.rejects(find(429),/HTTP 429/)
})
test('Player page down: the page of the show and the server list help out',async()=>{
 const site=make(address=>address.includes('plyr.')?522:address.includes('/servers?')?{subProviders:[],dubProviders:[{id:'nero'}]}:page(7))
 assert.equal((await site.search({dub:true,media}))[0].id,'titel-abc/dub/2')
 assert.equal((await site.search({dub:false,media})).length,0)
 assert.equal((await site.search({dub:true,media:{...media,id:9}})).length,0)
})
test('Episodes follow the version and stop at the length of the show',async()=>{
 const site=make(()=>[1,2,3].map(number=>({number,hasSub:true,hasDub:number===1})))
 assert.deepEqual(copy(await site.findEpisodes('a/dub/2')),[{number:1,id:'a/dub/1'}])
 assert.equal((await site.findEpisodes('a/sub/2')).length,2)
 assert.equal((await site.findEpisodes('a/sub/-1')).length,3)
})
test('Stream asks for the right version and drops thumbnails',async()=>{
 let asked
 const site=make(address=>{asked=address;return {headers:{Referer:'https://animex.one/'},sources:[{url:'https://h/x.txt',type:'application/vnd.apple.mpegurl'}],tracks:[{url:'https://h/thumbnails.vtt',label:'',kind:'thumbnails'},{url:'https://h/en.vtt',label:'English',kind:'captions'}]}})
 const got=copy(await site.findEpisodeServer({id:'a/dub/1'},'Test'))
 assert.match(asked,/epNum=1&type=dub&providerId=nero$/)
 assert.deepEqual(got.videoSources[0].subtitles.map(track=>track.language),['English'])
 assert.equal(got.videoSources[0].type,'m3u8')
 await assert.rejects(make(()=>({sources:[]})).findEpisodeServer({id:'a/sub/1'},'Test'),/no open video/)
})
