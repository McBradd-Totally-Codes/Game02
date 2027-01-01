import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { games } from '../site/catalog.js'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })
const page = await browser.newPage({ hasTouch: true })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('requestfailed', request => errors.push(request.url()))
const read = () => page.evaluate(() => getParty())
const team = async () => (await read()).event.teams[0]

async function advance(ms) {
  // Keep each frame below the host's two-second catch-up limit.
  while (ms > 0) {
    const next = Math.min(1500, ms)
    await page.clock.fastForward(next)
    ms -= next
  }
}

async function pad(index) {
  for (const pressed of [true, false]) {
    await page.evaluate(([i, pressed]) => { testPad.buttons[i].pressed = pressed }, [index, pressed])
    await advance(32)
  }
}

async function preview(id, first) {
  const index = games.findIndex(g => g.id === id)
  await page.locator('[data-practice-round="' + index + '"]').evaluate(el => el.click())
  if (first) {
    const hint = await page.locator('#practiceControls').innerText()
    assert.ok(hint.includes(first + ' first') && hint.includes('Swap jobs'), hint)
    for (const selector of ['#practiceRules', '#practiceControls', '#practiceStart']) {
      assert.ok(await page.locator(selector).evaluate(el => el.scrollHeight <= el.clientHeight + 1 &&
        el.getBoundingClientRect().bottom <= innerHeight + 1), id + ' ' + selector + ' clipped')
    }
  }
}

async function finish(squad = true) {
  await advance(17500)
  assert.equal((await read()).phase, 'final')
  assert.equal(await page.isVisible('#swapJobs'), squad)
  assert.equal(await page.textContent('#again'), 'Replay')
  assert.equal(await page.textContent('#home'), 'Practice')
  const issues = await page.evaluate(() => {
    const errors = []
    const rects = []
    for (const node of document.querySelectorAll('#result,#outcome,#totals,#next,#finish button:not([hidden]),#finishHint')) {
      const r = node.getBoundingClientRect()
      if (r.left < 0 || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth ||
          node.scrollWidth > node.clientWidth + 1) errors.push(node.id + ' clipped')
      if (node.matches('button') && (r.height < 44 || !node.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)))) {
        errors.push(node.id + ' unreachable')
      }
      if (rects.some(b => b.right > r.left && b.left < r.right && b.top < r.bottom && b.bottom > r.top)) {
        errors.push(node.id + ' overlaps')
      }
      rects.push(r)
    }
    return errors
  })
  assert.deepEqual(issues, [])
}

async function swap(device) {
  if (device === 'keyboard' || device === 'gamepad') {
    if (device === 'keyboard') await page.keyboard.press('ArrowRight')
    else await pad(15)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'swapJobs')
    if (device === 'keyboard') await page.keyboard.press('Enter')
    else await pad(0)
  } else if (device === 'touch') await page.tap('#swapJobs', { force: true })
  else await page.click('#swapJobs', { force: true })
  assert.equal(await page.getAttribute('body', 'data-input'), device)
}

async function fresh(id, other, job) {
  const s = await read()
  assert.ok(s.id === id && s.practice && s.humans === 1 && s.phase === 'ready')
  assert.deepEqual(s.event.teams[0].seats, other ? [1, 0] : [0, 1])
  assert.ok(s.event.teams.every(t => !t.wave && !t.score))
  assert.ok(s.players.every(p => !p.score && p.helped === false))
  assert.equal(await page.isVisible('#swapJobs'), false)
  assert.ok((await page.textContent('#introHint')).startsWith(job + ' · '))
  assert.ok(await page.locator('#introHint').evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
    el.getBoundingClientRect().bottom < document.querySelector('#scores').getBoundingClientRect().top))
}

// Use each second job to credit the human player alongside a real bot.
async function contribute(id) {
  await advance(3770)
  if (id === 'snail') {
    assert.equal(await page.textContent('#action span'), 'Trim')
    assert.equal(await page.isVisible('#moveHint'), false)
    await page.tap('#action', { force: true })
    await advance(64)
    assert.equal((await team()).trim, 'good')
    await advance(1100)
  }
  if (id === 'ember') {
    assert.equal(await page.textContent('#action span'), 'Shield')
    for (let wave = 0; wave < 4; wave++) {
      const key = (await team()).hail < 0 ? 'a' : 'd'
      await page.keyboard.down(key)
      await advance(64)
      await page.keyboard.press('Space')
      await advance(64)
      await page.keyboard.up(key)
      const t = await team()
      assert.ok(t.locked && t.plate === t.hail)
      await advance(wave < 3 ? 3172 : 2080)
    }
  }
  if (id === 'lung') {
    if ((await team()).first === 'in') await advance(710)
    assert.equal(await page.textContent('#alt span'), 'Out')
    assert.ok(await page.locator('#alt.next').isVisible())
    await pad(1)
    assert.equal((await team()).out, 'good')
    await advance(1750)
  }
  if (id === 'copper') {
    assert.equal(await page.textContent('#action span'), 'Pass')
    const { width, height } = page.viewportSize()
    await page.mouse.click(width * .74, height / 2)
    await advance(1420)
    const t = await team()
    assert.equal(t.puck, 1)
    assert.equal(t.phase, 'shoot')
    assert.equal(await page.isVisible('#action'), false)
    assert.match(await page.textContent('#cue'), /Guard/)
    await page.mouse.move(width * .24, height / 2)
    await advance(80)
    assert.equal((await team()).guard, -1)
    await advance(2300)
    assert.ok(await page.isVisible('#action'))
    assert.equal(await page.textContent('#action span'), 'Pass')
  }
  assert.ok((await read()).players[0].helped, id + ' partner badge')
}

try {
  await page.addInitScript(() => {
    window.testPad = { connected: true, index: 0, mapping: 'standard', axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [testPad] })
  })
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:02Z'))
  await page.goto(url)
  await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
    Math.random = () => 3 / 16
    await document.fonts.ready
    document.querySelector('#practice').click()
  })
  const cases = [
    ['snail', 'Driver', 'Sailor', 'touch', 320, 568],
    ['ember', 'Carrier', 'Escort', 'keyboard', 480, 275],
    ['lung', 'Inlet', 'Exhaust', 'gamepad', 1024, 768],
    ['copper', 'Striker', 'Feeder + Guard', 'mouse', 1366, 768]
  ]
  for (const [width, height] of [[320, 568], [480, 275]]) {
    await page.setViewportSize({ width, height })
    for (const [id, first] of cases) await preview(id, first)
  }
  for (const [id, first, second, device, width, height] of cases) {
    await page.setViewportSize({ width, height })
    await preview(id, first)
    await page.locator('#practiceStart').evaluate(el => el.click())
    await fresh(id, false, first)
    await finish()
    await swap(device)
    await fresh(id, true, second)
    await contribute(id)
    await finish()
    assert.ok((await read()).players[0].score > 0)
    await page.click('#again', { force: true })
    await fresh(id, true, second)
    await finish()
    await swap('touch')
    await fresh(id, false, first)
    await finish()
    await page.click('#home', { force: true })
    assert.equal(await page.textContent('#practiceTitle'), games.find(game => game.id === id).title)
    console.log(id, device, width + 'x' + height, 'swap, contribution, replay and swap back passed')
  }
  await preview('flutes')
  await page.locator('#practiceStart').evaluate(el => el.click())
  await finish(false)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
