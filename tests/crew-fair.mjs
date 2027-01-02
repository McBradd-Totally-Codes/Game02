import assert from 'node:assert/strict'
import { pilotResult, roundDetail } from '../site/round-results.js'
import { games as loomhouse } from '../site/challenges/loomhouse.js'
import { games as fairground } from '../site/challenges/fairground.js'
import { games as masque } from '../site/challenges/masque.js'

const stations = new Set([...loomhouse, ...fairground].map(g => g.id))
export const fair = new Set([...stations, ...masque.map(g => g.id)])
const left = 'ArrowLeft', right = 'ArrowRight', up = 'ArrowUp', down = 'ArrowDown'
const horizontal = x => x < 0 ? left : right
const keys = (x, z, dead = .2) => [Math.abs(x) > dead && horizontal(x),
  Math.abs(z) > dead && (z < 0 ? up : down)].filter(Boolean)

export function checkFairReset(s, operators) {
  assert.equal(s.silkrunStart, operators.get('silkrun'))
  assert.equal(s.silkrunCount, operators.has('silkrun') ? 1 : undefined)
  for (const p of s.players) {
    for (const key of ['thread', 'cleared', 'stacks', 'pair', 'qualified', 'mask', 'grip', 'kites',
      'bearing', 'range', 'sent', 'landing', 'cm', 'partner', 'pumps', 'hop', 'catches', 'band', 'bursts']) {
      assert.ok(!Object.hasOwn(p, key), key + ' survived a board transition')
    }
  }
}

// Check the lesson while everyone can still read it. The onlineBrief
// helper then checks every Ready button, including the last phone.
export async function fairBrief(host, everyone, leg) {
  const { id, solo } = await host.evaluate(() => {
    const s = getParty()
    return { id: s.id, solo: s.event?.solo }
  })
  if (!fair.has(id)) return
  await everyone(async (page, i) => {
    await page.waitForFunction(leg => {
      const s = getParty()
      return s.phase === 'brief' && s.leg === leg && !document.querySelector('#briefing').hidden
    }, leg)
    const view = await page.evaluate(() => {
      const s = getParty(), lesson = document.querySelector('#briefLesson .lesson')
      return {
        id: lesson.dataset.lesson, count: lesson.querySelectorAll('.lessonSteps li').length,
        job: lesson.querySelector('.lessonRole')?.textContent,
        controls: document.querySelector('#briefKeys0').textContent,
        solo: s.event.solo, fields: s.players.map(p => Object.keys(p)), event: Object.keys(s.event)
      }
    })
    assert.equal(view.id, id)
    assert.equal(view.count, 3)
    if (id === 'silkrun') {
      assert.equal(view.solo, solo)
      assert.equal(view.job, i === solo ? 'Courier' : 'Guard')
      assert.match(view.controls, i === solo ? /burst/i : /snare/i)
    }
    if (id === 'postmark' && i) {
      assert.deepEqual(view.event, [])
      for (const fields of view.fields) assert.deepEqual(fields, [])
    }
  })
  return { id, solo }
}

// The countdown is separate from the 14-second course. No Ready edge
// should activate a station or consume either of the Courier's bursts.
export async function checkFairCountdown(brief, everyone) {
  await everyone(async (page, i) => {
    const view = await page.evaluate(() => {
      const s = getParty()
      return { phase: s.phase, id: s.id, tick: s.event.tick, left: s.remaining,
        goal: document.querySelector('#goal').textContent, hint: document.querySelector('#introHint').textContent }
    })
    assert.equal(view.id, brief.id)
    assert.equal(view.phase, 'ready')
    assert.ok(view.left > 0 && view.left <= 3)
    assert.equal(view.tick, 0)
    if (brief.id === 'silkrun') {
      assert.match(view.goal, i === brief.solo ? /Burst/ : /snare/)
      assert.match(view.hint, i === brief.solo ? /^Courier .*burst/i : /^Guard .*snare/i)
    }
  })
}

const persistent = ['points', 'node', 'laps', 'bonus', 'badge', 'cores', 'credits',
  'gear', 'guard', 'miles', 'assists', 'visits', 'wins', 'hits']

// Independent of the production mask. A hidden launch time, reaction,
// derived pose or provisional measurement must fail even if the tile is blank.
function checkEnvelope(s, seat) {
  const { event: e } = s
  assert.deepEqual(Object.keys(e).sort(), ['phase', 'roundId', 'seal', 'tick', 'time', 'wave', 'wind'])
  for (const [i, p] of s.players.entries()) {
    if (!seat || i === seat) {
      assert.ok(Number.isFinite(p.bearing) && Number.isFinite(p.range))
      assert.equal(p.tick, Math.min(e.tick, 792))
      continue
    }
    const expected = { score: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, stun: 0,
      shield: 0, cooldown: 0, strike: -99, miss: -99 }
    for (const key of persistent) if (Object.hasOwn(p, key)) expected[key] = p[key]
    assert.deepEqual(p, expected, 'Rival ' + i + ' leaked to guest ' + seat)
  }
}

// Remove the host's replay maps before crossing the browser boundary.
// Keep every guest field so an accidental disclosure fails the check.
async function at(page, tick, seat) {
  const frame = await page.waitForFunction(({ tick, seat }) => {
    const s = getParty()
    if (s.phase === 'play' && s.event.tick < tick) return
    if (!seat) delete s.event?.private
    return s
  }, { tick, seat })
  const s = await frame.jsonValue()
  await frame.dispose()
  assert.equal(s.phase, 'play', s.id + ' missed step ' + tick)
  if (seat) assert.ok(!Object.hasOwn(s, 'seed') && !Object.hasOwn(s.circuit, 'secret'))
  for (const key of ['private', 'bots', 'history', 'seeds', 'queue', 'teams']) {
    assert.ok(!Object.hasOwn(s.event, key), key + ' exposed in ' + s.id)
  }
  if (s.id === 'postmark') checkEnvelope(s, seat)
  return s
}

async function hold(page, chords, run) {
  for (const key of chords) await page.keyboard.down(key)
  try {
    return await run()
  } finally {
    for (const key of chords) await page.keyboard.up(key)
  }
}

// Use a floating stick and lift the finger before the separate Leap.
async function pointHand(page, side) {
  const session = await page.context().newCDPSession(page)
  const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  try {
    await send('touchStart', { x: 90, y: 380 })
    await send('touchMove', { x: 90 + 52 * side, y: 380 })
    await page.waitForTimeout(70)
  } finally {
    await send('touchEnd')
    await session.detach()
  }
}

// Steer using only this device's visible course. Preserve continuous
// pressure between observations and release on a stop or elimination.
async function guide(page, seat, until, aim) {
  let held = []
  try {
    for (let s = await at(page, 0, seat); s.event.tick < until; s = await at(page, s.event.tick + 5, seat)) {
      const next = aim(s.event, s.players[seat])
      if (!next) return
      for (const key of held) if (!next.includes(key)) await page.keyboard.up(key)
      for (const key of next) if (!held.includes(key)) await page.keyboard.down(key)
      held = next
    }
  } finally {
    for (const key of held) await page.keyboard.up(key)
  }
}

async function delayed(everyone, run) {
  await everyone(page => page.evaluate(() => window.delayChannel()))
  try {
    await run()
  } finally {
    const sent = await everyone(page => page.evaluate(() => window.drainChannel()))
    assert.ok(sent.every(n => n > 0))
  }
}

// Uncap both pins. Each cap can join the loose comb of its motif,
// leaving two matching bundles to place onto the exposed pins.
async function clasp(s, { everyone, press }) {
  await everyone(async (page, i) => {
    const stacks = s.players[i].stacks
    const pins = stacks.flatMap((c, j) => c[0] >= 3 ? [j] : [])
    assert.equal(pins.length, 2)
    async function confirm(from, slot, loaded) {
      // Wait for the host to apply the release or transfer. Fail within
      // one second of game time if the expected change never arrives.
      const until = Math.min(from.tick + 60, 710)
      await page.waitForFunction(({ i, slot, loaded, until }) => {
        const s = getParty(), p = s.players[i]
        return s.phase !== 'play' || s.event.tick >= until ||
          p.slot === slot && !p.held && !!p.hook.length === loaded
      }, { i, slot, loaded, until })
      const p = (await at(page, 0, i)).players[i]
      const context = 'Pin Rescue P' + (i + 1) + ' from slot ' + from.slot + ' at ' + from.tick +
        ', observed at ' + p.tick + ' with ' + p.thread + ' thread'
      assert.deepEqual([p.slot, p.held, !!p.hook.length], [slot, 0, loaded], context)
      return p
    }
    async function select(slot, lifting) {
      let before = (await at(page, 0, i)).players[i]
      // A guest release can rewind the host's 14-step repeat. Move one
      // comb per press and confirm neutral before another direction.
      while (slot !== before.slot) {
        const dir = Math.sign(slot - before.slot)
        await page.keyboard.press(horizontal(dir), { delay: 50 })
        before = await confirm(before, before.slot + dir, !lifting)
      }
      assert.equal(before.slot, slot)
      assert.equal(before.held, 0)
      assert.equal(!!before.hook.length, !lifting)
      assert.equal(await page.textContent('#action > :first-child'), lifting ? 'Lift' : 'Set')
      await press(page, i)
      await confirm(before, slot, lifting)
    }
    const loose = motif => stacks.findIndex(c => c[0] === motif)
    for (const j of pins) {
      await select(j, true)
      await select(loose(stacks[j][1]), false)
    }
    for (const j of pins) {
      await select(loose(stacks[j][0] - 3), true)
      await select(j, false)
    }
    const p = (await at(page, 0, i)).players[i]
    assert.ok(p.finish && p.thread && p.cleared === 2 && !p.hook.length)
  })
}

async function tassel(s, { everyone, press }) {
  await everyone(async (page, i) => {
    // Read this pilot's comb. The opening pair can be on either side
    // of the arm and either flute can hold the double tassel.
    const { queue, stacks, slot } = (await at(page, 0, i)).players[i]
    assert.equal(slot, 0)
    assert.equal(queue.length, 3)
    const openings = [1, 5].filter(j => stacks[j][0] === queue[0])
    assert.equal(openings.length, 1)
    const [near] = openings, far = near === 1 ? 2 : 4
    assert.deepEqual([...stacks[near], ...stacks[far]], Array(3).fill(queue[0]))
    await page.keyboard.press(near === 1 ? right : left, { delay: 45 })
    const start = (await at(page, 37, i)).players[i]
    assert.equal(start.slot, near)
    assert.ok(start.started && !start.turn && !start.feeds && !start.cleared)
    await press(page, i)
    const clear = (await at(page, 55, i)).players[i]
    assert.equal(clear.feeds, 1)
    assert.equal(clear.cleared, 4)
    assert.equal(clear.strike, clear.feed)
    assert.ok(clear.feed > 0 && clear.feed < 66 && !clear.spill && !clear.grace)
    assert.deepEqual(clear.queue.slice(0, 2), queue.slice(1))
    assert.deepEqual(clear.stacks, stacks.map((stack, j) => j === near || j === far ? [] : stack))
    // Let the arm run once on its own. It should consume exactly the
    // next previewed tassel after the full 1.1 seconds, even on a guest.
    const auto = (await at(page, clear.feed + 72, i)).players[i]
    assert.equal(auto.feeds, 2)
    assert.equal(auto.feed, clear.feed + 66)
    assert.equal(auto.slot, near)
    assert.deepEqual(auto.queue.slice(0, 2), clear.queue.slice(1))
  })
}

async function pleat(s, { everyone, press }) {
  await everyone(async (page, i) => {
    // Flipping the first pair into the center pocket joins the two
    // matching beads at the bottom of the next two pockets.
    await press(page, i)
    const p = (await at(page, 68, i)).players[i]
    assert.ok(p.qualified && p.flip > 0 && p.flip <= 60)
    assert.equal(p.cleared, 3)
    assert.equal(p.deliveries, 1)
    // Leave the next pair in pocket 2. After that, steer through the
    // opening sequence. Each pocket change is a separate key edge.
    for (const [tick, slot, flip] of [[126, 0, true], [186, 2, true], [246, 1, true], [306, 1], [366, 0]]) {
      const current = (await at(page, tick, i)).players[i]
      const delta = slot - current.slot
      for (let n = 0; n < Math.abs(delta); n++) {
        await page.keyboard.press(horizontal(delta), { delay: 55 })
        await page.waitForTimeout(50)
      }
      if (flip) await press(page, i)
      assert.equal((await at(page, tick + 38, i)).players[i].slot, slot)
    }
    assert.equal((await at(page, 430, i)).players[i].finish, 420)
  })
}

async function batik(s, { everyone }) {
  await everyone(async (page, i) => {
    await guide(page, i, 740, (e, p) => {
      if (p.finish) return
      const next = e.patches.find((_, j) => !(p.mask & 1 << j))
      return keys(next.x - p.x - 10 * p.vx, next.z - p.z - 10 * p.vz, .28)
    })
    const p = (await at(page, 750, i)).players[i]
    assert.ok(p.cleared && p.strike > 0)
  })
}

async function guyline(s, { everyone, press }) {
  await everyone(async (page, i) => {
    for (let n = 1; n <= 8; n++) {
      const { side, height } = s.event.rungs[n]
      if (i === s.humans - 1) await pointHand(page, side)
      else await page.keyboard.press(horizontal(side), { delay: 58 })
      const before = await at(page, 0, i)
      await press(page, i)
      const p = (await at(page, before.event.tick + 49, i)).players[i]
      assert.equal(p.grip, n)
      assert.equal(p.height, height)
      assert.equal(p.miss, -99)
    }
  })
}

async function drumskin(s, { everyone, press }) {
  await everyone(async (page, i) => {
    for (const line of s.event.lines) {
      // Aim for the rising rim. Account for the normal sync interval
      // and the first frame of the phone's touch press.
      await at(page, line.at - (i ? 15 : 12), i)
      await press(page, i)
    }
    const p = (await at(page, 785, i)).players[i]
    assert.ok(p.swung.every(t => t > 0) && p.count > 0)
  })
}

async function checkPostmarkTiles(page, s, i) {
  const values = await page.locator('#scores > div > :first-child').allTextContents()
  assert.deepEqual(values, s.players.map((p, j) => j === i && p.cm != null ? p.cm + 'cm' : '–'))
}

async function postmark(s, { crew, everyone, press }) {
  const dx = s.event.seal.x - s.event.wind, dz = -s.event.seal.z
  const bearing = Math.atan2(dx, dz)
  const pull = Math.round((Math.hypot(dx, dz) - 3.1) / .02)
  await delayed(everyone, async () => {
    await everyone(async (page, i) => {
      // The pennant and seal are public. Keep the two adjustments
      // separate, then verify they survived both neutral releases.
      await at(page, 55, i)
      if (Math.abs(bearing) > .025) {
        await page.keyboard.press(horizontal(bearing), { delay: Math.round(Math.abs(bearing) / .006 * 1000 / 60) })
      }
      // Stagger the range so substituting one guest's shot for another
      // changes the local distance. The seal remains in reach for all.
      const trim = i % 2 ? -3 * (i + 1) : 3 * i
      await page.keyboard.press(up, { delay: Math.round((pull + trim) * 1000 / 60) })
      const before = await at(page, 260, i)
      const p = before.players[i]
      assert.ok(!p.locked && p.range > 3.1)
      assert.ok(Math.abs(p.range - 3.1 - .02 * (pull + trim)) < .25)
      assert.ok(Math.abs(p.bearing - bearing) < .08)
      assert.equal(p.sent, null)
      await checkPostmarkTiles(page, before, i)
      await press(page, i)
      await page.waitForFunction(() => document.querySelector('#cue').textContent === 'Sent', null, { timeout: 1500 })
      // The local preview locks before a guest's delayed command arrives.
      if (i) assert.equal((await at(crew[0], 0, 0)).players[i].sent, null)
      await page.keyboard.press('Space')
      const flying = (await at(page, 316, i)).players[i]
      assert.ok(flying.locked && flying.sent > 0 && !flying.landing)
      assert.deepEqual([flying.bearing, flying.range], [p.bearing, p.range])
      const landed = await at(page, 415, i)
      const shot = landed.players[i]
      assert.equal(shot.sent, flying.sent)
      assert.equal(shot.strike, shot.sent + 72)
      assert.ok(shot.cm != null)
      assert.equal(await page.textContent('#cue'), shot.cm + ' cm')
      await checkPostmarkTiles(page, landed, i)
    })
  })
}

async function skywhale(s, { everyone, press }) {
  await everyone(async (page, i) => {
    // Holding Pump only moves one tooth. Release and race the other
    // winches, with the first pair pumping faster than the rest.
    await hold(page, ['Space'], () => at(page, 52, i))
    assert.equal((await at(page, 64, i)).players[i].pumps, 1)
    const interval = i < 2 ? 12 : 19
    for (let tick = 78; tick <= 748; tick += interval) {
      await at(page, tick, i)
      await press(page, i)
    }
    const view = await at(page, 765, i)
    const p = view.players[i]
    assert.ok(p.pumps > (i < 2 ? 45 : 28))
    assert.match(await page.textContent('#cue'), /^Live \d+ \+ (bot )?\d+ = \d+$/)
  })
}

async function canopy(s, { everyone, press }) {
  await delayed(everyone, async () => {
    await everyone(async (page, i) => {
      const warning = await at(page, 34, i)
      const [weight] = warning.event.weights
      assert.equal(weight.at, 165)
      assert.ok(weight.at - warning.event.tick >= 120)
      const p = warning.players[i]
      // Leave the shadow before the shock. Use the closest of the eight
      // keyboard headings toward the middle, including on odd rosters.
      const inward = keys(-p.x, -p.z, Math.max(Math.abs(p.x), Math.abs(p.z)) * Math.tan(Math.PI / 8))
      await hold(page, inward, () => at(page, 78, i))
      // Every pilot sees the same cue from step 87 and reacts about
      // 220 ms later on their own display, without a guest head start.
      await at(page, 90, i)
      assert.ok(await page.locator('#cue').isVisible())
      assert.equal(await page.textContent('#cue'), 'Hop now')
      const ready = await at(page, 100, i)
      assert.equal(ready.players[i].attempt, 0)
      assert.equal(await page.textContent('#cue'), 'Hop now')
      await press(page, i)
      if (!i) {
        const queued = await at(page, 120, i)
        assert.equal(await page.textContent('#cue'), 'Hop set')
        assert.equal(queued.players[0].strike, weight.at - 27)
        assert.equal(queued.players[0].hop, 0)
        // Guest taps are still in transit. Host reservation cannot
        // count as a hop for a guest or start the host arc early.
        assert.ok(queued.players.slice(1, s.humans).every(q => !q.attempt))
      }
      const impact = await at(page, weight.at, i)
      const jumping = impact.players[i]
      assert.ok(jumping.awake && !jumping.out && !jumping.stun && jumping.hop > 0)
      assert.ok(Math.hypot(jumping.x - weight.x, jumping.z - weight.z) > .87)
      assert.equal(jumping.hop, 54 - (impact.event.tick - jumping.strike))
      const after = await at(page, 185, i)
      assert.deepEqual(after.event.weights[0], weight)
      const pilot = after.players[i]
      assert.equal(pilot.attempt, 1)
      assert.ok(pilot.strike <= 165 && pilot.strike + 54 > 165 && !pilot.out && !pilot.stun)
    })
  })
}

async function turncoat(s, { everyone }) {
  await everyone(async (page, i) => {
    const first = await hold(page, [up], () => at(page, 24, i))
    const p = first.players[i]
    assert.ok(p.awake && p.inputZ < 0 && (p.x - p.startX) * first.event.turn > 0)
    // Lead each visible flower, applying the inverse of the indicated
    // quarter turn. A reversed sleeve changes the keys, not the target.
    await guide(page, i, 750, (e, p) => {
      const flower = e.prize.taken ? e.next : e.prize
      if (!flower) return
      const lead = Math.min(14, flower.until - e.tick)
      const dx = flower.x + lead * flower.vx - p.x, dz = flower.z + lead * flower.vz - p.z
      return keys(e.turn * dz, -e.turn * dx)
    })
    const after = await at(page, 755, i)
    assert.equal(after.event.turn, -first.event.turn)
  })
}

async function cameo(s, { everyone, press }) {
  await everyone(async (page, i) => {
    await guide(page, i, 115, (e, p) => {
      const dx = e.dais.x - p.x, dz = e.dais.z - p.z
      if (Math.hypot(dx, dz) > .45) return keys(dx, dz)
    })
    await at(page, 115, i)
    await press(page, i)
    const fan = (await at(page, 154, i)).players[i]
    assert.ok(fan.awake && fan.attempt === 1 && fan.cooldown > 0)
    await at(page, 670, i)
    await guide(page, i, 785, (e, p) => {
      const dx = e.target.x - p.x, dz = e.target.z - p.z
      if (Math.hypot(dx, dz) > .45) return keys(dx, dz)
    })
    await page.keyboard.press(down, { delay: 65 })
  })
}

async function silkrun(s, { everyone, press }) {
  await everyone(async (page, i) => {
    const courier = i === s.event.solo
    assert.equal(await page.textContent('#action > :first-child'), courier ? 'Burst' : 'Snare')
    assert.match(await page.textContent('#cue'), courier ? /^Courier/ : /^Guard/)
    const p = s.players[i]
    const forward = courier ? [up, horizontal(-s.event.side)] : [horizontal(-p.lane)]
    await hold(page, forward, () => at(page, 33, i))
    await press(page, i)
    const active = (await at(page, 49, i)).players[i]
    assert.ok(active.awake && active.attempt === 1)
    if (courier) {
      assert.ok(active.burst && active.bursts === 1)
      // Take the outside of the first partition. Both broad openings
      // on this side remain reachable after the bend.
      await guide(page, i, 620, (e, p) => {
        if (e.end) return
        const edge = Math.max(...e.walls.map(w => Math.abs(w.x) + w.half)) + .5
        const dx = -e.side * edge - p.x
        return Math.abs(dx) > .22 ? [horizontal(dx), up] : [up]
      })
    } else {
      assert.ok(active.windup || active.lunge)
      await at(page, 180, i)
      await guide(page, i, 390, (e, p) => {
        if (e.end) return
        return keys(-p.x, -2.7 - p.z)
      })
    }
  })
}

const play = { clasp, tassel, pleat, batik, guyline, drumskin, postmark, skywhale, canopy, turncoat, cameo, silkrun }
export async function playFair(s, controls, operators) {
  const { id, event, players } = s
  if (id === 'silkrun') {
    assert.ok(!operators.has(id) && Number.isInteger(event.solo) && players[event.solo])
    assert.equal(s.silkrunCount, 1)
    assert.equal(s.silkrunStart, event.solo)
    assert.equal(event.swapped, false)
    operators.set(id, event.solo)
  }
  const sample = tick => controls.everyone(async (page, i) => {
    const view = await at(page, tick, i)
    assert.equal(view.id, id)
    assert.equal(view.event.roundId, event.roundId)
    assert.equal(view.event.solo, event.solo)
    assert.equal(view.event.phase, stations.has(id) && tick >= 792 ? 'transit' : 'live')
    assert.equal(view.fuel, s.fuel)
    assert.equal(view.lit[s.round], false)
    for (const [j, p] of view.players.entries()) {
      assert.equal(p.score, 0)
      assert.deepEqual(p.gear, players[j].gear)
      if (stations.has(id) && (id !== 'postmark' || !i || i === j)) {
        assert.equal(p.tick, Math.min(792, view.event.tick))
      }
    }
    if (id === 'postmark') await checkPostmarkTiles(page, view, i)
  })
  await sample(8)
  await play[id](s, controls)
  await sample(798)
}

// A late block can occur after a win. Reconstruct the earliest result
// from all final flags, independent of the host's arrival order.
function pleatWinners(players) {
  const entered = players.filter(p => p.qualified)
  for (let t = 60; t <= 792; t += 60) {
    const finishers = entered.filter(p => p.finish === t)
    if (finishers.length) return { tick: t, winners: finishers }
    const left = entered.filter(p => !p.block || p.block > t)
    if (entered.length > 1 && left.length === 1) return { tick: t, winners: left }
  }
  return { winners: [] }
}

function checkLanding(e, p, nearest) {
  assert.ok(p.locked && p.sent > 0 && p.sent <= 720)
  const x = p.range * Math.sin(p.bearing) + e.wind, z = -p.range * Math.cos(p.bearing)
  assert.ok(Math.hypot(p.landing.x - x, p.landing.z - z) < 1e-9)
  const dx = x - e.seal.x, dz = z - e.seal.z, distance = Math.hypot(dx, dz)
  const valid = distance <= 1.44 + .095 * Math.cos(12 * Math.atan2(dz, dx)) + 1e-10
  assert.equal(p.cm, valid ? Math.round(distance * 100 + 1e-10) : null)
  assert.equal(p.score, valid ? p.cm === nearest ? 6 : 3 : 0)
}

export async function checkFair(s, everyone) {
  const { id, event: e, players, humans } = s
  assert.equal(e.tick, 840)
  assert.equal(e.phase, 'reveal')
  assert.ok(!Object.hasOwn(e, 'teams') && !Object.hasOwn(e, 'private'))
  const band = p => p.finish ? Math.floor(p.finish / 24) : Infinity
  const first = Math.min(...players.map(band))
  const nearest = Math.min(...players.map(p => p.cm ?? Infinity))
  const sums = []
  if (id === 'skywhale') {
    for (let i = 0; i < players.length; i += 2) sums.push(players[i].pumps + (players[i + 1] ?? e.ghost).pumps)
    assert.equal(!!e.ghost, !!(players.length % 2))
  }
  if (id === 'pleat') {
    const { tick, winners } = pleatWinners(players)
    assert.equal(e.decided, tick)
    assert.equal(e.noWinner, !winners.length)
    for (const p of players) assert.equal(p.score, winners.includes(p) ? 5 : 0)
  }
  if (id === 'batik') assert.equal(e.noFinish, first === Infinity)
  if (id === 'silkrun') {
    assert.ok(['gate', 'tag', 'time'].includes(e.outcome))
    assert.ok(e.end > 0 && e.end <= 840)
    if (e.outcome === 'time') assert.equal(e.end, 840)
    if (e.outcome === 'gate') assert.ok(players[e.solo].z <= -4.6 + 1e-9)
  }
  if (id === 'turncoat' || id === 'cameo') assert.ok(players.some(p => p.score > 0))
  for (const [i, p] of players.entries()) {
    assert.ok([p.x, p.y, p.z, p.angle].every(Number.isFinite))
    if (stations.has(id)) assert.equal(p.tick, 792)
    else if (i < humans) assert.ok(p.awake)
    if (id === 'clasp') {
      assert.equal(!!p.finish, p.cleared === 2)
      assert.equal(p.score, p.finish ? 2 + Math.ceil(p.thread / 60) : 0)
    }
    if (id === 'tassel') {
      assert.equal(p.score, p.cleared)
      assert.equal(!!p.finish, p.cleared === 12)
    }
    if (id === 'batik') {
      assert.equal(p.cleared, p.mask.toString(2).split('1').length - 1)
      assert.equal(!!p.finish, p.mask === 255)
      assert.equal(p.score, p.finish ? band(p) === first ? 6 : 5 : 0)
    }
    if (id === 'guyline') {
      assert.equal(p.height, e.rungs[p.grip].height)
      assert.equal(p.score, p.height)
    }
    if (id === 'drumskin') {
      const hits = e.lines.map(({ at }, j) => Math.abs(at - p.swung[j] - 10) <= 6)
      assert.equal(p.kites, hits.reduce((mask, hit, j) => mask | Number(hit) << j, 0))
      assert.equal(p.count, hits.filter(Boolean).length)
      assert.equal(p.score, p.count)
    }
    if (id === 'postmark') checkLanding(e, p, nearest)
    if (id === 'skywhale') {
      assert.equal(p.partner, (i ^ 1) < players.length ? i ^ 1 : -1)
      assert.equal(p.score, p.pumps && sums[i >> 1] === Math.max(...sums) ? 5 : 0)
      const partner = (players[i ^ 1] ?? e.ghost).pumps
      assert.equal(pilotResult(s, i), p.pumps + ' + ' + (p.partner < 0 ? 'bot ' : '') + partner + ' = ' + sums[i >> 1])
    }
    if (id === 'canopy') {
      assert.equal(p.score, p.awake && !p.out ? 5 : 0)
      if (p.out) assert.ok(['hit', 'rim', 'idle'].includes(p.cause))
    }
    if (id === 'turncoat') assert.equal(p.score, p.catches)
    if (id === 'cameo') {
      const radius = Math.hypot(p.x - e.target.x, p.z - e.target.z)
      const zone = p.awake ? [.6, 1.2, 1.8, 2.4].filter(r => radius <= r + 1e-12).length : 0
      const facing = !!zone && Math.cos(p.angle) >= Math.SQRT1_2 - 1e-12
      assert.deepEqual([p.band, p.facing, p.score], [zone, facing, zone + Number(facing)])
    }
    if (id === 'silkrun') {
      const won = (i === e.solo) === (e.outcome === 'gate')
      assert.equal(p.score, p.awake && won ? 5 : 0)
      if (i === e.solo) assert.equal(p.bursts, 2 - p.attempt)
    }
  }
  await everyone(async (page, i) => {
    const recap = page.locator('#outcome .pilotRecap')
    assert.ok(await recap.isVisible(), id + ' recap for pilot ' + i)
    assert.equal(await recap.innerText(), 'You · ' + pilotResult(s, i) + ' · ' + players[i].score + ' pts')
    assert.equal(await page.innerText('#outcome .roundDecision'), roundDetail(s))
  })
}
