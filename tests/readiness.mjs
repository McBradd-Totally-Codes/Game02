import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { createParty, createPractice, readyPilot, replayPractice, stepParty } from '../site/game.js'
import { join } from './private-votes.mjs'

const tick = 1 / 60
const held = Array(8).fill({ action: true, alt: true, choice: 1, x: 1, z: -1 })

function travel(s) {
  assert.equal(s.phase, 'board')
  assert.equal(readyPilot(s, 0), false)
  for (let frame = 0; frame < 1800 && s.phase === 'board'; frame++) stepParty(s, held, tick)
  assert.equal(s.phase, 'brief')
  assert.equal(s.remaining, 30)
  assert.equal(s.id, games[s.lineup[s.leg]].id)
  assert.deepEqual(s.readySeats, s.players.map((_, i) => i >= s.humans))
}

function countdown(s) {
  assert.equal(s.phase, 'ready')
  assert.equal(s.remaining, 3)
  assert.equal(s.readySeats, undefined)
  assert.equal(readyPilot(s, 0), false)
  for (let frame = 0; frame < 179; frame++) stepParty(s, held, tick)
  assert.equal(s.phase, 'ready')
  stepParty(s, held, tick)
  assert.equal(s.phase, 'play')
  assert.equal(s.remaining, 14)
  assert.equal(readyPilot(s, 0), false)
  assert.ok(s.players.every(p => !p.score))
}

// Every seat takes a turn being the last to confirm, including the host.
// Wingmates fills the empty half of an odd pair with an already-ready bot.
for (const mode of ['orbit', 'chart', 'pairs', 'flash']) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = createParty(humans === 1, [], mode, humans)
    travel(s)
    if (mode === 'pairs') assert.equal(s.players.length, Math.max(4, humans + humans % 2))
    for (const seat of [-1, humans, 1.5, '0', null, undefined, NaN]) {
      assert.equal(readyPilot(s, seat), false)
    }
    for (let last = 0; last < humans; last++) {
      const trial = structuredClone(s)
      for (let i = 1; i <= humans; i++) {
        const seat = (last + i) % humans
        assert.equal(trial.phase, 'brief')
        assert.equal(trial.remaining, 30)
        assert.equal(trial.readySeats[seat], false)
        assert.equal(readyPilot(trial, seat), true)
        assert.equal(readyPilot(trial, seat), false)
      }
      countdown(trial)
    }

    // Timed-out and partial crews get a full countdown. During the reading
    // period only the clock can change, including on a game with private data.
    if (humans > 1) assert.equal(readyPilot(s, humans - 1), true)
    const frozen = structuredClone(s)
    for (let frame = 0; frame < 1799; frame++) stepParty(s, held, tick)
    assert.deepEqual({ ...s, remaining: 30 }, frozen)
    stepParty(s, held, tick)
    countdown(s)
  }
}

// Every guest sees the same ready list and clock. Starting the countdown
// removes the list from the wire without exposing private minigame state.
{
  const s = createParty(false, [], 'pairs', 7)
  s.round = s.lineup[0] = games.findIndex(g => g.id === 'chorus')
  s.id = games[s.round].id
  travel(s)
  const room = await join(s.humans)
  try {
    for (const seat of [4, 1, 6, 0, 5, 3, 2]) {
      assert.ok(readyPilot(s, seat))
      for (const guest of room.sync(s)) {
        assert.equal(guest.phase, s.phase)
        assert.equal(guest.remaining, s.remaining)
        assert.deepEqual(guest.readySeats, s.readySeats)
        assert.equal(guest.event.private, undefined)
      }
    }
    countdown(s)
  } finally {
    room.close()
  }
}

// Both keys on a shared keyboard belong to separate pilots. Run a full
// Flash and a rematch, with a fresh confirmation required on every leg.
{
  const s = createParty(false, [], 'flash', 2)
  s.local = true
  s.lineup = ['signals', 'forge', 'bluff', 'chorus', 'stars'].map(id => games.findIndex(g => g.id === id))
  s.round = s.lineup[0]
  s.id = games[s.round].id
  for (let leg = 0; leg < 5; leg++) {
    assert.equal(s.leg, leg)
    travel(s)
    assert.equal(readyPilot(s, 1), true)
    stepParty(s, held, 15)
    assert.equal(s.remaining, 15)
    assert.deepEqual(s.readySeats, [false, true, true, true])
    assert.equal(readyPilot(s, 0), true)
    countdown(s)
    stepParty(s, [], tick)
    if (!leg) {
      // The old presses cannot score. A new one on green still can.
      assert.equal(s.players[0].score, 0)
      stepParty(s, [{ action: true }], tick)
      assert.equal(s.players[0].score, 1)
    }
    for (let frame = 0; frame < 840 && s.phase === 'play'; frame++) stepParty(s, [], tick)
    assert.equal(s.phase, leg === 4 ? 'final' : 'break')
    assert.equal(readyPilot(s, 1), false)
    if (s.phase === 'break') stepParty(s, [], 3)
  }
  const again = createParty(false, s.winners, 'flash', 2)
  again.local = true
  travel(again)
  assert.deepEqual(again.readySeats, [false, false, true, true])
}

// Practice already gives the player an untimed guide before Play.
const practice = createPractice('chime')
countdown(practice)
for (let frame = 0; frame < 840; frame++) stepParty(practice, [], tick)
assert.equal(practice.phase, 'final')
countdown(replayPractice(practice))
countdown(replayPractice(practice, true))
console.log('Voyage readiness passed for 1–8 humans, bots, shared keyboard, timers, rematch and Practice')
