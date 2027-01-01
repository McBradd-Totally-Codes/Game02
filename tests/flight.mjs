import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { cue, games, setup } from '../site/challenges/flight.js'

const dt = 1 / 60
const tap = { action: true }
const up = { z: -1 }

function game(id, humans = 4, seed = 100 + humans) {
  const s = createPractice(id, humans)
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  assert.equal(s.remaining, 14)
  return s
}

function advance(s, frames, inputs = []) {
  for (let i = 0; i < frames; i++) stepParty(s, inputs, dt)
}

{
  const s = game('drift')
  const p = s.players[0]
  advance(s, 24, [up])
  const entry = p.z
  advance(s, 5)
  assert.ok(p.z < entry && p.vz < -2, 'hovercraft coasts after release')
  assert.match(cue(s, 0, false), /Brake/)
  advance(s, 1, [tap])
  assert.ok(p.brake && p.charge > 0 && p.vz === 0)
  advance(s, 15, [up])
  assert.equal(p.score, 0, 'a partial refill is worth nothing')
  advance(s, 1, [up])
  assert.ok(p.score === 1 && p.next !== 0 && p.shield)
  advance(s, 60)
  assert.equal(p.score, 1, 'cannot farm an old pad')
  const overshoot = game('drift')
  advance(overshoot, 60, [up])
  advance(overshoot, 30, [tap])
  assert.equal(overshoot.players[0].score, 0, 'passing through without stopping earns nothing')
}

{
  const s = game('tether')
  const p = s.players[0]
  advance(s, 23, [up])
  assert.ok(Math.abs(p.z - s.event.pads[p.next].z) < .1)
  assert.equal(p.score, 0, 'the pilot cannot claim the ring')
  const trailing = p.orb.z
  advance(s, 12, [{ x: 1 }])
  assert.ok(p.orb.z < trailing && p.orb.x < p.x, 'satellite carries momentum through a turn')
  assert.ok(p.score === 1 && p.next !== 0 && p.shield)
}

{
  const s = game('slingshot')
  const [miss, edge, center] = s.players
  advance(s, 1, [tap])
  assert.equal(miss.shot.destination, -4.5)
  advance(s, 32, [tap])
  assert.ok(miss.shot && !miss.stun, 'cannot replace a parcel mid-flight')
  advance(s, 1)
  assert.ok(!miss.shot && miss.stun && !miss.score)
  advance(s, 19)
  advance(s, 1, [{}, tap])
  advance(s, 6)
  const aim = s.event.aim
  advance(s, 1, [{}, {}, tap])
  advance(s, 32)
  assert.equal(center.shot.destination, aim, 'launch locks the displayed aim')
  assert.equal(center.score, 0, 'score only at landing')
  advance(s, 1)
  assert.equal(edge.score, 1)
  assert.equal(center.score, 2)
  assert.deepEqual([edge.award, center.award], [1, 2])
}

{
  const s = game('boost')
  const [careful, reckless] = s.players
  let skidded = false
  for (let i = 0; i < 840; i++) {
    const boost = !careful.warning && !careful.cooldown
    stepParty(s, [{ action: boost }, { action: i % 15 === 0 }], dt)
    assert.equal(careful.stun, 0)
    if (reckless.stun) {
      skidded = true
      assert.match(cue(s, 0, true), /P2 Skid/)
    }
  }
  assert.ok(skidded && reckless.score > 0, 'skidding costs time but a racer can recover')
  assert.ok(careful.score > reckless.score + 15, 'coasting beats repeated taps')
}

function drive(s, p) {
  if (s.id === 'boost') return { action: !p.warning && !p.cooldown }
  if (s.id === 'slingshot') {
    const landing = 14 - s.remaining + .56
    return { action: Math.abs(s.event.aim - 3 * Math.sin(landing * .94)) < .45 }
  }
  const goal = s.event.pads[p.next]
  const x = goal.x - p.x, z = goal.z - p.z
  const d = Math.max(.15, Math.hypot(x, z))
  return { x: x / d, z: z / d, action: s.id === 'drift' && d < 1 }
}

assert.equal(games.length, 4)
for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = game(id, humans)
    for (let i = 0; i < 840; i++) {
      stepParty(s, s.players.slice(0, humans).map(p => drive(s, p)), dt)
      for (const p of s.players) {
        assert.ok(Math.hypot(p.x, p.z) <= 5.501)
        if (p.orb) assert.ok(Math.hypot(p.orb.x, p.orb.z) <= 5.501)
      }
    }
    const label = id + ' with ' + humans + ' humans, scores ' + s.players.map(p => p.score)
    assert.equal(s.phase, 'final', label)
    assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score > 0), label)
    assert.ok(s.players.slice(0, humans).every(p => p.score === s.players[0].score), label)
    assert.ok(s.lit[s.round], label)
    assert.equal(s.fuel, 0)
  }
  let idleWins = 0
  for (let sample = 1; sample <= 12; sample++) {
    const s = game(id, 1, 48277 + 67361 * sample)
    advance(s, 840)
    assert.equal(s.players[0].score, 0)
    if (s.lit[s.round]) idleWins++
  }
  assert.ok(idleWins <= 3, id + ' reached the target in ' + idleWins + '/12 idle games')
}
console.log('Four flight challenges passed scoring and 14-second practice checks for 1–8 humans')
