import { test, expect } from '@playwright/test'
const picture = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#ffad77"/><circle cx="300" cy="380" r="160" fill="#f5f0e6"/></svg>')
const fixture = { version: 1, chapters: { meals: [{ src: picture, title: 'Dinner for two' }, { src: picture, title: 'A second meal' }], trips: [{ src: picture, title: 'A trip together' }], willow: [], events: [] } }
test.beforeEach(async ({ page }) => {
  await page.route('**/assets/gallery.json', route => route.fulfill({ json: fixture }))
  await page.route('https://fonts.googleapis.com/**', route => route.abort())
  page.on('pageerror', error => { throw error })
})
for (const [width, height] of [[320, 568], [390, 844], [1440, 1000]]) {
  test(`story fits ${width} by ${height} and chapters work`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Play our year with music' })).toBeVisible()
    const start = await page.getByRole('button', { name: 'Play our year with music' }).boundingBox()
    expect(start!.y + start!.height).toBeLessThanOrEqual(height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: test.info().outputPath(`cover-${width}.png`) })
    await page.getByRole('button', { name: 'Start without music', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Meals chapter' })).toBeVisible()
    await page.getByRole('button', { name: 'Next', exact: false }).click()
    await expect(page.getByRole('heading', { name: 'Dinner for two' })).toBeVisible()
    await page.screenshot({ path: test.info().outputPath(`photo-${width}.png`) })
    const frame = await page.locator('.memory-frame').boundingBox()
    expect(frame!.height).toBeGreaterThan(140)
    const next = await page.locator('#next').boundingBox()
    expect(next!.y + next!.height).toBeLessThanOrEqual(height)
    await page.getByRole('button', { name: 'Open chapters' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /^Willow/ }).click()
    await expect(page.getByRole('region', { name: 'Willow chapter' })).toBeVisible()
    const artwork = await page.locator('.chapter-art svg').boundingBox()
    const note = await page.locator('.chapter-note').boundingBox()
    expect(artwork!.y + artwork!.height).toBeLessThanOrEqual(note!.y)
    await page.screenshot({ path: test.info().outputPath(`willow-${width}.png`) })
  })
}
test('music starts only after a gesture, persists across slides, and toggles without a second audio context', async ({ page }) => {
  await page.addInitScript(() => {
    const Native = window.AudioContext
    ;(window as any).__audioContexts = []
    window.AudioContext = class extends Native { constructor(...args: any[]) { super(...args); (window as any).__audioContexts.push(this) } } as any
  })
  await page.goto('/')
  expect(await page.evaluate(() => (window as any).__audioContexts.length)).toBe(0)
  await page.getByRole('button', { name: 'Play our year with music' }).click()
  await expect(page.getByRole('button', { name: 'Turn music off' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => (window as any).__audioContexts[0]?.state)).toBe('running')
  await page.locator('#next').click()
  await expect(page.getByRole('heading', { name: 'Dinner for two' })).toBeVisible()
  expect(await page.evaluate(() => (window as any).__audioContexts.length)).toBe(1)
  await page.getByRole('button', { name: 'Turn music off' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).__audioContexts[0]?.state)).toBe('suspended')
  await page.getByRole('button', { name: 'Turn music on' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).__audioContexts[0]?.state)).toBe('running')
  expect(await page.evaluate(() => (window as any).__audioContexts.length)).toBe(1)
})
test('gallery titles stay text and no external music service is contacted', async ({ page }) => {
  const title = '<img src=x onerror="window.unwanted=true"> A memory'
  await page.route('**/assets/gallery.json', route => route.fulfill({ json: { chapters: { meals: [{ src: picture, title }] } } }))
  const requests: string[] = []; page.on('request', req => requests.push(req.url()))
  await page.goto('/')
  await page.getByRole('button', { name: 'Start without music' }).click()
  await page.locator('#next').click()
  await expect(page.getByRole('heading')).toHaveText(title)
  expect(await page.evaluate(() => (window as any).unwanted)).toBeUndefined()
  expect(requests.some(url => /spotify|soundcloud|youtube/i.test(url))).toBe(false)
})
test('a failed gallery download still allows the four chapter introductions and ending', async ({ page }) => {
  await page.route('**/assets/gallery.json', route => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Start without music' }).click()
  for (const chapter of ['Meals chapter', 'Trips chapter', 'Willow chapter', 'Events chapter', 'Our year ending']) {
    await expect(page.getByRole('region', { name: chapter })).toBeVisible()
    if (chapter !== 'Our year ending') await page.locator('#next').click()
  }
  await page.getByRole('button', { name: 'Play it again' }).click()
  await expect(page.getByRole('button', { name: 'Play our year with music' })).toBeVisible()
})
test('relative assets work under the GitHub Pages project path', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.route('**/wrapped2026/**', async route => {
    const original = route.request().url(), local = original.replace('/wrapped2026/', '/')
    const response = await route.fetch({ url: local })
    await route.fulfill({ response })
  })
  await page.goto('http://127.0.0.1:5196/wrapped2026/')
  await page.getByRole('button', { name: 'Start without music' }).click()
  await expect(page.getByRole('region', { name: 'Meals chapter' })).toBeVisible()
  await context.close()
})
