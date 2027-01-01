import assert from 'node:assert/strict'
import { createPractice, createParty, stepParty } from '../site/game.js'
import { games, setup, cue, controlsFor, role, trimOpen, valveOpen, swapJobs } from '../site/challenges/squads.js'
import { sharedPrompt } from '../site/input.js'

const dt = 1 / 60
const scores = s => s.players.map(p => p.score)
const total = s => scores(s).reduce((a, b) => a + b, 0)
const left = { x: -1 }, right = { x: 1 }, tap = { action: true }, out = { alt: true }

function round(id, humans = 4, seed = 321, mode) {
  const s = mode ? createParty(false, [], mode, humans) : createPractice(id, humans)
  if (mode) {
    s.id = id
    s.round = createPractice(id).round
    s.phase = 'ready'
    s.remaining = 3
  }
  s.seed = seed
  setup(s)
  stepParty(s, [], 3)
  assert.equal(s.phase, 'play')
  return s
}

function frames(s, count, input = []) {
  for (let i = 0; i < count; i++) stepParty(s, input, dt)
}

// The pilot sees only this wave's visible cue. Send one press per opening
// and start from neutral, including after a change of jobs in a trio.
function player(s, seat) {
  const t = s.event.teams[s.players[seat].crew]
  const a = t.age, job = role(s, seat)
  if (t.phase === 'reveal' || t.phase === 'done' || t.phase === 'run' || a < .2) return {}
  if (job === 'driver') return { x: t.groove || (a < .49 ? 1 : 0) }
  if (job === 'sail') return a >= t.band + .12 ? tap : {}
  if (job === 'carrier') return { x: -t.vent }
  if (job === 'escort') return { x: t.hail, action: a >= .65 }
  if (job === 'in' || job === 'out') {
    if (a >= (job === t.first ? .62 : 1.49)) return job === 'in' ? tap : out
  }
  if (job === 'feeder') return { x: 1, action: a >= .64 }
  if (job === 'striker') {
    if (t.phase === 'pass') return { x: a < .55 ? 1 : t.feeder }
    return { x: 0, action: a >= 2.74 }
  }
  if (job === 'guard' && a > 2.38) return left
  return {}
}

function run(s, policy = player, delay = 0) {
  const queue = [], pressed = new Set()
  let paid = false
  while (s.phase === 'play') {
    const controls = s.players.slice(0, s.humans).map((p, seat) => {
      const t = s.event.teams[p.crew], token = [seat, t.wave, t.phase].join('/')
      const input = { ...policy(s, seat, t) }
      if (input.action || input.alt) {
        if (pressed.has(token)) input.action = input.alt = false
        pressed.add(token)
        if (delay) input.observedAge = t.age
      }
      return input
    })
    queue.push(controls)
    const before = total(s), fuel = s.fuel
    stepParty(s, queue.length > delay ? queue.shift() : [], dt)
    assert.ok(total(s) >= before, 'no point or fuel retractions')
    const reached = total(s) >= s.targets[s.round]
    assert.equal(s.fuel - fuel, Number(!s.practice && reached && !paid) * 2)
    paid = reached
    assert.equal(s.lit[s.round], paid)
  }
  return s
}

// Race in both seat orders, including a single correct bend on the horn.
// Alter just the driver or just the sailor to reverse the outcome.
function race(mistakes) {
  const s = round('snail', mistakes.length * 2)
  run(s, (s, i, t) => {
    const plan = mistakes[s.players[i].crew]
    if (i % 2 === 0 && plan.driver?.includes(t.wave)) return {}
    if (i % 2 === 1 && plan.sail?.includes(t.wave)) return {}
    return player(s, i)
  })
  return s
}

{
  const one = { sail: [2] }, both = { driver: [0], sail: [2] }
  const s = race([{}, one, both, {}])
  assert.deepEqual(s.event.teams.map(t => t.finish), [10.8, 11.2, 12, 10.8])
  assert.deepEqual(scores(s), [7, 7, 6, 6, 6, 6, 7, 7])
  assert.deepEqual(s.winners, [0, 1, 6, 7])
  assert.deepEqual(race([{}, one]).winners, [0, 1])
  assert.deepEqual(race([{ driver: [3] }, one]).winners, [2, 3])
  assert.deepEqual(race([{ sail: [0, 3] }, one]).winners, [2, 3])
  const horn = race([{ driver: [0, 1, 2, 3] }, { driver: [1, 2, 3, 4] }])
  assert.deepEqual(horn.event.teams.map(t => t.finish), [14, 14])
  assert.deepEqual(scores(horn), [7, 7, 7, 7])
  const none = [0, 1, 2, 3, 4]
  const idle = race([{ driver: none }, { sail: none }])
  assert.ok(idle.event.teams.every(t => !t.finish && t.progress >= 4))
  assert.deepEqual(idle.winners, [])
  assert.equal(idle.players[1].helped, false, 'a tipped shell cancels the trim')
}

{
  const s = round('snail'), t = s.event.teams[0]
  t.groove = 1
  frames(s, 108, [right, tap])
  assert.equal(t.duration, 2.2, 'one early press spends this bend')
  t.groove = 1
  frames(s, 6, [right])
  assert.equal(t.moved, false, 'held steering cannot rearm')
  frames(s, 1, [{ x: 1, released: true }])
  assert.equal(t.moved, true, 'release and re-press between host ticks')
}

{
  const flick = { x: 0, flick: -1 }
  const s = round('snail')
  frames(s, 1, [flick])
  assert.equal(s.event.teams[0].lane, 0)
  assert.ok(s.event.teams[0].moved)
  const e = round('ember')
  frames(e, 1, [flick, { ...flick, ...tap }])
  assert.equal(e.event.teams[0].lane, -1)
  assert.equal(e.event.teams[0].plate, -1)
  const c = round('copper')
  frames(c, 1, [flick, tap])
  frames(c, 125)
  assert.equal(c.event.teams[0].puck, 0)
  frames(c, 1, [null, flick])
  assert.equal(c.event.teams[0].guard, 0)
}

{
  const s = round('ember', 6)
  for (const t of s.event.teams) t.vent = t.hail = 1
  frames(s, 171, [left, { x: 1, ...tap }, left, { x: -1, ...tap }, left, { x: -1, ...tap }])
  assert.deepEqual(s.event.teams.map(t => t.embers), [2, 1, 1])
  assert.equal(total(s), 0, 'nothing until arrival')
  run(s, (s, i, t) => i === 4 && t.wave === 1 ? { x: t.vent } : player(s, i))
  assert.deepEqual(scores(s), [6, 6, 4, 4, 0, 0])
  assert.equal(s.event.teams[2].embers, 0, 'a rehearsal cannot relight the furnace')
  const locked = round('ember'), t = locked.event.teams[0]
  t.hail = 1
  frames(locked, 1, [null, { x: -1, ...tap }])
  frames(locked, 170, [null, { x: 1, ...tap }])
  assert.equal(t.plate, -1)
  assert.equal(t.embers, 0)
}

{
  const s = round('lung')
  run(s, (s, i, t) => i < 2 && t.wave === 3 && role(s, i) !== t.first ? (i === 0 ? tap : out) : player(s, i))
  assert.deepEqual(scores(s), [3, 3, 6, 6])
  assert.ok(s.event.teams[0].leak)
  assert.equal(s.event.teams[0].in, 'good', 'burst teams can still rehearse')
  assert.equal(s.event.teams[0].out, 'good')
  const clash = round('lung')
  clash.event.teams[0].first = 'in'
  clash.event.teams[1].first = 'out'
  frames(clash, 82)
  assert.ok(valveOpen(clash.event.teams[0], 'out'), 'closure prompt does not wait for the opening packet')
  frames(clash, 1, [tap, out, tap, out])
  assert.ok(clash.event.teams.every(t => t.leak), 'one tick cannot contain a strict ordering')
  run(clash)
  assert.equal(total(clash), 0)
  const bad = round('lung')
  frames(bad, 35)
  frames(bad, 1, [out, tap, { ...tap, ...out }])
  run(bad)
  assert.equal(total(bad), 0)
}

// Center feed by flick, a one-lane shot, and a defending trio's third seat.
function attack(block) {
  const s = round('copper', 5)
  frames(s, 12, [left, tap, right, tap])
  frames(s, 114)
  const [a, b] = s.event.teams
  assert.equal(a.puck, 0)
  assert.equal(b.puck, 0)
  assert.equal(role(s, 4), 'guard')
  assert.equal(s.players[4].helped, false)
  frames(s, 1, [{ x: 1, ...tap }, left, tap, null, block ? right : left])
  frames(s, 122, [{ x: -1, ...tap }, left, null, null, block ? right : {}])
  assert.equal(a.aim, 1, 'the first shot locks')
  assert.equal(a.shot, null, 'no shot revealed before the bell')
  frames(s, 3, [null, left, null, null, block ? right : {}])
  assert.equal(a.shot, 1)
  assert.equal(b.guard, block ? 1 : 0)
  return s
}

{
  const blocked = attack(true)
  assert.deepEqual(scores(blocked), [1, 1, 5, 5, 5])
  assert.equal(blocked.event.teams[0].result, 'save')
  const clear = attack(false)
  assert.deepEqual(scores(clear), [5, 5, 5, 5, 0])
  assert.deepEqual(clear.event.teams.map(t => t.goal), [0, 0])
  run(blocked, (s, i, t) => i === 2 && t.phase === 'shoot' ? {} : player(s, i))
  assert.deepEqual(scores(blocked), [4, 4, 5, 5, 5], 'two later goals never beat first')
  const dry = round('copper', 6)
  assert.deepEqual(dry.event.teams.map(t => [t.defends, t.rival]), [[2, 1], [0, 2], [1, 0]])
  run(dry, (s, i, t) => t.phase === 'pass' && i === t.owner ? {} : player(s, i))
  assert.equal(total(dry), 0, 'missing feeds create no puck, shots or blocks')
  const defended = round('copper')
  run(defended, (s, i, t) => role(s, i) === 'guard' ? t.age <= 2.4 ? {} : t.age < 2.7 ? right : {} : player(s, i))
  assert.deepEqual(scores(defended), [3, 3, 3, 3], 'all three saves leave the feed points')
  assert.equal(defended.lit[defended.round], false, 'feeds alone cannot light a full crew target')
}

// Even with three completed feeds apiece and every other shot saved, one
// goal is enough for a four-to-eight pilot crew to earn fuel.
for (let humans = 4; humans <= 8; humans++) {
  const s = round('copper', humans)
  run(s, (s, i, t) => {
    if (role(s, i) !== 'guard') return player(s, i)
    if (t.age < 2.35) return {}
    if (t.defends === 0 && !t.wave) return left
    return t.age < 2.67 ? right : {}
  }, 42)
  assert.equal(s.event.teams[0].goal, 0)
  assert.ok(s.event.teams.slice(1).every(t => t.goal == null && t.feeds === 3))
  assert.equal(s.lit[s.round], true)
}

{
  const wing = round('copper', 5, 321, 'pairs')
  run(wing, (s, i, t) => t.phase === 'shoot' ? {} : player(s, i), 42)
  assert.deepEqual(scores(wing), [3, 3, 3, 3, 3, 3])
  assert.equal(wing.fuel, 0, 'even the extra Wingmates bot cannot light the target without a goal')
  const one = round('copper', 5, 321, 'pairs')
  run(one, (s, i, t) => t.phase === 'shoot' && (i !== 0 || t.wave) ? {} : player(s, i), 42)
  assert.deepEqual(scores(one), [5, 5, 3, 3, 3, 3])
  assert.equal(one.fuel, 2)
}

{
  // At the latest wind onset, leave time to react and for both network
  // trips. Stop requesting presses during transit, even though a press
  // already in flight can arrive and count.
  const s = round('snail')
  const t = s.event.teams[0]
  t.band = .65
  frames(s, 39)
  assert.ok(trimOpen(t))
  assert.equal(cue(s, 1, false), 'Trim!')
  frames(s, 18)
  assert.ok(trimOpen(t))
  const observedAge = t.age
  frames(s, 7)
  assert.equal(trimOpen(t), false)
  assert.equal(cue(s, 1, false), 'Closing')
  frames(s, 34)
  frames(s, 1, [null, { ...tap, observedAge }])
  assert.equal(t.trim, 'good')
  const l = round('lung'), team = l.event.teams[0]
  team.first = 'in'
  frames(l, 27)
  assert.ok(valveOpen(team, 'in'))
  frames(l, 51)
  assert.ok(valveOpen(team, 'out'))
  assert.equal(cue(l, 1, false), 'Out!')
  frames(l, 9)
  frames(l, 1, [{ ...tap, observedAge: .75 }])
  frames(l, 15)
  assert.equal(valveOpen(team, 'out'), false)
  assert.equal(cue(l, 1, false), 'Closing')
  frames(l, 34)
  frames(l, 1, [null, { ...out, observedAge: 1.6 }])
  frames(l, 9)
  assert.equal(team.sealed, 1)
}

{
  // Local band timing follows the displayed wind sock, never packet arrival.
  const s = round('snail')
  for (const t of s.event.teams) t.band = .5
  frames(s, 41)
  frames(s, 1, [null, { ...tap, observedAge: 0 }])
  frames(s, 58)
  frames(s, 1, [null, null, null, { ...tap, observedAge: .96 }])
  assert.deepEqual(s.event.teams.map(t => t.trim), ['early', 'good'])
  const stale = round('snail')
  frames(stale, 87)
  frames(stale, 1, [null, { ...tap, observedAge: .55 }, null, { ...tap, observedAge: 1.48 }])
  assert.ok(stale.event.teams.every(t => t.trim !== 'good'))
  const l = round('lung')
  for (const t of l.event.teams) t.first = 'in'
  frames(l, 81)
  frames(l, 1, [null, out, tap])
  frames(l, 36)
  frames(l, 1, [{ ...tap, observedAge: 1.25 }, null, null, { ...out, observedAge: 1.32 }])
  frames(l, 28)
  assert.deepEqual(scores(l), [1, 1, 0, 0], 'locally later close beats an earlier packet')
}

// Verify guide bindings for the actual two keyboard seats as jobs change.
for (const game of games) {
  const s = round(game.id, 2)
  const keys = i => sharedPrompt({ ...game, ...controlsFor(s, i) }, i, s.event)
  assert.match(cue(s, 0, true), /P1 .+ · P2 /)
  assert.match(keys(0), game.id === 'lung' ? /In · Space/ : /A\/D/)
  assert.match(keys(1), game.id === 'lung' ? /Out · Shift/ : /Enter/)
  if (game.id === 'copper') {
    frames(s, 126, [right, { ...right, ...tap }])
    assert.match(keys(0), /Shoot · Space/)
    assert.equal(keys(1), 'Left/Right')
  }
}

// Swap just the two jobs on a fresh solo Practice attempt. Pilot 1 keeps
// the controls and Pilot 2 must perform the other half without any input.
for (const { id } of games) {
  const normal = createPractice(id)
  const primary = role(normal, 0), support = role(normal, 1)
  for (let seed = 1; seed <= 12; seed++) {
    const s = createPractice(id)
    s.seed = Math.imul(seed, 2654435769) >>> 0
    setup(s)
    assert.equal(swapJobs(s), s)
    const t = s.event.teams[0]
    assert.deepEqual(t.seats, [1, 0])
    assert.equal(t.owner, 0)
    assert.equal(t.next, 0)
    assert.equal(role(s, 0), support)
    assert.equal(role(s, 1), primary)
    assert.equal(controlsFor(s, 0).control, controlsFor(normal, 1).control)
    stepParty(s, [], 3)
    swapJobs(s)
    assert.equal(role(s, 0), support, 'cannot swap during play')
    let guarded = false, shot = false
    run(s, (s, i) => {
      if (t.shot != null) shot = true
      if (id === 'copper' && role(s, i) === 'guard') {
        assert.equal(controlsFor(s, i).control, 'steer')
        guarded = true
      }
      return player(s, i)
    })
    assert.ok(s.players[0].helped && s.players[1].helped && t.score > 0, id + ' swapped seed ' + seed)
    assert.equal(s.players[0].score, s.players[1].score)
    if (id === 'copper') assert.ok(guarded && t.feeds > 0 && shot)
  }
  assert.equal(role(createPractice(id), 0), primary, 'a new game from the guide starts in the original job')
  const shared = createPractice(id, 2)
  assert.equal(role(swapJobs(shared), 0), primary)
  const voyage = round(id, 1, 321, 'orbit')
  voyage.phase = 'ready'
  assert.equal(role(swapJobs(voyage), 0), primary)
}

for (const { id } of games) {
  for (let humans = 1; humans <= 8; humans++) {
    const seed = Math.imul(2654435769, humans * 73) >>> 0
    const idle = run(round(id, humans, seed), () => ({}))
    assert.ok(idle.players.slice(0, humans).every(p => !p.helped && !p.score))
    assert.equal(idle.lit[idle.round], false, id + ' idle')
    for (const delay of [0, 24, 42]) {
      const s = round(id, humans, seed)
      assert.deepEqual(s.event, round(id, humans, seed).event, 'seeded setup')
      assert.deepEqual(s.event.teams.flatMap(t => t.seats), s.players.map((_, i) => i))
      assert.equal(s.event.teams.at(-1).seats.length, 2 + s.players.length % 2)
      run(s, player, delay)
      const context = [id, humans, delay, scores(s)].join(' / ')
      assert.ok(s.players.slice(0, humans).every(p => p.score > 0 && p.helped), context)
      assert.ok(s.lit[s.round], context)
      assert.equal(s.phase, 'final')
      assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
      for (const p of s.players) assert.equal(p.score, p.helped ? s.event.teams[p.crew].score : 0)
      setup(s)
      assert.ok(s.players.every(p => !p.score && !p.helped))
      assert.ok(s.event.teams.every(t => !t.score && !t.wave))
    }
    if (humans === 5 || humans === 7) {
      for (const mode of ['pairs', 'orbit']) {
        const s = run(round(id, humans, seed, mode), player, 42)
        assert.equal(s.event.teams.at(-1).seats.length, mode === 'pairs' ? 2 : 3)
        assert.equal(s.fuel, 2, id + ' ' + mode)
      }
    }
  }

  // Continuous steering plus blind 10 Hz taps must not win a real contest.
  // Copper can pay one completed feed but never an automatic shot.
  for (let seed = 0; seed < 8; seed++) {
    const mash = round(id, 8, seed)
    for (let i = 0; i < 840; i++) frames(mash, 1, Array(8).fill({ x: 1, action: i % 6 === 0 }))
    assert.ok(mash.players.every(p => p.score <= (id === 'copper' ? 1 : 0)))
    if (id === 'copper') assert.ok(mash.event.teams.every(t => t.goal == null))
    assert.ok(total(run(round(id, 8, seed))) > total(mash))
  }
}

console.log('Squads passed for 1–8 humans, both solo jobs, shared keys, trios, Wingmates, idle, ties and 350 ms each way')
