'use strict'
// Medley Player 2 gets every language and its resolutions in one list, nobody else does.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm')
const {payload}=require('../klangspur.json')
function menu(items,addon,proxy='http:/api/v1/proxy'){
 const kept=new Map(),box=vm.createContext({URL,console,$sleep(){},$store:{get:k=>kept.get(k),set:(k,v)=>kept.set(k,v)},fetch:(async()=>({})).bind(null),$getUserPreference:name=>({audio:'de',audio2:'en',audio3:'ja',subs:'de'})[name]})
 vm.runInContext(payload,box)
 box.items=items;box.addon=addon;box.proxy=proxy
 return JSON.parse(vm.runInContext('JSON.stringify(voiceMenu({dub:true},items[0],new Map(items.map(x=>[voiceName(x),x])),[],"Japanese",proxy,addon))',box))
}
const variant=(h,w)=>({line:`#EXT-X-STREAM-INF:BANDWIDTH=${w},RESOLUTION=${h*2}x${h}`,url:`https://v.example/${h}-${w}.m3u8`,width:w,group:undefined})
const item=(k,voice,height,variants,more={})=>({k,voice,want:voice,languages:[],order:[],height,headers:{Referer:'https://r.example/'},timing:null,tracks:[],
 parts:variants&&{tracks:[],subtitles:[],variants},videoSources:[{url:`https://v.example/${k}.m3u8`,type:'m3u8',quality:'x',label:'x',subtitles:[{id:'0',url:'https://s.example/de.vtt',language:'German'}]}],...more})
const text=url=>decodeURIComponent(url.split(',').slice(1).join(','))

test('each language comes with its resolutions, largest first',()=>{
 const list=menu([item(34,'de',1080,[variant(480,1),variant(1080,5),variant(1080,9)]),item(36,'en',720,null)],true)
 assert.deepEqual(list.map(x=>x.server),['Languages: in the player','Languages: in the player'])
 assert.deepEqual(list[0].videoSources.map(x=>[x.quality,x.label]),[['German','AniWorld · 1080p'],['German · 1080','1080p'],['German · 480','480p']])
 const [all,full,small]=list[0].videoSources.map(x=>text(x.url))
 assert.equal(all.match(/STREAM-INF/g).length,3);assert.match(full,/1080-9/);assert.doesNotMatch(full,/480-1|1080-5/);assert.match(small,/480-1/)
 // Seanime sends addresses of a data: playlist without headers, so each one names the proxy itself.
 assert.deepEqual(list[0].headers,{});assert.match(full,/http:\/api\/v1\/proxy\?url=/);assert.match(list[0].videoSources[1].subtitles[0].url,/^http:\/\/127\.0\.0\.1:43211\/api\/v1\/proxy\?url=/)
 assert.deepEqual(list[1].videoSources.map(x=>[x.quality,x.label]),[['English','Anikoto · 720p'],['English · 720','720p']])
 assert.equal(new Set(list.flatMap(x=>x.videoSources.map(y=>y.url))).size,5)
})
test('a single language still fills both menus',()=>{
 const [only,...rest]=menu([item(36,'ja',480,null,{sub:true})],true)
 assert.equal(rest.length,0);assert.equal(only.server,'Languages: in the player')
 assert.deepEqual(only.videoSources.map(x=>x.quality),['Japanese','Japanese · 480'])
})
test('the wanted track of a stream with several is the only one',()=>{
 const tracks=[{code:'ja',name:'Japanese',url:'https://v.example/ja.m3u8'},{code:'de',name:'Deutsch',url:'https://v.example/de.m3u8'}]
 const [german]=menu([item(57,'de',1080,[variant(1080,9),variant(720,5)],{languages:['ja','de'],order:['ja','de'],parts:{tracks,subtitles:[],variants:[variant(1080,9),variant(720,5)]}})],true)
 const lists=german.videoSources.map(x=>text(x.url))
 assert.equal(lists.length,3)
 for(const list of lists){assert.match(list,/NAME="German",DEFAULT=YES/);assert.match(list,/de\.m3u8/);assert.doesNotMatch(list,/ja\.m3u8/)}
})
test('without a way through Seanime the plain address stays',()=>{
 const [german]=menu([item(34,'de',1080,[variant(1080,9),variant(480,1)])],true,'')
 assert.deepEqual(german.headers,{Referer:'https://r.example/'});assert.deepEqual(german.videoSources.map(x=>x.quality),['German','German · 1080'])
})
test('without Medley Player nothing changes',()=>{
 const list=menu([item(34,'de',1080,[variant(1080,9),variant(480,1)]),item(36,'en',720,null)],false)
 assert.deepEqual(list.map(x=>x.videoSources.length),[1,1])
})
