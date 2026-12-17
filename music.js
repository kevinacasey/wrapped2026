// One AudioContext stays unlocked across months. File tracks replace the original instrumental.
window.WrappedMusic = class WrappedMusic {
  constructor(options = {}) {
    this.options = options; this.context = null; this.master = null
    this.timer = null; this.nextNote = 0; this.step = 0; this.playing = false
    this.source = options.source || null; this.generation = 0
    this.buffer = null; this.bufferSource = null; this.loading = null; this.controller = null; this.failed = false
    this.voices = new Set()
  }
  setSource(source) {
    source = source || null
    if (this.source === source) return false
    this.generation++; this.controller?.abort(); this.controller = null; this.loading = null
    this.stopBuffer(); this.stopVoices(); this.buffer = null; this.source = source; this.failed = false
    this.step = 0; this.nextNote = (this.context?.currentTime || 0) + .04
    return true
  }
  async play() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) throw new Error('Audio is unavailable')
    if (!this.context) {
      this.context = new Audio(); this.master = this.context.createGain()
      this.master.gain.value = Math.min(.6, Math.max(0, this.options.volume ?? .25))
      const compressor = this.context.createDynamicsCompressor()
      compressor.threshold.value = -20; compressor.ratio.value = 3
      this.master.connect(compressor); compressor.connect(this.context.destination)
    }
    // This call runs from the initial Start/month click. Later tracks reuse this context.
    await this.context.resume()
    this.playing = true
    if (this.buffer && !this.bufferSource) this.startBuffer()
    if (this.source && !this.buffer && !this.loading && !this.failed) this.loadTrack()
    if (!this.timer) {
      this.nextNote = this.context.currentTime + .04
      this.schedule(); this.timer = setInterval(() => this.schedule(), 80)
    }
  }
  async pause() {
    this.playing = false
    if (this.context?.state === 'running') await this.context.suspend()
  }
  async loadTrack() {
    const generation = this.generation, source = this.source
    this.controller = new AbortController()
    this.loading = true
    try {
      const response = await fetch(source, { signal: this.controller.signal })
      if (!response.ok) throw new Error('Soundtrack unavailable')
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer())
      if (generation !== this.generation) return
      // Keep only the current decoded track to limit memory use on phones.
      this.buffer = buffer
      if (this.playing) this.startBuffer()
    } catch (error) {
      if (generation !== this.generation || error.name === 'AbortError') return
      this.failed = true; this.onTrackError?.(error)
    } finally {
      if (generation === this.generation) { this.loading = null; this.controller = null }
    }
  }
  startBuffer() {
    this.stopBuffer(); this.stopVoices()
    const source = this.context.createBufferSource()
    source.buffer = this.buffer; source.loop = true; source.connect(this.master)
    source.start(); this.bufferSource = source
  }
  stopBuffer() {
    if (this.bufferSource) {
      try { this.bufferSource.stop() } catch {}
      this.bufferSource.disconnect(); this.bufferSource = null
    }
  }
  stopVoices() {
    for (const voice of this.voices) {
      try { voice.oscillator.stop() } catch {}
      voice.oscillator.disconnect(); voice.gain.disconnect()
    }
    this.voices.clear()
  }
  note(midi, time, length, volume, type = 'sine') {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain()
    const voice = { oscillator, gain }; this.voices.add(voice)
    oscillator.type = type; oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(volume, time + .035)
    gain.gain.exponentialRampToValueAtTime(.0001, time + length)
    oscillator.connect(gain); gain.connect(this.master)
    oscillator.start(time); oscillator.stop(time + length + .04)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); this.voices.delete(voice) }
  }
  schedule() {
    if (!this.playing || this.context.state !== 'running' || this.bufferSource || (this.source && !this.failed)) return
    const beat = 60 / 86, stepLength = beat / 2
    const chords = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 59]]
    const melodies = [[76, 79, null, 83, 81, null, 79, 76], [76, null, 79, 81, 84, 81, null, 79], [77, 81, null, 84, 81, null, 79, 77], [79, null, 83, 86, 83, 81, 79, null]]
    if (this.nextNote < this.context.currentTime) this.nextNote = this.context.currentTime + .04
    while (this.nextNote < this.context.currentTime + .25) {
      const bar = Math.floor(this.step / 8) % 4, position = this.step % 8, chord = chords[bar]
      if (position === 0) chord.forEach((note, index) => this.note(note + 12, this.nextNote + index * .03, beat * 3.8, .045, 'sine'))
      if (position === 0 || position === 4) this.note(chord[0] - 12, this.nextNote, beat * 1.8, .17)
      const melody = melodies[bar][position]
      if (melody != null) this.note(melody, this.nextNote, beat * 1.2, position % 2 ? .12 : .16, 'triangle')
      this.step++; this.nextNote += stepLength
    }
  }
}
