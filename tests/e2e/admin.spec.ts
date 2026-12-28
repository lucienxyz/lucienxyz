import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { member, OFFER, service, signIn, type Member } from './helpers'

test.describe.configure({ mode: 'serial' })
let admin: Member, author: Member
const tag = Date.now()
test.beforeAll(async () => { [admin, author] = await Promise.all([member('admin'), member()]) })
test.afterAll(async () => {
  await service.from('offers').update({ promo_code: 'TEST300' }).eq('id', OFFER)
  await service.from('offers').delete().like('name', `%${tag}%`)
  await service.from('articles').delete().like('title', `%${tag}%`)
  await service.from('institutions').delete().like('name', `%${tag}%`)
  await service.from('review_queue').delete().like('dedupe_key', `%${tag}%`)
  for (const m of [admin, author]) await service.auth.admin.deleteUser(m.id)
})

test('every admin page loads and is accessible', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${page.url()} ${m.text()}`) })
  await signIn(page, admin, '/admin')
  for (const p of ['', '/queue', '/offers', '/offers/new', `/offers/${OFFER}`, '/community', '/institutions', '/categories', '/articles', '/articles/new', '/links', '/analytics', '/jobs', '/users', '/audit']) {
    expect((await page.goto(`/admin${p}`))!.status(), p).toBe(200)
    const { violations } = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(violations.map((v) => `${p} ${v.id}: ${v.nodes[0].target}`)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0)
  }
  expect(errors).toEqual([])
})

test('a discovered promotion becomes a draft, then a published offer', async ({ page }) => {
  await service.from('review_queue').insert({ kind: 'new_offer', title: `Found bonus ${tag}`, dedupe_key: `e2e:${tag}`, payload: { url: `https://bank.example.com/found-${tag}`, amount: 425, institution_id: '00000000-0000-4000-8000-000000000001' } })
  await signIn(page, admin, '/admin/queue')
  await page.getByRole('listitem').filter({ hasText: `Found bonus ${tag}` }).getByRole('link', { name: 'Create draft' }).click()
  await expect(page.getByLabel('Bonus amount')).toHaveValue('425')
  await page.getByRole('button', { name: 'Save offer' }).click()
  await expect(page).toHaveURL(/\/admin\/offers\/[0-9a-f-]{36}/)
  const slug = await page.getByLabel('Page address').inputValue()
  expect((await page.request.get(`/offers/${slug}`)).status()).toBe(404)
  expect((await service.from('review_queue').select('status').eq('dedupe_key', `e2e:${tag}`).single()).data!.status).toBe('approved')
  await page.getByLabel('Status').selectOption('active')
  await page.getByRole('button', { name: 'Save offer' }).click()
  await expect(page.getByText('Confirm the terms and set the verification level')).toBeVisible()
  await page.getByLabel('Verification', { exact: true }).selectOption('verified')
  await page.getByLabel('I checked it today').check()
  await page.getByRole('button', { name: 'Save offer' }).click()
  await expect(page.getByRole('link', { name: 'View page' })).toBeVisible()
  await page.goto(`/offers/${slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${tag}`)
  await page.goto('/offers')
  await expect(page.getByText(`Found bonus ${tag}`)).toBeVisible()
})

test('edits reach the public page and are logged', async ({ page }) => {
  await signIn(page, admin, `/admin/offers/${OFFER}`)
  await page.getByLabel('Promo code').fill(`E2E${tag % 10000}`)
  await page.getByRole('button', { name: 'Save offer' }).click()
  // Earlier runs leave history behind, so wait for this value.
  await expect(page.getByRole('cell', { name: `E2E${tag % 10000}` }).first()).toBeVisible()
  await page.goto('/offers/example-checking-300')
  await expect(page.getByText(`E2E${tag % 10000}`).first()).toBeVisible()
  await page.goto('/admin/audit')
  await expect(page.getByText('promo code').first()).toBeVisible()
})

test('moderates community posts', async ({ page }) => {
  await author.db.from('experiences').insert({ offer_id: OFFER, outcome: 'received', days_to_payout: 8, body: `Paid on time ${tag}` })
  await signIn(page, admin, '/admin/community')
  await page.getByRole('listitem').filter({ hasText: `Paid on time ${tag}` }).getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByText(`Paid on time ${tag}`)).toHaveCount(0)
  await page.goto('/offers/example-checking-300')
  await expect(page.getByText(`Paid on time ${tag}`)).toBeVisible()
})

test('manages guides, institutions and paid links', async ({ page }) => {
  await signIn(page, admin, '/admin/articles/new')
  await page.getByLabel('Title').fill(`Test guide ${tag}`)
  await page.getByLabel('Text', { exact: true }).fill('## Hello\n\n<script>alert(1)</script> **bold**')
  await page.getByLabel('Status').selectOption('published')
  await page.getByRole('button', { name: 'Save guide' }).click()
  await page.getByRole('link', { name: 'View guide' }).click()
  await expect(page.getByRole('heading', { name: 'Hello' })).toBeVisible()
  await page.goto('/admin/institutions')
  await page.getByLabel('Name').first().fill(`Test Bank ${tag}`)
  await page.getByLabel('Website').first().fill('https://test.example.com')
  await page.getByRole('button', { name: 'Add institution' }).click()
  await expect(page.locator('summary').filter({ hasText: `Test Bank ${tag}` })).toBeVisible()
  await page.goto('/admin/links')
  await page.getByLabel('Offer').first().selectOption(OFFER)
  await page.getByLabel('Link', { exact: true }).fill('https://partner.example.com/x')
  await page.getByRole('button', { name: 'Add link' }).click()
  await expect(page.getByRole('button', { name: 'Turn off' })).toBeVisible()
  const go = () => page.request.get('/go/example-checking-300', { maxRedirects: 0 }).then((r) => r.headers().location)
  expect(await go()).toBe('https://partner.example.com/x')
  await page.goto('/offers/example-checking-300')
  await expect(page.getByText(/we may earn|commission|paid link/i).first()).toBeVisible()
  await page.goto('/admin/links')
  await page.getByRole('button', { name: 'Turn off' }).click()
  await expect(page.getByRole('button', { name: 'Turn off' })).toHaveCount(0)
  expect(await go()).toBe('https://bank.example.com/checking')
  await page.goto('/offers/example-checking-300')
  await expect(page.getByText('We may earn a commission')).toHaveCount(0)
})

test('adds a news feed as a source and filters the queue', async ({ page }) => {
  await signIn(page, admin, '/admin/jobs')
  const url = `https://news.example.com/feed-${tag}`
  await page.getByLabel('Page address').fill(url)
  await page.getByLabel('Read it as').selectOption('feed')
  await page.getByLabel('Label').fill(`Feed ${tag}`)
  await page.getByRole('button', { name: 'Watch page' }).click()
  await expect(page.getByRole('row').filter({ hasText: `Feed ${tag}` })).toContainText('feed')
  expect((await service.from('offer_sources').select('kind,collector,institution_id').eq('url', url).single()).data).toEqual({ kind: 'feed', collector: 'feed', institution_id: null })
  await service.from('offer_sources').delete().eq('url', url)
  await page.goto('/admin/queue?kind=duplicate')
  await expect(page.getByRole('link', { name: 'Possible duplicate' })).toHaveClass(/btn-primary/)
})

test('changes roles and runs jobs', async ({ page }) => {
  await signIn(page, admin, `/admin/users?q=${author.email}`)
  await page.locator('summary').filter({ hasText: author.email }).click()
  await page.getByLabel('Role').selectOption('moderator')
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Save' }).click()
  await expect.poll(async () => (await service.from('profiles').select('role').eq('id', author.id).single()).data!.role).toBe('moderator')
  await page.goto('/admin/jobs')
  await page.getByRole('listitem').filter({ hasText: 'Expire ended offers' }).getByRole('button', { name: 'Run now' }).click()
  await expect(page.getByRole('cell', { name: 'maintenance (by hand)' }).first()).toBeVisible()
})
