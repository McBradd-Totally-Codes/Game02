import assert from 'node:assert/strict'
import { pilotResult, roundDetail } from '../site/round-results.js'
import { games as runways, branchPoint, gustAt } from '../site/challenges/runways.js'
import { games as forage } from '../site/challenges/forage.js'
import { games as squalls, irisPose, irisClear } from '../site/challenges/squalls.js'

export const orchard = new Set([...runways, ...forage, ...squalls].map(g => g.id))
const races = new Set(runways.map(g => g.id))
const privateRuns = new Set(['branchline', 'husk', 'windstitch', 'hatrack', 'softstop'])
const jobs = ['draft', 'fanfold']
const left = 'ArrowLeft', right = 'ArrowRight', up = 'ArrowUp', down = 'ArrowDown'
const horizontal = x => x > 0 ? right : left
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)

export function checkOrchardReset(s, operators) {
  for (const id of jobs) {
    assert.equal(s[id + 'Start'], operators.get(id))
    assert.equal(s[id + 'Count'], operators.has(id) ? 1 : undefined)
  }
  for (const p of s.players) {
    assert.ok(Array.isArray(p.gear), 'Board inventory lost')
    for (const key of ['air', 'fold', 'huskGear', 'shaft', 'junction', 'attempt', 'ride', 'stack',
      'light', 'bulb', 'captured', 'awake', 'snag', 'apron', 'arm', 'brake', 'minGap', 'mm']) {
      assert.ok(!Object.hasOwn(p, key), key + ' survived the board transition')
    }
  }
}

function privacy(s, seat) {
  if (seat) {
    assert.ok(!Object.hasOwn(s, 'seed') && !Object.hasOwn(s.circuit, 'secret'))
    assert.ok(!Object.hasOwn(s.event, 'private'))
  }
  const e = s.event
  for (const key of ['bots', 'rises', 'history', 'queue']) assert.ok(!Object.hasOwn(e, key))
  if (s.id === 'hatrack') assert.ok(e.rings.every(r => r.at <= e.tick + 160))
  if (s.id === 'porters') assert.ok(e.rows.every(r => r.at <= e.tick + 120))
  if (s.id === 'barkecho') {
    for (const mark of e.marks.flat()) if (mark) assert.ok(mark.start > 0 && mark.start <= e.tick)
  }
}

// Inspect the same public geometry on each device. Host-only replay maps
// never leave Chromium and never inform a steering decision.
async function at(page, tick, seat = 0) {
  const frame = await page.waitForFunction(({ tick, seat }) => {
    const s = getParty()
    if (s.phase === 'play' && s.event.tick < tick) return
    if (seat || !s.event) return s
    const { private: hidden, ...event } = s.event
    return { ...s, event }
  }, { tick, seat })
  const s = await frame.jsonValue()
  await frame.dispose()
  assert.equal(s.phase, 'play', s.id + ' missed tick ' + tick)
  privacy(s, seat)
  return s
}

async function hold(page, key, until) {
  await page.keyboard.down(key)
  try {
    return await until()
  } finally {
    await page.keyboard.up(key)
  }
}

// Exercise the floating stick on the 360 × 640 phone. Lift before a
// separate action tap, so the phone never switches to keyboard input.
async function slide(page, phone, key, until) {
  if (!phone) return hold(page, key, until)
  const session = await page.context().newCDPSession(page)
  const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', { x: 90, y: 380 })
  try {
    await send('touchMove', { x: key === left ? 38 : 142, y: 380 })
    return await until()
  } finally {
    await send('touchEnd')
    await session.detach()
  }
}

// Change direction in response to public positions, preserving held keys
// between samples. Stop even if the objective is missed.
async function guide(page, until, choose) {
  let held = []
  try {
    for (let s = await at(page, 0); s.event.tick < until; s = await at(page, s.event.tick + 4)) {
      const next = choose(s.event, s.players[0])
      if (!next) return
      for (const key of held) if (!next.includes(key)) await page.keyboard.up(key)
      for (const key of next) if (!held.includes(key)) await page.keyboard.down(key)
      held = next
    }
  } finally {
    for (const key of held) await page.keyboard.up(key)
  }
}

async function branchline(s, { crew, press }) {
  const host = crew[0], phone = crew.at(-1), last = s.humans - 1
  // Cat puffs once and banks into the bends. Spend all three on the
  // phone to collapse the sail. The first refill precedes reopening.
  await Promise.all([
    (async () => {
      await press(host, 0)
      await guide(host, 760, (e, p) => {
        if (p.finish) return
        const bend = branchPoint(e, p.distance + 1.1).curve
        const aim = bend * p.speed * 25 - .7 * p.offset - 5 * p.vx
        return Math.abs(aim) > .42 ? [horizontal(aim)] : []
      })
      const p = (await at(host, 762)).players[0]
      assert.ok(p.finish && p.air === 3 && p.strike > 0)
    })(),
    (async () => {
      for (const tick of [12, 26, 40]) {
        await at(phone, tick, last)
        await press(phone, last)
      }
      const folded = (await at(host, 70)).players[last]
      assert.ok(folded.fold && !folded.air)
      const refill = (await at(host, folded.strike + 60)).players[last]
      assert.ok(refill.fold && refill.air === 1)
    })()
  ])
}

async function husk(s, { everyone, press }) {
  await everyone(async (page, i) => {
    await press(page, i)
    for (let gear = 1; gear <= 3; gear++) {
      await page.waitForFunction(({ gear, i }) => {
        const s = getParty(), p = s.players[i]
        return s.phase !== 'play' || s.event.tick >= 730 ||
          p.huskGear === gear && p.shaft >= s.event.teeth[gear]
      }, { gear, i })
      const view = await at(page, 0, i)
      assert.equal(view.players[i].huskGear, gear)
      assert.ok(Array.isArray(view.players[i].gear))
      await press(page, i)
    }
    const arrived = (await at(page, 780, i)).players[i]
    assert.ok(arrived.finish && arrived.huskGear === 4 && arrived.miss < 0)
  })
}

async function windstitch(s, { crew }) {
  // Pick the sheltered rib at each fork, stop forward motion and lean
  // back into the wind when the pilot slides away from the center.
  await guide(crew[0], 764, (e, p) => {
    if (p.finish) return
    if (p.stun) return []
    if (!p.distance && !p.side) return [horizontal(-e.short[p.junction])]
    const lean = -p.offset - .17 * gustAt(e, p.tick)
    return [Math.abs(lean) > .42 ? horizontal(lean) : up]
  })
  const p = (await at(crew[0], 780)).players[0]
  assert.ok(p.junction === 3 && p.finish > 0)
}

async function barkecho(s, { crew }) {
  // Two scouts test opposite tubes. The second trip follows the public
  // bubbles or takes the remaining untested route. Never inspect rises.
  const pair = crew.slice(0, 2)
  async function ride(i, line) {
    const page = pair[i], current = await at(page, 0, i)
    const p = current.players[i]
    assert.ok(!p.ride && !p.steered)
    await hold(page, line === 0 ? left : right, async () => {
      await at(page, current.event.tick + 24, i)
      if (line !== 1) {
        await page.keyboard.press('Space')
        // On shared courses the host samples steering at receipt.
        // Keep the tube selected until the ride starts.
        await at(page, current.event.tick + 34, i)
      }
    })
    if (line === 1) {
      await at(page, current.event.tick + 46, i)
      await page.keyboard.press('Space')
    }
    const moving = await at(page, current.event.tick + (line === 1 ? 60 : 38), i)
    assert.equal(moving.players[i].line, line)
    assert.equal(moving.players[i].attempt, p.attempt + 1)
    assert.ok(moving.event.marks[p.junction][line])
    await at(page, moving.event.tick + moving.players[i].ride + 3, i)
  }
  for (let j = 0; j < 3; j++) {
    await Promise.all(pair.map((_, i) => ride(i, i * 2)))
    const view = await at(pair[0], 0)
    const row = view.event.marks[j]
    const known = row.findIndex(mark => mark?.rise)
    await Promise.all(pair.map((_, i) =>
      view.players[i].junction === j ? ride(i, known < 0 ? 1 : known) : undefined))
  }
  const result = await at(pair[0], 0)
  assert.ok(result.players.slice(0, 2).every(p => p.finish))
}

async function hatrack(s, { crew }) {
  const shadow = s.event.rings[0]
  assert.equal(s.event.rings.length, 1)
  // Lead the mast by its stopping distance so it settles under the ring.
  await guide(crew[0], shadow.at - 8, (e, p) => {
    const x = shadow.x - p.x - 5 * p.vx, z = shadow.z - p.z - 5 * p.vz
    const keys = []
    if (Math.abs(x) > .23) keys.push(horizontal(x))
    if (Math.abs(z) > .23) keys.push(z > 0 ? down : up)
    return keys
  })
  const p = (await at(crew[0], shadow.at + 6)).players[0]
  assert.equal(p.caught, 1 << shadow.id)
  assert.equal(p.strike, shadow.at)
}

async function sunspool(s, { crew, approach }) {
  // Hold the center crossing until the moving oval lights the spindle.
  // Other human pilots stay on the strip and cannot wind silk.
  await approach(0, () => ({ x: 0, z: -.23 }), s => s.players[0].light >= 12, .18)
  const p = (await at(crew[0], 0)).players[0]
  assert.ok(p.awake && p.score >= 2)
}

async function nectar(s, { crew, approach, press }) {
  // A broad flower remains available even if a bot draws from it.
  await Promise.all([0, s.humans - 1].map(async i => {
    const flower = s.event.flowers.filter(f => f.value === 1).sort((a, b) =>
      distance(a, s.players[i]) - distance(b, s.players[i]))[0]
    await approach(i, () => flower, (_, d) => d < .54, .26)
    await press(crew[i], i)
    const now = (await at(crew[0], 0)).event.tick
    const loaded = (await at(crew[0], now + 10)).players[i]
    assert.deepEqual([loaded.attempt, loaded.bulb, loaded.score], [1, 1, 0])
    await approach(i, q => q.event.glider, q => q.players[i].score > 0, .2)
  }))
}

async function draft(s, { everyone }) {
  await everyone(async (page, i) => {
    if (s.event.solo === i) {
      const swept = await hold(page, right, () => at(page, 90, i))
      assert.ok(swept.event.on && swept.event.mouth.x > 1)
      await hold(page, left, () => at(page, 260, i))
      return
    }
    const start = await hold(page, up, () => at(page, 23, i))
    assert.ok(start.players[i].awake)
    await hold(page, horizontal(-s.players[i].x), () => at(page, 130, i))
    await hold(page, up, () => at(page, 220, i))
  })
  const [host] = await everyone((page, i) => at(page, 350, i))
  assert.ok(host.event.seeds.some(seed => seed.owner >= 0))
}

async function porters(s, { everyone }) {
  // A deliberate sideways exit leaves the host fighting the conveyor.
  assert.equal(s.event.rows.length, 1)
  await everyone(async (page, i) => {
    const key = i ? horizontal(s.players[i].x) : up
    await slide(page, i === s.humans - 1, key, () => at(page, i ? 90 : 43, i))
  })
  const [host] = await everyone((page, i) => at(page, 108, i))
  assert.ok(host.players[0].active && !host.players[0].out)
  assert.ok(host.players.slice(1, s.humans).every(p => p.out))
  if (s.humans === s.players.length) assert.equal(host.players[0].score, 5)
}

async function irisrain(s, { crew, approach }) {
  // Both pilots take the same moving opening. The first two pilots
  // keep the game alive so all four closures have to be cleared.
  let current = s
  for (let wave = 0; wave < 4; wave++) {
    const { iris } = current.event
    assert.equal(current.event.wave, wave)
    const gap = irisPose(iris, iris.close).holes[0]
    await Promise.all([0, 1].map(i => approach(i, () => gap, (_, d) => d < .48, .26)))
    const closed = await at(crew[0], iris.close + 4)
    assert.ok(closed.players.slice(0, 2).every(p => !p.out && irisClear(p, gap)))
    if (wave < 3) current = await at(crew[0], iris.close + 27)
  }
}

async function fanfold(s, { everyone, press }) {
  // Draw the rack from the right. Each runner leaves the apron and
  // makes a short early hop before the first sweep reaches the bridge.
  await everyone(async (page, i) => {
    const phone = i === s.humans - 1
    if (i === s.event.solo) {
      const after = await slide(page, phone, left, () => at(page, 320, i))
      assert.ok(after.event.rack.charge >= 120 && after.players[i].active)
      return
    }
    await slide(page, phone, right, () => at(page, 37, i))
    const before = (await at(page, 48, i)).players[i]
    assert.ok(!before.apron && before.active && !before.attempt)
    await press(page, i)
    const air = (await at(page, 75, i)).players[i]
    assert.ok(air.jump && air.y > 0 && air.attempt === 1)
  })
}

// Independently sum the free fall plus forty ticks of cable stretch.
// The minimum clearance occurs before the six-tick spring return.
function brakeGap(c, brake) {
  let gap = c.start, velocity = 0
  for (let t = c.release + 1; t < brake; t++) {
    velocity = c.rate + (t - c.release) * c.accel + Math.max(0, t - c.late) * c.boost
    gap -= velocity
  }
  for (let t = 1; t <= 40; t++) gap -= Math.round(velocity * (40 - t) / 40)
  return Math.max(0, gap)
}

async function softstop(s, { crew, everyone, press }) {
  // Delay the already-open course and all replies. The phone should
  // acknowledge Brake locally before the host receives its command.
  const last = s.humans - 1
  await everyone(page => page.evaluate(() => window.delayChannel()))
  try {
    await Promise.all([0, last].map(async i => {
      const page = crew[i]
      await at(page, i ? 302 : 190, i)
      await press(page, i)
      await page.waitForFunction(() => document.querySelector('#cue').textContent.includes('Braking'))
      if (i) assert.equal((await at(crew[0], 0)).players[i].brake, 0)
    }))
    const settled = await at(crew[0], 400)
    for (const i of [0, last]) {
      const p = settled.players[i]
      assert.ok(p.brake && p.mm && !p.score)
      assert.equal(p.minGap, brakeGap(s.event.press, p.brake))
      await crew[i].keyboard.press('Space')
    }
    const repeated = await at(crew[0], 465)
    assert.deepEqual(repeated.players.map(p => p.brake), settled.players.map(p => p.brake))
  } finally {
    await everyone(page => page.evaluate(() => window.drainChannel()))
  }
}

export async function playOrchard(s, controls, operators) {
  const { id, event, players } = s
  if (jobs.includes(id)) {
    assert.ok(!operators.has(id))
    assert.equal(s[id + 'Count'], 1)
    assert.equal(s[id + 'Start'], event.solo)
    assert.ok(Number.isInteger(event.solo) && players[event.solo] && !event.swapped)
    operators.set(id, event.solo)
  }
  const sample = tick => controls.everyone(async (page, i) => {
    const local = await at(page, tick, i)
    assert.equal(local.id, id)
    assert.equal(local.event.roundId, event.roundId)
    assert.equal(local.event.solo, event.solo)
    return local
  })
  const start = await sample(8)
  for (const view of start) {
    assert.ok(view.players.every(p => !p.score && Array.isArray(p.gear)))
    if (id === 'barkecho') assert.ok(view.event.marks.flat().every(mark => mark === null))
  }
  const run = { branchline, husk, windstitch, barkecho, hatrack, sunspool, nectar, draft,
    porters, irisrain, fanfold, softstop }
  await run[id](s, controls)
  if (privateRuns.has(id)) {
    for (const pending of await sample(797)) {
      assert.equal(pending.event.phase, 'transit')
      assert.ok(pending.players.every(p => p.tick === 792 && p.score === 0))
      assert.ok(!pending.lit[s.round])
      assert.equal(pending.fuel, s.fuel)
    }
  }
}

export async function checkOrchard(s, everyone) {
  const { id, event: e, players, humans } = s
  assert.equal(e.tick, 840)
  assert.equal(e.phase, 'reveal')
  assert.ok(!Object.hasOwn(e, 'teams'))
  const band = p => p.finish ? Math.floor(p.finish / 24) : Infinity
  const first = Math.min(...players.map(band))
  const best = Math.min(...players.map(p => p.mm || Infinity))
  if (races.has(id)) assert.equal(e.noFinish, !Number.isFinite(first))
  if (id === 'fanfold') {
    assert.equal(e.falls, players.filter(p => p.out && p.active).length)
    assert.ok(e.decided)
  }
  for (const [i, p] of players.entries()) {
    assert.ok([p.x, p.y, p.z, p.angle].every(Number.isFinite))
    if (races.has(id)) {
      assert.equal(p.score, !p.finish ? 0 : band(p) === first ? 6 : 5)
      if (!i) assert.ok(p.finish)
    }
    if (id === 'hatrack') {
      const catches = e.rings.filter(r => p.caught & (1 << r.id)).length
      assert.equal(p.stack, catches)
      assert.equal(p.score, catches)
    }
    if (id === 'sunspool') {
      assert.equal(p.score, Math.floor(p.light / 6))
      if (i && i < humans) assert.ok(!p.awake && !p.score)
    }
    if (id === 'nectar') {
      if (i < humans) {
        assert.equal(p.bulb, 0)
        assert.equal(p.score, !i || i === humans - 1 ? 1 : 0)
      }
    }
    if (id === 'draft') {
      const picked = e.seeds.filter(seed => seed.owner === i)
      assert.equal(p.score, picked.reduce((total, seed) => total + seed.value, 0))
      if (p.captured) assert.ok(picked.every(seed => seed.at <= p.captured))
    }
    if (id === 'porters' || id === 'irisrain') {
      assert.equal(p.score, p.active && !p.out ? 5 : 0)
      if (id === 'irisrain' && i < 2) assert.equal(p.score, 5)
    }
    if (id === 'fanfold') {
      const survived = players.some((runner, j) => j !== e.solo && !runner.out)
      const won = i === e.solo ? !survived && e.falls > 0 : survived
      assert.equal(p.score, p.active && won ? 5 : 0)
    }
    if (id === 'softstop') {
      if (p.brake) assert.equal(p.minGap, brakeGap(e.press, p.brake))
      assert.equal(p.mm, Math.ceil(p.minGap / 1000))
      assert.equal(p.score, !p.mm ? 0 : p.mm === best ? 5 : 3)
      if (i && i < humans - 1) assert.ok(!p.brake && p.hit)
    }
  }
  await everyone(async (page, i) => {
    const recap = page.locator('#outcome .pilotRecap')
    assert.ok(await recap.isVisible(), id + ' recap for pilot ' + i)
    assert.equal(await recap.innerText(), 'You · ' + pilotResult(s, i) + ' · ' + players[i].score + ' pts')
    assert.equal(await page.innerText('#outcome .roundDecision'), roundDetail(s))
  })
}
