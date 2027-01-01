import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { extraGames, setupExtra } from '../site/extras.js'

const tick = 1 / 60
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
const nearest = (p, list) => list.reduce((a, b) => distance(p, a) < distance(p, b) ? a : b)
const tap = { action: true }
const symbol = bit => bit ? { alt: true } : tap

function game(id, humans = 4, seed = 3585 + humans) {
  const s = createPractice(id, humans)
  s.seed = seed
  setupExtra(s)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  assert.equal(s.remaining, 14)
  return s
}

function advance(s, frames, inputs = []) {
  for (let frame = 0; frame < frames; frame++) stepParty(s, inputs, tick)
}

for (const id of ['shelter', 'meteors']) {
  const s = game(id)
  const [inside, outside, dash] = s.players
  Object.assign(inside, s.zones[0])
  const open = [{ x: 0, z: 0 }, { x: 0, z: 5 }, { x: 5, z: 0 }].find(p =>
    s.zones.every(zone => distance(p, zone) > zone.r))
  Object.assign(outside, open)
  const start = { ...dash }
  advance(s, 1, [{}, {}, { x: 1, action: true }])
  assert.ok(dash.dash && dash.cooldown && dash.x - start.x > .15)
  const frames = id === 'shelter' ? 120 : 84
  advance(s, frames - 19)
  assert.equal(inside.score + outside.score, 0, 'no points before impact')
  advance(s, 2)
  assert.ok(s.flash > 0)
  assert.equal(inside.score, Number(id === 'shelter'))
  assert.equal(outside.score, Number(id === 'meteors'))
  advance(s, 16)
  assert.equal(s.wave, 1)
  assert.equal(inside.score + outside.score, 1, 'one award per wave')
}

{
  const s = game('relay')
  const [a, b] = s.players
  Object.assign(a, s.docks[0])
  advance(s, 1, [tap])
  assert.equal(a.carry, false)
  Object.assign(a, s.cells[1])
  Object.assign(b, s.cells[1])
  advance(s, 1, [tap, tap])
  assert.ok(a.carry && b.carry, 'same pickup can serve two pilots')
  advance(s, 12, [tap])
  assert.equal(a.score, 0)
  Object.assign(a, s.docks[2])
  advance(s, 15, [tap])
  assert.equal(a.score, 1)
  assert.ok(!a.carry && b.carry)
}

{
  const s = game('echo')
  const p = s.players[0]
  s.code = [1, 1, 0]
  advance(s, 70, [symbol(1)])
  assert.equal(p.next, 0)
  advance(s, 15)
  advance(s, 1, [{ action: true, alt: true }])
  assert.equal(p.next, 0)
  advance(s, 2, [symbol(1)])
  advance(s, 1, [symbol(1)])
  assert.deepEqual(p.answers, [true, true, false])
  assert.equal(p.score, 2)
  advance(s, 150, [tap])
  assert.ok(s.showing && s.code.length === 4)
  assert.deepEqual(p.answers, [])
}

{
  const s = game('precision')
  advance(s, 1, [tap])
  assert.equal(s.players[0].score, 0)
  const missed = s.players[0].lock
  advance(s, 10, [tap])
  assert.equal(s.players[0].lock, missed)
  while (s.needle < s.bull - .1) advance(s, 1)
  advance(s, 1, [{}, tap])
  assert.equal(s.players[1].score, 1)
  advance(s, 7)
  advance(s, 1, [{}, {}, tap])
  assert.equal(s.players[2].score, 2)
  assert.deepEqual(s.players.slice(0, 3).map(p => p.lockPoints), [0, 1, 2])
}

{
  const s = game('turf')
  const [a, b] = s.players
  const center = s.pads[12]
  Object.assign(a, { x: -.3, z: 0 })
  Object.assign(b, { x: .3, z: 0 })
  advance(s, 1)
  assert.equal(center.owner, -1, 'equal distance grants no seat advantage')
  b.x = 4
  advance(s, 1)
  assert.equal(center.owner, 0)
  a.x = 0
  advance(s, 1, [tap])
  assert.equal(s.pads.filter(pad => pad.owner === 0).length, 9)
  advance(s, 116)
  assert.equal(a.score, 0)
  advance(s, 1)
  assert.equal(a.score, 9)
  assert.ok(!a.pulse && a.cooldown)
  b.x = 1.65
  advance(s, 1, [{}, tap])
  assert.equal(s.pads[13].owner, 1)
  assert.equal(center.owner, 0)
}

const landingSites = Array.from({ length: 121 }, (_, i) => ({ x: i % 11 - 5, z: Math.floor(i / 11) - 5 }))
  .filter(site => Math.hypot(site.x, site.z) < 5.5)

function drive(s, p, seat, frame) {
  const angle = (seat + .5) * Math.PI * 2 / s.players.length
  let goal, action = false
  switch (s.id) {
    case 'shelter':
      goal = nearest(p, s.zones)
      break
    case 'meteors': {
      if (s.zones.every(zone => distance(p, zone) > zone.r)) return {}
      goal = nearest(p, landingSites.filter(site => s.zones.every(zone => distance(site, zone) > zone.r + .25)))
      break
    }
    case 'relay':
      goal = nearest(p, p.carry ? s.docks : s.cells)
      action = distance(p, goal) < .95
      break
    case 'turf': {
      const theta = angle + frame / 52
      goal = { x: 3.3 * Math.cos(theta), z: 3.3 * Math.sin(theta) }
      action = !p.cooldown
      break
    }
    case 'echo':
      return !s.showing && frame % 18 === 0 ? symbol(s.code[p.next]) : {}
    case 'precision':
      return Math.abs(s.needle - s.bull) < .015 ? tap : {}
  }
  const scale = Math.max(.1, distance(p, goal))
  return { x: (goal.x - p.x) / scale, z: (goal.z - p.z) / scale, action }
}

assert.equal(extraGames.length, 6)
for (const { id } of extraGames) {
  const expected = { shelter: 7, meteors: 10, precision: 20, echo: 12 }[id]
  for (let humans = 1; humans <= 8; humans++) {
    const s = game(id, humans)
    for (let frame = 0; frame < 840; frame++) {
      const inputs = s.players.slice(0, humans).map((p, seat) => drive(s, p, seat, frame))
      stepParty(s, inputs, tick)
      for (const p of s.players) assert.ok(Math.hypot(p.x, p.z) <= 5.501)
    }
    const label = id + ' with ' + humans + ' humans, scores ' + s.players.map(p => p.score)
    assert.equal(s.phase, 'final', label)
    assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score > 0), label)
    if (expected) assert.ok(s.players.slice(0, humans).every(p => p.score === expected), label)
    assert.ok(s.lit[s.round], label)
    assert.equal(s.fuel, 0, 'practice does not award mission fuel')
  }

  // Bot fill should rarely carry an idle solo pilot to the team target.
  let idleWins = 0
  for (let sample = 1; sample <= 12; sample++) {
    const s = game(id, 1, 48277 + 67361 * sample)
    advance(s, 840)
    if (s.lit[s.round]) idleWins++
  }
  assert.ok(idleWins <= 3, id + ' reached the target in ' + idleWins + '/12 idle games')
}
console.log('Six new games passed mechanics and 14-second scoring checks for 1–8 humans')
