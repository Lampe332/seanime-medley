// Medley puts every language and every resolution of an episode into one menu of Seanime's player.
// This plugin gives that menu two buttons: the headphones show the languages, the film button shows
// the resolutions of the language that is playing. The headphones are a label for the film button,
// so a click on them is a real click on it. It also switches to the right audio track when the
// picked language is one of several in the same video, that needs the playback permission.
// The second menu above the player goes away.
// All of it only while Medley is the selected provider.
// Medley starts an episode with the first choice alone. This plugin then asks it for the other
// languages and tells Seanime to load the list again, and it gets the next episode ready in time.
// A page with a thousand episodes stands still for seconds if rules and observers of a plugin are
// active while it is built. So all that only runs while a video of Medley is on.
function init() {
  $ui.register((ctx) => {
    const film = '[aria-haspopup]:has(svg.vc-control-button-icon > path[d="M7 3v18"])'
    // The page while the menu of the film button is open. A :has inside another one is not valid.
    const opened = 'body:has([aria-haspopup][data-state="open"] svg.vc-control-button-icon > path[d="M7 3v18"])'
    const phones = '[aria-haspopup]:has(svg.vc-control-button-icon > path[d^="M3 14h3a2 2 0 0 1 2 2v3"])'
    const shape = "M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"
    const drawing = (path) => `<svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" class="vc-control-button-icon" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">${path}</svg>`
    const tick = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center/contain no-repeat`
    const audioButton = 'label[data-medley="audio"]'
    const qualityButton = 'label[data-medley="quality"]'
    const list = '[data-vc-element="setting-select"]'
    const part = (name) => `[data-vc-element="setting-select-option-${name}"]`

    // What Medley sent: "German" and, for each resolution, "German · 1080". An older Medley only sends
    // the languages, or only the resolutions of the single one. The latter stays as it is.
    const sort = (names, labels, chosen) => {
      if (!names.length) { return null }
      const entries = names.map((name, at) => {
        const [, language, height] = /^(.+) · (\d+|Original)$/.exec(name) || []
        const split = names.includes(language)
        // Seanime lists the entries upside down.
        return { language: split ? language : name, height: split ? height : "", place: names.length - at, label: labels[at] || "" }
      })
      if (entries.some((entry) => !entry.height && /\d{3}|^(?:auto|default|unknown)?$/i.test(entry.language))) { return null }
      return { entries, language: entries[chosen < 0 ? 0 : chosen].language }
    }
    let ours = false
    // Another provider is picked above the player.
    let other = false
    let heard = false
    const read = (info) => {
      const plain = JSON.parse(JSON.stringify(info || null))
      const sources = plain?.videoSources || []
      ours = plain?.onlinestreamParams?.provider === "klangspur"
      if (!ours) { return null }
      return sort(sources.map((source) => source.resolution || ""), sources.map((source) => source.label), sources.findIndex((source) => source.index === plain.selectedVideoSource))
    }
    // Seanime may load the list again for the same video and tells nobody. The open menu always knows.
    const readMenu = (html) => {
      const options = html.split('data-vc-element="setting-select-option"').slice(1).reverse()
      const text = (option, name) => (new RegExp(`option-${name}"[^>]*>(?:<span[^>]*>)?([^<]*)`).exec(option)?.[1] || "").replace(/&amp;/g, "&")
      return sort(options.map((option) => text(option, "label")), options.map((option) => text(option, "description")), options.findIndex((option) => option.includes("<svg")))
    }

    let now = null
    let mode = "quality"
    let menuId = ""
    const say = (at, text) => `${at}{font-size:0}${at}::after{content:"${text}";font-size:.875rem}`
    // While more languages are on their way.
    let searching = false
    let live = false
    const css = () => {
      if (!live || !now || other) { return "" }
      // The menu keeps its content while it fades out, its button counts as closed by then.
      const menu = `:is(${opened} [data-vc-element="menu"]${menuId ? `,[id="${menuId}"]` : ""})`
      const row = (entry) => `${menu} ${list} > :nth-child(${entry.place})`
      const audio = mode === "audio"
      const rows = now.entries.filter((entry) => audio ? !entry.height : entry.language === now.language)
      let text = `
        ${phones}{display:none}
        ${film} + ${qualityButton} + ${audioButton}{display:flex}
        ${qualityButton}:active{display:block}
        @media (hover:hover){${film}:has(+ ${qualityButton}:hover){opacity:.8}}
        ${say(`${menu} [data-vc-element="menu-title"]`, audio ? "Audio" : "Quality")}
        ${menu} ${list}{display:flex;flex-direction:column-reverse}
        ${menu} ${list} > :not(${rows.map((entry) => `:nth-child(${entry.place})`).join()}){display:none}`
      if (audio) {
        // While the languages are open, the film button switches over and the headphones close them.
        text += `
          ${film}[data-state="open"] + ${qualityButton}{display:block}
          ${film}[data-state="open"] ~ ${audioButton}:not(:active){pointer-events:none}
          ${menu} ${list} ${part("indicator")} > *{display:none}`
        if (searching) { text += `${menu} ${list}::before{content:"Looking for more languages…";padding:.5rem;font-size:.75rem;opacity:.6}` }
        for (const entry of rows.filter((entry) => entry.language === now.language)) {
          text += `${row(entry)} ${part("indicator")}::before{content:"";width:1.125rem;height:1.125rem;background:currentColor;-webkit-mask:${tick};mask:${tick}}`
        }
      } else {
        for (const entry of rows) {
          const height = /(\d+p)$/.exec(entry.label)
          text += say(`${row(entry)} ${part("label")}`, !entry.height ? "Auto" : entry.height === "Original" ? "Original" : entry.height + "p")
          text += entry.height || !height
            ? `${row(entry)} ${part("description")}{display:none}`
            : say(`${row(entry)} ${part("description")} > span`, height[1]).replace(".875rem", ".75rem")
        }
      }
      return text
    }
    // These never change. Without the film button in front of them the own buttons stay invisible.
    const base = `
      ${audioButton},${qualityButton}{display:none;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}
      ${qualityButton}{position:relative;width:0;height:100%}
      ${qualityButton} > span{position:absolute;top:0;right:0;opacity:0}
      [data-vc-element="inline-layout"] [data-episode-grid-item]{content-visibility:auto;contain-intrinsic-size:auto 6rem}`

    // Medley and Seanime are asked the same way the page does it.
    const seanime = "http://127.0.0.1:43211"
    const ask = (path, body) => ctx.fetch(`${seanime}/api/v1/onlinestream/${path}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: seanime }, body: JSON.stringify(body) })
    // Medley reads these words in its search. The time makes each one new.
    const tell = (text) => ask("search", { provider: "klangspur", query: `medley:${text}:${Date.now()}`, dubbed: false })
    // Without this Medley looks for all languages before it starts.
    const announce = () => {
      tell("awake").then((res) => res.ok, () => false).then((ok) => { ctx.setTimeout(announce, ok ? 120000 : 5000) })
    }
    const plain = (name) => name.replace(/[\u2060-\u2064]/g, "")
    const languages = () => now ? now.entries.filter((entry) => !entry.height).length : 0
    const asked = new Set()
    // Medley has no Dub. Seanime still names one here if it was picked for the show earlier, but its page
    // reads the list without it.
    const complete = async (id, episode, about) => {
      // The same video may come back with one language, after the cache was emptied for example. Medley answers
      // from memory if it has the rest already.
      if (asked.has(id) && searching) { return }
      asked.add(id)
      searching = true
      paint()
      let round = 0
      // The usual sources first, then the slow ones.
      for (; round < 2; round++) {
        try {
          await tell(`more:${about.mediaId}:${about.episodeNumber}`)
          const res = await ask("episode-source", { mediaId: about.mediaId, episodeNumber: about.episodeNumber, provider: "klangspur", dubbed: false, refresh: true })
          if (!res.ok || spot.episode !== episode) { break }
          const sources = res.json().data.videoSources
          if (!now || sources.length === now.entries.length) { continue }
          now = sort(sources.map((source) => source.quality), sources.map((source) => source.label), sources.findIndex((source) => source.quality === now.language)) || now
          $app.invalidateClientQuery(["ONLINESTREAM-get-online-stream-episode-source"])
        } catch (error) { break }
        paint()
      }
      // Whoever leaves early and comes back gets another try.
      if (round < 2) { asked.delete(id) }
      if (spot.episode === episode) {
        searching = false
        paint()
      }
    }
    // Four minutes before the end the next episode is looked up. Seanime keeps it for a quarter of an hour.
    let episodes = []
    let about = {}
    const prepare = (event) => {
      const next = about.episodeNumber + 1
      const name = `next/${about.mediaId}/${next}`
      if (!(event.duration > 300) || event.duration - event.currentTime > 240 || asked.has(name) || !episodes.includes(next)) { return }
      asked.add(name)
      ask("episode-source", { mediaId: about.mediaId, episodeNumber: next, provider: "klangspur", dubbed: false }).catch(() => null)
    }

    // Medley writes the number of the track into the address: ...#audio2.m3u8
    let playing = ""
    let tries = 0
    const tune = (event) => {
      const wanted = /(?:#|%23)audio(\d+)\.m3u8/.exec(event.playbackId || "")
      if (!wanted || Number(wanted[1]) === event.trackNumber) { return }
      if (event.playbackId !== playing) {
        playing = event.playbackId
        tries = 0
      }
      // The player sets its own choice while it starts, sometimes twice.
      if (tries++ < 8) { ctx.videoCore.setAudioTrack(Number(wanted[1])) }
    }
    // Seanime takes the position from the video on screen. If the next language is picked while that
    // one still loads, it takes 0 and the episode starts over. Then the last known position is set
    // again. Another episode, or one opened anew, comes without a start position and stays alone.
    const spot = { episode: "", time: 0 }
    // Two more cases need the position. After a video error the player attaches the same video again
    // and that starts at 0. And some videos have no sound in their first seconds: the player waits
    // for it forever, so it is moved past that.
    const gaps = [3, 16]
    let current = { id: "", ready: false, waiting: false, lost: false }
    let watch = null
    const unwatch = () => {
      if (watch) { watch() }
      watch = null
    }
    const nudge = (id, step) => {
      unwatch()
      if (step >= gaps.length) { return }
      watch = ctx.setTimeout(() => {
        watch = null
        if (current.id !== id || current.ready) { return }
        ctx.videoCore.seekTo(spot.time > gaps[step] ? spot.time : gaps[step])
        nudge(id, step + 1)
      }, spot.time > gaps[step] ? 2000 : 5000)
    }
    const loaded = (event) => {
      playing = ""
      const info = event.state?.playbackInfo || {}
      heard = true
      away = false
      now = read(info)
      searching = false
      if (!ours) { rest() }
      if (!open) {
        over = false
        turn("quality")
      }
      renew()
      about = JSON.parse(JSON.stringify(info.onlinestreamParams || {}))
      episodes = JSON.parse(JSON.stringify(info.playlistExternalEpisodeNumbers || []))
      // The numbers in here arrive as objects, even a 0 would count as true.
      const start = JSON.parse(JSON.stringify(info.initialState || null))
      const episode = [event.clientId, about.mediaId, about.episodeNumber].join("/")
      if (about.provider !== "klangspur" || !start || episode !== spot.episode) { spot.time = 0 }
      spot.episode = episode
      if (about.provider === "klangspur" && start?.currentTime) { spot.time = start.currentTime }
      current = { id: event.playbackId, ours: about.provider === "klangspur", back: 0, resumed: 0, ready: false, waiting: spot.time > 0, lost: spot.time > 0 && !start.currentTime }
      unwatch()
      if (!ours || !now) { return }
      // Medley forgets everything when it is loaded again.
      tell("awake").catch(() => null)
      // A video that never starts needs the menu as well.
      ctx.setTimeout(() => { if (!away && current.id === event.playbackId) { wake() } }, 5000)
      // Seanime names what was picked in the menu. It only fits the show it was picked for.
      const picked = now.entries.length > 2 && now.entries.find((entry) => about.quality && (entry.language === about.quality || about.quality.startsWith(entry.language + " · ")))
      if (picked) { tell(`pick:${about.mediaId}:${plain(picked.language)}`).catch(() => null) }
      if (languages() === 1) { complete(event.playbackId, episode, about) }
    }
    // A video from before this run. And if the plugin was loaded again while Seanime runs, Seanime may
    // send it no events any more. Then it has to look for itself.
    const catchUp = () => {
      const info = !heard && ctx.videoCore.getCurrentPlaybackInfo()
      if (!info || !page.includes("entry")) { return }
      if (info.id === current.id) {
        wake()
        return
      }
      loaded({ playbackId: info.id, state: { playbackInfo: info } })
      heard = false
      current.ready = true
      wake()
    }
    // Comes once per start of the video, together with an empty one without a length.
    const metadata = (event) => {
      if (!current.ours || event.playbackId !== current.id || !(event.duration > 0)) { return }
      if (!current.ready) {
        nudge(current.id, 0)
        return
      }
      const time = Math.max(spot.time, current.back)
      if (event.currentTime < 1 && time > 5 && current.resumed < 2) {
        current.resumed++
        current.waiting = true
        spot.time = time
        ctx.videoCore.seekTo(time)
      }
    }
    const ready = (event) => {
      tune(event)
      if (event.playbackId !== current.id) { return }
      if (current.ours && !current.ready) { tell(`plays:${about.mediaId}:${about.episodeNumber}`).catch(() => null) }
      current.ready = true
      if (current.ours) { wake() }
      unwatch()
      if (current.lost && event.currentTime < 1) { ctx.videoCore.seekTo(spot.time) }
      current.lost = false
    }
    // A video that stands still for ten seconds is not worth keeping when the cache is emptied.
    let still = 0
    const watchdog = (event) => {
      still = event.paused || event.currentTime !== spot.time ? 0 : still + 1
      if (still === 10) { tell("stuck").catch(() => null) }
    }
    // The player reports every second and after each jump. A new video may report its beginning
    // before it is at the position.
    const moved = (event) => {
      if (event.playbackId !== current.id || !current.ready || (current.waiting && event.currentTime < 1)) { return }
      if (current.ours) {
        away = false
        wake()
        prepare(event)
        watchdog(event)
      }
      current.waiting = false
      // A 0 may be the first sign of such an error.
      current.back = event.currentTime < 1 ? spot.time : 0
      spot.time = event.currentTime
    }
    ctx.videoCore.addEventListener("video-loaded", loaded)
    ctx.videoCore.addEventListener("video-loaded-metadata", metadata)
    ctx.videoCore.addEventListener("video-can-play", ready)
    ctx.videoCore.addEventListener("video-seeked", moved)
    ctx.videoCore.addEventListener("video-status", moved)
    ctx.videoCore.addEventListener("video-audio-track", tune)
    // It also ends when a video fails. Then the menu is needed most, to pick another one.
    let away = false
    let page = ""
    ctx.videoCore.addEventListener("video-terminated", () => {
      rest()
      ctx.setTimeout(() => { if (!away) { wake() } }, 1000)
    })

    const bar = '[data-vc-element="inline-layout-actions"]'
    const provider = bar + " > .UI-BasicField__field:first-child"
    const server = provider + " + .UI-BasicField__field"
    let style = null
    let shown = ""
    let tidy = server + "{display:none}"
    const paint = () => {
      const next = tidy + base + css()
      if (!style || next === shown) { return }
      shown = next
      style.setInnerHTML(next)
    }

    // The menu is told apart by the button that was pressed. The pointer is on it a moment earlier,
    // so the right content is there before the menu opens.
    let open = false
    let over = false
    let settling = null
    const turn = (next) => {
      if (settling) { settling() }
      settling = null
      if (next === mode) { return }
      mode = next
      paint()
    }
    const settle = () => {
      if (settling) { settling() }
      settling = ctx.setTimeout(() => {
        settling = null
        if (!open) { turn(over ? "audio" : "quality") }
      }, 600)
    }
    // Presses can get lost or arrive in the wrong order, so the opened menu asks where the pointer is.
    const check = async () => {
      const [pointed] = await ctx.dom.query(`${film}:hover,${qualityButton}:hover,${audioButton}:hover`)
      if (open && pointed) { turn(pointed.attributes["data-medley"] === "audio" ? "audio" : "quality") }
    }
    const listen = (button, next) => {
      button.addEventListener("pointerdown", () => { turn(next) })
      button.addEventListener("pointerenter", () => {
        over = next === "audio"
        if (!open) { turn(next) }
      })
      button.addEventListener("pointerleave", () => {
        over = false
        if (!open) { settle() }
      })
    }

    // The player builds its buttons anew for another episode, the small player and a narrow window.
    const place = async (alive) => {
      if (!live) { return }
      const [trigger] = await ctx.dom.query(film)
      if (!trigger) { return }
      const [button] = await ctx.dom.query(film + " button")
      if (!button) { return }
      const look = button.attributes.class || ""
      if (!alive()) { return }
      const fits = `${film} + ${qualityButton}[for="${button.id}"] + ${audioButton}[for="${button.id}"]`
      const [there] = await ctx.dom.query(fits)
      const old = await ctx.dom.query("label[data-medley]")
      if (!alive()) { return }
      if (there && old.length === 2) {
        if (there.attributes.class !== look) { there.setAttribute("class", look) }
        return
      }
      for (const label of old) { label.remove() }
      const audio = await ctx.dom.createElement("label")
      const quality = await ctx.dom.createElement("label")
      if (!alive()) {
        audio.remove()
        quality.remove()
        return
      }
      audio.setAttribute("data-medley", "audio")
      audio.setAttribute("title", "Audio")
      audio.setAttribute("class", look)
      audio.setInnerHTML(`<span class="block">${drawing(`<path d="${shape}"></path>`)}</span>`)
      quality.setAttribute("data-medley", "quality")
      quality.setInnerHTML(`<span class="${look}">${drawing("")}</span>`)
      for (const label of [audio, quality]) {
        label.setAttribute("for", button.id)
        trigger.after(label)
      }
      listen(audio, "audio")
      listen(quality, "quality")
      listen(trigger, "quality")
    }
    // Medley writes one of these texts into the menu above the player: "Languages: in the player" or,
    // if an older one found only one, "Japanese only". A Medley before 0.22 has its languages above
    // the player, so that menu stays. Before the episode is loaded there is no second menu yet. It
    // must not flash up.
    const look = async () => {
      const text = async (at) => (await ctx.dom.query(at, { withInnerHTML: true })).map((item) => item.innerHTML || "").join(" ")
      const picked = await text(provider)
      const above = await text(server)
      other = Boolean(picked) && !picked.includes("Medley")
      const hide = !picked || (picked.includes("Medley") && (!above || /Languages: (?:bottom right )?in the player/.test(above) || / only\b/.test(above)))
      tidy = hide ? server + "{display:none}" : ""
      if (other || !picked) { return }
      // Medley starts by the order of languages in its settings, Sub and Dub make no difference.
      for (const button of await ctx.dom.query(`${bar} > button:not([title]):not([data-medley])`, { withInnerHTML: true })) {
        if (/Switch to (?:dub|sub)/.test(button.innerHTML || "")) { button.setAttribute("data-medley", "switch") }
      }
      tidy += `${bar} > [data-medley="switch"]{display:none}`
    }
    // Every row of an episode list asks all plugins for menu entries, and every answer goes to all rows. With
    // the 1180 episodes of One Piece and a dozen plugins that are millions of calls, the window stood still for
    // half a minute. All rows ask the same, so one question for all of them is enough.
    const rows = `(() => {
      if (window.medleyRows) { return }
      window.medleyRows = true
      const word = "action:episode-grid-item-menu-items:render"
      const send = WebSocket.prototype.send
      let timer = 0
      WebSocket.prototype.send = function (data) {
        if (typeof data === "string" && data.includes(word)) {
          const message = JSON.parse(data).payload || {}
          const events = message.payload?.events || [message]
          if (events.every((event) => event.type === word)) {
            clearTimeout(timer)
            timer = setTimeout(() => { if (this.readyState === 1) { send.call(this, data) } }, 100)
            return
          }
        }
        send.call(this, data)
      }
    })()`
    const merge = async () => {
      const [script, [body]] = await Promise.all([ctx.dom.createElement("script"), ctx.dom.query("body")])
      if (!body) { return }
      script.setText(rows)
      body.append(script)
    }
    const work = async (alive) => {
      const [mine, ...more] = await ctx.dom.query('style[id^="pe-medl"]')
      if (!alive()) { return }
      for (const old of more) { old.remove() }
      // The style of an earlier run is of no use, its listeners are gone.
      if (!mine || mine.id !== style?.id) {
        if (mine) { mine.remove() }
        const fresh = await ctx.dom.createElement("style")
        if (!alive()) {
          fresh.remove()
          return
        }
        style = fresh
        shown = ""
        merge()
      }
      // Only for a video from before this run. Later on Seanime may still name the one before.
      catchUp()
      await look()
      paint()
      await place(alive)
    }
    // Without a page, or while the page changes, nobody answers and the work never ends. So it starts
    // again with everything that happens, and by itself in ever longer steps.
    let run = 0
    let since = 0
    let again = false
    let pause = 3000
    let retry = null
    const start = () => {
      if (since && Date.now() - since < 3000) {
        again = true
        return
      }
      const own = ++run
      since = Date.now()
      again = false
      if (retry) { retry() }
      retry = ctx.setTimeout(() => {
        retry = null
        pause = Math.min(pause * 2, 60000)
        start()
      }, pause)
      work(() => own === run).then(() => {
        if (own !== run) { return }
        since = 0
        pause = 3000
        if (retry) { retry() }
        retry = null
        if (again) { start() }
      })
    }
    const renew = () => {
      pause = 3000
      paint()
      start()
    }
    let watchers = []
    const wake = () => {
      if (live || !ours) { return }
      live = true
      watchers = [
        ctx.dom.observe(film, (elements) => {
          const found = elements[elements.length - 1]?.attributes || {}
          const was = open
          open = found["data-state"] === "open"
          if (open && found["aria-controls"]) { menuId = found["aria-controls"] }
          if (was && !open) { settle() }
          if (open) { check() }
          renew()
        }),
        ctx.dom.observe(`${opened} [data-vc-element="menu"] ${list}`, (elements) => {
          const found = ours && readMenu(elements[elements.length - 1]?.innerHTML || "")
          if (!found) { return }
          now = found
          paint()
        }, { withInnerHTML: true })
      ]
      renew()
    }
    const rest = () => {
      if (!live) { return }
      live = false
      open = false
      menuId = ""
      for (const [stop] of watchers) { stop() }
      watchers = []
      paint()
    }
    // The provider can be changed at any time above the player. One small question every three seconds
    // is far cheaper than an observer.
    let looking = 0
    ctx.setInterval(() => {
      if (!page.includes("entry") || Date.now() - looking < 15000) { return }
      looking = Date.now()
      catchUp()
      look().then(() => {
        looking = 0
        paint()
      })
    }, 3000)
    ctx.screen.onNavigate((event) => {
      page = event.pathname
      looking = 0
      away = true
      rest()
    })
    ctx.screen.loadCurrent()
    // A page that opens with a long list asks a second later, so this cannot wait for its turn in start().
    ctx.dom.onReady(() => {
      merge()
      renew()
    })
    ctx.dom.onMainTabReady(renew)
    announce()
    renew()
  })
}
