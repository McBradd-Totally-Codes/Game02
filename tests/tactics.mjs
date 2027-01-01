import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { cue, games, setup } from '../site/challenges/tactics.js'

const tap = { action: true }, alt = { alt: true }
const left = { x: -1 }, right = { x: 1 }

function practice(id, humans = 4, seed = 17482, wingmate = false) {
  const s = createPractice(id, humans)
  if (wingmate) s.players.push(structuredClone(s.players[0]))
  for (const p of s.players) Object.assign(p, { guard: true, credits: 23, gear: ['twin'] })
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  assert.equal(s.remaining, 14)
  return s
}

function advance(s, frames, inputs = []) {
  for (let j = 0; j < frames; j++) stepParty(s, inputs, 1 / 60)
}

function visible(s) {
  const { private: secret, ...event } = s.event
  const { seed, ...state } = s
  return structuredClone({ ...state, event })
}

{
  const s = practice('fault')
  const [a, b, c, d] = s.players, e = s.event
  assert.deepEqual([e.row, e.col, e.fault], [-1, -1, -1])
  Object.assign(a, e.scanners[0])
  advance(s, 1, [{}, {}, tap])
  assert.ok(a.scanned && e.row >= 0 && e.col === -1)
  assert.ok(e.locked[2], 'a probe between batteries spends the attempt')
  Object.assign(d, e.scanners[1])
  advance(s, 1)
  const cell = e.row * 2 + e.col
  for (const p of [a, b, c]) Object.assign(p, e.cells[cell])
  Object.assign(d, e.cells[cell ^ 1])
  advance(s, 1)
  assert.equal(cue(s, 0, false), 'Probe!')
  advance(s, 1, [tap, {}, tap, tap])
  advance(s, 175, [right, {}, tap, tap])
  assert.notEqual(a.near, cell, 'the pilot can move away after probing')
  assert.ok(s.players.every(p => p.score === 0))
  assert.equal(e.fault, -1)
  assert.deepEqual(e.shown, [-1, -1, -1, -1])
  advance(s, 1, [tap, tap, tap, tap])
  assert.equal(e.fault, cell)
  assert.deepEqual(e.awards, [3, 2, 0, 0], 'scan bonus, closing tick, empty probe and wrong cell')
  advance(s, 30, [tap, tap, tap, tap])
  assert.equal(s.event.wave, 1)
  assert.ok(!s.event.locked.some(Boolean))
  advance(s, 119)
  assert.deepEqual([s.event.row, s.event.col], [-1, -1])
  advance(s, 1)
  assert.ok(s.event.row >= 0 && s.event.col >= 0, 'idle scanners reveal at two seconds')
}

for (const id of ['auction', 'spore']) {
  const s = practice(id), other = structuredClone(s)
  advance(s, 1, [tap, alt, { action: true, alt: true }])
  advance(other, 1, [alt, tap, { action: true, alt: true }])
  assert.deepEqual(s.event.locked, [true, true, false, false])
  assert.deepEqual(visible(s), visible(other), 'same public state for opposite sealed choices')
  assert.equal(cue(s, 0, true), 'P1 Locked · P2 Locked')
  assert.equal(cue(visible(s), 1, false), 'Locked')
  advance(s, 145, [alt, tap])
  assert.ok(s.players.every(p => p.score === 0))
  advance(s, 1, [alt, tap, tap, tap])
  assert.deepEqual(s.event.shown, [0, 1, 0, 0], 'first decision is final, closing tick accepted')
  advance(s, 63, [tap, alt, tap, alt])
  assert.equal(s.event.wave, 1)
  assert.ok(!s.event.locked.some(Boolean), 'reveal cannot preload a choice')
}

{
  const s = practice('auction')
  const lots = s.event.lots.slice()
  assert.deepEqual([...lots].sort(), [2, 3, 4, 5])
  advance(s, 146, [tap, tap, alt])
  assert.ok(s.players.every(p => p.tickets === 2))
  advance(s, 1)
  const share = Math.floor(lots[0] / 2)
  assert.deepEqual(s.event.awards, [share, share, 0, 0])
  advance(s, 63)
  advance(s, 147, [tap, tap, tap, tap])
  assert.deepEqual(s.event.awards, [1, 1, 1, 1])
  advance(s, 63)
  advance(s, 1, [tap, tap, tap])
  assert.deepEqual(s.event.locked, [false, false, true, false], 'empty wallets cannot bid')
  advance(s, 146, [alt, alt, alt])
  assert.deepEqual(s.event.awards, [0, 0, lots[2], 0])
  advance(s, 63)
  advance(s, 210, [tap, alt, alt, tap])
  assert.deepEqual(s.event.lots, lots)
  assert.equal(s.players[3].score, 1 + lots[3])
  assert.deepEqual(s.players.map(p => p.tickets), [0, 0, 0, 0])
}

for (const n of [4, 5, 6, 7, 8]) {
  const s = practice('spore', n)
  let previous
  for (let k = 0; k < 4; k++) {
    const groups = s.event.beds
    assert.notDeepEqual(groups, previous)
    previous = groups
    assert.deepEqual(groups.flat().sort(), s.players.map((p, i) => i))
    assert.equal(groups.filter(g => g.length === 3).length, n % 2)
    const inputs = Array(n).fill(tap)
    const expected = Array(n).fill(k === 0 ? 2 : 0)
    for (const [a, b] of groups) {
      if (k === 1) { inputs[a] = alt; expected[a] = 3 }
      if (k === 2) inputs[a] = inputs[b] = alt
      if (k === 3) inputs[b] = {}
    }
    advance(s, 147, inputs)
    assert.deepEqual(s.event.awards, expected, 'all seed, sole picker, spoiled or absent')
    advance(s, 63)
  }
}

{
  const s = practice('burrow')
  advance(s, 40, [left, right, left, left])
  advance(s, 30, [{}, {}, {}, right])
  advance(s, 50)
  assert.ok(s.event.dived)
  const still = structuredClone(s)
  advance(s, 12, [right, {}, right])
  advance(s, 47, [left, {}, left])
  advance(still, 59)
  assert.deepEqual(visible(s), visible(still), 'a nudge changes no public field before the snap')
  assert.equal(cue(s, 0, true), cue(still, 0, true))
  advance(s, 1)
  assert.deepEqual(s.event.shown, [1, 2, 1, 1], 'only one nudge per drill')
  assert.deepEqual(s.event.awards, [0, 0, 0, 1], 'two drills yield only one catch')
  advance(still, 1)
  assert.deepEqual(still.event.awards, [1, 0, 1, 0], 'uncaught drills escape')
  advance(s, 30)
  assert.deepEqual(s.players.map(p => p.drill), [false, true, false, true])
  advance(s, 120)
  advance(s, 60, [left, right, left, right])
  assert.deepEqual(s.event.awards, [0, 0, 0, 0], 'idle drills cannot wake up underground')
}

{
  const s = practice('burrow')
  advance(s, 390, [right, right, right, right])
  assert.ok(s.players.every(p => !p.moved), 'a retained direction cannot arm the next wave')
  assert.deepEqual(s.players.map(p => p.score), [0, 1, 0, 1])
}

// Read only the shared clues. A held direction continues through the
// reaction delay between entering the correct cell and pressing Probe.
function play(s, delay) {
  let wave = -1, queues
  const drillTurns = s.players.map(() => 0)
  for (let frame = 0; frame < 840; frame++) {
    const e = s.event
    if (e.wave !== wave) {
      assert.equal(e.wave, ++wave)
      queues = s.players.map(() => [])
      if (s.id === 'burrow') {
        assert.equal(s.players.filter(p => p.drill).length, Math.ceil(s.players.length / 2))
        s.players.forEach((p, i) => { if (p.drill) drillTurns[i]++ })
      }
    }
    const inputs = s.players.slice(0, s.humans).map((p, i) => {
      let command = {}
      if (s.id === 'fault' && e.row >= 0 && e.col >= 0) {
        const index = e.row * 2 + e.col
        const { x, z } = e.cells[index]
        const d = Math.max(.3, Math.hypot(x - p.x, z - p.z))
        command = { x: (x - p.x) / d, z: (z - p.z) / d, action: p.near === index }
      } else if (s.id === 'burrow' && e.elapsed < .55) command = p.drill ? right : left
      else if (s.id === 'auction' && !e.elapsed) command = e.lot >= 4 ? tap : alt
      else if (s.id === 'spore' && !e.elapsed) command = tap
      queues[i].push(command)
      return queues[i].length > delay ? queues[i].shift() : {}
    })
    advance(s, 1, inputs)
    if (frame % 12 === 0) {
      const label = cue(s, s.humans - 1, s.humans === 2)
      assert.ok(label.length && label.length <= 30 && !label.includes('undefined'), label)
      if (s.humans === 2) assert.match(label, /^P1 .+ · P2 /)
    }
  }
  if (s.id === 'burrow') assert.ok(drillTurns.every(n => n === 2 || n === 3))
  assert.equal(s.phase, 'final')
  const scores = s.players.map(p => p.score)
  const best = Math.max(...scores)
  assert.ok(best > 0)
  assert.deepEqual(s.winners, scores.flatMap((score, i) => score === best ? [i] : []))
  assert.equal(s.lit[s.round], scores.reduce((a, b) => a + b) >= s.targets[s.round])
  assert.equal(s.fuel, 0)
  for (const p of s.players) {
    assert.ok(Number.isInteger(p.score) && p.score >= 0)
    assert.equal(p.guard, true)
    assert.equal(p.credits, 23)
    assert.deepEqual(p.gear, ['twin'])
    if (s.id === 'auction') assert.equal(p.tickets, 0)
  }
  if (s.id === 'fault') assert.ok(scores.slice(0, s.humans).every(value => value === 8))
  if (s.humans === scores.length) {
    if (s.id === 'spore') assert.ok(scores.every(value => value === 8))
    if (s.id === 'burrow') assert.deepEqual(scores, drillTurns)
    if (s.id === 'auction') assert.ok(scores.every(value => value === 2))
    assert.ok(s.lit[s.round])
  }
}

assert.deepEqual(games.map(g => g.id), ['fault', 'auction', 'spore', 'burrow'])
for (const { id, targets, rule } of games) {
  assert.equal(targets.length, 8)
  assert.ok(rule.length <= 175)
  for (let humans = 1; humans <= 8; humans++) {
    const threshold = practice(id, humans)
    threshold.practice = false
    threshold.players[0].score = targets[humans - 1] - 1
    advance(threshold, 1)
    assert.equal(threshold.fuel, 0)
    threshold.players[0].score++
    advance(threshold, 2)
    assert.equal(threshold.fuel, 2)
    const totals = Array(humans).fill(0)
    for (let run = 0; run < 8; run++) {
      const seed = 713 + 72967 * run
      const extra = (humans === 5 || humans === 7) && run >= 4
      const s = practice(id, humans, seed, extra)
      play(s, 12 + 3 * (run % 4))
      totals.forEach((value, i) => { totals[i] += s.players[i].score })
      const idle = practice(id, humans, seed, extra)
      assert.ok(idle.players.every(p => !p.score))
      advance(idle, 840)
      assert.ok(idle.players.slice(0, humans).every(p => !p.score))
      if (humans === idle.players.length) assert.ok(!idle.lit[idle.round])
    }
    assert.ok(totals.every(Boolean), id + ' crew of ' + humans + ' had a seat that never scored')
  }
}
console.log('Tactics passed 512 active and idle rounds, hidden decisions, 200–350 ms reactions, ties and fuel for 1–8 humans')
