// A small original instrumental. No music service, downloads, or account needed.
window.WrappedMusic = class WrappedMusic {
  constructor(options = {}) {
    this.options = options; this.context = null; this.master = null
    this.timer = null; this.nextNote = 0; this.step = 0; this.playing = false
    if (options.source) {
      this.track = new Audio(options.source); this.track.loop = true
      this.track.preload = 'metadata'; this.track.volume = Math.min(1, Math.max(0, options.volume ?? .25))
    }
  }
  async play() {
    if (this.track) { await this.track.play(); this.playing = true; return }
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) throw new Error('Audio is unavailable')
    if (!this.context) {
      this.context = new Audio(); this.master = this.context.createGain()
      this.master.gain.value = Math.min(.6, Math.max(0, this.options.volume ?? .25))
      const compressor = this.context.createDynamicsCompressor()
      compressor.threshold.value = -20; compressor.ratio.value = 3
      this.master.connect(compressor); compressor.connect(this.context.destination)
    }
    // Resume happens inside the Start/Sound button gesture, as mobile requires.
    await this.context.resume()
    this.playing = true
    if (!this.timer) {
      this.nextNote = this.context.currentTime + .04
      this.schedule(); this.timer = setInterval(() => this.schedule(), 80)
    }
  }
  async pause() {
    this.playing = false
    if (this.track) this.track.pause()
    if (this.context?.state === 'running') await this.context.suspend()
  }
  note(midi, time, length, volume, type = 'sine') {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain()
    oscillator.type = type; oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(volume, time + .035)
    gain.gain.exponentialRampToValueAtTime(.0001, time + length)
    oscillator.connect(gain); gain.connect(this.master)
    oscillator.start(time); oscillator.stop(time + length + .04)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  }
  schedule() {
    if (!this.playing || this.context.state !== 'running') return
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
