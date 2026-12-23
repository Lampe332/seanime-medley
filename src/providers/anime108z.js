// Thai voices and Japanese audio with Thai subtitles burned in, from anime108z.com. Own adapter.
const site='https://www.anime108z.com/',player='https://main.108player.com/'
const voice=dub=>dub?'Thai':'Sound Track'

async function page(url){return (await openPage(url,site)).text()}
// "X 2", "X Season 2" and "X 2nd Season" are the same season there.
function key(text){
 return String(text||'').normalize('NFKC').toLowerCase().replace(/(\d+)(?:st|nd|rd|th) season/,'$1').replace(/season (\d+)/,'$1').replace(/ 1$/,'').replace(/[^a-z0-9]+/g,'')
}
// The original name stands before the Thai one.
function original(text){
 const plain=text.replace(/&amp;/g,'&').replace(/&#0?39;|&#821[67];/g,"'").replace(/&#821[12];/g,'-')
 return (/^[\u0e00-\u0e7f\s]*([^\u0e00-\u0e7f]+)/.exec(plain)?.[1]||'').trim()
}
class Provider{
 async search({query,dub,media}){
  const titles=[query,media.romajiTitle,media.englishTitle,...(media.synonyms||[])].filter(Boolean),hits=[]
  // The search there finds nothing with a season name or a colon.
  const words=query.replace(/[\s:,-]+(?:season \d+|\d+(?:st|nd|rd|th) season)$/i,'').replace(/[:!?]+/g,' ').replace(/\s+/g,' ').trim()
  const html=await page(site+'search_movie/?keyword='+encodeURIComponent(words))
  for(const m of html.matchAll(/<a href="(https:\/\/www\.anime108z\.com\/[^"\/]+\/)">\s*<div class="box-img">([\s\S]*?)<\/a>/g)){
   const title=original(/\balt="([^"]*)"/.exec(m[2])?.[1]||'')
   if(!key(title)||hits.some(x=>x.id===m[1]+'#'+voice(dub))){continue}
   hits.push({id:m[1]+'#'+voice(dub),title:titles.find(x=>key(x)===key(title))||title,subOrDub:dub?'dub':'sub'})
  }
  return hits
 }
 async findEpisodes(id){
  const [url,lang]=id.split('#'),html=await page(url)
  const post=/"post_id":\s*(\d+)/.exec(html)?.[1]
  if(!post||!html.includes('<option value="'+lang+'"')){throw new Error('Anime108z has no '+lang)}
  const count=Number((lang==='Thai'?/var thai_ep = (\d+)/:/var en_ep = (\d+)/).exec(html)?.[1])||1
  return Array.from({length:count},(_,i)=>({number:i+1,id:JSON.stringify([url,post,lang,i+1])}))
 }
 async findEpisodeServer(episode){
  const [url,post,lang,number]=JSON.parse(episode.id)
  const res=await publicRequest(site+'api/get.php',{method:'POST',timeout:7,body:'action=halim_ajax_player&nonce=&episode='+number+'&server=1&postid='+post+'&lang='+encodeURIComponent(lang)+'&title=',headers:{
   'User-Agent':browserAgent,Referer:url,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded'
  }})
  if(!res.ok){throw new Error('Anime108z HTTP '+res.status)}
  const video=/108player\.com\/[^"?]*\?id=([0-9a-f]+)/.exec((await res.text()).replaceAll('\\',''))?.[1]
  if(!video){throw new Error('Anime108z has no video')}
  return give(player+'newplaylist/'+video+'/'+video+'.m3u8','m3u8','auto',player)
 }
}
