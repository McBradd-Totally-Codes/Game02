import assert from 'node:assert/strict'
import { deck } from '../site/challenges/tremors.js'

const arrows = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const radius = p => Math.hypot(p.x, p.z)

async function reeds({ move, until, miss }) {
  for (let wave = 0; wave < 4; wave++) {
    // Let the reeds finish bending before pointing. Release between gusts
    // even if the next one happens to ask for the same direction.
    const { event, players: [p] } = await until(s => s.event.done ||
      (s.event.wave === wave && s.event.phase === 'live' && s.event.age >= 1.2))
    if (event.done) break
    assert.equal(p.fin, -1)
    const aim = (event.wind + Number(miss)) % 4
    await move(...arrows[aim])
    await until(s => s.players[0].fin === aim && s.event.wave === wave)
    await move(0, 0)
    const verdict = await until(s => s.event.phase === 'reveal' && s.event.wave === wave)
    assert.equal(Boolean(verdict.players[0].out), miss)
    if (miss || verdict.event.done) break
  }
}

async function springs({ move, act, until, page }) {
  // Let the pack clash first. Run in on the second hop, plant while
  // airborne, then stop steering once both feet are well inside the rim.
  await until(s => s.players[0].hop === 1)
  await move(-1, -1)
  await until(s => s.players[0].y > 1 && s.players[0].vx < 0)
  assert.ok(await page.isEnabled('#action'))
  await act()
  const { players: [landed] } = await until(s => s.players[0].planted)
  assert.equal(landed.hop, 1)
  assert.equal(landed.y, 0)
  await until(s => radius(s.players[0]) < 2.6)
  await move(0, 0)
  assert.equal(await page.textContent('#cue'), 'Planted')
}

async function steer({ game, move, until }, state) {
  let x = 0, z = 0
  while (!state.event.done && state.event.time < 13.8) {
    const { event: e, players: [p] } = state
    assert.ok(!p.out, game + ' fell at ' + p.fellAt)
    let dx, dz
    if (game === 'faultline') {
      // Ride the same long-lived float through both shifts.
      const tile = deck(e).find(t => t.drop === 15)
      dx = tile.x - p.x
      dz = tile.z - p.z
    } else {
      // Move just beyond the marked splash and brake against the tilt.
      const h = e.hail
      const offset = h && h.at - e.time < 2.1 ? (e.blast + .3) / radius(h) - 1 : 0
      dx = -(h?.x || 0) * offset - p.x - p.vx * .23
      dz = -(h?.z || 0) * offset - p.z - p.vz * .23
    }
    const axis = d => Math.abs(d) > .35 ? Math.sign(d) : 0
    const nextX = axis(dx), nextZ = axis(dz)
    if (nextX !== x || nextZ !== z) {
      x = nextX
      z = nextZ
      await move(x, z)
    }
    state = await until(s => s.event.time > e.time)
  }
  await move(0, 0)
}

export async function tremors(input) {
  const { read, game, move, until, miss } = input
  const state = await read()
  const { event, players: [start] } = state
  assert.deepEqual([start.score, start.out, start.fellAt, event.done], [0, 0, -1, false])
  if (game === 'knuckle') assert.deepEqual([start.hop, start.planted, start.bump], [0, false, -1])
  if (game === 'faultline') assert.equal(start.drop, 3)
  if (game === 'gimbal') assert.deepEqual([start.bump, event.wave], [-1, 0])
  if (game === 'vane') {
    assert.equal(start.fin, -1)
    await reeds(input)
  } else if (miss) {
    await move(game === 'faultline' ? 0 : 1, 1)
    const { players: [p] } = await until(s => s.players[0].out)
    assert.ok(p.fellAt < 1 && p.z > start.z)
    await move(0, 0)
  } else if (game === 'knuckle') await springs(input)
  else await steer(input, state)

  return ({ players: [p], event: result }) => {
    assert.ok(result.done && result.phase === 'reveal')
    assert.equal(Boolean(p.out), miss)
    assert.equal(p.score, miss ? 0 : 5)
    if (miss) return
    assert.equal(p.fellAt, -1)
    if (game === 'faultline') assert.equal(p.drop, 15)
    if (game === 'gimbal') assert.ok(result.wave > 0 && p.bump === -1)
    if (game === 'vane') assert.equal(p.fin, result.wind)
  }
}
