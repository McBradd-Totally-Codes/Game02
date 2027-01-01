import assert from 'node:assert/strict'
import * as h from '../site/challenges/hollows.js'

const tau = 2 * Math.PI
const cardinals = [{ x: 1 }, { z: 1 }, { x: -1 }, { z: -1 }]
const score = s => s.players.map(p => p.score)
function game(id, humans = 4, seed = 127, wing = false) {
  const n = Math.max(4, humans + (wing && humans % 2 ? 1 : 0))
  const s = { id, humans, seed, players: Array.from({ length: n }, (_, badge) => ({ badge, node: 14 })) }
  h.setup(s)
  return s
}
function tick(s, drive = () => ({})) {
  h.step(s, s.players.slice(0, s.humans).map((p, i) => drive(s, p, i, s.event.tick + 1)), 1 / 60)
}
function finish(s, drive, rate = 60) {
  for (let frame = 1; frame <= rate * 14; frame++) {
    while (s.event.tick < Math.floor(frame * 60 / rate)) tick(s, drive)
  }
  assert.equal(s.event.phase, 'reveal')
  assert.equal(s.event.time, 14)
  assert.equal(s.event.private, undefined)
  return s
}
function almost(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b)
}
const fixed = () => ({ x: 1, action: true })
const idle = () => ({})
const correct = c => c.arms.findIndex(a => h.fits(c, a))
const walk = p => cardinals[(Math.round(p.turn * 4 / tau) + 1) % 4]
const tangent = p => ({ x: -Math.sin(p.turn), z: Math.cos(p.turn) })

function sip(s, p, slide = true) {
  // Read only the visible wind. Wait until the tail has cleared the sail.
  const wind = h.gusts(s, p)
  const front = wind.find(g => (p.x - g.x) * g.dir >= -.75)
  if (slide && front?.end === 105) {
    return { action: !p.rising, x: wind.some(g => g !== front && g.age >= 0 && Math.abs(g.x - p.x) < 2.5) ? 0 : front.dir }
  }
  const hide = front && front.age >= 0 && Math.abs(p.x - front.x) < 1.4
  return { action: p.rising ? hide : !hide }
}
function dodge(s, p) {
  const { old, last } = s.event.trail
  const x = last.x - old.x, z = last.z - old.z, len = Math.hypot(x, z)
  const vx = -z / len * 2.2 - p.x, vz = x / len * 2.2 - p.z
  const n = Math.max(1, Math.hypot(vx, vz))
  return { x: vx / n, z: vz / n }
}
function deliberate(s, p, i, t) {
  if (s.id === 'capstan') return walk(p)
  if (s.id === 'sipper') return sip(s, p)
  if (s.id === 'drumfoot') return dodge(s, p)
  return t % 83 === 0 ? { ...cardinals[correct(h.carving(s, p))], action: true } : {}
}

// Sun Sippers. First expose on step 11. A gust at step 158 ends a
// 147-step interval. Keep that fraction for the next 147-step interval.
{
  const s = game('sipper')
  s.event.gusts = [{ start: 92, dir: 1, end: 149 }]
  s.event.private.wind = []
  const drive = (s, p, i, t) => {
    if (i === 0) return { action: [1, 249, 406].includes(t) }
    if (i === 1) return { action: [249, 547].includes(t) }
    if (i === 2) return { action: t === 148 }
    return {}
  }
  for (let t = 1; t <= 248; t++) {
    tick(s, drive)
    const [p, , q] = s.players
    if (t <= 11) {
      assert.equal(p.lift, t)
      assert.equal(p.exposed, Number(t === 11))
    }
    if (t === 157) assert.deepEqual([p.exposed, p.lift, q.lift, q.stun], [147, 11, 10, 0])
    if (t === 158) assert.deepEqual([p.exposed, p.lift, p.stun, q.stun], [147, 0, 90, 90])
    if (t >= 158) assert.equal(p.stun, 248 - t)
  }
  finish(s, drive)
  assert.deepEqual(s.players.map(p => p.exposed), [294, 288, 0, 0])
  assert.deepEqual(score(s), [49, 48, 0, 0])
}
{
  const s = game('sipper')
  assert.equal(s.event.gusts.length, 1)
  assert.equal(h.controlsFor(s, 0).action, 'Rise')
  tick(s, () => ({ action: true }))
  assert.equal(h.controlsFor(s, 0).action, 'Hide')
  finish(s, (s, p, i) => sip(s, p, i === 0))
  assert.ok(s.players[0].score > s.players[1].score)
  assert.ok(s.players[0].score >= 105)
}

// Underfoot. Freeze the newer clue. Mirror just the older clue.
for (const side of [-1, 1]) {
  const s = game('drumfoot')
  s.event.trail = { old: { x: -side, z: 0 }, last: { x: 0, z: 0 }, age: 0 }
  for (const [i, p] of s.players.entries()) Object.assign(p, { x: i === 0 ? 2 : -2, z: 0, ramp: false })
  for (let t = 1; t <= 210; t++) {
    tick(s)
    assert.equal(!!h.ridge(s), t > 120)
  }
  assert.deepEqual(s.players.map(p => p.cause), side === 1 ? ['Ridge', '', '', ''] : ['', 'Ridge', 'Ridge', 'Ridge'])
  assert.ok(s.event.reveal.tick > 120)
}
{
  const s = game('drumfoot')
  s.event.tick = 750
  s.event.trail = { old: { x: -4, z: 0 }, last: { x: -3, z: 0 }, age: 119 }
  s.players.slice(1).forEach(p => { p.cause = 'Edge'; p.out = 108 })
  Object.assign(s.players[0], { x: -3 + 7.4 * 77 / 89 + .14, z: 1.24, ramp: false })
  finish(s)
  assert.equal(s.players[0].out, 828)
  assert.deepEqual(score(s), [0, 0, 0, 0])
}
{
  const s = finish(game('drumfoot'), (s, p, i) => i < 2 ? dodge(s, p) : {})
  assert.deepEqual(score(s), [5, 5, 0, 0])
  assert.equal(s.players[2].cause, 'Edge')
}

// Mosaic Mender. Detect outline-only and route-only impostors independently.
for (let seed = 1; seed <= 128; seed++) {
  const s = game('tessera', 4, seed)
  assert.equal(new Set(s.event.carvings.map(c => c.shape)).size, 4)
  let prior = -1
  for (const c of s.event.carvings) {
    const target = correct(c), plug = c.arms[target]
    assert.notEqual(target, prior)
    prior = target
    assert.equal(c.arms.filter(a => h.fits(c, a)).length, 1)
    assert.ok(c.arms.some(a => a.shape === c.shape && !h.fits(c, a)))
    assert.ok(c.arms.some(a => a.shape !== c.shape && a.left === c.left && a.right === c.right))
    assert.ok(!h.fits({ ...c, left: 1 - c.left }, plug))
    assert.ok(!h.fits({ ...c, right: 1 - c.right }, plug))
  }
}
{
  const s = game('tessera')
  const drive = (s, p, i, t) => {
    const target = correct(h.carving(s, p))
    const bad = i === 0 && t === 1 || i === 1 && t === 240
    if (bad) return { ...cardinals[(target + 1) % 4], action: true }
    if (i === 2) return { ...cardinals[correct(s.event.carvings[0])], action: true }
    if (i === 3) return { ...cardinals[target], action: true, wave: 1 }
    if ([35, 95, 155, i ? 296 : 215].includes(t)) return { ...cardinals[target], action: true }
    return {}
  }
  tick(s, drive)
  assert.equal(s.players[0].retry, 33)
  for (let t = 2; t < 34; t++) tick(s, drive)
  assert.equal(s.players[0].retry, 1)
  finish(s, drive)
  assert.deepEqual(score(s), [6, 5, 1, 0])
  assert.deepEqual(s.players.map(p => p.finish), [215, 296, null, null])
}
{
  const s = finish(game('tessera'), (s, p, i, t) => t <= i * 83 ? deliberate(s, p, i, t) : {})
  assert.deepEqual(score(s), [0, 1, 2, 3])
  assert.equal(h.cue(s, 0), 'Most fitted')
}

// Capstan Climb. Compare held keys to analog, a failed tight path and two
// forced slips. Avoid using any prescribed input sequence to award a turn.
{
  const s = game('capstan')
  const drive = (s, p, i, t) => {
    if (i === 0) return walk(p)
    if (i === 1) return tangent(p)
    if (i === 2) return t < 20 ? { x: -1 } : tangent(p)
    const back = t === 1 || t === 150
    const out = t === 84 || t === 230
    const sign = (t < 6 || t >= 150 && t < 155) ? -1 :
      (t >= 84 && t < 89 || t >= 230 && t < 235) ? 1 : 0
    return back || out || sign ? { x: sign * Math.cos(p.turn), z: sign * Math.sin(p.turn) } : tangent(p)
  }
  finish(s, drive)
  assert.deepEqual(score(s), [5, 5, 0, 4])
  assert.equal(s.players[0].finish, 539)
  assert.ok(s.players[2].peak > 3 * tau && s.players[2].wound === 0)
  assert.ok(s.players[3].peak > 3 * tau + 4)
  assert.ok(s.players.every(p => Math.hypot(p.x, p.z) >= 1.25 - 1e-8))
}
{
  const s = game('capstan'), p = s.players[0]
  for (let t = 1; t <= 600; t++) {
    const { x, z } = tangent(p), dir = (t - 1) % 60 < 30 ? 1 : -1
    h.advancePrivate(s.id, s.event, p, { x: x * dir, z: z * dir }, t)
  }
  almost(p.turn, 0)
  almost(p.wound, 1.05)
  Object.assign(p, { turn: tau - .01, peak: tau - .01, x: Math.cos(-.01) * 2.5, z: Math.sin(-.01) * 2.5 })
  h.advancePrivate(s.id, s.event, p, tangent(p), 601)
  almost(p.wound, 1.085)
  almost(p.turn, tau + .025)
}
for (const [id, win] of [['tessera', 6], ['capstan', 5]]) {
  for (const [a, b, expected] of [[23, 24, win - 1], [24, 47, win]]) {
    const s = game(id)
    s.players[0].finish = a
    s.players[1].finish = b
    s.event.tick = 839
    tick(s)
    assert.deepEqual(score(s), [win, expected, 0, 0])
  }
}

// A shorter clean route pays before the wide gallery, and slipping
// consumes (rather than banks) the same physical arc.
{
  const s = game('capstan')
  finish(s, (s, p, i, t) => {
    if (i === 0 && t < 4) return { x: -1 }
    if (i === 1 && t < 10) return { x: 1 }
    if (i === 2 && t < 6) return { x: -1 }
    if (i === 3) return { z: 1 }
    return tangent(p)
  })
  assert.deepEqual(score(s), [5, 4, 0, 0])
  assert.ok(s.players[0].finish < s.players[1].finish)
  assert.ok(s.players[2].slip)
}

// Replay recorded edge traces through the shared motion adapter. The
// two guests use independent axes, including a same-frame tap + release.
for (const id of ['sipper', 'capstan', 'tessera']) {
  const live = game(id, 2), traces = [[], []], prev = [{}, {}]
  const record = (s, p, i, t) => {
    const input = deliberate(s, p, i, t)
    const { x = 0, z = 0, action = false } = input
    const list = traces[i]
    if (x !== prev[i].x || z !== prev[i].z || action) {
      list.push({ seq: list.length + 1, x, z, action, response: (t - 1) / 60, wave: 0 })
      if (action && id === 'tessera') {
        list.push({ seq: list.length + 1, x: 0, z: 0, action: false, response: (t - 1) / 60, wave: 0 })
      }
      prev[i] = { x, z }
    }
    return input
  }
  finish(live, record)
  for (const lag of [0, 42, 48]) {
    const replay = game(id, 2)
    const queues = traces.map(list => {
      const schedule = new Map()
      for (const edge of list) {
        const at = Math.round(edge.response * 60) + 1 + lag
        if (!schedule.has(at)) schedule.set(at, [])
        schedule.get(at).push(edge)
      }
      return schedule
    })
    finish(replay, (s, p, i, t) => ({ edges: queues[i].get(t) ?? [] }))
    assert.deepEqual(replay, live)
  }
}
// Seat the last plug at private step 792, then deliver it at host step
// 840. A step-791 action received on the same host tick is one step late.
{
  const s = game('tessera')
  for (const p of s.players) p.fitted = 3
  const c = h.carving(s, s.players[0])
  const choice = cardinals[correct(c)]
  const drive = (s, p, i, t) => {
    const at = [791, 790, 792, 791][i]
    const step = i === 3 ? 792 : 840
    const edge = { x: 0, z: 0, ...choice, response: at / 60, seq: 1, action: true }
    return { edges: t === step ? [edge, edge] : [] }
  }
  for (let t = 1; t <= 839; t++) tick(s, drive)
  assert.equal(h.controlsFor(s, 3).action, 'Seat')
  assert.equal(s.event.phase, 'transit')
  assert.deepEqual(score(s), [0, 0, 0, 0])
  tick(s, drive)
  assert.deepEqual(score(s), [6, 3, 3, 6])
  assert.deepEqual(s.players.map(p => p.finish), [792, null, null, 792])
}

const results = []
for (const { id, targets } of h.games) {
  const near = (s, p, i, t) => {
    if (id === 'capstan') return t <= 535 ? walk(p) : {}
    if (id === 'sipper') return { action: t === 1 }
    if (id === 'tessera') return t < 332 ? deliberate(s, p, i, t) : {}
    return t < 610 ? dodge(s, p) : { z: 1 }
  }
  for (const drive of [idle, fixed, near, deliberate]) {
    const a = finish(game(id, 2), drive, 30)
    for (const hz of [60, 120]) assert.deepEqual(finish(game(id, 2), drive, hz), a)
  }
  let fuel = 0, rounds = 0, bestBytes = 0, active = 0
  for (let humans = 1; humans <= 8; humans++) {
    for (let j = 1; j <= 8; j++) {
      const seed = Math.imul(j, 1747417)
      const s = game(id, humans, seed, j % 2 === 0)
      const standby = finish(game(id, humans, seed), idle)
      const spam = finish(game(id, humans, seed), fixed)
      assert.ok(standby.players.slice(0, humans).every(p => p.score === 0))
      for (let t = 1; t <= 840; t++) {
        tick(s, deliberate)
        if (t < 840) assert.ok(s.players.every(p => p.score === 0))
        if (t % 210 === 0) {
          const { private: plans, ...event } = s.event
          const view = { id, event, players: s.players }
          bestBytes = Math.max(bestBytes, Buffer.byteLength(JSON.stringify(view)))
          assert.match(h.cue(view, 0, true), /^P1 .+ · P2 .+/)
          for (const [i, p] of view.players.entries()) {
            assert.equal(p.badge, i)
            assert.equal(p.node, 14)
            for (const k of ['x', 'y', 'z', 'vx', 'vz', 'angle']) assert.ok(Number.isFinite(p[k]))
            assert.ok(h.cue(view, i).length)
            assert.equal(h.actionWave(view, i), 0)
            assert.ok(h.controlsFor(view, i).control)
          }
        }
      }
      const total = score(s).reduce((sum, v) => sum + v, 0)
      fuel += Number(total >= targets[humans - 1])
      for (let i = 0; i < humans; i++) {
        assert.ok(s.players[i].score > spam.players[i].score, id + ' ' + seed)
        active++
      }
      rounds++
    }
  }
  assert.ok(bestBytes < 16300)
  assert.ok(fuel >= rounds - 4)
  results.push({ id, rounds, active, fuel, bestBytes })
}
console.table(results)
