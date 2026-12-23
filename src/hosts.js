// Open video hosts, shared by Medley's own adapters.
const browserAgent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36'

async function openPage(url,referer){
 const res=await publicRequest(url,{timeout:7,headers:{'User-Agent':browserAgent,...(referer?{Referer:referer}:null)}})
 if(!res.ok){throw new Error('HTTP '+res.status+' '+url.split('/')[2])}
 return res
}
function hostKind(link){
 const host=/^(?:https?:)?\/\/(?:www\.|ebd\.)?([^/]+)/.exec(link||'')?.[1]||''
 if(/^(?:vidmoly|uqload)\./.test(host)){return host.split('.')[0]}
 return {'voe.sx':'voe','cda.pl':'cda','mp4upload.com':'mp4upload','sendvid.com':'sendvid','yourupload.com':'yourupload'}[host]||''
}
function give(file,type,quality,home){
 return {headers:{Referer:home,'User-Agent':browserAgent},videoSources:[{url:file,type,quality,subtitles:[]}]}
}
const plainText=text=>CryptoJS.enc.Latin1.stringify(CryptoJS.enc.Base64.parse(text))
// VOE keeps the player's settings as rearranged text: letters turned by 13, noise in between,
// Base64, every character moved up by three, backwards, Base64 again.
function readVoeSettings(text){
 const turned=text.replaceAll(/[a-z]/gi,c=>String.fromCharCode(c.charCodeAt(0)+(c.toLowerCase()<'n'?13:-13)))
 const shifted=plainText(turned.replaceAll(/[^\w+/=]|_/g,''))
 let back=''
 for(let i=shifted.length-1;i>=0;i--){back+=String.fromCharCode(shifted.charCodeAt(i)-3)}
 return JSON.parse(plainText(back))
}
async function readVoe(url,referer){
 let res=await openPage(url,referer),html=await res.text(),page=res.url||url
 // voe.sx only names the address of the day.
 const moved=/location\.href\s*=\s*'(https:\/\/[^']+)'/.exec(html)?.[1]
 if(moved){res=await openPage(moved,url);html=await res.text();page=moved}
 const data=/<script[^>]*application\/json[^>]*>\s*(\["[\s\S]*?"\])\s*<\/script>/.exec(html)?.[1]
 const file=data&&readVoeSettings(JSON.parse(data)[0]).source
 if(!/^https:/.test(file||'')){throw new Error('VOE has no open stream')}
 return give(file,'m3u8','auto',/^https:\/\/[^/]+\//.exec(page)[0])
}
// The usual packer: words of the script are replaced by their number, a word list follows.
function unpack(html){
 const found=/\}\('([\s\S]+?)',(\d+),\d+,'([^']*)'\.split\('\|'\)/.exec(html)
 if(!found){return ''}
 const base=Number(found[2]),words=found[3].split('|'),digits='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
 const number=word=>[...word].reduce((sum,c)=>sum*base+digits.indexOf(c),0)
 return found[1].replaceAll(/\b\w+\b/g,word=>words[number(word)]||word).replaceAll(String.raw`\'`,"'")
}
async function readVidmoly(url,referer){
 const res=await openPage(url,referer),html=await res.text()
 const file=/sources\s*:\s*\[\s*\{\s*file\s*:\s*["'](https:[^"']+)/.exec(html)?.[1]
 if(!file){throw new Error('VidMoly has no open stream')}
 return give(file,'m3u8','auto',/^https:\/\/[^/]+\//.exec(res.url||url)[0])
}
async function openHost(link,referer){
 const url=link.replace(/^(?:https?:)?\/\//,'https://'),kind=hostKind(link)
 if(kind==='voe'){return readVoe(url,referer)}
 if(kind==='vidmoly'){return readVidmoly(url,referer)}
 if(kind==='cda'){
  const id=/\/(\d+[a-z0-9]*)\/?(?:[?#]|$)/.exec(url)?.[1]
  const html=await (await openPage('https://ebd.cda.pl/800x450/'+id,referer)).text()
  const data=/player_data=(['"])([\s\S]*?)\1/.exec(html)
  const video=data&&JSON.parse(data[2].replaceAll('&quot;','"')).video
  // Some videos name their playlist in the plain field instead.
  const list=video?.manifest_apple||(/^https:\/\/.+\.m3u8/.test(video?.file||'')?video.file:'')
  if(!list||video.manifest_drm_proxy||video.manifest_drm_header){throw new Error('CDA has no open stream')}
  return give(list,'m3u8','auto','https://ebd.cda.pl/')
 }
 const home=/^https:\/\/[^/]+\//.exec(url)[0]
 if(kind==='mp4upload'){
  const html=await (await openPage(url.replace('https://mp4upload','https://www.mp4upload'),referer)).text()
  const file=/<video[^>]*\ssrc="(https:[^"]+)"/.exec(html)?.[1]||/https:\/\/[^"'\s<>]+\/video\.mp4/.exec(html)?.[0]
  if(!file){throw new Error('mp4upload has no open stream')}
  return give(file.replaceAll('&amp;','&'),'mp4','auto','https://www.mp4upload.com/')
 }
 if(kind==='uqload'){
  const html=await (await openPage(url,referer)).text()
  const file=/sources\s*:\s*\[\s*(?:\{\s*file\s*:\s*)?["'](https:[^"']+)/.exec(unpack(html)||html)?.[1]
  if(!file){throw new Error('uqload has no open stream')}
  return give(file,file.includes('.m3u8')?'m3u8':'mp4','auto',home)
 }
 if(kind==='sendvid'||kind==='yourupload'){
  const html=await (await openPage(url,referer)).text()
  const file=/https:\/\/[^"'\s<>]+\.mp4[^"'\s<>]*/.exec(html)?.[0]
  if(!file){throw new Error(kind+' has no open stream')}
  return give(file.replaceAll('&amp;','&'),'mp4','auto',home)
 }
 throw new Error('Unsupported host')
}
async function openChecked(link,referer){
 const found=await openHost(link,referer),source=found.videoSources?.[0]
 if(!source){throw new Error('No video')}
 if(source.type==='mp4'){await probeMedia(source.url,found.headers||{});return found}
 const list=await publicRequest(source.url,{headers:found.headers,timeout:5})
 if(!list.ok||!(await list.text()).includes('#EXTM3U')){throw new Error('Dead playlist')}
 return found
}
// Takes the first link that really opens. Dead uploads are common, so three are asked at once.
async function firstOpen(links,referer,server){
 const order=['cda','sendvid','yourupload','vidmoly','mp4upload','voe','uqload']
 const usable=links.filter(hostKind).sort((a,b)=>order.indexOf(hostKind(a))-order.indexOf(hostKind(b)))
 for(let i=0;i<Math.min(usable.length,9);i+=3){
  const tried=await Promise.all(usable.slice(i,i+3).map(link=>openChecked(link,referer).catch(()=>null)))
  const found=tried.find(Boolean)
  if(found){return {...found,server}}
 }
 throw new Error('No open video host')
}
// Files behind a Blogger video, best first.
async function blogger(link){
 const token=/token=([^&]+)/.exec(link)[1]
 const call=JSON.stringify([[['WcwnYd',JSON.stringify([token,null,0]),null,'generic']]])
 const res=await publicRequest('https://www.blogger.com/_/BloggerVideoPlayerUi/data/batchexecute?rpcids=WcwnYd&rt=c',{method:'POST',timeout:7,headers:{'User-Agent':browserAgent,'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'f.req='+encodeURIComponent(call)})
 const line=(await res.text()).split('\n').find(text=>text.includes('"WcwnYd"')&&text.includes('videoplayback'))
 if(!line){throw new Error('Blogger has no open stream')}
 const list=JSON.parse(JSON.parse(line).find(row=>row[1]==='WcwnYd')[2])[2]
 return list.map(([url,[itag]])=>({url,type:'mp4',quality:{18:'360p',22:'720p',37:'1080p',59:'480p'}[itag]||'auto',subtitles:[]}))
  .sort((a,b)=>(Number.parseInt(b.quality)||0)-(Number.parseInt(a.quality)||0))
}
