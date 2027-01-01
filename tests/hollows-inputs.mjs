import assert from 'node:assert/strict'
import { carving, fits } from '../site/challenges/hollows.js'

const quarter = Math.PI / 2
const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]]

async function sipper({ until, move, point, act, device, miss }) {
  const wait = async test => (await until(s => test(s.players[0], s.event))).players[0]
  await act()
  const open = await wait(p => p.exposed > 0)
  assert.equal(open.lift, 11)
  if (miss) {
    // Let the first gust strike and leave the collector folded.
    const hit = await wait(p => p.stun > 0)
    assert.ok(!hit.rising && !hit.lift && hit.exposed > open.exposed)
    return ({ players: [p] }) => {
      assert.equal(p.exposed, hit.exposed)
      assert.equal(p.score, Math.floor(hit.exposed / 6))
    }
  }
  for (let index = 0; index < 5; index++) {
    const { event } = await until(s => s.event.gusts.length > index)
    const { dir, start, end } = event.gusts[index]
    if (end === 105) {
      // Short gusts stop before the far lip. Surf out of their reach.
      if (device === 'mouse') await point(dir * 4.2, 0)
      else await move(dir, 0)
      const edge = await wait(p => p.x * dir > 3.2)
      assert.ok(!edge.stun)
      if (!edge.rising) {
        await wait(p => p.tick > start + end)
        await act()
        await wait(p => p.rising)
      }
    } else {
      await move(0, 0)
      // The longer gust reaches the whole trough. Duck and wait for its tail.
      const before = await wait(p => p.tick >= start + (5 + p.x * dir - 2.8) * 15)
      assert.ok(before.rising && !before.stun)
      await act()
      const hidden = await wait(p => !p.lift)
      assert.ok(!hidden.rising && !hidden.stun)
      if (index === 4) break
      // The next short gust can overlap the long one. Cross while folded.
      const clear = await wait(p => p.tick > start + end)
      assert.equal(clear.exposed, hidden.exposed)
    }
  }
  return ({ players: [p] }) => {
    assert.ok(p.exposed >= 350)
    assert.equal(p.score, Math.floor(p.exposed / 6))
  }
}

async function drumfoot({ read, until, move, point, device, miss }) {
  if (miss) {
    await move(0, 1)
    const { players: [p] } = await until(s => s.players[0].out)
    assert.equal(p.cause, 'Edge')
    return ({ players: [pilot] }) => {
      assert.equal(pilot.out, p.out)
      assert.equal(pilot.score, 0)
    }
  }
  for (let wave = 0; wave < 4; wave++) {
    const { event } = await until(s => s.event.wave === wave)
    const { old, last } = event.trail
    const dx = last.x - old.x, dz = last.z - old.z
    const length = Math.hypot(dx, dz)
    const side = Math.sign(dz * last.x - dx * last.z) || 1
    const x = -dz * 2.5 * side / length, z = dx * 2.5 * side / length
    let { players: [p] } = await read()
    while (p.ramp || Math.hypot(x - p.x, z - p.z) > .7) {
      assert.ok(!p.out && p.tick < wave * 210 + 120, 'Missed the dodge')
      if (device === 'mouse') await point(x, z)
      else if (device === 'keyboard') {
        const distance = Math.hypot(x - p.x, z - p.z)
        await move((x - p.x) / distance, (z - p.z) / distance)
      } else await move(x - p.x, z - p.z)
      const next = await until(s => s.players[0].tick >= p.tick + 3)
      p = next.players[0]
    }
    await move(0, 0)
    assert.ok(!p.ramp && !p.out)
  }
  return ({ players }) => {
    assert.ok(!players[0].out && !players[0].cause)
    for (const p of players) assert.equal(p.score, p.out ? 0 : 5)
  }
}

async function tessera({ until, move, act, miss }) {
  for (let fitted = 0; fitted < 4; fitted++) {
    const state = await until(s => !s.players[0].seating && s.players[0].held === -1)
    const c = carving(state, state.players[0])
    const arm = c.arms.findIndex(plug => miss ? plug.shape === c.shape && !fits(c, plug) : fits(c, plug))
    assert.ok(arm >= 0)
    await move(...directions[arm])
    await until(s => s.players[0].arm === arm)
    await act()
    const { players: [p] } = await until(s => s.players[0].retry || s.players[0].fitted > fitted)
    assert.equal(p.lastArm, arm)
    assert.equal(p.badFit, miss)
    await move(0, 0)
    if (miss) {
      assert.ok(p.retry > 0)
      return ({ players: [pilot] }) => {
        assert.ok(pilot.shift > 0)
        assert.equal(pilot.misses, 1)
        assert.equal(pilot.fitted, 0)
        assert.equal(pilot.score, 0)
      }
    }
    assert.equal(p.fitted, fitted + 1)
  }
  return ({ event, players: [p] }) => {
    assert.ok(p.finish && p.fitted === 4 && !p.misses)
    assert.equal(p.score, Math.floor(p.finish / 24) === event.first ? 6 : 5)
  }
}

async function capstan({ read, until, move, point, device, miss }) {
  if (miss) {
    await move(-1, 0)
    const { players: [p] } = await until(s => s.players[0].slip)
    assert.ok(Math.hypot(p.x, p.z) < 2.2)
    return ({ players: [pilot] }) => {
      assert.ok(pilot.slip && !pilot.finish)
      assert.equal(pilot.wound, 0)
      assert.equal(pilot.score, 0)
    }
  }
  let state = await read()
  while (!state.players[0].finish) {
    const [p] = state.players
    assert.ok(!p.slip && p.tick < 780, 'Lost purchase on the capstan')
    if (device === 'mouse') {
      const angle = p.turn + .65
      await point(3.15 * Math.cos(angle), 3.15 * Math.sin(angle))
      state = await until(s => s.players[0].finish || s.players[0].tick >= p.tick + 4)
    } else {
      // Each cardinal stroke carries the pawl around a bend.
      const bend = Math.round(p.turn / quarter)
      await move(...directions[(bend + 1) % 4])
      state = await until(s => s.players[0].finish || s.players[0].turn >= (bend + .5) * quarter)
    }
  }
  return ({ event, players: [p] }) => {
    assert.ok(p.finish && !p.slip)
    assert.equal(p.wound, 6 * Math.PI)
    assert.equal(p.score, Math.floor(p.finish / 24) === event.first ? 5 : 4)
  }
}

export async function hollows(input) {
  const { game, read, move } = input
  const { players: [p] } = await read()
  assert.equal(p.score, 0)
  try {
    if (game === 'sipper') return await sipper(input)
    if (game === 'drumfoot') return await drumfoot(input)
    if (game === 'tessera') return await tessera(input)
    assert.equal(game, 'capstan')
    return await capstan(input)
  } finally {
    await move(0, 0)
  }
}
