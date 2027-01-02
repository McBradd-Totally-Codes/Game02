import assert from 'node:assert/strict'
import { drumPose, whaleCrew } from '../site/challenges/fairground.js'

// The seal is right of center and the wind blows left. The short,
// leftward shot misses even if the last steering sample arrives late.
export const seeds = { postmark: 30 / 64 }

export async function drive({ game, miss, until, move, act }) {
  const wait = test => until(({ players: [p], event: e }) => test(p, e))

  if (game === 'guyline') {
    const attempts = miss ? 1 : 3
    for (let grip = 0; grip < attempts; grip++) {
      const { event } = await wait(p => !p.leap && p.grip === grip)
      const side = event.rungs[grip + 1].side * (miss ? -1 : 1)
      await move(side, 0)
      await wait(p => p.hand === side)
      await move(0, 0)
      await act()
      const { players: [p] } = await wait(p => p.leap)
      assert.equal(p.leap.side, side)
      assert.equal(p.leap.hit, !miss)
      await wait(p => !p.leap)
    }
    return ({ players: [p], event }) => {
      assert.equal(p.grip, miss ? 0 : attempts)
      assert.equal(p.score, event.rungs[p.grip].height)
      assert.ok(miss ? p.miss > 0 : p.strike > 0)
    }
  }

  if (game === 'drumskin') {
    // Observe the approaching knot twice. Estimate time to contact from
    // its recent motion, without consulting the scheduled crossing.
    const strikes = miss ? 1 : 4
    for (let slot = 0; slot < strikes; slot++) {
      let previous
      await wait((p, e) => {
        const pose = drumPose(e, p)
        if (pose.slot !== slot || pose.age < 8) return false
        if (miss) return true
        const sample = { tick: p.tick, x: pose.knot.x }
        if (!previous) previous = sample
        const elapsed = sample.tick - previous.tick
        if (elapsed < 3) return false
        const speed = (previous.x - sample.x) / elapsed
        previous = sample
        return speed > 0 && sample.x / speed <= 13
      })
      await act()
      await wait(p => p.swung[slot] >= 0)
    }
    return ({ players: [p] }) => {
      assert.equal(p.swung.filter(tick => tick >= 0).length, strikes)
      assert.equal(p.count, miss ? 0 : strikes)
      assert.equal(p.kites, miss ? 0 : (1 << strikes) - 1)
      assert.equal(p.score, p.count)
      if (miss) assert.ok(p.miss > p.swung[0])
    }
  }

  if (game === 'postmark') {
    // Only the local compass, cord length, seal and pennant are needed.
    const { event: { seal, wind } } = await wait(p => p.tick > 0)
    const offset = seal.x - wind
    const bearing = miss ? -.48 : Math.atan2(offset, -seal.z)
    const range = miss ? 2.5 : Math.hypot(offset, seal.z)
    const direction = miss ? -1 : 1
    await move(direction, 0)
    await wait(p => direction * (p.bearing - bearing) >= -.003)
    await move(0, 0)
    await move(0, -direction)
    await wait(p => direction * (p.range - range) >= -.01)
    await move(0, 0)
    await act()
    const { players: [shot] } = await wait(p => p.landing)
    assert.ok(shot.locked && shot.sent <= 720)
    return ({ players: [p] }) => {
      assert.equal(p.sent, shot.sent)
      assert.deepEqual(p.landing, shot.landing)
      assert.equal(p.cm, shot.cm)
      if (miss) {
        assert.equal(p.cm, null)
        assert.equal(p.score, 0)
      } else {
        assert.ok(p.cm != null && p.cm <= 30, 'Distance from seal: ' + p.cm)
        assert.ok(p.score === 3 || p.score === 6)
      }
    }
  }

  if (game === 'skywhale') {
    // Keep pumping until the final stroke window. The idle partner
    // shares the bot's crew total but earns nothing personally.
    let strokes = 0
    if (!miss) {
      for (;;) {
        const { players: [pump] } = await wait(p => p.tick >= 775 || p.tick - p.strike >= 7)
        if (pump.tick >= 775) break
        await act()
        strokes++
        await wait(p => p.pumps === strokes)
      }
    }
    return state => {
      const { own, partner, total, best } = whaleCrew(state, 0)
      assert.equal(own, strokes)
      assert.ok(partner > 0)
      assert.equal(total, own + partner)
      if (!miss) assert.ok(own > 0 && total >= best)
      assert.equal(state.players[0].score, miss ? 0 : 5)
    }
  }

  assert.fail('Unknown Fairground game ' + game)
}
