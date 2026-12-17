import { test, expect } from '@playwright/test'
const picture = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#b8d8e8"/><circle cx="300" cy="380" r="160" fill="#fff4dc"/></svg>')
const photo = (title: string, location = 'Boston, Massachusetts') => ({ src: picture, title, location })
const fixture = { version: 3, albums: { january: [photo('January first'), photo('January second', 'Portland, Maine')], february: [photo('February first')], december: [photo('December last')], willow: [photo('Willow at home', 'Home')] }, stats: [{ id: 'states_traveled', value: 'MA, NY, ME' }, { id: 'longest_bike_ride', value: '50 miles' }, { id: 'longest_walk', value: '12 miles' }, { id: 'furthest_destination', value: 'Test destination' }] }

test.beforeEach(async ({ page }) => {
  await page.route('**/assets/gallery.json', route => route.fulfill({ json: fixture }))
  page.on('pageerror', error => { throw error })
})

for (const [width, height] of [[320, 568], [390, 844], [1440, 1000]]) {
  test(`calendar is four columns and three rows at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.locator('.month-tile')).toHaveCount(12)
    await expect(page.getByRole('heading')).toHaveText('2026 Wrapped!!!')
    await expect(page.locator('.month-tile img')).toHaveCount(0)
    await expect(page.locator('svg')).toHaveCount(0)
    const boxes = await page.locator('.month-tile').evaluateAll(nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y } }))
    expect(new Set(boxes.map(b => b.x)).size).toBe(4)
    expect(new Set(boxes.map(b => b.y)).size).toBe(3)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: test.info().outputPath(`calendar-${width}.png`) })
    await page.getByRole('button', { name: 'Start from February', exact: true }).click()
    await page.getByRole('button', { name: 'Pause slideshow' }).click()
    await expect(page.getByRole('heading', { name: 'February', exact: true })).toBeVisible()
    await expect(page.locator('.location-tag')).toHaveText('Boston, Massachusetts')
    await expect(page.locator('.slide-image')).toBeVisible()
    const image = await page.locator('.slide-image').boundingBox()
    await expect.poll(async () => {
      const location = await page.locator('.location-tag').boundingBox()
      return location!.x >= image!.x && location!.y + location!.height <= image!.y + image!.height
    }).toBe(true)
    const next = await page.locator('#next').boundingBox()
    expect(next!.y + next!.height).toBeLessThanOrEqual(height)
    const prev = await page.locator('#prev').boundingBox()
    expect(prev!.x).toBeLessThan(next!.x)
    await page.screenshot({ path: test.info().outputPath(`photo-${width}.png`) })
  })
}

test('autoplay crosses month boundaries, Prev goes back, and Pause holds the photo', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('#photo-title')).toHaveText('January first')
  await expect(page.locator('.slide-image')).toBeVisible()
  await page.clock.runFor(3000)
  await expect(page.locator('#photo-title')).toHaveText('January second')
  await page.clock.runFor(3000)
  await expect(page.locator('#month-name')).toHaveText('February')
  await expect(page.locator('#photo-title')).toHaveText('February first')
  await page.getByRole('button', { name: 'Pause slideshow' }).click()
  await page.locator('#prev').click()
  await expect(page.locator('#photo-title')).toHaveText('January second')
  await page.clock.runFor(15000)
  await expect(page.locator('#photo-title')).toHaveText('January second')
  await page.locator('#next').click()
  await expect(page.locator('#month-name')).toHaveText('February')
  await page.getByRole('button', { name: 'Play slideshow' }).click()
  await page.clock.runFor(3000)
  await expect(page.locator('#month-name')).toHaveText('March')
  await expect(page.getByText('No photos yet.')).toBeVisible()
})

test('manual Next cancels a pending automatic fade without skipping a photo', async ({ page }) => {
  await page.clock.install(); await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.slide-image')).toBeVisible()
  await page.clock.runFor(2700)
  await page.locator('#next').click()
  await expect(page.locator('#photo-title')).toHaveText('January second')
  await page.clock.runFor(400)
  await expect(page.locator('#photo-title')).toHaveText('January second')
  await expect(page.locator('#month-name')).toHaveText('January')
})

test('photos fade out gradually before the next photo appears', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  const fading = await page.waitForFunction(() => document.querySelector('.photo-layer.is-leaving') && document.querySelector('#photo-title')?.textContent)
  const previousTitle = await fading.jsonValue()
  await expect.poll(() => page.locator('.photo-layer').evaluate(node => {
    const opacity = Number(getComputedStyle(node).opacity)
    return opacity > 0 && opacity < 1
  }), { intervals: [15, 25, 40], timeout: 250 }).toBe(true)
  await expect(page.locator('#photo-title')).not.toHaveText(previousTitle as string)
})

test('December ends at Stats and the separate Willow album returns Home', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start from December' }).click()
  await expect(page.locator('.slide-image')).toBeVisible()
  await page.locator('#next').click()
  await expect(page.getByRole('main', { name: 'Stats', exact: true })).toBeVisible()
  await expect(page.locator('#stats-list')).toContainText('50 miles')
  await page.getByRole('button', { name: 'Home', exact: true }).click()
  await page.getByRole('button', { name: 'Willow', exact: true }).click()
  await expect(page.locator('#month-name')).toHaveText('Willow')
  await expect(page.locator('.location-tag')).toHaveText('Home')
  await expect(page.locator('#prev')).toBeDisabled()
  await page.locator('#next').click()
  await expect(page.getByRole('heading', { name: '2026 Wrapped!!!', exact: true })).toBeVisible()
})

test('Stats opens from Home and appears automatically after the final December photo', async ({ page }) => {
  await page.clock.install(); await page.goto('/')
  await page.getByRole('button', { name: 'Stats', exact: true }).click()
  await expect(page.locator('#stats-list dd')).toHaveText(['MA, NY, ME', '50 miles', '12 miles', 'Test destination', 'Not entered', 'Not entered', 'Not entered', 'Not entered'])
  await page.getByRole('button', { name: 'Home', exact: true }).click()
  await page.getByRole('button', { name: 'Start from December' }).click()
  await expect(page.locator('.slide-image')).toBeVisible()
  await page.clock.runFor(3000)
  await expect(page.getByRole('main', { name: 'Stats', exact: true })).toBeVisible()
  await page.clock.runFor(15000)
  await expect(page.getByRole('main', { name: 'Stats', exact: true })).toBeVisible()
})

test('music starts on a gesture, continues across photos, and can be muted', async ({ page }) => {
  await page.addInitScript(() => {
    const Native = window.AudioContext
    ;(window as any).__audioContexts = []
    window.AudioContext = class extends Native { constructor(...args: any[]) { super(...args); (window as any).__audioContexts.push(this) } } as any
  })
  await page.goto('/')
  expect(await page.evaluate(() => (window as any).__audioContexts.length)).toBe(0)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Turn music off' })).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#next').click()
  await expect(page.locator('#photo-title')).toHaveText('January second')
  expect(await page.evaluate(() => (window as any).__audioContexts.length)).toBe(1)
  await expect.poll(() => page.evaluate(() => (window as any).__audioContexts[0]?.state)).toBe('running')
  await page.getByRole('button', { name: 'Turn music off' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).__audioContexts[0]?.state)).toBe('suspended')
})

test('titles and location overlays are displayed as text', async ({ page }) => {
  const unsafe = '<img src=x onerror="window.unwanted=true">'
  await page.route('**/assets/gallery.json', route => route.fulfill({ json: { albums: { january: [photo(unsafe, unsafe)] } } }))
  await page.goto('/'); await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('#photo-title')).toHaveText(unsafe)
  await expect(page.locator('.location-tag')).toHaveText(unsafe)
  expect(await page.evaluate(() => (window as any).unwanted)).toBeUndefined()
})

test('empty galleries show labeled test images, and real photos replace demo mode', async ({ page }) => {
  await page.route('**/assets/gallery.json', route => route.fulfill({ json: { albums: {} } }))
  await page.goto('/')
  await expect(page.locator('.month-tile img')).toHaveCount(0)
  await page.getByRole('button', { name: 'Start from April' }).click()
  await expect(page.locator('.slide-image')).toBeVisible()
  await expect.poll(() => page.locator('.slide-image').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator('.slide-image')).toHaveAttribute('src', /assets\/demo\//)
  await expect(page.locator('#photo-title')).toHaveText('apr1')
  await expect(page.locator('.location-tag')).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('demo-april.png') })
  await page.unroute('**/assets/gallery.json')
  await page.route('**/assets/gallery.json', route => route.fulfill({ json: fixture }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.slide-image')).toHaveAttribute('src', /^data:/)
})

test('failed gallery fetch still provides the test slideshow', async ({ page }) => {
  await page.route('**/assets/gallery.json', route => route.abort())
  await page.goto('/')
  await expect(page.locator('.month-tile')).toHaveCount(12)
  await page.getByRole('button', { name: 'Start from November' }).click()
  await expect(page.locator('#month-name')).toHaveText('November')
  await expect(page.locator('.slide-image')).toBeVisible()
})

test('assets load under the GitHub Pages repository path', async ({ browser }) => {
  const context = await browser.newContext(), page = await context.newPage()
  await page.route('**/wrapped2026/**', async route => {
    const response = await route.fetch({ url: route.request().url().replace('/wrapped2026/', '/') })
    await route.fulfill({ response })
  })
  await page.goto('http://127.0.0.1:5196/wrapped2026/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('#month-name')).toHaveText('January')
  await expect.poll(() => page.locator('.slide-image').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await context.close()
})
