import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from '../site/vendor/three.js'
import { createPractice, replayPractice } from '../site/game.js'
import { missionProps } from '../site/world.js'
import { advancePrivate, canopyRim } from '../site/challenges/fairground.js'
import { step } from '../site/challenges/masque.js'

// Use one set of scene objects for both rounds, just as drawWorld does.
function scene(s) {
  const root = new T.Group()
  const animate = missionProps(root, s.id, s.players.length)
  return state => {
    const frame = { floor: -4, ceiling: 4, pitch: .8, lift: .6, width: 10, unit: 64, pilots: [] }
    animate(state, 0, 0, frame)
    const meshes = []
    root.traverseVisible(node => { if (node.isMesh) meshes.push(node) })
    return { meshes, frame }
  }
}

function seeded(value, create) {
  const random = Math.random
  try {
    Math.random = () => value
    return create()
  } finally {
    Math.random = random
  }
}

test('Postmark keeps its cloth, rim and impact dent centered on the scoring seal', () => {
  const first = seeded(1 / 16, () => createPractice('postmark'))
  const replay = seeded(9 / 16, () => replayPractice(first))
  assert.notEqual(first.event.seal.x, replay.event.seal.x)
  const draw = scene(first)
  let fabric
  for (const state of [first, replay]) {
    const { event: e, players: [p] } = state
    const { meshes, frame: { pitch, lift, pointer } } = draw(state)
    const cloth = meshes.find(m => m.material.side === T.DoubleSide)
    assert.ok(cloth)
    if (fabric) assert.equal(cloth, fabric)
    fabric = cloth
    const pos = cloth.geometry.attributes.position
    // Project the actual mesh and map the result back through the aiming controls.
    for (const [i, target] of [[0, e.seal], [12, canopyRim(e, 0)]]) {
      const v = cloth.localToWorld(new T.Vector3().fromBufferAttribute(pos, i))
      const x = pointer.x + v.x * pointer.sx
      const z = pointer.z - (v.y * lift - v.z * pitch) * pointer.sz / pitch
      assert.ok(Math.hypot(x - target.x, z - target.z) < 1e-6, 'aim matches the visible center and rim')
    }
    assert.ok(cloth.geometry.attributes.normal.getY(1) > .99, 'the lit side faces up')
    assert.equal(pos.getY(0), 0)
    p.bearing = Math.atan2(e.seal.x - e.wind, -e.seal.z)
    p.range = Math.hypot(e.seal.x - e.wind, e.seal.z)
    advancePrivate('postmark', e, p, { action: true }, 1)
    advancePrivate('postmark', e, p, {}, 73)
    assert.equal(p.cm, 0)
    draw(state)
    assert.ok(pos.getY(0) < -.12, 'a bullseye dents the cloth under the seal')
  }
})

test('Sag Circus hides weights left in view by an early finish', () => {
  // The headless scene still paints medallions on a 2D canvas.
  const noop = () => {}
  const pen = { clearRect: noop, beginPath: noop, roundRect: noop, fill: noop, stroke: noop, fillText: noop }
  globalThis.document = { createElement: () => ({ getContext: () => pen }) }
  try {
    const first = createPractice('canopy', 4)
    const draw = scene(first)
    const opening = draw(first).meshes
    // Four idle humans go out together on the first impact.
    for (let tick = 0; tick < 840; tick++) step(first)
    assert.equal(first.event.end, first.event.weights[0].at)
    const weights = draw(first).meshes.filter(m => !opening.includes(m))
    assert.ok(weights.length)
    const replay = replayPractice(first)
    const fresh = draw(replay).meshes
    assert.ok(weights.every(m => !fresh.includes(m)), 'an old weight is still visible')
    for (let tick = 0; tick < first.event.end; tick++) step(replay)
    const impact = draw(replay).meshes
    assert.ok(weights.every(m => impact.includes(m)), 'reuse the weight for the next impact')
  } finally {
    delete globalThis.document
  }
})
