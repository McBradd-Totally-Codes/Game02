import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { games } from '../site/catalog.js'
import { exit, champions } from '../site/circuit.js'
import { nodes } from '../site/planet.js'

const { chromium } = createRequire(import.meta.url)('playwright')

export async function voyage(url, count) {
  assert.ok([2, 4, 8].includes(count))
  assert.equal(games.length, 17)
  const fast = process.env.GAME02_FAST === '1'
  // Eight simultaneous software WebGL renders can exhaust a timing window.
  const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
  const browser = await chromium.launch({ args })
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

  const press = (page, i, alt = false) => i === count - 1
    ? tap(page, alt ? '#alt' : '#action')
    : page.keyboard.press(alt ? 'Enter' : 'Space')
  const action = (alt = false) => everyone((page, i) => press(page, i, alt))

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
    // Each client waits for its own fork. Other pilots and bots can arrive
    // at different forks before this pilot has finished moving.
    const forks = nodes.flatMap((node, i) => node.next.length > 1 ? [i] : [])
    await everyone(async (page, i) => {
      let last = ''
      while (true) {
        const result = await page.waitForFunction(({ i, forks, last }) => {
          const s = getParty()
          if (s.phase !== 'board') return 'arrived'
          const b = s.board
          const step = b.stage + '/' + b.arrived[i]
          if (b.stage === 'stop' && b.offers[i] && b.choices[i] < 0 && step !== last) return { step }
          if (b.stage === 'fork' && b.remaining[i] && b.choices[i] < 0 &&
              step !== last && forks.includes(s.players[i].node)) return { step }
        }, { i, forks, last })
        const next = await result.jsonValue()
        if (next === 'arrived') return
        last = next.step
        const choice = i % 2
        if (i === count - 1) await tap(page, '[data-choice="' + choice + '"]')
        else await page.keyboard.press(String(choice + 1))
      }
    })
    await phase('play', leg)
    const s = await state(host)
    assert.equal(s.humans, count)
    assert.equal(s.players.length, Math.max(4, count))
    assert.deepEqual(s.board.arrived, s.board.die.map((die, i) => die + s.board.bonus[i] + s.board.extra[i]))
    assert.ok(s.board.die.every(n => n >= 1 && n <= 6))
    for (let i = 0; i < count; i++) {
      let node = before.players[i].node
      for (let n = 0; n < s.board.arrived[i]; n++) {
        node = exit(s,node,nodes[node].next.length > 1 ? i % 2 : 0)
      }
      assert.equal(s.board.from[i], node, 'Landing before any boost or setback for pilot ' + i)
    }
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
        if (seats[i]) return press(page, i)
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

  async function echo(host, code) {
    assert.deepEqual(new Set(code), new Set([0, 1]))
    // Each pilot replies at their own pace within the short answer window.
    // Waiting for a round trip from every peer between symbols can miss it.
    await everyone(async (page, i) => {
      await page.waitForFunction(() =>
        !getParty().showing && document.querySelector('#action:enabled') && document.querySelector('#alt:enabled'))
      for (const symbol of code) await press(page, i, Boolean(symbol))
    })
    const result = await host.waitForFunction(length => {
      const s = getParty()
      const scores = s.players.slice(0, s.humans).map(p => p.score)
      if (s.wave || scores.every(points => points === length)) return scores
    }, code.length)
    assert.deepEqual(await result.jsonValue(), crew.map(() => code.length), 'First Echo Code')
  }

  async function lock(host) {
    // Input latency can move a tap from the bullseye to the outer band.
    // All humans should lock, and at least one must hit the target.
    for (let attempt = 0; attempt < 3; attempt++) {
      await host.waitForFunction(() => {
        const s = getParty()
        return s.id === 'precision' && !s.players[0].cooldown && Math.abs(s.needle - s.bull) <= .06
      })
      await action()
      await host.waitForFunction(() => {
        const s = getParty()
        return s.id === 'precision' && s.players.slice(0, s.humans).every(p => p.lock >= 0)
      })
      const players = (await state(host)).players.slice(0, count)
      if (players.some(p => p.score > 0)) return
    }
    assert.fail('No pilot scored in Power Lock')
  }

  async function deliver(host, s) {
    // Approach the right-hand cell, then run east to the dock.
    const cell = s.cells.find(point => point.x > .5)
    const dock = s.docks.find(point => point.x > 4)
    for (const point of [cell, dock]) {
      for (const axis of ['z', 'x']) {
        const delta = point[axis] - (await state(host)).players[0][axis]
        if (Math.abs(delta) < .4) continue
        const key = axis === 'z' ? (delta > 0 ? 'ArrowDown' : 'ArrowUp') :
          (delta > 0 ? 'ArrowRight' : 'ArrowLeft')
        await host.keyboard.down(key)
        await host.waitForFunction(({ axis, goal, sign }) =>
          (goal - getParty().players[0][axis]) * sign < .3,
        { axis, goal: point[axis], sign: Math.sign(delta) })
        await host.keyboard.up(key)
      }
      await host.keyboard.press('Space')
      await host.waitForFunction(load => {
        const s = getParty(), p = s.players[0]
        return s.id === 'relay' && p.carry === load && p.score === (load ? 0 : 1)
      }, point === cell)
    }
  }

  async function checkWave(host) {
    // Take a stationary sample before impact. The two games award points
    // on opposite sides of their marked circles.
    const sample = await host.waitForFunction(() => {
      const s = getParty()
      if (s.progress < .75 && s.players.slice(0, s.humans).every(p => !p.vx && !p.vz)) return s
    })
    const before = await sample.jsonValue()
    await host.waitForFunction(wave => getParty().wave > wave, before.wave)
    const after = await state(host)
    assert.equal(after.wave, before.wave + 1)
    for (const [i, p] of before.players.slice(0, count).entries()) {
      const inside = before.zones.some(zone => Math.hypot(zone.x - p.x, zone.z - p.z) <= zone.r)
      const saved = inside === (before.id === 'shelter')
      assert.equal(after.players[i].score, p.score + Number(saved), before.id + ' pilot ' + i)
    }
  }

  async function play(s) {
    const host = crew[0]
    if (s.id === 'signals') return scoreSignals(host)
    if (s.id === 'echo') return echo(host, s.code)
    if (s.id === 'precision') return lock(host)
    if (s.id === 'balloon') {
      await action()
      await host.waitForFunction(() => {
        const s = getParty()
        return s.id === 'balloon' && s.phase === 'play' &&
          s.players.slice(0, s.humans).every(p => p.score === 1 && !p.cooldown)
      })
      await action(true)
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
    // Switching to touch releases held keys. Verify movement before the
    // phone pilot changes devices to tap the on-screen action.
    await host.waitForFunction(id => {
      const s = getParty()
      return s.id === id && s.phase === 'play' && s.players.slice(0, s.humans).every((p, i) =>
        i % 2 ? p.vx < -.5 : p.vx > .5)
    }, s.id)
    if (games[s.round].control === 'move') {
      const phone = crew.at(-1)
      assert.equal(await phone.getAttribute('body', 'data-input'), 'keyboard')
      await action()
      assert.equal(await phone.getAttribute('body', 'data-input'), 'touch')
    }
    await everyone((page, i) => page.keyboard.up(key(i)))
    if (s.id === 'relay') return deliver(host, s)
    if (s.id === 'shelter' || s.id === 'meteors') return checkWave(host)
    if (s.id === 'turf') {
      await host.waitForFunction(() => {
        const s = getParty()
        return s.id === 'turf' && s.pads.some(p => p.owner >= 0 && p.owner < s.humans) &&
          s.players.slice(0, s.humans).some(p => p.score > 0)
      })
    }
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
    if (fast) {
      // Keep board decisions, input windows and score checks at real speed.
      await host.evaluate(() => {
        const clock = performance.now.bind(performance)
        let last = clock(), scaled = last
        performance.now = () => {
          const now = clock()
          const s = getParty()
          const fast = s?.phase === 'play' && s.leg === window.checkedLeg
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
      console.log('Playing turn', leg + 1, s.id)
      assert.ok(!played.has(s.id))
      played.add(s.id)
      await play(s)
      if (fast) await host.evaluate(leg => { window.checkedLeg = leg }, leg)
      await phase(leg === games.length - 1 ? 'final' : 'break', leg)
    }
    const states = await everyone(state)
    const final = states[0]
    for (const s of states) assert.deepEqual(s, final)
    assert.ok(final.done.every(Boolean))
    assert.deepEqual(played, new Set(games.map(game => game.id)))
    assert.equal(final.success, final.launch && final.fuel >= final.fuelGoal)
    assert.ok(final.winners.length > 0)
    assert.deepEqual(final.winners,champions(final))
    assert.ok(final.players.some(p => p.cores > 0))
    console.log('Synchronized standings', final.players.map(p => [p.cores,p.credits,p.points]), 'fuel', final.fuel)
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
