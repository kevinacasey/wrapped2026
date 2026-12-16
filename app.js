(() => {
  'use strict'
  const config = window.WRAPPED, albums = [...config.months, config.willow]
  const $ = id => document.getElementById(id)
  const music = new window.WrappedMusic(config.music)
  const duration = Math.max(2000, config.slideDuration || 2600), fade = 300
  const views = { calendar: $('calendar-view'), player: $('player-view'), end: $('end-view') }
  let gallery = {}, demo = false, view = 'calendar', albumIndex = 0, photoIndex = 0
  let playing = true, desiredSound = false, soundOperation = 0, requestId = 0, transitionId = 0
  let timer = null, deadline = 0, remaining = duration, transitioning = false, ready = false, touch = null, started = false
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node }
  const items = index => gallery[albums[index].id] || []
  function theme(node, album) {
    node.style.setProperty('--month-color', album.color)
    node.style.setProperty('--month-font', album.font)
    node.style.setProperty('--month-style', album.style)
    node.style.setProperty('--month-weight', album.weight)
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
    if (next === null) { setView('end'); return }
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
    $('pause-icon').textContent = playing ? 'Ⅱ' : '▶'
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
      const empty = el('div', 'empty-month'); empty.append(el('strong', '', album.label), el('span', '', album.id === 'willow' ? 'No photos here yet.' : 'No photos for this month yet.')); layer.append(empty)
    } else if (!loaded) {
      layer.append(el('p', 'empty-month', 'This photo could not load. The slideshow will keep going.'))
    } else {
      const mat = el('div', 'photo-mat'), image = el('img', 'slide-image'); image.src = photo.src; image.alt = photo.title || `A ${album.label} memory`; image.draggable = false
      mat.append(image); layer.append(mat); image.addEventListener('load', fitPhoto, { once: true })
      if (photo.location) {
        const location = el('div', 'location-tag')
        location.innerHTML = '<svg viewBox="0 0 20 24" fill="none" aria-hidden="true"><path d="M17 9c0 5-7 12-7 12S3 14 3 9a7 7 0 1 1 14 0Z" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="9" r="2.5" stroke="currentColor" stroke-width="1.6"/></svg>'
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
    // Music starts synchronously from this click, before any image download.
    if (!started) { setSound(true); started = true }
    playing = true; setView('player'); showPhoto(index, 0)
  }
  function renderCalendar() {
    $('month-grid').replaceChildren(...config.months.map((month, index) => {
      const button = el('button', 'month-tile'); button.setAttribute('aria-label', `Start from ${month.label}`); theme(button, month)
      const name = el('span', 'month-label'); name.append(el('span', 'full-label', month.label), el('span', 'short-label', month.short))
      const frame = el('span', 'tile-photo'), photo = items(index)[0]
      if (photo) { const image = el('img'); image.src = photo.src; image.alt = ''; image.loading = 'lazy'; frame.append(image) }
      else frame.append(el('span', 'empty-tile'))
      if (!demo && items(index).length) frame.append(el('span', 'tile-count', `${items(index).length} photos`))
      button.append(name, frame); button.addEventListener('click', () => openAlbum(index)); return button
    }))
    $('demo-label').hidden = !demo; $('start').disabled = false; $('willow').disabled = false
  }
  function demoGallery() {
    const seasons = ['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter']
    const labels = { winter: ['A snowy morning','A winter walk','The long way home'], spring: ['A little fresh air','An afternoon outside','The scenic route'], summer: ['By the water','A slow summer day','One more sunset'], autumn: ['A colorful afternoon','A weekend walk','The golden hour'] }
    const result = {}
    config.months.forEach((month, index) => {
      const season = seasons[index]
      result[month.id] = [0,1,2].map((_, i) => ({ src: `assets/demo/${season}-${i % 2}.svg`, title: labels[season][i], location: ['Sample location · The lake','Sample location · The trail','Sample location · The overlook'][i] }))
    })
    result.willow = [0,1,0].map((n, i) => ({ src: `assets/demo/willow-${n}.svg`, title: ['Chief window watcher','A very important nap','Home is where the cat is'][i], location: 'Sample location · Home' }))
    return result
  }
  $('start').addEventListener('click', () => openAlbum(0))
  $('willow').addEventListener('click', () => openAlbum(config.months.length))
  $('home').addEventListener('click', () => setView('calendar'))
  $('end-calendar').addEventListener('click', () => setView('calendar'))
  $('replay').addEventListener('click', () => openAlbum(0))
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
  $('player-year').textContent = config.year
  new ResizeObserver(fitPhoto).observe($('photo-stage'))
  fetch('./assets/gallery.json', { cache: 'no-cache' }).then(response => { if (!response.ok) throw new Error('Gallery unavailable'); return response.json() })
    .then(data => { gallery = data.albums || {}; demo = !albums.some(album => gallery[album.id]?.length); if (demo) gallery = demoGallery() })
    .catch(() => { demo = true; gallery = demoGallery(); notify('The photo list could not load. Showing test images for now.') })
    .finally(renderCalendar)
})()
