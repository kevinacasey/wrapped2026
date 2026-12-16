(() => {
  'use strict'
  const config = window.WRAPPED
  const story = document.querySelector('#story'), stage = document.querySelector('#stage')
  const controls = document.querySelector('#controls'), position = document.querySelector('#position')
  const back = document.querySelector('#back'), next = document.querySelector('#next')
  const progress = document.querySelector('#progress'), dialog = document.querySelector('#chapters-dialog')
  const soundButton = document.querySelector('#sound-toggle'), soundLabel = document.querySelector('#sound-label')
  const music = new window.WrappedMusic(config.music)
  let gallery = {}, slides = [], index = 0, desiredSound = false, touchStart = null, soundOperation = 0
  const colors = { orange: '#ff774d', blue: '#729cfa', pink: '#f0abce', lime: '#d1fc66' }
  const el = (name, className, text) => { const node = document.createElement(name); if (className) node.className = className; if (text != null) node.textContent = text; return node }
  const svg = (body, viewBox = '0 0 300 300') => `<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true">${body}</svg>`
  const art = {
    meals: svg('<g transform="rotate(-12 150 150)"><circle cx="150" cy="148" r="108" fill="#f7f0d9" stroke="#19221e" stroke-width="2"/><circle cx="150" cy="148" r="81" stroke="#19221e" stroke-width="2"/><path d="M120 120c22-17 62-5 54 21-7 22-45 2-34-12 12-16 57 12 34 38-23 25-73 3-65-26" stroke="#d94c32" stroke-width="13" stroke-linecap="round"/><path d="m128 174 18-4m25-53 14 8" stroke="#55854d" stroke-width="7" stroke-linecap="round"/><path d="M20 78v135m-8-135v35q8 20 16 0V78m248 0v135m-7-135v64h7" stroke="#19221e" stroke-width="5" stroke-linecap="round"/></g><path d="m229 22 4 13 13 4-13 4-4 13-4-13-13-4 13-4Z" fill="#19221e"/>'),
    trips: svg('<g transform="rotate(8 150 150)"><rect x="56" y="42" width="188" height="218" rx="6" fill="#f5f0e6" stroke="#19221e" stroke-width="2"/><path d="M69 58h162v142H69Z" fill="#cbd9f5"/><circle cx="195" cy="91" r="19" fill="#ffb16b"/><path d="m69 174 55-62 44 49 25-29 38 42v26H69Z" fill="#557556"/><path d="M105 224h90m-78 13h66" stroke="#19221e" stroke-width="2"/></g><path d="M33 77q-31 118 80 161" stroke="#19221e" stroke-width="2" stroke-dasharray="5 7"/><path d="m236 49 29 7-19 6 4 19-14-32Z" fill="#19221e"/>'),
    willow: svg('<path d="M94 91 65 37q-7-9-10 5l-7 106c-3 64 36 114 102 114s105-50 102-114l-7-106q-3-14-10-5l-29 54c-31-17-81-17-112 0Z" fill="#f6f0df" stroke="#19221e" stroke-width="2"/><path d="m63 68 18 28-21 13Zm174 0-18 28 21 13Z" fill="#d98baa"/><path d="M80 150q20-14 37 0m65 0q20-14 37 0" stroke="#19221e" stroke-width="6" stroke-linecap="round"/><path d="m138 176 12 11 12-11Z" fill="#cb7498"/><path d="M150 187v9m-15 1q15 15 30 0" stroke="#19221e" stroke-width="3" stroke-linecap="round"/><path d="m42 178 43 6m-48 14 45-4m176-16-43 6m48 14-45-4" stroke="#19221e" stroke-width="2" stroke-linecap="round"/><path d="m225 14 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z" fill="#19221e"/>'),
    events: svg('<g transform="rotate(-9 150 150)"><path d="M57 66h186v55a21 21 0 0 0 0 42v68H57v-68a21 21 0 0 0 0-42Z" fill="#f5f0e6" stroke="#19221e" stroke-width="2"/><path d="M187 76v145" stroke="#19221e" stroke-width="2" stroke-dasharray="5 7"/><path d="m120 96 9 25 26-1-20 17 9 25-23-13-21 16 6-26-22-14 27-2Z" fill="#f0abce" stroke="#19221e" stroke-width="2"/><path d="M82 190h76m-76 13h50m76-103v88m7-88v88m7-88v88" stroke="#19221e" stroke-width="3"/></g><path d="m36 44 13-9m-10 28-15-3m228-11 14 12m-8-29 9-3" stroke="#19221e" stroke-width="3" stroke-linecap="round"/>'),
    finale: svg('<path d="M150 249S35 181 35 102C35 40 110 29 150 84c40-55 115-44 115 18 0 79-115 147-115 147Z" fill="#d1fc66"/><path d="m67 121 63 25 109-57" stroke="#19221e" stroke-width="2"/><path d="m47 28 5 15 15 5-15 5-5 15-5-15-15-5 15-5Zm200 193 5 15 15 5-15 5-5 15-5-15-15-5 15-5Z" fill="#f0abce"/>'),
  }
  function artwork(chapter, className = '') { const node = el('div', className); node.innerHTML = art[chapter] || art.finale; return node }
  function loadImage(photo, className = '') {
    const image = el('img', className); image.src = photo.src; image.alt = photo.title || 'A memory from our year'
    image.decoding = 'async'; image.draggable = false
    image.addEventListener('error', () => { image.replaceWith(el('div', 'photo-error', 'This photo could not load. You can keep going.')) }, { once: true })
    return image
  }
  function makeSlides() {
    slides = [{ type: 'cover' }]
    config.chapters.forEach(chapter => {
      slides.push({ type: 'chapter', chapter })
      ;(gallery[chapter.id] || []).forEach((photo, photoIndex) => slides.push({ type: 'photo', chapter, photo, photoIndex }))
    })
    slides.push({ type: 'finale' })
  }
  function openChapters() { if (!dialog.open) dialog.showModal() }
  function closeChapters() { dialog.close() }
  function progressKey(slide) { return slide.chapter?.id || slide.type }
  function updateNavigation() {
    const current = slides[index], keys = ['cover', ...config.chapters.map(c => c.id), 'finale']
    const group = keys.indexOf(progressKey(current))
    progress.replaceChildren(...keys.map((key, i) => {
      const button = el('button', `progress-step${i === group ? ' is-current' : i < group ? ' is-done' : ''}`)
      button.setAttribute('aria-label', key === 'cover' ? 'Go to introduction' : key === 'finale' ? 'Go to the ending' : `Go to ${config.chapters.find(c => c.id === key).label}`)
      if (i === group) button.setAttribute('aria-current', 'step')
      button.addEventListener('click', () => go(slides.findIndex(slide => progressKey(slide) === key)))
      return button
    }))
    controls.hidden = current.type === 'cover'
    back.disabled = index === 0
    next.hidden = current.type === 'finale'
    position.textContent = current.type === 'photo' ? `${current.photoIndex + 1} / ${(gallery[current.chapter.id] || []).length}` : current.chapter?.label || `OUR ${config.year}`
  }
  function renderCover() {
    const scene = el('section', 'scene cover'); scene.setAttribute('aria-label', 'Our 2026 introduction')
    scene.append(el('p', 'eyebrow', config.dedication))
    const title = el('h1', 'cover-title'), [first, ...rest] = config.title.split(/,\s*/)
    title.append(document.createTextNode(first + (rest.length ? ',' : '')))
    if (rest.length) title.append(el('br'), el('em', '', rest.join(', ')))
    scene.append(title)
    scene.append(el('span', 'year-lockup', config.year))
    const collage = el('div', 'cover-art'); collage.setAttribute('aria-hidden', 'true')
    ;[['meals', 'the good stuff'], ['trips', 'anywhere with you'], ['willow', 'main character']].forEach(([id, caption]) => {
      const card = el('div', 'collage-card'), frame = el('div', 'art'), photo = gallery[id]?.[0]
      frame.append(photo ? loadImage(photo) : artwork(id)); card.append(frame, el('span', 'scribble', caption)); collage.append(card)
    })
    collage.append(el('span', 'cover-burst', 'us.')); scene.append(collage)
    const bottom = el('div', 'cover-bottom'); bottom.append(el('p', 'cover-copy', 'The places. The plates. The little paws. A whole year of us.'))
    const start = el('button', 'start-button'); start.append(el('span', '', 'Play our year'), el('span', 'start-star', '✳')); start.setAttribute('aria-label', 'Play our year with music')
    start.addEventListener('click', () => startStory(true))
    const quiet = el('button', 'quiet-start', 'Start without music'); quiet.addEventListener('click', () => startStory(false))
    bottom.append(start, quiet); scene.append(bottom); return scene
  }
  function renderChapter(chapter) {
    const scene = el('section', 'scene chapter-intro'); scene.setAttribute('aria-label', `${chapter.label} chapter`)
    scene.append(el('p', 'eyebrow chapter-kicker', chapter.kicker))
    const title = el('h1', 'chapter-title'); chapter.headline.forEach(line => title.append(el('span', '', line))); scene.append(title)
    const frame = el('div', 'chapter-art'), photos = gallery[chapter.id] || []
    frame.append(photos.length ? loadImage(photos[0]) : artwork(chapter.id))
    frame.append(el('span', 'chapter-photo-tag', chapter.label === 'Willow' ? 'very important cat' : chapter.label.toLowerCase()))
    scene.append(frame, el('p', 'chapter-note', chapter.note))
    const count = el('p', 'chapter-photo-count'); count.append(el('span', '', chapter.label), el('span', '', photos.length ? `${photos.length} ${photos.length === 1 ? 'memory' : 'memories'} to replay` : 'a chapter of our year')); scene.append(count)
    return scene
  }
  function renderPhoto(slide) {
    const { chapter, photo, photoIndex } = slide, scene = el('section', 'scene photo-scene')
    scene.setAttribute('aria-label', `${chapter.label}: ${photo.title || `Memory ${photoIndex + 1}`}`)
    const top = el('div', 'photo-top'); top.append(el('span', '', chapter.label.toUpperCase()), el('span', '', config.year)); scene.append(top)
    if (photo.title) scene.append(el('h1', `photo-title${photo.title.length > 75 ? ' is-long' : ''}`, photo.title))
    const frame = el('figure', 'memory-frame'); frame.append(loadImage(photo), el('figcaption', 'frame-label', 'one for the memory book')); scene.append(frame)
    return scene
  }
  function renderFinale() {
    const scene = el('section', 'scene finale'); scene.setAttribute('aria-label', 'Our year ending')
    const top = el('div'); top.append(el('p', 'eyebrow', 'That was our 2026.'))
    const title = el('h1', 'chapter-title'); config.ending.split(/(?<=\.)\s+/).forEach(line => title.append(el('span', '', line))); top.append(title)
    scene.append(top, artwork('finale', 'finale-art'))
    const bottom = el('div'); bottom.style.width = '100%'; bottom.append(el('p', 'final-note', 'Of all the things this year gave me, my favorite is sharing it with you.'))
    const replay = el('button', 'restart-button', 'Play it again'); replay.addEventListener('click', () => go(0)); bottom.append(replay); scene.append(bottom)
    return scene
  }
  function go(target) {
    if (target < 0 || target >= slides.length) return
    index = target
    const slide = slides[index]
    story.dataset.theme = slide.type === 'cover' ? 'cream' : slide.type === 'finale' ? 'dark' : slide.chapter.color
    const nextScene = slide.type === 'cover' ? renderCover() : slide.type === 'chapter' ? renderChapter(slide.chapter) : slide.type === 'photo' ? renderPhoto(slide) : renderFinale()
    stage.replaceChildren(nextScene); updateNavigation()
    // Only preload the immediate next memory; large galleries stay light on phones.
    const nextPhoto = slides[index + 1]?.photo
    if (nextPhoto) { const preload = new Image(); preload.src = nextPhoto.src }
  }
  function notify(message) {
    const note = document.querySelector('#music-note'); note.textContent = message; note.hidden = false
    clearTimeout(notify.timer); notify.timer = setTimeout(() => { note.hidden = true }, 5000)
  }
  function updateSound() {
    const playing = desiredSound && music.playing
    soundButton.setAttribute('aria-pressed', String(playing)); soundButton.setAttribute('aria-label', playing ? 'Turn music off' : 'Turn music on')
    soundLabel.textContent = playing ? 'Sound on' : 'Sound off'
  }
  async function setSound(enabled) {
    desiredSound = enabled; const operation = ++soundOperation
    try {
      if (enabled) await music.play(); else await music.pause()
      if (operation !== soundOperation) { if (!desiredSound) await music.pause(); return }
    } catch { desiredSound = false; notify('Music could not start. You can keep watching, or tap Sound to try again.') }
    updateSound()
  }
  function startStory(withMusic) { setSound(withMusic); go(1) }
  function refreshChapterList() {
    const list = document.querySelector('#chapter-list')
    const chapters = [{ id: 'cover', label: 'The beginning' }, ...config.chapters, { id: 'finale', label: 'The ending' }]
    list.replaceChildren(...chapters.map(chapter => {
      const button = el('button', 'chapter-jump'); button.style.setProperty('--chapter-color', colors[chapter.color] || '#f5f0e6')
      button.append(el('strong', '', chapter.label), el('span', '', (gallery[chapter.id] || []).length ? `${gallery[chapter.id].length} photos` : '✳'))
      button.addEventListener('click', () => { closeChapters(); go(slides.findIndex(slide => progressKey(slide) === chapter.id)) })
      return button
    }))
  }
  back.addEventListener('click', () => go(index - 1)); next.addEventListener('click', () => go(index + 1))
  soundButton.addEventListener('click', () => setSound(!desiredSound))
  document.querySelector('#chapter-trigger').addEventListener('click', openChapters)
  document.querySelector('#close-chapters').addEventListener('click', closeChapters)
  dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeChapters() } })
  document.addEventListener('keydown', event => {
    if (dialog.open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return
    if (event.key === 'ArrowRight' && index > 0) { event.preventDefault(); go(index + 1) }
    if (event.key === 'ArrowLeft') { event.preventDefault(); go(index - 1) }
  })
  stage.addEventListener('pointerdown', event => { if (event.isPrimary && !event.target.closest('button')) touchStart = { x: event.clientX, y: event.clientY } })
  stage.addEventListener('pointerup', event => {
    if (!touchStart || !event.isPrimary) return
    const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y; touchStart = null
    if (index > 0 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) go(index + (dx < 0 ? 1 : -1))
  })
  stage.addEventListener('pointercancel', () => { touchStart = null })
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { await music.pause(); updateSound() }
    else if (desiredSound) { try { await music.play() } catch { desiredSound = false }; updateSound() }
  })
  makeSlides(); refreshChapterList(); go(0); updateSound()
  fetch('./assets/gallery.json').then(response => { if (!response.ok) throw new Error('Gallery unavailable'); return response.json() }).then(data => {
    gallery = data.chapters || {}; const current = progressKey(slides[index]); makeSlides(); refreshChapterList()
    go(Math.max(0, slides.findIndex(slide => progressKey(slide) === current)))
  }).catch(() => { /* Chapter artwork remains usable if a gallery download fails. */ })
})()
