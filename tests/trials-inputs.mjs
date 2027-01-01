import assert from 'node:assert/strict'
import { river, spouts, rim } from '../site/challenges/trials.js'

export async function trials({ game, device, page, read, until, point, move, act, miss }) {
  const { event: e, players: [start] } = await read()
  const wait = async test => (await until(({ players: [p], event }) => test(p, event))).players[0]
  const stop = () => move(0, 0)
  const cue = text => page.waitForFunction(text => document.querySelector('#cue').textContent === text, text)
  assert.equal(start.score, 0)

  try {
    if (game === 'inlay') {
      assert.equal(start.quality, '0'.repeat(60))
      assert.deepEqual([start.next, start.stray, start.preview], [0, 0, 0])
      if (miss) {
        await move(0, 1)
        await wait(p => p.stray > 0)
      } else if (device === 'mouse') {
        // The nozzle stops at the cursor. Refresh its destination along
        // each straight as well as on the turns.
        let p = start
        while (p.quality[59] !== '2') {
          const mark = river[Math.min(60, p.next + 2)]
          await point(mark.x, mark.z)
          p = await wait(q => q.next > p.next || q.quality[59] === '2')
        }
      } else {
        // Follow the next visible mark through both bends. Keys can only
        // point along eight headings, so wait for a real change in angle.
        let heading
        let p = start
        while (p.quality[59] !== '2') {
          const mark = river[Math.min(60, p.next + 1)]
          const angle = Math.atan2(mark.z - p.z, mark.x - p.x)
          const next = device === 'keyboard' ? Math.round(angle * 4 / Math.PI) * Math.PI / 4 : angle
          if (heading === undefined || Math.cos(heading - next) < .99) {
            heading = next
            await move(Math.cos(next), Math.sin(next))
          }
          p = await wait(q => q.copper > p.copper)
        }
      }
      await stop()
      const released = (await read()).event.time
      const parked = await wait((_, event) => event.time > released + .15)
      assert.equal(parked.score, 0)
      await cue(parked.preview + '/120' + (miss ? ' · Stray' : ''))
      return ({ players: [p] }) => {
        const marks = [...p.quality].reduce((sum, value) => sum + Number(value), 0)
        assert.equal(p.score, Math.max(0, marks - p.stray))
        assert.equal(p.preview, p.score)
        assert.equal(p.score, parked.preview)
        assert.equal(p.next, miss ? 0 : 60)
        assert.ok(miss ? p.stray > 0 && p.score === 0 : p.score >= 90)
      }
    }

    if (game === 'caliper') {
      assert.deepEqual([start.dish, start.preview], [0, 0])
      assert.ok(start.dishes.every((dish, i) => dish.some((v, j) => v !== e.model[i][j])))
      // On replay cycle through every dish but leave the tree untouched.
      for (let i = 0; i < 4; i++) {
        if (!miss && device === 'mouse') {
          // The active dish is the pointer origin, measured in grid stops.
          // Wait for its highlight before aiming at the requested position.
          const p = (await read()).players[0]
          await cue('Dish ' + (i + 1) + ' · ' + p.preview + '/32')
          const [x, y] = e.model[i]
          await point(x - p.dishes[i][0], p.dishes[i][1] - y)
          await wait(q => q.dishes[i][0] === x && q.dishes[i][1] === y)
          await stop()
        } else if (!miss) {
          for (const axis of [0, 1]) {
            let p = (await read()).players[0]
            const target = e.model[i][axis]
            while (p.dishes[i][axis] !== target) {
              const sign = Math.sign(target - p.dishes[i][axis])
              await move(axis ? 0 : sign, axis ? -sign : 0)
              await wait(q => (q.dishes[i][axis] - target) * sign >= 0)
              await stop()
              p = await wait(q => !q.dx && !q.up)
            }
          }
        }
        await act()
        await wait(p => p.dish === (i + 1) % 4)
      }
      const score = miss ? 0 : 32
      await cue('Dish 1 · ' + score + '/32')
      assert.equal((await read()).players[0].score, 0)
      return ({ players: [p] }) => {
        assert.deepEqual(p.dishes, miss ? start.dishes : e.model)
        assert.deepEqual([p.dish, p.preview, p.score], [0, score, score])
      }
    }

    assert.deepEqual([start.warning, start.locked, start.claim, start.won], [false, false, -2, false])
    if (game === 'whisker') {
      assert.equal(e.phase, 'warmup')
      await act()
      await cue('Live · Wait')
      const ready = (await read()).players[0]
      assert.ok(!ready.warning && !ready.locked)
      await act()
      await cue('Warning!')
      const { event } = await until(({ event }) => event.phase === 'live')
      const choice = miss ? 1 - event.bend : event.bend
      await act(choice === 1)
      const locked = await wait(p => p.locked)
      assert.deepEqual([locked.choice, locked.claim, locked.score], [-1, -2, 0])
      await cue(miss ? 'Miss' : '+5')
      return ({ players: [p] }) => {
        assert.equal(p.choice, choice)
        assert.ok(p.tick >= 0 && p.tick < 90)
        assert.equal(p.claim, miss ? -1 : p.tick)
        assert.equal(p.won, !miss)
        assert.equal(p.score, miss ? 0 : 5)
      }
    }

    assert.equal(game, 'spritz')
    assert.equal(e.phase, 'cold')
    let score = 0
    for (let wave = 0; wave < 5; wave++) {
      const { event, players: [p] } = await until(({ event }) => event.wave === wave && event.phase === 'live')
      assert.deepEqual(p.aim, { x: 0, z: 0 })
      assert.ok(!p.locked && !p.won)
      const target = spouts[event.crack]
      const sign = miss ? -1 : 1
      await move(target.x * sign, target.z * sign)
      if (miss) await wait(p => Math.hypot(p.aim.x, p.aim.z) > .7)
      else await cue('Spray!')
      await act()
      await stop()
      const locked = await wait(p => p.locked)
      assert.deepEqual([locked.claim, locked.score], [-2, score])
      assert.equal(Math.hypot(locked.aim.x - target.x, locked.aim.z - target.z) <= rim, !miss)
      const result = await until(({ event }) => event.wave === wave && event.phase === 'reveal')
      const [pilot] = result.players
      assert.ok(pilot.tick >= 0 && pilot.tick < 96)
      assert.equal(pilot.claim, miss ? -1 : pilot.tick)
      const first = Math.min(...result.players.map(q => q.claim < 0 ? Infinity : q.claim))
      assert.equal(pilot.won, pilot.claim === first)
      if (pilot.won) score++
      assert.equal(pilot.score, score)
    }
    return ({ players: [p] }) => {
      assert.equal(p.score, score)
      assert.ok(miss ? score === 0 : score > 0)
    }
  } finally {
    await stop()
  }
}
