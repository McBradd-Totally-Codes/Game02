import { readyCrew } from './ready-crew.mjs'
import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { createParty, createPractice, stepParty } from '../site/game.js'
import { spouts } from '../site/challenges/trials.js'
import { pilotResult, roundTitle, teamLabel } from '../site/round-results.js'

const pilots = ['Cat', 'Rabbit', 'Fox', 'Bear', 'Frog', 'Panda', 'Wolf', 'Koala']
const title = (s, seat = 0, shared = s.local) => roundTitle(s, pilots, seat, shared)
const tick = 1 / 60
const press = { action: true }

function start(id, humans, mode) {
  const s = mode ? createParty(false, [], mode, humans) : createPractice(id, humans)
  if (mode) {
    // Start at the last frame of landing, before the host sets up this game.
    s.round = games.findIndex(game => game.id === id)
    s.lineup = [s.round, ...s.lineup.filter(i => i !== s.round)].slice(0, s.lineup.length)
    s.board.stage = 'land'
    s.remaining = 0
    stepParty(s, [], tick)
    readyCrew(s)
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
    'customs', 'nap', 'shutter', 'kernels', 'choir', 'dewdrop', 'hem', 'luggage',
    'lodestone', 'crackle', 'molt', 'springtail', 'snail', 'ember', 'lung', 'copper',
    'faultline', 'knuckle', 'gimbal', 'vane', 'inlay', 'caliper', 'whisker', 'spritz',
    'gondola', 'vapor', 'tiller', 'warren']) {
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

// An individual fit or complete set is earned independently of rank. A
// comparative voyage reward for partial work doesn't imply qualification.
for (const mode of [undefined, 'orbit']) {
  for (const [id, badge, none, two] of [
    ['hem', 'fitted', 'No fits', '2 pilots fitted!'],
    ['luggage', 'reunited', 'No perfect sets', '2 pilots matched all!']
  ]) {
    for (const qualify of [false, true]) {
      const s = start(id, 4, mode)
      s.event.phase = 'reveal'
      s.remaining = tick
      const [a, b, c] = s.players
      Object.assign(a, { score: 2, percent: '43.3%', correct: 2 })
      Object.assign(b, { score: qualify ? 6 : 3, [badge]: qualify, percent: qualify ? '75%' : '55%', correct: qualify ? 4 : 3 })
      if (qualify) Object.assign(c, { score: 6, [badge]: true, percent: '91.7%', correct: 4 })
      stepParty(s, [], tick)
      assert.equal(title(s), qualify ? two : none)
      assert.deepEqual(s.winners, qualify ? [1, 2] : [1])
      assert.equal(pilotResult(s, 0), id === 'hem' ? 'No fit · 43.3%' : '2/4 correct')
      if (qualify) assert.equal(pilotResult(s, 2), id === 'hem' ? 'Fitted · 91.7%' : 'All reunited')
    }
  }
}

// A final group that goes down together earns shared points, without a
// false claim that someone survived. An opening wipe has no winners.
for (const id of ['lodestone', 'molt', 'faultline', 'knuckle', 'gimbal', 'vane']) {
  for (const out of [0, 1]) {
    const s = start(id, 4)
    s.event.phase = 'reveal'
    s.event.done = true
    s.remaining = tick
    for (const p of s.players.slice(0, 2)) Object.assign(p, { score: 5, out })
    stepParty(s, [], tick)
    assert.equal(title(s), out ? 'Last fall tied!' : 'Shared survival!')
    assert.equal(pilotResult(s, 0), out ? 'Last fall' : 'Survived')
  }
}

{
  const s = start('choir', 4)
  s.winners = [0]
  s.players[0].samples = 2
  assert.equal(title(s), 'Best survey · You')
  s.winners.push(1)
  assert.equal(title(s), 'Best survey tied!')
  s.event.first = 10
  s.players[0].found = true
  assert.equal(title(s), 'First place tie!')
}
{
  const s = start('springtail', 4)
  s.winners = [1]
  s.players[1].finish = 11.2
  assert.equal(title(s), 'Rabbit is first!')
  assert.equal(pilotResult(s, 1), 'Delivered')
  s.winners.push(2)
  assert.equal(title(s), 'First place tie!')
}
{
  const s = start('dewdrop', 4)
  Object.assign(s.players[0], { score: 4, lost: 2 })
  assert.equal(pilotResult(s, 0), '4 drops · 2 lost')
}
{
  const s = start('crackle', 4)
  play(s, ({ event: e }) => e.phase === 'live' ? [{ action: true, token: e.token, response: .15 }] : [])
  assert.equal(pilotResult(s, 0), '4 wrenches')
}
for (const id of ['snail', 'ember', 'lung', 'copper', 'tiller', 'warren']) {
  const s = start(id, 5)
  for (const p of s.players.slice(2, 4)) Object.assign(p, { helped: true, score: 4 })
  s.winners = [2, 3]
  assert.equal(title(s), 'Team 2 wins!')
  assert.equal(pilotResult(s, 2), 'Helped')
  assert.equal(pilotResult(s, 4), 'No help')
  s.winners.push(0)
  assert.equal(title(s), 'Teams tied!')
}

// Two separate duel wins aren't a tie. Only equal ticks in the same
// duel share that result. The odd pilot's opponent never earns points.
{
  const s = start('whisker', 5, 'orbit')
  play(s, ({ event: e }) => {
    if (e.phase !== 'live' || e.age < .43) return []
    return [.41, .27, .27, .28, .1].map(response => ({
      action: !e.bend, alt: !!e.bend, response, token: e.token
    }))
  })
  assert.deepEqual(s.winners, [1, 2, 3, 4])
  assert.equal(title(s), '4 pilots scored!')
  assert.deepEqual(s.players.map((_, i) => pilotResult(s, i)),
    ['Too slow', 'Duel won', 'Duel tied', 'Duel tied', 'Duel won'])
  assert.equal(s.fuel, 2)
  assert.equal(s.event.rival.score, undefined)
}

// The last plug alone cannot decide the five-trial result. The fourth
// settled plug lights the target and the fifth cannot award fuel again.
{
  const s = start('spritz', 4, 'flash')
  play(s, ({ event: e }) => {
    if (e.wave === 4) assert.equal(s.fuel, 2)
    if (e.phase !== 'live' || e.age < .7) return []
    const { x, z } = spouts[e.crack]
    return [0, 1].map(i => ({
      action: true, token: e.token, history: [[0, x, z]], response: i === Number(e.wave < 3) ? .55 : .7
    }))
  })
  assert.deepEqual(s.winners, [1])
  assert.equal(title(s), 'Rabbit wins!')
  assert.equal(pilotResult(s, 0), '2/5 plugs')
  assert.equal(pilotResult(s, 1), '3/5 plugs')
  assert.equal(s.fuel, 2)
}

// A provisional drawing or dish adjustment can still lose points.
// Crossing the target before the last correction must not light it.
for (const id of ['inlay', 'caliper']) {
  for (const keep of [false, true]) {
    const s = start(id, 4, 'orbit')
    const max = id === 'inlay' ? 120 : 32
    for (const p of s.players) {
      p.preview = max
      if (id === 'inlay') p.quality = '2'.repeat(60)
      else p.dishes = structuredClone(s.event.model)
    }
    play(s, (_, frame) => {
      assert.equal(s.fuel, 0)
      assert.equal(s.lit[s.round], false)
      if (frame === 790 && !keep) for (const p of s.players.slice(1)) p.preview = 0
      return []
    })
    assert.equal(s.fuel, keep ? 2 : 0)
    assert.equal(s.lit[s.round], keep)
    assert.deepEqual(s.winners, keep ? [0, 1, 2, 3] : [0])
    assert.equal(pilotResult(s, 0), id === 'inlay' ? '60/60 marks' : '4/4 matched')
  }
}

// Assign crossing times at the end of transit. Only Gondola distinguishes
// the first 0.4 s block. Every timely escape counts in Vent Crawl.
for (const id of ['gondola', 'vapor']) {
  const s = start(id, 4)
  play(s, (_, frame) => {
    if (frame === 839) {
      s.players[0].finish = 600
      s.players[1].finish = 623
      s.players[2].finish = 624
    }
    return []
  })
  const race = id === 'gondola'
  assert.deepEqual(s.winners, race ? [0, 1] : [0, 1, 2])
  assert.equal(title(s), race ? 'First place tie!' : '3 pilots escaped!')
  assert.equal(teamLabel(s, 0), '')
  assert.equal(pilotResult(s, 2), race ? 'Reached tower' : 'Escaped')
  assert.equal(pilotResult(s, 3), race ? '0/4 trays' : 'Caught')
}

// Tied crews split the pot among just the contributing pilots. The third
// member of the second boat or nursery earns no share by sitting still.
for (const id of ['tiller', 'warren']) {
  const s = start(id, 5, 'orbit')
  s.circuit.bank = 13
  play(s, (_, frame) => {
    if (frame === 839) {
      for (const [i, t] of s.event.teams.entries()) {
        if (id === 'tiller') t.finish = 600 + i * 23
        else Object.assign(t, { cuts: 1, breach: 660 })
      }
      for (const p of s.players.slice(0, 4)) p.helped = true
    }
    return []
  })
  assert.deepEqual(s.winners, [0, 1, 2, 3])
  assert.equal(title(s), 'Teams tied!')
  assert.equal(s.circuit.bank, 1)
  assert.deepEqual(s.circuit.round, [13, 13, 13, 13, 2])
  assert.deepEqual(s.players.map(p => p.bonus), [1, 1, 1, 1, 0])
  assert.equal(s.fuel, 2)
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
