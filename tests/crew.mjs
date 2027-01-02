import assert from 'node:assert/strict'
import { onlineBrief } from './online-brief.mjs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { games } from '../site/catalog.js'
import { exit, champions } from '../site/circuit.js'
import { nodes } from '../site/planet.js'
import { objectives, installLatency, playObjective, checkObjective, checkReset } from './crew-objectives.mjs'
import { weather, playWeather, checkWeather, checkWeatherReset } from './crew-weather.mjs'
import { docks, playDocks, checkDocks, checkDockReset, pursuit } from './crew-docks.mjs'
import { crater, playCrater, checkCrater, checkCraterReset } from './crew-crater.mjs'
import { orchard, playOrchard, checkOrchard, checkOrchardReset } from './crew-orchard.mjs'
import { fair, fairBrief, checkFairCountdown, playFair, checkFair, checkFairReset } from './crew-fair.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')

export async function voyage(url, count, mode = 'orbit') {
  assert.ok(Number.isInteger(count) && count >= 2 && count <= 8)
  const catalog = new Set(games.map(game => game.id))
  assert.equal(catalog.size, games.length, 'Duplicate game id')
  assert.equal(catalog.size, 141)
  assert.deepEqual(games.slice(-12).map(g => g.id), [...fair])
  const fast = process.env.GAME02_FAST === '1'
  // Eight simultaneous software WebGL renders can exhaust a timing window.
  const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
  const browser = await chromium.launch({ args })
  const crew = []
  const attempts = new Set()
  let pursuitStart, pursuitCount = 0
  let bellowsStart, bellowsCount = 0
  const operators = new Map()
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
    await page.evaluate(installLatency)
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

  async function standings(before) {
    const final = before.leg === games.length - 1
    await phase(final ? 'final' : 'break', before.leg)
    const states = await everyone(state)
    const [result] = states
    // The break clock keeps counting down while each peer receives the results.
    const expected = JSON.parse(JSON.stringify(result))
    delete expected.seed
    delete expected.circuit.secret
    delete expected.event?.private
    for (const p of expected.players) delete p.lapses
    if (result.id === 'bluff') delete expected.event.picks
    if (result.id === 'suds') {
      // Guest trails round only the display coordinates. JSON sends -0 as 0.
      const coordinate = x => Math.round(x * 1e5) / 1e5 || 0
      for (const p of expected.players) {
        p.trail = p.trail.map(([x, z, t]) => [coordinate(x), coordinate(z), t])
      }
    }
    for (let seat = 1; seat < states.length; seat++) {
      // Only the local tailor's 60-point seam travels with the standings.
      // checkObjective still checks every seam on the authoritative host.
      const players = result.id === 'hem' ? expected.players.map((p, i) =>
        i === seat ? p : { ...p, seam: [] }) : expected.players
      assert.deepEqual({ ...states[seat], remaining: result.remaining }, { ...expected, players }, before.id)
    }
    assert.equal(result.id, before.id)
    assert.equal(result.done[result.round], true)
    const scores = result.players.map(p => p.score)
    assert.ok(scores.every(n => Number.isInteger(n) && n >= 0), before.id)
    if (!final) {
      const best = Math.max(...scores)
      assert.deepEqual(result.winners, scores.flatMap((n, i) => n > 0 && n === best ? [i] : []), before.id)
    }
    assert.equal(result.fuel - before.fuel, result.lit[result.round] ? 2 : 0, before.id + ' fuel')
    if (result.event) {
      const target = games[result.round].targets[count - 1]
      assert.equal(result.targets[result.round], target)
      assert.equal(result.lit[result.round], scores.reduce((a, b) => a + b, 0) >= target, before.id + ' target')
    }
    result.players.forEach((p, i) => {
      const beaten = scores.filter(n => n < p.score).length
      assert.equal(p.points, before.players[i].points + beaten, before.id + ' VIP points')
      assert.equal(p.bonus, Number(p.score > 0 && p.score === Math.max(...scores)), before.id + ' bonus')
      assert.equal(p.credits, before.players[i].credits + result.circuit.round[i], before.id + ' payout')
      const awards = result.circuit.awards.filter(a => a.seats.includes(i)).length
      assert.equal(p.cores, before.players[i].cores + awards, before.id + ' cores')
      assert.deepEqual(p.gear, before.players[i].gear, before.id + ' inventory')
    })
    if (objectives.has(result.id)) await checkObjective(result, everyone)
    if (weather.has(result.id)) await checkWeather(result, everyone)
    if (docks.has(result.id)) await checkDocks(result, everyone)
    if (crater.has(result.id)) await checkCrater(result, everyone)
    if (orchard.has(result.id)) await checkOrchard(result, everyone)
    if (fair.has(result.id)) await checkFair(result, everyone)
    if (result.event?.teams) {
      const teams = result.event.teams
      assert.deepEqual(teams.flatMap(t => t.seats), scores.map((_, i) => i))
      for (const [index, team] of teams.entries()) {
        const size = result.id === 'rebound' ? Math.ceil((scores.length - index) / 2)
          : index === teams.length - 1 ? 2 + scores.length % 2 : 2
        assert.equal(team.seats.length, size)
        for (const seat of team.seats) {
          const p = result.players[seat]
          assert.equal(p.crew, index)
          assert.equal(p.score, p.helped ? team.score : 0, result.id + ' partner ' + seat)
        }
      }
      if (!final) await everyone(async page => {
        const outcome = await page.innerText('#outcome')
        teams.forEach((team, i) => assert.ok(outcome.includes('Team ' + (i + 1) + ' · ' + team.score + ' pt'), outcome))
      })
    }
    if (result.id === 'snore') {
      const { sleeper, meter } = result.event
      result.players.forEach((p, i) => {
        const side = i === sleeper ? -1 : 1
        assert.equal(p.score, p.played ? 2 + side * Math.sign(meter) : 0)
      })
    }
    if (result.id === 'suds') {
      assert.ok(result.players.some(p => p.won))
      for (const p of result.players) {
        assert.equal(p.score, p.won ? 7 : p.beads)
        if (p.won) assert.ok(p.eligible && p.beads > 0)
      }
    }
    if (final) await everyone(async (page, i) => {
      const rows = await page.locator('#totals > div').evaluateAll(rows => rows.map(row => ({
        seat: Number(row.classList[0].slice(1)), mine: row.classList.contains('mine'),
        totals: row.querySelector('b').textContent.replace(/\s+/g, ' ').trim()
      })))
      assert.equal(rows.length, scores.length)
      for (const { seat, mine, totals } of rows) {
        const p = result.players[seat]
        assert.equal(mine, seat === i)
        assert.equal(totals, (result.winners.includes(seat) ? 'VIP ' : '') +
          p.cores + ' ◆ ' + p.credits + ' cr ' + p.points + ' pt')
      }
    })
    return result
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
    checkReset(before)
    checkWeatherReset(before)
    checkDockReset(before, pursuitStart, pursuitCount)
    checkCraterReset(before, bellowsStart, bellowsCount)
    checkOrchardReset(before, operators)
    checkFairReset(before, operators)
    assert.deepEqual(before.board.votes.slice(0, count), crew.map((_, i) => i === count - 1 ? 1 : i % 2))
    if (leg === 0) {
      assert.equal(before.mode, mode)
      for (const guest of await Promise.all(crew.slice(1).map(state))) {
        assert.ok(!Object.hasOwn(guest, 'seed'), 'Guests cannot predict later questions from the seed')
      }
      // Reach the first dock from both drop zones using keyboard and touch.
      await Promise.all([[0, 4], [count - 1, 2]].map(async ([i, face]) => {
        const page = crew[i]
        for (let n = 1; n <= face; n++) {
          if (i) await tap(page, '#pilot1 .gear')
          else await page.keyboard.press('Enter')
          await page.waitForFunction(({ i, n }) => getParty().board.gear[i] === n, { i, n })
        }
      }))
    }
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
          if (b.stage === 'vote' && b.choices[i] < 0 && step !== last) return { step, vote: true }
          if (b.stage === 'stop' && b.offers[i] && b.choices[i] < 0 && step !== last) return { step }
          if (b.stage === 'fork' && b.remaining[i] && b.choices[i] < 0 &&
              step !== last && forks.includes(s.players[i].node)) return { step }
        }, { i, forks, last })
        const next = await result.jsonValue()
        if (next === 'arrived') return
        last = next.step
        const choice = next.vote ? (leg + i) % 2 : i % 2
        if (i === count - 1) await tap(page, '[data-choice="' + choice + '"]')
        else await page.keyboard.press(String(choice + 1))
      }
    })
    // Charted may have replaced the first option during the vote.
    const brief = await fairBrief(host, everyone, leg)
    await onlineBrief(crew, leg, !!brief && count > 2)
    if (brief) await checkFairCountdown(brief, everyone)
    await phase('play', leg)
    const s = await state(host)
    if (mode === 'chart' && leg + 1 < s.lineup.length) {
      // Account for every ballot, including bots and the captain's tie-break.
      const { choices, captain } = s.board
      assert.deepEqual(choices.slice(0, count), crew.map((_, i) => (leg + i) % 2))
      assert.ok(choices.every(vote => vote === 0 || vote === 1))
      const margin = choices.reduce((total, vote) => total + (vote ? 1 : -1), 0)
      const winner = margin === 0 ? choices[captain] : Number(margin > 0)
      assert.equal(s.round, before.lineup[leg + winner])
      assert.equal(s.lineup[leg + 1], before.lineup[leg + 1 - winner])
    }
    assert.equal(s.humans, count)
    assert.equal(s.players.length, Math.max(4, count))
    assert.deepEqual(s.board.arrived, s.board.die.map((die, i) => die + s.board.bonus[i] + s.board.extra[i]))
    assert.ok(s.board.die.every(n => n >= 1 && n <= 6))
    if (leg === 0) {
      assert.equal(s.board.die[0], 4)
      assert.equal(s.board.die[count - 1], 2)
      assert.ok(!s.players[0].gear.includes('dial') && !s.players[count - 1].gear.includes('dial'))
    }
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

  // Steer through actual controls, reading the host's authoritative positions.
  // Some targets move, and guest key releases can take a few ticks to arrive.
  async function approach(seat, target, done = (_, distance) => distance < .65, tolerance = .36) {
    const keys = crew[seat].keyboard
    let held = []
    try {
      while (true) {
        const s = await crew[0].evaluate(() => new Promise(resolve =>
          requestAnimationFrame(() => resolve(getParty()))))
        assert.equal(s.phase, 'play', s.id + ' pilot ' + seat + ' did not reach the target')
        const p = s.players[seat], point = target(s)
        const x = point.x - p.x, z = point.z - p.z
        if (done(s, Math.hypot(x, z))) return
        const next = []
        if (Math.abs(x) > tolerance) next.push(x > 0 ? 'ArrowRight' : 'ArrowLeft')
        if (Math.abs(z) > tolerance) next.push(z > 0 ? 'ArrowDown' : 'ArrowUp')
        for (const key of held) if (!next.includes(key)) await keys.up(key)
        for (const key of next) if (!held.includes(key)) await keys.down(key)
        held = next
      }
    } finally {
      for (const key of held) await keys.up(key)
    }
  }

  // Find the shortest walk using only the visible walls and exit. Follow
  // each corner with arrow keys so a diagonal can't cut through a wall.
  function mazeRoute({ event: { grid, exit }, players: [p] }) {
    const queue = [[{ x: Math.round(p.x), z: Math.round(p.z) }]]
    const seen = new Set()
    for (const path of queue) {
      const { x, z } = path.at(-1)
      if (x === exit.x && z === exit.z) return path.slice(1)
      if (seen.has(x + ',' + z)) continue
      seen.add(x + ',' + z)
      for (const next of [{ x: x + 1, z }, { x: x - 1, z }, { x, z: z + 1 }, { x, z: z - 1 }]) {
        if (grid[next.z + 4]?.[next.x + 4] === '.') queue.push([...path, next])
      }
    }
    assert.fail('Maze exit unreachable')
  }

  async function tactics(s) {
    const host = crew[0]
    let picks
    if (s.id === 'fault') {
      // Light both rails before the automatic hint. Every player, including
      // the two scanners, probes the indicated intersection.
      await Promise.all([0, 1].map(i => approach(i, () => s.event.scanners[i])))
      const clue = await state(host)
      const { row, col, cells } = clue.event
      assert.ok(row >= 0 && col >= 0 && clue.players.slice(0, 2).every(p => p.scanned))
      picks = crew.map(() => 2 * row + col)
      await everyone(async (page, i) => {
        await approach(i, () => cells[picks[i]])
        await press(page, i)
      })
    } else if (s.id === 'burrow') {
      // Dive on the right, then nudge the drill one hill left. Its public
      // position must remain on the right even on the driver's screen.
      await everyone(page => page.keyboard.down('ArrowRight'))
      await host.waitForFunction(() => getParty().event.elapsed > .85)
      await everyone(page => page.keyboard.up('ArrowRight'))
      const driver = count > 2 ? 2 : 0
      // A guest still showing the surface sends a pre-dive input token.
      await crew[driver].waitForFunction(() => getParty().event.dived)
      await crew[driver].keyboard.down('ArrowLeft')
      await host.waitForFunction(i => getParty().event.private.nudged[i], driver)
      await crew[driver].keyboard.up('ArrowLeft')
      picks = crew.map((_, i) => i === driver ? 1 : 2)
    } else {
      picks = crew.map((_, i) => i % 2)
      await everyone((page, i) => press(page, i, picks[i]))
    }
    await everyone(async (page, i) => {
      const locked = await page.waitForFunction(i => {
        const s = getParty(), e = s.event
        if (s.id === 'burrow') return e.dived && e.elapsed > 2.35 && s
        if (s.id === 'fault' && i) return e.locked[i] && s
        if (e.locked.slice(0, s.humans).every(Boolean)) return s
      }, i)
      const { event, players, seed } = await locked.jsonValue()
      assert.equal(event.phase, 'play')
      assert.ok(event.shown.every(v => v === -1))
      assert.ok(players.every(p => p.score === 0))
      if (i) {
        assert.equal(seed, undefined)
        assert.ok(!Object.hasOwn(event, 'private') && !Object.hasOwn(event, 'picks'))
        if (s.id === 'fault') players.forEach((p, seat) => {
          assert.equal(event.locked[seat], seat === i)
          assert.equal(p.near, seat === i ? picks[i] : -1)
        })
      } else assert.deepEqual(event.private.picks.slice(0, count), picks)
      if (s.id === 'fault') assert.equal(event.fault, -1)
      if (s.id === 'auction') assert.ok(players.every(p => p.tickets === 2))
      if (s.id === 'burrow') assert.ok(players.slice(0, count).every(p => p.hill === 2 && p.x === 3))
      const revealed = await page.waitForFunction(() => {
        const s = getParty()
        if (s.event.phase === 'reveal') return s
      })
      const { players: pilots, event: e } = await revealed.jsonValue()
      assert.equal(e.wave, 0)
      if (i) assert.ok(!Object.hasOwn(e, 'private'))
      assert.deepEqual(e.shown.slice(0, count), picks)
      assert.deepEqual(pilots.map(p => p.score), e.awards)
      pilots.forEach((p, seat) => {
        const pick = e.shown[seat]
        if (s.id === 'fault') {
          assert.equal(e.fault, picks[0])
          assert.equal(p.score, pick === e.fault ? 2 + Number(p.scanned) : 0)
        } else if (s.id === 'auction') {
          const bidders = e.shown.filter(v => v === 0).length
          assert.equal(p.tickets, pick === 0 ? 1 : 2)
          assert.equal(p.score, pick === 0 ? Math.max(1, Math.floor(e.lot / bidders)) : 0)
        } else if (s.id === 'spore') {
          const bed = e.beds.find(group => group.includes(seat))
          const harvests = bed.filter(j => e.shown[j] === 1).length
          assert.equal(p.score, harvests === 0 ? 2 : harvests === 1 && pick === 1 ? 3 : 0)
        } else {
          assert.equal(p.hill, pick)
          const caught = pilots.some(q => q.drill !== p.drill && q.hill === p.hill)
          assert.equal(p.score, Number(p.drill !== caught))
        }
      })
    })
  }

  async function freight() {
    const times = crew.map(() => 0)
    for (let wave = 0; wave < 4; wave++) {
      // Split the riders, overload the lift, then change routes. Every
      // recipient sees its own ticket and only a lock for the other seats.
      const routes = crew.map((_, i) => wave === 1 ? 0 : (i + wave) % 2)
      await everyone(async (page, i) => {
        await page.waitForFunction(w => getParty().event.wave === w, wave)
        await press(page, i, routes[i])
      })
      const loads = await everyone(async (page, i) => {
        const locked = await page.waitForFunction(() => {
          const s = getParty()
          if (s.players.slice(0, s.humans).every(p => p.choice !== -1)) return s
        })
        const { event, players } = await locked.jsonValue()
        assert.equal(event.wave, wave)
        assert.equal(event.phase, 'play')
        assert.equal(event.load, 0)
        players.forEach((p, j) => {
          if (j < count) assert.equal(p.choice, !i || i === j ? routes[j] : -2)
          else if (i) assert.ok([-1, -2].includes(p.choice))
        })
        const shown = await page.waitForFunction(() => {
          const s = getParty()
          if (s.event.phase === 'reveal') return s
        })
        const { event: e, players: riders } = await shown.jsonValue()
        assert.equal(e.wave, wave)
        assert.deepEqual(riders.slice(0, count).map(p => p.choice), routes)
        assert.equal(e.load, riders.filter(p => p.choice === 0).length)
        assert.equal(e.sunk, e.load > riders.length / 2)
        return e.load
      })
      assert.equal(new Set(loads).size, 1)
      const sunk = loads[0] > Math.max(count, 4) / 2
      routes.forEach((route, i) => { times[i] += route ? 18 : sunk ? 24 : 12 })
    }
    await crew[0].waitForFunction(() => getParty().players.every(p => p.rank > 0))
    const { players } = await state(crew[0])
    players.forEach((p, i) => {
      if (i < count) assert.equal(p.travel, times[i] / 10)
      assert.equal(p.rank, 1 + players.filter(q => q.travel < p.travel).length)
      assert.equal(p.score, 4 + players.length + 1 - p.rank)
    })
  }

  async function partners(s) {
    const host = crew[0]
    const first = s.event.teams[0]
    if (s.id === 'jelly' || s.id === 'eclipse') {
      // Work as a pair using independent keyboard inputs from separate peers.
      await Promise.all(first.seats.map(i => approach(i, ({ event }) => {
        const team = event.teams[0]
        return s.id === 'jelly' ? team.pads[0] : team.moths[i % team.moths.length]
      }, ({ players }, distance) => s.id === 'jelly' ? distance < .38 : players[i].score > 0, .21)))
      if (s.id === 'jelly') await host.waitForFunction(() => getParty().event.teams[0].pad === 1)
      const { players } = await state(host)
      for (const i of first.seats) {
        assert.equal(players[i].helped, true)
        assert.equal(players[i].score, s.id === 'jelly' ? 2 : 1)
      }
    } else if (s.id === 'flutes') {
      // Set the wrong stroke, verify it publicly, then revise before launch.
      const strokes = crew.map((_, i) => {
        const team = s.event.teams[s.players[i].crew]
        return team.seats.indexOf(i) < team.target - team.seats.length ? 2 : 1
      })
      for (const revise of [false, true]) {
        await everyone((page, i) => press(page, i, strokes[i] === (revise ? 2 : 1)))
        await everyone(async page => {
          const snapshot = await page.waitForFunction(plan => {
            const s = getParty()
            if (plan.every((stroke, i) => stroke === s.players[i].stroke)) return s.event
          }, strokes.map(stroke => revise ? stroke : 3 - stroke))
          const event = await snapshot.jsonValue()
          assert.equal(event.wave, 0)
          assert.equal(event.phase, 'play')
          if (revise) assert.equal(event.teams[0].sum, first.target)
        })
      }
      await host.waitForFunction(() => getParty().event.phase === 'reveal')
      assert.deepEqual((await state(host)).players.slice(0, 2).map(p => p.score), [2, 2])
    } else {
      // The second partner starts at zero, then shares the first catch too.
      let expected = 0
      for (const i of first.seats) {
        await host.waitForFunction(i => {
          const e = getParty().event
          return e.teams[0].owner === i && e.landing - e.time < .07
        }, i)
        await press(crew[i], i)
        await host.waitForFunction(i => getParty().players[i].helped, i)
        const { event, players } = await state(host)
        const team = event.teams[0]
        assert.ok(['perfect', 'good'].includes(team.hit))
        expected += team.hoop ? 2 : 1
        assert.equal(team.score, expected)
        assert.deepEqual(players.slice(0, 2).map(p => p.score), [expected, i ? expected : 0])
      }
    }
  }

  async function gobble() {
    // Follow the public conveyor. One pilot keeps biting on an overshoot
    // while the others spit to make room for a later rock.
    const piles = crew.map(() => 0)
    for (let wave = 0; ; wave++) {
      const sample = await crew[0].waitForFunction(w => {
        const s = getParty()
        if (s.event.wave === w || s.event.phase === 'end') return s
      }, wave)
      const { event, players } = await sample.jsonValue()
      assert.deepEqual(players.slice(0, count).map(p => p.pile), piles)
      if (piles[0] === 12) {
        assert.ok(players.slice(0, count - 1).every(p => p.won && p.score === 13))
        assert.ok(piles.at(-1) < 12)
        assert.equal(players[count - 1].score, piles.at(-1))
        return
      }
      assert.equal(event.phase, 'play')
      const picks = piles.map((pile, i) => Number(pile + event.front > 12 && i !== count - 1))
      await everyone(async (page, i) => {
        await page.waitForFunction(w => getParty().event.wave === w, wave)
        await press(page, i, picks[i])
        const locked = await page.waitForFunction(() => {
          const s = getParty()
          if (s.players.slice(0, s.humans).every(p => p.choice !== -1)) return s
        })
        const { players, event } = await locked.jsonValue()
        assert.equal(event.wave, wave)
        assert.equal(event.phase, 'play')
        if (i) assert.ok(!Object.hasOwn(event, 'private'))
        players.slice(0, count).forEach((p, seat) => {
          assert.equal(p.choice, !i || seat === i ? picks[seat] : -2)
          assert.equal(p.pile, piles[seat])
        })
      })
      piles.forEach((pile, i) => {
        if (picks[i]) piles[i]--
        else if (pile + event.front <= 12) piles[i] += event.front
      })
    }
  }

  async function showdown(s) {
    const host = crew[0]
    if (s.id === 'gobble') return gobble()
    if (s.id === 'snore') {
      // Wind together at the middle post and time the pillow to catch them.
      const { sleeper } = s.event
      await everyone((page, i) => i !== sleeper && press(page, i))
      await host.waitForFunction(() => {
        const { event, humans } = getParty()
        return event.toys.some(t => t.seat < humans && t.ring - event.time < .51)
      })
      if (sleeper < count) await press(crew[sleeper], sleeper)
      const sample = await host.waitForFunction(() => {
        const { humans, event } = getParty()
        return event.outcomes.find(o => o.seat < humans)
      })
      if (sleeper < count) assert.ok((await sample.jsonValue()).hit)
      assert.ok((await state(host)).players.slice(0, count).every(p => p.played))
      return
    }
    if (s.id === 'latch') {
      await everyone(async (page, i) => {
        await approach(i, ({ players }) => ({ x: players[i].target, z: players[i].z }),
          (s, d) => d < .4 && s.players[i].near, .23)
        await press(page, i)
      })
      await host.waitForFunction(() => {
        const s = getParty()
        return s.players.slice(0, s.humans).every(p => p.grips === 1)
      })
    } else {
      await everyone((_, i) => approach(i, () => s.event.beads[i], s => s.players[i].eligible, .2))
    }
    assert.ok((await state(host)).players.slice(0, count).every(p => p.score === 1))
  }

  async function nap() {
    // Mark late on purpose, then count five seconds from that first press.
    // Only the host simulation has a running clock while the lights are off.
    const dispatch = []
    for (const taps of [1, 2]) {
      const due = taps === 1 ? 5.8 : 10.8
      const clock = await crew[0].waitForFunction(t => {
        const time = getParty().event.time
        if (time >= t) return time
      }, due)
      await action()
      dispatch.push({ due, observed: await clock.jsonValue(), afterInput: (await state(crew[0])).event.time })
      await everyone(async (page, i) => {
        const ack = await page.waitForFunction(({ i, taps }) => {
          const s = getParty()
          if (s.players[i].taps === taps) return s
        }, { i, taps })
        const { event, remaining, players } = await ack.jsonValue()
        assert.equal(event.phase, 'play')
        assert.ok(players.every(p => p.score === 0 && !Object.hasOwn(p, 'lengths')))
        if (i) {
          assert.ok(!Object.hasOwn(event, 'private'))
          assert.deepEqual([remaining, event.time, event.age], [12, 2, 0])
          assert.ok(players.every((p, j) => p.taps === (i === j ? taps : 0)))
        }
        assert.equal(await page.locator('#clock:visible, #team:visible, #scores:visible, #path:visible').count(), 0)
        assert.equal(await page.textContent('#clock'), '')
        assert.equal(await page.isDisabled('#action'), taps === 2)
      })
    }
    await everyone(async (page, viewer) => {
      const reveal = await page.waitForFunction(() => {
        const s = getParty()
        if (s.event.phase === 'reveal') return s
      })
      const { players } = await reveal.jsonValue()
      const intervals = players.slice(0, count).map(p => p.lengths)
      if (!viewer) console.log('Nap Capsule timing (seconds)', JSON.stringify({ dispatch, intervals },
        (_, value) => typeof value === 'number' ? Number(value.toFixed(4)) : value))
      for (const [seat, lengths] of intervals.entries()) {
        const detail = JSON.stringify({ viewer, seat, dispatch, lengths, score: players[seat].score })
        assert.equal(lengths.length, 2, detail)
        assert.ok(lengths[0] > 3.6 && lengths[0] <= 4.2, detail)
        assert.ok(Math.abs(lengths[1] - 5) <= .25, detail)
        assert.equal(players[seat].score, 4, detail)
      }
    })
  }

  async function kernels() {
    // Both the changing odds and the result are shared across the room.
    const choices = crew.map((_, i) => Number(i === count - 1))
    await everyone((page, i) => press(page, i, choices[i]))
    const draws = await everyone(async page => {
      const locked = await page.waitForFunction(() => {
        const s = getParty()
        if (s.players.slice(0, s.humans).every(p => p.choice >= 0)) return s
      })
      const { players, event } = await locked.jsonValue()
      assert.deepEqual(players.slice(0, count).map(p => p.choice), choices)
      assert.equal(event.draw, -1)
      const reveal = await page.waitForFunction(() => {
        const s = getParty()
        if (s.event.phase === 'reveal') return s
      })
      const { players: pilots, event: e } = await reveal.jsonValue()
      assert.equal(e.wave, 0)
      assert.equal(e.safe, 4)
      assert.ok(Number.isInteger(e.draw) && e.draw >= 0 && e.draw < 6)
      const balance = pilots.reduce((n, p) => n + (p.choice ? -1 : 1), 0)
      assert.equal(e.next, e.safe + Math.sign(balance))
      for (const p of pilots) assert.equal(p.score, p.choice === 0 ? 1 : e.draw < e.safe ? 3 : 0)
      return e.draw
    })
    assert.equal(new Set(draws).size, 1)
  }

  async function challenge(s) {
    const host = crew[0]
    if (weather.has(s.id) || docks.has(s.id) || crater.has(s.id) || orchard.has(s.id) || fair.has(s.id)) {
      assert.ok(s.event.roundId && !attempts.has(s.event.roundId), s.id + ' needs a fresh round ID')
      attempts.add(s.event.roundId)
      if (pursuit.has(s.id)) {
        pursuitStart ??= s.pursuitStart
        assert.equal(s.event.solo, (pursuitStart + pursuitCount) % s.players.length)
        assert.equal(s.pursuitCount, ++pursuitCount)
      }
      if (s.id === 'bellows') {
        bellowsStart ??= s.bellowsStart
        assert.equal(s.event.solo, (bellowsStart + bellowsCount) % s.players.length)
        assert.equal(s.bellowsCount, ++bellowsCount)
      }
      if (orchard.has(s.id)) return playOrchard(s, { crew, everyone, press, approach, state }, operators)
      if (fair.has(s.id)) return playFair(s, { crew, everyone, press }, operators)
      const run = weather.has(s.id) ? playWeather : docks.has(s.id) ? playDocks : playCrater
      return run(s, { crew, everyone, press, approach, state })
    }
    if (objectives.has(s.id)) return playObjective(s, { crew, everyone, press, approach, state })
    async function scored(seats = count) {
      const sample = await host.waitForFunction(({ id, seats }) => {
        const s = getParty()
        const scores = s.players.slice(0, seats).map(p => p.score)
        if (s.id !== id || s.phase !== 'play' || scores.every(n => n > 0)) return { id: s.id, scores }
      }, { id: s.id, seats })
      const { id, scores } = await sample.jsonValue()
      assert.equal(id, s.id)
      assert.ok(scores.every(n => n > 0), id + ' expected positive scores, got ' + scores.join(', '))
    }
    if (['jelly', 'flutes', 'eclipse', 'circus'].includes(s.id)) return partners(s)
    if (['latch', 'suds', 'gobble', 'snore'].includes(s.id)) return showdown(s)
    if (s.id === 'nap') return nap()
    if (s.id === 'kernels') return kernels()
    if (s.id === 'customs') {
      const { critter, burrows } = s.event
      const { x, z } = burrows[critter]
      const keys = [x > 0 ? 'ArrowRight' : 'ArrowLeft', z > 0 ? 'ArrowDown' : 'ArrowUp']
      await everyone(async (page, i) => {
        await page.waitForFunction(() => getParty().event.phase === 'play')
        for (const key of keys) await page.keyboard.down(key)
        await page.waitForFunction(i => {
          const s = getParty()
          return s.players[i].aim === s.event.critter
        }, i)
        for (const key of keys) await page.keyboard.up(key)
        await press(page, i)
      })
      await scored()
      const { event, players } = await state(host)
      assert.equal(event.wave, 0)
      assert.ok(players.slice(0, count).every(p => p.sent === critter && p.score === 1))
      return
    }
    if (s.id === 'shutter') {
      await host.waitForFunction(() => getParty().event.phase === 'play')
      await Promise.all([0, 1].map(async i => {
        await approach(i, ({ event }) => event.bugs[event.subject], ({ event, players }, distance) =>
          event.age > 1.45 && distance < .8 && players[i].near === event.subject)
        await press(crew[i], i)
      }))
      await scored(2)
      const { event, players } = await state(host)
      assert.equal(event.wave, 0)
      for (const p of players.slice(0, 2)) {
        assert.equal(p.photo.bug, s.event.subject)
        assert.equal(p.score, 1 + Number(p.photo.open))
      }
      return
    }
    if (s.id === 'freight') return freight()
    if (s.id === 'sling') {
      await host.waitForFunction(() => getParty().players[0].charge === 1)
      await press(host, 0)
      await scored(1)
      const [p] = (await state(host)).players
      assert.ok(p.bursts === 1 && p.earned === p.score && p.score <= 2)
      return
    }
    if (s.id === 'quarry') {
      // Cat opens the left stair and Rabbit follows it for the assist.
      const seam = s.event.ledges[0][0]
      await Promise.all([0, 1].map(async i => {
        await approach(i, () => seam, (s, distance) => distance < .95 && s.players[i].near === 0)
        if (!i) await press(host, 0)
        await approach(i, () => ({ x: seam.x, z: seam.z - 1 }), s => s.players[i].level > 0)
      }))
      const { players, event } = await state(host)
      assert.equal(event.ledges[0][0].owner, 0)
      assert.ok(event.ledges[0][0].used)
      assert.deepEqual(players.slice(0, 2).map(p => p.score), [2, 1])
      return
    }
    if (s.id === 'hitch') {
      await everyone(page => page.waitForFunction(() => getParty().event.post === 1))
      await action()
      await scored()
      const { event, players } = await state(host)
      assert.equal(event.riders, players.length - count)
      assert.ok(players.slice(0, count).every(p => !p.riding && p.score === 2))
      return
    }
    if (['fault', 'auction', 'spore', 'burrow'].includes(s.id)) return tactics(s)
    if (s.id === 'crater') {
      // In a small crew a bot supplies the second hit. Reserve one
      // human's shot for the arm so it cannot arrive just as the vent closes.
      const arm = count < 4 ? 1 : 2
      await Promise.all(crew.slice(0, arm + 1).map(async (_, i) => {
        await approach(i, ({ event }) => i === arm ? event.arm : event.vent,
          (s, distance) => (i !== arm || s.event.cracked) && distance < 1.25)
        if (i === arm) await crew[i].waitForFunction(() => getParty().event.cracked)
        await press(crew[i], i)
      }))
      await scored(arm + 1)
      const { event, players } = await state(host)
      assert.ok(event.wave === 0 && event.cracked && event.smash && event.openers.length >= 2)
      // The two-point arm bonus requires opening a vent in a previous wave.
      assert.ok(!players[arm].opened && players[arm].score === 1)
      assert.ok(players.slice(0, arm).every(p => p.opened && p.score === 1))
      return
    }
    if (s.id === 'spark') {
      const { from, to } = s.event.links[0]
      assert.equal(to, (from + 1) % s.players.length)
      const a = s.players[from], b = s.players[to]
      const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
      await Promise.all([from, to].map(i => approach(i, () => middle)))
      await press(crew[from], from)
      await host.waitForFunction(() => getParty().event.links[0].used || getParty().event.wave > 0)
      const { event, players } = await state(host)
      assert.ok(event.wave === 0 && event.links[0].success)
      assert.deepEqual([players[from].score, players[to].score], [1, 1])
      return
    }
    if (s.id === 'keel') {
      await everyone((_, i) => approach(i, ({ event, players }) => ({
        x: event.target, z: players[i].z
      }), (_, distance) => distance < .32, .25))
      await host.waitForFunction(() => getParty().event.wave > 0)
      const { event, players } = await state(host)
      assert.equal(event.wave, 1)
      assert.ok(players.slice(0, count).every(p => p.score === 1), 'Hold the deck level to the bell')
      return
    }
    if (s.id === 'lasso') {
      // Match the bots' circular formation and close the net near the horn.
      await host.waitForFunction(() => getParty().event.progress > .48)
      await everyone(async (page, i) => {
        const angle = 2 * Math.PI * i / s.players.length
        await approach(i, ({ event: { fish } }) => ({
          x: fish.x + 2.1 * Math.sin(angle), z: fish.z + 2.1 * Math.cos(angle)
        }))
        await press(page, i)
      })
      const caught = await host.waitForFunction(() => {
        const s = getParty()
        if (s.event.done) return s
      })
      const { players, event } = await caught.jsonValue()
      assert.ok(event.wave === 0 && event.inside)
      assert.ok(event.hull.length >= 3 && event.buoys.filter(b => b.seat < count).length === count)
      players.forEach((p, i) => assert.equal(p.score, event.hull.some(b => b.seat === i) ? 2 : 0))
      return
    }
    if (s.id === 'cache') {
      const glint = s.event.glints[0]
      await approach(0, () => s.event.pads[glint])
      await host.waitForFunction(() => getParty().event.phase === 'play')
      await press(host, 0)
      await scored(1)
      assert.deepEqual((await state(host)).players[0].found, [glint])
      return
    }
    if (s.id === 'tracker') {
      return approach(0, s => s.event.orbs[s.event.target], s => s.players[0].score > 0)
    }
    if (s.id === 'census' || s.id === 'decoder') {
      await action(Boolean(s.event.answer))
      await everyone(async (page, i) => {
        if (!i) return
        const locked = await page.waitForFunction(i => {
          const s = getParty()
          if (s.players[i].choice >= 0) return s
        }, i)
        const { event, players } = await locked.jsonValue()
        assert.equal(event.phase, 'play')
        for (const key of ['answer', 'count', 'order', 'streak']) assert.ok(!Object.hasOwn(event, key))
        players.forEach((p, seat) => {
          assert.equal(p.choice, i === seat ? s.event.answer : -1, 'Only the guest’s own answer is visible')
          if (i !== seat) {
            assert.equal(p.value, 0)
            assert.equal(p.target, -1)
            assert.ok(!Object.hasOwn(p, 'lapses'))
          }
        })
      })
      await scored()
      const expected = s.id === 'decoder' ? 2 : 1
      assert.ok((await state(host)).players.slice(0, count).every(p => p.score === expected))
      return
    }
    if (s.id === 'drift' || s.id === 'tether') {
      // The first ring is directly north of the host's craft.
      await host.keyboard.down('ArrowUp')
      if (s.id === 'drift') {
        await host.waitForFunction(() => getParty().players[0].z < -3.25)
        await press(host, 0)
      }
      await scored(1)
      await host.keyboard.up('ArrowUp')
      return
    }
    if (s.id === 'slingshot' || s.id === 'boost') {
      // Lead the moving basket on the first swing. Boost on the opening straight.
      if (s.id === 'slingshot') await host.waitForFunction(() => getParty().event.aim > 2.2)
      await action()
      return scored()
    }
    if (s.id === 'duet' || s.id === 'forge') {
      // Reply and Build only activate after the first beat or delivery.
      await everyone(async (page, i) => {
        const ready = await page.waitForFunction(i => {
          const p = getParty().players[i]
          if (p.ready) return p
        }, i)
        await press(page, i, (await ready.jsonValue()).part === 1)
      })
      return scored()
    }
    if (s.id === 'bridge' || s.id === 'rescue') {
      // Light two different switches, or intercept the same incoming threat.
      await Promise.all([0, 1].map(async i => {
        await approach(i, s => s.id === 'bridge' ? s.event.pads[i] : s.event.threats[0])
        await press(crew[i], i)
      }))
      return scored(2)
    }
    if (s.id === 'bluff') {
      await everyone((page, i) => press(page, i, i % 2))
      await everyone(async (page, i) => {
        const locked = await page.waitForFunction(() => {
          const { event, humans } = getParty()
          if (event.locked.slice(0, humans).every(Boolean)) return event
        })
        const e = await locked.jsonValue()
        assert.equal(Object.hasOwn(e, 'picks'), i === 0, 'Only the host sees secret choices')
        assert.ok(e.shown.every(pick => pick === -1))
      })
      const reveal = await host.waitForFunction(() => {
        const s = getParty()
        if (s.event.shown.every(pick => pick >= 0)) return s
      })
      const { event, players } = await reveal.jsonValue()
      assert.deepEqual(event.shown.slice(0, count), crew.map((_, i) => i % 2))
      players.forEach((p, i) => {
        const votes = event.shown.filter(vote => vote === event.shown[i]).length
        assert.equal(p.score, 1 + Math.sign(players.length - 2 * votes))
      })
      return
    }
    if (s.id === 'crown') {
      await approach(0, s => s.event.halos[0], (s, distance) => {
        const holder = s.players[s.event.halos[0].owner]
        return distance < 1.2 && !holder?.shield
      })
      await press(host, 0)
      return scored(1)
    }
    if (s.id === 'bank') {
      await approach(0, s => {
        const p = s.players[0]
        const distance = item => Math.hypot(p.x - item.x, p.z - item.z)
        const targets = s.event.cargo[0] ? s.event.banks : s.event.gems
        return targets.reduce((a, b) => distance(a) < distance(b) ? a : b)
      }, s => s.players[0].score > 0)
      assert.equal((await state(host)).event.cargo[0], 0)
      return
    }
    if (s.id === 'curl') {
      await host.waitForFunction(() => getParty().event.pucks[0].power >= .4)
      await action()
      await host.waitForFunction(() => getParty().event.reveal)
      const { event, players } = await state(host)
      assert.ok(event.pucks.slice(0, count).every(p => p.fired))
      assert.ok(players.some(p => p.score === 3))
      assert.deepEqual(players.map(p => p.score), event.awards)
      return
    }
    if (['conduit', 'orbitals', 'mirror'].includes(s.id)) {
      // Deliberately split the room. Verify both choices stay private
      // until the reveal, then compare exact awards on every device.
      const e = s.event
      // On the first Fusion Drop only one stack has the matching top.
      const answer = s.id === 'conduit' ? Number((e.elbow + 1) % 4 === e.goal) :
        s.id === 'orbitals' ? e.stacks.findIndex(stack => stack.at(-1) === e.piece) :
          Number(e.left.some(i => !e.right.includes(i + 2 - 2 * (i % 3))))
      assert.equal(answer, e.answer)
      await everyone((page, i) => press(page, i, Boolean(answer ^ (i % 2))))
      await everyone(async (page, i) => {
        const locked = await page.waitForFunction(() => {
          const { players, humans, event } = getParty()
          if (players.slice(0, humans).every(p => p.choice !== -1)) return { players, event }
        })
        const { players, event } = await locked.jsonValue()
        assert.notEqual(event.phase, 'reveal')
        if (i) {
          assert.ok(players.slice(0, count).every(p => p.choice === -2))
          for (const field of ['answer', 'points', 'streak']) assert.ok(!Object.hasOwn(event, field))
        }
        const reveal = await page.waitForFunction(() => {
          const s = getParty()
          if (s.event.phase === 'reveal') return s
        })
        const shown = await reveal.jsonValue()
        assert.equal(shown.event.wave, 0)
        assert.equal(shown.event.answer, answer)
        shown.players.slice(0, count).forEach((p, seat) => {
          assert.equal(p.choice, answer ^ (seat % 2))
          assert.equal(p.score, p.value)
          assert.equal(p.score, seat % 2 ? 0 : 1)
        })
      })
      return
    }
    if (s.id === 'maze') {
      const path = mazeRoute(s)
      await approach(0, ({ players: [p], event }) => {
        assert.equal(event.wave, 0, 'Missed the first maze exit')
        if (path.length > 1 && Math.hypot(path[0].x - p.x, path[0].z - p.z) < .2) path.shift()
        return path[0]
      }, s => s.players[0].found, .11)
      assert.equal((await state(host)).players[0].score, 1)
      return
    }
    if (s.id === 'tempest') {
      // An off-center wave reaches each seat at a different time.
      await everyone(async (page, i) => {
        await page.waitForFunction(i => getParty().players[i].eta <= .42, i)
        await press(page, i)
      })
      await scored()
      assert.ok((await state(host)).players.slice(0, count).every(p => !p.out && p.next === 1))
      return
    }
    if (s.id === 'glacier') {
      // Track the moving opening until the first two pilots cross.
      await Promise.all([0, 1].map(i => approach(i, s => ({
        x: s.event.gates[0].x, z: s.players[i].z
      }), s => s.players[i].next > 0)))
      assert.deepEqual((await state(host)).players.slice(0, 2).map(p => p.score), [1, 1])
      return
    }
    if (s.id === 'sentry') {
      assert.equal(s.event.sentry, 0)
      const direction = i => i ? 'ArrowRight' : 'ArrowLeft'
      await everyone((page, i) => page.keyboard.down(direction(i)))
      try {
        const result = await host.waitForFunction(() => {
          const s = getParty()
          if (s.event.fired) return s
        })
        const { players, event } = await result.jsonValue()
        assert.equal(event.sentry, 0)
        assert.ok(event.aim < -3 && players[0].moved)
        assert.ok(players.slice(1, count).every(p => p.moved && p.score === 1))
      } finally {
        await everyone((page, i) => page.keyboard.up(direction(i)))
      }
      return
    }
    if (s.id === 'lifeline') {
      await approach(0, s => s.event.babies[0])
      await press(host, 0)
      await scored(1)
      const baby = (await state(host)).event.babies[0]
      assert.ok(baby.safe && baby.guarded && baby.helpers.includes(0))
      return
    }
    if (s.id === 'keeper' || s.id === 'volley') {
      await approach(0, ({ event, players: [p] }) =>
        s.id === 'keeper' ? { x: event.target.x, z: p.z } : event.target)
      if (s.id === 'keeper') {
        await host.waitForFunction(() => getParty().event.eta <= .4)
        await press(host, 0)
      }
      await scored(1)
      const { players, event } = await state(host)
      assert.equal(event.shot, 1)
      assert.ok(players[0].last && players[0].score === 1)
      return
    }
    if (s.id === 'discus') {
      await host.waitForFunction(() => getParty().event.alignment > .91)
      await action()
      await scored()
      const throws = (await state(host)).players.slice(0, count)
      assert.ok(throws.every(p => p.score === p.meters && p.score >= 60))
      return
    }
    if (s.id === 'putt') {
      await host.waitForFunction(() => Math.abs(getParty().players[0].error) < .02)
      await press(host, 0)
      await host.waitForFunction(() => {
        const p = getParty().players[0]
        return p.locked && p.onTarget && Math.abs(p.power * p.range - Math.hypot(p.cup.x - p.x, p.cup.z - p.z)) < .25
      })
      await press(host, 0)
      await scored(1)
      const [p] = (await state(host)).players
      assert.equal(p.score, 3)
      assert.equal(p.hole, 1)
      return
    }
    assert.fail('No online gameplay check for ' + s.id)
  }

  async function play(s) {
    const host = crew[0]
    if (s.event) return challenge(s)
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
    if (mode === 'chart') {
      await host.click('#openRules')
      await host.locator('#variants button').filter({ hasText: 'Charted' }).click()
    }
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
      // Leave decisions, live input checks and the first results snapshot at
      // real speed. Cap each accelerated step so a long frame cannot skip them.
      await host.evaluate(() => {
        const clock = performance.now.bind(performance)
        let last = clock(), scaled = last
        performance.now = () => {
          const now = clock()
          const s = getParty()
          const idle = s?.phase === 'ready' ||
            s?.phase === 'board' && ['move', 'land'].includes(s.board.stage) ||
            s?.phase === 'play' && s.leg === window.checkedLeg ||
            s?.phase === 'break' && s.leg === window.scoredLeg
          scaled += idle ? Math.min((now - last) * 10, 240, s.remaining * 1000 + 17) : now - last
          last = now
          return scaled
        }
      })
    }
    await host.click('#start')
    const played = new Set()
    let final
    for (let leg = 0; leg < games.length; leg++) {
      const s = await travel(leg)
      console.log('Playing turn', leg + 1, s.id)
      assert.equal(s.id, games[s.round].id)
      assert.ok(!played.has(s.id))
      played.add(s.id)
      await play(s)
      if (fast) await host.evaluate(leg => { window.checkedLeg = leg }, leg)
      final = await standings(s)
      if (fast) await host.evaluate(leg => { window.scoredLeg = leg }, leg)
    }
    assert.ok(final.done.every(Boolean))
    assert.deepEqual(played, catalog)
    assert.equal(pursuitCount, pursuit.size)
    assert.equal(bellowsCount, 1)
    assert.deepEqual(new Set(operators.keys()), new Set(['draft', 'fanfold', 'silkrun']))
    assert.equal(final.success, final.launch && final.fuel >= final.fuelGoal)
    assert.ok(final.winners.length > 0)
    assert.deepEqual(final.winners,champions(final))
    assert.ok(final.players.some(p => p.cores > 0))
    console.log('Synchronized standings', final.players.map(p => [p.cores,p.credits,p.points]), 'fuel', final.fuel)
    await everyone(page => page.click('#again'))
    await phase('board', 0)
    for (const next of await everyone(state)) {
      assert.ok(next.voyageId && next.voyageId !== final.voyageId)
      assert.ok(!('readySeats' in next))
      checkReset(next)
      checkWeatherReset(next)
      checkDockReset(next, undefined, 0)
      checkCraterReset(next, undefined, 0)
      checkOrchardReset(next, new Map())
      checkFairReset(next, new Map())
      assert.deepEqual(next.players.map(p => p.badge), final.players.map((_, i) => final.winners.includes(i)))
      assert.ok(next.players.every(p => !p.score && !p.points && !p.laps && !p.bonus))
      assert.equal(next.mode, mode)
      const gear = mode === 'chart' ? 'dial,twin,guard' : 'dial'
      assert.ok(next.players.every(p => !p.cores && p.credits === 20 && p.gear.join() === gear))
      assert.equal(next.fuel, 0)
      assert.ok(next.done.every(done => !done))
    }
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
