const ts=require('typescript'),fs=require('node:fs')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const live=JSON.parse(read('src/index.json'))
let source=read('src/request.js')+'const sources={}\n'+read('src/hosts.js')
for(const i of [57,24,32,34,58,12,20,4,9,7,21,13,33,36,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131]){
 let s=read('src/providers/'+live[i].file)
 if(require('node:crypto').createHash('sha256').update(s).digest('hex')!==live[i].sha){throw Error('source')}
 for(const [name,value] of Object.entries(live[i].defaults||{})){s=s.replaceAll('{{'+name+'}}',value)}
 if(/\{\{\w+\}\}/.test(s)){throw Error('Unfilled setting in '+live[i].id)}
 if(i===7){
  // Direct HLS only. Never return the subtitled episode for a dub request.
  const all=/return resolveServers\([^\n]+/
  const fallback='listIndex = embeds["SUB"];'
  if(!all.test(s)||s.split(fallback).length!==2){throw Error('AnimeAV1 server selection changed')}
  s=s.replace(all,'return this.resolveServer(slug, number, type, "HLS");').replace(fallback,'throw new Error("no dub");')
  // Without a dub it lists the subtitled episodes, their sound is Japanese.
  const swap=/console\.error\(`AnimeAV1: \$\{slug\} no tiene doblaje, se usa el sub`\);\s*return episodes\.map\([\s\S]*?\}\)\);/
  if(!swap.test(s)){throw Error('AnimeAV1 dub check changed')}
  s=s.replace(swap,'return [];')
 }
 // The external solver stays out, Medley needs no helper server.
 if(i===36){
  const solver='"http://127.0.0.1:8191/v1"'
  if(!s.includes(solver)){throw Error('Anikoto solver setting changed')}
  s=s.replaceAll(solver,'""')
  // All of Medley asks AniList once per show.
  const from=s.indexOf('private async alCount(key: string)'),to=s.indexOf('private async mpHas(',from)
  if(from<0||to<from||!s.slice(from,to).includes('graphql.anilist.co')||s.split('graphql.anilist.co').length!==2){throw Error('Anikoto episode count changed')}
  // Seanime Mobile is very slow at splitting by a pattern, the lines are trimmed anyway.
  const lines='master.split(/\\r?\\n/)'
  if(s.split(lines).length!==2){throw Error('Anikoto playlist lines changed')}
  s=s.slice(0,from)+'private async alCount(key: string): Promise<number> { return aniCount(key[0] === "m" ? { idMal: Number(key.slice(1)) } : { id: Number(key) }) }\n\n    '+s.slice(to)
  s=s.replace(lines,()=>'master.split("\\n")')
  // Of a running show only some of the planned episodes are out. AniList says how many, that saves the search
  // in halves with one request after another. The episodes around it show whether the site is ahead or behind.
  const search='while (hi - lo > 1) await probe(',halves='if (hit) lo = n\n            else hi = n\n'
  if(s.split(search).length!==2||s.split(halves).length!==2){throw Error('Anikoto episode search changed')}
  s=s.replace(halves,()=>'if (hit) lo = Math.max(lo, n)\n            else hi = hi ? Math.min(hi, n) : n\n')
  s=s.replace(search,()=>'const out = hi - lo > 3 ? await bounded(this.alCount(al), 1).catch(() => 0) : 0\n        if (out > lo && out < hi) await Promise.all([out - 1, out, out + 1].filter((n) => n > lo && n < hi).map(probe))\n        '+search)
 }
 if(i===21){
  // One search per name: six other names are enough, as the site knows the main ones.
  const all='...(query.media?.synonyms ?? [])'
  if(s.split(all).length!==2){throw Error('AnimeUnity titles changed')}
  s=s.replace(all,()=>'...(query.media?.synonyms ?? []).slice(0, 6)')
 }
 if(i===21){
  // The page's data is one attribute, reading the whole page for it holds up every other answer on a phone.
  for(const [page,times] of [["LoadDoc(pageHtml)('#app').attr(\"data-page\")",1],["LoadDoc(freshPageHtml)('#app').attr(\"data-page\")",1]]){
   if(s.split(page).length!==times+1){throw Error('AnimeUnity page data changed')}
   s=s.replace(page,()=>'pageAttribute('+/\((\w+)\)/.exec(page)[1]+')')
  }
  for(const page of ['response','page']){
   const long=new RegExp('const \\$ = LoadDoc\\('+page+'\\);\\s*const pageData = \\$\\(.#app.\\)\\.attr\\("data-page"\\);')
   if(!long.test(s)){throw Error('AnimeUnity page data changed')}
   s=s.replace(long,()=>'const pageData = pageAttribute('+page+');')
  }
  s+=`
function pageAttribute(html: string): string | undefined {
  const from = html.indexOf('data-page="'), to = html.indexOf('"', from + 11);
  if (from < 0 || to < 0) return LoadDoc(html)('#app').attr("data-page");
  return html.slice(from + 11, to).replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
`
 }
 if(i===13){
  // Half a megabyte per page, read twice as a whole, took a phone longer than everything before the first picture.
  const swap=(from,to)=>{if(s.split(from).length!==2){throw Error('AnimeSaturn pages changed')}s=s.replace(from,()=>to)}
  swap('let $ = LoadDoc(html);','let $ = LoadDoc(resultsOf(html));')
  swap('getPageNumbers(html);','getPageNumbers(pageLinks(html));')
  swap('const $ = LoadDoc(html);\n\n    const episodes: EpisodeDetails[] = [];','const $ = LoadDoc(tilesOf(html));\n\n    const episodes: EpisodeDetails[] = [];')
  // Scores under the limit are dropped anyway, such a difference in length alone is enough for that.
  swap('  const distance = levenshteinDistance(a, b);','  if (a === b) return 1;\n  if (Math.min(a.length, b.length) < 0.69 * Math.max(a.length, b.length)) return 0;\n  const distance = levenshteinDistance(a, b);')
  s+=`
function resultsOf(html: string): string {
  const from = html.indexOf('<div class="rail">'), to = html.indexOf('<nav', from);
  return from < 0 ? html : html.slice(from, to < 0 ? html.indexOf('</section>', from) + 1 || undefined : to);
}
function pageLinks(html: string): string {
  const at = html.indexOf('class="page-num');
  if (at < 0) return ' ';
  const from = html.lastIndexOf('<nav', at), to = html.indexOf('</nav>', at);
  return from < 0 || to < 0 ? html : html.slice(from, to);
}
function tilesOf(html: string): string {
  return (html.match(/<a\\b[^>]*\\bep-tile\\b[^>]*>/g) || [html]).join('</a>');
}
`
 }
 if(i===9){
  // Never switch the requested dub/sub tab inside AnimeGG.
  const start=s.indexOf('// Fall back to the other audio track')
  const end=s.indexOf('const tabRegex',start)
  if(start<0||end<start){throw Error('AnimeGG tab selection changed')}
  s=s.slice(0,start)+s.slice(end)
 }
 if(i===4){
  // Only the VF/VA catalogue and plain Vidmoly HLS are used.
  const part=(from,to)=>s.slice(s.indexOf(from),s.indexOf(to))
  s=part('var WEBSITE','function emptyServer')+
    part('var M3U8_RE','var ALPHABET')+part('var CACHE_TTL_MS','  getSettings()')+
    part('  async search(opts)','  async findEpisodeServer')+
    part('  fetchPage(url)','  async getServers')+
    s.slice(s.indexOf('  loadLang(base, lang)'))
  s=s.replace('var Provider = class','var Catalogue = class')+'\n'+read('src/sama.js')
 }
 if(live[i].language==='typescript'){s=ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2020,removeComments:false,module:ts.ModuleKind.None}}).outputText}
 source+='\n// '+live[i].id+' '+live[i].version+' '+live[i].uri+'\n'
 if(fs.existsSync(__dirname+'/src/providers/LICENSE-'+i+'.txt')){source+='/*'+read('src/providers/LICENSE-'+i+'.txt')+'*/\n'}
 source+='sources['+i+']=((fetch,console)=>{\n'+s+'\nreturn Provider;})('+(i===20?'(u,o)=>publicRequest(u,{...o,timeout:5})':'publicRequest')+',quiet);\n'
}
source+=read('src/library.js')+read('src/provider.js')
new Function(source)
// Keep the installed provider ID stable for preferences and Medley Player.
const manifest=JSON.parse(read('manifest.json'))
// Seanime Mobile only shows pictures with an https address, Seanime wants a known ending.
manifest.icon='https://raw.githubusercontent.com/Lampe332/seanime-medley/main/assets/medley-160.png'
manifest.payload=source
const bundle=JSON.stringify(manifest,null,2)+'\n'
fs.writeFileSync(__dirname+'/medley.json',bundle)
// Existing installations still check the original URL for updates.
fs.writeFileSync(__dirname+'/klangspur.json',bundle)
const player=JSON.parse(read('player/manifest.json'))
// SeaImage checks the URL suffix. The fragment stays outside the encoded PNG.
player.icon='data:image/png;base64,'+fs.readFileSync(__dirname+'/assets/medley-160.png').toString('base64')+'#medley.png'
player.payload=read('player/medley-player.js')
new Function(player.payload)
fs.writeFileSync(__dirname+'/medley-player.json',JSON.stringify(player,null,2)+'\n')
