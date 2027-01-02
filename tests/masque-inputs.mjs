import assert from 'node:assert/strict'
import { cameoScore, rotate, role, silk } from '../site/challenges/masque.js'

// Repeat each Practice course across devices, Replay and Swap jobs.
export const seeds = { canopy: 120 / 1024, turncoat: 22 / 1024, cameo: 19 / 1024, silkrun: 253 / 1024 }

export async function drive({ game, miss, swapped, read, until, move, act, device }) {
  const wait = test => until(({ players: [p], event: e }) => test(p, e))
  const next = (s, ticks = 5) => wait((p, e) => e.tick >= s.event.tick + ticks)
  const start = await read()
  assert.equal(start.id, game)
  assert.equal(start.event.phase, 'live')

  if (game === 'canopy') {
    // Clear the rim before the shadows land. Hop through the shock rings.
    await move(0, miss ? 1 : -1)
    if (miss) await wait(p => p.out)
    else {
      await wait(p => p.z <= 1.2)
      await move(0, 0)
      for (let n = 1; n <= 5; n++) {
        const shadow = await wait((p, e) => e.end || p.out ||
          e.weights.some(w => w.at > e.tick && w.at - e.tick <= 32))
        const { event: e, players: [p] } = shadow
        if (e.end) break
        assert.ok(!p.out && !p.cooldown)
        const weight = e.weights.find(w => w.at > e.tick)
        await act()
        const airborne = await wait(p => p.hop && p.attempt === n)
        assert.ok(airborne.event.tick < weight.at)
        const impact = await wait((p, e) => e.tick >= weight.at)
        assert.ok(impact.players[0].hop && !impact.players[0].out && !impact.players[0].stun)
      }
    }
    return ({ players: [p], event: e }) => {
      assert.ok(p.awake)
      assert.equal(p.score, miss ? 0 : 5)
      if (miss) assert.equal(p.cause, 'rim')
      else assert.ok(!p.out && p.attempt === e.weights.filter(w => w.at <= e.end).length && p.attempt > 0)
    }
  }

  if (game === 'turncoat') {
    let s = start
    if (miss) {
      // Follow the curl away from the flower instead of compensating for it.
      await move(s.event.turn, 0)
      await wait(p => p.z > 3.4)
    } else {
      while (!s.players[0].catches && s.event.tick < 720) {
        const { players: [p], event: e } = s
        const flower = e.prize.taken ? e.next : e.prize
        assert.ok(flower)
        // Lead the visible flight and undo the current quarter turn.
        const x = flower.x + 15 * flower.vx - p.x
        const z = flower.z + 15 * flower.vz - p.z
        const stick = rotate(Math.sign(x), Math.sign(z), -e.turn)
        await move(stick.x, stick.z)
        s = await next(s)
      }
      assert.ok(s.players[0].catches)
    }
    return ({ players: [p] }) => {
      assert.ok(p.awake)
      assert.equal(p.score, p.catches)
      assert.ok(miss ? !p.catches : p.catches > 0 && p.strike > 0)
    }
  }

  if (game === 'cameo') {
    // Wait for the dais to settle. Fan on the way in, then turn to the hoop.
    let s = await wait((p, e) => e.tick >= 700)
    const axis = delta => Math.abs(delta) > .2 ? Math.sign(delta) : 0
    if (miss) await move(0, 1)
    else while (s.event.tick < 825) {
      const { players: [p], event: e } = s
      await move(axis(e.dais.x - p.x), axis(e.dais.z - p.z))
      if (!p.attempt && e.tick >= 740) await act()
      s = await next(s, 3)
    }
    if (miss) {
      await wait((p, e) => e.tick >= 740)
      await act()
    } else {
      await move(0, 1)
      await wait((p, e) => e.tick >= 838)
    }
    return state => {
      const { players: [p], event: e } = state
      assert.ok(p.awake && !p.windup)
      assert.equal(p.attempt, 1)
      assert.equal(p.score, cameoScore(e, p))
      if (miss) assert.equal(p.band, 0)
      else assert.ok(p.facing && p.band >= 2)
    }
  }

  assert.equal(game, 'silkrun')
  assert.equal(role(start, 0), swapped ? 'Guard' : 'Courier')
  const side = start.event.side
  // Wait for the defenders to start moving before choosing the near arch.
  if (start.event.tick < 16) await wait((p, e) => e.tick >= 16)
  // The guard closes the near arch or lunges away from the approaching
  // sash. The courier bursts around the first partition or runs into it.
  const x = swapped === miss ? (swapped ? -side : side) : 0
  const z = swapped && !miss ? 1 : -1
  await move(x, z)
  await wait(p => p.vz && p.awake)
  await act()
  const commit = await wait(p => p.attempt === 1)
  assert.ok(swapped ? commit.players[0].windup : commit.players[0].burst)
  const wall = start.event.walls[0]
  const passed = p => p.x * side >= wall.half + silk.body + .77
  if (device === 'mouse') {
    // The pointer marks a floor position. Keep it ahead of the pilot,
    // including when a recovering guard reaches the outer rail.
    let s = commit
    while (!s.event.end && s.event.tick < 830) {
      const p = s.players[0]
      if (!swapped || !p.windup && !p.lunge && !p.stun) {
        await move(!swapped && passed(p) ? 0 : x, z)
      }
      s = await wait((p, e) => e.end || e.tick >= s.event.tick + 4)
    }
  } else if (!swapped && !miss) {
    await wait((p, e) => e.end || passed(p))
    await move(0, -1)
  }
  await wait((p, e) => e.end || e.tick >= 838)
  return ({ players: [p], event: e }) => {
    assert.ok(e.end && p.awake)
    assert.equal(p.attempt, 1)
    if (!swapped && miss) assert.ok(['time', 'tag'].includes(e.outcome))
    else assert.equal(e.outcome, swapped === miss ? 'gate' : 'tag')
    assert.equal(p.score, miss ? 0 : 5)
    if (swapped) assert.equal(p.miss > 0, miss)
    else assert.equal(p.bursts, 1)
  }
}
