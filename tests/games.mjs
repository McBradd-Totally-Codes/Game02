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
