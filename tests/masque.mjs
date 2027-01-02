import assert from 'node:assert/strict'
import { createTiming } from '../site/challenges/timing.js'
import {
  games, setup, step, swapJobs, controlsFor, actionWave, role, cue,
  canopy, canopyHeight, weightHeight, rotate, cameo, cameoScore,
  silk, snareEnd
} from '../site/challenges/masque.js'

function start(id, humans = 4, seed = 20, n = Math.max(humans, 4), practice = true) {
  const players = Array.from({ length: n }, (_, i) => ({ score: 99, credits: 40 + i,
    points: i * 10, node: i, cores: i + 1, gear: ['Dial'], badge: !i }))
  const s = { id, practice, humans, seed, phase: 'ready', players }
  setup(s)
  return s
}

const scores = s => s.players.map(p => p.score)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b)
function until(s, last, inputs = () => []) {
  while (s.event.tick < last) {
    step(s, inputs(s.event.tick + 1, s), 1 / 60)
    if (s.event.tick < 840) assert.ok(s.players.every(p => p.score === 0))
  }
  return s
}

function finish(s, inputs) {
  until(s, 840, inputs)
  assert.equal(s.event.phase, 'reveal')
  assert.ok(!('private' in s.event))
  const after = JSON.stringify(s)
  step(s, [{ x: 1, action: true }])
  assert.equal(JSON.stringify(s), after)
  return s
}

// 2012. One fixed defensive line, with time to cross it only when the
// courier spends a clasp. Move just the defender's tap to change it back.
function silkLine(boost, early) {
  const s = start('silkrun', 4, 2012)
  Object.assign(s.players[0], { x: 0, z: -2.14 })
  Object.assign(s.players[1], { x: -.95, z: -3.05 })
  const inputs = t => [t < 11 ? {} : { z: -1, action: boost && t === 11 },
    t === (early ? 1 : 11) ? { x: 1, action: true } : {}]
  until(s, 84, inputs)
  const frozen = JSON.stringify(s.players)
  until(s, 839, inputs)
  assert.equal(JSON.stringify(s.players), frozen)
  return finish(s, inputs)
}
const caught = silkLine(false, false), escape = silkLine(true, false), lead = silkLine(true, true)
assert.deepEqual([caught, escape, lead].map(s => [s.event.outcome, s.event.end, ...scores(s)]),
  [['tag', 43, 0, 5, 0, 0], ['gate', 84, 5, 0, 0, 0], ['tag', 32, 0, 5, 0, 0]])
assert.ok(escape.players[1].stun > 0)
assert.equal(escape.players[0].bursts, 1)
for (const fraction of [.5, 1]) {
  const s = start('silkrun')
  Object.assign(s.players[0], { x: 0, z: silk.gate + fraction * silk.speed })
  Object.assign(s.players[1], { x: 0, z: silk.gate + silk.tag + silk.reach / silk.lunge,
    angle: Math.PI, lunge: 1, awake: true })
  step(s, [{ z: -1 }])
  assert.equal(s.event.outcome, fraction === 1 ? 'tag' : 'gate')
  near(s.players[0].z, silk.gate)
}
{
  const s = start('silkrun')
  const q = s.players[1], w = s.event.walls[0]
  Object.assign(q, { x: w.x, z: w.z + 1, angle: Math.PI })
  const tip = snareEnd(s.event, q)
  near(tip.z, w.z + w.depth + silk.body)
  until(s, 24, t => [{}, t === 1 ? { z: -1, action: true } : { x: 1 }])
  assert.equal(q.lunge, 24)
  near(q.z, w.z + 1)
  until(s, 48)
  near(q.z, tip.z)
  near(q.x, tip.x)
  assert.equal(q.stun, 84)
  until(s, 132, () => [{}, { x: 1, action: true }])
  assert.equal(q.stun, 0)
  assert.equal(q.attempt, 1)
  assert.equal(controlsFor(s, 1).action, 'Snare')
  step(s, [{}, { action: true, wave: 0 }])
  assert.equal(q.attempt, 1)
  step(s, [{}, { action: true, tapX: 1, tapZ: 0, wave: 1 }])
  assert.equal(q.attempt, 2)
  near(q.angle, Math.PI / 2)
}
{
  const s = finish(start('silkrun'), t => [{}, { x: t <= 24 ? 1 : 0 }, { x: t <= 23 ? 1 : 0 }])
  assert.equal(s.event.outcome, 'time')
  assert.deepEqual(scores(s), [0, 5, 0, 0])
}
for (const n of [4, 8]) for (const side of [-1, 1]) {
  const s = start('silkrun', n, 2012)
  const x = side * (n === 4 ? 1.9 : 2.3)
  finish(s, (t, s) => [Math.abs(s.players[0].x - x) > .02 ? { x: side } : { z: -1 }])
  assert.equal(s.event.outcome, 'gate')
  assert.ok(s.event.end >= 480 && s.event.end <= 600)
  assert.equal(s.players[0].score, 5)
}
console.log('2012 · guard catches on 43, burst escapes on 84, leading snare catches on 32')

// Compare paired deals from normal solo starts. Active pilots wait a
// reaction interval before moving, and only read visible positions,
// velocity and snare poses. Reuse the same legal stick between decisions.
function soloSilk(seed, job, style, side = 1) {
  const s = start('silkrun', 1, seed)
  if (job === 'Guard') swapJobs(s)
  s.phase = 'play'
  const p = s.players[0], courier = s.players[s.event.solo]
  let held = {}
  finish(s, t => {
    const tick = t - 1
    let action = false
    if (job === 'Guard') {
      if (style === 'once') action = tick === 1
      if (style === 'lead' && tick && tick % 18 === 0) {
        const x = courier.x + 24 * courier.vx - p.x
        const z = courier.z + 24 * courier.vz - p.z
        const d = Math.hypot(x, z)
        held = d ? { x: .74 * x / d, z: .74 * z / d } : {}
        action = !p.cooldown && d < 1.8 && Math.hypot(courier.x - p.x, courier.z - p.z) < 2.45
      }
    } else if (tick && tick % 12 === 0) {
      const direction = s.event.side * side
      const turning = p.x * direction < 1.9 && p.z > 1.9
      held = turning ? { x: direction * Math.SQRT1_2, z: -Math.SQRT1_2 } : { z: -1 }
      action = !p.cooldown && p.bursts > 0 && s.players.slice(1).some(g =>
        (g.windup || g.lunge) && Math.hypot(g.x - p.x, g.z - p.z) < 2.6)
    }
    return [{ ...held, action }]
  })
  if (job === 'Courier') {
    assert.ok(p.attempt <= 2)
    if (p.score) {
      assert.equal(s.event.outcome, 'gate')
      near(p.z, silk.gate)
    }
  }
  return { won: p.score === 5, tag: s.event.outcome === 'tag', acted: p.attempt > 0 }
}
{
  const deals = (...args) => Array.from({ length: 32 }, (_, i) => soloSilk(100003 * i + 1, ...args))
  const idle = deals('Guard', 'idle')
  const once = deals('Guard', 'once').filter(r => r.won).length
  const lead = deals('Guard', 'lead').filter(r => r.won && r.acted).length
  assert.ok(idle.every(r => !r.won && !r.acted))
  const helpers = idle.filter(r => r.tag).length
  assert.ok(helpers < 16, 'Bot teammates stopped most Couriers by themselves')
  assert.ok(lead >= 20 && lead >= once + 6, 'Leading a Snare should beat a single blind tap')
  const routes = [-1, 1].map(side => {
    const runs = deals('Courier', 'react', side)
    assert.ok(runs.some(r => r.won && r.acted), 'A visible Snare should allow a Burst escape')
    return runs.filter(r => r.won).length
  })
  assert.ok(routes.every(wins => wins >= 5 && wins < 32), 'Both paths should allow escapes and catches')
  console.log('Silk Run · 32 paired seeds · bot-only tags', helpers, 'one Snare wins', once,
    'active Guard wins', lead, 'Courier wins on mirrored approaches', ...routes)
}

// 2009. An airborne pilot is still a column under the weight. Moving
// beforehand saves the same hop. Near the rim the stumble itself can kill.
function weightRun(run) {
  const s = start('canopy', 4, 2009)
  Object.assign(s.event, { tick: 706, weights: [{ x: 0, z: 0, at: 765 }] })
  Object.assign(s.players[0], { x: 0, z: 0 })
  s.players.forEach(p => { p.awake = true })
  return finish(s, t => [{ x: Number(run && t < 740), action: t === 740 }])
}
const hit = weightRun(false), dodge = weightRun(true)
assert.equal(hit.players[0].cause, 'hit')
assert.ok(hit.players[0].hop > 0)
assert.equal(hit.players[0].out, 752)
assert.equal(dodge.players[0].score, 5)
for (const hop of [false, true]) {
  const s = start('canopy')
  Object.assign(s.event, { tick: 763, weights: [{ x: 2.85, z: 0, at: 765 }] })
  s.players.forEach((p, i) => Object.assign(p, { x: i ? -1 : 4, z: i, awake: true }))
  until(s, 765, t => [{ action: hop && t === 764 }])
  const p = s.players[0]
  assert.equal(p.stun, hop ? 0 : 24)
  near(weightHeight(s.event, s.event.weights[0]), canopyHeight(s.event, 2.85, 0))
  assert.ok(p.y > canopyHeight(s.event, 4, 0) || !hop)
  finish(s)
  assert.equal(p.out, hop ? 0 : 771)
  assert.equal(p.score, hop ? 5 : 0)
}
for (const sign of [-1, 1]) {
  const s = start('canopy')
  s.players.forEach((p, i) => Object.assign(p, { x: i ? -4.3 * sign : 4.3 * sign, z: 0,
    awake: true, out: i > 1 ? 1 : 0 }))
  step(s, [{ x: sign, action: true }, { x: -sign }])
  assert.equal(s.event.end, 1)
  assert.deepEqual(scores(finish(s)), [0, 0, 0, 0])
}
// A jump outside the warning still uses the original arc. An early tap
// during the cue spends its attempt, but doesn't lift either foot yet.
{
  const s = start('canopy')
  const p = s.players[1]
  step(s, [{}, { action: true }])
  assert.equal(p.hop, canopy.hop)
  until(s, 54)
  assert.equal(p.hop, 1)
  step(s)
  assert.equal(p.hop, 0)
  until(s, 87)
  assert.equal(cue(s, 1), 'Hop now')
  step(s, [{}, { action: true, wave: 1 }])
  assert.equal(p.hop, 0)
  assert.equal(cue(s, 1), 'Hop set')
  assert.equal(actionWave(s, 1), 2)
  assert.deepEqual(controlsFor(s, 1), { control: 'steer', action: '' })
  const x = p.x
  step(s, [{}, { x: -1, action: true, wave: 1 }])
  assert.ok(p.x < x)
  assert.equal(p.attempt, 2)
  until(s, 137)
  assert.equal(p.hop, 0)
  step(s)
  assert.equal(p.hop, 54)
  assert.equal(p.strike, 138)
  assert.equal(cue(s, 1), 'Airborne')
}
// Taps on either side of the old 54-tick cutoff now deliberately share
// one takeoff. Waiting without moving or pressing still disqualifies P2.
for (const age of [canopy.hop - 1, canopy.hop]) {
  const s = start('canopy')
  Object.assign(s.event, { tick: 765 - age - 1, weights: [{ x: 0, z: 0, at: 765 }] })
  s.players.forEach(p => { p.awake = true })
  until(s, 765, t => [{ action: t === 765 - age }])
  assert.equal(s.players[0].strike, 738)
  assert.equal(s.players[0].stun, 0)
}
{
  const s = start('canopy', 4, 2009)
  const p = s.players[1]
  until(s, 120)
  assert.equal(cue(s, 1), 'Hop now')
  step(s)
  assert.notEqual(cue(s, 1), 'Hop now')
  until(s, 165)
  assert.equal(p.cause, 'idle')
  assert.equal(p.out, 165)
  assert.equal(p.attempt, 0)
  assert.equal(finish(s, () => [{}, { action: true }]).players[1].score, 0)
}

// Start from the same four-human deal for local and remote P2. Use the
// real shared timing path. Other pilots run out of the target shadow.
// P2 only reacts to the public cue and has no earlier qualifying input.
function fiveShocks(link, reaction) {
  const s = start('canopy', 4, 2009)
  Object.assign(s, { phase: 'play', leg: 1 })
  const host = createTiming(), client = createTiming()
  const ms = ticks => ticks * 1000 / 60
  const idle = { x: 0, z: 0 }, p = s.players[1]
  assert.ok(host.sync(s, 0))
  function advance(tick) {
    until(s, tick, t => {
      const frame = host.drain(s), w = s.event.weights.at(-1)
      return s.players.map((q, i) => {
        if (i === 1) return frame[i]
        const dodge = w && w.at > t && Math.hypot(q.x - w.x, q.z - w.z) < 1.45
        return { x: dodge ? w.x > 0 ? -1 : 1 : 0, action: (t - 88 - reaction) % 150 === 0 }
      })
    })
  }
  for (let index = 0; index < 5; index++) {
    const at = 165 + index * 150
    const show = at - 78
    advance(show - 1)
    assert.notEqual(cue(s, 1), 'Hop now')
    advance(show)
    assert.equal(s.event.weights[index].at, at)
    assert.equal(cue(s, 1), 'Hop now')
    assert.match(cue(s, 0, true), /P2 Hop now$/)
    if (!index) assert.equal(p.awake, false)
    const view = JSON.parse(JSON.stringify(s, (key, value) =>
      key === 'private' || key === 'seed' ? undefined : value))
    assert.equal(cue(view, 1), 'Hop now')
    const first = client.present(view, 1, idle, ms(show + link))
    const press = client.capture(1, idle, 'action', ms(show + link + reaction))
    assert.equal(press.wave, index)
    advance(show + 2 * link)
    assert.ok(host.receive(s, 1, first, ms(s.event.tick)))
    const arrival = show + 2 * link + reaction
    advance(arrival)
    assert.ok(host.receive(s, 1, press, ms(arrival)))
    advance(arrival + 1)
    assert.equal(p.attempt, index + 1)
    assert.equal(p.strike, Math.max(at - 27, arrival + 1))
    assert.equal(cue(s, 1), link ? 'Airborne' : 'Hop set')
    assert.equal(host.receive(s, 1, press, ms(arrival + 1)), false)
    advance(at)
    assert.equal(p.out, 0)
    assert.equal(p.stun, 0)
    assert.ok(p.hop > 0 && p.y > canopyHeight(s.event, p.x, p.z))
  }
  advance(840)
  assert.equal(p.score, 5)
}
for (const reaction of [12, 15, 18]) for (const link of [0, 21]) fiveShocks(link, reaction)
console.log('Sag Circus · 30/30 cue reactions at 200–300 ms with 0 or 350 ms each way cleared the shock')
{
  const s = start('canopy')
  until(s, 30, () => s.players.map(() => ({ z: -.1 })))
  const target = structuredClone(s.event.weights[0])
  assert.ok(target.at - s.event.tick >= 120)
  until(s, 160)
  assert.deepEqual(s.event.weights[0], target)
  assert.equal(target.at, 165)
}
console.log('2009 · downstroke hit on 752, grounded fall on 771, both saves earn 5')

// 2010. A fixed eastward crossing from rest. Reverse the sleeve while
// holding up and then compensate with down on the same next segment.
const flower = (at, x = 1.3, z = 0) => ({ at, until: at + 104, x, z, from: { x, z },
  to: { x, z: z + .75 }, vx: 0, vz: .75 / 104, taken: 0 })
function curl(tick, input, pair = false) {
  const s = start('turncoat', 4, 2010)
  Object.assign(s.event, { tick, turn: tick ? -1 : 1, prize: flower(tick + 1) })
  s.players.forEach((p, i) => {
    if (!i || (pair && i === 1)) Object.assign(p, { x: 0, z: 0, startX: 0, startZ: 0 })
  })
  return until(s, tick + 105, () => [input, pair ? input : {}])
}
const up = { z: -1 }, down = { z: 1 }
assert.equal(curl(0, up).players[0].catches, 1)
assert.equal(curl(0, { x: 1 }).players[0].catches, 0)
assert.equal(curl(210, up).players[0].catches, 0)
assert.equal(curl(210, down).players[0].catches, 1)
const shared = curl(0, up, true)
assert.equal(shared.players[0].strike, shared.players[1].strike)
assert.equal(shared.players[1].catches, 1)
assert.match(cue(shared, 0, true), /^P1 Up → right · 1 · P2 Up → right · 1$/)
{
  const s = start('turncoat')
  s.event.turn = 1
  until(s, 90)
  assert.equal(s.event.nextTurn, -1)
  until(s, 209)
  step(s, [up])
  assert.equal(s.event.turn, -1)
  assert.ok(s.players[0].vx < 0)
  assert.equal(s.event.nextTurn, 0)
}
{
  const s = start('turncoat', 4, 2010)
  // First pickup on window six. A later rival can still win 1–2.
  Object.assign(s.event, { tick: 525, turn: 1, prize: flower(526, 0, 0), next: flower(631, 2, 0) })
  Object.assign(s.players[0], { awake: true, x: 0, z: 0 })
  Object.assign(s.players[1], { awake: true, x: 2, z: 0 })
  until(s, 631)
  assert.equal(s.players[0].catches, 1)
  s.event.next = flower(736, 2, 0)
  assert.deepEqual(scores(finish(s)), [1, 2, 0, 0])
}
console.log('2010 · reversed grip misses until corrected, a first catch loses 1–2')

// 2011. A fan opens after 24 ticks. Last-step displacement counts, but
// an equally aimed pleat one step later is still opening at capture.
function stamp(tap, angle = 0) {
  const s = start('cameo', 4, 2011)
  const e = s.event
  e.tick = 815
  e.target = e.dais = { x: 0, z: 0 }
  Object.assign(s.players[0], { x: .48, z: 0, awake: true, angle })
  Object.assign(s.players[1], { x: -.38, z: 0, awake: true, angle: Math.PI / 2 })
  return finish(s, t => [{}, { action: t === tap }])
}
const posed = stamp(817), shoved = stamp(816)
assert.deepEqual(scores(posed), [5, 4, 0, 0])
assert.deepEqual(scores(shoved), [3, 4, 0, 0])
near(shoved.players[0].x, 1.44)
assert.equal(shoved.players[0].miss, 840)
assert.equal(stamp(817, Math.PI).players[0].score, 4)
for (const [x, expected] of [[.6, 5], [.6 + 1e-8, 4], [1.2, 4], [1.8, 3], [2.4, 2], [2.40000001, 0]]) {
  const e = { dais: { x: 0, z: 0 } }
  const p = { x, z: 0, awake: true, angle: cameo.facing }
  assert.equal(cameoScore(e, p), expected)
  assert.equal(cameoScore(e, { ...p, awake: false }), 0)
}
for (const side of [-1, 1]) {
  const s = start('cameo')
  Object.assign(s.players[0], { x: 0, z: 0, awake: true })
  for (const i of [1, 2]) {
    const sign = i === 1 ? side : -side
    Object.assign(s.players[i], { x: sign, z: 0, fanAngle: -sign * Math.PI / 2, windup: 1 })
  }
  step(s)
  near(s.players[0].x, 0)
  near(s.players[0].z, 0)
}
{
  const s = start('cameo')
  s.players.forEach((p, i) => Object.assign(p, { x: i ? -1 : 0, z: i ? (i - 2) * .7 : 0,
    fanAngle: Math.PI / 2, windup: i ? 1 : 0 }))
  step(s)
  near(s.players[0].x, cameo.shove)
  assert.equal(s.players[0].shield, 30)
  const old = s.players[0].x
  Object.assign(s.players[1], { x: 0, z: 0, windup: 1 })
  step(s)
  near(s.players[0].x - old, cameo.shove / 4)
}
{
  const a = start('cameo')
  a.players.forEach(p => Object.assign(p, { x: 0, z: 0, awake: true }))
  const b = structuredClone(a)
  b.players.reverse()
  step(a)
  step(b)
  b.players.reverse()
  a.players.forEach((p, i) => {
    near(p.x, b.players[i].x)
    near(p.z, b.players[i].z)
  })
}
console.log('2011 · tap on 816 shifts final pose from 0.2R to 0.6R, 5 to 3')

// Action epochs and separate stick updates. The wrong wave cannot spend
// the new opportunity, suppress a move or repeat the previous tap.
for (const [id, interval] of [['canopy', 84], ['cameo', 90], ['silkrun', 90]]) {
  const s = start(id)
  assert.equal(actionWave(s, 0), 0)
  until(s, interval, () => [{ action: true, wave: 0 }])
  assert.equal(actionWave(s, 0), 1)
  assert.equal(controlsFor(s, 0).control, 'move')
  const p = s.players[0], old = p.x
  step(s, [{ x: 1, wave: 0, action: true }])
  assert.equal(p.attempt, 1)
  assert.ok(p.x > old)
  step(s, [{ wave: 1, action: true }])
  assert.equal(p.attempt, 2)
  if (id === 'silkrun') {
    assert.equal(p.bursts, 0)
    until(s, 220, () => [{ action: true, wave: 2 }])
    assert.equal(p.attempt, 2)
    assert.equal(controlsFor(s, 0).control, 'steer')
  }
}

{
  const s = start('silkrun', 1)
  const original = JSON.stringify(s)
  assert.equal(role(s, 0), 'Courier')
  swapJobs(s)
  assert.equal(role(s, 0), 'Guard')
  assert.equal(controlsFor(s, 0).action, 'Snare')
  assert.equal(controlsFor(s, 1).action, 'Burst')
  assert.equal(s.players[1].z, silk.start)
  swapJobs(s)
  assert.equal(JSON.stringify(s), original)
  step(s)
  swapJobs(s)
  assert.equal(s.event.solo, 0)
  const shared = start('silkrun', 2)
  swapJobs(shared)
  assert.equal(shared.event.solo, 0)
  const voyage = start('silkrun', 6, 99, 6, false)
  const all = new Set([voyage.event.solo])
  for (let i = 1; i < 6; i++) {
    setup(voyage)
    all.add(voyage.event.solo)
  }
  assert.equal(all.size, 6)
  assert.equal(voyage.silkrunCount, 6)
}


function deliberate(s, i) {
  const { event: e, players } = s, p = players[i]
  if (s.id === 'canopy') {
    const w = e.weights.find(w => w.at > e.tick)
    const action = !!w && w.at - e.tick === 30
    if (w && Math.hypot(p.x - w.x, p.z - w.z) < 1.5) {
      return { x: w.x > 0 ? -1 : 1, action }
    }
    return w ? { action } : { x: -.23 * p.x, z: -.23 * p.z }
  }
  if (s.id === 'turncoat') {
    const f = e.prize.taken ? e.next : e.prize
    if (!f) return {}
    const x = f.x - p.x, z = f.z - p.z
    const scale = Math.max(.6, Math.hypot(x, z))
    return rotate(x / scale, z / scale, -e.turn)
  }
  if (s.id === 'cameo') {
    const x = e.target.x - p.x, z = e.target.z - p.z
    const d = Math.max(1, Math.hypot(x, z))
    return e.tick < 825 ? { x: x / d, z: z / d, action: e.tick === 684 } : { z: .1 }
  }
  return i !== e.solo ? { action: e.tick === 35, x: i % 2 ? 1 : -1 }
    : p.x < 2.23 ? { x: 1 } : { z: -1, action: e.tick === 150 || e.tick === 260 }
}

function publicCheck(s) {
  const { seed, event: { private: hidden, ...event }, ...view } = s
  const wire = JSON.stringify({ ...view, event })
  const guest = JSON.parse(wire)
  assert.deepEqual(guest, { ...view, event })
  assert.ok(wire.length < 16300)
  assert.ok(!wire.includes('"private"') && !wire.includes('"seed"'))
  assert.ok(!('teams' in guest.event))
  for (let i = 0; i < guest.players.length; i++) {
    const p = guest.players[i]
    for (const k of ['x', 'y', 'z', 'angle', 'vx', 'vz', 'stun', 'shield', 'cooldown', 'strike', 'miss', 'score']) {
      assert.ok(Number.isFinite(p[k]), k)
    }
    assert.deepEqual(controlsFor(guest, i), controlsFor(s, i))
    assert.equal(role(guest, i), role(s, i))
    assert.equal(actionWave(guest, i), actionWave(s, i))
    assert.equal(cue(guest, i, false), cue(s, i, false))
    assert.ok(cue(guest, i, false).length <= 100)
    assert.equal(p.credits, 40 + i)
    assert.equal(p.cores, i + 1)
    assert.equal(p.points, i * 10)
    assert.equal(p.node, i)
    assert.deepEqual(p.gear, ['Dial'])
  }
  assert.match(cue(guest, 0, true), /^P1 .* · P2 /)
}

let rounds = 0
for (const game of games) {
  const { id, targets } = game
  assert.equal(targets.length, 8)
  assert.ok(targets.every(x => Number.isInteger(x) && x > 0))
  for (let humans = 1; humans <= 8; humans++) for (const even of [false, true]) {
    const n = Math.max(4, humans + (even ? humans % 2 : 0))
    for (const idle of [false, true]) {
      const s = start(id, humans, 42 + humans, n, false)
      s.phase = 'play'
      const inputs = () => idle ? [] : Array.from({ length: humans }, (_, i) => deliberate(s, i))
      for (const t of [0, 51, 231, 527, 839]) {
        until(s, t, inputs)
        publicCheck(s)
      }
      finish(s, inputs)
      publicCheck(s)
      if (idle) assert.ok(scores(s).slice(0, humans).every(score => !score))
      assert.equal(s.event.time, 14)
      rounds++
    }
  }

  // Recreate the same normal start at three render frequencies using one
  // fixed host accumulator, including the 350 ms return in both directions.
  function batched(hz, delay) {
    const s = start(id, 4, 99)
    const queue = []
    for (let frame = 1; frame <= 14 * hz; frame++) {
      while (s.event.tick < Math.floor(frame * 60 / hz)) {
        queue.push(s.players.map((p, i) => ({ ...deliberate(s, i), wave: p.attempt })))
        step(s, queue.length > delay ? queue.shift() : [], 1 / 60)
      }
    }
    return s
  }
  for (const delay of [0, 42]) {
    const expected = batched(60, delay)
    assert.deepEqual(batched(30, delay), expected)
    assert.deepEqual(batched(120, delay), expected)
    if (!delay) assert.ok(scores(expected).some(x => x > 0), id)
  }

  // With every pilot a bot, mirror each delayed instruction into a second
  // all-human state. Same pose, contacts and scores, no privileged path.
  const bots = start(id, 4, 712)
  const manual = structuredClone(bots)
  bots.humans = 0
  for (let t = 1; t <= 840; t++) {
    const plans = bots.event.private.bots
    step(bots)
    const inputs = plans.map(b => b.due === t ? b.pending : b.stick)
    for (const input of inputs) assert.ok(Math.hypot(input.x ?? 0, input.z ?? 0) <= 1 + 1e-9)
    step(manual, inputs)
    if (t % 120 === 0) assert.deepEqual(bots.players, manual.players)
  }
  assert.deepEqual(bots.event, manual.event)
}
console.log(rounds + ' rounds · 1–8 humans, both fills, idle, active, masked guest views, inventory')
console.log('All four normal starts · fixed steps at 30/60/120 Hz with 0/42 ticks of simulated delay, plus bot replay')
