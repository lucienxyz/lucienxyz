import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const PAGES = ['/', '/offers', '/offers/example-checking-300', '/category/personal-checking', '/institutions', '/institutions/example-national', '/bonuses/texas', '/compare', '/calculator', '/guides', '/guides/bank-bonus-taxes', '/submit', '/methodology', '/disclosures', '/privacy', '/terms', '/login', '/signup']
for (const path of PAGES) {
  test(`${path} is accessible, fits the screen and logs no errors`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', (e) => errors.push(e.message))
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      expect((await page.goto(path))!.status()).toBe(200)
      const { violations } = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect(violations.map((v) => `${colorScheme} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
    }
    expect(await page.title()).toMatch(/ChurnLedger/)
    await expect(page.locator('h1')).toHaveCount(1)
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `overflow at ${width}`).toBeLessThanOrEqual(0)
    }
    expect(errors).toEqual([])
  })
}

test('internal links all work', async ({ request, isMobile }) => {
  test.skip(isMobile)
  const seen = new Set<string>(['/']), queue = ['/'], broken: string[] = []
  while (queue.length && seen.size < 150) {
    const path = queue.shift()!
    const res = await request.get(path)
    if (res.status() >= 400) { broken.push(`${path} ${res.status()}`); continue }
    if (!(res.headers()['content-type'] ?? '').includes('html')) continue
    for (const [, href] of (await res.text()).matchAll(/<a\b[^>]*\bhref="(\/[^"#?]*)/g)) if (!seen.has(href) && !href.startsWith('/go/')) { seen.add(href); queue.push(href) }
  }
  expect(broken).toEqual([]); expect(seen.size).toBeGreaterThan(30)
})

test('search engines get a sitemap, robots rules and a manifest', async ({ request }) => {
  const map = await (await request.get('/sitemap.xml')).text()
  expect(map).toContain('/offers/example-checking-300'); expect(map).toContain('/guides/bank-bonus-taxes'); expect(map).not.toMatch(/draft|dashboard|admin/)
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain('Sitemap:'); expect(robots).toContain('/admin')
  const m = await (await request.get('/manifest.webmanifest')).json()
  expect(m.icons.length).toBeGreaterThan(1)
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200)
  const og = await request.get('/offers/example-checking-300/opengraph-image')
  expect(og.headers()['content-type']).toContain('image/png')
})

test('sends security headers', async ({ request }) => {
  const h = (await request.get('/')).headers()
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(h['x-content-type-options']).toBe('nosniff'); expect(h['referrer-policy']).toBeTruthy()
})

test('shows a useful page without a connection', async ({ page, context, isMobile }) => {
  test.skip(isMobile)
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.goto('/guides/chexsystems-basics')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/offline|connection/i)
})
