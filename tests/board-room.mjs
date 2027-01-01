import assert from 'node:assert/strict'
import { onlineBrief } from './online-brief.mjs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://127.0.0.1:8414/'
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })
const crew = [], errors = []
const everyone = fn => Promise.all(crew.map(fn))
const state = page => page.evaluate(() => getParty())
const phone = 7

async function pilot(i) {
  const mobile = i === phone
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 640 } :
      i === 0 ? { width: 1280, height: 720 } : { width: 560, height: 360 },
    hasTouch: mobile, isMobile: mobile
  })
  page.on('pageerror', error => errors.push(error))
  page.setDefaultTimeout(45000)
  await page.goto(url)
  await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
    const { Sprite, Vector3 } = await import('./vendor/three.js')
    // The board's YOU sprite is the only 1.86:1 label directly on the planet.
    // Read its actual projection without changing the camera or network state.
    Sprite.prototype.onBeforeRender = function (renderer, scene, camera) {
      if (this.parent?.parent !== scene || Math.abs(this.scale.x / this.scale.y - 1.86) > .001) return
      const canvas = renderer.domElement
      const unit = canvas.clientWidth / (camera.right - camera.left)
      const center = new Vector3().setFromMatrixPosition(this.matrixWorld).project(camera)
      const x = (1 + center.x) * canvas.clientWidth / 2
      const y = (1 - center.y) * canvas.clientHeight / 2
      const w = this.scale.x * unit / 2, h = this.scale.y * unit / 2
      window.marker = { unit, x, y, w, h, frame: performance.now() }
    }
  })
  crew.push(page)
  return page
}

async function stage(phase, leg, boardStage) {
  await everyone(page => page.waitForFunction(({ phase, leg, boardStage }) => {
    const s = getParty()
    return s?.phase === phase && s.leg === leg && (!boardStage || s.board.stage === boardStage)
  }, { phase, leg, boardStage }))
}

async function sync(label) {
  const states = await everyone(state)
  // The host alone holds secrets, and the countdown advances between snapshots.
  for (const s of states) {
    delete s.seed
    delete s.circuit.secret
    delete s.remaining
    delete s.event?.private
    if (s.id === 'bluff') delete s.event?.picks
    if (s.id === 'suds' && s.event) {
      const coordinate = n => Math.round(n * 1e5) / 1e5 || 0
      for (const p of s.players) p.trail = p.trail.map(([x, z, t]) => [coordinate(x), coordinate(z), t])
    }
    for (const p of s.players) delete p.lapses
  }
  assert.equal(states[0].humans, 8)
  assert.equal(states[0].players.length, 8)
  states.slice(1).forEach((s, i) => {
    const host = states[0]
    const players = host.id === 'hem' && host.event
      ? host.players.map((p, j) => j === i + 1 ? p : { ...p, seam: [] }) : host.players
    assert.deepEqual(s, { ...host, players }, label + ' pilot ' + (i + 2))
  })
  console.log(label, 'synchronized')
  return states[0]
}

async function markers(label) {
  await everyone(async (page, i) => {
    const box = await page.evaluate(async () => {
      const start = performance.now()
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const bottom = selector => document.querySelector(selector).getBoundingClientRect().bottom
      const rail = document.querySelector('#boardCamera').getBoundingClientRect()
      return { ...window.marker, start, top: Math.max(bottom('#party header'), bottom('#path')),
        right: rail.left, bottom: document.querySelector('#routes').getBoundingClientRect().top }
    })
    const { x, y, w, h, frame, start, top, bottom, right } = box
    assert.ok(frame >= start && x - w >= 0 && x + w <= right && y - h >= top && y + h <= bottom,
      label + ' pilot ' + (i + 1) + ' YOU marker: ' + JSON.stringify(box))
  })
  console.log(label, 'eight markers in view')
}

async function cameras(manual) {
  await everyone(async (page, i) => {
    const active = await page.locator('#follow.manual').count()
    assert.equal(Boolean(active), manual.includes(i), 'camera state for pilot ' + (i + 1))
  })
}

async function zoom(i, button, direction) {
  const page = crew[i]
  const previous = await page.evaluate(() => marker.unit)
  if (i === phone) await page.tap(button)
  else await page.click(button)
  await page.waitForFunction(({ previous, direction }) => (marker.unit - previous) * direction > 0,
    { previous, direction }, { timeout: 2000 })
}

async function capture(label) {
  await Promise.all([0, phone].map(i => crew[i].screenshot({
    path: 'local/board-room-' + label + '-' + (i ? 'touch' : 'desktop') + '.png'
  })))
}

try {
  const host = await pilot(0)
  await host.click('#host')
  await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.querySelector('#code').textContent.trim()))
  const code = (await host.textContent('#code')).trim()
  for (let i = 1; i < 8; i++) {
    const guest = await pilot(i)
    await guest.click('#join')
    await guest.fill('#roomCode', code)
    await guest.click('#connect')
    await host.waitForFunction(n => document.querySelector('#roster').textContent.startsWith(n + '/8'), i + 1)
  }
  await host.click('#start')
  await stage('board', 0, 'drop')
  await markers('drop')
  await sync('drop')
  await zoom(0, '#zoomIn', 1)
  await cameras([0])
  await zoom(phone, '#zoomOut', -1)
  await cameras([0, phone])
  await host.click('#follow')
  await host.locator('#follow.manual').waitFor({ state: 'detached' })
  await cameras([phone])
  await crew[phone].tap('#follow')
  await crew[phone].locator('#follow.manual').waitFor({ state: 'detached' })
  await cameras([])
  // Gather all eight pilots on Palm Bay for a crowded roll.
  await everyone((page, i) => i === phone ? page.tap('[data-choice="0"]') : page.keyboard.press('1'))
  await stage('board', 0, 'roll')
  const roll = await sync('roll')
  assert.ok(roll.board.votes.every(v => v === 0))
  await host.waitForTimeout(500)
  await markers('roll')
  await capture('roll')
  await everyone((page, i) => i === phone ? page.tap('#roll') : page.keyboard.press('Space'))
  await stage('board', 0, 'move')
  await markers('move')
  // Let the online decision timers resolve any stops or forks.
  await onlineBrief(crew, 0, true)
  console.log('Seven confirmations and duplicate presses waited for the eighth pilot')
  await stage('play', 0)
  await everyone(async page => {
    await page.locator('#boardCamera').waitFor({ state: 'hidden' })
    assert.equal(await page.locator('#boardCamera button:visible').count(), 0)
  })
  const game = (await state(host)).id
  assert.ok((await everyone(state)).every(s => s.id === game && s.board.die.every(Boolean)))
  console.log('Playing', game, 'with the board camera hidden')
  await stage('break', 0)
  await sync('results')
  await stage('board', 1, 'roll')
  await sync('next roll')
  await cameras([])
  await markers('next roll')
  await capture('next-roll')
  assert.deepEqual(errors, [])
  console.log('Eight-player board room passed')
} finally {
  await browser.close()
}
