'use strict'
// A stalled line must not hold an episode for a minute.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm')
const {payload}=require('../klangspur.json')
async function start(dub,first,others,limit=0.3){
 const kept=new Map(),box=vm.createContext({URL,Date,console,setTimeout,$sleep(){},$store:{get:k=>kept.get(k),set:(k,v)=>kept.set(k,v)},fetch:(async()=>({})).bind(null),$getUserPreference:name=>({audio:dub?'de':'ja',audio2:dub?'en':'de',audio3:dub?'ja':'en',subs:'de'})[name]})
 vm.runInContext(payload.replace('const startLimit=9','const startLimit='+limit),box)
 vm.runInContext(`timed=job=>job();originalVoice=async()=>'Japanese';playerProxy=async()=>'';playerAddon=async()=>true;windDown=async()=>{}
 within=(job,s)=>new Promise((ok,no)=>{setTimeout(()=>no(new Error('timeout')),Math.min(s,1)*1000);job.then(ok,no)})
 var never=new Promise(()=>{}),item=(k,voice,sub=false)=>({k,voice,want:voice,sub,languages:[],order:[],height:720,headers:{},tracks:[],timing:null,parts:null,videoSources:[{url:'https://v.example/'+k+'.m3u8',type:'m3u8',subtitles:[]}]})
 subtitled=()=>never
 pickSource=(m,n)=>{${first}}
 otherVoices=()=>{const found=new Map(),jobs=[(async()=>{${others}})()];return {found,more:[],jobs,done:Promise.all(jobs),main:()=>Promise.all(jobs),keep(){}}}`,box)
 const began=Date.now(),m=[1,'Test','',12,2020,dub,1,false,'TV',[]]
 const answer=await vm.runInContext('new Provider().findEpisodeServer({number:1,id:JSON.stringify(['+JSON.stringify(JSON.stringify(m))+',1])},"Auto")',box)
 return {names:answer.videoSources.map(x=>x.quality),took:(Date.now()-began)/1000}
}
test('A first choice that never comes is replaced by what is there',async()=>{
 const {names,took}=await start(true,'return never',"found.set('English',item(36,'en'))")
 assert.equal(names[0],'English');assert.ok(took<3,took)
})
test('Its draft is good enough',async()=>{
 const {names}=await start(true,"m.draft=item(34,'de');return never","found.set('English',item(36,'en'))");assert.equal(names[0],'German')
})
test('Sub mode does not start in German because of that',async()=>{
 const {names}=await start(false,'return never',"found.set('German',item(34,'de'));found.set('Japanese',item(57,'ja',true))");assert.equal(names[0],'Japanese')
})
test('With nothing at all it waits for the first one',async()=>{
 const {names}=await start(true,"return new Promise(ok=>setTimeout(()=>ok(item(34,'de')),900))",'return never');assert.equal(names[0],'German')
})
