import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createParty, stepParty } from '../site/game.js'
import { games } from '../site/catalog.js'
import { familyFor } from '../site/challenges/index.js'
import { pilotGame, prompt as controlPrompt } from '../site/input.js'
import { challenges } from './challenges-inputs.mjs'
import { playEvent } from './events-inputs.mjs'
import { playExpedition, replayExpedition } from './expedition-inputs.mjs'
import { playPartner, replayPartner } from './partner-inputs.mjs'
import { objectives, squadJobs } from './objective-inputs.mjs'
import { weather, weatherFamilies } from './weather-inputs.mjs'
import { docks, dockFamilies } from './docks-inputs.mjs'
import { crater, craterFamilies } from './crater-inputs.mjs'
import { orchard, orchardFamilies } from './orchard-inputs.mjs'
import { fair, fairFamilies } from './fair-inputs.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const suite = process.argv[3] || 'all'
const events = ['survival', 'sport', 'puzzle']
const expeditions = ['rescue', 'tactics', 'racing']
const partners = ['partners', 'showdown', 'instinct']
const objectiveFamilies = ['fieldwork', 'finals', 'squads']
const suites = ['all', 'classic', 'challenges', 'events', ...events, 'expeditions', ...expeditions, ...partners,
  'objectives', 'objectives-pad', ...objectiveFamilies, 'weather', 'weather-pad', ...weatherFamilies,
  'docks', 'docks-pad', ...dockFamilies, 'crater', 'crater-pad', ...craterFamilies,
  'orchard', 'orchard-pad', ...orchardFamilies, 'fair', 'fair-pad', ...fairFamilies]
assert.ok(suites.includes(suite), 'Expected one of ' + suites.join(', '))
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })

// Expose a standard controller to the browser's usual poll loop. Keep it idle
// until the test uses it, including on devices with a touchscreen.
function installPad() {
  const pad = {
    connected: true, index: 0, mapping: 'standard', id: 'Test controller',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
  }
  Object.defineProperty(navigator, 'getGamepads', {
    value: () => [pad.connected ? pad : null, null, null, null]
  })
  window.testPad = pad
  window.poll = () => new Promise(requestAnimationFrame)
}

async function press(page, button) {
  await page.evaluate(async index => {
    const button = testPad.buttons[index]
    Object.assign(button, { pressed: true, touched: true, value: 1 })
    await poll()
    Object.assign(button, { pressed: false, touched: false, value: 0 })
    await poll()
  }, button)
}

async function mode(page, device) {
  await page.locator('body[data-input="' + device + '"]').waitFor()
}

async function prompt(page, selector, pattern) {
  const element = page.locator(selector)
  await element.waitFor()
  assert.match(await element.innerText(), pattern, selector + ' should show ' + pattern)
}

async function fit(page, label, selectors) {
  const issues = await page.evaluate(selectors => {
    const issues = []
    for (const selector of selectors.split(',')) {
      const el = document.querySelector(selector)
      const box = el?.getBoundingClientRect()
      const strip = el?.closest('.practiceFilters')?.getBoundingClientRect()
      if (strip && (box.left < strip.left - 1 || box.right > strip.right + 1)) {
        issues.push(selector + ' clipped by filter strip')
      }
      if (!box?.width || !box.height || box.left < -1 || box.top < -1 ||
          box.right > innerWidth + 1 || box.bottom > innerHeight + 1 ||
          el.scrollWidth > el.clientWidth + 1 ||
          (el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible')) {
        issues.push(selector + ' hidden or clipped')
      } else if (el.matches('button:enabled') && getComputedStyle(el).pointerEvents !== 'none' &&
          !el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) {
        issues.push(selector + ' obstructed')
      }
    }
    return issues
  }, selectors)
  const { width, height } = page.viewportSize()
  if (process.env.GAME02_SHOTS || issues.length) {
    await page.screenshot({ path: 'local/inputs/' + width + 'x' + height + '-' + label + '.png' })
  }
  assert.deepEqual(issues, [], width + 'x' + height + ' ' + label)
}

async function run(name, width, height, touch, test) {
  const errors = []
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  page.setDefaultTimeout(10_000)
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('requestfailed', request => errors.push(request.url() + ' ' + request.failure().errorText))
  await page.addInitScript(installPad)
  try {
    await page.goto(url, { timeout: 30_000 })
    await page.evaluate(async () => {
      window.getParty = (await import('./main.js')).getParty
      // Repeat an Echo Code symbol and keep the Practice courses reproducible.
      Math.random = () => 3 / 16
      await document.fonts.ready
      await poll()
    })
    await fit(page, 'menu', '#solo,#host,#join,#local,#practice,#inputHint')
    await test(page, touch)
    assert.deepEqual(errors, [])
    console.log(name, 'passed')
  } catch (error) {
    console.error(name, errors, await page.locator('body').innerText())
    await page.screenshot({ path: 'local/inputs/' + name + '-error.png' })
    throw error
  } finally {
    await page.context().close()
  }
}

const round = id => '[data-practice-round="' + games.findIndex(game => game.id === id) + '"]'
const play = (page, id) => page.waitForFunction(id => {
  const state = getParty()
  return state?.id === id && state.phase === 'play'
}, id)
const score = (page, value) => page.waitForFunction(value => {
  const p = getParty().players[0]
  return p.score === value && !p.cooldown &&
    document.querySelector('#scores b').textContent === String(value)
}, value)

async function practice(page, id, touch = false) {
  const pick = selector => touch ? page.tap(selector) : page.click(selector)
  const game = games.find(game => game.id === id)
  await pick(round(id))
  await mode(page, touch ? 'touch' : 'mouse')
  assert.equal(await page.textContent('#practiceTitle'), game.title)
  await fit(page, 'guide-actions-' + id, '#practiceMore,#practiceStart')
  if (await page.isHidden('#practiceRules')) await pick('#practiceMore')
  const rules = await page.textContent('#practiceRules')
  const custom = objectiveFamilies.includes(familyFor(id)) || weatherFamilies.includes(familyFor(id))
  if (!custom) assert.match(rules, id === 'discus' ? /meters/i : /point/i)
  if (game.rule) assert.equal(rules, game.rule)
  await prompt(page, '#practiceControls', touch ? /drag|button|tap/i : /point|click/i)
  if (game.control === 'choice') {
    const hints = (await page.innerText('#practiceControls')).toLowerCase()
    for (const label of [game.primary, game.secondary]) assert.ok(hints.includes(label.toLowerCase()), hints)
  }
  await fit(page, 'guide-' + id, round(id) + ',#practiceTitle,#practiceRules,#practiceControls,#practiceBack,#practiceStart')
  await pick('#practiceStart')
  await page.locator('#intro').waitFor()
  assert.equal(await page.textContent('#title'), game.title)
  assert.equal(await page.textContent('#goal'), game.goal)
  const state = await page.evaluate(() => getParty())
  const pilot = pilotGame(game, state, 0)
  let expected = custom
    ? controlPrompt(pilot, touch ? 'touch' : 'mouse', state.event, 0)
    : await page.textContent('#practiceControls')
  if (squadJobs[id]) expected = squadJobs[id][0] + ' · ' + expected
  if (id === 'snore') {
    const role = await page.evaluate(() => getParty().event.sleeper === 0 ? 'throw' : 'wind')
    expected = expected.replace('wind / throw', role)
  }
  assert.equal(await page.textContent('#introHint'), expected)
  await fit(page, 'intro-' + id, '#title,#goal,#introHint,#count')
  await prompt(page, '#introHint', touch ? /drag|button|tap/i : /point|click|mouse/i)
  await play(page, id)
  const steering = ['move', 'steer'].includes(pilot.control)
  assert.equal(await page.isVisible('#moveHint'), steering)
  assert.equal(await page.isVisible('#action'), pilot.control !== 'steer')
  assert.equal(await page.isVisible('#alt'), ['alternate', 'echo', 'choice'].includes(game.control))
  if (game.control === 'choice') {
    assert.equal(await page.textContent('#action span'), game.primary)
    assert.equal(await page.textContent('#alt span'), game.secondary)
  }
}

// The catalog shuffle consumes random draws before the board is dealt.
// Find a contested core followed by a shop, then play it via controller.
function contestedSeed() {
  const random = Math.random
  try {
    for (let n = 1; n < 256; n++) {
      Math.random = () => n / 256
      const s = createParty(true)
      const tick = input => stepParty(s, [input], 1 / 60)
      tick({ choice: 1 })
      for (let i = 0; i < 6; i++) tick({ alt: true })
      tick({ action: true })
      const stops = []
      for (let i = 0; i < 600 && s.board.stage !== 'land'; i++) {
        const { stage, offers, choices } = s.board
        const stop = offers[0] || (stage === 'fork' && choices[0] < 0 && 'fork')
        if (stop) stops.push(stop)
        tick(stop ? { choice: Number(stop === 'shop') } : {})
      }
      const [cat, rabbit] = s.players
      if (stops.join() === 'core,fork,shop' && !cat.cores && rabbit.cores &&
          cat.node === 10 && cat.credits === 20 && !cat.gear.length) return n / 256
    }
    assert.fail('No contested core and shop route from Reef Cut')
  } finally {
    Math.random = random
  }
}

async function controller(page) {
  await page.evaluate(seed => { Math.random = () => seed }, contestedSeed())
  await mode(page, 'keyboard')
  await press(page, 13)
  await mode(page, 'gamepad')
  await prompt(page, '#inputHint', /d-pad|stick|controller|gamepad/i)
  await press(page, 15)
  await page.locator('#join:focus').waitFor()
  await press(page, 0)
  for (const key of [12, 15, 13]) await press(page, key)
  assert.equal(await page.inputValue('#roomCode'), 'BZAA')
  await press(page, 1)
  await page.locator('#solo').waitFor()
  await press(page, 0)
  await fit(page, 'board', '[data-choice="0"],[data-choice="1"],#exit')
  await press(page, 12)
  await page.locator('#atlas[open]').waitFor()
  const dock = await page.evaluate(() => getParty().circuit.core)
  await press(page, 15)
  await prompt(page, '#spotInfo', new RegExp('^#' + (dock + 1) + ' '))
  await press(page, 14)
  await prompt(page, '#spotInfo', /Core dock/i)
  await press(page, 1)
  await page.locator('#atlas').waitFor({state:'hidden'})
  assert.equal(await page.evaluate(() => getParty().board.votes[0]), -1)
  await press(page, 1)
  await prompt(page, '#roll', /\bA\b/i)
  assert.equal(await page.evaluate(() => getParty().board.votes[0]), 1)
  // Use the Dial to reach the contested Core dock. With this seed Rabbit
  // wins the sale on initiative, leaving our credits for the next shop.
  for (let n = 1; n <= 6; n++) {
    await press(page, 1)
    await page.waitForFunction(n => getParty().board.gear[0] === n, n)
  }
  await press(page, 0)
  await page.waitForFunction(() => getParty().board.die[0] === 6)
  await prompt(page, '[data-choice="0"]', /buy core/i)
  await press(page, 0)
  await page.waitForFunction(() => getParty().board.stage === 'fork')
  assert.deepEqual(await page.evaluate(() => getParty().players.slice(0, 2).map(p => p.cores)), [0, 1])
  await prompt(page, '[data-choice="0"]', /fuel trail/i)
  await press(page, 0)
  await prompt(page, '[data-choice="0"]', /twin/i)
  await press(page, 1)
  await page.waitForFunction(() => getParty().board.stage === 'land')
  const pilot = await page.evaluate(() => getParty().players[0])
  assert.equal(pilot.node, 10)
  assert.equal(pilot.credits, 20)
  assert.deepEqual(pilot.gear, [])
  await press(page, 9)
  await page.locator('#solo').waitFor()
  await press(page, 12)
  await page.locator('#openRules:focus').waitFor()
  await press(page, 0)
  await page.locator('#boardRules[open]').waitFor()
  await press(page, 1)
  await press(page, 12)
  await press(page, 15)
  await page.locator('#practice:focus').waitFor()
  await press(page, 0)
  await prompt(page, '#practicePrompt', /stick|d-pad/i)
  await press(page, 0)
  await page.locator('#practiceStart:focus').waitFor()
  await press(page, 0)
  await play(page, 'stars')
  await page.evaluate(() => { testPad.axes[0] = -1 })
  await page.waitForFunction(() => getParty().players[0].vx < -2)
  await prompt(page, '#moveHint', /stick|d-pad/i)
  await press(page, 0)
  await page.waitForFunction(() => getParty().players[0].cooldown > 0)
  await page.evaluate(() => { testPad.connected = false })
  await mode(page, 'keyboard')
  await prompt(page, '#moveHint', /wasd|arrow/i)
  await page.waitForFunction(() => getParty().players[0].vx === 0)
  await page.keyboard.down('d')
  await page.waitForFunction(() => getParty().players[0].vx > 2)
  await page.keyboard.up('d')
}

async function hybrid(page) {
  await page.tap('#practice')
  await practice(page, 'balloon', true)
  await fit(page, 'alternate', '#alt,#action,#scores,#exit,#cue')
  await page.tap('#action')
  await score(page, 1)
  await page.tap('#alt')
  await score(page, 2)
  await page.keyboard.press('Space')
  await mode(page, 'keyboard')
  await prompt(page, '#alt', /enter/i)
  await score(page, 3)
  await page.keyboard.press('Enter')
  await score(page, 4)
  await page.mouse.click(400, 380)
  await mode(page, 'mouse')
  await prompt(page, '#alt', /right click/i)
  await score(page, 5)
  await page.mouse.click(400, 380, { button: 'right' })
  await score(page, 6)
  await press(page, 0)
  await mode(page, 'gamepad')
  await prompt(page, '#alt', /\bB\b/i)
  await score(page, 7)
  await press(page, 1)
  await score(page, 8)
  await page.locator('#again').waitFor({ timeout: 25_000 })
  await fit(page, 'results', '#result,#totals,#again,#home,#finishHint')
  await press(page, 0)
  await play(page, 'balloon')
  await score(page, 0)
  await page.tap('#action')
  await mode(page, 'touch')
  await score(page, 1)
}

async function phone(page) {
  await mode(page, 'touch')
  await page.tap('#solo')
  await fit(page, 'drop', '[data-choice="0"],[data-choice="1"],#exit')
  await page.tap('[data-choice="0"]')
  await page.tap('#roll')
  await page.waitForFunction(() => getParty().board.die[0] > 0)
  await page.tap('#exit')
  await page.tap('#practice')
  await practice(page, 'fishing', true)
  await fit(page, 'move', '#action,#moveHint,#exit,#scores')
  await page.keyboard.press('ArrowUp')
  await mode(page, 'keyboard')
  const session = await page.context().newCDPSession(page)
  const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [{ x: 70, y: 325 }])
  await touch('touchMove', [{ x: 20, y: 325 }])
  await mode(page, 'touch')
  await prompt(page, '#moveHint', /drag/i)
  await page.locator('#stick').waitFor()
  await page.waitForFunction(() => getParty().players[0].vx < -2)
  await touch('touchCancel', [])
  await page.locator('#stick').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => getParty().players[0].vx === 0)
  await page.tap('#exit')
  await page.setViewportSize({ width: 640, height: 360 })
  await practice(page, 'echo', true)
  await fit(page, 'echo', '#action,#alt,#exit,#scores,#cue')
  await prompt(page, '#action', /sun/i)
  await prompt(page, '#alt', /moon/i)
  const code = await page.evaluate(() => getParty().code)
  assert.ok(code.some((symbol, i) => symbol === code[i - 1]), 'Echo should exercise a repeated symbol')
  await page.waitForFunction(() => !getParty().showing)
  for (const [index, symbol] of code.entries()) {
    await page.tap(symbol ? '#alt' : '#action')
    await score(page, index + 1)
  }
}

async function desktop(page) {
  await page.click('#local')
  await page.keyboard.press('a')
  await page.keyboard.press('9')
  await prompt(page, '#roll', /space/i)
  await prompt(page, '#roll2', /enter/i)
  assert.deepEqual(await page.evaluate(() => getParty().board.votes.slice(0, 2)), [0, 1])
  // Deliver multiple taps in a single host tick, as a burst of remote inputs can do.
  await page.evaluate(() => {
    for (const code of ['KeyF', 'KeyF', 'KeyF', 'Space']) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }))
    }
  })
  await page.waitForFunction(() => getParty().board.die[0] === 3 && !getParty().board.die[1])
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => getParty().board.die[1] > 0)
  await page.keyboard.press('Escape')
  await page.click('#practice')
  assert.equal(await page.locator('[data-practice-round]').count(), games.length)
  for (const { id, control } of games) {
    if (familyFor(id) || ['fishing', 'balloon', 'echo'].includes(id)) continue
    console.log('Practicing', id)
    await practice(page, id)
    if (id === 'relay') {
      for (const target of ['cells', 'docks']) {
        await page.waitForFunction(target => {
          const state = getParty()
          const player = state.players[0], goal = state[target][1]
          const dx = goal.x - player.x, dz = goal.z - player.z
          const arrived = Math.hypot(dx, dz) < .7
          const speed = Math.max(1.6, Math.hypot(dx, dz))
          testPad.axes = arrived ? [0, 0] : [dx / speed, dz / speed]
          return arrived
        }, target)
        await press(page, 0)
        if (target === 'cells') {
          await page.waitForFunction(() => getParty().players[0].carry)
          await prompt(page, '#action', /drop/i)
        } else await score(page, 1)
      }
    } else if (control === 'move' || control === 'steer') {
      await prompt(page, '#moveHint', /point|mouse/i)
      await page.mouse.move(60, 360)
      await page.waitForFunction(() => getParty().players[0].vx < -1)
      if (control === 'move') {
        await page.mouse.click(60, 360)
        await page.waitForFunction(() => getParty().players[0].cooldown > 0)
      }
    } else if (id === 'dance') {
      // Only tap on the illuminated beat. A missed beat leaves the same side lit next time.
      for (const [side, key, target] of [['action', 'Space', 1], ['alt', 'Enter', 2]]) {
        for (let attempt = 0; attempt < 4; attempt++) {
          await page.locator('#' + side + '.next').waitFor()
          await page.keyboard.press(key)
          await page.locator('#' + side + '.next').waitFor({ state: 'hidden' })
          if (await page.evaluate(() => getParty().players[0].score) === target) break
        }
        await score(page, target)
      }
    } else {
      if (id === 'signals') await page.waitForFunction(() => getParty().green && getParty().progress < .4)
      if (id === 'precision') await page.waitForFunction(() => Math.abs(getParty().needle - getParty().bull) < .06)
      await page.keyboard.press('Space')
      if (id === 'signals') await score(page, 1)
      else if (id === 'runner') await page.waitForFunction(() => getParty().players[0].y > 0)
      else await page.waitForFunction(() => getParty().players[0].cooldown > 0)
    }
    await page.keyboard.press('Escape')
    await page.locator('#practiceGuide').waitFor()
  }
}

try {
  if (suite === 'all' || suite === 'classic') {
    await run('Controller', 1280, 720, false, controller)
    await run('Phone', 360, 640, true, phone)
    await run('Tablet', 1024, 768, true, hybrid)
    await run('Desktop', 1366, 768, false, desktop)
  }
  const helpers = { practice, fit, press, mode, prompt, play }
  if (suite === 'all' || suite === 'challenges') {
    const check = (page, touch) => challenges(page, touch, helpers)
    await Promise.all([
      run('Challenge desktop', 1366, 768, false, check),
      run('Challenge phone', 360, 640, true, check)
    ])
  }
  if (suite === 'all' || suite === 'events' || events.includes(suite)) {
    const families = events.includes(suite) ? [suite] : events
    const check = (page, touch) => challenges(page, touch, helpers, families, playEvent)
    await Promise.all([
      run('Events desktop', 1366, 768, false, check),
      run('Events phone', 360, 640, true, check),
      run('Events tablet', 1024, 768, true, check)
    ])
  }
  if (suite === 'all' || suite === 'expeditions' || expeditions.includes(suite)) {
    const families = expeditions.includes(suite) ? [suite] : expeditions
    const check = (page, touch) => challenges(page, touch, helpers, families, playExpedition, replayExpedition)
    await Promise.all([
      run('Expeditions desktop', 1366, 768, false, check),
      run('Expeditions phone', 320, 568, true, check),
      run('Expeditions tablet', 1024, 768, true, check)
    ])
  }
  if (suite === 'all' || partners.includes(suite)) {
    const families = suite === 'all' || suite === 'partners' ? partners : [suite]
    const check = (page, touch) => challenges(page, touch, helpers, families, playPartner, replayPartner)
    await Promise.all([
      run('Partners desktop', 1366, 768, false, check),
      run('Partners phone', 320, 568, true, check),
      run('Partners tablet', 1024, 768, true, check)
    ])
  }
  for (const [name, check, group] of [
    ['objectives', objectives, objectiveFamilies], ['weather', weather, weatherFamilies],
    ['docks', docks, dockFamilies], ['crater', crater, craterFamilies],
    ['orchard', orchard, orchardFamilies], ['fair', fair, fairFamilies]
  ]) {
    const pad = suite === name + '-pad'
    if (suite !== 'all' && !pad && suite !== name && !group.includes(suite)) continue
    // Fair examples after the preview URL: "fair", "masque phone silkrun",
    // "fair all clasp", "fair-pad postmark" and "fair-pad loomhouse".
    const padFamily = suite === 'fair-pad' && group.includes(process.argv[4])
    const families = padFamily ? [process.argv[4]] : group.includes(suite) ? [suite] : group
    const layouts = [
      ['keyboard', 1366, 768], ['mouse', 1280, 720],
      ['tablet', 1024, 768], ['phone', 320, 568], ['landscape', 568, 320]
    ]
    // Focus a probe by layout (or "all") and game ID.
    const layout = pad ? 'gamepad' : name !== 'objectives' ? process.argv[4] : null
    const only = pad && !padFamily ? process.argv[5] ?? process.argv[4] : process.argv[5]
    const devices = !layout || layout === 'all' ? layouts :
      [...layouts, ['gamepad', 1280, 800]].filter(([id]) => id === layout)
    assert.ok(devices.length, 'Unknown layout ' + layout)
    // The README's Python preview has a small socket backlog. Stagger
    // module downloads but keep all five real-time games running together.
    const runs = devices.map(async ([device, width, height], index) => {
      await new Promise(resolve => setTimeout(resolve, index * 1500))
      const touch = ['tablet', 'phone', 'landscape'].includes(device)
      return run(name + ' ' + device, width, height, touch,
        page => check(page, touch ? 'touch' : device, helpers, families, only))
    })
    const results = await Promise.allSettled(runs)
    const errors = results.filter(r => r.status === 'rejected').map(r => r.reason)
    if (errors.length) throw new AggregateError(errors, 'Practice ' + name + ' failed')
  }
} finally {
  await browser.close()
}
