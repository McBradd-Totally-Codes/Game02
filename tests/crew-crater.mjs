import assert from 'node:assert/strict'
import { pilotResult, roundDetail } from '../site/round-results.js'
import { games as rimworks, dimpleFace } from '../site/challenges/rimworks.js'
import { games as prospectors, facetWall, facetHit, scarCut, prismGrains, prismValue } from '../site/challenges/prospectors.js'
import { games as hollows, carving, fits } from '../site/challenges/hollows.js'
import { privateRuns, pulses } from '../site/challenges/motion.js'

export const crater = new Set([...rimworks, ...prospectors, ...hollows].map(g => g.id))

export function checkCraterReset(s, start, count) {
  assert.equal(s.bellowsStart, start)
  assert.equal(s.bellowsCount, count || undefined)
  for (const p of s.players) {
    for (const key of ['turns', 'handle', 'strokes', 'balls', 'tiltX', 'rival', 'locked', 'aim',
      'seal', 'exposed', 'ramp', 'fitted', 'wound', 'peak', 'tick']) {
      assert.ok(!Object.hasOwn(p, key), key + ' carried over to the board')
    }
  }
}

function privacy(s, i) {
  if (i) {
    assert.ok(!Object.hasOwn(s, 'seed') && !Object.hasOwn(s.circuit, 'secret'))
    assert.ok(!Object.hasOwn(s.event, 'private'))
  }
  for (const key of ['bots', 'lanes', 'history', 'wind', 'trails', 'locks']) {
    assert.ok(!Object.hasOwn(s.event, key), key + ' leaked')
  }
  if (!pulses[s.id]) return
  for (const p of s.players) {
    assert.equal(p.locked, false)
    assert.equal(p.aim, s.id === 'facet' ? 0 : null)
    assert.ok(!Object.hasOwn(p, 'lockTick'))
  }
  if (s.event.phase === 'reveal') return
  if (s.id === 'geode') assert.equal(s.event.hollow, -1)
  assert.equal(s.event.trailTick, s.event.wave ? s.event.wave * 210 - 18 : undefined)
}

// Read replicated state only. Large private replay histories stay in Chromium.
async function at(page, tick) {
  const frame = await page.waitForFunction(t => {
    const s = getParty()
    if (s.phase === 'play' && s.event.tick < t) return
    if (!s.event || !Object.hasOwn(s, 'seed')) return s
    const { private: replay, ...event } = s.event
    return { ...s, event }
  }, tick)
  const s = await frame.jsonValue()
  await frame.dispose()
  assert.ok(s.event?.tick >= tick, s.id + ' missed tick ' + tick)
  return s
}

const arrows = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']
const horizontal = x => x > 0 ? arrows[0] : arrows[2]
async function hold(page, key, until) {
  await page.keyboard.down(key)
  try {
    return await until()
  } finally {
    await page.keyboard.up(key)
  }
}

async function drain(everyone, id) {
  const packets = await everyone(page => page.evaluate(() => window.drainChannel()))
  assert.ok(packets.every(n => n > 0))
  console.log(id, '350 ms each way on', packets.length, 'clients')
}

async function corkscrew(s, { everyone }) {
  await everyone(async (page, i) => {
    for (const start of [60, 458]) {
      for (let fold = 0; fold < 4; fold++) {
        const tick = start + fold * 40
        const p = (await at(page, tick)).players[i]
        assert.ok(p.lift && !p.cooldown)
        await hold(page, arrows[(p.next + 3) % 4], () => at(page, tick + 16))
      }
      const p = (await at(page, start + 157)).players[i]
      assert.equal(p.last, -1)
      assert.equal(p.turns, start === 60 ? 4 : 8)
    }
  })
}

async function bellows(s, { crew, everyone }) {
  const { solo, rivals } = s.event
  assert.deepEqual(rivals, s.players.flatMap((_, i) => i === solo ? [] : [i]))
  assert.equal(s.event.swapped, false)
  // Every human completes a sweep and releases. Then only the operator
  // continues. A bot may operate the boiler in a smaller room.
  await everyone(async (page, i) => {
    const fill = await hold(page, 'ArrowLeft', () => at(page, 35))
    assert.ok(fill.players[i].loaded)
    await hold(page, 'ArrowRight', () => at(page, 58))
  })
  const first = await at(crew[0], 80)
  for (const p of first.players.slice(0, s.humans)) {
    assert.equal(p.handle, 0)
    assert.equal(p.strokes, 1)
    assert.ok(p.helped && !p.loaded)
  }
  if (!crew[solo]) return
  for (let t = 100; t < 420; t += 55) {
    if ((await at(crew[solo], t)).event.winner) break
    await hold(crew[solo], 'ArrowLeft', () => at(crew[solo], t + 20))
    await hold(crew[solo], 'ArrowRight', () => at(crew[solo], t + 40))
  }
}

async function pumice(s, { everyone }) {
  await everyone(async (page, i) => {
    for (let flight = 0; flight < 4; flight++) {
      const start = 72 + flight * 162
      const { side } = (await at(page, start + 3)).players[i]
      await hold(page, horizontal(side), async () => {
        // A touch tap switches devices and cancels held arrows. Keep the
        // same keyboard for both lean and Flex, including on the phone.
        for (const offset of [13, 73]) {
          await at(page, start + offset)
          await page.keyboard.press('Space')
        }
      })
      const p = (await at(page, start + 105)).players[i]
      assert.ok(p.strokes >= flight + 1 && p.speed > 0)
      assert.equal(p.lean, 0)
    }
  })
}

async function dimple(s, { everyone }) {
  await everyone(async (page, i) => {
    // Rivals overrun the first hollow, then coast. On the first stone,
    // brake the leading bead before each hollow and clear both faces.
    if (i) {
      await hold(page, 'ArrowRight', () => at(page, 86))
      const p = (await at(page, 120)).players[i]
      assert.ok(p.miss > 0 && !p.tiltX && !p.tiltZ && !p.finish)
      return
    }
    let p = (await at(page, 12)).players[i]
    while (p.finish == null && p.tick < 745) {
      if (p.flip) {
        p = (await at(page, p.tick + p.flip)).players[i]
        continue
      }
      const j = p.balls.findIndex(b => b.seat < 0)
      const b = p.balls[j], h = dimpleFace(p.face).holes[j]
      const x = h.x - b.x - .15 * b.vx, z = h.z - b.z - .15 * b.vz
      const key = Math.abs(x) > Math.abs(z) ? horizontal(x) : z > 0 ? arrows[1] : arrows[3]
      p = (await hold(page, key, () => at(page, p.tick + 8))).players[i]
    }
    assert.ok(p.finish && p.face === 1)
  })
}

async function sipper(s, { everyone, press }) {
  await everyone(async (page, i) => {
    await press(page, i)
    const open = (await at(page, 45)).players[i]
    assert.ok(open.rising && open.lift === 11 && open.exposed > 0)
    await hold(page, horizontal(s.event.gusts[0].dir), () => at(page, 80))
    await at(page, 110)
    await press(page, i)
    const hidden = (await at(page, 150)).players[i]
    assert.ok(!hidden.rising && !hidden.lift && !hidden.vx && !hidden.stun)
    const saved = (await at(page, 230)).players[i]
    assert.equal(saved.exposed, hidden.exposed)
    await press(page, i)
    assert.ok((await at(page, 270)).players[i].exposed > saved.exposed)
  })
}

async function tessera(s, { everyone, press }) {
  await everyone(async (page, i) => {
    for (let fitted = 0; fitted < 4; fitted++) {
      const start = 26 + 90 * fitted
      const state = await at(page, start), p = state.players[i]
      assert.equal(p.held, -1)
      assert.equal(p.fitted, fitted)
      const c = carving(state, p), arm = c.arms.findIndex(plug => fits(c, plug))
      const selected = await hold(page, arrows[arm], () => at(page, start + 22))
      assert.equal(selected.players[i].arm, arm)
      await press(page, i)
      const after = (await at(page, start + 50)).players[i]
      assert.equal(after.fitted, fitted + 1)
      assert.equal(after.lastArm, arm)
    }
  })
}

async function capstan(s, { everyone }) {
  await everyone(async (page, i) => {
    // Continue each cardinal stroke to the next bend. The collar stops
    // forward motion if the next snapshot arrives a few frames late.
    for (let j = 0; j < 13; j++) {
      const state = await hold(page, arrows[(j + 1) % 4], async () => {
        await page.waitForFunction(({ i, angle }) => {
          const p = getParty().players[i]
          return p.finish || p.turn >= angle || p.tick >= 778
        }, { i, angle: (j + .5) * Math.PI / 2 })
        return at(page, 0)
      })
      const p = state.players[i]
      assert.ok(!p.slip)
      if (p.finish) return
      assert.ok(p.tick < 778)
    }
    assert.fail('P' + (i + 1) + ' did not lift the bell')
  })
}

async function drumfoot(s, { everyone }) {
  await everyone(async (page, i) => {
    if (i === s.humans - 1) {
      const p = (await at(page, 116)).players[i]
      assert.ok(p.out && p.cause === 'Edge')
      return
    }
    for (let wave = 0; wave < 4; wave++) {
      const start = wave * 210, state = await at(page, start + 1)
      const { old, last } = state.event.trail
      const dx = last.x - old.x, dz = last.z - old.z
      let p = state.players[i]
      // Stay on the nearer side of the public trail. Keep keys down
      // between snapshots so slower guests can still clear the ramp.
      const length = Math.hypot(dx, dz)
      const across = p => (dx * p.z - dz * p.x) / length
      const offset = across(last), side = Math.sign(across(p) - offset) || 1
      const scale = Math.max(-2.48, Math.min(2.48, offset + side * 2.3)) / length
      let held = []
      try {
        while (p.tick < start + 110 && !p.out) {
          if (!p.ramp && Math.abs(across(p) - offset) > 1.65) {
            if (!held.length) break
            await Promise.all(held.map(key => page.keyboard.up(key)))
            held = []
            p = (await at(page, p.tick + 9)).players[i]
            continue
          }
          const x = (p.ramp ? 0 : -dz * scale) - p.x, z = (p.ramp ? 0 : dx * scale) - p.z
          const keys = []
          if (Math.abs(x) > .4 * Math.abs(z)) keys.push(horizontal(x))
          if (Math.abs(z) > .4 * Math.abs(x)) keys.push(z > 0 ? arrows[1] : arrows[3])
          for (const key of held) if (!keys.includes(key)) await page.keyboard.up(key)
          for (const key of keys) if (!held.includes(key)) await page.keyboard.down(key)
          held = keys
          p = (await at(page, p.tick + 6)).players[i]
        }
      } finally {
        for (const key of held) await page.keyboard.up(key)
      }
      const safe = (await at(page, start + 140)).players[i]
      assert.ok(!safe.out && !safe.ramp && !safe.vx && !safe.vz)
    }
  })
}

function plan(s, i) {
  const e = s.event
  if (s.id === 'scarline') {
    const cut = e.order[0] === i ? 3 : 1
    return { key: horizontal(cut - 2), cut, tick: 55 }
  }
  if (s.id === 'geode') {
    // Adjacent riders pick the same stone at different times.
    const stone = (Math.floor(i / 2) + e.wave) % e.count
    return { stone, key: arrows[(stone + 2) % 4], tick: 48 + (i % 2) * 24 }
  }
  // Center and edges are stable even with transport delay. At least one
  // of the three has a positive face. Favor doubles after banking gems.
  let best = -Infinity, pick
  for (let tick = 62; tick <= 118; tick++) {
    const wall = facetWall(e, tick)
    for (const index of [0, 2, 4]) {
      const f = wall[index], gain = f.value === -2 ? s.players[i].score : f.value
      const quality = Math.cos(f.angle) + (gain > 0 ? 2 : 0) + Math.min(gain, 8) * .06
      if (quality > best) {
        best = quality
        pick = { index, tick, key: index === 2 ? null : horizontal(index - 2) }
      }
    }
  }
  return pick
}

function verdict(s, after, picks) {
  const { id, event: e } = s, { event: done } = after
  assert.equal(done.trailTick, e.wave * 210 + 192)
  const active = s.players.flatMap((p, i) => p.out ? [] : [i])
  assert.deepEqual(done.trail.map(hit => hit.i), id === 'scarline' ? e.order : active)
  if (id === 'geode') assert.ok(done.lastHollow >= 0 && done.lastHollow < e.count)
  let cursor = 0
  for (const hit of done.trail) {
    const { i } = hit, p = after.players[i], pick = picks[i]
    if (id === 'scarline') {
      if (pick) assert.equal(hit.cut, pick.cut)
      assert.deepEqual(hit, { i, ...scarCut(e, cursor, hit.cut) })
      cursor = hit.end
    } else if (id === 'geode') {
      if (pick) assert.equal(hit.stone, pick.stone)
      assert.equal(hit.lost, hit.stone < 0 || hit.stone === done.lastHollow)
    } else {
      assert.ok(Number.isInteger(hit.tick) && hit.tick >= 0 && hit.tick < 144)
      assert.equal(hit.index, facetHit(e, hit.tick, hit.x))
      if (pick) assert.equal(hit.index, pick.index)
      const f = facetWall(e, hit.tick)[hit.index]
      assert.equal(hit.value, f.open ? f.value : 0)
      const prev = s.players[i].score
      assert.equal(p.score, hit.value === -2 ? prev * 2 : prev + hit.value)
      continue
    }
    assert.equal(p.out, hit.lost)
  }
}

async function pulse(s, { crew, everyone, state }) {
  const tokens = new Set()
  if (s.id === 'geode') await everyone(page => page.evaluate(() => window.delayChannel()))
  for (let wave = 0; wave < 4; wave++) {
    const start = wave * 210
    const current = await at(crew[0], start)
    const e = current.event
    assert.equal(e.wave, wave)
    assert.equal(e.phase, 'live')
    assert.ok(e.token && !tokens.has(e.token))
    tokens.add(e.token)
    const picks = current.players.slice(0, s.humans).map((p, i) => p.out ? null : plan(current, i))
    const delayed = wave === 1 && s.id === 'facet' || wave === 0 && s.id === 'geode'
    const commits = everyone(async (page, i) => {
      const local = await at(page, start)
      privacy(local, i)
      assert.equal(local.event.token, e.token)
      const pick = picks[i]
      if (!pick) return
      const commit = async () => {
        await at(page, start + pick.tick)
        await page.keyboard.press('Space')
        await page.waitForFunction(() => document.querySelector('#cue').textContent === 'Locked' ||
          getParty().event.phase !== 'live')
        assert.equal(await page.innerText('#cue'), 'Locked')
      }
      if (pick.key) await hold(page, pick.key, commit)
      else await commit()
      await hold(page, pick.key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft',
        () => page.keyboard.press('Space'))
      const locked = await at(page, start + 125)
      privacy(locked, i)
      assert.equal(locked.event.phase, 'live')
      assert.deepEqual(locked.event.trail, e.trail)
    })
    async function checkDelay() {
      if (!delayed) return
      await at(crew[0], start + 80)
      const [host, guest] = await Promise.all([state(crew[0]), state(crew[1])])
      assert.equal(guest.event.wave, host.event.wave)
      assert.ok(host.event.tick - guest.event.tick >= 10, 'Guest should still see an earlier frame')
      privacy(guest, 1)
    }
    await Promise.all([commits, checkDelay()])
    const transit = await at(crew[0], start + 155)
    assert.equal(transit.event.phase, 'transit')
    assert.deepEqual(transit.event.trail, e.trail)
    // Delay the second cue as well as all its replies. The 18-tick
    // reveal may be skipped by a viewer, but its trail remains available.
    if (wave === 0 && s.id === 'facet') await everyone(page => page.evaluate(() => window.delayChannel()))
    if (delayed) await drain(everyone, s.id)
    const [host, ...guests] = await everyone(page => at(page, start + 192))
    verdict(current, host, picks)
    for (const [i, guest] of guests.entries()) {
      privacy(guest, i + 1)
      assert.deepEqual(guest.event.trail, host.event.trail)
      assert.deepEqual(guest.players.map(p => [p.out, p.score]), host.players.map(p => [p.out, p.score]))
    }
    if (host.event.decided) return
  }
}

async function prismpress(s, { crew, everyone, press }) {
  const { event } = s
  // Extrapolate only grains already in view. Allow one step for the
  // press and 18 more for compression. Late guests can miss the cluster.
  const value = t => prismValue(prismGrains(event, t))
  await everyone(page => page.evaluate(() => window.delayChannel()))
  try {
    let target
    for (let t = 130; t <= 615; t += 10) {
      const now = (await at(crew[0], t)).event.tick
      const visible = new Set(prismGrains(event, now).map(g => g.id))
      const projected = tick => prismValue(prismGrains(event, tick).filter(g => visible.has(g.id)))
      let best = 0, seal
      for (let close = now + 27; close <= now + 47; close++) {
        const score = Math.min(projected(close - 5), projected(close), projected(close + 5))
        if (score > best) {
          best = score
          seal = close - 19
        }
      }
      if (best >= (now < 260 ? 3 : 1)) {
        target = seal
        break
      }
    }
    assert.ok(target > 0, 'No visible cluster to seal')
    const taps = everyone(async (page, i) => {
      await at(page, target)
      await press(page, i)
    })
    const [pending] = await Promise.all([at(crew[0], target + 26), taps])
    assert.ok(pending.players[0].seal > 0)
    assert.ok(pending.players.slice(1, s.humans).every(p => p.seal === -1))
    const closed = await at(crew[0], target + 85)
    for (const p of closed.players.slice(0, s.humans)) {
      assert.ok(p.seal > 0 && p.seal <= 774)
      assert.equal(p.preview, value(p.seal + 18))
      assert.equal(p.score, 0)
    }
    await everyone(page => page.keyboard.press('Space'))
    const repeated = await at(crew[0], target + 126)
    assert.deepEqual(repeated.players.slice(0, s.humans).map(p => p.seal),
      closed.players.slice(0, s.humans).map(p => p.seal))
  } finally {
    await drain(everyone, s.id)
  }
}

export async function playCrater(s, controls) {
  const { crew, everyone } = controls
  assert.ok(s.players.every(p => !p.score && !p.helped))
  await everyone(async (page, i) => {
    const current = await controls.state(page)
    assert.equal(current.id, s.id)
    assert.equal(current.event.roundId, s.event.roundId)
    privacy(current, i)
  })
  const run = { corkscrew, bellows, pumice, dimple, scarline: pulse, geode: pulse,
    facet: pulse, prismpress, sipper, drumfoot, tessera, capstan }
  await run[s.id](s, controls)
  if (privateRuns.has(s.id)) {
    const pending = await at(crew[0], 797)
    assert.equal(pending.event.phase, 'transit')
    assert.ok(pending.players.every(p => p.tick === 792 && !p.score))
    assert.ok(!pending.lit[s.round])
    assert.equal(pending.fuel, s.fuel)
  }
}

const band = p => p.finish == null ? Infinity : Math.floor(p.finish / 24)
export async function checkCrater(s, everyone) {
  const { id, event: e, players } = s
  assert.equal(e.tick, 840)
  assert.equal(e.phase, 'reveal')
  assert.ok(!Object.hasOwn(e, 'private') && !Object.hasOwn(e, 'teams'))
  if (id === 'bellows') {
    assert.equal(e.winner, e.divider === 1 ? 'solo' : e.divider === -1 ? 'crew' : 'held')
    assert.ok(e.decided > 0 && e.decided <= 840)
    if (s.humans === players.length) assert.equal(e.winner, 'solo')
  }
  if (id === 'dimple') assert.equal(!!e.ghost, !!(players.length % 2))
  if (id === 'facet') assert.ok(players.slice(0, s.humans).every(p => p.score > 0))
  if (id === 'prismpress') assert.ok(players.slice(0, s.humans).some(p => p.score > 0))
  if (id === 'tessera' || id === 'capstan') assert.equal(e.first, Math.min(...players.map(band)))
  for (const [i, p] of players.entries()) {
    assert.ok([p.x, p.y, p.z, p.angle].every(Number.isFinite))
    if (id === 'corkscrew') assert.equal(p.score, p.turns)
    if (id === 'bellows') assert.equal(p.score, !p.strokes ? 0 : e.winner === 'held' ? 2 :
      (i === e.solo) === (e.winner === 'solo') ? 5 : 0)
    if (id === 'pumice') assert.equal(p.score, Math.floor(p.distance * 10))
    if (id === 'dimple') {
      const rival = players[i ^ 1] ?? e.ghost
      assert.equal(p.rival, players[i ^ 1] ? i ^ 1 : -1)
      assert.equal(p.score, p.finish && band(p) <= band(rival) ? 5 : 0)
    }
    if (id === 'scarline' || id === 'geode') assert.equal(p.score, p.out ? 0 : 5)
    if (id === 'prismpress') assert.equal(p.score, p.seal < 0 ? 0 : prismValue(prismGrains(e, p.seal + 18)))
    if (id === 'sipper') assert.equal(p.score, Math.floor(p.exposed / 6))
    if (id === 'drumfoot') {
      assert.equal(p.score, p.out ? 0 : 5)
      if (i < s.humans) assert.equal(p.score, i === s.humans - 1 ? 0 : 5)
    }
    if (id === 'tessera') assert.equal(p.score, p.finish ? band(p) === e.first ? 6 : 5 : p.fitted)
    if (id === 'capstan') assert.equal(p.score, p.finish ? band(p) === e.first ? 5 : 4 : 0)
  }
  await everyone(async (page, i) => {
    const recap = page.locator('#outcome .pilotRecap')
    assert.ok(await recap.isVisible(), id + ' recap for pilot ' + i)
    assert.equal(await recap.innerText(), 'You · ' + pilotResult(s, i) + ' · ' + players[i].score + ' pts')
    assert.equal(await page.innerText('#outcome .roundDecision'), roundDetail(s))
  })
}
