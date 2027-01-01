import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { canWind, cue, games, setup, throwNow } from '../site/challenges/showdown.js'

const tap = { action: true }, spit = { alt: true }
const scores = s => s.players.map(p => p.score)
const tick = (s, inputs = []) => stepParty(s, inputs, 1 / 60)

function practice(id, humans = 4, seed = 7, pairs = false) {
  const s = createPractice(id, humans)
  if (pairs && humans > 4 && humans % 2) s.players.push(structuredClone(s.players[0]))
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  return s
}

function advance(s, frames, inputs) {
  for (let f = 0; f < frames; f++) tick(s, inputs)
}

function command(s, p, i) {
  const e = s.event
  if (s.id === 'latch') {
    return { x: p.near ? 0 : Math.sign(p.target - p.x), action: p.near, turn: p.turn }
  }
  if (s.id === 'suds') {
    const d = b => Math.hypot(p.x - b.x, p.z - b.z)
    const nearest = e.beads.reduce((a, b) => d(a) < d(b) ? a : b)
    const speed = Math.max(.8, d(nearest))
    return { x: (nearest.x - p.x) / speed, z: (nearest.z - p.z) / speed }
  }
  if (s.id === 'gobble') {
    const bite = p.pile + e.front <= 12
    return { action: bite, alt: !bite, turn: e.wave }
  }
  if (i === e.sleeper) {
    const toy = e.toys[0]
    return {
      x: toy ? Math.sign(toy.post - p.post) : 0,
      action: !p.cooldown && throwNow(e, p), turn: p.turn
    }
  }
  const target = (p.turn + i) % 3
  return { x: Math.sign(target - p.post), action: target === p.post && canWind(e, p), turn: p.turn }
}

function run(id, humans, seed, delay, pairs = false) {
  const s = practice(id, humans, seed, pairs)
  const pilots = s.players.slice(0, humans)
  const queues = pilots.map(() => [])
  const last = []
  for (let frame = 0; frame < 840; frame++) {
    const inputs = delay ? pilots.map((p, i) => {
      const input = command(s, p, i)
      if (input.action || input.alt) {
        if (last[i] === input.turn) input.action = input.alt = false
        else last[i] = input.turn
      }
      queues[i].push(input)
      if (frame < delay) return {}
      const due = queues[i].shift()
      if (due.turn !== input.turn) due.action = due.alt = false
      return due
    }) : []
    if (frame % 60 === 0) assert.ok(cue(s, 0, humans === 2))
    tick(s, inputs)
  }
  return s
}

{
  const s = practice('latch')
  tick(s, [tap, tap])
  const [p, q] = s.players
  assert.equal(p.stun, .3)
  advance(s, 17, [tap, tap])
  assert.equal(p.turn, 1, 'rebounding rejects repeat taps')
  for (let frame = 18; frame < 840; frame++) {
    const moves = s.players.map((pilot, i) => i < 2 || i === 2 && frame >= 60 ? command(s, pilot, i) : tap)
    tick(s, moves)
    if (p.won) assert.ok(q.won)
  }
  assert.deepEqual(scores(s), [11, 11, 10, 0], 'first arrival bonus is simultaneous and never repeats')
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = practice('latch')
  for (let f = 0; f < 90; f++) tick(s, [command(s, s.players[0], 0)])
  advance(s, 750)
  assert.ok(s.players[0].grips > 0 && s.players[0].grips < 10)
  assert.deepEqual(s.winners, [0], 'most grips wins if nobody finishes')
}

{
  const s = practice('suds')
  const [p, rival] = s.players
  rival.trail = [[p.x, p.z, 0]]
  advance(s, 26)
  assert.equal(p.skins, 3, 'ignore fresh wakes')
  tick(s)
  assert.equal(p.skins, 2)
  advance(s, 15)
  rival.trail = []
  tick(s)
  rival.trail.push([p.x, p.z, 0])
  tick(s)
  assert.equal(p.skins, 2, 'immunity covers a second crossing')
  advance(s, 110)
  assert.equal(rival.trail.length, 0, 'old wakes expire')
  p.skins = 1
  rival.trail.push([p.x, p.z, 1])
  tick(s)
  assert.equal(p.skins, 1, 'cannot pop before 10 s')
}

{
  const s = practice('suds')
  const [duck, bubble] = s.players
  advance(s, 17, [{ z: -1 }, { x: -1 }])
  assert.ok(duck.eligible && bubble.eligible)
  advance(s, 582)
  duck.skins = 1
  bubble.rest = 0
  tick(s)
  assert.equal(duck.skins, 0, 'parking on the rink costs a skin at 10 s')
  assert.equal(bubble.score, 7)
  for (let i = 0; i < 8; i++) {
    Object.assign(s.event.beads[0], { x: duck.x, z: duck.z })
    tick(s, [{ z: -1 }])
  }
  assert.equal(duck.score, 6, 'ducks can keep playing but never overtake the winner')
  advance(s, 232)
  assert.deepEqual(s.winners, [1])
}

{
  const s = practice('suds')
  advance(s, 18, [{ z: -1 }, { x: -1 }])
  advance(s, 581)
  for (const p of s.players.slice(0, 2)) p.skins = 1
  tick(s)
  assert.deepEqual(scores(s), [7, 7, 0, 0], 'simultaneous final pop splits the win')
  advance(s, 240)
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = practice('suds')
  advance(s, 601)
  advance(s, 24, [{ z: -1 }])
  advance(s, 215)
  assert.ok(!s.players[0].eligible && s.players[0].score > 0 && s.players[0].score < 7)
  assert.deepEqual(s.winners, [0], 'late beads count as progress if nobody qualified')
}

{
  const s = practice('gobble')
  assert.equal(s.event.front, 1)
  tick(s, [tap, tap, tap, tap])
  advance(s, 68, [spit, spit, spit, spit])
  assert.deepEqual(scores(s), [1, 1, 1, 1], 'the first press locks the rock')
  advance(s, 69 * 7, [tap, tap, tap, tap])
  assert.equal(s.event.wave, 8)
  assert.equal(s.players[0].pile, 10)
  advance(s, 69, [spit, spit, tap, spit])
  advance(s, 69, [tap, tap, tap, spit])
  assert.deepEqual(scores(s), [13, 13, 10, 8])
  advance(s, 150, [spit, spit, tap, tap])
  assert.deepEqual(scores(s), [13, 13, 10, 12], 'overflow preserves the pile and late finishers earn twelve')
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = practice('gobble', 4, 999)
  advance(s, 69 * 8, [tap, tap, tap, tap])
  assert.equal(s.players[0].pile, 11)
  advance(s, 69 * 3, [spit, tap, tap, tap])
  advance(s, 81, [tap, tap, tap, tap])
  assert.deepEqual(scores(s), [13, 11, 11, 11])
}

// A throw catches every winding toy at that post, including simultaneous rings.
function snoreRound(muffled, ringing) {
  const s = practice('snore', 8)
  assert.equal(s.event.sleeper, 1)
  const mice = s.players.filter((p, i) => i !== s.event.sleeper)
  const moves = mice.slice(0, ringing).map(() => ({ x: 1 }))
  moves.splice(s.event.sleeper, 0, {})
  advance(s, 18, moves)
  const presses = mice.slice(0, muffled + ringing).map(() => tap)
  presses.splice(s.event.sleeper, 0, {})
  tick(s, presses)
  const sleeper = s.players[s.event.sleeper]
  assert.ok(!throwNow(s.event, sleeper))
  advance(s, 25)
  assert.ok(throwNow(s.event, sleeper))
  tick(s, [{}, tap])
  advance(s, 34)
  assert.equal(s.event.meter, ringing - 2 * muffled)
  assert.equal(s.event.toys.length, 0)
  advance(s, 761)
  return s
}

{
  const s = snoreRound(2, 3)
  assert.deepEqual(scores(s), [1, 3, 1, 1, 1, 1, 0, 0])
  assert.deepEqual(s.winners, [1])
  const tie = snoreRound(1, 2)
  assert.deepEqual(scores(tie), [2, 2, 2, 2, 0, 0, 0, 0])
  assert.deepEqual(tie.winners, [0, 1, 2, 3])
  const mice = snoreRound(1, 3)
  assert.deepEqual(mice.winners, [0, 2, 3, 4])
}

{
  const s = practice('snore')
  assert.equal(s.event.sleeper, 0)
  advance(s, 840, [tap, tap])
  assert.deepEqual(scores(s), [0, 3, 0, 0], 'throwing at an empty post never pays')
  assert.equal(s.players[1].turn, 1, 'repeat presses cannot wind at the same post')
}

for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    for (const delay of [0, 12, 15, 18, 21]) {
      const seed = Math.imul(2654435769, humans * 73 + delay) >>> 0
      for (const pairs of [5, 7].includes(humans) && delay === 21 ? [false, true] : [false]) {
        const s = run(id, humans, seed, delay, pairs)
        const detail = [id, humans, delay, pairs, scores(s)].join(' / ')
        assert.equal(s.phase, 'final')
        assert.equal(s.remaining, 0)
        assert.equal(s.fuel, 0)
        assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score >= 0))
        assert.ok(s.players.slice(0, humans).every(p => delay ? p.score > 0 : p.score === 0), detail)
        if (delay) assert.ok(s.lit[s.round], detail)
        if (!delay && humans >= 4 && !pairs) assert.deepEqual(s.winners, [])
        const replay = createPractice(id, humans)
        assert.ok(replay.players.every(p => p.score === 0 && !p.won))
      }
    }
  }
}
console.log('Showdown passed for ties, idle pilots, 1–8 humans, Wingmates and 200–350 ms input delays')
