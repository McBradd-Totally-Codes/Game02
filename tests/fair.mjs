import assert from 'node:assert/strict'
import { random, operator, swapOperator, raceScores, replayPrivate } from '../site/challenges/fair.js'

// The first occupied band is fixed to the race clock, even across 23/24.
for (const [times, scores] of [
  [[null, null], [0, 0]],
  [[24, 23, 47, null], [5, 6, 5, 0]],
  [[47, 24, 48, 792], [6, 6, 5, 5]]
]) {
  const pilots = times.map(finish => ({ finish, score: 99 }))
  assert.equal(raceScores(pilots), scores.includes(6))
  assert.deepEqual(pilots.map(p => p.score), scores)
}

for (let humans = 1; humans <= 8; humans++) {
  for (const seats of [Math.max(4, humans), Math.max(4, humans + humans % 2)]) {
    const s = { id: 'silkrun', humans, seed: 2012, draftCount: 9, fanfoldCount: 3,
      players: Array.from({ length: seats }, () => ({})), phase: 'brief' }
    const copy = { seed: s.seed }
    const first = Math.floor(random(copy) * seats)
    for (let leg = 0; leg <= seats; leg++) {
      s.event = { tick: 0 }
      assert.equal(operator(s), (first + leg) % seats)
      assert.equal(s.event.solo, (first + leg) % seats)
      assert.equal(s.event.swapped, false)
      assert.equal(swapOperator(s, s.id, assert.fail), s)
    }
    assert.equal(s.seed, copy.seed)
    assert.equal(s.silkrunCount, seats + 1)
    assert.deepEqual([s.draftCount, s.fanfoldCount], [9, 3])
  }
}

const ready = { id: 'silkrun', phase: 'ready', practice: true, humans: 1,
  seed: 2012, players: [{}, {}, {}, {}], event: { tick: 0, course: [3, 5] } }
assert.equal(operator(ready, assert.fail), 0)
const original = structuredClone(ready)
const assignments = []
for (let n = 0; n < 2; n++) {
  assert.equal(swapOperator(ready, ready.id, s => {
    assert.equal(s, ready)
    assignments.push([s.event.solo, s.event.swapped])
  }), ready)
}
assert.deepEqual(assignments, [[1, true], [0, false]])
assert.deepEqual(ready, original)
for (const patch of [{ id: 'canopy' }, { id: 'draft' }, { phase: 'play' },
  { phase: 'brief' }, { humans: 2 }, { practice: false }, { event: null }, { event: { tick: 1 } }]) {
  const s = { ...structuredClone(ready), ...patch }
  const before = structuredClone(s)
  for (const id of [s.id, 'silkrun', 'fanfold']) assert.equal(swapOperator(s, id, assert.fail), s)
  assert.deepEqual(s, before)
}

// Probe replay in isolation. A tap uses its own direction, a release in the
// same frame changes the next step, and a late earlier edge revises the pose.
function run(displayed, delay, reorder = false) {
  const e = { tick: 0, private: {} }
  const p = { tick: 0, aim: { offset: 0 }, shots: [] }
  const at = displayed + 1
  const tap = { seq: 2, response: displayed / 60, action: true, x: 1 }
  const release = { ...tap, seq: 3, action: false, x: 0 }
  const steer = { seq: 1, response: (displayed - 2) / 60, x: -1 }
  function advance(id, course, pilot, input, tick) {
    assert.equal(++pilot.tick, tick)
    pilot.aim.offset += input.x
    if (input.action) pilot.shots.push([tick, pilot.aim.offset])
  }
  for (e.tick = 1; e.tick <= 840; e.tick++) {
    const edges = e.tick === at + delay ? [release, tap, tap] : []
    if (reorder && e.tick === at + delay + 4) edges.push(steer)
    replayPrivate(displayed < 720 ? 'postmark' : 'guyline', e, p, 0, { edges }, advance)
  }
  return p
}
for (const u of [0, 719, 791]) {
  for (const lag of [0, 42, 48]) {
    assert.deepEqual(run(u, lag), { tick: 792, aim: { offset: 1 }, shots: [[u + 1, 1]] })
  }
  assert.deepEqual(run(u, 49), { tick: 792, aim: { offset: 0 }, shots: [] })
}
assert.deepEqual(run(719, 42, true), { tick: 792, aim: { offset: -1 }, shots: [[720, -1]] })
console.log('Fair helper checks passed for bands, both seat fills, role swaps and private replay.')
