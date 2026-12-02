// End-to-end flows from Phase 8. Usage: npm run dev, then: node scripts/interact.mjs
import { chromium } from 'playwright'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'

const BASE = process.env.BASE ?? 'http://127.0.0.1:5173'
const MOCK_MODE = process.env.VITE_MOCK_MODE ?? 'test'
const executablePath = process.env.CHROMIUM_PATH
const browser = await chromium.launch(executablePath ? { executablePath } : {})
let failed = 0
const check = (ok, msg) => {
  if (!ok) failed++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${msg}`)
}
const vis = async (loc, t = 15000) => loc.waitFor({ state: 'visible', timeout: t }).then(() => true, () => false)
const normalizedOrigin = (value) => {
  const u = new URL(value)
  if (u.protocol === 'ws:') u.protocol = 'http:'
  if (u.protocol === 'wss:') u.protocol = 'https:'
  return u.origin
}

async function fresh() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  await ctx.addInitScript(() => localStorage.setItem('ta-theme', 'light'))
  return [ctx, await ctx.newPage()]
}
async function signIn(page, name, role) {
  await page.goto(BASE + '/signin')
  await page.getByLabel('Name or ID').fill(name)
  await page.locator('#role').selectOption({ label: role })
  await page.getByRole('button', { name: 'Continue' }).click()
}
const dispatchButton = (page) => page.getByRole('button', { name: /^(Dispatch|Record decision)/ })
const level = (page, l) => page.getByRole('radiogroup', { name: 'Level' }).getByRole('radio', { name: new RegExp(`^${l}\\b`) })
async function confirmDispatch(page) {
  await dispatchButton(page).click()
  await page.getByRole('button', { name: /^(Confirm dispatch|Record decision)$/ }).click()
  return vis(page.getByText(/(Dispatched|Recorded) · logged as/))
}
async function checkNoRestrictedCopy(page, audience) {
  const content = (await page.locator('main').innerText()).toLowerCase()
  const protectedTerms = /\bgold\b|\bwer\b|\bB[0-3]\b|\+91|bengaluru|kannada/i
  const identifiers = /caller number|location/i
  const protectedVisible = protectedTerms.test(content) || (audience === 'reviewer' || !['assist', 'live'].includes(MOCK_MODE)) && identifiers.test(content)
  check(!protectedVisible, `${audience} screen contains no restricted research copy or unauthorized caller details`)
}

console.log('Dispatcher: clean call, accept')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.waitForURL('**/console/**')
  await page.goto(BASE + '/console/calls/CALL-0142')
  await vis(page.getByRole('button', { name: 'Accept D' }))
  await page.getByRole('button', { name: 'Accept D' }).click()
  check(await confirmDispatch(page), 'Accept, confirm, logged line appears')
  await ctx.close()
}

console.log('Dispatcher: missing-info hand-off')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.goto(BASE + '/console/calls/CALL-0144')
  check(await vis(page.getByText('Handed to you')), 'banner shows')
  const accept = page.getByRole('button', { name: /^Accept/ })
  check((await accept.getAttribute('aria-disabled')) === 'true' || (await accept.isDisabled()), 'Accept is disabled')
  check(await dispatchButton(page).isDisabled(), 'Dispatch is disabled')
  await level(page, 'C').click()
  check(await dispatchButton(page).isEnabled(), 'Dispatch enabled after choosing a level')
  check(await confirmDispatch(page), 'dispatch with confirmation')
  await ctx.close()
}

console.log('Dispatcher: red-flag hand-off')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.goto(BASE + '/console/calls/CALL-0143')
  if (MOCK_MODE === 'shadow') {
    check(!(await page.getByText('Handed to you').isVisible().catch(() => false)), 'shadow dispatcher receives no red-flag hand-off suggestion')
    check((await page.getByText('Suggested priority').count()) === 0, 'shadow dispatcher sees no suggestion card')
  } else {
    check(await vis(page.getByText('Red-flag word heard')), 'banner says "Red-flag word heard"')
    check((await page.locator('mark').count()) > 0 || (await page.locator('[data-flag], .red-flag').count()) > 0, 'phrase is highlighted')
    const accept = page.getByRole('button', { name: /^Accept/ })
    check((await accept.getAttribute('aria-disabled')) === 'true' || (await accept.isDisabled()), 'Accept is disabled')
    check((await page.getByText('Suggested priority').count()) === 0, 'no suggested level card on hand-off')
    await level(page, 'E').click()
    check(await confirmDispatch(page), 'dispatch with confirmation')
  }
  await checkNoRestrictedCopy(page, 'dispatcher')
  await ctx.close()
}

console.log('Dispatcher: flip call')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.goto(BASE + '/console/calls/CALL-0147')
  check(await vis(page.getByText('Suggested priority')), 'answered suggestion appears first')
  await page.getByRole('button', { name: /^Accept C/ }).click()
  check(await vis(page.getByText('Handed to you'), 25000), 'card switches to hand-off after the flagged line')
  const accept = page.getByRole('button', { name: /^Accept/ })
  check((await accept.getAttribute('aria-disabled')) === 'true' || (await accept.isDisabled()), 'Accept is disabled')
  check(await dispatchButton(page).isDisabled(), 'pending selection is cleared (Dispatch disabled)')
  await ctx.close()
}

console.log('Dispatcher: change level reason, take over')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.goto(BASE + '/console/calls/CALL-0142')
  await vis(page.getByRole('button', { name: 'Change level' }))
  await page.getByRole('button', { name: 'Change level' }).click()
  await level(page, 'E').click()
  await page.getByLabel('Reason').fill('short')
  await dispatchButton(page).click()
  check(await vis(page.getByText('Add a short reason so the change can be audited'), 3000), 'reason under 8 characters is refused')
  await page.getByLabel('Reason').fill('Caller reports he is turning blue')
  check(await confirmDispatch(page), '8+ characters is accepted')
  await ctx.close()

  const [c2, p2] = await fresh()
  await signIn(p2, 'DSP-014', 'Dispatcher')
  await p2.goto(BASE + '/console/calls/CALL-0142')
  await vis(p2.getByRole('button', { name: 'Take over' }))
  await p2.getByRole('button', { name: 'Take over' }).click()
  check(await vis(p2.getByText('You have this call. The AI is paused.'), 3000), 'Take over replaces the card')
  await level(p2, 'D').click()
  check(await confirmDispatch(p2), 'takeover is logged')
  await c2.close()
}

console.log('Reviewer: study and CSV')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'REV-002', 'Reviewer')
  await page.waitForURL('**/review')
  await checkNoRestrictedCopy(page, 'reviewer')
  for (let i = 0; i < 3; i++) {
    await vis(page.getByText(/Card \d+ of/))
    const save = page.getByRole('button', { name: 'Save and next' })
    if (await save.isVisible().catch(() => false)) {
      await page.getByRole('radiogroup', { name: 'Your level' }).getByRole('radio').first().click()
      await save.click()
    } else {
      await page.getByRole('button', { name: /^Accept/ }).click()
    }
    await page.getByRole('button', { name: 'Next' }).click().catch(() => {})
  }
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).first().click()])
  const bytes = fs.readFileSync(await dl.path())
  check(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf, 'CSV starts with a UTF-8 byte-order mark')
  const csv = bytes.toString('utf8').replace(/^\uFEFF/, '').split('\n')
  const head = csv[0].split(',')
  check(head.length === 10 && head.includes('reviewer_id'), `CSV has ten columns incl. reviewer_id (got ${head.length})`)
  check(csv.length >= 4, `CSV has answered rows (${csv.length - 1})`)
  await ctx.close()
}

console.log(`F1/F2: mode, validation banner, bridge gate, and call counts (${MOCK_MODE})`)
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.waitForURL('**/console/**')
  await page.goto(BASE + '/console/dashboard')
  const modeLabel = { test: 'Test', shadow: 'Shadow', assist: 'Assist', live: 'Live' }[MOCK_MODE] ?? 'Test'
  await page.locator('header').first().waitFor({ state: 'visible' })
  const chipCount = await page.getByText(`Mode: ${modeLabel}`, { exact: true }).count()
  check(MOCK_MODE === 'shadow' ? chipCount === 0 : chipCount > 0, `mode chip visibility matches ${MOCK_MODE}`)

  await page.goto(BASE + '/console/calls/CALL-0142')
  const banner = page.getByText('Suggestions use rules that have not been clinically validated.')
  const shouldShowBanner = MOCK_MODE === 'assist' || MOCK_MODE === 'live'
  check(shouldShowBanner ? await vis(banner) : !(await banner.isVisible().catch(() => false)), 'validation banner appears only in assist/live')

  await page.goto(BASE + '/bridge')
  check(MOCK_MODE === 'test' ? await vis(page.getByRole('heading', { name: 'Phone bridge' })) : await vis(page.getByRole('heading', { name: 'Not available' })), 'bridge is gated to test mode')

  await page.goto(BASE + '/console/calls')
  const filters = page.getByRole('group', { name: 'Filter calls' })
  await filters.locator('[data-num]').first().waitFor({ state: 'visible' })
  const allText = await filters.getByRole('button', { name: /^All/ }).innerText()
  const allCount = Number(allText.match(/\d+/)?.[0] ?? 0)
  check(['assist', 'live'].includes(MOCK_MODE) ? allCount === 0 : allCount > 0, `test/live call count rule is applied (${allCount} visible)`)
  await ctx.close()
}

console.log('Idle guard: opens the stay-signed-in dialog')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.waitForURL('**/console/**')
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor({ state: 'visible' })
  await page.evaluate(() => {
    window.__restoreDateNow = Date.now
    const base = Date.now()
    Date.now = () => base + 15 * 60 * 1000 + 1000
  })
  await page.waitForTimeout(1200)
  check(await vis(page.getByText('Still there?')), 'idle time opens the warning dialog')
  const stay = page.getByRole('button', { name: 'Stay signed in' })
  check(await stay.isEnabled(), 'Stay signed in is usable')
  await stay.click()
  await page.getByText('Still there?').waitFor({ state: 'hidden' })
  await page.evaluate(() => { Date.now = window.__restoreDateNow })
  check(!(await page.getByText('Still there?').isVisible().catch(() => false)), 'staying signed in closes the warning')
  await ctx.close()
}

console.log('Incoming call: ringing → answered → ended')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.goto(BASE + '/console/calls')
  await page.getByRole('group', { name: 'Filter calls' }).locator('[data-num]').first().waitFor({ state: 'visible' })
  await page.waitForTimeout(400)
  const emit = async (state) => page.evaluate((next) => {
    window.dispatchEvent(new CustomEvent('ta:call-event', { detail: {
      type: 'call', state: next, call_id: 'CALL-0142', test_call: true, adapter: 'test', at: new Date().toISOString(),
    } }))
  }, state)
  await emit('ringing')
  check(await vis(page.getByText('Incoming call')), 'ringing event displays the incoming call banner')
  await page.getByRole('button', { name: 'Open' }).click()
  await page.waitForURL('**/console/calls/CALL-0142')
  await page.getByRole('heading', { name: /CALL-0142/ }).waitFor({ state: 'visible' })
  // The banner's Open action changes routes. Re-emit after the call page mounts so this
  // assertion verifies the page's subscription to live state as well as the banner.
  await emit('ringing')
  check(await vis(page.getByText(/Ringing/)), 'call page shows the ringing state')
  await emit('answered')
  check(await vis(page.getByText(/Answered/)), 'answered event updates the same call')
  await emit('ended')
  check(await vis(page.getByText(/Ended/)), 'ended event clears active caller details and marks the call ended')
  await ctx.close()
}

console.log('Call failures: controls remain usable')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.goto(BASE + '/console/calls/CALL-0143')
  await page.getByRole('button', { name: 'End call' }).waitFor({ state: 'visible' })
  const failureKinds = [
    ['audio_lost', 'Audio lost'],
    ['asr_lagging', 'Transcription behind'],
    ['reconnecting', 'Reconnecting'],
    ['assistant_unavailable', 'Assistant unavailable'],
  ]
  if (MOCK_MODE === 'shadow') {
    for (const [kind, text] of failureKinds) {
      await page.evaluate((k) => window.dispatchEvent(new CustomEvent('ta:health-event', { detail: { kind: k, active: true } })), kind)
      check(await vis(page.getByTestId(`failure-${kind}`)), `${text} is visible in shadow mode`)
      check(await page.getByRole('button', { name: 'End call' }).isEnabled(), `${text} leaves End call usable`)
      await page.evaluate((k) => window.dispatchEvent(new CustomEvent('ta:health-event', { detail: { kind: k, active: false } })), kind)
    }
  } else {
    for (const [kind, text] of failureKinds) {
      await page.evaluate((k) => window.dispatchEvent(new CustomEvent('ta:health-event', { detail: { kind: k, active: true } })), kind)
      check(await vis(page.getByTestId(`failure-${kind}`)), `${text} is visible`)
      check(await page.getByRole('button', { name: 'End call' }).isEnabled(), `${text} leaves End call usable`)
      const levelE = level(page, 'E')
      check(await levelE.isEnabled(), `${text} leaves the level selector usable`)
      await levelE.click()
      check(await dispatchButton(page).isEnabled(), `${text} leaves Record decision usable`)
      await page.evaluate((k) => window.dispatchEvent(new CustomEvent('ta:health-event', { detail: { kind: k, active: false } })), kind)
    }
  }
  await ctx.close()
}

console.log('Role gating')
for (const role of ['Dispatcher', 'Reviewer']) {
  const [ctx, page] = await fresh()
  await signIn(page, 'USR-001', role)
  await page.goto(BASE + '/console/evaluation')
  await page.waitForTimeout(800)
  check(!page.url().endsWith('/console/evaluation'), `${role} cannot open /console/evaluation`)
  await ctx.close()
}

console.log('Indic scripts: self-hosted fonts')
{
  const [ctx, page] = await fresh()
  const files = []
  page.on('response', (r) => {
    if (/noto-sans-(devanagari|kannada).*\.woff2?(\?|$)/.test(r.url())) files.push({ url: r.url(), status: r.status() })
  })
  await page.goto(BASE + '/signin')
  // The probe takes the app's own sans stack, so it shows what a transcript row or the rule sheet would get.
  const out = await page.evaluate(async () => {
    const hi = 'मेरे पिताजी को सीने में दर्द है'
    const kn = 'ನನ್ನ ತಂದೆಗೆ ಎದೆ ನೋವು ಇದೆ'
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;font-family:var(--font-sans);font-size:13.5px;line-height:22px'
    probe.innerHTML = `<p lang="hi">${hi}</p><p lang="kn">${kn}</p>`
    document.body.append(probe)
    const loaded = {}
    for (const [family, sample] of [['Noto Sans Devanagari', hi], ['Noto Sans Kannada', kn]]) {
      for (const weight of [400, 600]) {
        await document.fonts.load(`${weight} 13.5px "${family}"`, sample)
        loaded[`${family} ${weight}`] = document.fonts.check(`${weight} 13.5px "${family}"`, sample)
      }
    }
    const heights = [...probe.children].map((p) => p.getBoundingClientRect().height)
    const stack = getComputedStyle(probe).fontFamily
    probe.remove()
    return { loaded, heights, stack }
  })
  for (const [k, ok] of Object.entries(out.loaded)) check(ok, `${k} loads`)
  check(/Noto Sans Devanagari/.test(out.stack) && /Noto Sans Kannada/.test(out.stack), 'the sans stack names both Noto faces')
  check(out.heights.every((h) => h >= 22), `each Indic line keeps at least the 22px line height (got ${out.heights.join(', ')})`)
  check(files.length > 0 && files.every((f) => f.status === 200 && f.url.startsWith(BASE)), `font files come from the console's own origin (${files.length} fetched)`)
  await ctx.close()
}

console.log('Clinician: field review')
{
  const [ctx, page] = await fresh()
  await signIn(page, 'CLN-007', 'Clinician')
  await page.waitForURL('**/console/field')
  check(await vis(page.getByRole('heading', { name: 'Field review' })), 'a clinician lands on the field review')
  check(await vis(page.getByRole('cell', { name: 'FLD-0301' })), 'the redacted call table loads')
  const body = (await page.locator('main').innerText()).toLowerCase()
  check(!/transcript|caller number|location|gold|\bwer\b/.test(body), 'no transcript, number, location, gold or wer on the screen')
  await page.getByRole('combobox', { name: 'Agreement' }).selectOption({ label: 'Hand-off' })
  await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 4)
  check((await page.getByRole('row').count()) < 15, 'the agreement filter narrows the table')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await page.getByRole('checkbox', { name: 'Severe misses only' }).check()
  await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 2)
  check((await page.getByRole('row').count()) === 3, 'severe misses only leaves two calls (and the header row)')
  await page.getByRole('checkbox', { name: 'Severe misses only' }).uncheck()
  await page.getByRole('button', { name: 'FLD-0303' }).click()
  const save = page.getByRole('button', { name: 'Save review' })
  check(await save.isDisabled(), 'Save review is off until a level and a mark are chosen')
  await page.getByRole('radiogroup', { name: 'Your level' }).getByRole('radio').first().click()
  await page.getByRole('radio', { name: 'Not appropriate' }).click()
  await page.getByLabel('Note (optional)').fill('छाती में दर्द')
  await save.click()
  check(await vis(page.getByText('Review saved')), 'the review saves')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()])
  const bytes = fs.readFileSync(await dl.path())
  check(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf, 'the field CSV starts with a byte-order mark')
  const lines = bytes.toString('utf8').replace(/^\uFEFF/, '').split('\n')
  check(lines[0].split(',').length === 10 && lines.length === 2 && lines[1].includes('छाती में दर्द'), 'ten columns, one reviewed row, Indic note intact')
  await page.goto(BASE + '/console/calls')
  await page.waitForTimeout(800)
  check(page.url().endsWith('/console/field'), 'a clinician cannot open /console/calls')
  await ctx.close()
}

console.log('Field review: other roles')
for (const [role, canOpenField] of [['Dispatcher', false], ['Reviewer', false], ['Researcher', true]]) {
  const [ctx, page] = await fresh()
  await signIn(page, 'USR-002', role)
  await page.goto(BASE + '/console/field')
  await page.waitForTimeout(800)
  check(page.url().endsWith('/console/field') === canOpenField, `${role} ${canOpenField ? 'can' : 'cannot'} open /console/field`)
  if (canOpenField) {
    await page.getByRole('button', { name: 'FLD-0303' }).click()
    check((await page.getByRole('button', { name: 'Save review' }).count()) === 0, 'a researcher sees the call but no review form')
  }
  await ctx.close()
}

console.log('Live call: privacy, cleanup, and network origins')
{
  const [ctx, page] = await fresh()
  const allowed = new Set([normalizedOrigin(BASE)])
  const apiBase = process.env.API_BASE ?? process.env.VITE_API_BASE
  const liveWs = process.env.LIVE_WS ?? process.env.VITE_LIVE_WS
  if (apiBase) allowed.add(normalizedOrigin(apiBase))
  if (liveWs) allowed.add(normalizedOrigin(liveWs))
  else {
    const ws = new URL(BASE)
    ws.protocol = ws.protocol === 'https:' ? 'wss:' : 'ws:'
    ws.port = '8000'
    allowed.add(normalizedOrigin(ws.href))
  }
  const unexpected = []
  const recordOrigin = (url) => {
    const origin = normalizedOrigin(url)
    if (!allowed.has(origin)) unexpected.push(url)
  }
  page.on('request', (request) => recordOrigin(request.url()))
  page.on('websocket', (socket) => recordOrigin(socket.url()))
  await signIn(page, 'DSP-014', 'Dispatcher')
  await page.goto(BASE + '/console/calls/live')
  await vis(page.getByRole('button', { name: 'End call' }))
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('ta:call-event', { detail: {
      type: 'call', state: 'ringing', call_id: 'CALL-PRIVATE-001', test_call: false,
      adapter: 'sip', at: new Date().toISOString(), caller_number: '+91 98765 43210',
      location: { text: 'PRIVATE STREET 12', accuracy_m: 4 },
    } }))
  })
  check(await vis(page.getByText('Incoming call')), 'the mock call event reaches the incoming banner')
  const privacy = await page.evaluate(() => ({
    url: location.href,
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
  }))
  check(!/98765|PRIVATE STREET|transcript/i.test(`${privacy.url} ${privacy.local} ${privacy.session}`), 'sensitive call details are absent from URL and browser storage')
  await page.getByRole('button', { name: 'End call' }).click()
  await page.waitForURL('**/console/calls')
  check(!(await page.getByText('Incoming call').isVisible().catch(() => false)), 'End call clears the in-memory incoming call state')
  check(unexpected.length === 0, `live screen contacted only the console and configured backend (${unexpected.length} unexpected)`)
  await ctx.close()
}

console.log('Live panel error boundary')
{
  const [ctx, page] = await fresh()
  await page.goto(BASE + '/signin')
  const result = await page.evaluate(async () => {
    const { mountBoundaryProbe } = await import('/scripts/live-panel-boundary-harness.tsx')
    const host = document.createElement('div')
    document.body.append(host)
    const root = mountBoundaryProbe(host)
    await new Promise((resolve) => setTimeout(resolve, 50))
    const value = { fallback: host.innerText.includes('The live panel could not be displayed'), decisionAvailable: host.innerText.includes('Dispatch') }
    root.unmount()
    host.remove()
    return value
  })
  check(result.fallback, 'a render fault is contained in the live panel')
  check(result.decisionAvailable, 'the decision control remains rendered beside the failed panel')
  await ctx.close()
}

console.log('Acceptance greps')
{
  const result = spawnSync(process.execPath, ['scripts/acceptance-greps.mjs'], { encoding: 'utf8' })
  const clear = result.status === 0 && !result.stdout.trim() && !result.stderr.trim()
  check(clear, clear ? 'acceptance greps print nothing' : `acceptance grep output: ${result.stdout || result.stderr}`)
}

await browser.close()
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
