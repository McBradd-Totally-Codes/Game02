import assert from 'node:assert/strict'
import { facetHit, facetWall, prismGrains, prismValue, prismWithin, scarCut } from '../site/challenges/prospectors.js'

// Repeat the same Practice course on Replay. The Geode direction stays
// fixed through each lift, without inspecting the concealed shell.
export const seeds = { scarline: 2 / 1024, geode: 5 / 1024, facet: 5 / 1024, prismpress: 3 / 16 }

function readyToSeal(e) {
  // Extrapolate only the grains already in view. Account for the next
  // simulation step and the eighteen-step compression.
  const grains = prismGrains(e, e.tick).map(g => {
    const x = g.x + 19 * e.flow[g.id][3]
    return { ...g, inside: prismWithin({ ...g, x }) }
  })
  return prismValue(grains) >= 6
}

async function seal({ page, miss, until, act }) {
  await until(({ event: e }) => miss ? e.tick >= 12 : readyToSeal(e))
  await act()
  const { players: [pilot] } = await until(s => s.players[0].seal >= 0)
  assert.ok(pilot.seal <= 774)
  await page.waitForFunction(() => {
    const button = document.querySelector('#action')
    return button.disabled || !button.getClientRects().length
  })
  const { event, players: [closed] } = await until(s => s.players[0].tick >= pilot.seal + 18)
  const expected = prismValue(prismGrains(event, pilot.seal + 18))
  assert.equal(closed.preview, expected)
  assert.equal(closed.score, 0)
  assert.ok(miss ? expected === 0 : expected >= 6)
  return ({ players: [p] }) => {
    assert.equal(p.seal, pilot.seal)
    assert.equal(p.score, expected)
    assert.equal(p.helped, expected > 0)
  }
}

function aim(game, e, miss) {
  if (game === 'geode') return miss ? 1 : -1
  if (game === 'scarline') return miss || e.order[0] === 0 && e.faults[0] === 4 ? 1 : -1
  // The edge facets are reachable even if the first frame is late.
  const value = e.wave ? -2 : 5
  const edge = [0, 4].find(i => e.faces[i].value === value)
  assert.ok(edge !== undefined)
  return edge === 0 ? -1 : 1
}

export async function prospectors(input) {
  const { page, game, miss, read, until, move, act } = input
  if (game === 'prismpress') return seal(input)
  let state = await read()
  let score = 0
  for (let wave = 0; wave < 4; wave++) {
    const e = state.event
    assert.equal(e.wave, wave)
    const x = aim(game, e, miss)
    await move(x, 0)
    const edge = x < 0 ? 0 : 4
    await until(({ event }) => {
      const tick = event.tick % 210
      if (tick < 52) return false
      if (game !== 'facet') return true
      const face = facetWall(event, tick)[edge]
      return Math.cos(face.angle) * (miss ? -1 : 1) > .75
    })
    await act()
    if (wave === 0) {
      await page.waitForFunction(() => document.querySelector('#cue').textContent === 'Locked')
      assert.ok(!await page.isVisible('#action') || await page.isDisabled('#action'))
    }
    await move(0, 0)
    state = await until(s => s.event.trailTick === wave * 210 + 192)
    const hit = state.event.trail.find(row => row.i === 0)
    assert.ok(hit)
    if (game === 'facet') {
      assert.equal(hit.index, edge)
      assert.equal(hit.index, facetHit(e, hit.tick, hit.x))
      const face = facetWall(e, hit.tick)[hit.index]
      assert.equal(face.open, !miss)
      assert.equal(hit.value, miss ? 0 : wave ? -2 : 5)
      score = hit.value === -2 ? score * 2 : score + hit.value
      assert.equal(state.players[0].score, score)
    } else {
      if (game === 'scarline') {
        assert.equal(hit.cut, x < 0 ? 1 : 3)
        assert.deepEqual(hit, { i: 0, ...scarCut(e, hit.start, hit.cut) })
      } else {
        assert.equal(hit.stone, x < 0 ? 0 : 2)
        assert.equal(hit.lost, hit.stone === state.event.lastHollow)
      }
      assert.equal(hit.lost, miss && wave === (game === 'geode' ? 1 : 0))
      assert.equal(state.players[0].out, hit.lost)
      if (hit.lost) break
    }
    if (wave < 3) state = await until(s => s.event.wave === wave + 1)
  }
  return ({ players: [pilot] }) => {
    assert.equal(pilot.score, miss ? 0 : game === 'facet' ? 40 : 5)
    if (game !== 'facet') assert.equal(pilot.out, miss)
    assert.equal(pilot.helped, !miss)
  }
}
