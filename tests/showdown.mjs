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
