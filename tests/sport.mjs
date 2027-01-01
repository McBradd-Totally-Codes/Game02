import assert from 'node:assert/strict'
import { createPractice, stepParty } from '../site/game.js'
import { games, setup, cue } from '../site/challenges/sport.js'

const dt = 1 / 60
const tap = { action: true }

function practice(id, humans = 4, seed = 100 + humans) {
  const s = createPractice(id, humans)
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  assert.equal(s.remaining, 14)
  return s
}

function advance(s, frames, inputs = []) {
  for (let i = 0; i < frames; i++) stepParty(s, inputs, dt)
}

function drive(s, p) {
  const e = s.event
  if (s.id === 'discus') return { action: e.alignment > .99 && e.wind > .4 && !p.cooldown }
  if (s.id === 'putt') {
    const gap = Math.hypot(p.x - p.cup.x, p.z - p.cup.z)
    return { action: !p.shot && !p.cooldown && (p.locked ? Math.abs(p.range * p.power - gap) < .15 : Math.abs(p.error) < .025) }
  }
  const x = e.target.x - p.x, z = e.target.z - p.z
  const d = Math.max(.3, Math.hypot(x, z))
  return { x: x / d, z: z / d, action: e.eta < .37 && !p.cooldown }
}

{
  // A deflection in a minigame cannot spend or grant persistent board gear.
  for (const { id } of games) {
    const s = createPractice(id, 2)
    const loadouts = s.players.map((p, seat) => ({
      points: 4, node: 7, laps: 1, bonus: 1, badge: true,
      cores: 2, credits: 18, gear: ['twin', 'dial'], guard: seat % 2 === 0,
      miles: 11, assists: 3, visits: 1, wins: 2, hits: 1
    }))
    s.players.forEach((p, i) => Object.assign(p, structuredClone(loadouts[i])))
    setup(s)
    stepParty(s, [], 3)
    for (let i = 0; i < 840; i++) {
      stepParty(s, s.players.slice(0, 2).map(p => drive(s, p)), dt)
      for (const [seat, p] of s.players.entries()) assert.equal(p.guard, loadouts[seat].guard, id)
    }
    s.players.forEach((p, i) => {
      for (const [key, value] of Object.entries(loadouts[i])) assert.deepEqual(p[key], value, id + ' changed ' + key)
    })
  }
}

{
  const s = practice('keeper')
  const [saved, early, wide, late] = s.players
  for (const p of s.players) p.x = s.event.target.x
  wide.x += s.event.radius + .01
  advance(s, 62)
  advance(s, 1, [{}, tap])
  advance(s, 12)
  assert.equal(cue(s, 0, false), 'Deflect!')
  advance(s, 1, [tap, tap, tap])
  assert.ok(saved.deflectTime && wide.deflectTime)
  advance(s, 21)
  assert.equal(s.event.shot, 1)
  assert.deepEqual([saved, early, wide, late].map(p => p.score), [1, 0, 0, 0])
  assert.ok(saved.last && !early.last && !wide.last)
  advance(s, 1, [{}, {}, {}, tap])
  assert.equal(late.score, 0, 'a late save cannot change a completed shot')
  advance(s, 742)
  assert.ok(s.event.done && s.event.shot === 10)
  assert.equal(saved.score, 1, 'standing still never guards a later shot')
}

{
  const s = practice('volley')
  const [streak, interrupted] = s.players
  while (s.event.shot < 4) {
    const inputs = s.players.slice(0, 2).map(p => drive(s, p))
    if (s.event.shot === 2) inputs[1] = {}
    stepParty(s, inputs, dt)
  }
  assert.equal(streak.streak, 4)
  assert.equal(streak.score, 5, 'third hit grants a bonus')
  assert.equal(interrupted.streak, 1)
  assert.equal(interrupted.score, 3, 'missing a return breaks the bonus chain')
}

{
  const shared = practice('discus', 2)
  advance(shared, 54)
  assert.match(cue(shared, 0, true), /Throw!/)
  advance(shared, 1, [tap])
  assert.equal(cue(shared, 0, true), 'P2 Throw!')
  advance(shared, 1, [{}, tap])
  assert.equal(cue(shared, 0, true), 'Recharging')
  advance(shared, 106)
  assert.ok(shared.event.alignment >= shared.event.goodAim)
  assert.doesNotMatch(cue(shared, 0, true), /Throw!/)
  const reversed = practice('discus', 2)
  advance(reversed, 54)
  advance(reversed, 1, [{}, tap])
  assert.equal(cue(reversed, 0, true), 'P1 Throw!')
}

{
  const s = practice('discus')
  const [short, tail, head, record] = s.players
  advance(s, 1, [tap])
  const first = short.shot.meters
  advance(s, 20, [tap])
  assert.equal(short.shot.meters, first, 'a flying disc cannot be replaced')
  assert.equal(short.score, 0, 'flight alone does not establish a record')
  advance(s, 33)
  assert.equal(short.score, first)
  assert.ok(s.event.alignment > .99 && s.event.wind > .8)
  advance(s, 1, [tap, tap, {}, tap])
  assert.ok(!short.shot, 'throw cooldown applies after a short landing')
  advance(s, 215)
  assert.ok(s.event.alignment > .99 && s.event.wind < 0)
  assert.ok(tail.score > first && tail.score === record.score)
  advance(s, 1, [{}, tap, tap])
  advance(s, 80)
  assert.ok(head.score < tail.score, 'wind changes distance at the same angle')
  assert.ok(tail.meters === head.score && tail.score === record.score, 'a shorter throw does not lower the record')
}

{
  // Delay each tap from the first visible prompt. The high end includes
  // mobile polling and input delivery on top of the player's reaction.
  const delays = [150, 185, 200, 250, 300, 310, 350, 400]
  const reaction = practice('putt', delays.length)
  const pending = delays.map(() => -1)
  const respond = (p, seat) => {
    const prompt = cue(reaction, seat, false)
    if (pending[seat] < 0 && ['Aim!', 'Putt!'].includes(prompt)) {
      pending[seat] = Math.round(delays[seat] / (dt * 1000))
    }
    if (pending[seat] < 0 || pending[seat]-- > 0) return {}
    if (p.locked) assert.ok(p.onTarget, 'tap agrees with projected stop at ' + delays[seat] + ' ms')
    return tap
  }
  for (let i = 0; i < 840; i++) stepParty(reaction, reaction.players.map(respond), dt)
  reaction.players.forEach((p, seat) => {
    assert.ok(p.hole >= 4 && p.score === p.hole * 3, 'consecutive aces at ' + delays[seat] + ' ms')
  })

  const repeat = practice('putt')
  for (let i = 0; i < 840; i++) {
    stepParty(repeat, [3, 6, 9, 12].map(period => ({ action: i % period === 0 })), dt)
  }
  assert.ok(repeat.players.every(p => p.score < 4), 'rapid taps fare worse than following the cues')
}

{
  // Even a short recovery just outside the cup allows a 350 ms response.
  const s = practice('putt')
  const p = s.players[0]
  Object.assign(p, { x: p.cup.x, z: p.cup.z + .8, strokes: 1 })
  for (const prompt of ['Aim!', 'Putt!']) {
    while (s.phase === 'play' && cue(s, 0, false) !== prompt) advance(s, 1)
    assert.equal(s.phase, 'play')
    advance(s, 21)
    assert.equal(cue(s, 0, false), prompt)
    advance(s, 1, [tap])
  }
  advance(s, 40)
  assert.equal(p.score, 2)
}

{
  const s = practice('putt')
  const [ace, offLine, over, short] = s.players
  assert.equal(new Set(s.players.map(p => p.x.toFixed(3) + ',' + p.z.toFixed(3))).size, 4)
  advance(s, 1, [{}, tap])
  advance(s, 41)
  assert.match(cue(s, 0, true), /P1 Aim! .* P2 Wide/)
  advance(s, 1, [tap, {}, tap, tap])
  const aim = ace.aim
  advance(s, 8)
  advance(s, 1, [{}, tap, {}, tap])
  advance(s, 69)
  assert.equal(ace.aim, aim, 'first tap freezes direction')
  assert.ok(ace.locked && ace.onTarget)
  assert.equal(cue(s, 0, false), 'Putt!')
  advance(s, 1, [tap])
  assert.equal(ace.strokes, 1)
  advance(s, 24, [tap])
  assert.equal(ace.strokes, 1, 'repeated taps during the roll cannot consume a stroke')
  advance(s, 16)
  advance(s, 1, [{}, {}, tap])
  advance(s, 51)
  assert.deepEqual(s.players.map(p => p.score), [3, 0, 0, 0])
  assert.ok(ace.hole === 1 && !ace.strokes)
  assert.ok(over.strokes && Math.hypot(over.x, over.z) <= 4.601, 'too much power rolls through the cup and stops at the rim')
  assert.ok(offLine.strokes && short.strokes)
  advance(s, 1, [{}, tap])
  advance(s, 1, [{}, tap])
  advance(s, 32)
  assert.equal(offLine.strokes, 2)
  for (let i = 0; i < 220; i++) {
    stepParty(s, [{}, drive(s, offLine), {}, drive(s, short)], dt)
  }
  assert.equal(offLine.score, 1, 'three strokes pay one point')
  assert.equal(short.score, 2, 'two strokes pay two points')
}

{
  const disc = practice('discus')
  advance(disc, 839)
  advance(disc, 1, [tap])
  assert.equal(disc.phase, 'final')
  assert.ok(disc.players[0].score > 0 && !disc.players[0].shot)
  const green = practice('putt')
  advance(green, 42)
  advance(green, 1, [tap])
  advance(green, 78)
  green.remaining = dt
  advance(green, 1, [tap])
  assert.equal(green.phase, 'final')
  assert.equal(green.players[0].score, 3, 'a putt struck just before the buzzer counts')
}

assert.deepEqual(games.map(g => g.id), ['keeper', 'volley', 'discus', 'putt'])
for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    const s = practice(id, humans)
    for (let i = 0; i < 840; i++) {
      stepParty(s, s.players.slice(0, humans).map(p => drive(s, p)), dt)
      assert.ok(s.players.every(p => Math.hypot(p.x, p.z) <= 5.501))
      if (i === 210) {
        const snapshot = JSON.parse(JSON.stringify(s))
        const inputs = s.players.slice(0, humans).map(p => drive(s, p))
        advance(snapshot, 6, inputs)
        const original = structuredClone(s)
        advance(original, 6, inputs)
        assert.deepEqual(JSON.parse(JSON.stringify(original)), snapshot)
      }
    }
    const label = id + ' with ' + humans + ' humans, scores ' + s.players.map(p => p.score)
    assert.equal(s.phase, 'final', label)
    assert.ok(s.players.every(p => Number.isInteger(p.score) && p.score > 0), label)
    assert.ok(s.players.slice(0, humans).every(p => p.score === s.players[0].score), label)
    assert.ok(s.lit[s.round], label)
    if (humans >= 4) assert.equal(s.winners.length, humans, label)
    assert.equal(s.fuel, 0)
    assert.ok(createPractice(id, humans).players.every(p => !p.score), 'replay resets scores')
  }
  let idleWins = 0
  for (let sample = 1; sample <= 25; sample++) {
    const idle = practice(id, 1, 48277 + 67361 * sample)
    advance(idle, 840)
    assert.equal(idle.players[0].score, 0, id)
    if (idle.lit[idle.round]) idleWins++
  }
  assert.ok(idleWins <= 5, id + ' reached the target in ' + idleWins + '/25 idle rounds')
}
console.log('Four sport challenges passed scoring, timing, snapshots and 14-second practice checks for 1–8 humans')
