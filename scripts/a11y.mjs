// axe-core over every screen, light and dark. Usage: npm run dev, then: node scripts/a11y.mjs
import { chromium } from 'playwright'
import fs from 'node:fs'
const axeSource = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
const BASE = process.env.BASE ?? 'http://127.0.0.1:5173'
const executablePath = process.env.CHROMIUM_PATH
const routes = [
  ['/', 'landing', null],
  ['/signin', 'signin', null],
  ['/console', 'dashboard', 'dispatcher'],
  ['/console/calls', 'calls', 'dispatcher'],
  ['/console/calls', 'incoming-call', 'dispatcher', 900, true],
  ['/console/calls/live', 'live-call', 'dispatcher', 1200],
  ['/console/calls/CALL-0142', 'call-answered', 'dispatcher', 12000],
  ['/console/calls/CALL-0143', 'call-red-flag', 'dispatcher', 12000],
  ['/console/calls/CALL-0144', 'call-hand-off', 'dispatcher', 12000],
  ['/console/calls/CALL-0140', 'call-closed', 'dispatcher'],
  ['/console/kb', 'knowledge-base', 'dispatcher'],
  ['/console/field', 'field', 'clinician'],
  ['/console/costs', 'costs', 'researcher'],
  ['/console/evaluation', 'evaluation', 'researcher'],
  ['/review', 'review', 'reviewer'],
]
const browser = await chromium.launch(executablePath ? { executablePath } : {})
let total = 0
for (const theme of ['light', 'dark']) {
  for (const [path, name, role, wait, incoming] of routes) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme })
    await ctx.addInitScript(([t, r]) => {
      localStorage.setItem('ta-theme', t)
      if (r) document.cookie = `ta-mock-session=${encodeURIComponent(JSON.stringify({ user: 'DSP-014', role: r }))}; path=/`
    }, [theme, role])
    const page = await ctx.newPage()
    await page.goto(BASE + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(wait ?? 900)
    if (incoming) {
      await page.evaluate(() => {
        window.dispatchEvent(new CustomEvent('ta:call-event', { detail: {
          type: 'call', state: 'ringing', call_id: 'CALL-0142', test_call: true,
          adapter: 'test', at: new Date().toISOString(),
        } }))
      })
      await page.getByText('Incoming call').waitFor({ state: 'visible' })
    }
    await page.addScriptTag({ content: axeSource })
    const res = await page.evaluate(() =>
      window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] } }),
    )
    total += res.violations.length
    console.log(`[${theme}] ${name}: ${res.violations.length} violations`)
    for (const x of res.violations) {
      console.log(` - ${x.id} (${x.impact}) x${x.nodes.length}: ${x.help}`)
      x.nodes.slice(0, 2).forEach((n) => console.log(`     ${n.target.join(' ')}`))
    }
    await ctx.close()
  }
}
await browser.close()
console.log(`\nTotal violations: ${total}`)
process.exit(total ? 1 : 0)
