import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'crater', title: 'Crater Crown', goal: 'Crack the shell or save a shot for the arm!',
    action: 'Fire', control: 'move', unit: 'points', lane: false, color: 0xf76947,
    targets: [12, 12, 12, 12, 15, 18, 21, 24],
    rule: 'One shot per wave. Two vent hits before halfway earn 1 point each. The arm then pays 1, or 2 if you helped open a past vent. Hit the arm in three waves for 1 extra per contributor.'
  },
  {
    id: 'spark', title: 'Spark Chain', goal: 'Meet your partner and pass the spark!',
    action: 'Pass', control: 'move', unit: 'passes', lane: false, color: 0x009bd2,
    targets: [16, 12, 12, 12, 15, 18, 21, 24],
    rule: 'Both pilots move together. Only the spark holder taps Pass when close for 1 point each. One try per beat. Partners change each beat. In odd crews, one pilot rests.'
  },
  {
    id: 'keel', title: 'Keel Keepers', goal: 'Balance the ferry against the sliding ore!',
    action: '', control: 'steer', horizontal: true, unit: 'bells', lane: false, color: 0x217bb5,
    targets: [12, 8, 6, 4, 5, 6, 7, 8],
    rule: 'Steer left or right to the mark opposite the ore. Too far tips the deck back. Hold the bubble within 8° for the last 0.4 seconds before each bell. Everyone past center against the ore gets 1 point.'
  },
  {
    id: 'lasso', title: 'Lasso Lagoon', goal: 'Plant buoys around the pufffish!',
    action: 'Stake', control: 'move', unit: 'points', lane: false, color: 0x13b893,
    targets: [12, 8, 8, 8, 10, 12, 14, 16],
    rule: 'Tap once inside the reef ring to plant a buoy. Spread out to make a net with at least three corners. If the fish is fully inside at the horn, each corner earns 2 points. Avoid other buoys.'
  }
]

export const shotRadius = 1.8
export const passRadius = 2
export const stakeRadius = 3
const turn = 2 * Math.PI
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x))
const radial = (r, angle, origin = { x: 0, z: 0 }) => ({
  x: origin.x + r * Math.sin(angle), z: origin.z + r * Math.cos(angle)
})

function score(p, amount = 1) {
  p.score += amount
  p.shield = .32
  p.scored = true
}

function attempt(p, success) {
  p.used = true
  p.pulse = .30
  p.missed = !success
  if (!success) p.stun = .32
}

function walk(p, input, dt, relay) {
  const x = input.x || 0, z = input.z || 0
  // Let both partners release a held direction after the pass cue
  // without running through each other before the tap arrives.
  const speed = (relay && p.ready ? 3 : 5.8) / Math.max(1, Math.hypot(x, z))
  const inner = relay ? 1.15 : 0
  p.vx = speed * x
  p.vz = speed * z
  if (x || z) p.angle = Math.atan2(x, z)
  p.x += p.vx * dt
  p.z += p.vz * dt
  const r = Math.hypot(p.x, p.z)
  if (r > 5.5 || r < inner) Object.assign(p, radial(Math.max(inner, Math.min(5.5, r)), Math.atan2(p.x, p.z)))
}

function drill(e, time) {
  e.boss = { ...radial(.64, time * .95), angle: e.angle }
  e.vent = radial(-1.75, e.angle, e.boss)
  e.arm = radial(1.75, e.angle, e.boss)
}

function fire(s, inputs) {
  const e = s.event
  if (e.failed) return
  // Resolve the volley against the same target for every seat. A pilot
  // helping to crack the shell cannot also strike the arm on this tick.
  s.players.forEach((p, i) => {
    if (!inputs[i].action || p.used) return
    const hit = distance(p, e.cracked ? e.arm : e.vent) <= shotRadius
    attempt(p, hit)
    if (!hit) return
    if (!e.cracked) return e.openers.push(i)
    if (!e.smash) e.broken++
    e.smash = true
    score(p, p.opened ? 2 : 1)
  })
  if (!e.cracked && e.openers.length >= 2) {
    e.cracked = true
    for (const seat of e.openers) {
      s.players[seat].opened = true
      score(s.players[seat])
    }
  }
}

// Advancing the first sender also rotates the extra resting seat.
function pairs(n, first) {
  return Array.from({ length: Math.floor(n / 2) }, (_, index) => {
    const from = (first + index * 2) % n
    return { from, to: (from + 1) % n }
  })
}

function canPass(a, b) {
  return a.moved && b.moved && distance(a, b) <= passRadius
}

function pass(s, inputs, dt) {
  for (const link of s.event.links) {
    link.flight = Math.max(0, link.flight - dt)
    const a = s.players[link.from], b = s.players[link.to]
    if (link.used || !inputs[link.from].action) continue
    link.used = true
    link.success = canPass(a, b)
    for (const p of [a, b]) {
      attempt(p, link.success)
      if (link.success) score(p)
    }
    if (link.success) link.flight = .35
  }
}

function balance(s) {
  const e = s.event
  const offset = e.ore + s.players.reduce((sum, p) => sum + p.x, 0) / s.players.length
  e.tilt = clamp(-offset * 10, 12) * turn / 360
  e.level = Math.abs(e.tilt) <= 8 * turn / 360
  for (const p of s.players) {
    p.y = .97 + p.x * Math.tan(e.tilt)
    p.ready = p.x * Math.sign(e.target) > .45
  }
}

// Andrew's monotone chain keeps only strict corners. In particular, a
// buoy on an existing edge can't earn a second share of that edge.
const cross = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)
function chain(points) {
  const side = []
  for (const p of points) {
    while (side.length > 1 && cross(side.at(-2), side.at(-1), p) <= 1e-8) side.pop()
    side.push(p)
  }
  return side.slice(0, -1)
}

function lagoon(s, inputs, time) {
  const e = s.event
  if (e.done) return
  s.players.forEach((p, seat) => {
    if (!inputs[seat].action || p.used) return
    const valid = distance(p, e.fish) <= stakeRadius && !e.buoys.some(b => distance(p, b) < .15)
    attempt(p, valid)
    if (!valid) return
    e.buoys.push({ x: p.x, z: p.z, seat })
    const points = e.buoys.slice().sort((a, b) => a.x - b.x || a.z - b.z)
    e.hull = points.length < 3 ? points : [...chain(points), ...chain(points.reverse())]
  })
  e.fish = radial(1.42, e.angle + (3.5 * e.wave + Math.min(3, time)) * .49)
  e.inside = e.hull.length >= 3 && e.hull.every((p, i, hull) => cross(p, hull[(i + 1) % hull.length], e.fish) > 1e-8)
  if (time < 3 - 1e-8) return
  e.done = true
  if (e.inside) for (const b of e.hull) score(s.players[b.seat], 2)
}

function ready(s) {
  const e = s.event
  if (s.id === 'keel') return balance(s)
  for (const p of s.players) {
    if (s.id === 'crater') p.ready = !p.used && !e.failed && distance(p, e.cracked ? e.arm : e.vent) <= shotRadius
    if (s.id === 'spark') p.ready = !p.used && p.partner >= 0 && canPass(p, s.players[p.partner])
    if (s.id === 'lasso') p.ready = !p.used && !e.done && distance(p, e.fish) <= stakeRadius && !e.buoys.some(b => distance(p, b) < .15)
  }
}

function start(s, wave, random) {
  const e = s.event, n = s.players.length
  e.wave = wave
  e.progress = 0
  s.players.forEach((p, i) => {
    p.used = p.missed = p.scored = p.ready = false
    p.stun = p.pulse = 0
    if (i >= s.humans) p.wait = .24 + .29 * random(s)
  })
  if (s.id === 'crater') {
    if (wave) e.angle += 1.1 + random(s) * .95
    drill(e, wave * 3.5)
    e.openers = []
    e.cracked = e.failed = e.smash = false
  }
  if (s.id === 'spark') {
    // Seven rests divide evenly among seven pilots. For five, draw the
    // first sender so the two extra rests don't always hit seats 1 and 5.
    const first = wave ? e.next[0].from : n === 5 ? Math.floor(random(s) * n) : 0
    e.next = wave < 6 ? pairs(n, first + 1) : []
    e.links = pairs(n, first).map(pair => ({ ...pair, used: false, success: false, flight: 0 }))
    s.players.forEach((p, i) => {
      Object.assign(p, radial(3.8, turn * i / n), { partner: -1, sender: false, moved: false, vx: 0, vz: 0 })
      p.angle = Math.atan2(-p.x, -p.z)
    })
    for (const { from, to } of e.links) {
      s.players[from].sender = true
      s.players[from].partner = to
      s.players[to].partner = from
    }
  }
  if (s.id === 'keel') {
    const side = wave ? -Math.sign(e.ore) : random(s) < .5 ? -1 : 1
    e.target = -side * (1.95 + random(s) * 1.1)
    if (!wave) e.ore = -e.target
    e.origin = e.ore
    e.stable = 0
    s.players.forEach((p, i) => {
      p.x = p.vx = p.angle = 0
      p.z = -2.25 + 5.5 * i / (n - 1)
    })
  }
  if (s.id === 'lasso') {
    e.buoys = []
    e.hull = []
    e.done = e.inside = false
    e.fish = radial(1.42, e.angle + 3.5 * wave * .49)
  }
  ready(s)
}

export function setup(s, random = seeded) {
  s.event = {}
  if (s.id === 'crater' || s.id === 'lasso') s.event.angle = random(s) * turn
  if (s.id === 'crater') {
    s.event.broken = 0
    s.event.first = Math.floor(random(s) * s.humans)
  }
  s.players.forEach((p, i) => {
    Object.assign(p, radial(3.65, turn * i / s.players.length))
    p.angle = Math.atan2(-p.x, -p.z)
    p.vx = p.vz = p.shield = p.y = 0
    if (s.id === 'crater') p.opened = false
  })
  start(s, 0, random)
}

function toward(p, target) {
  const d = Math.max(1, distance(p, target))
  return { x: (target.x - p.x) / d, z: (target.z - p.z) / d }
}

function bot(s, p, i, time) {
  const e = s.event
  if (time < p.wait || p.used) return {}
  const role = (i - s.humans + e.wave) % (s.players.length - s.humans)
  if (s.id === 'crater') {
    if (e.failed) return {}
    // Some waves need a human opener. The backup waits to see whether
    // the crew cracks the shell before spending its shot on the vent.
    const backup = role === 1 && e.wave % 2 === 0
    if (!e.cracked && role > 0 && !backup) {
      // An impatient arm gunner can waste a shot before the shell opens.
      if (role === 2 && e.wave !== 0 && distance(p, e.vent) > shotRadius + .2) return { action: true }
      return toward(p, e.arm)
    }
    const target = e.cracked ? e.arm : e.vent
    if (distance(p, target) > 1.2) return toward(p, target)
    return { action: e.cracked || !backup || time > 1.5 }
  }
  if (s.id === 'spark') {
    if (p.partner < 0) return {}
    if (p.sender && (e.wave === 2 || e.wave === 5) && p.partner >= s.humans) return { action: true }
    const q = s.players[p.partner]
    if (distance(p, q) > 1.35 || !p.moved) return toward(p, q)
    return { action: p.sender && q.moved && time > .85 }
  }
  if (s.id === 'keel') {
    // One late pilot stays near the neutral stripe. The others aim closer
    // to the mark on those beats so the crew can still balance the deck.
    if (e.wave % 2 && i === (e.wave + 1) / 2) return {}
    const offset = e.wave % 2 ? .03 : (i + e.wave) % 3 === 0 ? .98 : .19
    return { x: clamp((e.target - Math.sign(e.target) * offset - p.x) * 3, 1) }
  }
  // Leave the near side open for a solo pilot. A short throw sometimes
  // lands inside the net instead of adding a corner to the rope.
  const angle = s.humans === 1 ? Math.PI + (role - 1) * 1.06 : i * turn / s.players.length
  const short = s.humans === 1 && e.wave > 0 && role === 1
  const spot = radial(short ? .4 : 2.1, angle, e.fish)
  if (distance(p, spot) > .33) return toward(p, spot)
  return { action: time > 1.78 + p.wait * 2 }
}

export function step(s, inputs, dt, random = seeded) {
  const e = s.event
  const interval = s.id === 'spark' || s.id === 'keel' ? 2 : 3.5
  const elapsed = 14 - s.remaining
  const time = elapsed - interval * e.wave
  const actions = s.players.map((p, i) => i < s.humans ? inputs[i] || {} : bot(s, p, i, time))
  s.players.forEach((p, i) => {
    for (const key of ['shield', 'pulse', 'stun']) p[key] = Math.max(0, p[key] - dt)
    const input = actions[i]
    if (s.id === 'keel') {
      // Slow near the mark so a digital release 350 ms after "Hold!"
      // still leaves the weight within the 1.6-unit balance window.
      const speed = Math.abs(p.x - e.target) <= .95 ? 3.1 : 5.2
      p.vx = speed * clamp(input.x || 0, 1)
      p.x = clamp(p.x + p.vx * dt, 3.8)
      return
    }
    walk(p, input, dt, s.id === 'spark')
    if (s.id === 'spark' && !p.moved) p.moved = distance(p, radial(3.8, turn * i / s.players.length)) >= .32
  })
  // A tap on the last visible frame belongs to this wave. Advance the
  // public turn token only after resolving it and settling the bell.
  e.progress = Math.min(1, time / interval)
  if (s.id === 'crater') {
    fire(s, actions)
    drill(e, elapsed)
    if (!e.cracked && time >= 1.75 - 1e-8) e.failed = true
  }
  if (s.id === 'spark') pass(s, actions, dt)
  if (s.id === 'keel') {
    const t = Math.min(1, time / .16)
    e.ore = e.origin * (1 - t) - e.target * t
  }
  if (s.id === 'lasso') lagoon(s, actions, time)
  ready(s)
  if (s.id === 'keel') e.stable = e.level ? e.stable + dt : 0
  if (time < interval - 1e-8) return
  if (s.id === 'keel' && e.stable >= .4 - 1e-8) for (const p of s.players) if (p.ready) score(p)
  if (s.remaining > 1e-8) return start(s, e.wave + 1, random)
  if (s.id === 'crater' && e.broken >= 3) for (const p of s.players) if (p.score) score(p)
}

// Rotate the suggested jobs. They are hints only. Anyone can help a
// late opener or save a shot for the arm while a partner is in position.
export function saveShot(s, i) {
  const e = s.event
  if (e.cracked || e.failed || s.players[i].used || i >= s.humans) return false
  if (s.humans === 1) return e.wave % 2 === 0
  const count = s.humans < s.players.length ? 1 : 2
  const first = (e.first + e.wave * count) % s.humans
  return (i - first + s.humans) % s.humans >= count
}

export function cue(s, seat, shared) {
  const e = s.event
  function hint(i) {
    const p = s.players[i]
    if (p.missed) return 'Missed'
    if (s.id === 'crater') {
      if (e.failed) return 'Resealed'
      if (p.used) return p.scored ? 'Hit!' : 'Need one more'
      if (saveShot(s, i)) return 'Wait by arm'
      return (p.ready ? 'Fire! ' : 'Go to ') + (e.cracked ? 'arm +' + (p.opened ? 2 : 1) : 'vent')
    }
    if (s.id === 'spark') {
      if (p.partner < 0) return 'Rest'
      if (p.used) return 'Linked!'
      if (p.ready) return p.sender ? 'Pass!' : 'Catch!'
      return (p.sender ? 'Pass to ' : 'Meet ') + (p.partner + 1)
    }
    if (s.id === 'keel') {
      if (p.ready && e.level) return 'Hold!'
      return e.target > p.x ? 'Go right' : 'Go left'
    }
    if (e.done) return p.scored ? 'Caught!' : e.inside ? 'No corner' : 'Escaped'
    if (p.used) return e.inside ? 'Net closed' : 'Buoy set'
    if (e.progress < .4) return 'Spread out'
    return p.ready ? 'Stake!' : 'Enter ring'
  }
  return shared ? 'P1 ' + hint(0) + ' · P2 ' + hint(1) : hint(seat)
}
