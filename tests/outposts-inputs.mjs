import assert from 'node:assert/strict'
import { bends, tunnels } from '../site/challenges/outposts.js'

const pilot = state => state.players[0]
const team = state => state.event.teams[pilot(state).crew]

export async function outposts({ read, until, move, point, act, page, game, device, miss }) {
  const at = tick => until(s => s.event.tick >= tick)
  // The render loop may paint the new cue a frame after the input lands.
  const cue = label => page.waitForFunction(text => document.querySelector('#cue').textContent === text,
    label, { timeout: 700 })
  const start = await read()
  const p = pilot(start)
  assert.equal(p.score, 0)
  assert.equal(p.finish, null)
  assert.equal(p.cooldown, 0)
  if (start.event.teams) {
    assert.equal(p.helped, false)
    assert.equal(team(start).score, 0)
  }

  if (game === 'gondola') {
    assert.equal(p.tray, 0)
    assert.equal(p.jump, null)
    assert.equal(p.fallen, null)
    // Meet the first tray at its left extreme, then walk to the right
    // edge of each moving deck and jump as the next tray levels out.
    const side = miss ? 1 : -1
    await move(side, 0)
    await until(s => pilot(s).x * side >= 1.45)
    await move(0, 0)
    for (const [tray, tick] of [76, 225, 297, 363, 448].entries()) {
      if (tray) {
        await move(1, 0)
        await at(tick)
        await move(0, 0)
      } else await at(tick)
      if (!miss) await cue('Jump!')
      await act()
      await until(s => pilot(s).jump != null)
      await cue('In flight')
      const landed = pilot(await until(s => pilot(s).jump == null))
      if (miss) {
        assert.ok(landed.fallen)
        await cue('Fell · 0/4')
        break
      }
      assert.equal(landed.tray, tray + 1)
    }
    if (!miss) await cue('Tower!')
    return state => {
      const end = pilot(state)
      assert.equal(Boolean(end.finish), !miss)
      assert.equal(end.tray, miss ? 0 : 5)
      assert.equal(end.score, miss ? 0 : Math.floor(end.finish / 24) === state.event.first ? 6 : 5)
    }
  }

  if (game === 'vapor') {
    assert.equal(p.caught, null)
    assert.equal(p.rider, -1)
    await cue('Cross uphill')
    // A late start misses the first shutter. While riding, keep pointing
    // uphill from the new position as the shutter carries the pilot sideways.
    await at(miss ? 60 : 33)
    await move(0, -1)
    const ridden = new Set()
    for (;;) {
      const next = pilot(await until(s => pilot(s).finish || pilot(s).caught ||
        pilot(s).rider >= 0 || device === 'mouse'))
      if (next.finish || next.caught) break
      if (next.rider >= 0 && !ridden.has(next.rider)) {
        ridden.add(next.rider)
        await cue('Ride!')
      }
      if (device === 'mouse') await move(0, -1)
      else await until(s => pilot(s).rider === -1 || pilot(s).caught)
    }
    assert.deepEqual([...ridden], miss ? [] : [0, 1])
    await cue(miss ? 'Caught' : 'Escaped')
    return state => {
      assert.equal(pilot(state).caught, miss ? 'water' : null)
      assert.equal(Boolean(pilot(state).finish), !miss)
      assert.equal(pilot(state).score, miss ? 0 : 5)
    }
  }

  if (game === 'tiller') {
    assert.equal(team(start).finish, null)
    assert.equal(team(start).bends, 0)
    assert.equal(team(start).scrapes, 0)
    assert.ok(p.pump < 0)
    await cue('Pump!')
    // Pump together on each pulse. On replay lean against the first
    // bend, scrape the wall and stop pumping.
    for (let wave = 0; wave < (miss ? 3 : 10); wave++) {
      const boat = team(await at(84 * wave + 1))
      if (boat.finish) break
      const lean = miss ? 1 : bends[boat.bends]?.turn ?? 0
      await move(lean, 0)
      const current = await at(84 * wave + 27)
      if (team(current).finish) break
      assert.equal(Math.sign(pilot(current).lean), lean)
      await act()
      await until(s => pilot(s).pump > 84 * wave)
      if (!wave) await cue('Pumped')
    }
    if (miss) {
      await until(s => team(s).scrapes > 0)
      await cue('Scrape!')
    }
    return state => {
      const boat = team(state)
      assert.equal(pilot(state).helped, true)
      assert.equal(Boolean(boat.finish), !miss)
      assert.equal(boat.scrapes > 0, miss)
      assert.equal(pilot(state).score, miss ? boat.bends : Math.floor(boat.finish / 24) === state.event.first ? 6 : 5)
    }
  }

  assert.equal(game, 'warren')
  assert.equal(team(start).breach, null)
  assert.equal(team(start).cuts, 0)
  assert.ok(p.cut < 0)
  if (miss) {
    await at(40)
    await cue('Split up')
    await act()
    await until(s => pilot(s).cooldown > 0)
    await cue('Reopen')
    assert.equal(pilot(await read()).helped, false)
  } else {
    // Let the partner handle the first root. Guard the left tunnel,
    // cover the center on the third wave, then return to the left.
    for (const [depart, cut, lane] of [[118, 224, 0], [300, 404, 1], [454, 530, 0], [650, 704, 0]]) {
      const { x, z } = tunnels[lane]
      const state = await at(depart)
      const from = pilot(state)
      // The game stores cleared roots as bits. Both teammates should
      // see the count (e.g. 3 for mask 42), never the raw bit field.
      const count = team(state).cuts.toString(2).replaceAll('0', '').length
      assert.equal(await page.textContent('#scores .mine b'), String(count))
      assert.equal(await page.textContent('#scores .p1 b'), String(count))
      if (device === 'mouse') await point(x, z)
      else if (Math.abs(from.x - x) > .15) {
        const dx = Math.sign(x - from.x), dz = Math.sign(z - from.z)
        await move(dx, dz)
        const turn = pilot(await until(s => (x - pilot(s).x) * dx < .08 || (z - pilot(s).z) * dz < .08))
        if ((x - turn.x) * dx > .16) {
          await move(dx, 0)
          await until(s => (x - pilot(s).x) * dx < .08)
        }
        await move(0, 0)
      }
      const before = await at(cut)
      await cue('Prune!')
      await act()
      const after = await until(s => pilot(s).cut > pilot(before).cut)
      assert.notEqual(team(after).cuts, team(before).cuts)
      assert.equal(pilot(after).helped, true)
      await cue('Reopen')
    }
  }
  return state => {
    if (!miss) assert.equal(team(state).breach, null)
    assert.equal(pilot(state).helped, !miss)
    assert.equal(pilot(state).score, miss ? 0 : 6)
  }
}
