import { readyCrew } from './ready-crew.mjs'
import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { modes, settle } from '../site/circuit.js'
import { createParty, createPractice, stepParty } from '../site/game.js'

const tick = 1 / 60
const dew = games.findIndex(g => g.id === 'dewdrop')
assert.ok(dew >= 0)

// Skip travel and start the real host simulation just before the horn.
function start(mode, humans = 4, final = false) {
  const s = mode ? createParty(humans === 1, [], mode, humans) : createPractice('dewdrop', humans)
  if (mode) {
    if (final) s.leg = s.lineup.length - 1
    const index = s.lineup.indexOf(dew)
    if (index >= 0) s.lineup[index] = s.lineup[s.leg]
    s.round = s.lineup[s.leg] = dew
    s.board.stage = 'land'
    s.remaining = 0
    stepParty(s, [], tick)
    readyCrew(s)
  }
  assert.equal(s.id, 'dewdrop')
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  s.remaining = tick
  return s
}

function finish(s, scores, inputs = []) {
  const before = s.players.map(p => p.credits)
  s.players.forEach((p, i) => { p.score = scores[i] })
  stepParty(s, inputs, tick)
  assert.equal(s.phase, s.leg === s.lineup.length - 1 ? 'final' : 'break')
  if (!s.practice) assert.deepEqual(s.players.map((p, i) => p.credits - before[i]), s.circuit.round)
}

for (const mode of Object.keys(modes)) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = start(mode, humans)
    const scores = [12, 12, 1, 0, 7, 4, 2, 3].slice(0, s.players.length)
    finish(s, scores)
    assert.deepEqual(s.circuit.round, scores)
    assert.deepEqual(s.winners, [0, 1])
    assert.deepEqual(s.players.map(p => p.wins), scores.map(n => Number(n === 12)))
    assert.deepEqual(s.players.map(p => p.bonus), scores.map(n => Number(n === 12)))
    assert.deepEqual(s.players.map(p => p.points), scores.map(n => scores.filter(m => m < n).length))
    assert.equal(s.fuel, 2)
  }

  const blank = start(mode)
  blank.circuit.bank = 9
  finish(blank, [0, 0, 0, 0])
  assert.deepEqual(blank.circuit.round, [0, 0, 0, 0])
  assert.deepEqual(blank.winners, [])
  assert.equal(blank.circuit.bank, 9)
  assert.ok(blank.players.every(p => !p.wins && !p.bonus && !p.points))

  // The same pilot takes home one credit in first place and in last.
  for (const [scores, bonus] of [[[1, 0, 0, 0], 1], [[1, 2, 3, 4], 0]]) {
    const round = start(mode)
    finish(round, scores)
    assert.equal(round.circuit.round[0], 1)
    assert.equal(round.players[0].bonus, bonus)
  }

  // The pot splits between top scorers. Side and duel rewards stack separately.
  const split = start(mode)
  Object.assign(split.circuit, { bank: 13, sides: [1, 1, 0, 0], duel: [1, 2] })
  finish(split, [4, 0, 4, 3])
  const stake = mode === 'flash' ? 10 : 5
  assert.deepEqual(split.circuit.round, [10, -stake, 13 + stake, 6])
  assert.equal(split.circuit.bank, 1)
  assert.equal(split.circuit.sideWin, 0)
  assert.equal(split.circuit.stake, stake)
  assert.equal(split.fuel, 11 >= split.targets[dew] ? 2 : 0)

  // Equalize all award categories after the last win. Credits decide VIP.
  const last = start(mode, 4, true)
  last.players.forEach((p, i) => Object.assign(p, { miles: 1, wins: Number(i !== 0), credits: i === 3 ? 5 : 0 }))
  finish(last, [4, 1, 3, 0])
  assert.deepEqual(last.circuit.round, [4, 1, 3, 0])
  assert.deepEqual(last.winners, mode === 'pairs' ? [2, 3] : [3])
}

// Same four-drop load. Only the pilot crossing home at the horn gets paid.
for (const mode of ['orbit', undefined]) {
  const s = start(mode)
  s.targets[dew] = 10
  for (const p of s.players.slice(0, 2)) Object.assign(p, { diving: true, load: 4, x: s.event.home + .01 })
  finish(s, [0, 2, 3, 0], [{ x: -1, z: 0 }])
  assert.deepEqual(s.players.map(p => p.score), [4, 2, 3, 0])
  assert.deepEqual(s.players.map(p => p.lost), [0, 4, 0, 0])
  assert.deepEqual(s.winners, [0])
  assert.equal(s.fuel, 0)
  if (mode) assert.deepEqual(s.circuit.round, [4, 2, 3, 0])
  else {
    assert.equal(s.circuit, undefined)
    assert.ok(s.players.every(p => p.credits === undefined && !p.points && !p.bonus && !p.wins))
  }
}

// Every other game keeps the standard placement credits, including a zero round.
for (const { id } of games) {
  if (id === 'dewdrop') continue
  const s = createParty(false, [], 'orbit', 4)
  s.id = id
  settle(s, false)
  assert.deepEqual(s.circuit.round, [2, 2, 2, 2], id)
  s.players.forEach((p, i) => { p.score = i })
  settle(s, false)
  assert.deepEqual(s.circuit.round, [2, 3, 5, 10], id)
}
console.log('Dew Divers passed credits in all tours for 1–8 humans, final VIP, horn losses and Practice isolation')
