import { expect, type Page } from '@playwright/test'
import { member } from '../db/helpers'

export { member, OFFER, service } from '../db/helpers'
export type Member = Awaited<ReturnType<typeof member>>
export async function signIn(page: Page, m: Pick<Member, 'email' | 'password'>, next = '/dashboard') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  await page.getByLabel('Email').fill(m.email)
  await page.getByLabel('Password').fill(m.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL((u) => u.pathname + u.search === next)
}
export async function latestLink(to: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json()
    if (list.messages[0]) {
      const msg = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${list.messages[0].ID}`)).json()
      return msg.HTML.match(/href="([^"]+)"/)[1].replace(/&amp;/g, '&')
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`No email for ${to}`)
}
