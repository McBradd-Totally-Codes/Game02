import assert from 'node:assert/strict'
import { operator, swapOperator, raceScores, replayPrivate, random } from '../site/challenges/orchard.js'

function race(finishes, scores) {
  const players = finishes.map((finish, i) => ({ finish, badge: i === 0, score: 99 }))
  assert.equal(raceScores(players), scores.includes(6))
  assert.deepEqual(players, finishes.map((finish, i) => ({ finish, badge: i === 0, score: scores[i] })))
}
race([null, null, null, null], [0, 0, 0, 0])
race([23, 24, 47, 48, 792, 840], [6, 5, 5, 5, 5, 5])
race([48, null, 47, 24], [5, 0, 6, 6])
race([0, -1, 841, 2.5, 1, 1, 22, null], [0, 0, 0, 0, 6, 6, 6, 0])
race([null, 840, 840, 839], [0, 5, 5, 6])

const jobs = ['draft', 'fanfold']
for (let humans = 1; humans <= 8; humans++) {
  for (const pairs of [false, true]) {
    const n = Math.max(4, humans + (pairs ? humans % 2 : 0))
    const s = { seed: 1808, humans, players: Array.from({ length: n }, () => ({})),
      bellowsCount: 3, pursuitCount: 7, phase: 'brief' }
    const copy = { seed: s.seed }
    const starts = jobs.map(() => Math.floor(random(copy) * n))
    // Vary the order of actual setups and repeat through a full rotation.
    for (let round = 0; round <= n; round++) {
      for (const j of round % 2 ? [1, 0] : [0, 1]) {
        s.id = jobs[j]
        s.event = { tick: 0 }
        const seat = operator(s)
        assert.equal(seat, (starts[j] + round) % n)
        assert.equal(s.event.solo, seat)
        assert.equal(s.event.swapped, false)
        assert.equal(s[s.id + 'Count'], round + 1)
        assert.equal(swapOperator(s, s.id, assert.fail), s)
      }
    }
    assert.equal(s.seed, copy.seed)
    assert.equal(s.bellowsCount, 3)
    assert.equal(s.pursuitCount, 7)
  }
}

for (const id of jobs) {
  const s = { id, seed: 1811, humans: 1, practice: true, phase: 'ready',
    players: [{}, {}, {}, {}], event: { tick: 0, course: [2, 9] } }
  assert.equal(operator(s, assert.fail), 0)
  const ready = structuredClone(s)
  let resets = 0
  for (const expected of [1, 0]) {
    assert.equal(swapOperator(s, id, state => {
      assert.equal(state, s)
      assert.equal(state.event.solo, expected)
      assert.equal(state.event.swapped, expected === 1)
      resets++
    }), s)
  }
  assert.equal(resets, 2)
  assert.deepEqual(s, ready)
  for (const patch of [{ humans: 2 }, { practice: false }, { phase: 'play' }, { phase: 'brief' },
    { id: 'nectar' }, { event: { tick: 1 } }, { phase: 'final' }, { event: null }]) {
    const blocked = { ...s, ...patch }
    const original = structuredClone(blocked)
    assert.equal(swapOperator(blocked, id, assert.fail), blocked)
    assert.deepEqual(blocked, original)
  }
}

// Probe the existing replay helper via the prototype import. This uses a
// toy instrument to isolate timeline behavior from a particular game.
function replay(responseTick, delay) {
  const e = { tick: 0, private: {} }
  const p = { tick: 0, tool: { taps: 0, distance: 0 } }
  function advance(id, course, pilot, input, step) {
    assert.equal(pilot.tick + 1, step)
    pilot.tick = step
    pilot.tool.distance += input.x
    if (input.action) {
      pilot.tool.taps++
      pilot.tool.press = step
    }
  }
  for (e.tick = 1; e.tick <= 840; e.tick++) {
    const edges = []
    if (e.tick === responseTick + delay + 1) {
      const tap = { seq: 1, x: 1, z: 0, action: true, response: responseTick / 60 }
      edges.push(tap, tap, { ...tap, seq: 2, x: 0, action: false })
    }
    replayPrivate('branchline', e, p, 0, { edges }, advance)
  }
  return p
}
for (const tick of [0, 257, 743, 791]) {
  const expected = { tick: 792, tool: { taps: 1, distance: 1, press: tick + 1 } }
  for (const delay of [0, 42, 48]) assert.deepEqual(replay(tick, delay), expected)
  assert.deepEqual(replay(tick, 49), { tick: 792, tool: { taps: 0, distance: 0 } })
}

console.log('Orchard helpers passed. Finish bands, job rotations at 1–8 humans with both fills, solo swaps, replay boundary probes.')
