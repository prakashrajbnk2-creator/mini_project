// Manual UI check: start Vite, then run `node scripts/presence.mjs`.
import { chromium } from 'playwright'

const base = process.env.BASE ?? 'http://127.0.0.1:5173'
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
const page = await browser.newPage()
let failed = 0
const check = (ok, message) => {
  if (!ok) failed++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${message}`)
}

try {
  await page.goto(`${base}/signin`)
  await page.getByLabel('Name or ID').fill('DSP-014')
  await page.locator('#role').selectOption({ label: 'Dispatcher' })
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForURL('**/console/**')

  const profile = page.getByRole('button', { name: 'User menu, Online' })
  check(await profile.waitFor({ state: 'visible' }).then(() => true, () => false), 'profile shows Online presence')
  check(await page.locator('button.user-menu-trigger span.bg-emerald-500').isVisible(), 'Online is shown with a green dot')
  await profile.click()
  await page.getByRole('menuitem', { name: /Team status/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Team status' })
  check(await dialog.getByText('DSP-014').isVisible(), 'roster lists the signed-in dispatcher')
  check(await dialog.getByText('Online', { exact: true }).isVisible(), 'roster shows the dispatcher as Online')
  await page.getByRole('button', { name: 'Close dialog' }).click()

  await page.getByRole('button', { name: 'User menu, Online' }).click()
  await page.getByRole('menuitem', { name: 'Set away' }).click()
  const awayProfile = page.getByRole('button', { name: 'User menu, Away' })
  check(await awayProfile.waitFor({ state: 'visible' }).then(() => true, () => false), 'manual Away updates the profile indicator')
  check(await page.locator('button.user-menu-trigger span.bg-amber-500').isVisible(), 'Away is shown with an amber dot')

  await awayProfile.click()
  await page.getByRole('menuitem', { name: 'Set active' }).click()
  check(await page.getByRole('button', { name: 'User menu, Online' }).waitFor({ state: 'visible' }).then(() => true, () => false), 'Set active restores Online status')
} catch (error) {
  failed++
  console.error(error)
} finally {
  await browser.close()
}

if (failed) process.exitCode = 1
