(() => {
  'use strict'
  const config = window.WRAPPED, albums = [...config.months, config.willow]
  const $ = id => document.getElementById(id)
  const music = new window.WrappedMusic(config.music)
  const duration = Math.max(2000, config.slideDuration || 2600), fade = 300
  const views = { calendar: $('calendar-view'), player: $('player-view'), stats: $('stats-view') }
  let gallery = {}, soundtracks = {}, stats = [], demo = false, view = 'calendar', albumIndex = 0, photoIndex = 0
  let playing = true, desiredSound = false, soundOperation = 0, requestId = 0, transitionId = 0
  let timer = null, deadline = 0, remaining = duration, transitioning = false, ready = false, touch = null, started = false
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node }
  const items = index => gallery[albums[index].id] || []
  music.onTrackError = () => notify('This soundtrack could not play. Using the instrumental.')
  function selectMusic(index) {
    if (music.setSource(soundtracks[albums[index].id] || config.music.source || null) && desiredSound) setSound(true)
  }
  function showStats() {
    const defaults = [
      ['states_traveled', 'States traveled to'],
      ['longest_bike_ride', 'Longest bike ride'],
      ['longest_walk', 'Longest walk'],
      ['furthest_destination', 'Furthest destination'],
      ['total_miles_biked', 'Total miles biked'],
      ['new_cities_visited', 'New cities visited'],
      ['trips_taken', 'Trips taken'],
      ['concerts_attended', 'Concerts attended'],
    ]
    const entries = defaults.map(([id, label]) => ({ label, value: stats.find(stat => stat.id === id)?.value || '' }))
    $('stats-list').replaceChildren(...entries.map(stat => {
      const row = el('div', 'stat-row'); row.append(el('dt', '', stat.label), el('dd', '', stat.value || 'Not entered')); return row
    }))
    setView('stats')
  }
  function theme(node, album) {
    node.style.setProperty('--month-color', album.color)
  }
  function notify(message) {
    $('notice').textContent = message; $('notice').hidden = false
    clearTimeout(notify.timer); notify.timer = setTimeout(() => { $('notice').hidden = true }, 5000)
  }
  function updateSound() {
    const on = desiredSound && music.playing
    $('sound-toggle').setAttribute('aria-label', on ? 'Turn music off' : 'Turn music on')
    $('sound-toggle').setAttribute('aria-pressed', String(on)); $('sound-label').textContent = on ? 'Sound on' : 'Sound off'
  }
  async function setSound(on) {
    desiredSound = on; const operation = ++soundOperation
    try {
      if (on) await music.play(); else await music.pause()
      if (operation !== soundOperation) { if (!desiredSound) await music.pause(); return }
    } catch { desiredSound = false; notify('Music could not start. You can keep watching, or tap Sound to try again.') }
    updateSound()
  }
  function cancelTiming() {
    clearTimeout(timer); timer = null; ++transitionId
    if (transitioning) {
      $('photo-stage').firstElementChild?.classList.remove('is-leaving')
      remaining = Math.max(500, remaining); transitioning = false
    }
  }
  function setView(next) {
    view = next; document.body.dataset.view = next
    Object.entries(views).forEach(([key, node]) => { node.hidden = key !== next })
    if (next !== 'player') { cancelTiming(); ++requestId; ready = false }
    window.scrollTo(0, 0)
  }
  function target(delta) {
    const photos = items(albumIndex)
    if (delta > 0) {
      if (photoIndex + 1 < photos.length) return [albumIndex, photoIndex + 1]
      if (albumIndex < config.months.length - 1) return [albumIndex + 1, 0]
      return null
    }
    if (photoIndex > 0) return [albumIndex, photoIndex - 1]
    if (albumIndex > 0 && albumIndex < config.months.length) return [albumIndex - 1, Math.max(0, items(albumIndex - 1).length - 1)]
    return false
  }
  function navigate(delta) {
    if (view !== 'player') return
    const next = target(delta)
    if (next === false) return
    if (next === null) { if (albumIndex === config.months.length - 1) showStats(); else setView('calendar'); return }
    showPhoto(...next)
  }
  function schedule() {
    clearTimeout(timer)
    if (!playing || document.hidden || view !== 'player' || !ready) return
    deadline = performance.now() + remaining
    timer = setTimeout(async () => {
      const operation = ++transitionId
      transitioning = true; $('photo-stage').firstElementChild?.classList.add('is-leaving')
      await new Promise(resolve => setTimeout(resolve, fade))
      if (operation !== transitionId || !playing || document.hidden || view !== 'player') return
      transitioning = false; navigate(1)
    }, remaining)
  }
  function updatePlayback() {
    const paused = !playing || document.hidden
    views.player.dataset.paused = String(paused)
    $('pause').setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow')
    $('pause-label').textContent = playing ? 'Pause' : 'Play'
  }
  function suspendTiming() {
    if (timer && !transitioning) remaining = Math.max(0, deadline - performance.now())
    cancelTiming()
  }
  function togglePlayback() {
    if (playing) suspendTiming()
    playing = !playing; updatePlayback()
    if (playing) schedule()
  }
  function imageReady(photo) {
    return new Promise(resolve => {
      const image = new Image()
      image.onload = () => resolve(true); image.onerror = () => resolve(false); image.src = photo.src
      if (image.complete) resolve(image.naturalWidth > 0)
    })
  }
  function fitPhoto() {
    const image = $('photo-stage').querySelector('.slide-image'), mat = image?.parentElement
    if (!image?.naturalWidth) return
    const scale = Math.min($('photo-stage').clientWidth / image.naturalWidth, $('photo-stage').clientHeight / image.naturalHeight)
    mat.style.width = Math.floor(image.naturalWidth * scale) + 'px'
    mat.style.height = Math.floor(image.naturalHeight * scale) + 'px'
  }
  async function showPhoto(nextAlbum, nextPhoto) {
    cancelTiming(); ready = false; remaining = duration
    const operation = ++requestId
    albumIndex = nextAlbum; photoIndex = nextPhoto
    selectMusic(albumIndex)
    const album = albums[albumIndex], photos = items(albumIndex), photo = photos[photoIndex]
    theme(views.player, album); document.documentElement.style.setProperty('--accent', album.color)
    $('month-name').textContent = album.label
    $('prev').disabled = target(-1) === false
    $('slide-status').textContent = photos.length ? `${photoIndex + 1} / ${photos.length}` : ''
    $('photo-title').textContent = photo?.title || ''
    $('photo-stage').setAttribute('aria-busy', 'true')
    const loaded = photo ? await imageReady(photo) : true
    if (operation !== requestId || view !== 'player') return
    const layer = el('div', 'photo-layer')
    layer.addEventListener('animationend', event => { if (event.target === layer && event.animationName === 'photo-in') layer.classList.add('is-settled') })
    if (!photo) {
      layer.append(el('p', 'empty-month', 'No photos yet.'))
    } else if (!loaded) {
      layer.append(el('p', 'empty-month', 'This photo could not load. The slideshow will keep going.'))
    } else {
      const mat = el('div', 'photo-mat'), image = el('img', 'slide-image'); image.src = photo.src; image.alt = photo.title || `A ${album.label} memory`; image.draggable = false
      mat.append(image); layer.append(mat); image.addEventListener('load', fitPhoto, { once: true })
      if (photo.location) {
        const location = el('div', 'location-tag')
        location.append(el('span', '', photo.location)); mat.append(location)
      }
    }
    $('photo-stage').replaceChildren(layer); fitPhoto(); $('photo-stage').setAttribute('aria-busy', 'false')
    const fill = $('time-fill'); fill.classList.remove('is-running'); void fill.offsetWidth
    fill.style.setProperty('--duration', duration + 'ms'); fill.classList.add('is-running')
    ready = true; updatePlayback(); schedule()
    const upcoming = target(1)
    if (upcoming) { const photo = items(upcoming[0])[upcoming[1]]; if (photo) { const image = new Image(); image.src = photo.src } }
  }
  function openAlbum(index) {
    if (!albums[index]) return
    selectMusic(index)
    // Music starts synchronously from this click, before any image download.
    if (!started) { setSound(true); started = true }
    playing = true; setView('player'); showPhoto(index, 0)
  }
  function renderCalendar() {
    $('month-grid').replaceChildren(...config.months.map((month, index) => {
      const button = el('button', 'month-tile'); button.setAttribute('aria-label', `Start from ${month.label}`); theme(button, month)
      const name = el('span', 'month-label'); name.append(el('span', 'full-label', month.label), el('span', 'short-label', month.short))
      button.append(name); button.addEventListener('click', () => openAlbum(index)); return button
    }))
    $('start').disabled = false; $('willow').disabled = false; $('stats').disabled = false
  }
  function demoGallery() {
    const seasons = ['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter']
    const result = {}
    config.months.forEach((month, index) => {
      const season = seasons[index]
      result[month.id] = [0,1,2].map((_, i) => ({ src: `assets/demo/${season}-${i % 2}.svg`, title: `${month.short.toLowerCase()}${i + 1}`, location: '' }))
    })
    result.willow = [0,1,0].map((n, i) => ({ src: `assets/demo/willow-${n}.svg`, title: `willow${i + 1}`, location: '' }))
    return result
  }
  $('start').addEventListener('click', () => openAlbum(0))
  $('willow').addEventListener('click', () => openAlbum(config.months.length))
  $('stats').addEventListener('click', showStats)
  $('home').addEventListener('click', () => setView('calendar'))
  $('prev').addEventListener('click', () => navigate(-1)); $('next').addEventListener('click', () => navigate(1))
  $('pause').addEventListener('click', togglePlayback)
  $('sound-toggle').addEventListener('click', () => setSound(!desiredSound))
  document.addEventListener('keydown', event => {
    if (view !== 'player' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return
    if (event.key === 'ArrowRight') { event.preventDefault(); navigate(1) }
    if (event.key === 'ArrowLeft') { event.preventDefault(); navigate(-1) }
    if (event.key === 'Escape') setView('calendar')
    if (event.code === 'Space' && document.activeElement === document.body) { event.preventDefault(); togglePlayback() }
  })
  $('photo-stage').addEventListener('pointerdown', event => { if (event.isPrimary) touch = { x: event.clientX, y: event.clientY } })
  $('photo-stage').addEventListener('pointerup', event => {
    if (!touch || !event.isPrimary) return
    const dx = event.clientX - touch.x, dy = event.clientY - touch.y; touch = null
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) navigate(dx < 0 ? 1 : -1)
  })
  $('photo-stage').addEventListener('pointercancel', () => { touch = null })
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { suspendTiming(); updatePlayback(); await music.pause(); updateSound() }
    else { updatePlayback(); schedule(); if (desiredSound) { try { await music.play() } catch { desiredSound = false }; updateSound() } }
  })
  new ResizeObserver(fitPhoto).observe($('photo-stage'))
  fetch('./assets/gallery.json', { cache: 'no-cache' }).then(response => { if (!response.ok) throw new Error('Gallery unavailable'); return response.json() })
    .then(data => { gallery = data.albums || {}; soundtracks = data.music || {}; stats = data.stats || []; demo = !albums.some(album => gallery[album.id]?.length); if (demo) gallery = demoGallery() })
    .catch(() => { demo = true; gallery = demoGallery(); notify('The photo list could not load. Showing test images for now.') })
    .finally(renderCalendar)
})()
