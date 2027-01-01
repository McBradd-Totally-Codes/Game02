import assert from 'node:assert/strict'
import { dimpleFace, role } from '../site/challenges/rimworks.js'

export const seeds = { dimple: 79 / 2 ** 32 }

const compass = [[0, -1], [1, 0], [0, 1], [-1, 0]]

export async function rimworks({ game, miss, swapped, read, until, move, act }) {
  const start = await read()
  const wait = async test => (await until(({ players: [p], event }) => test(p, event))).players[0]
  assert.equal(start.players[0].score, 0)
  assert.equal(start.players[0].helped, false)

  async function cape() {
    if (miss) {
      // Holding the correct direction through the glide cannot start a fold.
      await move(...compass[start.players[0].next])
      const p = await wait(p => p.tick >= 80)
      assert.equal(p.lift, 1)
      assert.equal(p.last, p.next)
      assert.equal(p.turns, 0)
      return
    }
    for (const lift of [1, 2]) {
      for (let n = 0; n < 4; n++) {
        const p = await wait(p => p.lift === lift && !p.cooldown)
        await move(...compass[p.next])
        const folded = await wait(q => q.turns > p.turns)
        assert.equal(folded.next, (p.next + 1) % 4)
        assert.equal(folded.turns, p.turns + 1)
        assert.ok(folded.cooldown > 0)
      }
      await move(0, 0)
    }
  }

  async function pump() {
    assert.equal(role(start, 0), swapped ? 'Crew' : 'Operator')
    await move(-1, 0)
    await wait(p => p.loaded)
    if (miss) {
      // Release the handle before crossing the discharge detent.
      await move(0, 0)
      const p = await wait(p => p.handle === 0)
      assert.ok(p.loaded && !p.strokes)
      return
    }
    for (;;) {
      const state = await until(({ players: [p], event }) => event.winner || p.loaded && !p.cooldown)
      if (state.event.winner) break
      const p = state.players[0]
      await move(1, 0)
      const pushed = await wait((q, e) => e.winner || q.strokes > p.strokes)
      assert.equal(pushed.strokes, p.strokes + 1)
      assert.equal(pushed.loaded, false)
      assert.ok(pushed.helped)
      await move(-1, 0)
    }
  }

  async function skip() {
    for (let flight = 0; flight < 4; flight++) {
      const p = await wait(p => p.flight === flight)
      await move(miss ? -p.side : p.side, 0)
      const heel = await wait(q => q.ready && q.air >= 12)
      assert.equal(heel.lean, miss ? -heel.side : heel.side)
      await act()
      const flex = await wait(q => q.used >= 0)
      assert.equal(flex.strokes, miss ? 0 : flight + 1)
      if (miss) {
        assert.ok(flex.miss > heel.tick && !flex.speed)
        return
      }
      assert.ok(flex.speed > 0 && flex.strike > heel.tick)
    }
  }

  async function duel() {
    if (miss) {
      // Keep accelerating through the hollow instead of braking.
      await move(1, 0)
      const p = await wait(p => p.miss > 0)
      assert.equal(p.balls[0].seat, -1)
      assert.ok(p.balls[0].vx > 1.25)
      return
    }
    let p = start.players[0]
    while (p.finish == null) {
      if (p.flip) {
        await move(0, 0)
        p = await wait(q => q.face === 1)
        continue
      }
      // Lead the bead by nine ticks to brake before it reaches the hollow.
      const index = p.balls.findIndex(b => b.seat < 0)
      const b = p.balls[index], h = dimpleFace(p.face).holes[index]
      const x = h.x - b.x - .15 * b.vx, z = h.z - b.z - .15 * b.vz
      if (Math.abs(x) > Math.abs(z)) await move(Math.sign(x), 0)
      else await move(0, Math.sign(z))
      p = await wait(q => q.tick >= p.tick + 8 || q.flip || q.finish != null)
    }
    assert.equal(p.face, 1)
    assert.deepEqual(p.balls.map(b => b.seat), [0, 1])
  }

  try {
    if (game === 'corkscrew') await cape()
    else if (game === 'bellows') await pump()
    else if (game === 'pumice') await skip()
    else if (game === 'dimple') await duel()
    else assert.fail('Unknown Rimworks game ' + game)
  } finally {
    await move(0, 0)
  }

  return ({ players: [p, rival], event }) => {
    // An unbraked bead can still settle later, after bouncing off the rim.
    if (game !== 'dimple' || !miss) assert.equal(p.helped, !miss)
    if (miss) assert.equal(p.score, 0)
    if (game === 'corkscrew') {
      assert.equal(p.turns, miss ? 0 : 8)
      assert.equal(p.angle, p.turns * Math.PI / 2)
      assert.equal(p.score, p.turns)
    } else if (game === 'bellows') {
      assert.equal(event.solo, Number(swapped))
      assert.equal(event.winner, event.divider === 1 ? 'solo' : event.divider === -1 ? 'crew' : 'held')
      if (miss) assert.equal(p.strokes, 0)
      else {
        assert.ok(p.strokes > 0)
        assert.equal(p.score, event.winner === 'held' ? 2 : 5)
        if (event.winner !== 'held') assert.equal(event.winner, swapped ? 'crew' : 'solo')
      }
    } else if (game === 'pumice') {
      assert.equal(p.flight, 3)
      assert.equal(p.strokes, miss ? 0 : 4)
      assert.equal(p.score, Math.floor(p.distance * 10))
      assert.ok(miss ? !p.distance : p.distance > 0)
    } else if (miss) {
      assert.equal(p.finish, null)
      assert.ok(p.miss > 0)
    } else {
      assert.ok(p.finish > 0 && p.finish <= 792)
      assert.ok(rival.finish == null || Math.floor(p.finish / 24) <= Math.floor(rival.finish / 24))
      assert.equal(p.score, 5)
    }
  }
}
