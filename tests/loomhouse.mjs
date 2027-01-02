import assert from 'node:assert/strict'
import { games, setup, step, advancePrivate, controlsFor, role, cue, actionWave,
  rackDepth, sailRim, sailHeight, sail, spindle } from '../site/challenges/loomhouse.js'

const tap = { action: true }
function round(id, humans = 4, seed = 1, seats = Math.max(humans, 4)) {
  const players = Array.from({ length: seats }, (_, i) => ({ name: 'Seat ' + i,
    credits: 21, points: 6, inventory: ['Dial', 'Twin'] }))
  const s = { players, humans, id, seed }
  setup(s)
  return s
}
function run(s, end = 840, input = () => []) {
  while (s.event.tick < end) step(s, input(s.event.tick))
  return s.players.map(p => p.score)
}
const json = o => JSON.parse(JSON.stringify(o))

// 2004. Both approaches start at the foot of the curved rib. An upward
// countersteer grazes stitch three. Continuing right coasts past it.
function bank(up) {
  const s = round('batik')
  assert.equal(s.event.hand, 1)
  const [p, rival] = s.players
  Object.assign(p, { x: 1, z: 1.25, vx: .12, tiltX: 1, mask: 251, cleared: 7 })
  Object.assign(rival, { finish: 24, mask: 255, cleared: 8 })
  run(s, 17, () => [up ? { z: -1 } : { x: 1 }])
  assert.equal(p.finish, null)
  step(s, [up ? { z: -1 } : { x: 1 }])
  assert.equal(p.finish, up ? 18 : null)
  if (up) {
    const patch = s.event.patches[2]
    assert.ok(Math.hypot(p.x - patch.x, p.z - patch.z) <= sail.patch + sail.wax)
    assert.equal(p.mask, 255)
  }
  return run(s)
}
assert.deepEqual(bank(true), [6, 5, 0, 0])
assert.deepEqual(bank(false), [0, 6, 0, 0])
{
  const s = round('batik'), [p] = s.players
  const patch = s.event.patches[3]
  Object.assign(p, { x: patch.x - .85, z: patch.z, vx: 1.84 })
  step(s)
  assert.ok(p.x > patch.x + sail.patch + sail.wax)
  assert.equal(p.cleared, 1)
  p.vx = -1.9
  step(s)
  assert.equal(p.cleared, 1)
  assert.equal(p.finish, null)
}
for (const [seed, hand, finish] of [[0, 1, 227], [90051, -1, 215]]) {
  const s = round('batik', 4, seed), [p] = s.players
  assert.equal(s.event.hand, hand)
  for (const { x, z } of s.event.patches) {
    const edge = sailRim(s.event, Math.atan2(z, x))
    assert.ok(Math.hypot(edge.x, edge.z) > Math.hypot(x, z) + sail.patch)
  }
  run(s, 792, () => {
    if (p.finish) return []
    const patch = s.event.patches.find((_, i) => !(p.mask & 1 << i))
    const dx = patch.x - p.x - 10 * p.vx, dz = patch.z - p.z - 10 * p.vz
    const input = Math.abs(dx) > Math.abs(dz) ? { x: Math.sign(dx) } : { z: Math.sign(dz) }
    assert.ok(Number.isFinite(sailHeight(p, p.x, p.z)))
    return [input]
  })
  assert.equal(p.finish, finish)
  assert.equal(p.mask, 255)
  assert.deepEqual(run(s), [6, 0, 0, 0])
}
for (const [times, scores] of [[[23, 24, 47, null], [6, 5, 5, 0]], [[24, 47, 48, 792], [6, 6, 5, 5]]]) {
  const s = round('batik')
  s.players.forEach((p, i) => { p.finish = times[i] })
  assert.deepEqual(run(s), scores)
}
console.log('2004 · Bank at 18 beats 24. Held right misses. Both sails finished on cardinal input.')

// 2001. A placed pair resolves before the start-of-step pressure debit.
function setPin(thread, pressure, shift = 0) {
  const s = round('clasp'), p = s.players[0]
  Object.assign(p, { cleared: 1, slot: 2, hook: [1, 1], thread,
    stacks: [pressure ? [0, 2, 0, 2] : [], [], [4], [], []] })
  assert.equal(controlsFor(s, 0).action, 'Set')
  step(s, [{ ...tap, x: shift }])
  const left = p.thread
  assert.equal(p.score, 0)
  return [left, run(s)[0]]
}
assert.deepEqual(setPin(40, false), [39, 3])
assert.deepEqual(setPin(40, false, 1), [39, 0])
assert.deepEqual(setPin(62, false), [61, 4])
assert.deepEqual(setPin(62, true), [60, 3])
assert.deepEqual(setPin(1, true), [0, 2])
{
  const s = round('clasp'), [p] = s.players
  p.stacks = [[3], [4, 2], [2, 0, 2, 2], [1, 0, 1], [1, 1]]
  step(s, [tap])
  assert.deepEqual(p.hook, [2, 2])
  assert.equal(p.thread, 790)
  step(s, [{ x: 1, action: true }])
  assert.equal(p.thread, 789)
  assert.deepEqual(p.hook, [2, 2])
  assert.equal(p.miss, 2)
  step(s, [{ x: -1, action: true }])
  assert.equal(p.thread, 788)
  assert.equal(p.hook.length, 0)
  step(s, [{ z: 1 }])
  assert.equal(p.slot, 2)
  assert.equal(p.thread, 786)
  p.slot = 0
  step(s, [tap])
  assert.deepEqual(p.hook, [])
  assert.deepEqual(p.stacks[0], [3])
}
for (let seed = 0; seed < 12; seed++) {
  const p = round('clasp', 4, seed * 9131).players[0]
  const depth = rackDepth(p.stacks)
  assert.ok(depth >= 4 && depth <= 8)
}
console.log('2001 · Last pair at 40 pays 3. Missing pays 0. At 62, pressure changes 4 to 3.')

// 2002. Correct flute, wrong flute, grace boundary and spill with previous points.
function feed(shift, grace, late = false) {
  const s = round('tassel'), [p] = s.players
  Object.assign(p, { started: true, slot: 0, queue: [0, 2, 1],
    stacks: [[1], [1], [], [], [], grace ? [1, 0, 0, 0] : [0, 0, 0]],
    grace, cleared: grace ? 4 : 0 })
  if (late) step(s)
  step(s, [{ x: shift, action: true }])
  return [p.cleared, p.spill, run(s)[0]]
}
assert.deepEqual(feed(0, 0), [4, false, 4])
assert.deepEqual(feed(1, 0), [0, false, 0])
assert.deepEqual(feed(0, 1), [8, false, 8])
assert.deepEqual(feed(0, 1, true), [4, true, 4])
{
  const s = round('tassel'), [p] = s.players
  run(s, 120)
  assert.equal(p.feeds, 0)
  p.stacks[5] = [] // Leave space for both feeds in this timing fixture.
  step(s, [{ x: -1 }])
  assert.equal(spindle(p), 6)
  run(s, 129)
  assert.equal(spindle(p), 5)
  run(s, 185)
  assert.equal(p.feeds, 0)
  step(s)
  assert.equal(p.feed, 186)
  run(s, 203, () => [tap])
  assert.equal(p.feeds, 1)
  step(s, [tap])
  assert.equal(p.feeds, 2)
}
{
  const s = round('tassel'), [p] = s.players
  p.stacks = [[1, 2, 1], [], [], [], [], []]
  p.queue[0] = 2
  step(s, [tap])
  assert.equal(p.grace, 72)
  run(s, 72)
  assert.equal(p.grace, 1)
  step(s)
  assert.ok(p.spill)
}
// Observe every quarter second. Prefer the most matching contacts, then the
// shortest stack and nearest detent. Never consult the course or simulate ahead.
function readCrown(p, t) {
  if (p.finish || p.spill || t % 15) return {}
  let best = -Infinity, x = 0
  p.stacks.forEach((stack, i) => {
    if (stack.length === 4) return
    const contacts = [stack.at(-1), p.stacks[(i + 1) % 6][stack.length], p.stacks[(i + 5) % 6][stack.length]]
    const d = (9 + i - p.slot) % 6 - 3
    const value = contacts.filter(v => v === p.queue[0]).length * 4 - stack.length - Math.abs(d) * .1
    if (value > best) { best = value; x = Math.sign(d) }
  })
  return { x, action: !x && p.cooldown <= 1 }
}

{
  const trials = 128, layouts = new Set(), orders = new Set()
  const target = games.find(g => g.id === 'tassel').targets[0]
  const perfect = Array(8).fill(0), points = Array(8).fill(0)
  let bots = 0, sole = 0, tied = 0, fuel = 0, idleFuel = 0
  for (let n = 0; n < trials; n++) {
    // Include the original single-move chain across the first two bags.
    const seed = n === trials - 1 ? 234923850 : 100003 * n + 1
    const crew = round('tassel', 8, seed), solo = round('tassel', 1, seed)
    const [p] = crew.players
    const side = p.stacks[1][0] === p.queue[0] ? 1 : -1
    layouts.add(p.stacks.map(c => c.length).join(''))
    const order = crew.event.fringes
    orders.add(order.slice(0, 12).map(m => order.indexOf(m)).join(','))
    assert.deepEqual(crew.event.fringes, solo.event.fringes)
    for (const q of crew.players.slice(1)) {
      assert.deepEqual(q.stacks, p.stacks)
      assert.ok(q.stacks.every((c, i) => c !== p.stacks[i]))
    }
    const inputs = t => [
      readCrown(p, t), { x: t ? 0 : side, action: t === 38 },
      ...[22, 42, 1].flatMap(period => [-1, 1].map(x => ({ x, action: t % period === 0 })))
    ]
    run(crew, 39, inputs)
    assert.equal(crew.players[1].cleared, 4)
    const scores = run(crew, 840, inputs)
    const automatic = round('tassel', 8, seed)
    const passive = run(automatic, 840, t => [-1, 1].flatMap(x => [
      { x }, { x, action: !t }, { x: t ? 0 : x }, { x: 0, action: t % 18 === 0 }
    ]))
    assert.ok(passive.every(score => score < 12))
    scores.forEach((score, i) => {
      perfect[i] += Number(score === 12)
      points[i] += score
    })
    const [human, ...rivals] = run(solo, 840, t => [readCrown(solo.players[0], t)])
    assert.deepEqual(solo.players[0], p)
    bots += rivals.filter(v => v === 12).length
    sole += Number(human > Math.max(...rivals))
    tied += Number(human === 12 && rivals.every(v => v === 12))
    const others = rivals.reduce((a, b) => a + b, 0)
    fuel += Number(human + others >= target)
    idleFuel += Number(others >= target)
  }
  assert.ok(layouts.size >= 8 && orders.size >= 32)
  assert.ok(perfect[0] >= trials * .95)
  assert.equal(perfect[1], 0)
  assert.ok(perfect.slice(2).every(n => n < trials * .4))
  assert.ok(points.slice(1).every(n => n < points[0] * .7))
  assert.ok(bots > trials * 3 * .2 && bots < trials * 3 * .55)
  assert.ok(sole > trials / 5 && sole > 2 * tied)
  assert.ok(fuel > trials * .6 && idleFuel < trials * .25)
  console.log('Tassel Mill across', trials, 'seeds', { perfect, bots, sole, tied, fuel, idleFuel })
}
console.log('2002 · Seam scores 4 versus 0. Last grace step keeps 8, one late freezes at 4.')

// 2003. Match the height across pockets. A flip on the last displayed tick
// makes the bottom bead a dot, leaving the row broken for the rival at 360.
function row(flip, delay = 0) {
  const s = round('pleat'), [p, rival] = s.players
  s.event.tick = 299
  for (const pilot of s.players) pilot.tick = 299
  Object.assign(p, { qualified: true, stacks: [[0], [0], [], []], cleared: 13,
    deliveries: 4, drop: 1, slot: 2, pair: [0, 2] })
  Object.assign(rival, { qualified: true, deliveries: 4, drop: 1, slot: 0, pair: [1, 2],
    stacks: [[], [0], [0], []], cleared: 13 })
  s.event.pairs[5] = [0, 1]
  run(s, 840, t => [{ edges: flip && t === 299 + delay ?
    [{ seq: 1, response: 299 / 60, action: true }] : [] }, { x: t === 359 ? 1 : 0 }])
  assert.equal(rival.finish, 360)
  return [p.finish, p.score, rival.score]
}
assert.deepEqual(row(false), [300, 5, 0])
for (const delay of [0, 42, 48]) assert.deepEqual(row(true, delay), [null, 0, 5])
assert.deepEqual(row(true, 49), [300, 5, 0])
for (const deliveries of [1, 2]) {
  const s = round('pleat'), [p] = s.players
  Object.assign(p, { qualified: true, stacks: [[0], [-1, 0], [], []], deliveries,
    drop: 1, slot: 2, pair: [0, 2] })
  step(s)
  assert.equal(p.cleared, deliveries === 2 ? 3 : 0)
  if (deliveries === 2) assert.deepEqual(p.stacks, [[], [], [2], []])
}
{
  const s = round('pleat'), [p] = s.players
  Object.assign(p, { stacks: [[], [], [2, 0, 0], []], pair: [0, 1] })
  run(s, 60, t => t === 59 ? [{ x: 0, action: true }] : [])
  assert.ok(p.qualified)
  assert.equal(p.block, 60)
  assert.equal(p.cleared, 0)
  assert.deepEqual(p.stacks[2], [2, 0, 0])
  run(s, 840, () => [tap, tap])
  assert.equal(s.players[1].qualified, false)
  assert.equal(s.event.noWinner, true)
}
function standings(records) {
  const s = round('pleat')
  s.event.tick = 839
  records.forEach(([finish, block], i) => Object.assign(s.players[i], { finish, block, qualified: true }))
  const scores = run(s)
  assert.equal(s.event.noWinner, !scores.some(Boolean))
  return scores
}
assert.deepEqual(standings([[300], [300], [null, 300]]), [5, 5, 0, 0])
assert.deepEqual(standings([[null, 120], [null, 120]]), [0, 0, 0, 0])
assert.deepEqual(standings([[null, 120], [null, 120], [null, 180]]), [0, 0, 5, 0])
assert.deepEqual(standings([[null], [null]]), [0, 0, 0, 0])
assert.deepEqual(standings([[null]]), [0, 0, 0, 0])
assert.deepEqual(standings([[300]]), [5, 0, 0, 0])
console.log('2003 · A flip at 299 reverses the 300/360 winner even with 48 ticks of travel.')

// Feed a full public pose stream through the fixed private replay window.
// Each sample is a new edge. The final response can arrive on the last drain.
for (const { id, targets, horizontal } of games) {
  assert.equal(targets.length, 8)
  assert.ok(targets.every(v => Number.isSafeInteger(v) && v > 0))
  assert.equal(!!horizontal, id !== 'batik')
  const makeEdge = t => ({ response: t / 60, seq: t, action: id !== 'batik' && t % 19 === 0,
    x: t % 27 === 0 ? -1 : t % 13 === 0 ? 1 : 0, z: horizontal ? 0 : Math.sin(t / 18) })
  const expected = round(id), pose = json(expected.players[0])
  const course = json(expected.event)
  delete course.private
  const before = json(course)
  for (let t = 0; t < 792; t++) advancePrivate(id, course, pose, makeEdge(t), t + 1)
  assert.deepEqual(course, before)
  for (const delay of [0, 42, 48]) {
    const s = round(id)
    run(s, 840, t => {
      const u = t - delay
      return [{ edges: u < 0 || u >= 792 ? [] : [makeEdge(u), makeEdge(u)] }]
    })
    assert.deepEqual(s.players[0], { ...pose, score: s.players[0].score })
  }
}
for (const delay of [42, 48, 49]) {
  const s = round('clasp')
  const p = s.players[0]
  Object.assign(p, { cleared: 1, slot: 0, stacks: [[3], [], [], [], []], hook: [0, 0] })
  run(s, 840, t => [{ edges: t === 791 + delay ? [{ seq: 1, response: 791 / 60, action: true }] : [] }])
  assert.equal(p.finish, delay > 48 ? null : 792)
  assert.equal(p.score, delay > 48 ? 0 : 2)
}

function checkPublic(s) {
  const guest = json(s)
  delete guest.seed
  delete guest.event.private
  assert.ok(!('teams' in guest.event))
  for (let i = 0; i < s.players.length; i++) {
    assert.equal(role(guest, i), '')
    assert.equal(actionWave(guest, i), 0)
    assert.deepEqual(controlsFor(guest, i), controlsFor(s, i))
    assert.equal(cue(guest, i, false), cue(s, i, false))
    assert.match(cue(guest, i, true), /^P1 .+ · P2 .+$/)
    assert.ok(cue(guest, i, false).length <= 100)
    assert.ok(!/NaN|undefined|null/.test(cue(guest, i, false)))
    assert.deepEqual(guest.players[i].inventory, ['Dial', 'Twin'])
    assert.equal(guest.players[i].points, 6)
    assert.equal(guest.players[i].credits, 21)
    assert.equal(guest.players[i].name, 'Seat ' + i)
    for (const key of ['x', 'y', 'z', 'vx', 'vz', 'angle', 'cooldown', 'shield', 'stun'])
      assert.ok(Number.isFinite(guest.players[i][key]))
    assert.ok(guest.players[i].stacks?.every(c => c.length <= 4) ?? true)
  }
}
// Play each real course from its starting pose with ordinary independent key
// taps and cardinal steering. Every human follows the same route on seed 1.
function choose(s, t) {
  const p = s.players[0]
  if (p.finish) return {}
  if (s.id === 'clasp') {
    if (t % 15) return {}
    const goal = [2, 0, 3, 0, 1, 3, 4, 2][s.actionIndex ?? 0]
    if (goal !== p.slot) return { x: Math.sign(goal - p.slot) }
    s.actionIndex = (s.actionIndex ?? 0) + 1
    return tap
  }
  if (s.id === 'pleat') {
    const [target, flip] = [[2, true], [2], [0, true], [2, true], [1, true], [1], [0]][p.deliveries]
    if (t % 60 === 45 && flip) return tap
    return t % 15 ? {} : { x: Math.sign(target - p.slot) }
  }
  if (s.id === 'tassel') return readCrown(p, t)
  const patch = s.event.patches.find((_, i) => !(p.mask & 1 << i))
  const dx = patch.x - p.x - 10 * p.vx, dz = patch.z - p.z - 10 * p.vz
  return Math.abs(dx) > Math.abs(dz) ? { x: Math.sign(dx) } : { z: Math.sign(dz) }
}
let rounds = 0
for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    for (const seats of [Math.max(4, humans), Math.max(4, humans + humans % 2)]) {
      const s = round(id, humans, 318 * humans, seats)
      assert.equal(s.players.length, seats)
      checkPublic(s)
      for (const t of [59, 60, 450, 791, 792, 839]) {
        assert.ok(run(s, t).every(score => score === 0))
        assert.equal(s.event.phase, t < 792 ? 'live' : 'transit')
        assert.ok(s.event.private)
        checkPublic(s)
      }
      const scores = run(s)
      assert.equal(s.event.phase, 'reveal')
      assert.equal(s.event.time, 14)
      assert.ok(!('private' in s.event))
      assert.ok(scores.slice(0, humans).every(score => score === 0))
      assert.ok(s.players.every(p => p.tick === 792))
      if (id === 'batik' && seats === humans) assert.equal(s.event.noFinish, true)
      checkPublic(s)
      const final = structuredClone(s)
      step(s, [tap, tap])
      assert.deepEqual(s, final)
      rounds++
      const active = round(id, humans, 1, seats)
      const scores2 = run(active, 840, t => Array(humans).fill(choose(active, t)))
      assert.ok(scores2.slice(0, humans).every(score => score > 0))
      assert.ok(active.players.slice(0, humans).every(p => p.finish && p.finish <= 792))
      rounds++
    }
  }
  let positives = 0
  for (let i = 0; i < 8; i++) {
    const seed = i * 310982, a = round(id, 1, seed), b = round(id, 1, seed)
    run(a)
    run(b, 840, () => [{ x: -1, action: true }])
    // The competition can change the score. It cannot change a bot's decisions.
    for (let j = 1; j < 4; j++) {
      const { score, ...pose } = a.players[j]
      positives += Number(score > 0)
      assert.deepEqual({ ...pose, score: b.players[j].score }, b.players[j])
    }
  }
  assert.ok(positives > 0)
  console.log(id, positives + '/24 positive bot scores with idle human')
}
console.log(rounds + ' crew/fill rounds passed, including public JSON, zero idle scores, replay and freeze.')
