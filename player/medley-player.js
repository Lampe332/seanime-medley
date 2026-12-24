// Medley fills the player's "Quality" menu with languages. This plugin gives that menu the
// headphones button and the title it should have. It also switches to the right audio track when
// the picked language is one of several in the same video, that needs the playback permission.
// The second menu above the player goes away.
// All of it only while Medley is the selected provider.
function init() {
  $ui.register((ctx) => {
    const film = 'path[d="M7 3v18"]'
    const phones = 'path[d^="M3 14h3a2 2 0 0 1 2 2v3"]'
    const icon = (shapes) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E${shapes}%3C/svg%3E")`
    const headphones = icon("%3Cpath d='M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3'/%3E")
    const button = (mark, image) => `
      svg.vc-control-button-icon:has(> ${mark}){background:currentColor;-webkit-mask:${image} center/contain no-repeat;mask:${image} center/contain no-repeat}
      svg.vc-control-button-icon:has(> ${mark}) > *{display:none}`
    const title = (mark, text) => `
      body:has([aria-haspopup][data-state="open"] ${mark}) [data-vc-element="menu-title"]{font-size:0}
      body:has([aria-haspopup][data-state="open"] ${mark}) [data-vc-element="menu-title"]::after{content:"${text}";font-size:.875rem}`
    // Seanime lists the entries upside down. Its own button for the tracks of one video goes away,
    // Medley's menu has them all.
    const css = button(film, headphones) + title(film, "Audio") + `
      [aria-haspopup]:has(svg.vc-control-button-icon > ${phones}){display:none}
      body:has([aria-haspopup][data-state="open"] ${film}) [data-vc-element="menu"] [data-vc-element="setting-select"]{display:flex;flex-direction:column-reverse}`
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
      const about = info.onlinestreamParams || {}
      // The numbers in here arrive as objects, even a 0 would count as true.
      const start = JSON.parse(JSON.stringify(info.initialState || null))
      const episode = [event.clientId, about.mediaId, about.episodeNumber].join("/")
      if (about.provider !== "klangspur" || !start || episode !== spot.episode) { spot.time = 0 }
      spot.episode = episode
      if (about.provider === "klangspur" && start?.currentTime) { spot.time = start.currentTime }
      current = { id: event.playbackId, ours: about.provider === "klangspur", back: 0, resumed: 0, ready: false, waiting: spot.time > 0, lost: spot.time > 0 && !start.currentTime }
      unwatch()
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
      current.ready = true
      unwatch()
      if (current.lost && event.currentTime < 1) { ctx.videoCore.seekTo(spot.time) }
      current.lost = false
    }
    // The player reports every second and after each jump. A new video may report its beginning
    // before it is at the position.
    const moved = (event) => {
      if (event.playbackId !== current.id || !current.ready || (current.waiting && event.currentTime < 1)) { return }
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

    const menus = 'button[role="combobox"]'
    const provider = '.UI-BasicField__field:has(> * button[role="combobox"].rounded-full.rounded-l-none)'
    const server = provider + ' + .UI-BasicField__field:has(button[role="combobox"])'
    // The languages are in the player, so the second menu above it has nothing left to offer.
    const tidy = server + "{display:none}"
    let style = null
    let shown = ""
    // Medley 0.22 and newer writes one of these texts into the menu above the player: "Languages: in
    // the player" or, if there is only one, "Japanese only". Then the player's menu holds resolutions
    // and stays as it is. An older Medley has its languages above the player, so nothing changes.
    // Seanime only reports the menus that changed, so all of them are read again.
    const check = async () => {
      if (!style) { return }
      const read = async (at) => (await ctx.dom.query(at, { withInnerHTML: true })).map((item) => item.innerHTML || "").join(" ")
      const picked = await read(provider)
      const above = await read(server)
      const languages = /Languages: (?:bottom right )?in the player/.test(above)
      // Before the episode is loaded there is no second menu yet. It must not flash up.
      const hide = !picked || (picked.includes("Medley") && (!above || languages || / only\b/.test(above)))
      const next = (hide ? tidy : "") + (languages ? css : "")
      if (next !== shown) {
        shown = next
        style.setInnerHTML(next)
      }
    }
    // The plugin lives in the server and outlasts the page. Each page load needs its own style.
    ctx.dom.onReady(async () => {
      style = await ctx.dom.createElement("style")
      shown = ""
      await check()
    })
    ctx.dom.observe(menus, () => { void check() })
  })
}
