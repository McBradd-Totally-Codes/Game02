import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { createParty, stepParty } from '../site/game.js'
import { drops, finish } from '../site/planet.js'

const tick = 1 / 60
function play(state, inputs = []) {
  stepParty(state, inputs, tick)
}

function until(state, condition, input, limit = 1500) {
  for (let frame = 0; frame < limit; frame++) {
    if (condition()) return
    play(state, input)
  }
  assert.fail('Game timed out in ' + state.id + ' / ' + state.phase)
}

function game(round, humans = 2) {
  const state = createParty(humans === 1, [], 0, humans)
  state.seed = 7
  state.round = round
  state.lineup = [round, ...state.lineup.filter(index => index !== round)]
  const inputs = Array.from({ length: humans }, (_, i) => ({ choice: i % 2, action: true }))
  until(state, () => state.phase === 'play', inputs)
  assert.equal(state.id, games[round].id)
  return state
}

{
  const state = game(3)
  const p = state.players[0]
  Object.assign(p, state.fish[0])
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
}
{
  const state = game(4)
  const p = state.players[0]
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  until(state, () => !state.green)
  play(state, [{ action: true }])
  assert.ok(p.stun)
  assert.equal(p.score, 1)
}
{
  const state = game(5)
  const p = state.players[0]
  play(state, [{ action: true }])
  until(state, () => !p.cooldown)
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  play(state, [{ alt: true }])
  assert.equal(p.score, 2)
}
{
  const state = game(6)
  const [p, rival] = state.players
  Object.assign(rival, { x: p.x + 1, z: p.z, shield: 0 })
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  assert.equal(state.it, 1)
}
{
  const state = game(7)
  until(state, () => state.hurdle >= -.3)
  play(state, [{ action: true }])
  until(state, () => state.hurdle >= 2)
  assert.equal(state.players[0].score, 1)
  assert.ok(state.players[1].stun > 0)
}
{
  const state = game(8)
  const p = state.players[0]
  until(state, () => state.beat > .4)
  play(state, [{ action: true }])
  assert.equal(p.score, 0)
  until(state, () => state.beat > .85)
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  until(state, () => state.beat < .25)
  until(state, () => state.beat > .85)
  play(state, [{ alt: true }])
  assert.equal(p.score, 2)
}
for (const round of [0, 1]) {
  const state = game(9 + round)
  const p = state.players[0]
  const points = round === 0 ? state.gates : state.outline
  for (let frame = 0; frame < 240; frame++) {
    const goal = points[p.next]
    play(state, [{ x: goal.x - p.x, z: goal.z - p.z }])
  }
  assert.ok(p.score > 3)
}
console.log('Eight event mechanics passed')


function mission(humans) {
  const s = createParty(humans === 1, [], 0, humans)
  s.seed = 53
  const input = Array.from({ length: humans }, (_, i) => ({ choice: i % 2, action: true }))
  const count = Math.max(4, humans)
  assert.equal(s.players.length, count)
  assert.deepEqual(s.targets, games.map(game => game.targets[humans - 1]))
  assert.equal(new Set(s.lineup).size, 11)
  assert.equal(s.board.captain, s.board.order[0])
  assert.equal(s.board.initiative[s.board.captain], Math.max(...s.board.initiative))
  play(s, input)
  for (let i = 0; i < humans; i++) assert.equal(s.players[i].node, drops[i % 2])
  for (let leg = 0; leg < 11; leg++) {
    assert.equal(s.leg, leg)
    assert.equal(s.round, s.lineup[leg])
    assert.equal(s.done[s.round], false)
    const bonus = s.players.map(p => p.bonus)
    until(s, () => s.phase === 'play', input)
    assert.equal(s.id, games[s.round].id)
    assert.deepEqual(s.board.bonus, bonus)
    assert.ok(s.board.die.every(n => n >= 1 && n <= 6))
    assert.deepEqual(s.board.arrived, s.board.die.map((n, i) => n + bonus[i] + s.board.extra[i]))
    assert.ok(s.board.remaining.every(n => !n))
    assert.ok(s.players.every(p => s.board.seen[p.node]))
    const points = s.players.map(p => p.points)
    const fuel = s.fuel
    const positions = s.players.map(p => p.node)
    let frames = 0
    while (s.phase === 'play' && frames < 850) {
      play(s, input.map((_, seat) => ({
        x: Math.cos(frames / 40 + seat), z: Math.sin(frames / 40 + seat),
        action: frames % 24 === 0, alt: frames % 24 === 12
      })))
      frames++
    }
    assert.equal(frames, 840)
    assert.deepEqual(s.players.map(p => p.node), positions)
    assert.equal(s.fuel - fuel, s.lit[s.round] ? 2 : 0)
    assert.ok(s.done[s.round])
    s.players.forEach((p, i) => {
      assert.equal(p.points - points[i], s.players.filter(rival => rival.score < p.score).length)
      assert.equal(p.bonus, Number(p.score > 0 && p.score === Math.max(...s.players.map(q => q.score))))
      assert.ok(Number.isFinite(p.x + p.y + p.z + p.score))
    })
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
    if (s.phase === 'break') until(s, () => s.phase === 'board')
  }
  assert.equal(s.phase, 'final')
  assert.ok(s.done.every(Boolean) && s.winners.length)
  assert.equal(s.success, s.launch && s.fuel >= s.fuelGoal)
  const snapshot = JSON.stringify(s)
  play(s, input)
  assert.equal(JSON.stringify(s), snapshot)
  const next = createParty(humans === 1, s.winners, 0, humans)
  assert.deepEqual(next.players.map(p => p.badge), s.players.map((_, i) => s.winners.includes(i)))
  assert.equal(next.fuel, 0)
  assert.ok(next.players.every(p => !p.points && !p.laps))
}

for (let humans = 1; humans <= 8; humans++) {
  mission(humans)
  const s = game(5, humans)
  for (let frame = 0; frame < 60; frame++) play(s)
  for (const [i, p] of s.players.entries()) assert.equal(p.score > 0, i >= humans)
  play(s, Array(humans).fill({ action: true }))
  for (const p of s.players.slice(0, humans)) assert.equal(p.score, 1)

  const laser = game(1, humans)
  const input = Array(humans).fill({})
  input[humans - 1] = { action: true }
  play(laser, input)
  for (let i = 0; i < humans; i++) assert.equal(laser.players[i].y > 0, i === humans - 1)
}
console.log('All eleven rounds, bot fill, rematches and scores passed for every crew size')

function route(start, die) {
  const s = createParty(false, [], 0, 4)
  play(s, Array(4).fill({ choice: 0 }))
  s.players.forEach((p, i) => { p.node = start[i] })
  s.board.die = [...die]
  s.board.remaining = [...die]
  s.board.rolled = true
  s.remaining = tick
  return s
}

{
  const s = route([6, 6, 4, 24], [1, 1, 1, 1])
  play(s)
  assert.equal(s.board.stage, 'fork')
  play(s, [{ choice: 0 }, { choice: 1 }])
  until(s, () => s.phase === 'ready')
  assert.deepEqual(s.players.map(p => p.node), [7, 26, 8, 2])
  assert.equal(s.fuel, 1)
  assert.deepEqual(s.board.effects, ['Fuel +1', '+6 cr', 'Boost', '-3 cr'])
}
{
  const s = route([3, 3, 2, 23], [1, 1, 2, 1])
  s.board.order = [2, 1, 0, 3]
  until(s, () => s.phase === 'ready')
  assert.deepEqual(s.players.map(p => p.points), [0, 1, 0, 3])
  assert.equal(s.players[3].node, finish)
  assert.equal(s.players[3].laps, 1)
  assert.equal(s.launch, true)
}
{
  const s = route([23, 23, 23, 23], [3, 3, 3, 3])
  until(s, () => s.board.stage === 'fork')
  play(s, [{ choice: 0 }, { choice: 1 }, { choice: 0 }, { choice: 1 }])
  until(s, () => s.phase === 'ready')
  assert.deepEqual(s.players.map(p => p.node), [2, 24, 2, 24])
  assert.ok(s.players.every(p => p.laps === 1 && p.points === 3))
}
{
  const s = createParty(false, [], 0, 8)
  s.seed = 42
  until(s, () => s.phase === 'final', [], 60 * 120 * games.length)
  assert.ok(s.done.every(Boolean))
  assert.equal(s.success, s.launch && s.fuel >= s.fuelGoal)
}
{
  const s = route([6, 6, 6, 6], [1, 1, 1, 1])
  play(s)
  play(s, Array(4).fill({ choice: 0 }))
  until(s, () => s.phase === 'play')
  until(s, () => s.phase === 'board')
  assert.deepEqual(s.board.choices, [-1, -1, -1, -1])
  s.players.forEach(p => { p.node = 6 })
  s.board.die.fill(1)
  s.board.remaining.fill(1)
  s.board.rolled = true
  s.remaining = tick
  play(s)
  assert.equal(s.board.stage, 'fork')
  play(s, Array(4).fill({ choice: 1 }))
  until(s, () => s.phase === 'ready')
  assert.ok(s.players.every(p => p.node === 5))
}
for (const shared of [false, true]) {
  const s = createParty(!shared)
  s.local = shared
  const inputs = Array(s.humans).fill({ choice: 0 })
  for (let frame = 0; frame < 600; frame++) play(s)
  assert.equal(s.board.stage, 'drop')
  assert.ok(s.board.votes.slice(0, s.humans).every(v => v === -1))
  play(s, inputs)
  for (let frame = 0; frame < 600; frame++) play(s)
  assert.equal(s.board.stage, 'roll')
  assert.ok(s.board.die.slice(0, s.humans).every(n => n === 0))
  s.players.forEach(p => { p.node = 6 })
  play(s, inputs.map(() => ({ action: true })))
  until(s, () => s.board.stage === 'fork')
  for (let frame = 0; frame < 600; frame++) play(s)
  assert.equal(s.board.stage, 'fork')
  play(s, inputs)
  until(s, () => s.phase === 'play', inputs)
}
console.log('Forks, warps, fuel, contested VIP, lap and timeout checks passed')

for (let size = 5; size <= 8; size++) {
  const bash = game(2, size)
  for (const p of bash.players) p.x += 12
  play(bash)
  assert.ok(bash.players.every(p => p.out > 0))
  until(bash, () => bash.players.every(p => !p.out))
  for (const p of bash.players) {
    assert.ok(Math.hypot(p.x, p.z) < bash.radius)
    assert.ok(bash.players.every(rival => rival === p || Math.hypot(p.x - rival.x, p.z - rival.z) >= .96))
  }
  const tag = game(6, size)
  const it = new Set()
  while (tag.phase === 'play') {
    it.add(tag.it)
    play(tag)
  }
  assert.equal(it.size, size)
  for (const round of [9, 10]) {
    const turbo = game(round, size)
    const points = round === 9 ? turbo.gates : turbo.outline
    for (let frame = 0; frame < 240; frame++) {
      play(turbo, turbo.players.map(p => {
        const goal = points[p.next]
        return { x: goal.x - p.x, z: goal.z - p.z }
      }))
    }
    assert.ok(turbo.players.every(p => p.score > 3))
  }
}
console.log('Large crews passed respawns, tag rotation and steering')
