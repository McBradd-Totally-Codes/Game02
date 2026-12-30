import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const browser = await chromium.launch()
const errors = []
const crew = []

async function player(mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 640 } : { width: 680, height: 430 },
    hasTouch: mobile, isMobile: mobile
  })
  page.on('pageerror', error => errors.push(error))
  await page.goto(url)
  await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
  })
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
  await everyone(page => page.click('[data-choice="' + round + '"]'))
  for (let i = 0; i < 3; i++) {
    const stage = await crew[0].waitForFunction(() => {
      const s = getParty()
      return s.phase !== 'board' ? 'landed' : s.board.stage === 'roll' && 'roll'
    })
    if (await stage.jsonValue() === 'landed') break
    await crew[0].click('#roll')
    await crew[0].waitForFunction(() => getParty().board.stage !== 'roll')
  }
  await waitFor('play', round)
  const party = await crew[0].evaluate(() => getParty())
  assert.equal(party.humans, 4)
  assert.deepEqual(party.board.votes, Array(4).fill(round))
}

try {
  const host = await player()
  crew.push(host)
  await host.click('#pack')
  await host.click('#host')
  await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.querySelector('#code').textContent.trim()))
  const code = (await host.textContent('#code')).trim()
  for (let i = 1; i < 4; i++) {
    const guest = await player(i === 3)
    crew.push(guest)
    await join(guest, code)
    await host.waitForFunction(count => document.querySelector('#roster').textContent.startsWith(count + '/4'), i + 1)
  }
  console.log('Four pilots joined the room')
  await host.click('#start')
  await waitFor('board', 0)
  await land(2)
  await everyone((page, i) => i === 3 ? page.tap('#action') : page.keyboard.press('Space'))
  await host.waitForFunction(() => getParty().players.every(p => p.score === 1))
  await everyone(page => page.waitForFunction(() => !getParty().players.some(p => p.cooldown)))
  await everyone((page, i) => i === 3 ? page.tap('#alt') : page.keyboard.press('Enter'))
  await everyone(page => page.waitForFunction(() => getParty().players.every(p => p.score === 2)))
  await host.waitForFunction(() => !getParty().players[0].cooldown)
  await host.keyboard.press('Space')
  await host.waitForFunction(() => getParty().players[0].score === 3)
  console.log('All four players inflated balloons with alternating inputs')
  await waitFor('break', 2)
  await land(1)
  await everyone((page, i) => i === 3 ? page.tap('#action') : page.keyboard.press('Space'))
  await host.waitForFunction(() => getParty().players.every(p => p.score > 0))
  console.log('All four players scored in Signal Sprint')
  await waitFor('break', 1)
  await land(0)
  await everyone((page, i) => page.keyboard.down(i % 2 ? 'ArrowLeft' : 'ArrowRight'))
  await host.waitForFunction(() => getParty().players.every((p, i) => i % 2 ? p.vx < 0 : p.vx > 0))
  await everyone((page, i) => page.keyboard.up(i % 2 ? 'ArrowLeft' : 'ArrowRight'))
  await waitFor('final', 0)
  const states = await everyone(page => page.evaluate(() => getParty()))
  for (const state of states) assert.deepEqual(state, states[0])
  assert.deepEqual(states[0].done, [true, true, true])
  assert.ok(states[0].players[0].points >= 3)
  console.log('All four players saw the same VIP standings', states[0].players.map(p => p.points))
  await everyone(page => page.click('#again'))
  await waitFor('board', 0)
  await crew[3].tap('#exit')
  await Promise.all(crew.slice(0, 3).map(page => page.locator('#error').waitFor()))
  assert.deepEqual(errors, [])
  console.log('Four-player rematch and disconnect passed')
} finally {
  await browser.close()
}
