import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { games } from '../site/catalog.js'
import { nodes } from '../site/planet.js'

const { chromium } = createRequire(import.meta.url)('playwright')

export async function voyage(url, count) {
  assert.ok([2, 4, 8].includes(count))
  const browser = await chromium.launch()
  const crew = []
  const errors = []
  const everyone = fn => Promise.all(crew.map(fn))
  const state = page => page.evaluate(() => getParty())

  async function pilot(seat) {
    const mobile = seat === count - 1
    const page = await browser.newPage({
      viewport: mobile ? { width: 360, height: 640 } : { width: 560, height: 360 },
      hasTouch: mobile, isMobile: mobile
    })
    page.on('pageerror', error => errors.push(error))
    page.setDefaultTimeout(45000)
    await page.goto(url)
    await page.evaluate(async () => { window.getParty = (await import('./main.js')).getParty })
    crew.push(page)
    return page
  }

  async function tap(page, selector) {
    const button = page.locator(selector)
    await button.waitFor({ state: 'visible' })
    const bounds = await button.boundingBox()
    assert.ok(bounds, selector + ' should be visible')
    await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  }

  async function phase(name, leg) {
    await everyone(page => page.waitForFunction(({ name, leg }) => {
      const s = getParty()
      return s?.phase === name && s.leg === leg
    }, { name, leg }))
  }

  async function travel(leg) {
    await phase('board', leg)
    const host = crew[0]
    if (leg === 0) {
      await everyone((page, i) => i === count - 1 ? tap(page, '[data-choice="1"]') :
        page.keyboard.press(i % 2 ? '2' : '1'))
    }
    await everyone(page => page.waitForFunction(() => getParty().board.stage === 'roll'))
    const before = await state(host)
    assert.deepEqual(before.board.votes.slice(0, count), crew.map((_, i) => i % 2))
    await everyone((page, i) => i === count - 1 ? tap(page, '#roll') : page.keyboard.press('Space'))
    const handled = new Set()
    while (true) {
      const result = await host.waitForFunction(handled => {
        const s = getParty()
        if (s.phase !== 'board') return 'arrived'
        if (s.board.stage !== 'fork') return false
        const key = s.board.arrived.join(',')
        return handled.includes(key) ? false : { key, board: s.board, positions: s.players.map(p => p.node) }
      }, [...handled])
      const step = await result.jsonValue()
      if (step === 'arrived') break
      handled.add(step.key)
      await everyone(async (page, i) => {
        if (!step.board.remaining[i] || nodes[step.positions[i]].next.length < 2) return
        await page.waitForFunction(key => {
          const s = getParty()
          return s.board.stage === 'fork' && s.board.arrived.join(',') === key
        }, step.key)
        const choice = i % 2
        if (i === count - 1) await tap(page, '[data-choice="' + choice + '"]')
        else await page.keyboard.press(String(choice + 1))
      })
    }
    await phase('play', leg)
    const s = await state(host)
    assert.equal(s.humans, count)
    assert.equal(s.players.length, Math.max(4, count))
    assert.deepEqual(s.board.arrived, s.board.die.map((die, i) => die + s.board.bonus[i]))
    assert.ok(s.board.die.every(n => n >= 1 && n <= 6))
    await everyone(async page => assert.equal(await page.locator('#scores > div').count(), s.players.length))
    return s
  }

  async function scoreSignals(host) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const result = await host.waitForFunction(() => {
        const s = getParty()
        if (s.id !== 'signals' || s.phase !== 'play') return 'expired'
        if (s.players.slice(0, s.humans).every(p => p.score > 0)) return 'scored'
        if (s.green && s.progress < .33) return s.players.map(p => p.score === 0 && !p.stun)
      })
      const seats = await result.jsonValue()
      if (seats === 'scored') return
      assert.notEqual(seats, 'expired')
      await everyone((page, i) => {
        if (seats[i]) return i === count - 1 ? tap(page, '#action') : page.keyboard.press('Space')
      })
      await host.waitForFunction(() => {
        const s = getParty()
        return s.id !== 'signals' || s.phase !== 'play' || s.progress > .4 ||
          s.players.slice(0, s.humans).every(p => p.score > 0)
      })
    }
    const s = await state(host)
    assert.equal(s.id, 'signals')
    assert.equal(s.phase, 'play')
    assert.ok(s.players.slice(0, count).every(p => p.score > 0))
  }

  async function play(s) {
    const host = crew[0]
    const action = () => everyone((page, i) => i === count - 1 ? tap(page, '#action') : page.keyboard.press('Space'))
    if (s.id === 'signals') return scoreSignals(host)
    if (s.id === 'balloon') {
      await action()
      await host.waitForFunction(() => {
        const s = getParty()
        return s.id === 'balloon' && s.phase === 'play' &&
          s.players.slice(0, s.humans).every(p => p.score === 1 && !p.cooldown)
      })
      await everyone((page, i) => i === count - 1 ? tap(page, '#alt') : page.keyboard.press('Enter'))
      await host.waitForFunction(() => {
        const s = getParty()
        return s.id === 'balloon' && s.phase === 'play' &&
          s.players.slice(0, s.humans).every(p => p.score === 2)
      })
      return
    }
    if (s.id === 'dance') {
      await host.waitForFunction(() => getParty().beat > .8)
      await action()
      return
    }
    if (s.id === 'runner') {
      await host.waitForFunction(() => getParty().hurdle > -.8)
      await action()
      return
    }
    if (s.id === 'laser') {
      await action()
      return
    }
    const key = i => i % 2 ? 'ArrowLeft' : 'ArrowRight'
    await everyone((page, i) => page.keyboard.down(key(i)))
    if (games[s.round].control === 'move') await action()
    await host.waitForFunction(id => {
      const s = getParty()
      return s.id === id && s.phase === 'play' && s.players.slice(0, s.humans).every((p, i) =>
        i % 2 ? p.vx < -.5 : p.vx > .5)
    }, s.id)
    await everyone((page, i) => page.keyboard.up(key(i)))
  }

  try {
    const host = await pilot(0)
    await host.click('#host')
    await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.querySelector('#code').textContent.trim()))
    const code = (await host.textContent('#code')).trim()
    for (let i = 1; i < count; i++) {
      const guest = await pilot(i)
      await guest.click('#join')
      await guest.fill('#roomCode', code)
      await guest.click('#connect')
      await host.waitForFunction(n => document.querySelector('#roster').textContent.startsWith(n + '/8'), i + 1)
    }
    if (process.env.GAME02_FAST === '1') {
      // Keep board inputs and the first match at normal speed.
      await host.evaluate(() => {
        const clock = performance.now.bind(performance)
        let last = clock(), scaled = last
        performance.now = () => {
          const now = clock()
          const s = getParty()
          const fast = s?.phase === 'play' && s.leg > 0 && s.remaining < 10
          scaled += (now - last) * (fast ? 8 : 1)
          last = now
          return scaled
        }
      })
    }
    await host.click('#start')
    const played = new Set()
    for (let leg = 0; leg < games.length; leg++) {
      const s = await travel(leg)
      assert.ok(!played.has(s.id))
      played.add(s.id)
      await play(s)
      console.log(count, 'pilots played', leg + 1, s.id)
      await phase(leg === games.length - 1 ? 'final' : 'break', leg)
    }
    const states = await everyone(state)
    const final = states[0]
    for (const s of states) assert.deepEqual(s, final)
    assert.ok(final.done.every(Boolean))
    assert.equal(played.size, games.length)
    assert.equal(final.success, final.launch && final.fuel >= final.fuelGoal)
    assert.ok(final.winners.length > 0)
    console.log('Synchronized standings', final.players.map(p => p.points), 'fuel', final.fuel)
    await everyone(page => page.click('#again'))
    await phase('board', 0)
    const next = await state(host)
    assert.deepEqual(next.players.map(p => p.badge), final.players.map((_, i) => final.winners.includes(i)))
    assert.equal(next.fuel, 0)
    await crew.at(-1).tap('#exit')
    await Promise.all(crew.slice(0, -1).map(page => page.locator('#error').waitFor()))
    assert.deepEqual(errors, [])
    console.log('Rematch and disconnect passed')
  } finally {
    await browser.close()
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await voyage(process.argv[2] || 'http://localhost:8000/', Number(process.argv[3] || 4))
}
