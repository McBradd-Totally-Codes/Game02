import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { games, cue, setup } from '../site/challenges/puzzle.js'

const dt = 1 / 60
const vote = answer => answer ? { alt: true } : { action: true }
const best = { conduit: 5, orbitals: 13, mirror: 5, maze: 3 }
const waveFrames = { conduit: 168, orbitals: 140, mirror: 168, maze: 280 }

function practice(id, humans = 4, seed = 18727) {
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

// Read the visible geometry without checking host answers or bot plans.
function solve(id, e) {
  if (id === 'conduit') {
    const right = (e.elbow + 1) % 4 === e.goal
    assert.equal((e.elbow + 3) % 4 === e.goal, !right)
    return [Number(!right), Number(right)]
  }
  if (id === 'mirror') {
    const reflected = e.left.map(i => [2, 1, 0, 5, 4, 3, 8, 7, 6][i])
    assert.equal(new Set(e.right).size, e.left.length)
    const odd = reflected.filter(i => !e.right.includes(i)).length
    assert.ok(odd === 0 || odd === 1)
    return [1 - odd, odd]
  }
  return e.stacks.map(stack => {
    const pile = [...stack, e.piece]
    let count = 0
    while (pile.length > 1 && pile.at(-1) === pile.at(-2)) {
      const top = pile.pop()
      pile.pop()
      count++
      if (top === 2) break
      pile.push(top + 1)
    }
    return count
  })
}

for (const id of ['conduit', 'orbitals', 'mirror']) {
  const s = practice(id)
  const e = s.event
  const points = solve(id, e)
  const correct = vote(points.indexOf(Math.max(...points)))
  const wrong = vote(points.indexOf(Math.min(...points)))
  advance(s, 1, [correct, wrong, { action: true, alt: true }])
  advance(s, waveFrames[id] - 41, [wrong, correct])
  assert.equal(s.players[2].choice, -1, 'simultaneous inputs are ignored')
  assert.equal(s.players[0].choice, e.answer, 'first answer locks')
  assert.equal(s.event.phase, 'play')
  assert.ok(s.players.every(p => p.score === 0 && p.value === 0), 'scores wait for reveal')
  assert.match(cue(s, 0, true), /P1 Locked .* P2 Locked/)
  const guest = structuredClone(s)
  delete guest.event.answer
  delete guest.event.points
  guest.players[0].choice = -2
  assert.equal(cue(guest, 0, false), 'Locked', 'guest cue uses the redacted lock')
  const clone = JSON.parse(JSON.stringify(s))
  for (const state of [s, clone]) {
    advance(state, 1, [{}, {}, correct])
    assert.equal(state.event.phase, 'reveal')
    assert.deepEqual(state.players.map(p => p.score), [1, 0, 1, 0], 'closing tick counts')
    advance(state, 39, [wrong, correct, correct, correct])
    assert.deepEqual(state.players.map(p => p.score), [1, 0, 1, 0])
    assert.equal(state.event.wave, 1)
    assert.ok(state.players.every(p => p.choice === -1), 'ignore taps from the previous reveal')
  }
  assert.deepEqual(s, clone)
}

{
  const s = practice('orbitals')
  for (let wave = 0; wave < 6; wave++) {
    const scores = s.players.map(p => p.score)
    const pts = solve(s.id, s.event)
    advance(s, waveFrames.orbitals, [vote(0), vote(1)])
    assert.deepEqual(s.players.map((p, i) => p.score - scores[i]), [...pts, 0, 0])
    if (wave >= 2) assert.equal(Math.min(...pts), 1, 'the shorter chain also scores')
  }
}

const isOpen = (e, x, z) => e.grid[Math.round(z) + 4]?.[Math.round(x) + 4] === '.'
function route(e, p) {
  const paths = [[{ x: p.x, z: p.z }]]
  const seen = new Set()
  for (const path of paths) {
    const { x, z } = path.at(-1)
    if (x === e.exit.x && z === e.exit.z) return path.slice(1)
    const key = x + ',' + z
    if (seen.has(key)) continue
    seen.add(key)
    for (const next of [{ x: x + 1, z }, { x: x - 1, z }, { x, z: z + 1 }, { x, z: z - 1 }]) {
      if (isOpen(e, next.x, next.z)) paths.push([...path, next])
    }
  }
  assert.fail('no route from ' + p.x + ',' + p.z)
}

{
  const s = practice('maze')
  const p = s.players[0], e = s.event
  const dx = Math.sign(e.exit.x), dz = Math.sign(e.exit.z)
  Object.assign(p, e.exit)
  stepParty(s, [], dt)
  assert.equal(p.score, 1)
  assert.ok(p.found)
  assert.match(cue(s, 0, true), /P1 In! .* P2 Find star/)
  advance(s, 279, [{ x: dx, z: dz, action: true }])
  assert.equal(p.score, 1, 'only one point per exit')
  assert.ok(!p.found)
  assert.notDeepEqual(s.event.exit, e.exit)
  assert.ok(Math.abs(p.x) <= 1.2 && Math.abs(p.z) <= 1.2)

  // The central stone in the third room blocks both walking and dashing.
  advance(s, 280)
  assert.equal(s.event.grid[4][4], '#')
  p.x = -1
  p.z = 0
  stepParty(s, [{ x: 1, action: true }], dt)
  assert.ok(p.dash && p.cooldown && p.x > -.9)
  advance(s, 40, [{ x: 1, action: true }])
  assert.ok(p.x <= -.65 && !p.dash)
  advance(s, 20, [{ x: 1, z: 1 }])
  assert.ok(p.z > .85, 'diagonal input slides along the wall')
}

{
  const s = practice('maze')
  const p = s.players[0], e = s.event
  advance(s, 279)
  const { x, z } = e.exit
  const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]].find(([dx, dz]) => isOpen(e, x - dx, z - dz))
  p.x = x - .64 * dx
  p.z = z - .64 * dz
  stepParty(s, [{ x: dx, z: dz, action: true }], dt)
  assert.equal(s.event.wave, 1)
  assert.equal(p.score, 1, 'last-frame dash reaches the visible exit')
  assert.ok(!p.dash && !p.cooldown && !p.found, 'new maze starts with a fresh dash')
}

function play(s) {
  let wave = -1, paths, answer, points
  for (let frame = 0; frame < 840; frame++) {
    const e = s.event
    if (wave !== e.wave) {
      wave = e.wave
      if (s.id === 'maze') {
        paths = s.players.map(p => route(e, p))
        assert.ok(paths.every(path => path.length >= 4 && path.length <= 10))
      } else {
        points = solve(s.id, e)
        assert.notEqual(points[0], points[1])
        answer = Number(points[1] > points[0])
        assert.equal(e.answer, answer)
        if (s.id === 'orbitals') assert.deepEqual(e.points, points)
      }
    }
    const inputs = s.players.slice(0, s.humans).map((p, i) => {
      if (e.progress < .19) return {}
      if (s.id !== 'maze') return p.choice === -1 ? vote(answer) : {}
      if (p.found) return {}
      const path = paths[i]
      if (Math.hypot(path[0].x - p.x, path[0].z - p.z) < .14) path.shift()
      const dir = d => Math.abs(d) > .095 ? Math.sign(d) : 0
      return { x: dir(path[0].x - p.x), z: dir(path[0].z - p.z) }
    })
    stepParty(s, inputs, dt)
    for (const p of s.players) {
      assert.ok(Math.hypot(p.x, p.z) <= 5.5)
      if (s.id === 'maze') assert.ok(isOpen(s.event, p.x, p.z))
    }
    assert.ok(cue(s, s.humans - 1, s.humans === 2).length <= 30)
  }
}

assert.deepEqual(games.map(g => g.id), Object.keys(best))
for (const { id, targets, rule } of games) {
  assert.equal(targets.length, 8)
  assert.ok(rule.length <= 175)
  for (let humans = 1; humans <= 8; humans++) {
    for (let run = 0; run < 8; run++) {
      const s = practice(id, humans, 61781 + 7369 * run)
      play(s)
      const label = id + ' · ' + humans + ' humans · ' + s.players.map(p => p.score)
      assert.equal(s.phase, 'final', label)
      assert.ok(s.players.slice(0, humans).every(p => p.score === best[id]), label)
      assert.ok(s.players.slice(humans).every(p => p.score > 0 && p.score < best[id]), label)
      assert.deepEqual(s.winners, Array.from({ length: humans }, (_, i) => i), label)
      assert.ok(s.lit[s.round], label)
      assert.equal(s.fuel, 0)
      const idle = practice(id, humans, 61781 + 7369 * run)
      advance(idle, 840)
      assert.ok(idle.players.slice(0, humans).every(p => !p.score), label)
      assert.ok(!idle.lit[idle.round], 'idle crew earned target in ' + id)
    }
  }
}
console.log('Four puzzles passed visible-clue play, idle, bot, timing, scoring and tie checks for 1–8 humans')
