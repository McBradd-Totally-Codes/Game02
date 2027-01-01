import assert from 'node:assert/strict'

const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]]

export async function fieldwork({ game: id, device, read, until, move, act, miss }) {
  const { event: e, players: [start] } = await read()
  const wait = async test => (await until(({ event, players: [p] }) => test(p, event))).players[0]
  const stop = () => move(0, 0)
  assert.equal(start.score, 0)

  // Re-aim as the pilot approaches. Keys can only steer along eight headings.
  async function approach(target, ready) {
    let heading
    let state = await read()
    let p = state.players[0]
    while (!ready(p)) {
      const dx = target.x - p.x
      const dz = target.z - p.z
      const angle = Math.atan2(dz, dx)
      const next = device === 'keyboard' ? Math.round(angle * 4 / Math.PI) * Math.PI / 4 : angle
      if (heading === undefined || Math.cos(heading - next) < .98) {
        heading = next
        await move(Math.cos(next), Math.sin(next))
      }
      const time = state.event.time
      state = await until(({ event }) => event.time > time)
      p = state.players[0]
      assert.ok(state.event.time < 13.8, id + ' missed target ' + JSON.stringify(target))
    }
    await stop()
  }

  try {
    if (id === 'choir') {
      assert.deepEqual(start.fans, [])
      assert.equal(start.attempt, 0)
      assert.equal(start.found, false)
      assert.equal(e.singer, -1)
      for (const fork of [0, 1]) {
        await approach(e.forks[fork], p => p.fork === fork)
        await act()
        const p = await wait(p => p.samples === fork + 1)
        assert.equal(p.fans[fork].fork, fork)
        assert.equal(p.score, 0)
      }
      const { fans: [a, b] } = (await read()).players[0]
      const overlap = a.buds.filter(index => b.buds.includes(index))
      assert.equal(overlap.length, 1)
      const bud = miss ? e.buds.findIndex((_, index) => index !== overlap[0]) : overlap[0]
      await approach(e.buds[bud], p => p.near === bud)
      await act()
      const result = await wait(p => p.attempt === 3)
      assert.equal(result.found, !miss)
      if (miss) {
        assert.equal(result.wrong, bud)
        assert.ok(result.stun > 0)
      }
      return ({ event, players: [p] }) => {
        assert.equal(event.singer, overlap[0])
        assert.equal(p.samples, 2)
        assert.equal(p.found, !miss)
        assert.equal(p.score, miss ? 2 : p.band === event.first ? 5 : 4)
      }
    }

    if (id === 'dewdrop') {
      assert.deepEqual(start.used, [])
      assert.deepEqual([start.trip, start.load, start.lost, start.diving], [0, 0, 0, false])
      const index = e.clouds.findIndex(cloud => cloud.value === 4)
      const cloud = e.clouds[index]
      await approach(cloud, p => p.near === index)
      await act()
      const loaded = await wait(p => p.load === cloud.value)
      assert.deepEqual(loaded.used, [index])
      assert.ok(loaded.diving && loaded.seal > 0 && loaded.seal < 5)
      assert.equal(loaded.score, 0)
      if (miss) {
        await wait(p => p.lost === cloud.value)
      } else {
        await approach({ x: 0, z: 0 }, p => p.score === cloud.value)
        assert.ok(!(await read()).players[0].diving)
      }
      return ({ players: [p] }) => {
        assert.equal(p.load, 0)
        assert.equal(p.score, miss ? 0 : cloud.value)
        assert.equal(p.lost, miss ? cloud.value : 0)
      }
    }

    if (id === 'hem') {
      assert.equal(start.good, 0)
      assert.equal(start.fitted, false)
      assert.ok(start.seam.length <= 1)
      if (miss) {
        await wait((_, event) => event.phase === 'play')
        await move(1, 0)
        await wait((_, event) => event.phase === 'reveal')
      } else {
        let direction
        let time = -1
        while (time < 13) {
          const { event, players: [p] } = await until(({ event }) => event.time > time)
          time = event.time
          if (event.phase !== 'play') continue
          // Lead by half a stitch to account for input latency.
          const target = event.profile[Math.min(59, Math.floor(event.progress * 60))]
          const gap = target - p.needle
          const next = Math.abs(gap) > .08 ? Math.sign(gap) : 0
          if (next !== direction) {
            direction = next
            await move(direction, 0)
          }
        }
      }
      return ({ players: [p] }) => {
        assert.equal(p.seam.length, 60)
        assert.equal(p.percent, Number((p.good * 100 / 60).toFixed(1)) + '%')
        assert.equal(p.fitted, !miss)
        assert.equal(p.score, miss ? Math.min(1, Math.floor(p.good / 10)) : 6)
        assert.ok(miss ? p.good < 45 : p.good >= 45)
      }
    }

    assert.equal(id, 'luggage')
    assert.equal(e.phase, 'intro')
    assert.equal(start.locked, false)
    assert.equal(start.correct, 0)
    assert.equal(start.reunited, false)
    const cases = e.cases.slice()
    const guesses = []
    for (let wave = 0; wave < 4; wave++) {
      const { event, players: [p] } = await until(({ event }) => event.wave === wave)
      assert.equal(event.cases.length, 0)
      assert.equal(p.locked, false)
      assert.equal(p.score, 0)
      const aim = miss ? 0 : cases.indexOf(event.owner)
      guesses.push(aim)
      await move(...directions[aim])
      await wait(p => p.aim === aim)
      await act()
      await wait(p => p.locked)
      await stop()
    }
    return ({ event, players: [p] }) => {
      assert.deepEqual(event.cases, cases)
      assert.deepEqual(p.guesses, guesses)
      assert.equal(p.correct, miss ? 1 : 4)
      assert.equal(p.reunited, !miss)
      assert.equal(p.score, miss ? 1 : 6)
    }
  } finally {
    await stop()
  }
}
