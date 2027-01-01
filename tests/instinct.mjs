import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { cue, games, setup, step } from '../site/challenges/instinct.js'

const dt = 1 / 60
const tap = { action: true }, roast = { alt: true }
const scores = s => s.players.map(p => p.score)

function practice(id, humans = 4, seed = 7, pairs = false) {
  const s = createPractice(id, humans)
  if (pairs && humans > 4 && humans % 2) s.players.push(structuredClone(s.players[0]))
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.remaining, 14)
  assert.ok(s.players.every(p => p.score === 0))
  return s
}

function advance(s, frames, actions = []) {
  for (let i = 0; i < frames; i++) stepParty(s, actions, dt)
}

{
  const s = practice('customs')
  const e = s.event
  assert.deepEqual(e.burrows.map(q => [q.boots, q.wings]), [[2, true], [4, true], [2, false], [4, false]])
  advance(s, 60, [tap])
  const counts = [0, 0, 0, 0]
  for (let wave = 0; wave < 12; wave++) {
    assert.equal(e.wave, wave)
    const sign = e.burrows[e.critter]
    counts[e.critter]++
    assert.ok(s.players.every(p => p.sent === -1))
    assert.ok(cue(s, 0, false).includes(sign.wings ? 'Wings' : 'Bare'))
    const x = Math.sign(sign.x), z = Math.sign(sign.z)
    const match = { x, z, action: true }
    // Switch one axis at a time, release both, then tap. Player 2 has
    // the boots right but misses the wings, and cannot immediately retry.
    advance(s, 1, [{ x }, { ...match, z: -z }])
    advance(s, 1, [{ z }, match])
    advance(s, 57, [tap, match])
    assert.equal(s.players[0].sent, e.critter)
    assert.equal(s.players[1].sent, e.critter ^ 2)
    advance(s, 1, [{}, {}, match])
    assert.deepEqual(scores(s), [wave + 1, 0, wave + 1, 0], 'a last-frame tap sorts the visible hatchling')
  }
  assert.equal(e.phase, 'reveal')
  assert.deepEqual(counts, [3, 3, 3, 3])
  advance(s, 60, [tap, tap, tap, tap])
  assert.deepEqual(s.winners, [0, 2])
}

{
  const s = practice('nap', 8)
  const e = s.event
  const marks = [
    [5.8, 10.8], [5.25, 10.5], [4.4, 10], [3.8, 10],
    [3.75, 10], [5], [], [5, 10, 11]
  ].map(row => row.map(t => Math.round(t * 60)))
  advance(s, 120, [tap, tap])
  assert.equal(e.phase, 'play')
  assert.equal(cue(s, 0, true), 'P1 Count 3 s · P2 Count 3 s')
  for (let frame = 121; frame < 780; frame++) {
    advance(s, 1, marks.map(list => ({ action: list.includes(frame) })))
    assert.ok(s.players.every(p => p.score === 0 && !p.shield && !p.stun && !p.lengths))
    assert.ok(!s.lit[s.round])
    if (frame === 330) assert.equal(cue(s, 0, true), 'P1 Count 3 s · P2 Count 5 s')
  }
  assert.equal(cue(s, 0, false), 'Marked')
  assert.equal(cue(s, 6, false), 'Count 3 s')
  advance(s, 1, Array(8).fill(tap))
  assert.equal(e.phase, 'reveal')
  assert.deepEqual(scores(s), [4, 6, 4, 2, 0, 3, 0, 6])
  assert.equal(s.players[5].taps, 1, 'the cutoff cannot add a mark')
  assert.equal(s.players[7].taps, 2)
  assert.deepEqual(s.players[0].lengths.map(t => t.toFixed(2)), ['3.80', '5.00'])
  advance(s, 60)
  assert.deepEqual(s.winners, [1, 7])
  assert.ok(practice('nap').players.every(p => !p.taps && !p.lengths))
}

{
  const s = practice('shutter')
  const e = s.event
  const [early, decoy, perfect, miss] = s.players
  advance(s, 90, [tap])
  assert.equal(e.wave, 0)
  for (let wave = 0; wave < 5; wave++) {
    assert.ok(e.sparkle && e.subject !== e.previous)
    assert.ok(s.players.every(p => !p.photo))
    const subject = e.subject
    const focus = (p, i) => {
      p.x = e.bugs[i].x
      p.z = e.bugs[i].z
    }
    focus(early, subject)
    advance(s, 1)
    const spread = e.bugs[subject].spread
    advance(s, 1, [tap, {}, {}, tap])
    assert.equal(early.photo.points, 1, 'closed wings')
    assert.equal(early.photo.spread, spread, 'capture the exact pose in the viewfinder')
    assert.equal(miss.photo.bug, -1)
    advance(s, 91)
    assert.ok(!e.sparkle && e.bugs.every(bug => bug.open))
    focus(decoy, (subject + 1) % 3)
    focus(perfect, subject)
    advance(s, 1)
    advance(s, 1, [tap, tap, tap, tap])
    assert.ok(decoy.photo.open && decoy.photo.points === 0)
    assert.ok(perfect.photo.open && perfect.photo.points === 2)
    assert.equal(early.photo.points, 1, 'one shot per wave')
    advance(s, 49)
    assert.deepEqual(scores(s), [wave + 1, 0, 2 * (wave + 1), 0])
  }
  advance(s, 30)
  assert.deepEqual(s.winners, [2])
  const last = practice('shutter')
  advance(last, 233)
  Object.assign(last.players[0], { near: last.event.subject })
  advance(last, 1, [tap])
  assert.equal(last.players[0].score, 1)
  assert.equal(last.players[0].photo, null)
}

{
  const s = practice('kernels')
  const e = s.event
  const both = { action: true, alt: true }
  advance(s, 1, [tap, roast, both])
  assert.deepEqual(s.players.map(p => p.choice), [0, 1, -1, -1])
  assert.equal(e.safe, 4)
  assert.equal(e.next, 4)
  advance(s, 88, [roast, tap, roast])
  assert.equal(e.next, 3)
  assert.equal(e.draw, -1)
  assert.deepEqual(scores(s), [0, 0, 0, 0])
  advance(s, 1)
  const payout = e.draw < e.safe ? 3 : 0
  assert.deepEqual(scores(s), [1, payout, payout, 0])
  advance(s, 30, [roast])
  assert.ok(s.players.every(p => p.choice === -1), 'no stale reveal votes')
  for (const [vote, expected] of [[roast, 2], [roast, 1], [roast, 1], [tap, 2], [tap, 3], [tap, 4]]) {
    advance(s, 90, Array(4).fill(vote))
    assert.equal(e.next, expected)
    assert.ok(e.draw >= 0 && e.draw < 6)
    advance(s, 30)
  }
  assert.equal(s.phase, 'final')
  // Enumerate all six outcomes of a single common draw at each mix.
  for (let safe = 1; safe <= 5; safe++) {
    let total = 0
    for (let draw = 0; draw < 6; draw++) {
      const round = practice('kernels')
      round.event.safe = safe
      round.remaining = 12.5
      let draws = 0
      step(round, [tap, roast, roast], dt, () => { draws++; return (draw + .5) / 6 })
      assert.equal(draws, 1)
      const win = draw < safe ? 3 : 0
      assert.deepEqual(scores(round), [1, win, win, 0])
      total += win
    }
    assert.equal(total, 3 * safe)
  }
  const cool = practice('kernels')
  advance(cool, 240, Array(4).fill(tap))
  assert.equal(cool.event.safe, 5)
}

// Simulate delayed observations and controls. Discard expired button
// presses, as the host does, and only send a single pulse per decision.
function command(s, p, frame, keyboard) {
  const e = s.event
  if (e.phase !== 'play') return {}
  if (s.id === 'customs') {
    const { x, z } = e.burrows[e.critter]
    return { x: Math.sign(x), z: Math.sign(z), action: e.age > .25 }
  }
  if (s.id === 'nap') return { action: frame === 300 || frame === 600 }
  if (s.id === 'kernels') return { action: e.age > .3 }
  // Follow the shape marked by the last sparkle, not the nearest decoy.
  const bug = e.bugs[e.subject]
  const steer = d => keyboard ? Math.abs(d) > .7 ? Math.sign(d) : 0 : Math.max(-1, Math.min(1, d))
  return { x: steer(bug.x - p.x), z: steer(bug.z - p.z), action: p.near === e.subject && bug.open }
}

function trial(id, humans, delay, pairs = false) {
  const seed = Math.imul(2654435769, humans * 73 + delay) >>> 0
  const s = practice(id, humans, seed, pairs)
  const locals = s.players.slice(0, humans)
  const queues = locals.map(() => [])
  const sent = []
  const persistent = { points: 3, gear: ['guard'], guard: true, node: 9, credits: 8, cores: 2, hits: 6, wins: 1 }
  s.players.forEach(p => Object.assign(p, structuredClone(persistent)))
  setup(s)
  for (let frame = 1; frame <= 840; frame++) {
    assert.equal(s.phase, 'play')
    const e = s.event
    const inputs = delay ? locals.map((p, i) => {
      const move = command(s, p, frame, i % 2 === 1)
      queues[i].push({ ...move, wave: e.wave })
      if (frame <= delay) return {}
      const next = queues[i].shift()
      if (next.wave !== e.wave) return {}
      if (next.action && id !== 'nap') {
        next.action = sent[i] !== e.wave
        sent[i] = e.wave
      }
      return next
    }) : []
    if (frame % 30 === 0) assert.ok(cue(s, humans === 2 ? 0 : humans - 1, humans === 2))
    stepParty(s, inputs, dt)
  }
  const info = [id, humans, delay, pairs, scores(s)].join(' / ')
  assert.equal(s.phase, 'final')
  assert.equal(s.fuel, 0)
  assert.equal(s.lit[s.round], scores(s).reduce((a, b) => a + b, 0) >= s.targets[s.round])
  assert.ok(locals.every(p => delay ? p.score > 0 : p.score === 0), info)
  if (delay && humans >= 4) assert.ok(s.lit[s.round], info)
  if (!delay && s.players.length === humans) assert.deepEqual(s.winners, [])
  assert.ok(s.winners.every(i => s.players[i].score > 0))
  for (const p of s.players) {
    assert.ok(Number.isInteger(p.score) && p.score >= 0)
    for (const [key, value] of Object.entries(persistent)) assert.deepEqual(p[key], value)
  }
  return s.lit[s.round]
}

for (const { id, targets } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = practice(id, humans)
    s.practice = false
    s.players[0].score = targets[humans - 1] - 1
    advance(s, 1)
    assert.equal(s.fuel, 0)
    s.players[0].score++
    advance(s, 2)
    assert.equal(s.fuel, 2, 'award fuel only once at the threshold')
    trial(id, humans, 0)
    const progress = [12, 15, 18, 21].map(delay => trial(id, humans, delay))
    assert.ok(progress.some(Boolean), id + ' unreachable target with ' + humans)
    if (humans === 5 || humans === 7) trial(id, humans, 21, true)
  }
}
console.log('Instinct passed for 1–8 humans, shared controls, idle crews, Wingmates and 200–350 ms delays')
