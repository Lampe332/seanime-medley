// German dubs and German subtitles from animetoast.cc, hosted at VOE, Vidmoly and mp4upload. Own adapter.
const site='https://www.animetoast.cc/'
const words={first:1,second:2,third:3,fourth:4,fifth:5,sixth:6},roman={ii:2,iii:3,iv:4,v:5,vi:6}
const text=html=>html.replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(n)).replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()

// "Overlord III", "Overlord 3rd Season" and "Overlord S3" all become overlord, season 3.
function parse(title){
 let season=1,part=1,year=0
 const take=(rest,rule,use)=>rest.replace(rule,(_,a)=>{use(a);return ' '})
 let s=' '+title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/×/g,'x').replace(/[’'`]/g,'')+' '
 s=s.replace(/\((?:tv|uncut|uncensored|unzensiert)\)/g,' ')
 s=take(s,/\(((?:19|20)\d\d)\)/,y=>{year=Number(y)})
 s=s.replace(/[^a-z0-9]+/g,' ')
 s=take(s,/ (?:part|cour|teil) (\d)(?= )/,n=>{part=Number(n)})
 s=take(s,/ (\d)(?:st|nd|rd|th) (?:part|cour)(?= )/,n=>{part=Number(n)})
 s=take(s,/ (\d+)(?:st|nd|rd|th) season(?= )/,n=>{season=Number(n)})
 s=take(s,/ (?:season|staffel|s) ?(\d+)(?= )/,n=>{season=Number(n)})
 s=take(s,/ (first|second|third|fourth|fifth|sixth) season(?= )/,n=>{season=words[n]})
 const number=season===1&&(/^ \S.* (ii|iii|iv)(?= )/.exec(s)||/^ \S.* (v|vi|[2-9]) $/.exec(s))
 if(number){season=roman[number[1]]||Number(number[1]);s=s.replace(' '+number[1]+' ',' ')}
 const base=s.replace(/ wo(?= )/g,' o').replace(/ (?:the movie|movie|gekijouban|film)(?= )/g,' ').replace(/ /g,'')
 return {base,season,part,year}
}
// Names of the wanted entry. A later season must not match by a synonym without its number.
function wantedNames(media){
 const main=[media.romajiTitle,media.englishTitle].filter(Boolean).map(parse),later=main.some(x=>x.season>1||x.part>1)
 const rest=(media.synonyms||[]).map(parse).filter(x=>x.base.length>3&&(!later||main.some(y=>y.season===x.season&&y.part===x.part)))
 // "Love is War?" with the synonym "Love is War Season 2" is season 2 under all its names.
 for(const x of [...rest]){if(!later&&x.season>1&&main.some(y=>y.base===x.base)){rest.push(...main.map(y=>({...y,season:x.season,part:x.part})))}}
 const minor=later?main.filter(x=>x.season>1||x.part>1):main
 return {main:minor.filter(x=>x.base),rest}
}
const same=(a,b)=>a.base===b.base&&a.season===b.season&&a.part===b.part
// 3 = main title, 2 = synonym, 1 = same season listed without its second part, 0 = something else.
function rank(title,names){
 const own=parse(title)
 if(!own.base){return 0}
 if(names.main.some(x=>same(x,own))){return 3}
 if(names.rest.some(x=>same(x,own))){return 2}
 return own.part===1&&names.main.some(x=>x.part>1&&x.base===own.base&&x.season===own.season)?1:0
}
// Category and title both name the version. Posts where they disagree are left out.
function rightVersion(post,dub){
 const has=id=>post.categories.includes(id),name=text(post.title.rendered)
 return has(dub?10:1)&&!has(dub?1:10)&&!has(67)&&!has(72)&&!(dub?/\bger\s*sub\b/i:/\bger\s*dub\b/i).test(name)
}
function rightFormat(post,format){
 const film=post.categories.includes(13)||post.categories.includes(14)
 return format==='MOVIE'?film:!film
}
const cleanTitle=post=>text(post.title.rendered).replace(/(?:[\s/]+(?:jap|jp|ger|eng|ch)\.?\s+(?:dub|sub))+$/i,'')

// "Ep. 7" or "Film 1" is one episode, "Ep.1-25" and "S20:E878-999" lead to a list of their own.
function label(raw){
 const range=/^(?:S\d+\s*:\s*)?E(?:p)?\.?\s*(\d+)\s*-\s*E?(\d*)(?:\s*\+\s*OVA)?$/i.exec(raw)
 if(range){return {first:Number(range[1]),last:range[2]?Number(range[2]):0}}
 const one=/^(?:Ep|E|Episode|Folge|Film|Movie|OVA|Special)?\.?\s*(\d+)$/i.exec(raw)
 return one?{number:Number(one[1])}:null
}
const openTab=name=>/^voe/i.test(name)?0:/^vidm/i.test(name)?1:/^mp4/i.test(name)?2:/^uqload/i.test(name)?3:-1
function tabs(html){
 const found=[]
 for(const m of html.matchAll(/<a[^>]*data-toggle="tab"[^>]*href="#(multi_link_tab\d+)"[^>]*>([\s\S]*?)<\/a>/g)){
  const order=openTab(text(m[2])),start=html.indexOf('id="'+m[1]+'"')
  if(order<0||start<0){continue}
  const next=html.indexOf('id="multi_link_tab',start+10),body=html.slice(start,next<0?start+400000:next)
  const links=[...body.matchAll(/<a[^>]*href="[^"]*\?link=(\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(x=>({link:Number(x[1]),...label(text(x[2]))}))
  found.push({order,links:links.filter(x=>x.number>=0||x.first)})
 }
 return found.sort((a,b)=>a.order-b.order)
}
function details(html){
 const start=html.indexOf('Season Start:'),head=start<0?'':html.slice(start,start+4000)
 const names=(/<\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/.exec(head)||[])[1]||''
 const when=text(head.slice(0,160))
 return {winter:/winter/i.test(when),year:Number((/\b(?:19|20)\d\d\b/.exec(when)||[])[0]||0),names:names.split(/<br\s*\/?>/).map(text).filter(Boolean)}
}
// Remakes and sequels share titles, so the year decides. A winter show may start in late December,
// and a post without its second part carries the year of the first.
function rightYear(want,about){
 if(!want.year||!about.year){return want.rank===3}
 const off=about.year-want.year
 return !off||want.rank===3&&(want.film?Math.abs(off)===1:off===1&&about.winter)||want.rank===1&&off===-1
}
// The player of a page, or the list post it leads to.
function player(html){
 const start=html.indexOf('id="player-embed"')
 return start<0?'':((/(?:src|href)="(https?:\/\/[^"]+)"/.exec(html.slice(start,start+3000))||[])[1]||'').replace(/&amp;/g,'&')
}
function listPost(link){
 const m=/^https?:\/\/(?:www\.)?animetoast\.cc\/([\w-]+)\/\?link=(\d+)$/.exec(link)
 if(!m){throw new Error('AnimeToast has no list for these episodes')}
 return {post:m[1],start:Number(m[2])}
}
const page=async path=>(await openPage(site+path,site)).text()
async function ask(post,fields){
 const body=Object.entries({action:'get_episode_data',title:post.title,nonce:post.nonce,...fields}).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&')
 const res=await fetch(site+'wp-admin/admin-ajax.php',{method:'POST',timeout:8,headers:{'User-Agent':browserAgent,'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8',Referer:site},body})
 const found=res.ok?JSON.parse(await res.text()):{}
 if(!found.success){throw new Error('AnimeToast did not answer for this episode')}
 return found.data
}
function boxed(html){
 const title=(/simple-iframe-player"[^>]*data-title="([^"]*)"/.exec(html)||[])[1],nonce=(/iframe_loader\s*=\s*\{[^}]*"nonce":"(\w+)"/.exec(html)||[])[1]
 return title&&nonce?{title:text(title),nonce}:null
}

class Provider{
 async search({query,dub,media,year}){
  if(!media.romajiTitle){return []}
  // The site matches every word against title and text, so a few long words are enough.
  const plain=' '+query.replace(/\((?:TV|(?:19|20)\d\d)\)/g,' ').replace(/[’'][a-z]\b/g,' ').replace(/[^A-Za-z0-9À-ž]+/g,' ')+' '
  const terms=plain.replace(/ (?:\d+(?:st|nd|rd|th) Season|Season \d+|Part \d+|Cour \d+|[IV]{2,3}|\d)(?= )/gi,' ').trim().split(/\s+/)
  const long=[...terms].sort((a,b)=>b.length-a.length).slice(0,4),search=terms.filter(x=>long.includes(x)).slice(0,5).join(' ')
  if(search.length<2){return []}
  const res=await openPage(site+'wp-json/wp/v2/posts?search='+encodeURIComponent(search)+'&categories='+(dub?10:1)+'&per_page=100&_fields=slug,title,categories',site)
  const names=wantedNames(media),wanted=names.main[0]
  const posts=JSON.parse(await res.text()).filter(x=>text(x.title.rendered)&&rightVersion(x,dub)&&rightFormat(x,media.format)).map(x=>({slug:x.slug,own:parse(cleanTitle(x)),rank:rank(cleanTitle(x),names)}))
   .filter(x=>!x.own.year||!year||Math.abs(x.own.year-year)<=1)
  const best=Math.max(0,...posts.map(x=>x.rank))
  // Some posts carry a third name in the title. The page then has to prove it, after both names were tried.
  if(!best&&media.englishTitle&&!same(parse(query),parse(media.englishTitle))){return []}
  // A sequel can differ by a question mark only. Its synonym with the season number is then tried as well.
  const picked=best?posts.filter(x=>x.rank===best||best===3&&x.rank===2&&x.own.season>1):posts.filter(x=>x.own.season===wanted?.season&&x.own.part===wanted.part).slice(0,3)
  return picked.slice(0,3).map(x=>({title:media.romajiTitle,subOrDub:dub?'dub':'sub',id:JSON.stringify({slug:x.slug,rank:x.rank,dub:!!dub,year:year||0,aid:media.id,count:media.episodeCount>0?media.episodeCount:0,film:media.format==='MOVIE',done:media.status==='FINISHED',season:wanted?.season||1,main:[media.romajiTitle,media.englishTitle].filter(Boolean)})}))
 }
 async findEpisodes(id){
  const want=JSON.parse(id),html=await page(want.slug+'/'),about=details(html)
  const names=wantedNames({romajiTitle:want.main[0],englishTitle:want.main[1]})
  if(!want.rank&&!about.names.some(x=>!/[^\u0000-\u024f\u2000-\u206f×]/.test(x)&&rank(x,names)===3)){throw new Error('AnimeToast lists another title')}
  if(!rightYear(want,about)){throw new Error('AnimeToast lists another year')}
  let list=await this.tabbed(want,html)
  if(!list.length){list=await this.boxedList(want,html)}
  if(!list.length){throw new Error('AnimeToast has no open video host')}
  if(want.film&&list.length>1){throw new Error('AnimeToast lists several films together')}
  return this.fit(want,list).then(all=>all.map(x=>({number:x.number,id:JSON.stringify(x.id)})))
 }
 async tabbed(want,html){
  const all=new Map(),add=(number,way)=>{const old=all.get(number)||{number,id:{ways:[]}};old.id.ways.push(way);all.set(number,old)}
  for(const {order,links} of tabs(html)){
   const groups=links.filter(x=>x.first)
   for(const x of links){if(x.number>=0){add(x.number,{post:want.slug,link:x.link,shown:[x.number]})}}
   if(!groups.length){continue}
   // One list is opened right away. A long show has dozens, those wait for the click.
   if(groups.length===1&&groups[0].last){
    if(order&&all.size){continue}
    const own=groups[0],to=await page(want.slug+'/?link='+own.link).then(x=>this.joined(player(x))).catch(()=>null)
    if(to){for(let n=own.first;n<=own.last;n++){add(n,{post:to.post,link:to.start+n-own.first,shown:[n,n-own.first+1]})}}
    continue
   }
   // The newest list has no end in its name, so its own page has to show it.
   const open=groups[groups.length-1]
   if(!open.last&&(!order||!all.size)){open.last=await this.lastOf(want.slug,open).catch(()=>0)}
   for(const own of groups){for(let n=own.first;n<=own.last;n++){add(n,{post:want.slug,link:own.link,skip:n-own.first,shown:[n,n-own.first+1]})}}
  }
  return [...all.values()].sort((a,b)=>a.number-b.number)
 }
 // Old posts lead to their list through a short link. Many of those videos are gone, so the first one has to open.
 async joined(link){
  if(!/^https:\/\/fs\.d-ld\.net\/\w+$/.test(link)){return listPost(link)}
  const html=await (await openPage(link,site)).text(),video=player(html)
  const to=listPost((/current-link"[^>]*href="([^"]+)"/.exec(html)||[])[1]||'')
  if(!hostKind(video)){throw new Error('This video host is not open')}
  await openHost(video,site)
  return to
 }
 async lastOf(slug,open){
  const to=listPost(player(await page(slug+'/?link='+open.link)))
  const links=tabs(await page(to.post+'/?link='+to.start)).flatMap(x=>x.links).filter(x=>x.number>0),own=links.filter(x=>x.link>=to.start)
  let count=0
  while(own.some(x=>x.link===to.start+count&&(x.number===count+1||x.number===open.first+count))){count++}
  return count?open.first+count-1:0
 }
 async boxedList(want,html){
  const post=boxed(html)
  if(!post||(want.dub?/\bsub\b/i:/\bdub\b/i).test(post.title)){return []}
  const servers=[...new Set([...html.matchAll(/<option[^>]*value="(\d)"/g)].map(m=>m[1]))]
  const found=await ask(post,{server:servers[0]||'1'})
  return (found.episodes||[]).filter(x=>Number.isInteger(x.number)).map(x=>({number:x.number,id:{slug:want.slug,...post,servers,number:x.number}}))
 }
 // Turns the numbers of the site into the numbers of this entry.
 async fit(want,list){
  const {count}=want,first=list[0].number,last=list[list.length-1].number
  if(!count||want.film){return list}
  if(want.rank!==1&&first!==1&&list.length===count&&last-first===count-1){return list.map(x=>({...x,number:x.number-first+1}))}
  const own=list.filter(x=>x.number>0)
  if(want.rank!==1&&own.length<=count){return own}
  // Two parts in one post: the episode numbers of the TV season show where this part begins.
  const map=JSON.parse(await (await openPage('https://api.ani.zip/mappings?anilist_id='+want.aid)).text()).episodes||{},start=map[1]?.episodeNumber
  for(let n=1;n<=count;n++){if(map[n]?.seasonNumber!==want.season||map[n].episodeNumber!==start+n-1){throw new Error('AnimeToast counts these episodes differently')}}
  if(want.rank===1&&start<2){throw new Error('AnimeToast lists only the first part')}
  const cut=own.filter(x=>x.number>=start&&x.number<start+count).map(x=>({...x,number:x.number-start+1}))
  if(!cut.length||want.done&&cut.length!==count){throw new Error('AnimeToast is missing episodes of this part')}
  return cut
 }
 async findEpisodeServer(episode,server){
  const id=JSON.parse(episode.id),ways=id.ways?id.ways.map(x=>()=>this.pageLink(x)):(id.servers.length?id.servers:['1']).map(x=>()=>this.boxedLink(id,x))
  const open=async way=>{
   const link=await way()
   if(!hostKind(link)){throw new Error('This video host is not open')}
   const found=await openHost(link,site)
   if(!found.videoSources?.length){throw new Error('This video host has no stream')}
   return found
  }
  // VOE is listed first. The others are only asked when it fails.
  const first=await open(ways[0]).catch(()=>null)
  if(first){return {...first,server}}
  const other=(await Promise.all(ways.slice(1,5).map(way=>open(way).catch(()=>null)))).find(Boolean)
  if(!other){throw new Error('No open video host')}
  return {...other,server}
 }
 async pageLink(way){
  let {post,link}=way
  if(way.skip!==undefined){const to=listPost(player(await page(post+'/?link='+link)));post=to.post;link=to.start+way.skip}
  const html=await page(post+'/?link='+link),shown=label(text((/<a[^>]*current-link[^>]*>([\s\S]*?)<\/a>/.exec(html)||[])[1]||''))
  if(!shown||!way.shown.includes(shown.number)){throw new Error('AnimeToast moved this episode')}
  return player(html)
 }
 async boxedLink(id,server){
  const fields={server,episode:id.number}
  const found=await ask(id,fields).catch(async()=>{
   // The page key runs out after a day.
   const fresh=boxed(await page(id.slug+'/'))
   if(!fresh||fresh.title!==id.title){throw new Error('AnimeToast moved this episode')}
   return ask(fresh,fields)
  })
  if(found.episode!==id.number){throw new Error('AnimeToast sent another episode')}
  return found.url
 }
}
