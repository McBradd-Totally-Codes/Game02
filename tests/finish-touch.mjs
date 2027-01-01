import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'

const { chromium } = createRequire(import.meta.url)('playwright')
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })
const page = await browser.newPage({ hasTouch: true })
const session = await page.context().newCDPSession(page)
const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
const advance = ms => page.clock.fastForward(ms)
const read = () => page.evaluate(() => getParty())
const errors = []
page.on('pageerror', e => errors.push(e.message))

// CDP can acknowledge a move before the compositor delivers it. Advance
// the game only after the matching pointer position reached the page.
async function steer(point) {
  await touch('touchMove', point)
  for (let n = 0; n < 50; n++) {
    if (await page.evaluate(({ x, y }) => pointer.x === x && pointer.y === y, point)) return
    await delay(8)
  }
  assert.fail('Steering gesture did not reach the page')
}

async function replay(width, height, hold) {
  const stick = { id: 1, x: 76, y: height / 2 }
  await advance(1550)
  await advance(1550)
  await touch('touchStart', stick)
  // Steer inward, keeping the same finger on the stick until the last
  // fraction of a second. Stay alive so this isn't a spectator gesture.
  const axis = value => Math.abs(value) > .16 ? -Math.sign(value) * 36 : 0
  let s = await read()
  while (s.phase === 'play' && s.event.time < 13.7) {
    const { x, z } = s.players[0]
    await steer({ ...stick, x: stick.x + axis(x), y: stick.y + axis(z) })
    await advance(100)
    s = await read()
  }
  assert.equal(s.event.phase, 'play')
  assert.ok(s.players[0].armed && !s.players[0].out)
  assert.ok(await page.isVisible('#stick'))
  if (hold) await steer({ ...stick, x: stick.x + 18 })
  else await touch('touchEnd')
  await advance(350)
  assert.equal((await read()).phase, 'final')
  if (hold) {
    // Hold still over the horn. A lift directly after the last CDP move
    // would create a fling even though the simulation advanced 350 ms.
    await delay(300)
    await touch('touchEnd')
  } else {
    // A new drag on the results screen can suppress the next native click
    // even when the browser sends both pointerdown and pointerup to Replay.
    const background = { ...stick, x: 7 }
    assert.equal(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).id, background), 'podium')
    await touch('touchStart', background)
    await touch('touchMove', { ...background, y: background.y - 36 })
    await touch('touchEnd')
  }
  // Chromium handles the end of a flick on a real clock, independently
  // of the simulated game clock. Never retry the tap or synthesize a click.
  await delay(125)
  assert.equal((await read()).phase, 'final')
  const button = await page.locator('#again').boundingBox()
  const before = await page.evaluate(() => replayClicks)
  await page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2)
  await advance(32)
  assert.equal(await page.evaluate(() => replayClicks), before + 1)
  const next = await read()
  assert.ok(next.practice && next.id === 'lodestone' && next.phase === 'ready')
  assert.ok(next.players.every(p => !p.score && !p.links && !p.armed))
  assert.equal(await page.isVisible('#stick'), false)
  console.log(width + 'x' + height, hold ? 'held steer' : 'results drag', 'one Replay tap passed')
}

try {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:02Z'))
  await page.goto(process.argv[2] || 'http://localhost:8000/')
  await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
    for (const type of ['pointerdown', 'pointermove']) {
      window.addEventListener(type, e => { window.pointer = { x: e.clientX, y: e.clientY } })
    }
    window.replayClicks = 0
    document.querySelector('#again').addEventListener('click', () => window.replayClicks++)
    Math.random = () => 3 / 16
    await document.fonts.ready
    document.querySelector('#practice').click()
    document.querySelector('[aria-label="Magnet Moon"]').click()
    document.querySelector('#practiceStart').click()
  })
  for (const [width, height] of [[320, 568], [1024, 768]]) {
    await page.setViewportSize({ width, height })
    await replay(width, height, true)
    await replay(width, height, false)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
