import assert from 'node:assert/strict'
import { readyPilot } from '../site/game.js'

// Confirm each human through the simulation, leaving the full countdown
// for the caller. Voyage fixtures must arrive with all bots already ready.
export function readyCrew(s) {
  assert.equal(s.phase, 'brief', s.id)
  assert.equal(s.remaining, 30)
  assert.deepEqual(s.readySeats, s.players.map((_, i) => i >= s.humans))
  for (let seat = 0; seat < s.humans; seat++) {
    assert.equal(readyPilot(s, seat), true)
    if (seat + 1 < s.humans) assert.equal(s.phase, 'brief')
  }
  assert.equal(s.phase, 'ready')
  assert.equal(s.remaining, 3)
  assert.ok(!('readySeats' in s))
}
