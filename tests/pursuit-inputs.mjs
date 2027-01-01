import assert from 'node:assert/strict'
import { controlsFor, reedAt, reefAt, role, games } from '../site/challenges/pursuit.js'

// Fixed Practice courses with a winning route for either starting job.
export const seeds = { wake: 1 / 1024, glimmer: 389 / 1024, reefway: 16 / 1024, sluice: 25 / 1024 }

function order({ id, event: e, players }, swapped) {
  const p = players[0]
  const turn = target => Math.abs(target - p.x) < .09 ? 0 : Math.sign(target - p.x)
  const first = e.rivals.map(i => players[i]).find(q => !q.caught && !q.parked)

  if (id === 'wake') {
    if (swapped) return { x: e.low, tap: p.x * e.low > .56 && p.vent !== e.wave }
    // Stay inside the gap and close enough to the bank for the shortcut.
    return { x: e.gate < 5 ? turn(Math.sign(reedAt(e, e.gate).x) * .85) : 0 }
  }
  if (id === 'glimmer') {
    if (swapped) return { x: 1 }
    const lead = first.crossing - e.tick
    return { x: turn(first.offset), tap: e.tick >= e.ready && lead <= 49 && lead >= 30 }
  }
  if (id === 'reefway') {
    if (swapped) return { x: -1 }
    return { x: turn(first.x), tap: !e.cut && e.tick >= reefAt(e, e.wave).d - 40 }
  }
  assert.equal(id, 'sluice')
  if (swapped) {
    // Fire near the end of the loading window to separate the two shots.
    return { x: -1, tap: e.loaded.includes(0) && p.fired !== e.wave && e.tick % 192 >= 92 }
  }
  const shot = e.shots.find(q => !q.result)
  return { x: turn(shot?.target ?? -.5), tap: shot && shot.d >= .38 && e.stretch !== e.wave }
}

export async function pursuit({ page, game, device, swapped, read, until, move, act }) {
  let state = await read()
  const { jobs } = games.find(g => g.id === game)
  assert.equal(state.event.solo, Number(swapped))
  assert.equal(role(state, 0), jobs[Number(swapped)])
  assert.equal(state.players[0].score, 0)

  // Pursuit maps only the horizontal pointer axis. Use a screen edge for
  // full deflection even when the pump's steering anchor is off center.
  const { width, height } = page.viewportSize()
  const steer = x => device === 'mouse' && x
    ? page.mouse.move(x < 0 ? 6 : width - 6, height / 2)
    : move(x, 0)
  let direction = 0
  const attempts = []
  try {
    while (true) {
      const { event: e } = state
      const controls = controlsFor(state, 0)
      if (controls.control === 'watch') {
        // A committed Surge temporarily locks the interceptor's steering.
        if (game !== 'reefway' || swapped || e.decided || e.wave >= 2) break
        state = await until(s => s.event.decided || controlsFor(s, 0).control !== 'watch')
        continue
      }
      const { x, tap } = order(state, swapped)
      if (direction !== x) {
        await steer(x)
        direction = x
      }
      if (tap && controls.action) {
        await act()
        attempts.push(e.tick)
      }
      state = await until(s => s.event.tick > e.tick)
    }
  } finally {
    await steer(0)
  }

  return ({ event: e, players }) => {
    const p = players[0]
    const side = swapped ? 'crew' : 'solo'
    const context = JSON.stringify({ game, device, swapped, attempts, reason: e.reason, tick: e.decided })
    assert.ok(p.helped, context)
    assert.equal(e.winner, side, context)
    assert.equal(p.score, 5, context)
    assert.ok(e.decided > 0 && e.decided <= 840)
    for (const [i, pilot] of players.entries()) {
      const winner = (i === e.solo ? 'solo' : 'crew') === side
      assert.equal(pilot.score, winner && pilot.helped ? 5 : 0)
    }
    if (game === 'wake') {
      if (swapped) assert.ok(p.hit && p.vent >= 0 && e.vents > 0, context)
      else assert.ok(e.shortcuts > 0 && e.scrapes === 0, context)
    }
    if (game === 'glimmer') {
      if (swapped) assert.ok(!p.caught && !p.parked && Math.abs(p.offset) >= .15, context)
      else assert.equal(e.snared, 3, context)
    }
    if (game === 'reefway') {
      if (swapped) assert.ok(!p.caught && !p.parked && p.d > 0, context)
      else assert.equal(e.swept, 3, context)
    }
    if (game === 'sluice') {
      assert.equal(e.shots.length, 8, context)
      if (swapped) assert.ok(e.shots.some(q => q.seat === 0 && q.result === 'goal'), context)
      else assert.ok(e.blocks >= 5 && e.shots.some(q => q.result === 'block' && q.d < 1), context)
    }
  }
}
