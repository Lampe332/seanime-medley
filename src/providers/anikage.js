// Videos with many audio tracks and subtitles from anikage.cc. Own adapter. The site lists AniList
// numbers, so titles need no guessing. Streams come from the site's own media address.
const site='https://anikage.cc/',store='https://og.bakayaro.live/',headers={Referer:site}

// The site allows about fifteen requests a minute. The size in the download window, every other choice there and the
// download itself ask for the same episode, so its answer is kept for some minutes.
async function sourcesOf(path){
 const store=typeof $store==='undefined'?null:$store,key='klangspur:anikage:'+[...path].reduce((sum,sign)=>(sum*31+sign.charCodeAt(0))%64,7)
 const kept=store?.get(key)
 if(kept&&kept.path===path&&kept.until>Date.now()){return JSON.parse(kept.data)}
 const data=await api(path)
 if(data?.sources?.length){store?.set(key,{path,until:Date.now()+300_000,data:JSON.stringify(data)})}
 return data
}
async function api(path){
 const res=await fetch(site+'api/media/anime/'+path,{timeout:10,headers:{...headers,'User-Agent':browserAgent}})
 if(!res.ok){throw new Error('Anikage HTTP '+res.status)}
 return res.json()
}

// Some tracks are named after the country only, some not at all, and some shows have a dozen of a kind.
const renamed={brazil:'Portuguese (Brazil)',portugal:'Portuguese (Portugal)',spain:'Spanish (Spain)','latin america':'Spanish (Latin America)',
 traditional:'Chinese (Traditional)',simplified:'Chinese (Simplified)','bahasa melayu':'Malay','tieng viet':'Vietnamese',pilipino:'Filipino'}
function named(list){
 const count={}
 return list.flatMap(({file,label})=>{
  const [,name,extra='']=/^(.*?)(?: \d+)?(\s*[|(].*?)?(?: \d+)?$/.exec(label||'')
  if(!file||!name||/^subtitles?$/i.test(name)){return []}
  const language=(renamed[name.toLowerCase()]||name)+extra
  count[language]=(count[language]||0)+1
  return count[language]>3?[]:[{file,language}]
 })
}

class Provider{
 async search({dub,media}){
  const names=[media.romajiTitle,media.englishTitle].filter(Boolean)
  const texts=new Set([...names,...names.map(name=>name.split(':')[0].trim())])
  for(const text of texts){
   const found=await api('browse?page=1&limit=25&q='+encodeURIComponent(text))
   const item=(found.data||[]).find(entry=>entry.anilistId===media.id)
   if(item){
    const mode=dub?'dub':'sub'
    return names.map(title=>({id:item.slug+'/'+mode,title,subOrDub:mode}))
   }
  }
  return []
 }
 async findEpisodes(id){
  const [slug,mode]=id.split('/'),list=await api(slug+'/episodes')
  return list.map(({number})=>({number,id:slug+'/episodes/'+number+'/sources?lang='+mode+'&provider='}))
 }
 async findEpisodeServer(episode,server){
  // "rai" has the many audio tracks, "kite" one track and fewer subtitles.
  for(const name of ['rai','kite']){
   // Asking the second server while the site is throttling only prolongs it.
   const data=await sourcesOf(episode.id+name).catch(error=>{if(/HTTP 429/.test(error.message)){throw error}return null})
   for(const source of (data?.sources||[]).filter(entry=>entry.isM3U8&&entry.url).slice(0,2)){
    const url=store+'m3u8/'+source.url
    const text=await fetch(url,{timeout:10,headers}).then(res=>res.ok?res.text():'').catch(()=>'')
    if(!text.startsWith('#EXTM3U')){continue}
    const subtitles=named(data.subtitles||[]).map((track,i)=>({
     id:String(i),url:store+'stream/'+track.file,language:track.language,isDefault:false
    }))
    return {server,headers,videoSources:[{url,type:'m3u8',quality:'auto',subtitles}]}
   }
  }
  throw new Error('Anikage has no open video')
 }
}
