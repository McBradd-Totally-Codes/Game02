import assert from 'node:assert/strict'
import { packs } from '../site/catalog.js'
import { createParty, stepParty } from '../site/game.js'

const tick = 1 / 60
const solo = [true, false]

function play(state, inputs = [{}]) {
  stepParty(state, inputs, tick)
}

function until(state, condition, input) {
  for (let frame = 0; frame < 1500; frame++) {
    if (condition()) return
    play(state, input)
  }
  assert.fail('Game timed out in ' + state.id + ' / ' + state.phase)
}

function start(state, choice) {
  const vote = { choice, action: true }
  until(state, () => state.phase === 'play', [vote, vote])
  assert.equal(state.round, choice)
  assert.equal(state.id, packs[state.pack].games[choice].id)
  assert.equal(state.board.steps, 3)
}

function checkMission(pack, solo) {
  const state = createParty(solo, [], pack)
  state.seed = 13
  for (const choice of [2, 0, 1]) {
    start(state, choice)
    until(state, () => state.phase !== 'play')
    assert.equal(state.done[choice], true)
    assert.equal(state.players.length, 4)
    assert.ok(state.players.every(p => Number.isFinite(p.x + p.y + p.z + p.score)))
    assert.ok(state.players.some(p => p.score > 0))
    assert.ok(state.winners.length)
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state)
    if (state.phase === 'break') until(state, () => state.phase === 'board')
  }
  assert.equal(state.phase, 'final')
  const final = JSON.stringify(state)
  play(state, [{ action: true }])
  assert.equal(JSON.stringify(state), final)
  const next = createParty(solo, state.winners, pack)
  assert.deepEqual(next.players.map(p => p.badge), state.players.map((_, i) => state.winners.includes(i)))
}

for (const [i, pack] of packs.entries()) {
  for (const single of solo) checkMission(i, single)
  console.log(pack.name, 'solo and two-player boards passed')
}

function game(pack, round) {
  const state = createParty(false, [], pack)
  state.seed = 7
  start(state, round)
  return state
}

{
  const state = game(1, 0)
  const p = state.players[0]
  Object.assign(p, state.fish[0])
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
}
{
  const state = game(1, 1)
  const p = state.players[0]
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  until(state, () => !state.green)
  play(state, [{ action: true }])
  assert.ok(p.stun)
  assert.equal(p.score, 1)
}
{
  const state = game(1, 2)
  const p = state.players[0]
  play(state, [{ action: true }])
  until(state, () => !p.cooldown)
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  play(state, [{ alt: true }])
  assert.equal(p.score, 2)
}
{
  const state = game(2, 0)
  const [p, rival] = state.players
  Object.assign(rival, { x: p.x + 1, z: p.z, shield: 0 })
  play(state, [{ action: true }])
  assert.equal(p.score, 1)
  assert.equal(state.it, 1)
}
{
  const state = game(2, 1)
  until(state, () => state.hurdle >= -.3)
  play(state, [{ action: true }])
  until(state, () => state.hurdle >= 2)
  assert.equal(state.players[0].score, 1)
  assert.ok(state.players[1].stun > 0)
}
{
  const state = game(2, 2)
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
  const state = game(3, round)
  const p = state.players[0]
  const points = round === 0 ? state.gates : state.outline
  for (let frame = 0; frame < 240; frame++) {
    const goal = points[p.next]
    play(state, [{ x: goal.x - p.x, z: goal.z - p.z }])
  }
  assert.ok(p.score > 3)
}
console.log('All eight new game mechanics passed')

// Run a complete mission without relying on bots to vote or roll. Exercise
// every human seat and vary the order of the three islands.
for (const humans of [3, 4, 5, 6, 7, 8]) {
  for (const [pack, mission] of packs.entries()) {
    const s = createParty(false, [], pack, humans)
    s.seed = 53
    assert.equal(s.humans, humans)
    assert.deepEqual(s.targets, mission.games.map(game => game.targets[humans - 1]))
    assert.ok(s.targets.every(n => n > 0))
    for (const choice of [1, 2, 0]) {
      assert.equal(s.board.votes.length, humans)
      const vote = Array.from({ length: humans }, (_, i) => ({ choice, action: i === humans - 1 }))
      play(s, vote.slice(0, -1))
      assert.equal(s.board.stage, 'choose')
      play(s, vote)
      assert.equal(s.board.target, choice)
      play(s, vote)
      assert.equal(s.board.stage, 'move')
      until(s, () => s.phase === 'play', vote)
      assert.equal(s.id, mission.games[choice].id)
      assert.equal(s.players.length, Math.max(4, humans))
      assert.equal(s.board.initiative.length, s.players.length)
      assert.equal(new Set(s.players.map(p => p.x + ',' + p.z)).size, s.players.length)
      assert.ok(s.players.every(p => Math.hypot(p.x, p.z) + .48 <= s.radius))
      if (s.id === 'motor' || s.id === 'draw') {
        assert.equal(new Set(s.players.map(p => p.next)).size, s.players.length)
      }
      const points = s.players.map(p => p.points)
      let frames = 0
      while (s.phase === 'play' && frames < 850) {
        play(s, Array.from({ length: humans }, (_, seat) => ({
          x: Math.cos(frames / 40 + seat), z: Math.sin(frames / 40 + seat),
          action: frames % 24 === 0, alt: frames % 24 === 12
        })))
        frames++
      }
      assert.equal(frames, 840)
      s.players.forEach((p, i) => {
        assert.equal(p.points - points[i], s.players.filter(rival => rival.score < p.score).length)
      })
      assert.ok(s.players.every(p => Number.isFinite(p.x + p.y + p.z + p.score)))
      assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
      if (s.phase === 'break') until(s, () => s.phase === 'board')
    }
    assert.equal(s.phase, 'final')
    assert.ok(s.done.every(Boolean) && s.winners.length)
  }
}

for (const humans of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const s = createParty(humans === 1, [], 1, humans)
  until(s, () => s.phase === 'play', Array(humans).fill({ choice: 2, action: true }))
  for (let frame = 0; frame < 60; frame++) play(s, [])
  for (const [i, p] of s.players.entries()) assert.equal(p.score > 0, i >= humans)
  play(s, Array(humans).fill({ action: true }))
  for (const p of s.players.slice(0, humans)) assert.equal(p.score, 1)

  const laser = createParty(humans === 1, [], 0, humans)
  until(laser, () => laser.phase === 'play', Array(humans).fill({ choice: 1, action: true }))
  const input = Array(humans).fill({})
  input[humans - 1] = { action: true }
  play(laser, input)
  for (let i = 0; i < humans; i++) assert.equal(laser.players[i].y > 0, i === humans - 1)
}

{
  const s = createParty(false, [], 0, 4)
  const order = s.board.order
  assert.equal(s.board.captain, order[0])
  assert.equal(s.board.initiative[order[0]], Math.max(...s.board.initiative))
  const split = Array(4).fill({ choice: 1 })
  split[order[0]] = split[order[1]] = { choice: 2 }
  const plurality = structuredClone(s)
  play(s, split)
  assert.equal(s.board.target, 2)
  split[order[1]] = { choice: 0 }
  play(plurality, split)
  assert.equal(plurality.board.target, 1)
}

{
  const s = createParty(false, [], 0, 4)
  const partial = structuredClone(s)
  play(partial, [{ choice: 2 }, { choice: 3 }])
  until(partial, () => partial.board.stage === 'roll', [])
  assert.equal(partial.board.target, 2)
  // Timeout fallback must finish even if nobody touches the controls.
  for (let i = 0; i < 8200 && s.phase !== 'final'; i++) play(s, [])
  assert.equal(s.phase, 'final')
  assert.ok(s.done.every(Boolean))
}
console.log('Missions, inputs, points, bot fill, votes and timeouts passed for crews of 1 to 8')

function fullCrew(pack, choice, size) {
  const s = createParty(false, [], pack, size)
  const inputs = Array(size).fill({ choice, action: true })
  until(s, () => s.phase === 'play', inputs)
  return s
}

for (let size = 5; size <= 8; size++) {
  const bash = fullCrew(0, 2, size)
  for (const p of bash.players) p.x += 12
  play(bash, [])
  assert.ok(bash.players.every(p => p.out > 0))
  until(bash, () => bash.players.every(p => !p.out), [])
  for (const p of bash.players) {
    assert.ok(Math.hypot(p.x, p.z) < bash.radius)
    assert.ok(bash.players.every(rival => rival === p || Math.hypot(p.x - rival.x, p.z - rival.z) >= .96))
  }

  const tag = fullCrew(2, 0, size)
  const it = new Set()
  while (tag.phase === 'play') {
    it.add(tag.it)
    play(tag, [])
  }
  assert.equal(it.size, size)

  for (const choice of [0, 1]) {
    const turbo = fullCrew(3, choice, size)
    const points = choice === 0 ? turbo.gates : turbo.outline
    for (let frame = 0; frame < 240; frame++) {
      play(turbo, turbo.players.map(p => {
        const goal = points[p.next]
        return { x: goal.x - p.x, z: goal.z - p.z }
      }))
    }
    assert.ok(turbo.players.every(p => p.score > 3))
  }
}

{
  const s = createParty(false, [], 1, 8)
  play(s, s.players.map((_, seat) => ({ choice: seat < 3 ? 0 : seat < 4 ? 1 : 2 })))
  assert.equal(s.board.target, 2)
  const eight = fullCrew(1, 2, 8)
  eight.players.forEach((p, i) => { p.score = i })
  eight.remaining = tick
  play(eight, [])
  assert.deepEqual(eight.winners, [7])
  assert.deepEqual(eight.players.map(p => p.points), [0, 1, 2, 3, 4, 5, 6, 7])
}
console.log('Large crews passed respawns, tag rotation, steering, voting and VIP checks')
