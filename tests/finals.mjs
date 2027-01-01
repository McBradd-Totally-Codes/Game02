import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { games, setup, nextGap, cue } from '../site/challenges/finals.js'

const tick = 1 / 60
const tap = { action: true }, kick = { alt: true }
const scores = s => s.players.map(p => p.score)

function practice(id, humans = 4, seed = 7, pairs = false) {
  const s = createPractice(id, humans)
  if (pairs && humans > 4 && humans % 2) s.players.push(structuredClone(s.players[0]))
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.remaining, 14)
  assert.ok(s.players.every(p => !p.score))
  return s
}

function play(s, frames, inputs = []) {
  for (let i = 0; i < frames; i++) stepParty(s, inputs, tick)
}

function finish(s) {
  play(s, Math.round(s.remaining * 60))
  assert.equal(s.phase, 'final')
  assert.deepEqual(s, JSON.parse(JSON.stringify(s)))
}

// Boots are earned by moving in. Unarmed pilots cannot take a hit, qualify
// by surviving or start a spring. Two armed pilots still need a real snap.
{
  const s = practice('lodestone')
  play(s, 19, [{ z: -1 }, { x: -1 }])
  assert.deepEqual(s.players.map(p => p.armed), [true, true, false, false])
  assert.equal(cue(s, 0, true), 'P1 Ready · P2 Ready')
  play(s, 101, [tap, tap])
  assert.deepEqual(s.players.map(p => p.out), [0, 0, 1, 1])
  assert.equal(s.event.phase, 'play')
  play(s, 1, [tap])
  assert.equal(s.players[0].cooldown, 1.2)
  assert.equal(s.players[0].turn, 1)
  finish(s)
  assert.deepEqual(s.winners, [])
}

function moon(points) {
  const s = practice('lodestone')
  s.players.forEach((p, i) => {
    if (i < points.length) Object.assign(p, { x: points[i], z: 0, armed: true,
      angle: points[i] < 0 ? Math.PI / 2 : -Math.PI / 2 })
  })
  play(s, 120)
  return s
}

{
  const s = moon([-1.5, 0, 1.5])
  const [a, b, c] = s.players
  play(s, 1, [tap, {}, tap])
  assert.ok([a, b, c].every(p => p.spark && !p.cooldown && p.partner === -1))
  play(s, 1)
  play(s, 1, [tap, tap])
  assert.deepEqual([a.partner, b.partner, c.partner], [1, 0, -1])
  assert.equal(cue(s, 0, false), 'Snap 1.4')
  play(s, 83, [{ z: 1 }, {}, tap])
  assert.equal(a.links, 0)
  play(s, 1)
  assert.ok(a.vz > 0 && b.vz < 0, 'steering changes the impulse direction')
  assert.ok([a, b].every(p => p.links === 1 && p.turn === 1 && p.cooldown === 1.5 && !p.score))
}

// The second pilot learns of the link only after its snapshot arrives.
// Steer after 350 ms down, 300 ms to react, then 350 ms back to host.
for (const lag of [12, 54, 60]) {
  const s = moon([-1.2, 1.2])
  const [, guest] = s.players
  play(s, 1, [tap])
  play(s, lag)
  play(s, 84 - lag, [{}, { z: 1 }])
  assert.equal(guest.links, 1)
  assert.ok(Math.atan2(guest.vz, guest.vx) > Math.PI / 10, 'at least 18 degrees of deflection')
}

// On the smallest rim, having the inside end and steering back after
// the snap should still beat the outside end. A longer stun wipes both.
{
  const s = moon([-.35, .49])
  play(s, 600)
  assert.equal(s.radius, 2.4)
  play(s, 1, [tap])
  play(s, 84)
  play(s, 35, [{ x: 1 }, { x: -1 }])
  assert.deepEqual(s.winners, [0])
  assert.deepEqual(s.players.slice(0, 2).map(p => p.out), [0, 1])
}

// Even a veteran with three earlier snaps loses to the passive endpoint
// if only that endpoint survives. Mirror across the diameter for a tie.
for (const direction of [-1, 1]) {
  const s = moon([-1.2, 1.2])
  const [a, b] = s.players
  a.links = 3
  a.x = direction * 2.85
  b.x = direction * .4
  a.angle = -direction * Math.PI / 2
  play(s, 1, [tap])
  play(s, 84)
  assert.equal(b.links, 1)
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  finish(s)
  assert.deepEqual(scores(s), [0, 5, 0, 0])
  assert.deepEqual(s.winners, [1])

  const tied = moon([-1.2, 1.2])
  play(tied, 540)
  assert.equal(tied.radius, 3.4)
  play(tied, 1, [tap])
  play(tied, 59)
  assert.equal(tied.radius, 2.4)
  finish(tied)
  assert.deepEqual(tied.winners, [0, 1])
  assert.ok(tied.players.every(p => p.out))
}

{
  const s = moon([-1, 1, 2.2])
  play(s, 1, [tap])
  play(s, 84)
  // The one pilot who never completed a link cannot inherit the win.
  for (const p of s.players.slice(0, 2)) p.x = 6
  finish(s)
  assert.deepEqual(s.winners, [])
}

// Reports refer to local presentation. A response delayed by 350 ms in
// both directions can still beat an earlier packet from the host.
{
  const s = practice('crackle', 8)
  const e = s.event
  const tokens = new Set()
  for (let wave = 0; wave < 4; wave++) {
    assert.equal(e.wave, wave)
    assert.equal(e.token, null)
    assert.ok(s.players.every(p => p.claim === -2))
    assert.equal(cue(s, 0, true), 'P1 Wait · P2 Wait')
    const falseStart = { ...tap, token: e.token, response: null }
    let frames = 0
    while (!e.token && frames < 91) {
      play(s, 1)
      frames++
    }
    assert.ok(frames >= 48 && frames <= 90)
    assert.ok(e.token && !tokens.has(e.token))
    const report = response => ({ ...tap, token: e.token, response })
    play(s, 26)
    play(s, 1, [report(.45), {}, {}, falseStart, report(.25), report(.5), report(.75), report(1)])
    play(s, 26)
    play(s, 1, [report(.1), report(.2), report(.249), report(.1)])
    assert.deepEqual(s.players.map(p => p.claim), [1, 0, 0, -1, 1, 2, 3, 3])
    play(s, 201 - frames - 54)
    assert.equal(e.phase, 'reveal')
    assert.deepEqual(scores(s), [0, 2 * (wave + 1), 2 * (wave + 1), 0, 0, 0, 0, 0])
    tokens.add(e.token)
    play(s, 9)
    if (wave < 3) assert.deepEqual(e.previous, [1, 2])
  }
  assert.deepEqual(s.winners, [1, 2])
}

{
  const s = practice('crackle', 8)
  play(s, 90)
  const token = s.event.token
  const invalid = [-.01, 1.001, NaN, Infinity, null, '0'].map(response => ({ ...tap, token, response }))
  play(s, 1, [...invalid, { ...tap, token: 'stale', response: .2 }])
  assert.ok(s.players.slice(0, 7).every(p => p.claim === -1))
  play(s, 110)
  play(s, 1, s.players.map(() => ({ ...tap, token, response: .2 })))
  assert.equal(s.players[7].claim, -2, 'host deadline passed')
  finish(s)
  assert.deepEqual(s.winners, [])
}

const to = (e, emblem) => [{ x: -1 }, { z: -1 }, { x: 1 }][e.shells.findIndex(q => q.emblem === emblem)]
{
  const s = practice('molt')
  const e = s.event
  e.emblem = 0
  e.private.decoy[0] = true
  // Pick a deterministic spiral-to-fan switch.
  s.seed = 1
  play(s, 40, [to(e, 0), {}, to(e, 0), to(e, 0)])
  play(s, 1, [tap])
  play(s, 13)
  assert.equal(e.emblem, 1)
  assert.equal(e.phase, 'latched')
  play(s, 30, [{}, to(e, 1), {}, to(e, 1)])
  play(s, 1, [tap, tap, tap, { ...tap, preview: true }])
  assert.equal(s.players[0].anchor, -2)
  assert.equal(s.players[3].anchor, -2, 'preview tap arriving after latch')
  assert.ok(s.players.every(p => !p.out && !p.score))
  play(s, 101)
  assert.deepEqual(scores(s), [0, 5, 0, 0])
  finish(s)
  assert.deepEqual(s.winners, [1])
}

{
  const s = practice('molt')
  play(s, 54)
  const steer = to(s.event, s.event.emblem)
  play(s, 45, [steer, steer, steer])
  play(s, 1, [tap, tap])
  play(s, 104)
  assert.equal(s.event.wave, 1)
  assert.deepEqual(s.players.map(p => p.out), [0, 0, 1, 1])
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  finish(s)
  assert.deepEqual(s.winners, [0, 1], 'last attached group shares a later wipeout')
}

// 350 ms each way plus 300 ms to read the clasp and another 300 ms
// to react to seeing arrival. Start every storm back at the center.
for (let seed = 1; seed <= 8; seed++) {
  const s = practice('molt', 8, seed)
  for (let storm = 0; storm < 4; storm++) {
    const e = s.event
    play(s, 114)
    assert.equal(e.wave, storm)
    const move = to(e, e.emblem)
    let travel = 0
    while (s.players[0].near < 0 && travel < 13) {
      play(s, 1, Array(8).fill(move))
      travel++
    }
    assert.ok(travel <= 11)
    play(s, 59)
    play(s, 1, Array(8).fill(tap))
    play(s, 30 - travel)
  }
  finish(s)
  assert.deepEqual(scores(s), Array(8).fill(5))
}

{
  const s = practice('springtail')
  const e = s.event
  e.gaps = [0, 2, 1, 0, 1, 2]
  const [fast, slow, miss, short] = s.players
  play(s, 108, [tap, tap, kick, tap])
  assert.equal(fast.jump, 0)
  assert.equal(nextGap(e, fast), 2)
  assert.equal(nextGap(e, miss), 0)
  play(s, 1, [kick, tap, kick, kick])
  play(s, 80, [tap, kick, tap, tap])
  assert.equal(miss.leaf, 0)
  assert.ok(miss.recover > e.time)
  assert.equal(miss.queued, 1)
  assert.equal(fast.queued, 1, 'only the first queued choice locks')
  play(s, 27)
  assert.equal(fast.jump, 1)
  assert.equal(slow.jump, 0)
  for (let i = 0; i < 624; i++) {
    const decide = p => {
      if (p === miss) return kick
      if (p === short && p.leaf >= 4) return {}
      const gap = nextGap(e, p)
      return gap === 0 ? tap : kick
    }
    play(s, 1, s.players.map(decide))
  }
  assert.ok(Math.abs(fast.finish - 10.8) < 1e-6)
  assert.ok(Math.abs(slow.finish - 11.25) < 1e-6)
  assert.deepEqual(scores(s), [7, 6, 0, 5])
  assert.deepEqual(s.winners, [0])
}

{
  const s = practice('springtail')
  const e = s.event
  e.gaps = [0, 2, 1, 0, 1, 2]
  play(s, 108, [tap])
  play(s, 12)
  play(s, 1, [kick, tap])
  play(s, 13)
  play(s, 1, [{}, kick, tap])
  while (s.remaining) {
    play(s, 1, s.players.map((p, i) => i === 3 ? {} : nextGap(e, p) === 0 ? tap : kick))
  }
  assert.deepEqual(scores(s), [7, 7, 6, 0])
  assert.equal(e.first, 27)
  assert.deepEqual(s.winners, [0, 1])
}

// Compare a held key (one initial press) and blind 10 Hz tapping with
// reading each cue. In Magnet Moon use the same opening for both and
// check that steering back to the center matters even after boots lock.
for (const { id } of games) {
  const totals = [0, 0, 0]
  for (let seed = 1; seed <= 8; seed++) {
    for (const mode of [0, 1, 2]) {
      const s = practice(id, 1, seed)
      const e = s.event, p = s.players[0]
      let onset = -1, move = {}
      for (let i = 0; i < 840; i++) {
        let input = { action: mode === 0 ? i === 0 : i % 6 === 0 }
        if (id === 'lodestone') {
          if (mode === 2 && i % 12 === 0) {
            const d = Math.hypot(p.x, p.z)
            const home = v => Math.abs(v) > d * .4 ? -Math.sign(v) : 0
            move = { x: home(p.x), z: home(p.z) }
          }
          input = mode === 2 ? { ...move, action: i === 132 } : { ...input, z: i < 36 ? -1 : 0 }
        }
        if (id === 'crackle') {
          if (!e.token) onset = i + 1
          input = { action: mode === 2 ? i - onset === 12 : input.action, token: e.token, response: (i - onset) / 60 }
        }
        if (id === 'molt' && mode === 2) {
          input = e.phase === 'latched' ? { ...to(e, e.emblem), action: p.near >= 0 } : {}
        }
        if (id === 'springtail') {
          if (mode === 2) input = p.queued < 0 && e.time > Math.max(0, p.takeoff) + .4 ? nextGap(e, p) ? kick : tap : {}
          else if (input.action && i % 12 === 0) input = kick
        }
        play(s, 1, [input])
      }
      totals[mode] += p.score
    }
  }
  assert.ok(totals[2] > Math.max(totals[0], totals[1]), id + ' deliberate play ' + totals)
}

// Every size, including Wingmates bot fill. Idle pilots earn no credit
// even when bots win. Finish records stay JSON-safe on the wire.
for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    for (const pairs of [false, true]) {
      const idle = practice(id, humans, 3, pairs)
      finish(idle)
      assert.ok(idle.players.slice(0, humans).every(p => !p.score))
      const s = practice(id, humans, 16, pairs)
      const e = s.event
      const pilots = s.players.slice(0, humans)
      let onset = -1
      for (let i = 0; i < 840; i++) {
        if (id === 'crackle' && !e.token) onset = i + 1
        const inputs = pilots.map(p => {
          if (id === 'lodestone') {
            const d = Math.hypot(p.x, p.z)
            return { x: -p.x / (d || 1), z: -p.z / (d || 1), action: i % 67 === 0 && p.target >= 0 }
          }
          if (id === 'crackle') return { action: i - onset === 54, token: e.token, response: .2 }
          if (id === 'molt') return e.phase === 'latched' ? { ...to(e, e.emblem), action: p.near >= 0 } : {}
          if (p.queued !== -1 || e.time < Math.max(0, p.takeoff) + 1.05) return {}
          return nextGap(e, p) === 0 ? tap : kick
        })
        play(s, 1, inputs)
        if (i % 30 === 0) {
          assert.ok(cue(s, 0, false))
          assert.match(cue(s, 0, true), /^P1 .+ · P2 .+/)
        }
      }
      finish(s)
      if (id === 'lodestone') assert.ok(pilots.every(p => p.armed))
      if (id === 'crackle') assert.ok(pilots.every(p => p.score === 8))
      if (id === 'molt') assert.ok(pilots.every(p => p.score === 5))
      if (id === 'springtail') assert.ok(pilots.every(p => p.score === 7))
    }
  }
}
console.log('Finals passed links, elimination batches, delayed claims, storm travel, finish bands and 1–8 humans')
