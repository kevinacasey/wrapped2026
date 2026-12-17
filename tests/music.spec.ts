import { test, expect } from '@playwright/test'

const image = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="blue"/></svg>')
const manifest = {
  albums: { january: [{ src: image, title: 'jan1' }, { src: image, title: 'jan2' }], february: [{ src: image, title: 'feb1' }] },
  music: { january: 'assets/audio/january/test.wav', february: 'assets/audio/february/test.wav' },
}
function wave() {
  const count = 1600, result = Buffer.alloc(44 + count * 2)
  result.write('RIFF'); result.writeUInt32LE(result.length - 8, 4); result.write('WAVEfmt ', 8)
  result.writeUInt32LE(16, 16); result.writeUInt16LE(1, 20); result.writeUInt16LE(1, 22)
  result.writeUInt32LE(8000, 24); result.writeUInt32LE(16000, 28); result.writeUInt16LE(2, 32); result.writeUInt16LE(16, 34)
  result.write('data', 36); result.writeUInt32LE(count * 2, 40)
  for (let n = 0; n < count; n++) result.writeInt16LE(Math.round(Math.sin(n * Math.PI * 2 * 220 / 8000) * 6000), 44 + n * 2)
  return result
}
test.beforeEach(async ({ page }) => {
  await page.route('**/assets/gallery.json', route => route.fulfill({ json: manifest }))
  await page.addInitScript(() => {
    const Native = window.AudioContext
    const state = (window as any).__audio = { contexts: [], starts: 0, stops: 0, looping: [] }
    window.AudioContext = class extends Native {
      constructor(...args: any[]) { super(...args); state.contexts.push(this) }
      createBufferSource() {
        const source = super.createBufferSource(), start = source.start.bind(source), stop = source.stop.bind(source)
        source.start = (...args: any[]) => { state.starts++; state.looping.push(source.loop); return start(...args) }
        source.stop = (...args: any[]) => { state.stops++; return stop(...args) }
        return source
      }
    } as any
  })
  page.on('pageerror', error => { throw error })
})
test('monthly tracks loop, persist across photos, switch without overlap, and preserve mute', async ({ page }) => {
  await page.route('**/assets/audio/**', route => route.fulfill({ body: wave(), contentType: 'audio/wav' }))
  await page.goto('/')
  expect(await page.evaluate(() => (window as any).__audio.contexts.length)).toBe(0)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Pause slideshow' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).__audio.starts)).toBe(1)
  await page.locator('#next').click()
  await expect(page.locator('#photo-title')).toHaveText('jan2')
  expect(await page.evaluate(() => (window as any).__audio.starts)).toBe(1)
  await page.locator('#next').click()
  await expect(page.locator('#photo-title')).toHaveText('feb1')
  await expect.poll(() => page.evaluate(() => (window as any).__audio.starts)).toBe(2)
  expect(await page.evaluate(() => (window as any).__audio.stops)).toBe(1)
  await page.getByRole('button', { name: 'Turn music off' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).__audio.contexts[0].state)).toBe('suspended')
  await page.locator('#prev').click()
  await expect(page.locator('#photo-title')).toHaveText('jan2')
  expect(await page.evaluate(() => (window as any).__audio.starts)).toBe(2)
  await page.getByRole('button', { name: 'Turn music on' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).__audio.starts)).toBe(3)
  expect(await page.evaluate(() => (window as any).__audio.contexts.length)).toBe(1)
  expect(await page.evaluate(() => (window as any).__audio.looping.every(Boolean))).toBe(true)
})
test('unavailable tracks fall back to instrumental without retrying on every photo', async ({ page }) => {
  let requests = 0
  await page.route('**/assets/audio/**', route => { requests++; return route.fulfill({ status: 404 }) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Pause slideshow' }).click()
  await expect(page.locator('#notice')).toContainText('Using the instrumental')
  await expect(page.getByRole('button', { name: 'Turn music off' })).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#next').click()
  await expect(page.locator('#photo-title')).toHaveText('jan2')
  expect(requests).toBe(1)
  expect(await page.evaluate(() => (window as any).__audio.starts)).toBe(0)
})
