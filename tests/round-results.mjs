import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { createParty, createPractice, stepParty } from '../site/game.js'
import { roundTitle, teamLabel } from '../site/round-results.js'

const pilots = ['Cat', 'Rabbit', 'Fox', 'Bear', 'Frog', 'Panda', 'Wolf', 'Koala']
const title = (s, seat = 0, shared = s.local) => roundTitle(s, pilots, seat, shared)
const tick = 1 / 60
const press = { action: true }

function start(id, humans, mode) {
  const s = mode ? createParty(false, [], mode, humans) : createPractice(id, humans)
  if (mode) {
    // Start at the last frame of landing, before the host sets up this game.
    s.round = games.findIndex(game => game.id === id)
    s.lineup = [s.round, ...s.lineup.filter(i => i !== s.round)]
    s.board.stage = 'land'
    s.remaining = 0
    stepParty(s, [], tick)
  }
  assert.equal(s.id, id)
  assert.equal(s.phase, 'ready')
  stepParty(s, [], 3)
  return s
}

function play(s, inputs = () => []) {
  for (let f = 0; f < 840; f++) stepParty(s, inputs(s, f), tick)
  assert.equal(s.phase, s.leg === s.lineup.length - 1 ? 'final' : 'break')
  assert.equal(title(JSON.parse(JSON.stringify(s))), title(s))
  return s
}

// Idle humans cannot borrow a bot's victory. With no bots nobody scores.
for (let n = 1; n <= 8; n++) {
  for (const id of ['jelly', 'flutes', 'eclipse', 'circus', 'latch', 'suds', 'gobble', 'snore',
    'customs', 'nap', 'shutter', 'kernels']) {
    const s = play(start(id, n))
    assert.ok(s.players.slice(0, n).every(p => p.score === 0), id)
    assert.ok(s.winners.every(i => i >= n && s.players[i].score > 0), id)
    if (n >= 4) {
      assert.deepEqual(s.winners, [], id)
      assert.equal(title(s), 'No score', id)
    }
  }
}

// Answer each new breath exactly once, using just the visible target.
function flutes(s, teams) {
  const input = []
  if (s.event.age === 0) {
    for (const i of teams) {
      const { seats, target } = s.event.teams[i]
      seats.forEach((seat, j) => {
        input[seat] = j < target - seats.length ? { alt: true } : press
      })
    }
  }
  return input
}

for (let n = 4; n <= 8; n++) {
  for (const mode of [undefined, 'orbit']) {
    const s = start('flutes', n, mode)
    const team = s.event.teams.at(-1)
    const index = s.event.teams.length - 1
    const gear = s.players.map(p => p.gear?.slice())
    play(s, s => flutes(s, [index]))
    assert.equal(team.seats.length, 2 + n % 2)
    assert.deepEqual(s.winners, team.seats)
    assert.equal(team.score, 12)
    for (const i of team.seats) {
      assert.equal(s.players[i].score, team.score)
      assert.equal(teamLabel(s, i), 'Team ' + (index + 1))
      assert.equal(s.players[i].bonus, Number(!!mode))
      assert.equal(s.players[i].wins ?? 0, Number(!!mode))
    }
    assert.equal(title(s), 'Team ' + (index + 1) + ' wins!')
    assert.deepEqual(s.players.map(p => p.gear), gear)
  }
  const tie = play(start('flutes', n), s => flutes(s, [0, 1]))
  assert.equal(title(tie), 'Teams tied!')
  assert.deepEqual(tie.winners, tie.event.teams.slice(0, 2).flatMap(t => t.seats))
}

// A trio can play short-handed. Only contributors share the total and pot.
{
  const s = start('flutes', 5, 'orbit')
  s.circuit.bank = 13
  s.event.teams[1].target = 4
  play(s, (_, f) => f ? [] : [{}, {}, { alt: true }, { alt: true }])
  assert.deepEqual(s.players.map(p => p.score), [0, 0, 2, 2, 0])
  assert.deepEqual(s.winners, [2, 3])
  assert.equal(title(s), 'Team 2 wins!')
  assert.deepEqual(s.players.map(p => p.bonus), [0, 0, 1, 1, 0])
  assert.deepEqual(s.circuit.round, [2, 2, 16, 16, 2])
  assert.equal(s.circuit.bank, 1)
}

// No win, extra step or pot on zero. Keep the finder's separate Pip tiebreak.
for (const id of ['signals', 'flutes', 'snore', 'kernels']) {
  const s = start(id, 4, 'orbit')
  s.circuit.bank = 15
  s.circuit.finder = 2
  play(s)
  assert.equal(title(s), 'No score')
  assert.deepEqual(s.winners, [])
  assert.ok(s.players.every(p => !p.wins && !p.bonus && !p.points))
  assert.equal(s.circuit.bank, 15)
  assert.equal(s.circuit.carrier, 2)
  assert.deepEqual(s.circuit.round, [2, 2, 2, 2])
}

// Last active bubble beats a duck even with fewer beads. Two survivors share 7.
for (const tie of [false, true]) {
  const s = start('suds', 4)
  s.remaining = tick
  Object.assign(s.players[0], { score: 6, beads: 6, eligible: true, skins: 0 })
  for (const p of s.players.slice(1, tie ? 3 : 2)) {
    Object.assign(p, { score: 1, beads: 1, eligible: true, x: 0, z: 0 })
  }
  stepParty(s, [], tick)
  assert.deepEqual(s.winners, tie ? [1, 2] : [1])
  assert.equal(s.players[1].score, 7)
  assert.equal(title(s), tie ? 'Bubbles tied!' : 'Rabbit wins!')
}

// Same-frame finishers share first place. The next frame is too late.
for (const tie of [false, true]) {
  const s = start('latch', 4)
  for (const p of s.players) Object.assign(p, { grips: 9, score: 9, near: true })
  stepParty(s, tie ? [press, press] : [press], tick)
  s.players[2].near = true
  stepParty(s, [{}, {}, press], tick)
  play(s)
  assert.deepEqual(s.winners, tie ? [0, 1] : [0])
  assert.equal(s.players[2].score, 10)
  assert.equal(title(s), tie ? 'First place tie!' : 'You’re first!')
  assert.equal(title(s, 0, true), tie ? 'First place tie!' : 'Cat is first!')
}

{
  const s = start('gobble', 4)
  const p = s.players[1]
  p.pile = 12 - s.event.front
  play(s, (_, f) => f ? [] : [{}, press])
  assert.equal(title(s), 'Rabbit is first!')
  assert.equal(p.score, 13)
  const progress = play(start('gobble', 4), (_, f) => f ? [] : [press])
  assert.equal(title(progress), 'You win!')
  assert.equal(progress.players[0].score, 1)
}

// Resolve each side of the horn, with an idle mouse excluded even on draws.
for (const meter of [-1, 0, 1]) {
  const s = start('snore', 4)
  Object.assign(s.event, { sleeper: 2, meter })
  for (const p of s.players.slice(0, 3)) p.played = true
  play(s)
  assert.equal(teamLabel(s, 2), 'Sleeper')
  assert.equal(teamLabel(s, 0), 'Mice')
  assert.equal(title(s), ['Sleeper wins!', 'Sides tied!', 'Mice win!'][meter + 1])
  assert.deepEqual(s.winners, [[2], [0, 1, 2], [0, 1]][meter + 1])
}

// The final title and rematch badges follow VIP standings even when a different
// team won the last minigame.
for (const mode of ['orbit', 'pairs', 'chart', 'flash']) {
  const s = start('flutes', 4, mode)
  s.leg = s.lineup.length - 1
  s.players[0].cores = 10
  play(s, s => flutes(s, [1]))
  assert.equal(s.players[2].wins, 1)
  assert.deepEqual(s.winners, mode === 'pairs' ? [0, 1] : [0])
  assert.equal(title(s), mode === 'pairs' ? 'Shared VIP!' : 'You’re VIP!')
  const replay = createParty(false, s.winners, mode, 4)
  assert.deepEqual(replay.players.map(p => p.badge), [true, mode === 'pairs', false, false])
}
console.log('Partner and side wins, ties, qualification, no-score rounds and VIP standings passed')
