import assert from 'node:assert/strict'
import * as a from '../site/challenges/pursuit.js'

const seats = n => Array.from({ length: n }, (_, seat) => ({ seat, badge: seat }))
function create(id, n = 4, humans = n, seed = 123, swapped = false, practice = true) {
  const s = { id, humans, players: seats(n), seed, phase: 'ready', practice }
  a.setup(s)
  if (swapped) a.swapJobs(s)
  s.phase = 'play'
  return s
}

const scores = s => s.players.map(p => p.score)
const turn = (p, target) => Math.abs(target - p.x) < .014 ? 0 : Math.sign(target - p.x)
const buttons = (s, drive) => s.players.slice(0, s.humans).map((p, i) => drive(s, p, i, s.event) ?? {})
function play(s, drive, hz = 60, inspect) {
  for (let frame = 1; frame <= 14 * hz; frame++) {
    while (s.event.tick < Math.floor(frame * 60 / hz)) {
      a.step(s, buttons(s, drive), 1 / 60)
      if (inspect) inspect(s)
    }
  }
  const e = s.event
  assert.equal(e.tick, 840)
  assert.equal(e.time, 14)
  assert.equal(e.phase, 'reveal')
  assert.ok(e.decided && e.reason)
  assert.ok(!e.private)
  assert.ok(s.players.every((p, i) => p.badge === i && ['x','y','z','vx','vz','angle'].every(k => Number.isFinite(p[k]))))
  for (const [i, p] of s.players.entries()) {
    const winner = (i === e.solo ? 'solo' : 'crew') === e.winner
    assert.equal(p.score, winner && p.helped ? 5 : 0)
  }
  assert.equal(!!e.winner, scores(s).some(Boolean))
  const before = JSON.stringify(s)
  a.step(s, [], 1 / 60)
  assert.equal(JSON.stringify(s), before)
  return s
}

// Present the same 60 Hz host inputs at three draw rates. This checks
// fixed stepping and public data access, not real browser input latency.
function scenario(name, id, n, drive) {
  let result
  for (const hz of [30, 60, 120]) {
    const s = play(create(id, n), drive, hz, state => {
      if (state.event.tick < 840) assert.ok(scores(state).every(v => v === 0))
      if (state.event.tick % 60 === 0) {
        const view = structuredClone(state)
        delete view.event.private
        for (let i = 0; i < n; i++) {
          assert.ok(a.cue(view, i, false))
          assert.ok(a.role(view, i))
          assert.deepEqual(a.controlsFor(state, i), a.controlsFor(view, i))
        }
        assert.ok(a.cue(view, 0, true))
      }
    })
    if (result) assert.deepEqual(result, s)
    result = s
  }
  console.log(name, result.event.reason, result.event.decided, scores(result).join(''))
  return result
}

// A full crew of three adds exactly one more opening vent than a pair.
// Identical fixed inputs after the first stroke. One change to the route
// turns the second bend into a shortcut, even after the opening scrape.
function wake(first = 3, scrape = true, inside = false) {
  return (s, p, i, e) => {
    if (i) return { x: e.low, action: p.x * e.low >= .53 && (e.wave !== 0 || i <= first) }
    const gate = e.gate < 5 ? a.reedAt(e, e.gate) : null
    const target = !gate || scrape && !e.gate ? 0 : gate.x * (inside && e.gate === 1 ? 1.5 : 1)
    return { x: turn(p, target) }
  }
}
const weak = scenario('Two vents', 'wake', 4, wake(2))
const strong = scenario('Three vents', 'wake', 4, wake())
const bend = scenario('Inside bend', 'wake', 4, wake(3, true, true))
assert.equal(weak.event.scrapes, 1)
assert.equal(strong.event.vents, weak.event.vents + 1)
assert.deepEqual(scores(weak), [5, 0, 0, 0])
assert.deepEqual(scores(strong), [0, 5, 5, 5])
assert.equal(bend.event.shortcuts, 1)
assert.equal(bend.event.winner, 'solo')
assert.equal(play(create('wake'), wake(2, true, true)).event.winner, 'solo')
for (const n of [4, 5, 7, 8]) {
  assert.equal(play(create('wake', n), wake(n, false)).event.decided, 660)
  assert.equal(play(create('wake', n), wake(n)).event.decided, strong.event.decided)
}

// Seven scouts take a common +.2 offset. The jaws fire on four
// crossings. A late swerve by the final unpaired scout changes the outcome.
function glimmer(reverse = false, aim = 0, shots = [119, 251, 383, 515]) {
  return (s, p, i, e) => {
    if (!i) return { x: turn(p, aim), action: shots.includes(e.tick + 1) }
    return { x: reverse && i === 7 && e.tick >= 516 ? 1 : e.tick < 14 ? 1 : 0 }
  }
}
const full = scenario('Total capture', 'glimmer', 8, glimmer())
const escape = scenario('Last scout free', 'glimmer', 8, glimmer(true))
assert.equal(full.event.snared, 7)
assert.equal(escape.event.snared, 6)
assert.deepEqual(scores(full), [5, 0, 0, 0, 0, 0, 0, 0])
assert.deepEqual(scores(escape), [0, 5, 5, 5, 5, 5, 5, 5])
const wood = play(create('glimmer', 8), glimmer(false, .36, [119]))
const lead = play(create('glimmer', 8), glimmer(false, 0, [119]))
assert.equal(wood.event.burst.hits[0], -1)
assert.equal(lead.event.burst.hits[0], 1)

// The same two cuts can catch all three boats, or miss the skiff that
// switches to the outside after escaping the first tow bar.
function reef(split = false, early = false, second = true) {
  return (s, p, i, e) => {
    if (!i) return { x: turn(p, e.wave === 1 ? -.5 : .5),
      action: e.tick === (early ? 34 : 163) || second && e.tick === 403 }
    return { x: turn(p, i === 3 && (!split || e.tick < 264) ? -.5 : .5) }
  }
}
const swept = scenario('Two sweeps', 'reefway', 4, reef())
const split = scenario('Inside escape', 'reefway', 4, reef(true))
const early = scenario('Early cut', 'reefway', 4, reef(true, true, false))
assert.equal(swept.event.swept, 3)
assert.equal(split.event.swept, 2)
assert.equal(early.event.swept, 0)
assert.deepEqual(scores(swept), [5, 0, 0, 0])
assert.deepEqual(scores(split), [0, 5, 5, 5])
assert.equal(split.event.decided, 780)
const scrape = play(create('reefway', 8), (s, p, i, e) => i ? { x: e.tick < 35 ? 1 : turn(p, 0) } : {})
assert.ok(scrape.players.slice(1).every(p => p.loss === 27 && p.d === 780))
assert.equal(scrape.event.decided, 807)

// Reproduce main.js pointer steering from both outside starts. These seats
// begin inside the near gap, but pointing at its center must still qualify.
for (const n of [4, 5, 6, 7, 8]) for (const seed of [1, 999]) {
  const s = create('reefway', n, n, seed)
  const gate = a.reefAt(s.event, 0)
  const seat = seed === 1 ? n - 1 : 1
  const target = seed === 1 ? gate.right : gate.left
  const q = s.players[seat]
  assert.ok(Math.abs(target - q.startX) < a.reefHalf)
  assert.equal(a.cue(s, seat, false), 'Aim at gap center')
  play(s, (s, p, i) => {
    if (i !== seat) return {}
    const dx = target - p.x
    return { x: Math.abs(dx) < .12 ? 0 : dx * 2 }
  }, 60, state => {
    if (state.event.tick !== 150) return
    assert.ok(Math.abs(target - q.x) < .12)
    assert.ok(Math.abs(q.x - q.startX) < .15)
    assert.equal(q.parked, null)
    assert.equal(q.helped, true)
    assert.equal(a.cue(state, seat, false), 'Find gap')
  })
  assert.equal(q.score, 5)
  for (const steps of [0, 1]) {
    const idle = play(create('reefway', n, n, seed), (s, p, i, e) =>
      ({ x: i === seat && e.tick < steps ? Math.sign(target) : 0 }))
    assert.equal(idle.players[seat].parked, 150)
    assert.equal(idle.players[seat].helped, false)
    assert.equal(idle.event.winner, null)
  }
}

// The center fan is a deliberate save even without moving the keeper.
// An idle keeper or a tap spent at volley start must let this shot through.
for (const mode of ['stretch', 'idle', 'mash']) {
  const stretch = mode === 'stretch'
  const s = play(create('sluice', 4, 4, 1), (s, p, i, e) => {
    if (i === 0) return { action: mode === 'mash' || stretch && e.tick === 80 }
    if (i === 1) return { x: e.tick < 11 ? 1 : e.tick < 22 ? -1 : 0, action: e.tick === 25 }
  }, 60, state => {
    const e = state.event
    if (e.tick === 81 && stretch) {
      const shot = e.shots[0]
      assert.equal(a.cue(state, 0, false), 'Fan open')
      assert.ok(a.fanOpen(e) && shot.d >= a.fanFront && Math.abs(shot.x) < a.fanHalf)
      assert.equal(shot.result, 'block')
    }
    if (stretch && e.tick === 119) assert.equal(a.fanOpen(e), true)
    if (stretch && e.tick === 120) assert.equal(a.fanOpen(e), false)
  })
  assert.equal(s.players[0].moved, false)
  assert.equal(s.event.blocks, stretch ? 1 : 0)
  assert.equal(s.event.goals, stretch ? 0 : 1)
  assert.equal(s.players[0].score, stretch ? 5 : 0)
}

// One save and one goal per volley. Both final shots target center.
// Simultaneous shots collide. Staggering the very same shots wins.
function sluice(stagger, keeperFollows = false) {
  return (s, p, i, e) => {
    const age = e.tick % 192
    const second = e.loaded.indexOf(i) === 1
    const late = e.wave === 3
    if (!i) return { x: turn(p, late && keeperFollows ? 0 : -.69) }
    const x = late ? 0 : second ? -.69 : .69
    return { x: turn(p, x), action: age === (second && (!late || stagger) ? 91 : 62) }
  }
}
const clash = scenario('Three and a clash', 'sluice', 4, sluice(false))
const fourth = scenario('Staggered fourth', 'sluice', 4, sluice(true))
const saves = scenario('Five saves', 'sluice', 4, sluice(true, true))
assert.equal(clash.event.clashes, 1)
assert.equal(clash.event.goals, 3)
assert.equal(fourth.event.goals, 5)
assert.equal(saves.event.blocks, 5)
assert.equal(saves.event.shots[0].result, 'goal')
assert.deepEqual(scores(saves), [5, 0, 0, 0])
assert.deepEqual(scores(fourth), [0, 5, 5, 5])
assert.equal(fourth.event.shots.length, 8)

// Split rail shots in matching chute order always avoid each other. A
// keeper who only reacts at the lip concedes four. Stretch into the arc
// first, then cross. Plan around the chutes visible from the start and
// keep the early-save line long enough for the measured round trip.
function splitShot(stretch, delay = 0) {
  return (s, p, i, e) => {
    const age = e.tick % 192
    if (i) return { x: i === Math.min(...e.loaded) ? -1 : 1, action: age === 95 }
    const first = age < 128
    return { x: turn(p, first ? -.51 : .94), action: stretch && age === 105 + delay }
  }
}
for (const n of [4, 5, 6, 7, 8]) {
  const corners = play(create('sluice', n), splitShot(false))
  assert.equal(corners.event.shots.length, 8)
  assert.ok(corners.event.goals >= 4)
  assert.ok(corners.players.slice(1).every(q => q.helped))
  assert.equal(new Set(corners.event.shots.slice(0, 2 * Math.ceil((n - 1) / 2)).map(q => q.seat)).size, n - 1)
  for (const delay of [0, 12, 21]) {
    const defense = play(create('sluice', n), splitShot(true, delay))
    assert.equal(defense.event.winner, 'solo')
    assert.equal(defense.event.blocks, 8)
    assert.ok(defense.event.shots.filter(q => q.d < 1).length >= 4)
  }
}
// Physical queues mark attempts with their original wave. Movement remains
// live, but a stale tap cannot fire a new shot or spend a crew's next stroke.
for (const game of a.games) {
  const id = game.id
  const stale = play(create(id), (s, p, i, e) => ({ x: 1, wave: e.wave + 1, action: true }))
  const fresh = play(create(id), () => ({ x: 1 }))
  assert.deepEqual(stale, fresh)
  const setup = create(id, 4, 1)
  const ready = setup.event
  a.swapJobs(setup)
  assert.equal(setup.event, ready)
  setup.phase = 'ready'
  a.swapJobs(setup)
  assert.equal(a.role(setup, 0), game.jobs[1])
  assert.deepEqual(setup.players.map(p => p.seat), [0, 1, 2, 3])
  a.swapJobs(setup)
  assert.deepEqual(setup.event, ready)
  assert.equal(a.role(setup, 0), game.jobs[0])
  assert.match(a.cue(setup, 0, true), /^P1 .+ · P2 /)
  for (let n = 4; n <= 8; n++) {
    const voyage = create(id, n, n, 982, false, false)
    const order = new Set()
    for (let j = 0; j < n; j++) {
      order.add(voyage.event.solo)
      assert.equal(voyage.event.solo, (voyage.pursuitStart + j) % n)
      a.setup(voyage)
    }
    assert.equal(order.size, n)
    assert.equal(voyage.event.solo, voyage.pursuitStart)
    for (const action of [false, true]) {
      const idle = play(create(id, n), () => ({ action }))
      assert.equal(idle.event.winner, null)
    }
  }
}

// Regression. Late boosts from the previous stroke add to new ones.
for (const vent of [19, 167]) {
  const s = play(create('wake', 4, 4, 4), (s, p, i, e) => {
    if (i) return { x: e.low, action: e.tick % 168 === (e.wave ? 68 : vent) }
    const gate = e.gate < 5 ? a.reedAt(e, e.gate) : null
    return { x: turn(p, gate ? gate.x * (e.gate ? 1 : -1) : 0) }
  })
  assert.equal(s.event.vents, 12)
  assert.equal(s.event.decided, 665)
  assert.equal(s.event.winner, 'crew')
}
const dock = play(create('reefway'), (s, p, i, e) => ({ action: !i && e.tick === 73 }))
assert.equal(dock.event.swept, 0)
assert.equal(dock.event.winner, null)

// Simulated digital players. These policies read public state only. They
// deliberately do not call the bot AI or mirror its private reaction times.
function human(s, p, i, e) {
  const solo = i === e.solo
  const launch = e.rivals.indexOf(i)
  if (s.id === 'wake') {
    if (!solo) return { x: e.low, action: p.x * e.low > .53 }
    const gate = e.gate < 5 ? a.reedAt(e, e.gate) : null
    return { x: turn(p, gate ? gate.x * 1.43 : 0) }
  }
  if (s.id === 'glimmer') {
    if (!solo) {
      if (e.trap && e.tick >= e.trap.due - 35) {
        const target = -Math.sign(e.trap.x || p.stream) * .42
        return { x: Math.sign(target - p.offset) }
      }
      return { x: p.offset * p.stream < .21 ? p.stream : 0 }
    }
    const free = e.rivals.map(j => s.players[j]).filter(q => !q.parked && !q.caught)
    const next = free[0]
    if (!next) return {}
    const due = Math.min(828, Math.round(next.crossing))
    const target = a.driftAt(next, due).x - next.stream * a.jawOffset
    return { x: turn(p, target), action: e.tick + 49 >= due && e.tick + 49 < due + 18 }
  }
  if (s.id === 'reefway') {
    const gate = a.reefAt(e, e.wave)
    if (!solo) {
      const aim = launch % 2 ? gate.right : gate.left
      if (e.cut && e.tick - e.cut.start < 60) return { x: Math.sign(p.x - e.cut.endX) }
      return { x: turn(p, aim) }
    }
    const rival = e.rivals.map(j => s.players[j]).find(q => !q.caught && !q.parked)
    return { x: rival ? turn(p, rival.x) : 0, action: e.tick === gate.d - 37 }
  }
  if (!solo) {
    const pair = e.loaded.includes(i) ? e.loaded : e.next
    const mate = s.players[pair.find(j => j !== i)]
    const side = mate && Math.abs(mate.target) > .16 ? -Math.sign(mate.target) : i === Math.min(...pair) ? -1 : 1
    return { x: side, action: e.tick % 192 === 96 }
  }
  const shot = e.shots.find(q => !q.result)
  if (!shot) return { x: turn(p, -.5) }
  const wide = e.shots.filter(q => !q.result).length === 2
  return { x: turn(p, wide ? -.5 : shot.target), action: shot.d >= .21 && (wide || shot.d > .72) }
}

const count = 32
for (const game of a.games) {
  const id = game.id
  for (const swapped of [false, true]) {
    let active = 0, mash = 0, badges = 0
    for (let k = 0; k < count; k++) {
      const seed = (k + 1) * 123457
      const round = drive => play(create(id, 4, 1, seed, swapped), drive).players[0]
      const p = round(human)
      active += Number(p.score > 0)
      badges += Number(p.helped)
      mash += Number(round(() => ({ action: true })).score > 0)
      assert.equal(round(() => ({})).score, 0)
    }
    console.log(id, swapped ? 'crew' : 'solo', { count, active, mash, badges })
    assert.ok(active > mash)
  }
  const rates = []
  for (let humans = 1; humans <= 8; humans++) {
    const n = Math.max(4, humans)
    let fuel = 0, wins = 0
    for (let k = 0; k < count; k++) {
      const seed = (k + 1) * 123457
      const pilots = k % 2 && n % 2 ? n + 1 : n
      const v = play(create(id, pilots, humans, seed, false, false), human)
      fuel += Number(scores(v).reduce((x, y) => x + y, 0) >= game.targets[humans - 1])
      wins += Number(scores(v).slice(0, humans).some(Boolean))
    }
    assert.ok(fuel && wins)
    rates.push([fuel, wins])
  }
  console.log(id, 'fuel/human winners of', count, rates.map(pair => pair.join('/')).join(' '))
}

// Watch chutes telegraph a repeated rail split and schedule a defense.
// The keeper reads only a delayed volley clock. Actions and releases go
// into a further outbound delay, including 350 ms each way. This measures
// anticipation of a repeated pattern, not reaction to an unseen button.
for (const delay of [0, 12, 21]) {
  const out = []
  const attack = splitShot(false)
  const defense = play(create('sluice', 8), (s, p, i, e) => {
    if (i) return attack(s, p, i, e)
    if (e.tick >= delay) {
      const seen = e.tick - delay, wave = Math.floor(seen / 192)
      const age = seen % 192, lead = 2 * delay
      const x = age < (wave ? 52 : 18) ? -1 : age >= 128 - lead && age < 180 - lead ? 1 : 0
      out.push({ x, action: age === 108 - lead, wave })
    }
    return out.length > delay ? out.shift() : {}
  })
  assert.equal(defense.event.blocks, 8)
}

for (const { id } of a.games) {
  const odds = []
  for (const n of [4, 5, 7, 8]) {
    let solo = 0, crew = 0
    for (let k = 0; k < 80; k++) {
      const s = play(create(id, n, 0, k * 123457), () => ({}))
      solo += Number(s.event.winner === 'solo')
      crew += Number(s.event.winner === 'crew')
    }
    assert.equal(crew + solo, 80)
    assert.ok(Math.min(solo, crew) >= 12)
    odds.push(solo)
  }
  console.log(id, 'soloist wins in 80 bot rounds at 4/5/7/8 seats', odds)
}
