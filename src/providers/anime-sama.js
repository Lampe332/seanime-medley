var WEBSITE = "https://anime-sama.tv";

function createTtlCache(ttl) {
  const entries = new Map();
  return (key, load) => {
    const now = Date.now();
    for (const [cachedKey, cached] of entries) {
      if (cached.expires > now) break;
      entries.delete(cachedKey);
    }
    const hit = entries.get(key);
    if (hit) return hit.value;
    const entry = {
      expires: now + ttl,
      value: load().catch(() => null).then((value) => {
        if (value === null && entries.get(key) === entry) entries.delete(key);
        return value;
      })
    };
    entries.set(key, entry);
    return entry.value;
  };
}

var WHITESPACE_RE = /\s+/g;
var LT_RE = /</g;
var LEADING_SPACE_RE = /^\s+/;
var TRAILING_SPACE_RE = /\s+$/;
function decodeEntities(text) {
  return LoadDoc(`<div>${text.replace(LT_RE, "&lt;")}</div>`)("div").text();
}
function normalizeText(text) {
  return text.replace(WHITESPACE_RE, " ").trim();
}
function getText(selection) {
  return normalizeText(selection.text());
}
function isLetter(char) {
  return char.toLowerCase() !== char.toUpperCase();
}
function isLowercase(char) {
  return isLetter(char) && char === char.toLowerCase();
}
function joinPieces(left, right, markOnLeft) {
  const head = left.replace(TRAILING_SPACE_RE, "");
  const tail = right.replace(LEADING_SPACE_RE, "");
  const splitsWord = isLetter(head.slice(-1)) && isLowercase(tail.charAt(0));
  const spaceOnTextSide = markOnLeft ? head === left && tail !== right : head !== left && tail === right;
  return splitsWord && spaceOnTextSide ? head + tail : left + right;
}

function scriptContaining(html, needle) {
  const script = LoadDoc(html)("script").filter((_, element) => typeof needle === "string" ? element.text().includes(needle) : needle.test(element.text())).first();
  return script.length() > 0 ? script.text() : null;
}
function firstText(html, selector) {
  const script = LoadDoc(html)(selector).first();
  return script.length() > 0 ? script.text() : null;
}

async function fetchResponse(url, options) {
  try {
    const res = options ? await fetch(url, options) : await fetch(url);
    return res.ok ? res : null;
  } catch {
    return null;
  }
}
async function fetchText(url, options) {
  try {
    const res = await fetchResponse(url, options);
    return res ? res.text() : null;
  } catch {
    return null;
  }
}
async function fetchJson(url, options) {
  try {
    const res = await fetchResponse(url, options);
    return res ? res.json() : null;
  } catch {
    return null;
  }
}
function fetchForm(url, fields, headers = {}) {
  return fetchText(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers },
    body: new URLSearchParams(fields).toString()
  });
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

var ORIGIN_RE = /^[a-z][a-z\d+.-]*:\/\/[^/]+/i;
var HTTP_URL_RE = /^https?:\/\//i;
var LEADING_SLASHES_RE = /^\/+/;
var DIRECTORY_RE = /^[^?#]*\//;
var PARTS_RE = /^([^?#]*)(?:\?([^#]*))?(#.*)?$/;
function absUrl(path, baseUrl) {
  if (isAbsoluteUrl(path)) return path;
  const [, base = baseUrl, query] = PARTS_RE.exec(baseUrl) ?? [];
  if (path.startsWith("?")) return base + path;
  if (path.startsWith("#")) return base + (query === void 0 ? "" : `?${query}`) + path;
  const origin = originOf(baseUrl) ?? "";
  if (path.startsWith("//")) return origin.slice(0, origin.indexOf(":") + 1) + path;
  if (path.startsWith("/")) return origin + path;
  const directory = DIRECTORY_RE.exec(baseUrl.slice(origin.length))?.[0] ?? "/";
  const segments = [];
  for (const segment of (directory + path).split("/")) {
    if (segment === "..") {
      if (segments.length > 1) segments.pop();
    } else if (segment !== ".") {
      segments.push(segment);
    }
  }
  return origin + segments.join("/");
}
function isAbsoluteUrl(url) {
  return HTTP_URL_RE.test(url);
}
function trimLeadingSlashes(value) {
  return value.replace(LEADING_SLASHES_RE, "");
}
function relativePath(url) {
  return trimLeadingSlashes(url.replace(ORIGIN_RE, "").split("#")[0] ?? "");
}
function originOf(url) {
  return ORIGIN_RE.exec(url)?.[0] ?? null;
}

function noSources() {
  return { sources: [] };
}
function videoSource(type, url, label, quality) {
  return { url, type, quality: `${quality || "Auto"} - ${label}`, label, subtitles: [] };
}
function emptyServer(server) {
  return { server, headers: {}, videoSources: [] };
}
function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
function episodeServerList(names) {
  return names.map(capitalize);
}
function pickServer(availableServers, server) {
  const wanted = server.toLowerCase();
  const byName = availableServers.find((name) => name.toLowerCase().includes(wanted));
  if (byName) return byName;
  const legacy = /^server\s*(\d+)$/i.exec(server);
  return legacy?.[1] ? availableServers[parseInt(legacy[1], 10) - 1] : void 0;
}
async function collectSources(serverName, entries, extract2) {
  const results = await Promise.all(
    entries.map((entry) => extract2(serverName, entry).catch(noSources))
  );
  const videoSources = [];
  const headers = {};
  for (const result of results) {
    videoSources.push(...result.sources);
    Object.assign(headers, result.headers);
  }
  return { headers, videoSources };
}
async function resolveEpisodeServer(serversMap, server, extract2, isSupported = () => true) {
  const availableServers = Object.keys(serversMap);
  const isDefault = !server || server === "default";
  const picked = isDefault ? void 0 : pickServer(availableServers, server);
  if (!isDefault && picked === void 0) return emptyServer(server);
  const ordered = picked === void 0 ? availableServers : [picked];
  const candidates = ordered.filter(isSupported);
  for (const name of candidates) {
    const collected = await collectSources(name, serversMap[name] ?? [], extract2);
    if (collected.videoSources.length > 0) return { server: name, ...collected };
  }
  return emptyServer(candidates[0] ?? server);
}

function parseDownloadForm(html, fallbackId, extraFields = []) {
  const $ = LoadDoc(html);
  const inputValue = (name) => $(`input[name="${name}"][value]`).first().attr("value");
  const hash = inputValue("hash");
  const id = inputValue("id") || fallbackId;
  if (!hash || !id) return null;
  const fields = {
    op: inputValue("op") || "download_orig",
    id,
    mode: inputValue("mode") || "n",
    hash
  };
  for (const name of extraFields) {
    const value = inputValue(name);
    if (value) fields[name] = value;
  }
  return fields;
}

var VIDEO_ID_RE = /(?:embed-|\/d\/)([a-zA-Z0-9_-]+)/;
var DIMENSIONS_RE = /\d+\s*[×x]\s*\d+/;
function extractQualities(html, baseUrl) {
  const qualities = [];
  LoadDoc(html)("a.pg-dlv__row").each((_, row) => {
    const href = row.attr("href");
    if (!href) return;
    const name = getText(row.find("span.pg-dlv__q").first());
    const size = getText(row.find("span.pg-dlv__meta").first()).match(DIMENSIONS_RE)?.[0];
    const resolution = name && size ? `${name} (${size})` : name || size || "";
    qualities.push({ url: absUrl(href, baseUrl), resolution });
  });
  return qualities;
}
async function resolveQuality(qualityUrl, resolution, label) {
  const videoId = qualityUrl.match(VIDEO_ID_RE)?.[1];
  const formHtml = await fetchText(qualityUrl);
  if (!formHtml) return null;
  const fields = parseDownloadForm(formHtml, videoId);
  if (!fields) return null;
  $sleep(1e3 + Math.random() * 500);
  const resultHtml = await fetchForm(qualityUrl, fields);
  if (!resultHtml) return null;
  const mp4Url = LoadDoc(resultHtml)("a.download-btn[href]").first().attr("href");
  if (!mp4Url) return null;
  return videoSource("mp4", mp4Url, label, resolution);
}
async function extractUqload(playerUrl, label) {
  const videoId = playerUrl.match(VIDEO_ID_RE)?.[1];
  if (!videoId) return noSources();
  const origin = originOf(playerUrl);
  if (!origin) return noSources();
  const listingHtml = await fetchText(`${origin}/d/${videoId}`);
  if (!listingHtml) return noSources();
  const qualities = extractQualities(listingHtml, `${origin}/`);
  if (!qualities.length) return noSources();
  const sources = (await Promise.all(qualities.map((q) => resolveQuality(q.url, q.resolution, label)))).filter((source) => source !== null);
  return { sources, headers: { Referer: `${origin}/` } };
}

var M3U8_RE = /file\s*:\s*["']([^"']+?\.m3u8[^"']*)["']/;
var LABEL_RE = /\blabel\s*:\s*["']([^"']+)["']/;
async function extractVidmoly(playerUrl, label) {
  const origin = originOf(playerUrl);
  if (!origin) return noSources();
  const headers = { Referer: `${origin}/` };
  const html = await fetchText(playerUrl, { headers });
  if (!html) return noSources();
  const match = M3U8_RE.exec(html);
  const m3u8 = match?.[1];
  if (!match || !m3u8) return noSources();
  const quality = LABEL_RE.exec(html.slice(match.index + match[0].length))?.[1]?.trim();
  return { sources: [videoSource("m3u8", absUrl(m3u8, playerUrl), label, quality)], headers };
}

var ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64ToBinaryString(input) {
  let output = "";
  let buffer = 0;
  let bits = 0;
  for (const char of input) {
    const value = ALPHABET.indexOf(char === "-" ? "+" : char === "_" ? "/" : char);
    if (value < 0) continue;
    buffer = buffer << 6 | value;
    bits += 6;
    if (bits < 8) continue;
    bits -= 8;
    output += String.fromCharCode(buffer >> bits & 255);
    buffer &= (1 << bits) - 1;
  }
  return output;
}

var LETTER_RE = /[a-z]/gi;
function rot13(input) {
  return input.replace(LETTER_RE, (char) => {
    const base = char <= "Z" ? 65 : 97;
    return String.fromCharCode((char.charCodeAt(0) - base + 13) % 26 + base);
  });
}
function shiftChars(input, shift) {
  return Array.from(input, (char) => String.fromCharCode(char.charCodeAt(0) - shift)).join("");
}
function reverse(input) {
  return Array.from(input).reverse().join("");
}

var BOM_RE = /^\uFEFF/;
var STREAM_INF_RE = /#EXT-X-STREAM-INF:([^\r\n]*)\r?\n\s*([^\r\n#][^\r\n]*)/g;
var HEIGHT_RE = /RESOLUTION=\d+x(\d+)/i;
function isPlaylist(text) {
  return text !== null && text.replace(BOM_RE, "").trimStart().startsWith("#EXTM3U");
}
function parseVariants(playlist, masterUrl) {
  return [...playlist.matchAll(STREAM_INF_RE)].map(([, attributes = "", uri = ""]) => {
    const height = parseInt(HEIGHT_RE.exec(attributes)?.[1] ?? "", 10);
    return { url: absUrl(uri.trim(), masterUrl), height: Number.isNaN(height) ? null : height };
  }).sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
}
async function fetchHlsSources(masterUrl, headers, label) {
  const playlist = await fetchText(masterUrl, { headers });
  if (!isPlaylist(playlist)) return [];
  const variants = parseVariants(playlist, masterUrl);
  if (variants.length === 0) return [videoSource("m3u8", masterUrl, label)];
  return variants.map(({ url, height }, index) => videoSource("m3u8", url, label, height ? `${height}p` : `Auto ${index + 1}`));
}

var JSON_SCRIPT = 'script[type="application/json"]';
var PAYLOAD_RE = /\["([\s\S]*)"\]/;
var REDIRECT_RE = /window\.location\.href\s*=\s*'([^']+)';/;
var NOISE_RE = /@\$|\^\^|~@|%\?|\*~|!!|#&|_/g;
var CHAR_SHIFT = 3;
function decryptVoePayload(payload) {
  const cleaned = rot13(payload).replace(NOISE_RE, "");
  const decoded = reverse(shiftChars(base64ToBinaryString(cleaned), CHAR_SHIFT));
  return parseJson(base64ToBinaryString(decoded));
}
async function fetchPage(url) {
  const origin = originOf(url);
  const html = origin ? await fetchText(url, { headers: { Referer: `${origin}/` } }) : null;
  return html ? { html, url } : null;
}
async function fetchPlayerPage(playerUrl) {
  const page = await fetchPage(playerUrl);
  const redirect = page ? REDIRECT_RE.exec(firstText(page.html, "script") ?? "")?.[1] : void 0;
  return redirect ? fetchPage(absUrl(redirect, playerUrl)) : page;
}
async function extractVoe(playerUrl, label) {
  const page = await fetchPlayerPage(playerUrl);
  const encoded = page ? PAYLOAD_RE.exec(firstText(page.html, JSON_SCRIPT)?.trim() ?? "")?.[1] : void 0;
  const data = encoded ? decryptVoePayload(encoded) : null;
  const origin = page ? originOf(page.url) : null;
  if (!data || !origin) return noSources();
  const headers = { Referer: `${origin}/` };
  const hls = data.source ? await fetchHlsSources(data.source, headers, label) : [];
  if (hls.length > 0) return { sources: hls, headers };
  return data.direct_access_url ? { sources: [videoSource("mp4", data.direct_access_url, label)], headers } : noSources();
}

var EXTRACTORS = {
  "uqload": extractUqload,
  "vidmoly": extractVidmoly,
  "voe": extractVoe
};
var EXTRACTOR_ALIASES = {};

var EXTRACTOR_BY_NAME = new Map([
  ...Object.entries(EXTRACTORS),
  ...Object.entries(EXTRACTOR_ALIASES).flatMap(([alias, id]) => EXTRACTORS[id] ? [[alias, EXTRACTORS[id]]] : [])
]);
var EXTRACTOR_NAMES = [...EXTRACTOR_BY_NAME.keys()].sort((a, b) => b.length - a.length);
function extractorNames() {
  return Object.keys(EXTRACTORS);
}
function findExtractor(serverName) {
  const name = serverName.toLowerCase();
  const matched = EXTRACTOR_NAMES.find((candidate) => name.includes(candidate));
  return matched === void 0 ? void 0 : EXTRACTOR_BY_NAME.get(matched);
}
function hasExtractor(serverName) {
  return findExtractor(serverName) !== void 0;
}
async function extract(serverName, playerUrl, label) {
  const extractor = findExtractor(serverName);
  return extractor ? extractor(playerUrl, label) : noSources();
}

var CACHE_TTL_MS = 6 * 60 * 60 * 1e3;
var ANIME_META_RE = /\banime\b/i;
var JS_TOKEN_RE = /(["'])(?:\\.|(?!\1)[^\\\n])*\1|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
var EPS_ARRAY_RE = /(?:var|let|const)\s+eps\d+\s*=\s*\[((?:[^\]"']|"[^"]*"|'[^']*')*)\]/g;
var QUOTED_RE = /(["'])(.*?)\1/g;
var LECTEURS_RE = /lecteursInfos\s*=\s*(\{[\s\S]*?\})\s*;/;
var EPS_DECL_RE = /(?:var|let|const)\s+eps\d+\s*=\s*\[/;
var EPS_META_RE = /epsMeta\s*=\s*(\{[\s\S]*?\})\s*;/;
var EPS_TOKEN_RE = /epsJeton\s*=\s*(["'])(.*?)\1/;
var LINK_REF_RE = /^lien:(\d+)$/;
var WWW_RE = /^www\./;
var PANNEAU_CALL_RE = /^[ \t]*panneauAnime\(\s*(?:"([^"]*)"|'([^']*)')\s*,\s*(?:"([^"]*)"|'([^']*)')/gm;
var BLOCK_COMMENT_RE = /\/\*[\s\S]*?\*\//g;
var EPISODE_RANGE_RE = /\[\s*[EÉ]pisodes?\s+(\d+)\s+[àa]\s+\d+\s*\]/i;
var LANGUES_RE = /languesDispo\s*=\s*(\[[^\]]*\])/;
function searchTitle(heading) {
  let title = "";
  let markOnLeft = false;
  heading.contents().each((_, node) => {
    const text = node.text();
    if (!text) return;
    const isMark = node.is("mark");
    title = isMark === markOnLeft ? title + text : joinPieces(title, text, markOnLeft);
    markOnLeft = isMark;
  });
  return normalizeText(title);
}
function resolveUrl(path, base) {
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith("//")) return `https:${path}`;
  if (path.startsWith("/")) return `${WEBSITE}${path}`;
  return `${base.slice(0, base.lastIndexOf("/") + 1)}${path.replace(/^\.\//, "")}`;
}
function splitSeasonPath(path) {
  const [rawPath = "", rawStart = ""] = path.split("#");
  const segments = trimLeadingSlashes(rawPath).split("/").filter(Boolean);
  const lang = segments.pop();
  const start = Number.parseInt(rawStart, 10);
  return lang && segments.length > 0 ? { base: segments.join("/"), lang, start: start >= 1 ? start : 1 } : null;
}
function parseEpisodeStart(name) {
  const start = Number.parseInt(EPISODE_RANGE_RE.exec(name ?? "")?.[1] ?? "", 10);
  return start >= 1 ? start : 1;
}
function pageUrl(base, lang) {
  return `${WEBSITE}/${base}/${lang}/`;
}
function serverNameFor(host, lecteurs) {
  const name = host.toLowerCase();
  return (lecteurs[name] ?? lecteurs[name.replace(WWW_RE, "")])?.nom ?? name;
}
function parseAvailableLangs(html) {
  const script = scriptContaining(html, "languesDispo");
  const raw = script ? LANGUES_RE.exec(script)?.[1] : void 0;
  const langs = raw ? parseJson(raw) : null;
  return (langs ?? []).filter((lang) => typeof lang === "string");
}
function parseLecteurs(html) {
  const script = scriptContaining(html, "lecteursInfos");
  const raw = script ? LECTEURS_RE.exec(script)?.[1] : void 0;
  return (raw ? parseJson(raw) : null) ?? {};
}
function parseSeasonLinks(html) {
  const script = scriptContaining(html, EPS_DECL_RE);
  if (!script) return null;
  const source = script.replace(JS_TOKEN_RE, (match) => match.startsWith("/") ? "" : match);
  const token = EPS_TOKEN_RE.exec(source)?.[2];
  if (!token) return null;
  const lists = [...source.matchAll(EPS_ARRAY_RE)].map(([, body = ""]) => [...body.matchAll(QUOTED_RE)].map(([, , ref = ""]) => LINK_REF_RE.exec(ref)?.[1] ?? ""));
  const meta = parseJson(EPS_META_RE.exec(source)?.[1] ?? "") ?? {};
  return { lists, meta, token };
}
var Provider = class {
  constructor() {
    this.cachePage = createTtlCache(CACHE_TTL_MS);
    this.cacheLang = createTtlCache(CACHE_TTL_MS);
  }
  getSettings() {
    return {
      episodeServers: episodeServerList(extractorNames()),
      supportsDub: true
    };
  }
  async search(opts) {
    const html = await fetchForm(`${WEBSITE}/template-php/defaut/fetch.php`, { query: opts.query });
    if (!html) return [];
    const animes = [];
    LoadDoc(html)("a.asn-search-result").each((_, block) => {
      const href = block.attr("href");
      const meta = getText(block.find("p.asn-search-meta").first());
      const title = searchTitle(block.find("h3.asn-search-result-title").first());
      if (!href || !title || !ANIME_META_RE.test(meta)) return;
      animes.push({ url: resolveUrl(href, `${WEBSITE}/`), title });
    });
    const groups = await Promise.all(animes.map((anime) => this.findSeasons(anime.url, anime.title)));
    const seen = new Set();
    return groups.flat().filter((result) => {
      if (seen.has(result.id)) return false;
      seen.add(result.id);
      return true;
    });
  }
  async findEpisodes(id) {
    const season = splitSeasonPath(id);
    if (!season) return [];
    const links = await this.loadLang(season.base, season.lang);
    const count = Math.max(0, ...(links?.lists ?? []).map((list) => list.length));
    return Array.from({ length: count }, (_, index) => {
      const number = season.start + index;
      const episodeId = JSON.stringify({ base: season.base, lang: season.lang, index });
      return { id: episodeId, number, url: `${season.base}/${season.lang}`, title: `Episode ${number}` };
    });
  }
  async findEpisodeServer(episode, server) {
    const episodeInfo = parseJson(episode.id);
    if (!episodeInfo) return emptyServer(server);
    const serversMap = await this.getServers(episodeInfo);
    return resolveEpisodeServer(
      serversMap,
      server,
      async (name, { id, lang }) => {
        const url = await this.resolveLink(episodeInfo.base, lang, id);
        return url ? extract(name, url, lang.toUpperCase()) : noSources();
      },
      hasExtractor
    );
  }
  fetchPage(url) {
    return this.cachePage(url, () => fetchText(url));
  }
  async findSeasons(catalogueUrl, title) {
    const html = await this.fetchPage(catalogueUrl);
    if (!html) return [];
    const base = catalogueUrl.endsWith("/") ? catalogueUrl : `${catalogueUrl}/`;
    const panels = [];
    LoadDoc(html)("a.oe-panneau").each((_, block) => {
      const href = block.attr("href");
      if (!href || block.is(".oe-panneau-scan")) return;
      panels.push({ href, name: getText(block.find("span.oe-panneau-nom").first()) || null, start: 1 });
    });
    const entries = panels.length > 0 ? panels : [...html.replace(BLOCK_COMMENT_RE, "").matchAll(PANNEAU_CALL_RE)].map((match) => {
      const name = decodeEntities(match[1] ?? match[2] ?? "").trim() || null;
      return { href: match[3] ?? match[4] ?? "", name, start: parseEpisodeStart(name) };
    });
    return entries.flatMap(({ href, name, start }) => {
      if (!href) return [];
      const url = resolveUrl(href, base);
      const path = relativePath(url);
      if (!splitSeasonPath(path)) return [];
      return [{
        id: start > 1 ? `${path}#${start}` : path,
        title: name ? `${title}: ${name}` : title,
        url,
        subOrDub: "both"
      }];
    });
  }
  async getServers(episodeInfo) {
    var _a;
    const firstHtml = await this.fetchPage(pageUrl(episodeInfo.base, episodeInfo.lang));
    if (!firstHtml) return {};
    const langs = parseAvailableLangs(firstHtml);
    const lecteurs = parseLecteurs(firstHtml);
    const seasons = await Promise.all(
      (langs.length > 0 ? langs : [episodeInfo.lang]).map(async (lang) => ({ lang, links: await this.loadLang(episodeInfo.base, lang) }))
    );
    const servers = {};
    for (const { lang, links } of seasons) {
      for (const list of links?.lists ?? []) {
        const id = list[episodeInfo.index];
        const host = id ? links?.meta[id]?.[0] : void 0;
        if (id && host) (servers[_a = serverNameFor(host, lecteurs)] ?? (servers[_a] = [])).push({ id, lang });
      }
    }
    return servers;
  }
  loadLang(base, lang) {
    return this.cacheLang(`${base}/${lang}`, async () => {
      const html = await this.fetchPage(pageUrl(base, lang));
      return html ? parseSeasonLinks(html) : null;
    });
  }
  async resolveLink(base, lang, id) {
    const links = await this.loadLang(base, lang);
    if (!links) return null;
    const query = new URLSearchParams({ j: links.token, l: id }).toString();
    const data = await fetchJson(`${WEBSITE}/api/lien.php?${query}`, { noCloudflareBypass: true });
    return data?.u ?? null;
  }
};
