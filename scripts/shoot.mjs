// Reference screenshots at 1440 wide, light theme, written to docs/screens/.
// Usage: npm run dev, then: node scripts/shoot.mjs
import { chromium } from 'playwright'
import fs from 'node:fs/promises'

const BASE = process.env.BASE ?? 'http://localhost:5173'
const OUT = 'docs/screens'
const SESSION = JSON.stringify({ user: 'DSP-014', role: 'dispatcher' })

const shots = [
  { name: 'signin', path: '/signin', signedIn: false },
  { name: 'calls', path: '/console/calls' },
  { name: 'incoming-call', path: '/console/calls', incoming: true },
  { name: 'live-call', path: '/console/calls/live' },
  { name: 'call-suggestion', path: '/console/calls/CALL-0142', wait: 6000 },
  { name: 'call-hand-off', path: '/console/calls/CALL-0144', wait: 6000 },
  { name: 'call-red-flag', path: '/console/calls/CALL-0143', wait: 6000 },
  { name: 'field', path: '/console/field', role: 'clinician' },
]

const executablePath = process.env.CHROMIUM_PATH
const browser = await chromium.launch(executablePath ? { executablePath } : {})
await fs.mkdir(OUT, { recursive: true })

for (const s of shots) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: 'light',
  })
  await ctx.addInitScript(
    ([signedIn, session, role]) => {
      localStorage.setItem('ta-theme', 'light')
      if (signedIn) {
        const value = JSON.parse(session)
        value.role = role ?? value.role
        document.cookie = `ta-mock-session=${encodeURIComponent(JSON.stringify(value))}; path=/`
      }
    },
    [s.signedIn !== false, SESSION, s.role],
  )
  const page = await ctx.newPage()
  await page.goto(BASE + s.path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(s.wait ?? 1000)
  if (s.incoming) {
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('ta:call-event', { detail: {
        type: 'call', state: 'ringing', call_id: 'CALL-0142', test_call: true,
        adapter: 'test', at: new Date().toISOString(),
      } }))
    })
    await page.getByText('Incoming call').waitFor({ state: 'visible' })
  }
  await page.screenshot({ path: `${OUT}/${s.name}.png` })
  await ctx.close()
}
await browser.close()
console.log(`wrote ${shots.length} screenshots to ${OUT}`)
