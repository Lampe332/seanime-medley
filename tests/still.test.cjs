const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm')
const {payload}=require('../klangspur.json')
// Seanime writes every console line to its log and sends it on. Medley must not produce any.
test('Keine Quelle schreibt etwas in die Konsole',async()=>{
 let lines=0
 const count=()=>{lines++},site=body=>({ok:!!body,status:body?200:500,url:'https://x.example/',headers:{},text:async()=>body,json:async()=>{try{return JSON.parse(body)}catch{return {}}}})
 const box=vm.createContext({URL,URLSearchParams,setTimeout,clearTimeout,console:{log:count,info:count,warn:count,error:count,debug:count},fetch:async()=>site(''),LoadDoc:()=>{throw Error('no page')}})
 vm.runInContext(payload,box,{timeout:2000})
 box.site=site
 const asked=await vm.runInContext(`(async()=>{
  let asked=0
  const media={id:21,idMal:21,romajiTitle:'ONE PIECE',englishTitle:'ONE PIECE',synonyms:[],startDate:{year:1999},episodeCount:0,status:'RELEASING',format:'TV'}
  for(const body of ['','{}','<html></html>','{"data":[],"results":[]}']){
   fetch=async()=>site(body)
   for(const k of Object.keys(sources)){
    const a=new sources[k](),calls=[
     ()=>a.search({query:'ONE PIECE',dub:true,audio:'de',year:1999,media}),()=>a.findEpisodes('one-piece'),()=>a.findEpisodes('["one-piece",["saison-1"],true]'),
     ()=>a.findEpisodeServer({id:'one-piece/1',number:1,url:'https://x.example/1'},'HLS')]
    for(const call of calls){asked++;try{await call()}catch{}}
   }
  }
  return asked
 })()`,box)
 assert.ok(asked>600)
 assert.equal(lines,0)
})
