import { random as seeded } from '../random.js'

// Shared physical contests. All distances and windows use 60 Hz host steps.
// Keep this module browser-independent. Inject the voyage RNG in setup.
export const games = [
  {
    id: 'wake', title: 'Wake Chasers', jobs: ['Courier', 'Pump'], action: 'Vent',
    goal: 'Beat the wake to the lock!',
    rule: 'Courier, steer through the reed gaps. Cut close to the bank to gain ground. Pumps, aim at the low side and Vent once per stroke. Catch the courier before the lock. Winning helpers get 5.',
    color: 0x148cab
  },
  {
    id: 'glimmer', title: 'Glimmer Trap', jobs: ['Trapper', 'Scout'], action: 'Close',
    goal: 'Catch every scout or keep one free!',
    rule: 'Trapper, slide the jaws and Close 0.8 seconds ahead of a crossing. Each jaw takes one scout or log. Scouts, steer before the first bend and dodge. One escape saves all active scouts. Winning helpers get 5.',
    color: 0x7755c0
  },
  {
    id: 'reefway', title: 'Reef Runners', jobs: ['Interceptor', 'Skiff'], action: 'Surge',
    goal: 'Get one skiff through three reef passes!',
    rule: 'Skiffs, steer into either gap before you drift to the dock. Coral slows you. Interceptor, line up the tow bar and Surge once per pass. Sweep all skiffs before one escapes. Winning helpers get 5.',
    color: 0xc76040
  },
  {
    id: 'sluice', title: 'Pearl Barrage', jobs: ['Keeper', 'Launcher'], action: 'Fire',
    goal: 'Land four of eight pearls!',
    rule: 'Launchers, turn your chute, then Fire when loaded. Split your shots to avoid a clash. Keeper, move to block and Stretch early once per volley to catch a shot in flight. Allow at most three goals. Winning helpers get 5.',
    color: 0x327f83
  }
].map(game => ({ ...game, control: 'move', horizontal: true, unit: 'points', lane: false, targets: Array(8).fill(5) }))

const horn = 840, eps = 1e-8
const clamp = (v, n = 1) => Math.max(-n, Math.min(n, v))
const axis = v => Number.isFinite(v) ? clamp(v) : 0
const sign = v => v < 0 ? -1 : 1
const guide = (p, x) => clamp(40 * (x - p.x))
const abs = Math.abs
const meta = Object.fromEntries(games.map(g => [g.id, g]))
const soloist = s => s.players[s.event.solo]
const free = s => s.event.rivals.filter(i => !s.players[i].caught && !s.players[i].parked)
const watch = { control: 'watch', action: '' }, steer = { control: 'steer', action: '' }

export const role = (s, seat) => meta[s.id].jobs[seat === s.event.solo ? 0 : 1]
export const actionWave = (s, seat) => s.event.wave

export function controlsFor(s, seat) {
  const e = s.event, p = s.players[seat], solo = seat === e.solo
  if (e.phase === 'reveal' || p.caught || p.parked || e.decided && s.id !== 'sluice') return watch
  let action
  if (s.id === 'wake') {
    if (!solo && e.wave >= 4) return watch
    if (!solo && p.vent !== e.wave) action = 'Vent'
  }
  if (s.id === 'glimmer' && solo) {
    if (e.tick >= 780 || !e.charges) return watch
    if (e.tick >= e.ready) action = 'Close'
  }
  if (s.id === 'reefway' && solo) {
    if (e.wave >= 3 || e.cut && (e.wave === 2 || e.tick < e.cut.start + 71)) return watch
    if (e.cut || e.tick >= reefAt(e, e.wave).d + 26) return steer
    action = 'Surge'
  }
  if (s.id === 'sluice') {
    if (e.wave >= 4) return watch
    if (solo && e.stretch !== e.wave) action = 'Stretch'
    if (!solo && e.loaded.includes(seat) && p.fired !== e.wave && e.tick % 192 < 102) action = 'Fire'
  }
  return action ? { control: 'move', action } : steer
}

export function setup(s, random = seeded) {
  const n = s.players.length
  let solo = 0
  if (!s.practice) {
    s.pursuitStart ??= Math.floor(random(s) * n)
    s.pursuitCount ??= 0
    solo = (s.pursuitStart + s.pursuitCount++) % n
  }
  s.radius = 5.45
  // Private plans contain only reaction times and biases. Decide from the
  // previous public frame so even the last seat cannot read an uncommitted tap.
  const side = sign(random(s) - .5)
  const bots = s.players.map((p, seat) => seat < s.humans ? null : Array.from({ length: 8 }, () => ({
    wait: 10 + Math.floor(random(s) * 16), bias: random(s) * 2 - 1, miss: random(s)
  })))
  assign(s, solo, side, bots)
}

function assign(s, solo, side, bots) {
  const rivals = s.players.map((_, i) => i).filter(i => i !== solo)
  const n = rivals.length
  const e = s.event = {
    solo, rivals, side, swapped: !!s.practice && solo === 1,
    tick: 0, time: 0, phase: 'live', wave: 0, winner: null, decided: null, reason: '', private: { bots }
  }
  s.players.forEach((p, seat) => {
    const i = rivals.indexOf(seat)
    Object.assign(p, { x: 0, z: 0, y: 0, vx: 0, vz: 0, angle: Math.PI, cooldown: 0,
      stun: 0, shield: 0, score: 0, helped: false, caught: null, parked: null })
    if (s.id === 'wake') Object.assign(p, { vent: -1, spray: 0, hit: false })
    if (s.id === 'glimmer' && i >= 0) {
      Object.assign(p, { stream: i % 2 ? -side : side, offset: 0, crossing: 160 + i * 2, lap: 0, feeder: (2 * i / (n - 1) - 1) * .54 })
      Object.assign(p, driftAt(p, 0))
    }
    if (s.id === 'reefway') {
      const x = i < 0 ? 0 : .18 * (2 * i / (n - 1) - 1)
      Object.assign(p, { x, startX: x, d: i < 0 ? 240 : 0, scrape: -60, loss: 0 })
    }
    if (s.id === 'sluice') Object.assign(p, { fired: -1, aimed: false, moved: false, target: 0 })
  })
  if (s.id === 'wake') Object.assign(e, { d: 0, wake: -6, gap: 6, gate: 0, vents: 0, surges: [],
    low: side, scrape: -60, scrapes: 0, shortcuts: 0, speed: 4 })
  if (s.id === 'glimmer') Object.assign(e, { charges: 4 + Math.ceil((n - 3) / 2),
    ready: 60, trap: null, burst: null, wood: woodAt(0, side), snared: 0 })
  if (s.id === 'reefway') Object.assign(e, { bar: .2 + .03 * (n - 3), cut: null, swept: 0 })
  if (s.id === 'sluice') Object.assign(e, { loaded: pairAt(e, 0), next: pairAt(e, 1),
    shots: [], goals: 0, blocks: 0, clashes: 0, stretch: -1, until: 0 })
}

export function swapJobs(s) {
  const e = s.event
  if (s.practice && s.humans === 1 && s.phase === 'ready' && !e.tick) {
    assign(s, e.swapped ? 0 : 1, e.side, e.private.bots)
  }
  return s
}

function decide(s, solo, reason) {
  const e = s.event
  if (e.decided) return
  e.decided = e.tick
  const helped = solo ? soloist(s).helped : e.rivals.some(i => s.players[i].helped)
  e.winner = helped ? (solo ? 'solo' : 'crew') : null
  e.reason = reason
}

function slide(p, x, speed, bound = 1) {
  const prev = p.x
  p.x = clamp(p.x + x * speed / 60, bound)
  p.vx = 3 * (p.x - prev) * 60 / speed
  if (p.vx) p.angle = sign(p.vx) * Math.PI / 2
}

// Wake. Longitudinal distance is in body lengths. Each vent contributes
// the same finite impulse over 2 s regardless of the number of operators.
export const reedHalf = .4, lock = 44
export const reedAt = (e, i) => ({ d: 8 * (i + 1), x: e.side * [1, -1, 1, 1, -1][i] * .57 })

function race(s, inputs) {
  const e = s.event, p = soloist(s), t = e.tick
  slide(p, inputs[e.solo].x, 1.47)
  if (abs(p.x) >= .26) p.helped = true
  e.surges = e.surges.filter(until => until > t)
  for (const i of e.rivals) {
    const q = s.players[i]
    slide(q, inputs[i].x, 1.8)
    if (inputs[i].action) {
      q.vent = e.wave
      q.spray = t
      q.hit = q.x * e.low >= .5
      if (q.hit) {
        q.helped = true
        e.vents++
        e.surges.push(t + 120)
      }
    }
  }
  const d = e.d, wake = e.wake
  e.wake += 50 / 810 + e.surges.length / e.rivals.length * 2.15 / 120
  e.speed = t - e.scrape <= 30 + 12 * (e.scrapes - 1) ? 1.64 : 4
  e.d += e.speed / 60
  if (e.gate < 5) {
    const belt = reedAt(e, e.gate)
    if (e.d >= belt.d - eps) {
      e.gate++
      if (abs(p.x - belt.x) > reedHalf + eps) {
        e.scrape = t
        e.scrapes++
      } else if (abs(p.x) >= .76) {
        e.shortcuts++
        e.d += .52
      }
    }
  }
  e.gap = e.d - e.wake
  // Compare the two positions at the lock, even on the crossing step.
  if (e.d >= lock - eps && wake + (e.wake - wake) * (lock - d) / (e.d - d) <= lock + eps) {
    e.d = lock
    e.gap = Math.max(0, e.d - e.wake)
    decide(s, true, 'Lock reached')
  } else if (e.gap <= eps) decide(s, false, 'Wake caught up')
  if (t % 168 === 0 && e.wave < 4) {
    e.wave++
    e.low *= -1
  }
}

// Glimmer. During the straight crossing 60 ticks equal one depth unit.
// A scout steers across a stream and gains or loses a few ticks of headway.
// Keep the feeder slow until after the fixed dock intake at tick 120.
export const jawOffset = .42, jawHalf = .27, jawDepth = .3
export function driftAt(p, tick) {
  const dt = tick - p.crossing
  const z = dt < -48 ? .8 + .2 * Math.min(1, (-48 - dt) / 72) :
    dt <= 48 ? -dt / 60 : -.8 * Math.cos(Math.PI * (dt - 48) / 36)
  const turn = dt <= 48 ? 0 : Math.sin(Math.PI * (dt - 48) / 36)
  const bend = .3 * Math.sin(3.4 * z) + .23 * turn
  const start = (p.feeder ?? 0) * Math.max(0, 1 - tick / 110)
  return { x: clamp(p.stream * (jawOffset - bend) + p.offset + start), z: z - abs(start) * .41 }
}

function woodAt(t, side) {
  const dt = (t + 78) % 164 - 82
  return { x: side * (.13 + .11 * Math.sin(dt / 18)), z: -dt / 60, active: abs(dt) < 60 }
}

function trawl(s, inputs) {
  const e = s.event, p = soloist(s), t = e.tick
  slide(p, inputs[e.solo].x, 1.1, .58)
  if (inputs[e.solo].action) {
    e.trap = { x: p.x, due: t + 48 }
    e.ready = t + 119
    e.charges--
    e.wave++
  }
  for (const i of free(s)) {
    const q = s.players[i], prev = q.offset
    q.offset = clamp(prev + inputs[i].x * .015, .42)
    q.crossing += (q.offset - prev) * q.stream * 16
    if (abs(q.offset) >= .15) q.helped = true
    if (t - q.crossing >= 84) {
      q.lap++
      q.crossing += 132
    }
    Object.assign(q, driftAt(q, t))
    if (t === 120 && !q.helped) q.parked = t
  }
  e.wood = woodAt(t, e.side)
  if (e.consumed && t - e.consumed < 60) e.wood.active = false
  if (e.trap?.due === t) {
    const hits = []
    for (const x of [e.trap.x - jawOffset, e.trap.x + jawOffset]) {
      const inside = q => abs(q.x - x) <= jawHalf + eps && abs(q.z) <= jawDepth + eps
      if (e.wood.active && inside(e.wood)) {
        e.consumed = t
        e.wood.active = false
        hits.push(-1)
        continue
      }
      const q = free(s).filter(i => inside(s.players[i])).sort((a, b) =>
        abs(s.players[a].x - x) - abs(s.players[b].x - x))[0]
      hits.push(q ?? null)
      if (q != null) {
        s.players[q].caught = t
        p.helped = true
        e.snared++
      }
    }
    e.burst = { ...e.trap, hits }
    e.trap = null
  }
  if (!free(s).length) decide(s, true, e.snared ? 'All scouts caught' : 'Empty current')
  else if (t === horn) decide(s, false, 'Scout escaped')
}

// Reefway. The tow bar crosses the tide in the opposite direction. One
// unit of forward travel is one tick, so even three scrapes cost only 27.
export const reefHalf = .29, cutDepth = 14
export function reefAt(e, i) {
  const bend = e.side * (i % 2 ? -1 : 1) * .1
  return { d: 200 + 240 * i, left: -.54 + bend, right: .54 + bend }
}
export function cutLine(s) {
  const e = s.event, p = soloist(s)
  if (e.cut) return e.cut
  return { x: p.x, d: p.d, endX: clamp(p.x + p.vx * .12), endD: p.d - 80 }
}
const gapAt = (gate, x) => Math.min(abs(gate.left - x), abs(gate.right - x)) <= reefHalf + eps

// Intersect both moving intervals on the same sub-step, so near misses at
// opposite ends cannot count as contact. The skiff owns an exact exit tie.
function contact(x, dx, d, dd, half) {
  let lo = 0, hi = 1
  for (const [v, step, radius] of [[x, dx, half], [d, dd, cutDepth]]) {
    if (abs(step) < eps) {
      if (abs(v) > radius + eps) return Infinity
    } else {
      const a = (-radius - v) / step, b = (radius - v) / step
      lo = Math.max(lo, Math.min(a, b))
      hi = Math.min(hi, Math.max(a, b))
    }
  }
  return lo <= hi + eps ? lo : Infinity
}

function sweep(s, inputs) {
  const e = s.event, p = soloist(s), t = e.tick, gate = reefAt(e, Math.min(e.wave, 2))
  const x = p.x, d = p.d
  if (e.wave < 3 && (!e.cut || t - e.cut.start >= 72)) {
    slide(p, inputs[e.solo].x, .89)
    if (inputs[e.solo].action) e.cut = { ...cutLine(s), start: t }
  }
  const active = e.cut && t - e.cut.start < 72
  if (active) {
    const a = (t - e.cut.start + 1) / 72
    p.x = e.cut.x + a * (e.cut.endX - e.cut.x)
    p.d = e.cut.d + a * (e.cut.endD - e.cut.d)
  }
  for (const i of free(s)) {
    const q = s.players[i], oldX = q.x, oldD = q.d
    slide(q, inputs[i].x, 1.58)
    // The outermost skiff can start just inside a gap. Require fresh
    // steering, but leave room for the pointer's .12 stop radius on the
    // shortest trip from spawn (.18) to a gap center (.44).
    if (t <= 150 && gapAt(gate, q.x) && abs(q.x - q.startX) >= .1) q.helped = true
    if (t === 150 && !q.helped) {
      q.parked = t
      continue
    }
    q.d += t - q.scrape <= 18 ? .5 : 1
    if (oldD < gate.d && q.d >= gate.d && !gapAt(gate, q.x)) {
      q.scrape = t
      q.loss += 9
    }
    const hit = active && q.helped ? contact(oldX - x, q.x - oldX - p.x + x, oldD - d,
      q.d - oldD - p.d + d, e.bar) : Infinity
    if (q.d >= 780 && (780 - oldD) / (q.d - oldD) <= hit + eps) {
      decide(s, false, 'Skiff reached open water')
    } else if (hit !== Infinity) {
      q.caught = t
      p.helped = true
      e.swept++
    }
  }
  if (!free(s).length) decide(s, true, e.swept ? 'All skiffs swept' : 'All moored')
  if (e.wave < 3 && t === gate.d + 98) {
    e.wave++
    e.cut = null
    if (e.wave < 3) p.d = gate.d + 280
  }
}

// Sluice. All chutes remain steerable while waiting. The input tap commits
// the visible angle. A clash resolves before either shot reaches the lip.
export const keeperHalf = .19, fanHalf = .46, fanFront = .38
export const fanOpen = e => e.tick < e.until
export const chuteAt = (e, i) => .9 * (2 * e.rivals.indexOf(i) / (e.rivals.length - 1) - 1)
const pairAt = (e, wave) => wave >= 4 ? [] : [0, 1].map(j => e.rivals[(wave * 2 + j) % e.rivals.length])
const inFlight = shot => !shot.result

function volley(s, inputs) {
  const e = s.event, p = soloist(s), t = e.tick
  slide(p, inputs[e.solo].x, 1.68)
  if (abs(p.x) >= .1) p.moved = true
  if (inputs[e.solo].action) {
    e.stretch = e.wave
    e.until = t + 39
  }
  for (const i of e.rivals) {
    const q = s.players[i]
    slide(q, inputs[i].x, 1.65, .94)
    if (abs(q.x) >= .15) q.aimed = true
    if (inputs[i].action && q.aimed) {
      const from = chuteAt(e, i)
      e.shots.push({ seat: i, start: t, from, target: q.target, x: from, d: 0, result: '' })
      q.fired = e.wave
      q.helped = true
    }
    q.target = clamp(q.x + .06 * Math.sin(t / 14 + i))
  }
  const live = e.shots.filter(inFlight)
  for (const shot of live) {
    shot.d = (t - shot.start) / 84
    shot.x = shot.from + shot.d * (shot.target - shot.from)
  }
  if (live.length === 2 && abs(live[0].d - live[1].d) < .085 && abs(live[0].x - live[1].x) < .15) {
    for (const shot of live) shot.result = 'clash'
    e.clashes++
  }
  for (const shot of live) {
    if (shot.result) continue
    // Stretch reaches forward into the flight path. An early save gives
    // the keeper time to cross to the other corner for a simultaneous pair.
    // A deliberate Stretch works from center. Only a passive body block
    // requires the keeper to have moved away from the starting position.
    const fan = fanOpen(e) && shot.d >= fanFront && abs(p.x - shot.x) <= fanHalf + eps
    const aligned = p.moved && abs(p.x - shot.target) <= keeperHalf + eps
    if (aligned && abs(p.vx) > eps) p.helped = true
    if (fan || aligned && shot.d >= 1) {
      p.helped = true
      shot.result = 'block'
      e.blocks++
    } else if (shot.d >= 1) {
      shot.result = 'goal'
      if (++e.goals === 4) decide(s, false, 'Fourth goal')
    }
  }
  if (t % 192 === 0 && e.wave < 4) {
    e.wave++
    e.loaded = pairAt(e, e.wave)
    e.next = pairAt(e, e.wave + 1)
  }
  if (t === horn && e.goals < 4) decide(s, true, 'Under four goals')
}

// Bots use only the same fixed course, positions, chutes and announced
// hazards available to the players, plus their own hesitation and error.
function pumpOrder(s, i, plans) {
  const e = s.event, p = s.players[i]
  if (i === e.solo) {
    if (e.gate >= 5) return {}
    const plan = plans[e.gate], belt = reedAt(e, e.gate)
    const wrong = plan.miss < .29
    if (belt.d - e.d > 8 - plan.wait / 15) return {}
    return { x: guide(p, wrong ? -belt.x : belt.x + .15 * plan.bias) }
  }
  const plan = plans[e.wave]
  const age = e.tick % 168
  return { x: age < plan.wait ? 0 : guide(p, e.low * .79),
    action: plan.miss < .14 ? age === plan.wait : p.x * e.low >= .66 }
}

function trapOrder(s, i, plans) {
  const e = s.event, p = s.players[i]
  if (i !== e.solo) {
    const plan = plans[p.lap]
    const toward = sign(plan.bias) * (.19 + .2 * abs(plan.bias))
    let target = toward
    if (e.trap && e.trap.due - e.tick < 48 - plan.wait && plan.miss < .21) {
      target = .42 * sign(p.offset - e.trap.x)
    }
    return { x: e.tick < plan.wait ? 0 : clamp((target - p.offset) * 60) }
  }
  const now = e.tick + 49
  const scouts = free(s).map(j => s.players[j]).filter(q => abs(q.crossing - now) < 80)
  if (!scouts.length) return {}
  const plan = plans[scouts[0].lap]
  const due = Math.min(828, Math.round(scouts.reduce((sum, q) => sum + q.crossing, 0) / scouts.length + plan.bias * 5))
  const lead = scouts.map(q => driftAt(q, due))
  // Favor a pair over a single catch. Move ahead of the visible stream.
  const aims = lead.map(q => clamp(q.x - jawOffset * sign(q.x), .58))
  const count = x => [-jawOffset, jawOffset].filter(a => lead.some(q => abs(q.x - x - a) < .22)).length
  aims.sort((a, b) => count(b) - count(a) || abs(a - p.x) - abs(b - p.x))
  const target = aims[0] + plan.bias * .08
  return { x: guide(p, target), action: now >= due && now < due + 16 && (plan.miss > .1 || e.tick > 710) }
}

function reefOrder(s, i, plans) {
  const e = s.event, p = s.players[i], plan = plans[e.wave]
  const gate = reefAt(e, e.wave)
  if (i !== e.solo) {
    const index = e.rivals.indexOf(i)
    let target = (index + e.wave) % 2 ? gate.right : gate.left
    if (plan.miss < .15) target *= -1
    if (e.cut && e.tick - e.cut.start > plan.wait && plan.miss > .52) {
      const mid = (e.cut.x + e.cut.endX) / 2
      target = sign(target) * .54 + sign(target - mid) * .27
    }
    return { x: e.tick < plan.wait ? 0 : guide(p, target) }
  }
  const rivals = free(s).map(j => s.players[j])
  const right = rivals.filter(q => q.x > 0)
  const group = right.length * 2 > rivals.length ? right : rivals.filter(q => q.x <= 0)
  const x = group.reduce((sum, q) => sum + q.x, 0) / Math.max(group.length, 1)
  return { x: guide(p, x + plan.bias * e.bar * (plan.miss < .28 ? 2.4 : .5)),
    action: e.tick >= gate.d - 47 + plan.wait }
}

function pearlOrder(s, i, plans) {
  const e = s.event, p = s.players[i], plan = plans[e.wave]
  if (i === e.solo) {
    const live = e.shots.filter(inFlight).sort((a, b) => b.d - a.d)
    const shot = live[0]
    if (!shot || e.tick - shot.start < plan.wait) {
      if (!e.loaded.length) return {}
      const aim = s.players[e.loaded[0]].target
      return { x: guide(p, .48 * aim) }
    }
    const spread = abs(shot.target - p.x)
    const danger = live.some(q => abs(q.target - p.x) > keeperHalf && abs(q.target - p.x) <= fanHalf + .06)
    return { x: guide(p, shot.target + (plan.miss < .22 ? .39 : .13) * plan.bias),
      action: shot.d > .89 && danger && (spread > keeperHalf || live.length > 1) }
  }
  const pair = e.loaded.includes(i) ? e.loaded : e.next
  const index = pair.indexOf(i)
  if (index < 0) return { x: guide(p, .42 * sign(chuteAt(e, i))) }
  const mate = s.players[pair[1 - index]]
  const side = index ? -sign(mate.target) : -1
  const target = side * (.72 + .2 * plan.bias)
  const age = e.tick % 192
  return { x: guide(p, plan.miss < .17 ? -target * .6 : target),
    action: age >= 45 + plan.wait + index * 12 && p.aimed }
}

const bots = { wake: pumpOrder, glimmer: trapOrder, reefway: reefOrder, sluice: pearlOrder }
const run = { wake: race, glimmer: trawl, reefway: sweep, sluice: volley }

export function step(s, inputs, dt, random) {
  const e = s.event
  if (e.tick >= horn) return
  const orders = s.players.map((p, i) => {
    const mode = controlsFor(s, i)
    if (mode.control === 'watch') return { x: 0 }
    const order = i < s.humans ? inputs[i] ?? {} : bots[s.id](s, i, e.private.bots[i])
    return { x: axis(order.x), action: !!order.action && mode.control === 'move' &&
      (order.wave === undefined || order.wave === actionWave(s, i)) }
  })
  e.time = ++e.tick / 60
  if (!e.decided || s.id === 'sluice') run[s.id](s, orders)
  if (e.tick === horn) {
    for (const [i, p] of s.players.entries()) {
      const side = i === e.solo ? 'solo' : 'crew'
      if (p.helped && e.winner === side) p.score = 5
      p.vx = 0
    }
    e.phase = 'reveal'
    delete e.private
  }
}

function hint(s, i) {
  const e = s.event, p = s.players[i], solo = e.solo === i
  if (e.phase === 'reveal' || e.decided && s.id !== 'sluice') return e.reason
  if (p.caught) return 'Caught'
  if (p.parked) return 'Docked'
  if (s.id === 'wake') {
    if (solo) return e.gate < 5 ? (reedAt(e, e.gate).x < 0 ? 'Left gap' : 'Right gap') : 'To the lock!'
    if (e.wave === 4) return 'Full wake'
    if (p.vent === e.wave) return p.hit ? 'Vented' : 'Missed'
    return p.x * e.low >= .5 ? 'Vent!' : e.low < 0 ? 'Aim left' : 'Aim right'
  }
  if (s.id === 'glimmer') {
    if (!solo) return !p.helped ? 'Steer!' : e.trap ? 'Dodge!' : 'Stay free'
    if (e.trap) return 'Rising'
    if (!e.charges || e.tick >= 780) return 'Out of shots'
    return e.tick < e.ready ? 'Line up' : 'Close · ' + e.charges
  }
  if (s.id === 'reefway') {
    const cutting = e.cut && e.tick - e.cut.start < 72
    if (!solo) return !p.helped ? 'Aim at gap center' : cutting ? 'Dodge!' : e.wave === 3 ? 'To the exit' : 'Find gap'
    if (cutting) return 'Committed'
    if (e.wave === 3 || e.wave === 2 && e.cut) return 'Open water'
    return controlsFor(s, i).action ? 'Lead the pack' : 'Aim next'
  }
  if (e.wave === 4) return e.goals + '/4 in'
  if (solo) return fanOpen(e) ? 'Fan open' : 'Block · ' + e.goals + '/4'
  if (p.fired === e.wave) return 'Fired'
  if (!e.loaded.includes(i) || e.tick % 192 >= 102) return e.next.includes(i) ? 'Aim next' : 'Aim'
  return p.aimed ? 'Fire!' : 'Turn chute'
}

export function cue(s, seat, shared) {
  const a = hint(s, shared ? 0 : seat)
  if (!shared) return a
  const b = hint(s, 1)
  return 'P1 ' + a + ' · P2 ' + b
}
