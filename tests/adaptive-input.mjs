import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { games } from '../site/catalog.js'
import { familyFor } from '../site/challenges/index.js'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })
const expedition = game => ['rescue', 'tactics', 'racing'].includes(familyFor(game.id))

function installPad() {
  window.testPad = {
    connected: true, index: 0, mapping: 'standard', id: 'Test controller',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
  }
  Object.defineProperty(navigator, 'getGamepads', {
    value: () => [window.testPad, null, null, null]
  })
}

async function openPractice(page) {
  await page.addInitScript(installPad)
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:02Z'))
  await page.goto(url)
  const ids = await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
    const { games } = await import('./catalog.js')
    await document.fonts.ready
    document.querySelector('#practice').click()
    return games.map(game => game.id)
  })
  assert.deepEqual(ids, games.map(game => game.id), 'Served catalog differs from this checkout')
  assert.equal(await page.locator('[data-practice-round]').count(), games.length)
}

async function startRound(page, index, seed = 3 / 16) {
  await page.evaluate(({ index, seed }) => {
    Math.random = () => seed
    document.querySelector('[data-practice-round="' + index + '"]').click()
    document.querySelector('#practiceStart').click()
  }, { index, seed })
  // The game caps elapsed time at two seconds per frame. Split the countdown.
  await page.clock.fastForward(1600)
  await page.clock.fastForward(1600)
}

async function switchInput(page, mode, index, step) {
  const { width, height } = page.viewportSize()
  // Move far enough from the previous mouse location to count as a new input.
  if (mode === 'mouse') await page.mouse.move(width * .54 + (index % 2) * 20 + step * 10, height * .57)
  if (mode === 'keyboard') await page.keyboard.press('ArrowRight')
  if (mode === 'touch') await page.touchscreen.tap(width * .29, height * .58)
  if (mode === 'gamepad') await page.evaluate(() => { testPad.axes[0] = .86 })
  await page.clock.fastForward(40)
  if (mode === 'gamepad') {
    await page.evaluate(() => { testPad.axes[0] = 0 })
    await page.clock.fastForward(32)
  }
}

// Check what is actually displayed, independently of the game's hint generator.
function checkPrompts({ game, mode }) {
  const issues = []
  const state = getParty()
  if (state?.phase !== 'play' || state.id !== game.id) issues.push('Expected active game, got ' + state?.id + ' ' + state?.phase)
  if (document.body.dataset.input !== mode) issues.push('Input stayed on ' + document.body.dataset.input)
  const [primary, secondary, direction] = {
    mouse: ['Left click', 'Right click', 'Point'],
    keyboard: ['Space', 'Enter', game.horizontal ? 'A/D' : 'WASD'],
    touch: ['Tap', 'Tap', 'Drag'],
    gamepad: ['A', 'B', 'Stick']
  }[mode]
  const boxes = new Map()

  function checkLayout(id, expected) {
    const el = document.getElementById(id)
    const rect = el.getBoundingClientRect()
    const visible = el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !!rect.width && !!rect.height
    if (visible !== expected) issues.push(id + (expected ? ' hidden' : ' unexpectedly visible'))
    if (!visible) return null
    if (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1 ||
        el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
      issues.push(id + ' clipped')
    }
    for (const [other, box] of boxes) {
      if (Math.min(rect.right, box.right) - Math.max(rect.left, box.left) > 1 &&
          Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) > 1) {
        issues.push(id + ' overlaps ' + other)
      }
    }
    boxes.set(id, rect)
    if (el.matches('button:enabled') &&
        !el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))) {
      issues.push(id + ' obstructed')
    }
    return el
  }

  function checkButton(id, expected, binding, label) {
    const button = checkLayout(id, expected)
    if (!button) return
    const key = button.querySelector('small')
    const name = button.querySelector('span')
    if (key.textContent !== binding || key.checkVisibility() !== (mode !== 'touch')) {
      issues.push(id + ' expected ' + binding + ', got ' + button.innerText)
    }
    if (!name.checkVisibility() || name.textContent !== label) {
      issues.push(id + ' expected label ' + label + ', got ' + name.textContent)
    }
  }

  const dual = ['alternate', 'choice', 'echo'].includes(game.control)
  const alternatingTouch = mode === 'touch' && game.control === 'alternate'
  const alternate = game.control === 'echo' ? 'Moon' : game.secondary ?? game.action
  const dark = game.id === 'nap' && state.event.phase === 'play'
  checkLayout('scores', !dark)
  if (game.id === 'nap') {
    checkLayout('clock', !dark)
    checkLayout('team', !dark)
    checkLayout('path', false)
    if (dark) {
      if (document.getElementById('clock').textContent || document.getElementById('team').textContent) {
        issues.push('Counting HUD leaks time or totals')
      }
      const cue = checkLayout('cue', true)
      const taps = state.players[0].taps
      if (cue?.innerText !== ['Count 3 s', 'Count 5 s', 'Marked'][taps]) issues.push('Wrong local tap cue')
      if (document.getElementById('action').disabled !== (taps === 2)) issues.push('Wrong mark availability')
    }
  }
  if (game.id === 'snore') {
    const cue = checkLayout('cue', true)
    const role = state.event.sleeper === 0 ? /^(Watch|← Toy|Toy →|Aim|Throw!)$/ : /^(Wind!|Slide)$/
    if (!role.test(cue?.innerText)) issues.push('Unexpected role cue ' + cue?.innerText)
  }
  const action = game.id === 'snore' ? (state.event.sleeper === 0 ? 'Throw' : 'Wind') : game.primary ?? game.action
  checkButton('action', game.control !== 'steer', primary, alternatingTouch ? 'Right' : action)
  checkButton('alt', dual, secondary, alternatingTouch ? 'Left' : alternate)
  if (dual && boxes.has('action') && boxes.has('alt')) {
    const primaryLeft = boxes.get('action').left < boxes.get('alt').left
    if (primaryLeft !== (game.control === 'choice')) issues.push('Buttons reversed')
  }
  const move = checkLayout('moveHint', ['move', 'steer'].includes(game.control))
  if (move && (!move.innerText.includes(direction) || game.horizontal && !/left|sideways/.test(move.innerText))) {
    issues.push('Unexpected movement hint ' + move.innerText)
  }
  return issues
}

async function useAction(page, mode) {
  if (mode === 'keyboard') await page.keyboard.press('Space')
  if (mode === 'gamepad') await page.evaluate(() => { testPad.buttons[0].pressed = true })
  if (mode === 'touch' || mode === 'mouse') {
    // Switch directly from key hints by hitting the button that is on screen.
    const { x, y, width, height } = await page.locator('#action').boundingBox()
    const target = [x + width / 2, y + height / 2]
    if (mode === 'touch') await page.touchscreen.tap(...target)
    else await page.mouse.click(...target)
  }
  await page.clock.fastForward(40)
  if (mode === 'gamepad') {
    await page.evaluate(() => { testPad.buttons[0].pressed = false })
    await page.clock.fastForward(32)
  }
}

async function checkExpedition(page, game, mode) {
  const { id, control } = game
  async function availability(enabled, alternate = enabled) {
    assert.deepEqual(await page.evaluate(checkPrompts, { game, mode }), [], id + ' ' + mode)
    if (control !== 'steer') assert.equal(await page.isEnabled('#action'), enabled, id + ' primary')
    if (control === 'choice') assert.equal(await page.isEnabled('#alt'), alternate, id + ' alternate')
  }

  if (control === 'steer') {
    mode = 'keyboard'
    const before = await page.evaluate(() => getParty().players[0].x)
    await page.keyboard.down('ArrowRight')
    await page.clock.fastForward(180)
    await page.keyboard.up('ArrowRight')
    assert.ok(await page.evaluate(() => getParty().players[0].x) > before, id + ' should move right')
  } else {
    assert.ok(await page.isEnabled('#action'), id + ' first attempt')
    if (control === 'choice') assert.ok(await page.isEnabled('#alt'), id + ' first alternate')
    await useAction(page, mode)
    await availability(false)
  }

  // Just after the first 3.5s wave, a new attempt should be available.
  // Spark has swapped senders, an early Burst has recovered, a spent Cut
  // stays spent on this ledge and an uncoupled rider cannot jump off twice.
  await page.clock.fastForward(1600)
  await page.clock.fastForward(1600)
  await availability(!['spark', 'quarry', 'hitch'].includes(id))
  if (id === 'spark') {
    await page.clock.fastForward(600)
    await availability(true)
  }
  if (id === 'auction') {
    await useAction(page, mode)
    await availability(false)
    await page.clock.fastForward(1750)
    await page.clock.fastForward(1750)
    assert.equal(await page.evaluate(() => getParty().players[0].tickets), 0)
    await availability(false, true)
  }
}

async function checkNap(page, game, mode) {
  const check = async (phase, taps) => {
    const state = await page.evaluate(() => getParty())
    assert.equal(state.event.phase, phase)
    assert.equal(state.players[0].taps, taps)
    assert.deepEqual(await page.evaluate(checkPrompts, { game, mode }), [], 'nap ' + phase)
  }
  assert.equal(await page.evaluate(() => getParty().players[0].taps), 0)
  for (let taps = 1; taps <= 2; taps++) {
    await useAction(page, mode)
    await check('play', taps)
  }
  // Advance to the 13-second reveal without crossing the round end.
  const remaining = await page.evaluate(() => getParty().remaining)
  let ms = Math.round((remaining - .5) * 1000)
  while (ms > 0) {
    await page.clock.fastForward(Math.min(ms, 1600))
    ms -= 1600
  }
  await check('reveal', 2)
}

async function run(name, width, height, touch, actionMode) {
  const modes = touch ? ['mouse', 'keyboard', 'touch', 'gamepad', 'keyboard'] : ['mouse', 'keyboard', 'gamepad', 'mouse']
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('requestfailed', request => errors.push(request.url() + ' ' + request.failure().errorText))
  let label = name + '-practice'
  try {
    await openPractice(page)
    const rounds = [...games.entries()]
    // The default seed gives the local pilot a mouse. Replay with the sleeper.
    const snore = games.findIndex(game => game.id === 'snore')
    rounds.push([snore, games[snore], 1 / 16])
    for (const [round, [index, game, seed]] of rounds.entries()) {
      label = name + '-' + game.id
      await startRound(page, index, seed)
      if (game.id === 'snore') {
        assert.equal(await page.evaluate(() => getParty().event.sleeper === 0), seed !== undefined)
      }
      if (game.id === 'nap') {
        assert.equal(await page.evaluate(() => getParty().event.phase), 'intro')
        await page.clock.fastForward(1600)
        await page.clock.fastForward(500)
      }
      for (const [step, mode] of modes.entries()) {
        label = name + '-' + game.id + '-' + mode
        await switchInput(page, mode, round, step)
        const issues = await page.evaluate(checkPrompts, { game, mode })
        assert.deepEqual([...issues, ...errors], [], label)
      }
      if (game.id === 'nap') {
        label = name + '-nap-marks'
        await checkNap(page, game, actionMode)
      }
      if (expedition(game)) {
        label = name + '-' + game.id + '-availability'
        await checkExpedition(page, game, actionMode)
      }
      await page.keyboard.press('Escape')
    }
    assert.deepEqual(errors, [])
    console.log(name, games.length, 'games plus a second Snore role,', rounds.length * modes.length, 'input checks passed')
  } catch (error) {
    const path = 'local/adaptive-input/' + label + '.png'
    await mkdir('local/adaptive-input', { recursive: true })
    console.error(label, errors, path)
    // A failed navigation can leave Chromium without a painted frame on first capture.
    try {
      await page.screenshot({ path })
    } catch (captureError) {
      console.error(captureError)
      if (!page.isClosed()) {
        await page.waitForTimeout(100)
        await page.screenshot({ path }).catch(console.error)
      }
    }
    throw error
  } finally {
    await page.context().close()
  }
}

try {
  await run('Phone', 360, 640, true, 'touch')
  await run('Tablet', 1024, 768, true, 'gamepad')
  await run('Desktop', 1366, 768, false, 'keyboard')
  await run('Compact', 320, 568, true, 'touch')
  await run('Landscape', 568, 320, true, 'mouse')
} finally {
  await browser.close()
}
