import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { games, setup, cue } from '../site/challenges/fieldwork.js'

const dt = 1 / 60
const tap = { action: true }
const compass = [{ z: -1 }, { x: 1 }, { z: 1 }, { x: -1 }]
const scores = s => s.players.map(p => p.score)

function start(id, humans = 4, seed = 14, paired = false) {
  const s = createPractice(id, humans)
  if (paired && humans > 4 && humans % 2) s.players.push(structuredClone(s.players[0]))
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.remaining, 14)
  return s
}

function ticks(s, n, actions = []) {
  for (let i = 0; i < n; i++) stepParty(s, actions, dt)
}

function end(s) {
  ticks(s, Math.round(s.remaining / dt))
  assert.equal(s.phase, 'final')
}

// Check the rendered wedges geometrically, independent of membership tags.
const singers = new Set()
for (let seed = 0; seed < 180; seed++) {
  const e = start('choir', 4, seed).event
  assert.equal(e.singer, -1)
  singers.add(e.private.singer)
  const fans = e.private.fans.map(({ fork, angle, half, buds }) => {
    const origin = e.forks[fork]
    const inside = e.buds.flatMap(({ x, z }, j) => {
      const direction = Math.atan2(z - origin.z, x - origin.x)
      return Math.cos(direction - angle) >= Math.cos(half) ? [j] : []
    })
    assert.deepEqual(inside, buds.slice().sort())
    assert.ok(inside.length >= 2)
    return inside
  })
  fans.forEach((fan, i) => {
    const common = fan.filter(j => fans[(i + 1) % 3].includes(j))
    assert.deepEqual(common, [e.private.singer])
  })
}
assert.equal(singers.size, 7)

{
  const s = start('choir'), e = s.event
  function visit(position, people) {
    for (const i of people) Object.assign(s.players[i], position)
    ticks(s, 1)
    ticks(s, 1, s.players.map((_, i) => people.includes(i) ? tap : {}))
  }
  const all = [0, 1, 2, 3], team = [0, 1, 2]
  visit(e.forks[0], all)
  visit(e.forks[0], all)
  visit(e.buds[e.private.singer], team)
  assert.ok(s.players.every(p => p.samples === 1 && !p.found && p.attempt === 1))
  visit(e.forks[1], team)
  visit(e.forks[2], [2])
  const wrong = e.private.fans[0].buds.find(j => j !== e.private.singer)
  visit(e.buds[wrong], [2])
  assert.equal(s.players[2].stun, 1)
  visit(e.buds[e.private.singer], [0, 2])
  ticks(s, 4)
  visit(e.buds[e.private.singer], [1])
  assert.deepEqual(scores(s), [5, 5, 0, 0])
  ticks(s, 60, [{}, {}, tap])
  assert.deepEqual(scores(s), [5, 5, 4, 0])
  end(s)
  assert.deepEqual(scores(s), [5, 5, 4, 1])
  assert.equal(e.singer, e.private.singer)
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = start('choir')
  for (const fork of s.event.forks) {
    Object.assign(s.players[1], fork)
    ticks(s, 3, [{}, tap])
  }
  assert.equal(s.players[1].samples, 3)
  assert.equal(s.players[1].score, 0)
  end(s)
  assert.equal(s.event.first, -1)
  assert.deepEqual(scores(s), [0, 2, 0, 0])
  assert.deepEqual(s.winners, [1])
}

{
  const s = start('dewdrop'), e = s.event
  const [a, b, c, d] = s.players
  e.clouds.forEach((cloud, i) => {
    const seconds = (Math.hypot(cloud.x, cloud.z) - e.home) / e.speed
    assert.ok(Math.abs(seconds - [.8, 1.45, 2.1][i]) < 1e-8)
  })
  function on(p, cloud) {
    p.x = cloud.x
    p.z = cloud.z
  }
  on(a, e.clouds[1])
  ticks(s, 3, [tap])
  assert.equal(a.load, 2)
  assert.equal(a.score, 0)
  assert.deepEqual(a.used, [1])
  Object.assign(a, { x: e.home + .02, z: 0 })
  ticks(s, 1, [{ x: -1 }])
  assert.equal(a.score, 2)
  assert.equal(a.diving, false)
  assert.deepEqual(a.used, [])
  for (const p of [a, b, c]) on(p, e.clouds[2])
  ticks(s, 1)
  ticks(s, 299, [tap, tap, tap, tap])
  assert.deepEqual(s.players.map(p => p.load), [4, 4, 4, 0])
  Object.assign(b, { x: e.home + .03, z: 0 })
  Object.assign(c, { x: e.home + .031, z: 0 })
  ticks(s, 1, [{}, { x: -1 }, { x: -1 }])
  assert.deepEqual(scores(s), [2, 4, 0, 0], 'only the crossing on the deadline banks')
  assert.equal(a.stun, .5)
  assert.equal(b.stun, 0)
  assert.equal(a.lost, 4)
  assert.equal(c.lost, 4)
  ticks(s, 6, [{ x: -1 }])
  assert.equal(a.score, 2, '5.1 s is too late')
  ticks(s, 24)
  assert.equal(a.stun, 0)
  assert.equal(a.x, 0)
  assert.equal(a.z, 0)
  assert.equal(a.trip, 2)
  ticks(s, Math.round(s.remaining / dt) - 12)
  on(a, e.clouds[1])
  on(d, e.clouds[2])
  ticks(s, 2, [tap, {}, {}, tap])
  assert.equal(a.load, 2)
  end(s)
  assert.equal(a.lost, 6)
  assert.equal(d.lost, 4)
  assert.deepEqual(scores(s), [2, 4, 0, 0])
}

// React to the first visible Bottle prompt, never a predicted clock time.
// A 350 ms network trip each way plus 200 ms to react costs 54 ticks.
for (const wait of [12, 54, 60, 64, 72]) {
  for (let seed = 1; seed <= 8; seed++) {
    const s = start('dewdrop', 4, Math.imul(seed, 2654435761) >>> 0)
    const prompted = []
    for (let frame = 0; frame < 360; frame++) {
      const inputs = s.event.clouds.map(({ x, z }, i) => {
        const p = s.players[i]
        if (p.score || p.lost) return {}
        if (p.near === i && prompted[i] === undefined) {
          assert.match(cue(s, i, false), /^Bottle/)
          prompted[i] = frame
        }
        const turn = prompted[i] + wait
        const scale = (frame >= turn ? -1 : 1) / Math.hypot(x, z)
        return { x: x * scale, z: z * scale, action: frame === turn }
      })
      stepParty(s, inputs, dt)
    }
    assert.deepEqual(scores(s), [1, 2, wait === 72 ? 0 : 4, 0], 'cue delay ' + wait)
    assert.equal(s.players[2].lost, wait === 72 ? 4 : 0, 'far trip still has a real deadline')
  }
}

// Place the final stitch on the line and check both sides of the threshold.
{
  const s = start('hem')
  ticks(s, 60)
  for (let lobe = 0; lobe < 2; lobe++) {
    ticks(s, 60, s.players.map(() => ({ x: -1 })))
    ticks(s, 60, s.players.map(() => ({ x: 1 })))
  }
  ticks(s, 479)
  s.players.forEach((p, i) => {
    assert.equal(p.seam.length, 59)
    Object.assign(p, { needle: s.event.profile[59], inward: true, outward: i !== 3, good: [43, 44, 57, 25][i] })
  })
  ticks(s, 1)
  assert.deepEqual(scores(s), [4, 6, 6, 1])
  assert.deepEqual(s.players.map(p => p.fitted), [false, true, true, false])
  assert.deepEqual(s.players.map(p => p.percent), ['73.3%', '75%', '96.7%', '43.3%'])
  end(s)
  assert.deepEqual(s.winners, [1, 2])
}

// A one-frame correction immediately, on the next lobe or at the horn
// must never count time parked as time spent tracing.
for (let seed = 1; seed <= 30; seed++) {
  const s = start('hem', 4, Math.imul(seed, 2654435761) >>> 0)
  ticks(s, 60)
  ticks(s, 27, s.players.map(() => ({ x: -1 })))
  ticks(s, 1, [{ x: 1 }])
  ticks(s, 107)
  ticks(s, 1, [{}, { x: 1 }])
  ticks(s, 583)
  ticks(s, 1, [{}, {}, { x: 1 }])
  end(s)
  for (const p of s.players.slice(0, 3)) {
    assert.ok(p.inward && p.outward && p.good >= 20)
    assert.equal(p.score, 1, 'a single counter-tap cannot turn parking into a contour trace')
  }
  assert.equal(s.players[3].score, 1)
}

{
  const totals = []
  for (const hz of [20, 30, 60, 120]) {
    const s = start('hem')
    for (let frame = 0; frame < 14 * hz; frame++) {
      const direction = Math.floor((frame + .7 * hz) / hz) % 2 ? 1 : -1
      stepParty(s, [{ x: direction }, { x: -1 }, { x: frame < 1.3 * hz ? -1 : 0 }], 1 / hz)
    }
    const [following, pinned, tips, idle] = s.players
    assert.ok(following.fitted, 'trace the full contour at ' + hz + ' Hz')
    assert.ok(pinned.score <= 1)
    assert.ok(!tips.fitted && tips.score <= 1)
    assert.equal(idle.good, 0)
    assert.equal(idle.score, 0)
    assert.ok(s.players.every(p => p.seam.length === 60))
    totals.push(following.good)
  }
  assert.equal(new Set(totals).size, 1)
}

{
  const s = start('luggage', 6), e = s.event
  const map = [...e.cases], owners = [...e.private.owners]
  const order = owners.map(owner => map.indexOf(owner))
  e.private.owners = [owners[3], owners[1], owners[2], owners[0]]
  ticks(s, 180)
  for (let j = 0; j < 4; j++) {
    assert.equal(e.wave, j)
    assert.deepEqual(e.cases, [])
    assert.ok(!e.owners && s.players.every(p => !p.guesses && !p.score))
    const correct = { ...compass[map.indexOf(e.owner)], ...tap }
    const repeated = { ...compass[0], ...tap }
    ticks(s, 1, [correct, {}, { ...compass[order[j]], ...tap }, repeated, tap, repeated])
    ticks(s, 123, [{}, {}, {}, {}, correct, repeated])
    assert.ok(s.players[4].locked && !s.players[1].locked)
    ticks(s, 32, [{}, correct, {}, {}, {}, repeated])
  }
  assert.equal(e.phase, 'reveal')
  assert.deepEqual(e.cases, map)
  assert.deepEqual(scores(s), [6, 6, 2, 1, 0, Number(map[0] === e.owners[0])])
  assert.ok(s.players[0].reunited && s.players[1].reunited && !s.players[2].reunited)
  assert.deepEqual(s.players[5].guesses, [0, -1, -1, -1])
  end(s)
  assert.deepEqual(s.winners, [0, 1])
}

{
  const s = start('luggage')
  ticks(s, 180, [{ x: 1 }])
  ticks(s, 1, [{ x: 1, released: true, action: true }])
  assert.equal(s.event.private.guesses[0][0], 1)
  ticks(s, 155, [{}, { z: -1, action: true }])
  assert.equal(s.event.wave, 1)
  assert.equal(s.players[1].locked, false)
  ticks(s, 1, [{}, { z: -1, action: true }])
  assert.equal(s.event.private.guesses[1][1], -1)
}

// Players make decisions from public information. On remote seats, include
// 350 ms in each direction before a tap or steering change takes effect.
function decide(s, p, i, memory, delay) {
  const e = s.event
  if (e.time < .24) return {}
  if (s.id === 'choir') {
    if (p.found) return {}
    const fork = p.samples < 2
    const index = fork ? (p.samples + i) % 3 : p.fans[0].buds.find(j => p.fans[1].buds.includes(j))
    const target = fork ? e.forks[index] : e.buds[index]
    if ((fork ? p.fork : p.near) === index) {
      if (memory.sent === p.samples) return {}
      memory.sent = p.samples
      return tap
    }
    const x = target.x - p.x, z = target.z - p.z
    const scale = Math.max(Math.hypot(x, z), 2.6)
    return { x: x / scale, z: z / scale }
  }
  if (s.id === 'dewdrop') {
    // Follow a straight bearing and reverse at the far cloud.
    if (e.time >= 11.44) return {}
    const cloud = e.clouds[2], trip = (e.time - .24) % 5.6
    const scale = (trip < 2.32 ? 1 : trip < 4.55 ? -1 : 0) / Math.hypot(cloud.x, cloud.z)
    return { x: cloud.x * scale, z: cloud.z * scale, action: trip >= 2.32 && trip < 2.32 + dt }
  }
  if (s.id === 'hem') {
    if (e.phase !== 'play') return {}
    // Read the next crest and start turning a little before its midpoint.
    const j = Math.min(59, Math.floor((e.age + delay + .2) * 5))
    return { x: e.profile[j] < 2.6 ? -1 : 1 }
  }
  if (e.phase === 'intro') memory.map = [...e.cases]
  if (e.phase !== 'play' || e.age < .4 || memory.wave === e.wave) return {}
  memory.wave = e.wave
  return { ...compass[memory.map.indexOf(e.owner)], action: true }
}

let rounds = 0
for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    for (const seed of [25, 33190, 99123, 735027, 761234567, 3054151111]) {
      const paired = seed % 2 === 0
      const s = start(id, humans, seed, paired)
      const idle = structuredClone(s)
      const crew = s.players.slice(0, humans).map((_, i) => {
        const lag = i && humans > 2 ? 42 : 0
        return { lag, pending: Array(lag).fill({}) }
      })
      for (let frame = 0; frame < 840; frame++) {
        if (frame % 60 === 0) {
          const { private: hidden, ...event } = s.event
          const shown = cue({ ...s, event }, humans - 1, s.local)
          assert.ok(shown && !/undefined|NaN/.test(shown))
        }
        const actions = crew.map((pilot, i) => {
          pilot.pending.push(decide(s, s.players[i], i, pilot, pilot.lag * dt))
          return pilot.pending.shift()
        })
        stepParty(s, actions, dt)
      }
      end(idle)
      for (let i = 0; i < humans; i++) {
        const p = s.players[i]
        assert.equal(idle.players[i].score, 0)
        assert.ok(!idle.winners.includes(i))
        if (id === 'choir') assert.ok(p.found && p.score >= 4)
        if (id === 'dewdrop') assert.ok(p.score >= 8 && !p.lost, [humans, seed, i, p.score, p.lost].join('/'))
        if (id === 'hem') assert.ok(p.fitted, [humans, seed, i, p.good].join('/'))
        if (id === 'luggage') assert.equal(p.score, 6)
      }
      assert.equal(s.phase, 'final')
      assert.ok(s.lit[s.round], id + ' crew target for ' + humans + ' / ' + seed)
      assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
      rounds += 2
    }
  }
}
console.log('Fieldwork geometry, deadlines, qualification, memory and ' + rounds + ' active and idle rounds passed')
