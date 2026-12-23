// Japanese audio with Chinese subtitles burned in, and Mandarin dub, from public JSON catalogues. Own adapter.
// The catalogues only know Chinese names. bangumi-data (public, CC BY) translates the Japanese title.
const sites=['cj.rycjapi.com','cj.lziapi.com','bfzyapi.com']
const mandarin=/国语|普通话|中配|中文配音/,cantonese=/粤语/

async function json(url,options){
 const res=await fetch(url,{timeout:7,...options})
 if(!res.ok){throw new Error('HTTP '+res.status+' '+url.split('/')[2])}
 return res.json()
}
function norm(text){
 return String(text||'').normalize('NFKC').toLowerCase().replace(/&#0?39;/g,'').replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]/g,'')
}
// "3rd Season", "Season 3", "第3期" only differ in spelling.
function stem(text){
 return norm(String(text||'').normalize('NFKC').replace(/season\s*\d+|\d+(?:st|nd|rd|th) season|第\s*\d+\s*(?:期|シリーズ)/ig,''))
}
function chinese(text,media){
 let name=norm(text).replace(/の/g,'之').replace(/编/g,'篇')
 name=name.replace(/第(\d)(?=季|期)/g,(_,n)=>'第'+'零一二三四五六七八九'[n]).replace(/期$/,'季').replace(/第一季/,'')
 name=name.replace(/剧场版|电影版|动画版|tv版|国语版?|普通话版?|日语版?|中配版?|中文配音版?|合集|动漫$/g,'')
 for(const title of [media.romajiTitle,media.englishTitle]){
  const latin=norm(title)
  if(latin&&name!==latin){name=name.replace(latin,'')}
 }
 return name.replace(String(media.startDate?.year),'')
}
async function chineseNames(media){
 const names=(media.synonyms||[]).filter(x=>/[\u4e00-\u9fff]/.test(x)&&!/[\u3040-\u30ff]/.test(x))
 try{
  const query='query($i:Int){Media(id:$i){title{native} startDate{year month day}}}'
  const {data}=await json('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables:{i:media.id}})})
  const {title,startDate:start}=data.Media,day=Date.UTC(start.year,start.month-1,start.day||1)
  const months=new Set([-2,0,2].map(d=>new Date(day+d*86_400_000).toISOString().slice(0,7).replace('-','/')))
  const own=new Set([title.native,media.romajiTitle,media.englishTitle].map(norm).filter(Boolean)),base=stem(title.native)
  const load=months=>Promise.all(months.map(m=>json('https://cdn.jsdelivr.net/gh/bangumi-data/bangumi-data@master/data/items/'+m+'.json').catch(()=>[])))
  const collect=lists=>{for(const item of lists.flat()){
   const other=item.titleTranslate||{},theirs=stem(item.title)
   const near=Math.abs(Date.parse(item.begin)-day)<3*86_400_000&&theirs.length>3&&base.startsWith(theirs)
   if(near||[item.title,...(other.en||[])].some(x=>own.has(norm(x)))){names.unshift(...(other['zh-Hans']||[]))}
  }}
  collect(await load([...months]))
  // The two databases sometimes disagree on the first broadcast.
  if(!names.length){collect(await load(Array.from({length:12},(_,i)=>start.year+'/'+String(i+1).padStart(2,'0')).filter(m=>!months.has(m))))}
 }catch(error){if(!names.length){throw error}}
 return names
}
function fits(item,names,dub,media){
 const label=item.vod_name+' '+item.vod_remarks,year=Number(item.vod_year)
 if(!/动漫|动画/.test(item.type_name)||/解说|国产|中国|欧美/.test(item.type_name)||cantonese.test(label+item.vod_lang)){return false}
 // Some entries carry the dub only in their name, the language field still says Japanese.
 if(dub?!mandarin.test(item.vod_name):mandarin.test(label+item.vod_lang)){return false}
 return Math.abs(year-media.startDate.year)<=1&&names.has(chinese(item.vod_name,media))
}
function playlist(item){
 const list=String(item.vod_play_url||'').split('$$$').find(x=>/\.m3u8/.test(x))||''
 return list.split('#').flatMap(part=>{
  const [name,url]=part.split('$')
  if(!/^https:.+\.m3u8/.test(url||'')){return []}
  return [{number:Number(/\d+/.exec(name)?.[0])||1,url:url.trim()}]
 })
}
class Provider{
 async search({dub,media}){
  // Asked once per title spelling, the Chinese names stay the same.
  if(this.asked){return []}
  this.asked=true
  const all=await chineseNames(media),names=new Set(all.map(x=>chinese(x,media)).filter(x=>x.length>1))
  const words=new Set(all.map(x=>x.replace(/の/g,'之').replace(/剧场版|第.季.*/g,'').trim().split(/[\s:：]/)[0]).filter(x=>/[\u4e00-\u9fff]{2}/.test(x)))
  for(const word of [...words].slice(0,3)){
   const found=await Promise.all(sites.map(site=>json('https://'+site+'/api.php/provide/vod/?ac=detail&wd='+encodeURIComponent(word))
    .then(data=>(data.list||[]).filter(item=>fits(item,names,dub,media)).map(item=>[site,item.vod_id]),()=>[])))
   const ids=found.flat()
   if(ids.length){return [{id:JSON.stringify([media.status==='FINISHED'?media.episodeCount||0:0,ids]),title:media.romajiTitle,subOrDub:dub?'dub':'sub'}]}
  }
  return []
 }
 async findEpisodes(id){
  const [count,ids]=JSON.parse(id)
  const lists=await Promise.all(ids.map(([site,vod])=>json('https://'+site+'/api.php/provide/vod/?ac=detail&ids='+vod).then(data=>playlist(data.list[0]),()=>[])))
  const episodes=new Map()
  for(const list of lists){
   const numbers=new Set(list.map(x=>x.number))
   // Incomplete or merged seasons are left out. Without a known length every gapless list counts.
   if(!numbers.size||numbers.size!==list.length||Math.max(...numbers)!==numbers.size||(count&&numbers.size!==count)){continue}
   for(const {number,url} of list){episodes.set(number,[...(episodes.get(number)||[]),url])}
  }
  return [...episodes].map(([number,urls])=>({number,id:JSON.stringify(urls)}))
 }
 async findEpisodeServer(episode,server){
  for(const address of JSON.parse(episode.id)){
   const url=encodeURI(decodeURI(address))
   try{
    const res=await fetch(url,{timeout:5})
    if(res.ok&&(await res.text()).includes('#EXTM3U')){return {server,headers:{},videoSources:[{url,type:'m3u8',quality:'auto',subtitles:[]}]}}
   }catch{continue}
  }
  throw new Error('No open stream')
 }
}
