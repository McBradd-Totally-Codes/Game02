import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const count = Number(process.argv[3] || 4)
assert.ok([4, 8].includes(count))
const browser = await chromium.launch()
const errors = []
const crew = []

async function player(mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 640 } : { width: 480, height: 320 },
    hasTouch: mobile, isMobile: mobile
  })
  page.on('pageerror', error => errors.push(error))
  await page.goto(url)
  await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
  })
  page.setDefaultTimeout(45000)
  return page
}

async function join(page, code) {
  await page.click('#join')
  await page.fill('#roomCode', code)
  await page.click('#connect')
}

function everyone(fn) {
  return Promise.all(crew.map(fn))
}

async function waitFor(phase, round) {
  await everyone(page => page.waitForFunction(({ phase, round }) => {
    const s = getParty()
    return s?.phase === phase && s.round === round
  }, { phase, round }))
}

async function land(round) {
  await everyone(page => page.waitForFunction(() => getParty()?.board.stage === 'choose' && getParty().phase === 'board'))
  await everyone(page => page.keyboard.press(String(round + 1)))
  for (let i = 0; i < 3; i++) {
    const stage = await crew[0].waitForFunction(() => {
      const s = getParty()
      return s.phase !== 'board' ? 'landed' : s.board.stage === 'roll' && 'roll'
    })
    if (await stage.jsonValue() === 'landed') break
    await crew[0].keyboard.press('Space')
    await crew[0].waitForFunction(() => getParty().board.stage !== 'roll')
  }
  await waitFor('play', round)
  const party = await crew[0].evaluate(() => getParty())
  assert.equal(party.humans, count)
  assert.deepEqual(party.board.votes, Array(count).fill(round))
}

async function touchButton(selector) {
  const phone = crew.at(-1)
  const bounds = await phone.locator(selector).boundingBox()
  assert.ok(bounds)
  const { x, y, width, height } = bounds
  return () => phone.touchscreen.tap(x + width / 2, y + height / 2)
}

async function scoreSignals(host, tap) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const result = await host.waitForFunction(() => {
      const s = getParty()
      if (s.id !== 'signals' || s.phase !== 'play') return 'expired'
      if (s.players.every(p => p.score > 0)) return 'scored'
      if (s.green && s.progress < .33) return s.players.map(p => p.score === 0 && !p.stun)
    })
    const seats = await result.jsonValue()
    if (seats === 'scored') return
    assert.notEqual(seats, 'expired')
    await everyone((page, i) => {
      if (seats[i]) return i === count - 1 ? tap() : page.keyboard.press('Space')
    })
    await host.waitForFunction(() => {
      const s = getParty()
      return s.id !== 'signals' || s.phase !== 'play' || s.progress > .4 ||
        s.players.every(p => p.score > 0)
    })
  }
  const state = await host.evaluate(() => getParty())
  assert.equal(state.id, 'signals')
  assert.equal(state.phase, 'play')
  assert.ok(state.players.every(p => p.score > 0))
}

try {
  const host = await player()
  crew.push(host)
  await host.click('#pack')
  await host.click('#host')
  await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.querySelector('#code').textContent.trim()))
  const code = (await host.textContent('#code')).trim()
  for (let i = 1; i < count; i++) {
    const guest = await player(i === count - 1)
    crew.push(guest)
    await join(guest, code)
    await host.waitForFunction(count => document.querySelector('#roster').textContent.startsWith(count + '/8'), i + 1)
  }
  console.log('All pilots joined the room')
  await host.click('#start')
  await waitFor('board', 0)
  await land(2)
  await everyone(async page => assert.equal(await page.locator('#scores > div').count(), count))
  const action = await touchButton('#action')
  const alt = await touchButton('#alt')
  await everyone((page, i) => i === count - 1 ? action() : page.keyboard.press('Space'))
  await host.waitForFunction(() => getParty().id === 'balloon' && getParty().phase === 'play' && getParty().players.every(p => p.score === 1))
  await everyone(page => page.waitForFunction(() => !getParty().players.some(p => p.cooldown)))
  await everyone((page, i) => i === count - 1 ? alt() : page.keyboard.press('Enter'))
  await everyone(page => page.waitForFunction(() => getParty().id === 'balloon' && getParty().phase === 'play' && getParty().players.every(p => p.score === 2)))
  await host.waitForFunction(() => !getParty().players[0].cooldown)
  await host.keyboard.press('Space')
  await host.waitForFunction(() => getParty().players[0].score === 3)
  console.log('All players inflated balloons with alternating inputs')
  await waitFor('break', 2)
  await land(1)
  await scoreSignals(host, await touchButton('#action'))
  console.log('All players scored in Signal Sprint')
  await waitFor('break', 1)
  await land(0)
  await everyone((page, i) => page.keyboard.down(i % 2 ? 'ArrowLeft' : 'ArrowRight'))
  await host.waitForFunction(() => getParty().id === 'fishing' && getParty().phase === 'play' && getParty().players.every((p, i) => i % 2 ? p.vx < 0 : p.vx > 0))
  await everyone((page, i) => page.keyboard.up(i % 2 ? 'ArrowLeft' : 'ArrowRight'))
  await waitFor('final', 0)
  const states = await everyone(page => page.evaluate(() => getParty()))
  for (const state of states) assert.deepEqual(state, states[0])
  assert.deepEqual(states[0].done, [true, true, true])
  assert.ok(states[0].players[0].points >= 3)
  console.log('All players saw the same VIP standings', states[0].players.map(p => p.points))
  await everyone(page => page.click('#again'))
  await waitFor('board', 0)
  await crew.at(-1).tap('#exit')
  await Promise.all(crew.slice(0, -1).map(page => page.locator('#error').waitFor()))
  assert.deepEqual(errors, [])
  console.log('Crew rematch and disconnect passed')
} finally {
  await browser.close()
}
