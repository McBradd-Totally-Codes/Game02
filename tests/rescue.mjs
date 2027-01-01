import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { games, setup, cue, saveShot } from '../site/challenges/rescue.js'

const dt = 1 / 60
const tap = { action: true }
const scores = s => s.players.map(p => p.score)
const place = (p, { x, z }) => Object.assign(p, { x, z })

function game(id, humans = 4, seed = 18727, extra = false) {
  const s = createPractice(id, humans)
  if (extra) s.players.push({ ...s.players[0] }) // Wingmates adds a partner in odd rooms.
  s.seed = seed
  s.players[0].guard = true
  s.players[0].hits = 3
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  return s
}

function advance(s, frames, inputs = []) {
  for (let frame = 0; frame < frames; frame++) stepParty(s, inputs, dt)
}

for (let humans = 2; humans <= 8; humans++) {
  const s = game('crater', humans)
  for (let first = 0; first < humans; first++) {
    for (let wave = 0; wave < 4; wave++) {
      Object.assign(s.event, { first, wave })
      const openers = s.players.slice(0, humans).filter((_, i) => !saveShot(s, i))
      assert.equal(openers.length, humans < 4 ? 1 : 2, 'suggested roles wrap around the ring')
    }
  }
}

{
  const s = game('crater'), e = s.event
  const [a, b, c, d] = s.players
  place(a, e.vent)
  place(b, e.vent)
  place(c, e.arm)
  place(d, e.arm)
  advance(s, 3, [tap, {}, tap])
  assert.deepEqual(e.openers, [0], 'one pilot cannot open twice')
  assert.ok(c.missed && !e.cracked)
  advance(s, 1, [{}, tap])
  assert.deepEqual(scores(s), [1, 1, 0, 0], 'credit both pilots only when cracked')
  assert.match(cue(s, 3), /arm \+1/)
  advance(s, 206, [tap, tap, tap, tap])
  assert.deepEqual(scores(s), [1, 1, 0, 1], 'miss, opener and arm shot each lock')
  assert.equal(e.broken, 1)
  assert.ok(s.players.every(p => !p.used))
  for (let wave = 1; wave < 4; wave++) {
    place(a, e.arm)
    place(b, e.vent)
    place(d, e.vent)
    advance(s, 1, [{}, tap, {}, tap])
    assert.match(cue(s, 0), /arm \+2/)
    advance(s, 209, [tap])
  }
  assert.deepEqual(scores(s), [8, 5, 0, 5], 'toppling grants one extra only to contributors')
}

{
  const s = game('crater')
  advance(s, 104)
  for (const p of s.players.slice(0, 2)) place(p, s.event.vent)
  place(s.players[2], s.event.arm)
  advance(s, 1, [tap, tap, tap])
  assert.deepEqual(scores(s), [1, 1, 0, 0], 'simultaneous volley sees one target at halfway')
  advance(s, 210)
  assert.ok(s.event.failed)
  for (const p of s.players) place(p, s.event.vent)
  advance(s, 1, [tap, tap])
  assert.ok(!s.event.cracked, 'late vent shots do not reopen a sealed boss')
}

{
  const s = game('spark', 5, 2000)
  const [a, b, c, d] = s.players
  assert.match(cue(s, 4), /Rest/)
  place(a, b)
  advance(s, 1, [{}, tap, tap])
  assert.ok(!b.used && c.missed && d.missed, 'receiver tap ignored, premature pass locks')
  advance(s, 1, [tap])
  assert.ok(a.missed && b.missed, 'no points to an idle receiver')
  place(c, d)
  advance(s, 118, [tap, tap, tap, tap])
  assert.deepEqual(scores(s), [0, 0, 0, 0, 0])
  assert.equal(s.players[0].partner, -1)
  place(b, { x: 2, z: 0 })
  place(c, { x: 2.9, z: 0 })
  advance(s, 1, [{}, tap])
  assert.ok(s.event.links[0].flight > 0)
  advance(s, 119, [{}, tap, tap])
  assert.deepEqual(scores(s), [0, 1, 1, 0, 0])
  assert.ok(s.players.every(p => !p.used))
}

{
  const rests = new Set()
  for (const seed of [1, 500, 1000, 1500, 2000]) {
    const s = game('spark', 5, seed)
    assert.deepEqual(s.event.links, game('spark', 5, seed).event.links, 'seed fixes the first sender')
    rests.add(s.players.findIndex(p => p.partner < 0))
    for (let beat = 1; beat < 7; beat++) {
      const preview = s.event.next
      advance(s, 120)
      assert.deepEqual(s.event.links.map(({ from, to }) => ({ from, to })), preview)
    }
  }
  assert.equal(rests.size, 5, 'any seat can rest first')
}

{
  const s = game('keel')
  const settle = () => { for (const p of s.players) p.x = s.event.target }
  settle()
  advance(s, 96)
  for (const p of s.players) p.x = 0
  advance(s, 1)
  settle()
  advance(s, 23)
  assert.deepEqual(scores(s), [0, 0, 0, 0], 'interrupted final 0.4 seconds fail')
  advance(s, 96)
  settle()
  advance(s, 24)
  assert.deepEqual(scores(s), [1, 1, 1, 1], 'exactly 24 continuous frames pass')
  assert.ok(s.players.every(p => !p.x), 'weights start centered at each bell')
  s.players.slice(1).forEach(p => { p.x = Math.sign(s.event.target) * Math.min(3.8, Math.abs(s.event.target) * 4 / 3) })
  advance(s, 120)
  assert.deepEqual(scores(s), [1, 2, 2, 2], 'neutral pilot cannot earn credit for a balanced ferry')
}

{
  const s = game('lasso', 7)
  advance(s, 179)
  const f = s.event.fish
  const points = [[-1, -1], [1, -1], [0, 1], [0, 0], [0, -1], [0, 1], [3.4, 0]]
  points.forEach(([x, z], i) => place(s.players[i], { x: x + f.x, z: z + f.z }))
  advance(s, 1, s.players.map(() => tap))
  assert.ok(s.event.done && s.event.inside)
  assert.equal(s.event.buoys.length, 5)
  assert.deepEqual(scores(s), [2, 2, 2, 0, 0, 0, 0], 'only strict corners score, first duplicate wins')
  advance(s, 30, s.players.map(() => tap))
  assert.deepEqual(s.event.hull, [], 'no stale stakes')
  assert.deepEqual(scores(s), [2, 2, 2, 0, 0, 0, 0])
}

{
  const s = game('lasso')
  advance(s, 179)
  const a = s.event.angle + 3 * .49
  const x = 1.42 * Math.sin(a), z = 1.42 * Math.cos(a)
  place(s.players[0], { x: x - 1, z })
  place(s.players[1], { x: x + 1, z })
  place(s.players[2], { x, z: z + 1 })
  advance(s, 31, [tap, tap, tap])
  assert.deepEqual(scores(s), [0, 0, 0, 0], 'a fish on the rope escapes')
  advance(s, 1, [tap])
  assert.equal(s.event.buoys.length, 1)
  advance(s, 30, [tap])
  assert.equal(s.event.buoys.length, 1, 'one stake per wave')
}

// React to visible targets after 200–350 ms. Stop to aim and allow
// another reaction interval between seeing a valid shot and tapping.
function drive(s, p, i, delay, waits) {
  const e = s.event
  const time = e.progress * (['crater', 'lasso'].includes(s.id) ? 3.5 : 2)
  if (time < delay || p.used) {
    waits[i] = 0
    return {}
  }
  if (s.id === 'keel') return { x: Math.abs(p.x - e.target) < .12 ? 0 : Math.sign(e.target - p.x) }
  let target, ready = p.ready
  if (s.id === 'crater') {
    const waiting = cue(s, i) === 'Wait by arm'
    target = e.cracked || waiting ? e.arm : e.vent
    ready &&= !waiting
  } else if (s.id === 'spark') {
    if (p.partner < 0) return {}
    target = s.players[p.partner]
    ready &&= p.sender
  } else {
    const angle = i * Math.PI * 2 / s.players.length
    target = { x: e.fish.x + 2.12 * Math.sin(angle), z: e.fish.z + 2.12 * Math.cos(angle) }
    ready &&= time >= 1.64
  }
  waits[i] = ready ? waits[i] + dt : 0
  const dx = target.x - p.x, dz = target.z - p.z
  const distance = Math.hypot(dx, dz)
  const scale = distance < (s.id === 'lasso' ? .15 : 1.1) ? 0 : 1 / distance
  return { x: dx * scale, z: dz * scale, action: waits[i] >= delay }
}

// Delaying only the initial movement misses simultaneous overshoots.
// Everyone sees the same cue, holds the keys for another 21 frames
// (350 ms), then releases and taps. Apply this to every direction change.
for (const id of ['spark', 'keel']) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = game(id, humans)
    for (let beat = 0; beat < 7; beat++) {
      const pending = []
      const sent = new Set()
      for (let frame = 0; frame < 120; frame++) {
        pending.push(s.players.slice(0, humans).map((p, i) => {
          if (id === 'keel') return { x: cue(s, i) === 'Hold!' ? 0 : Math.sign(s.event.target - p.x) }
          if (p.partner < 0 || p.used) return {}
          if (p.ready) {
            if (!p.sender || sent.has(i)) return {}
            sent.add(i)
            return tap
          }
          const q = s.players[p.partner]
          const dx = q.x - p.x, dz = q.z - p.z
          const key = d => Math.abs(d) > .38 * Math.hypot(dx, dz) ? Math.sign(d) : 0
          return { x: key(dx), z: key(dz) }
        }))
        stepParty(s, frame < 21 ? [] : pending.shift(), dt)
      }
    }
    assert.ok(scores(s).slice(0, humans).every(n => n > 0), id + ' delayed release ' + scores(s))
    assert.ok(s.lit[s.round], id + ' delayed team goal ' + humans)
  }
}

for (const { id, targets } of games) {
  // The common game loop owns fuel. Check both sides of the exact boundary.
  for (const delta of [-1, 0]) {
    const s = game(id)
    s.players[0].score = targets[3] + delta
    s.practice = false
    advance(s, 2)
    assert.equal(s.fuel, delta ? 0 : 2)
  }
  let wins = 0
  for (let humans = 1; humans <= 8; humans++) {
    for (const extra of humans === 5 || humans === 7 ? [false, true] : [false]) {
      for (const ms of [200, 250, 300, 350]) {
        const seed = ms * 49013 + humans
        const s = game(id, humans, seed, extra)
        const waits = Array(humans).fill(0)
        while (s.phase === 'play') {
          const inputs = s.players.slice(0, humans).map((p, i) => drive(s, p, i, ms / 1000, waits))
          stepParty(s, inputs, dt)
          assert.ok(cue(s, 0, true).length <= 38)
        }
        const label = [id, humans, extra, ms, scores(s)].join(' ')
        assert.ok(scores(s).every(score => score > 0), label)
        assert.ok(s.lit[s.round], label)
        assert.equal(s.fuel, 0)
        assert.equal(s.players[0].guard, true)
        assert.equal(s.players[0].hits, 3)
        if (humans === 1 && s.winners.includes(0)) wins++
        const idle = game(id, humans, seed, extra)
        advance(idle, 840)
        assert.ok(scores(idle).slice(0, humans).every(n => n === 0), label)
        assert.ok(!idle.lit[idle.round], label + ' idle ' + scores(idle))
      }
    }
  }
  assert.ok(wins, id + ' should be winnable by a solo pilot following the prompts')
}
console.log('Rescue passed scoring, locks, fuel, bot fill, odd crews and 200–350 ms reactions')
