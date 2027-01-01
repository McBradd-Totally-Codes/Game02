import assert from 'node:assert/strict'
import { pilotResult } from '../site/round-results.js'
import {
  games, role, setup, swapJobs, cue, step, controlsFor, actionWave,
  seamIndex, deflectable, sparkAt
} from '../site/challenges/shipyard.js'

const idle = () => ({})
const mash = () => ({ action: true })
const scores = s => s.players.map(p => p.score)
const move = (dx, dz = 0, action = false) => {
  const norm = Math.max(.075, Math.hypot(dx, dz))
  return { x: dx / norm, z: dz / norm, action }
}
function state(id, humans = 4, seed = 1, swapped = false, wingmates = false) {
  const count = Math.max(4, humans + Number(wingmates && humans % 2))
  const s = { id, humans, seed, phase: 'ready', practice: humans === 1,
    players: Array.from({ length: count }, (_, seat) => ({ seat, badge: seat === 0 })) }
  setup(s)
  if (swapped) swapJobs(s)
  s.phase = 'play'
  return s
}

function advance(s, run = idle, stop = 840) {
  while (s.event.tick < stop) {
    const inputs = Array.from({ length: s.humans }, (_, i) => run(s, i))
    step(s, inputs, 1 / 60)
  }
  return s
}

function skilled(s, i) {
  const p = s.players[i], e = s.event, t = e.teams[p.crew], lead = t.seats[0] === i
  const ready = controlsFor(s, i).control === 'move'
  if (s.id === 'chime') {
    const at = t.hollows[lead ? 1 : t.shell ?? t.focus]
    const cast = lead ? t.age >= 45 : t.shell != null && e.tick - t.cast >= 12
    return move(at - p.x, 0, ready && cast && Math.abs(at - p.x) <= .53)
  }
  if (s.id === 'parcelwing') {
    const at = lead ? t.pod : t.landing
    const act = lead ? t.age >= 35 : t.sent != null && e.tick - t.sent > t.flight - 20
    return move(at - p.x, 0, ready && act && Math.abs(at - p.x) < .6)
  }
  if (s.id === 'bore') {
    const live = t.seams.filter(q => q.hp)
    const side = t.tools.findIndex(u => u.seat === i)
    const target = side === 1 ? live.at(-1) : side === 0 ? live[0] : live[Math.floor(live.length / 2)]
    if (!target) return {}
    return move(target.x - p.x, target.z - p.z, ready && seamIndex(t, p) === t.seams.indexOf(target))
  }
  const incoming = e.balls.filter(b => b.target === p.crew).sort((a, b) => a.end - b.end)
  if (!incoming.length) return {}
  // Full human groups agree to reserve each return for the pilot who
  // struck least recently. In mixed groups respond to either threat.
  if (t.seats.every(j => j < s.humans)) {
    const tools = [...t.tools].sort((a,b) => s.players[a.seat].strike - s.players[b.seat].strike)
    const j = tools.findIndex(u => u.seat === i)
    const b = incoming[Math.max(0, j)] ?? incoming[0]
    const at = sparkAt(b, Math.max(e.tick + 5, b.end - 55))
    const hit = j === 0 && ready && e.tick - b.start > 16 && deflectable(s, i) >= 0 && p.moved
    return move(at.x - p.x, at.z - p.z, hit)
  }
  const j = t.tools.findIndex(u => u.seat === i)
  const b = incoming[Math.max(0, j)] ?? incoming[0]
  const at = sparkAt(b, Math.max(e.tick + 8, b.end - (j === 0 ? 60 : 38)))
  const hit = ready && e.tick - b.start > 16 && deflectable(s, i) >= 0 && p.moved
  return move(at.x - p.x, at.z - p.z, hit)
}

function check(s) {
  assert.equal(s.event.phase, 'reveal')
  assert.equal(s.event.tick, 840)
  assert.equal(s.event.time, 14)
  assert.equal(s.event.private, undefined)
  for (const p of s.players) {
    const t = s.event.teams[p.crew]
    assert(t.seats.includes(p.seat))
    assert.equal(p.score, p.helped ? t.score : 0)
    assert.equal(p.badge, p.seat === 0)
    assert([p.x, p.y, p.z, p.angle, p.vx, p.vz, p.score].every(Number.isFinite))
  }
  const frozen = structuredClone(s)
  step(s, [], 1 / 60)
  assert.deepEqual(s, frozen)
}

function measure(samples) {
  for (const g of games) {
    const matrix = []
    for (const humans of [1, -1, 2, 3, 4, 5, 6, 7, 8]) {
      const count = Math.abs(humans)
      let score = 0, fuel = 0, noHelp = 0, wins = 0, taps = 0, bots = 0, outright = 0, late = 0
      for (let n = 0; n < samples; n++) {
        const s = state(g.id, count, 81719 * n + 39, humans < 0)
        const blind = structuredClone(s)
        const zero = structuredClone(s)
        advance(s, skilled)
        advance(blind, mash)
        advance(zero)
        check(s)
        assert(scores(zero).slice(0, count).every(k => k === 0))
        assert(zero.players.slice(0, count).every(p => !p.helped))
        score += s.players[0].score
        const top = Math.max(...scores(s))
        if (top && top === s.players[0].score) wins++
        if (top && top === s.players[0].score && s.event.teams.filter(t => t.score === top).length === 1) outright++
        noHelp += s.players.slice(0, count).filter(p => !p.helped).length
        if (!s.players.at(-1).helped) late++
        taps += blind.players[0].score
        const target = g.targets[count - 1]
        if (scores(s).reduce((a,b) => a+b) >= target) fuel++
        if (scores(zero).reduce((a,b) => a+b) >= target) bots++
      }
      assert(score > taps && wins > 0 && fuel > 0, g.id + ' active comparison ' + humans)
      if (count >= 4) assert.equal(noHelp, 0, g.id + ' missed seat ' + count)
      matrix.push({ humans, score: score / samples, taps: taps / samples, wins, outright, noHelp, late, fuel, bots })
    }
    console.log(g.id, samples, 'seeds per row')
    console.table(matrix)
  }
}


// Only host receipt steps resolve contacts. Group those steps into different
// presentation schedules, with no access to unpublished bot decisions.
function replay(fixture, command, expected) {
  let reference
  for (const fps of [30, 60, 120]) {
    const s = structuredClone(fixture)
    const start = s.event.tick
    for (let frame = 1; s.event.tick < 840; frame++) {
      advance(s, command, Math.min(840, start + Math.floor(frame * 60 / fps)))
      const guest = structuredClone(s)
      delete guest.event.private
      for (let i = 0; i < guest.humans; i++) {
        assert.equal(cue(guest, i, false), cue(s, i, false))
        assert.deepEqual(controlsFor(guest, i), controlsFor(s, i))
        assert.equal(role(guest, i), role(s, i))
        assert.equal(actionWave(guest, i), actionWave(s, i))
      }
    }
    check(s)
    assert.deepEqual(scores(s), expected)
    if (reference) assert.deepEqual(s, reference)
    reference = s
  }
  return reference
}

// Seed 1. Both tools follow the center shell. P1 casts at tick 41.
// P2 strikes at 61, or at 21 before the shell exists. Rival misses once.
function bell(early, same = false) {
  return (s, i) => {
    const t = s.event.teams[s.players[i].crew]
    const when = i === 1 && t.wave < early ? same ? 40 : 20 : 60
    const tap = i % 2 ? t.age === when : t.age === 40
    return move(t.hollows[1] - s.players[i].x, 0, tap && !(i === 3 && t.wave === 3))
  }
}
replay(state('chime'), bell(0), [4,4,3,3])
replay(state('chime'), bell(2), [2,2,3,3])
replay(state('chime'), bell(2, true), [2,2,3,3])
const early = advance(state('chime'), bell(2), 21)
assert.equal(early.event.teams[0].result, 'broken')
assert.equal(early.event.teams[0].tune, 21)

// Seed 1. Two remaining thin seams on the last collar. Either split
// tick 735 or collide and spend 39 ticks cooling. Rival clears at 746.
function cutters(tick, chips) {
  const s = state('bore')
  Object.assign(s.event, { tick, time: tick / 60 })
  for (const t of s.event.teams) {
    Object.assign(t, { chips, wave: 2 })
    const thin = t.seams.filter(q => q.max === 1)
    for (const q of t.seams) q.hp = Number(thin.indexOf(q) >= 0 && thin.indexOf(q) < 18 - chips)
    for (const i of t.seats) s.players[i].helped = true
    for (let j = 0; j < 2; j++) {
      const { x, z } = thin[j]
      Object.assign(s.players[t.seats[j]], { x, z })
    }
  }
  return s
}
const split = cutters(734, 16)
const same = structuredClone(split)
same.players[1].x = same.players[0].x
same.players[1].z = same.players[0].z
const halves = (s, i) => {
  const tick = s.event.tick
  if (i >= 2) return { action: tick === 745 }
  if (tick === 734) return mash()
  return skilled(s, i)
}
assert.equal(replay(split, halves, [20,20,18,18]).event.teams[0].finish, 735)
const collision = replay(same, halves, [18,18,20,20])
assert(collision.event.teams[0].finish >= 774)
const coverage = replay(cutters(839,15), (_, i) => ({ action: i === 2 }), [15,15,16,16])
assert.equal(cue(coverage, 0, false), 'Most cleared')
replay(cutters(720,17), (s,i) => ({ action: s.event.tick === (i === 0 ? 720 : 741) }), [20,20,20,20])
replay(cutters(839,17), (_,i) => ({ action: i === 0 }), [20,20,17,17])

// Seed 1. The heavy pod sent at 21 lands at -2.696 at tick 141.
// Sent at 71 it reaches x=.183 at 191. The same receiver waits at .18.
function mail(send, stamp) {
  return (s, i) => {
    const tick = s.event.tick + 1, t = s.event.teams[0]
    if (i === 0) return move(t.pod - s.players[i].x, 0, tick === send)
    if (i === 1) return move(.18 - s.players[i].x, 0, tick === stamp)
    return {}
  }
}
replay(state('parcelwing'), mail(21, 215), [0,0,0,0])
replay(state('parcelwing'), mail(71, 215), [2,2,0,0])
const noStamp = advance(state('parcelwing'), mail(71), 191)
assert(noStamp.event.teams[0].caught)
assert.equal(noStamp.event.teams[0].total, 0)
replay(noStamp, idle, [0,0,0,0])
replay(state('parcelwing'), mail(71, 161), [2,2,0,0])
replay(state('parcelwing'), mail(71, 160), [0,0,0,0])
const latest = advance(state('parcelwing'), mail(90, 270), 270)
assert.equal(latest.event.teams[0].sent, 90)
assert.equal(latest.event.teams[0].result, 'stamped')
assert.equal(advance(state('parcelwing'), mail(91), 91).event.teams[0].sent, null)

// Seed 1, a played 1–1 contest. P1 protects the lower lip on 806.
// The forward paddle crosses the other branch at 661. One tap reverses
// that ball and changes which dock takes its second leak.
function basin() {
  const s = state('rebound'), e = s.event
  e.tick = 648
  e.time = e.tick / 60
  for (const t of e.teams) t.leaks = 1
  s.players[0].helped = s.players[2].helped = true
  e.balls = [
    { target: 0, lane: 1, start: 620, end: 740, fromX: 0, fromZ: -1.65 },
    { target: 0, lane: -1, start: 648, end: 832, fromX: 4.6, fromZ: 1.65 }
  ]
  for (const b of e.balls) Object.assign(b, sparkAt(b, e.tick))
  return s
}
function cover(partner) {
  return (s, i) => {
    if (i === 0) return move(0, -1.52 - s.players[i].z, s.event.tick === 805)
    if (partner && i === 1) return move(0, .4 - s.players[i].z, s.event.tick === 660)
    return {}
  }
}
const leak = replay(basin(), cover(false), [0,0,5,0])
assert.deepEqual(leak.event.teams.map(t => t.leaks), [2,1])
const saved = replay(basin(), cover(true), [5,5,0,0])
assert.deepEqual(saved.event.teams.map(t => t.leaks), [1,2])
const returning = advance(basin(), cover(true), 661).event.balls[0]
assert.equal(returning.target, 1)
assert(returning.end >= 781)
const crash = basin()
crash.event.teams.forEach(t => t.leaks = 2)
crash.event.balls[1] = { ...crash.event.balls[0], target: 1 }
Object.assign(crash.event.balls[1], sparkAt(crash.event.balls[1], 648))
const draw = replay(crash, idle, [2,0,2,0])
assert.equal(draw.event.ended, 740)
assert.deepEqual(draw.event.teams.map(t => t.leaks), [3,3])
replay(state('rebound'), idle, [0,0,0,0])
console.log('Shipyard reversal verdicts agree at 30, 60 and 120 Hz presentation')



// Non-reversal: colliding at 721 and recovering at 760 still ties the
// 746-tick finish in block 31. Losing time is not automatically a loss.
const near = structuredClone(same)
near.event.tick = 720
near.event.time = 12
replay(near, (s,i) => s.event.tick === 720 && i < 2 ? mash() : halves(s,i), [20,20,20,20])

for (const { id, jobs } of games) {
  const s = state(id, 1, 171)
  const original = structuredClone(s)
  swapJobs(s)
  assert.deepEqual(s, original)
  s.phase = 'ready'
  assert.equal(role(s, 0), jobs[0])
  const course = structuredClone(s.event.private)
  swapJobs(s)
  assert.equal(role(s, 0), jobs[1])
  assert.equal(s.event.swapped, true)
  assert.deepEqual(s.event.private, course)
  swapJobs(s)
  s.phase = 'play'
  assert.deepEqual(s, original)
  assert(cue(s,0,true).startsWith('P1 '))
  for (const swapped of [false,true]) {
    const opening = state(id, 1, 171, swapped)
    const start = { ...opening.players[0] }
    advance(opening, skilled, 119)
    const p = opening.players[0]
    assert(p.x !== start.x || p.z !== start.z || p.strike > 0, id + ' first decision')
  }
  for (const n of [5,7]) {
    const wingmates = state(id,n,1,false,true)
    assert.equal(wingmates.players.length,n+1)
    check(advance(wingmates, skilled))
    const s = state(id,n)
    const t = s.event.teams.at(-1)
    if (id !== 'rebound') assert.deepEqual(t.seats,[n-3,n-2,n-1])
    if (id === 'chime' || id === 'parcelwing') {
      const ticks = id === 'chime' ? 204 : 276
      assert.equal(t.owner,n-2)
      assert.equal(controlsFor(s,n-1).control,'steer')
      advance(s, (_, i) => i === n-1 ? { x: -1, action: true } : {}, ticks)
      assert.equal(t.owner,n-1)
      assert.equal(s.players[n-1].strike,-99)
      assert(s.players[n-1].x < 0)
      advance(s, () => ({ wave: 0, action: true }), ticks+1)
      assert.equal(s.players[n-1].strike,-99)
      assert.equal(s.players[n-3].strike,-99)
      advance(s, skilled)
      assert(s.players[n-1].score > 0)
      assert(s.players[n-2].score > 0)
    }
  }
}

// In a trio both rotating pilots keep their job on the results sheet.
// The last off-duty pilot has no remaining handoff or active tool.
for (const n of [5, 7]) {
  for (const [id, ticks, count, job, action] of [
    ['chime', 204, 4, 'Tuner', 'Tune'],
    ['parcelwing', 276, 3, 'Receiver', 'Stamp']
  ]) {
    const s = state(id, n, 1), t = s.event.teams.at(-1)
    for (let wave = 0; wave < count; wave++) {
      advance(s, skilled, ticks * wave)
      const active = t.seats[1 + wave % 2], off = t.seats[2 - wave % 2]
      const last = wave === count - 1
      const guest = structuredClone(s)
      delete guest.event.private
      assert.equal(t.owner, active)
      assert.equal(role(guest, active), job)
      assert.equal(controlsFor(guest, active).action, action)
      assert.equal(role(guest, off), last ? 'Watch' : 'Next')
      assert.equal(controlsFor(guest, off).control, last ? 'watch' : 'steer')
      assert.equal(cue(guest, off, false), last ? 'Watch P' + (active + 1) : 'Next · P' + (active + 1) + ' up')
    }
    for (const tick of [ticks * count, 839, 840]) {
      advance(s, skilled, tick)
      assert(t.done)
      for (const i of t.seats.slice(1)) {
        assert.equal(role(s, i), job)
        assert.equal(controlsFor(s, i).control, 'watch')
        assert.doesNotMatch(cue(s, i, false), /Next|Tune!|Stamp!/)
        assert.equal(pilotResult(s, i), job + ' · Helped')
      }
    }
    const empty = advance(state(id, n), idle)
    for (const i of t.seats.slice(1)) assert.equal(pilotResult(empty, i), job + ' · No help')
  }
}

// Verify feed transfer and full cooldown. The unrelated tool stays
// valid. A late duplicate cannot spend the new holder's opportunity.
for (const id of ['bore', 'rebound']) {
  const s = state(id, id === 'bore' ? 5 : 8)
  const t = id === 'bore' ? s.event.teams[1] : s.event.teams[0]
  const [a,b,c] = t.seats
  if (id === 'bore') {
    const {x,z} = t.seams[0]
    Object.assign(s.players[a],{x,z})
  }
  const cooldown = id === 'bore' ? 39 : 60
  advance(s, (_, i) => ({ action: i === a || i === c }), 1)
  assert.equal(s.players[c].strike,-99)
  assert.equal(t.tools.length,2)
  assert.equal(t.tools[0].seat,c)
  assert.equal(actionWave(s,b),0)
  assert.equal(actionWave(s,a),1)
  assert.equal(actionWave(s,c),1)
  advance(s, (_, i) => ({ action: i === c }), cooldown)
  assert.equal(s.players[c].strike,-99)
  assert.equal(controlsFor(s,c).control,'move')
  advance(s, (_, i) => ({ action: i === c, wave: 0 }), cooldown+1)
  assert.equal(s.players[c].strike,-99)
  advance(s, (_, i) => ({ action: i === c, wave: 1 }), cooldown+2)
  assert.equal(s.players[c].strike,cooldown+2)
}

// A repeated center-only script once scored four on every course.
let centered = 0
for (let seed = 1; seed <= 32; seed++) {
  const s = state('chime',4,seed)
  advance(s,(s,i) => ({
    x: s.event.tick < 15 ? i%2 ? -1 : 1 : 0,
    action: s.event.teams[0].age === (i%2 ? 80 : 60)
  }))
  centered += s.players[0].score
}
console.log('Blind center parking',centered,'/ 128 buoys')
assert(centered < 96)
measure(Number(process.argv[2]) || 12)
