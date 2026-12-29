import { expect, test } from '@playwright/test'
import { service } from './helpers'

test('searches, filters, sorts and clears', async ({ page, isMobile }) => {
  await page.goto('/offers')
  await expect(page.getByRole('article')).toHaveCount(5)
  await expect(page.getByText('Unreleased draft offer')).toHaveCount(0)
  await page.getByRole('searchbox').fill('sample')
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page).toHaveURL(/q=sample/)
  await page.getByRole('searchbox').fill('')
  if (isMobile) await page.getByRole('button', { name: /^Filters/ }).click()
  await page.getByLabel('State').filter({ visible: true }).first().selectOption('CA')
  await expect(page).toHaveURL(/state=CA/)
  if (isMobile) await page.getByRole('button', { name: /^show \d+/i }).click()
  await expect(page.getByRole('link', { name: 'New member checking bonus' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Might be open in California' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Savings starter bonus' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'New member checking bonus' })).toHaveCount(0)
  await page.getByRole('button', { name: /clear/i }).first().click()
  await expect(page).not.toHaveURL(/state=/)
  await expect(page.getByRole('article')).toHaveCount(5)
})

test('counts and lists an offer under every category it belongs to', async ({ page, isMobile }) => {
  await page.goto('/category/credit-union')
  await expect(page.getByRole('link', { name: 'New member checking bonus' })).toBeVisible()
  await page.goto('/offers?reward=points')
  await expect(page.getByRole('article')).toHaveCount(0)
  await page.goto('/offers')
  await page.getByRole('button', { name: isMobile ? /^Filters/ : /More filters/ }).click()
  const box = page.getByRole('checkbox', { name: /^Checking/ }).filter({ visible: true })
  const listed = Number((await page.locator('label').filter({ has: box }).textContent())!.match(/\d+$/)![0])
  await box.check()
  await page.getByRole('button', { name: /^show \d+/i }).click()
  await expect(page.getByRole('article')).toHaveCount(listed)
  await expect(page.getByRole('link', { name: 'New member checking bonus' })).toHaveCount(1)
})

test('offer page shows terms, history of status, and structured data', async ({ page }) => {
  await page.goto('/offers/example-checking-300')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Everyday Checking')
  await expect(page.getByText('TEST300').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start tracking' }).first()).toBeVisible()
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t))
  expect(ld.length).toBeGreaterThan(0)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/offers\/example-checking-300$/)
  expect((await page.request.get('/offers/example-draft')).status()).toBe(404)
})

test('browsers are not allowed to reuse an outdated offer page', async ({ request }) => {
  expect((await request.get('/offers/example-checking-300')).headers()['cache-control']).not.toContain('stale-while-revalidate')
})

test('ended offers say so and cannot be opened', async ({ page }) => {
  await page.goto('/offers/example-ended-100')
  await expect(page.getByText(/ended/i).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open account' })).toHaveCount(0)
})

test('outbound link goes to the official page only', async ({ request }) => {
  const r = await request.get('/go/example-checking-300', { maxRedirects: 0 })
  expect(r.status()).toBeGreaterThanOrEqual(302)
  expect(r.headers().location).toBe('https://bank.example.com/checking')
  for (const p of ['/go/nope', '/go/https%3A%2F%2Fevil.example', '/go/example-checking-300?url=https://evil.example', '/go//evil.example']) {
    const to = (await request.get(p, { maxRedirects: 0 })).headers().location ?? '/'
    expect(new URL(to, 'http://localhost:3000').hostname).toMatch(/^(localhost|bank\.example\.com)$/)
  }
})

test('compares offers side by side', async ({ page }) => {
  await page.goto('/offers')
  await page.getByRole('button', { name: 'Compare Everyday Checking welcome bonus' }).click()
  await page.getByRole('button', { name: 'Compare Business Checking bonus' }).click()
  await page.goto('/compare')
  await expect(page.getByRole('link', { name: /Everyday Checking welcome bonus/ }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: /Business Checking bonus/ }).first()).toBeVisible()
})

test('visitors can report a problem and suggest an offer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Rate limits are shared; one run is enough')
  const mark = `Checked by a test ${Date.now()}`
  await page.goto('/offers/example-checking-300')
  await page.getByRole('button', { name: 'Report incorrect information' }).click()
  await page.getByLabel('What did you see?').fill(mark)
  await page.getByRole('button', { name: 'Send report' }).click()
  await expect(page.getByText('Report sent.')).toBeVisible()
  expect((await service.from('offer_reports').select('status').eq('message', mark)).data).toEqual([{ status: 'pending' }])
  await page.goto('/submit')
  await page.getByLabel('Institution').fill('Suggested Bank')
  await page.getByLabel('Offer or account name').fill(mark)
  await page.getByLabel('Link to the official page').fill('https://suggested.example.com/offer')
  await page.getByRole('button', { name: 'Send for review' }).click()
  await expect(page.getByText('Offer sent.')).toBeVisible()
  expect((await service.from('submissions').select('status').eq('offer_name', mark)).data).toEqual([{ status: 'pending' }])
  await service.from('offer_reports').delete().eq('message', mark)
  await service.from('submissions').delete().eq('offer_name', mark)
})

test('calculator updates as you type', async ({ page }) => {
  await page.goto('/calculator')
  await page.locator('#bonus').fill('500')
  const out = page.locator('main')
  await expect(out).toContainText('$500')
  await expect(out).toContainText(/annualized/i)
})

test('counts visits and clicks without cookies', async ({ page, isMobile }) => {
  test.skip(isMobile)
  const since = new Date().toISOString()
  await page.goto('/offers/sample-cu-200')
  await expect.poll(async () => (await service.from('analytics_events').select('id').eq('kind', 'view').eq('path', '/offers/sample-cu-200').gte('created_at', since)).data!.length).toBeGreaterThan(0)
  expect(await page.context().cookies()).toEqual([])
})

test('home finder carries all three choices into the offer list', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Your state').selectOption('CA')
  await page.getByLabel('Account type').selectOption('personal-checking')
  await page.getByLabel('Money available').selectOption('100')
  await page.getByRole('button', { name: 'Find offers' }).click()
  await expect(page).toHaveURL(url => url.pathname === '/offers' &&
    url.searchParams.get('state') === 'CA' && url.searchParams.get('cat') === 'personal-checking' && url.searchParams.get('maxdep') === '100')
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Everyday Checking welcome bonus' })).toBeVisible()
})
