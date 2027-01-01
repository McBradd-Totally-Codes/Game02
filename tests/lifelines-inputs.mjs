import assert from 'node:assert/strict'
import { pearl, pearlValue, seed } from '../site/challenges/lifelines.js'

async function caravan({ device, read, until, point, move, act }) {
  let state = await read()
  while (!state.players[0].home) {
    const { event, players: [pilot] } = state
    assert.ok(!pilot.lost && event.tick < seed.close, 'Missed the nursery gate')
    if (pilot.target >= 0) await act()
    // Line up with each opening before crossing. Stay on the outer
    // edge of the gap to avoid the bugs circling the first root.
    const first = pilot.x < event.roots[0] + .2
    const side = Math.sign(event.gaps[first ? 0 : 1])
    const z = side * 1.84
    if (device === 'mouse') {
      const x = first ? event.roots[0] + .35 : 4.95
      await point(x, z)
    } else if (pilot.z * side < 1.45) {
      await move(0, side)
    } else {
      await move(1, pilot.z * side < 1.75 ? side : 0)
    }
    state = await until(s => s.event.tick >= event.tick + 5 || s.players[0].home ||
      s.players[0].target !== pilot.target)
  }
  return ({ event, players }) => {
    assert.ok(players[event.gardener].home && players[0].home)
    for (const pilot of players) assert.equal(pilot.score, pilot.home ? 5 : 0)
  }
}

async function relay({ read, until, move, act, swapped }) {
  // Each hunter gets a new deadline as soon as it returns to the bank.
  // Remember the first rush so the pass cannot chase a moving deadline.
  const clear = (await read()).event.hunters[Number(swapped)].end
  if (swapped) {
    await move(-1, 0)
    await until(({ event }) => event.flight?.to === 0 || event.carrier === 0)
    await move(0, 0)
    await until(({ event }) => event.carrier === 0)
  }
  await move(1, 0)
  // Let the hunter leave the next rock before sending the gauge.
  const { event } = await until(({ event }) => event.target >= 0 && event.tick > clear)
  assert.equal(event.carrier, 0)
  assert.equal(event.target, swapped ? 2 : 1)
  await act()
  await until(s => s.event.flight?.to === event.target)
  await move(0, 0)
  await until(s => s.event.delivered || s.event.stolen)
  return ({ event, players }) => {
    assert.ok(event.delivered && !event.stolen)
    assert.equal(event.carrier, 3)
    assert.equal(players[0].score, 5)
    for (const pilot of players) assert.equal(pilot.score, pilot.helped ? 5 : 0)
  }
}

async function roundup({ read, until, move }) {
  let state = await read()
  while (!state.event.teams[0].finish) {
    const { event, players: [pilot, ally] } = state
    const { moth } = event.teams[0]
    const distance = Math.hypot(ally.x - moth.x, ally.z - moth.z)
    // Intercept the fan, then close from the opposite side of the partner.
    const angle = distance < 1.8 ? Math.atan2(moth.x - ally.x, moth.z - ally.z) : moth.fan
    const lead = distance < 1.8 ? .35 : 1.8
    await move(moth.x + Math.sin(angle) * lead - pilot.x, moth.z + Math.cos(angle) * lead - pilot.z)
    state = await until(s => s.event.tick >= event.tick + 4 || s.event.teams[0].finish)
  }
  const caught = state.event.teams[0].finish
  return ({ event, players }) => {
    assert.equal(event.teams[0].finish, caught)
    assert.equal(event.teams[0].score, 5)
    for (const pilot of players.slice(0, 2)) {
      assert.ok(pilot.helped && pilot.travel > .15)
      assert.equal(pilot.score, 5)
    }
  }
}

async function chorus({ until, act }) {
  let total = 0
  for (let wave = 0; wave < 5; wave++) {
    // The host clock may lead the first visible frame by a few ticks.
    const { event } = await until(({ event }) => event.wave === wave &&
      event.age * 60 >= event.shoal[2].tick - 6)
    await act()
    const settled = await until(s => s.event.last?.wave === wave)
    const { presses, tick, catch: value } = settled.event.last
    assert.ok(presses.every(t => Number.isInteger(t) && t >= 0 && t < pearl.live))
    assert.ok(Math.max(...presses) - Math.min(...presses) < pearl.duration)
    assert.equal(tick, Math.max(...presses))
    assert.equal(value, pearlValue(event.shoal, tick))
    total += value
    assert.equal(settled.event.total, total)
  }
  return ({ players }) => {
    assert.ok(total > 0)
    for (const pilot of players) assert.equal(pilot.score, total)
  }
}

export async function lifelines(input) {
  const { game, swapped, read, move } = input
  const { event, players: [pilot] } = await read()
  assert.equal(event.swapped, swapped)
  assert.equal(pilot.slot, Number(swapped))
  assert.equal(pilot.score, 0)
  if (game === 'chorus') return chorus(input)
  try {
    if (game === 'seedling') return await caravan(input)
    if (game === 'relayreef') return await relay(input)
    assert.equal(game, 'mothrun')
    return await roundup(input)
  } finally {
    await move(0, 0)
  }
}
