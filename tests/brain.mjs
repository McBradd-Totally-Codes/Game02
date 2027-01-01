import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { games, setup, cue } from '../site/challenges/brain.js'

const tick = 1 / 60
const tap = { action: true }
const choose = bit => bit ? { alt: true } : tap
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const nearest = (p, items) => items.reduce((a, b) => distance(a, p) < distance(b, p) ? a : b)

function game(id, humans = 4, seed = 8687 + humans) {
  const s = createPractice(id, humans)
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.remaining, 14)
  return s
}

function advance(s, frames, inputs = []) {
  for (let i = 0; i < frames; i++) stepParty(s, inputs, tick)
}

{
  const s = game('cache')
  const e = s.event
  const [a, b, c] = s.players
  assert.equal(new Set(e.glints).size, 3)
  const gem = e.pads[e.glints[0]]
  for (const p of [a, b]) Object.assign(p, gem)
  Object.assign(c, e.pads.find((_, i) => !e.glints.includes(i)))
  advance(s, 89, [tap])
  assert.deepEqual(a.dug, [], 'cannot dig while glints are showing')
  advance(s, 1, [tap, tap, tap, tap])
  assert.deepEqual(s.players.map(p => p.score), [1, 1, 0, 0], 'independent digs, misses and range')
  assert.equal(c.dug.length, 1)
  assert.ok(c.stun)
  advance(s, 40, [tap])
  assert.equal(a.score, 1, 'a pad pays once per pilot')
  advance(s, 290)
  assert.equal(s.event.wave, 1)
  assert.deepEqual(a.found, [])
  assert.deepEqual(c.dug, [])
}

{
  const s = game('tracker')
  const e = s.event
  const [a, b, c] = s.players
  const start = { ...a }
  advance(s, 1, [{ x: 1, action: true }])
  assert.ok(a.dash && a.cooldown && a.x - start.x > .15)
  advance(s, 245)
  const goal = e.orbs[e.target]
  Object.assign(a, goal)
  Object.assign(b, { x: goal.x + e.radius - .01, z: goal.z })
  Object.assign(c, { x: goal.x - e.radius - .01, z: goal.z })
  assert.equal(e.phase, 'play')
  assert.ok(s.players.every(p => !p.score))
  advance(s, 1)
  assert.equal(e.phase, 'reveal')
  assert.deepEqual(s.players.map(p => p.score), [1, 1, 0, 0])
  advance(s, 32)
  assert.equal(a.score, 1, 'score only once at reveal')
}

for (const id of ['census', 'decoder']) {
  const s = game(id)
  const e = s.event
  const yes = choose(e.answer), no = choose(1 - e.answer)
  const [a, b, c, d] = s.players
  const frames = id === 'decoder' ? 168 : 210
  advance(s, 1, [yes, no, { action: true, alt: true }])
  advance(s, 83, [no, yes])
  assert.equal(d.choice, -1)
  assert.equal(c.choice, -1, 'ignore simultaneous presses')
  assert.equal(a.choice, e.answer, 'first vote locks')
  assert.equal(e.points, 1)
  advance(s, 1, [{}, {}, yes])
  advance(s, frames - 119)
  assert.ok(s.players.every(p => !p.score), 'no public score before reveal')
  advance(s, 1)
  assert.equal(e.phase, 'reveal')
  assert.deepEqual(s.players.map(p => p.score), [id === 'decoder' ? 2 : 1, 0, 1, 0])
  if (id === 'decoder') {
    const up = '0010001110111110010000100'
    assert.equal(e.cells.join(''), e.answer ? [...up].reverse().join('') : up)
  } else {
    assert.equal(e.items.filter(item => item.star).length, e.count)
    assert.notEqual(e.count, e.threshold)
    assert.ok(cue(s, 0, false).includes(String(e.count)))
  }
  advance(s, 33, [tap, tap, tap, tap])
  assert.equal(s.event.wave, 1)
  assert.ok(s.players.every(p => p.choice === -1), 'a boundary tap cannot choose the next answer')
}

// Play from visible cues. Remember the pads and follow the drone by proximity,
// without reading the hidden answers once the lights go out.
function drive(s, p, memory) {
  const e = s.event
  if (e.phase === 'reveal') return {}
  if (s.id === 'census') {
    if (p.choice !== -1 || e.progress < .45) return {}
    return choose(e.items.filter(item => item.star).length > e.threshold)
  }
  if (s.id === 'decoder') {
    if (p.choice !== -1 || e.progress < .35) return {}
    if (e.cells[6] === 1 || e.cells[8] === 1) return choose(0)
    if (e.cells[16] === 1 || e.cells[18] === 1) return choose(1)
    assert.fail('no visible arrowhead during the double-point window')
  }
  let goal
  if (s.id === 'cache') {
    if (e.phase === 'show') memory.glints = [...e.glints]
    const pads = memory.glints.filter(i => !p.dug.includes(i)).map(i => e.pads[i])
    if (!pads.length) return {}
    goal = nearest(p, pads)
  } else {
    goal = e.phase === 'show' ? e.orbs[e.target] : nearest(memory.drone, e.orbs)
    memory.drone = { ...goal }
  }
  const d = distance(p, goal)
  const pace = Math.max(d, .5)
  return {
    x: (goal.x - p.x) / pace, z: (goal.z - p.z) / pace,
    action: s.id === 'tracker' ? d > 3 : e.phase === 'play' && d < 1
  }
}

const best = { cache: 6, tracker: 3, census: 4, decoder: 10 }
assert.deepEqual(games.map(g => g.id), Object.keys(best))
for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = game(id, humans)
    const memories = Array.from({ length: humans }, () => ({}))
    for (let frame = 0; frame < 840; frame++) {
      const inputs = memories.map((memory, i) => drive(s, s.players[i], memory))
      stepParty(s, inputs, tick)
      for (const p of s.players) assert.ok(Math.hypot(p.x, p.z) <= 5.501)
      assert.ok(cue(s, humans - 1, humans === 2).length <= 30)
    }
    const label = id + ' · ' + humans + ' humans · ' + s.players.map(p => p.score)
    assert.equal(s.phase, 'final', label)
    assert.ok(s.players.slice(0, humans).every(p => p.score === best[id]), label)
    assert.ok(s.players.slice(humans).every(p => p.score > 0 && p.score < best[id]), label)
    assert.ok(s.lit[s.round], label)
    assert.equal(s.fuel, 0)
  }

  let idleWins = 0
  for (let sample = 0; sample < 40; sample++) {
    const s = game(id, 1, 62107 + 56357 * sample)
    advance(s, 840)
    assert.equal(s.players[0].score, 0)
    if (s.lit[s.round]) idleWins++
  }
  assert.ok(idleWins <= 10, id + ' reached target in ' + idleWins + '/40 idle games')
}
console.log('Four perception games passed mechanics, visible-cue play for 1–8 humans and idle checks')
