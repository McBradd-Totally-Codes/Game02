import { random as seeded } from '../random.js'
import { replayPrivate } from './motion.js'

export const games = [
  {
    id: 'sipper', title: 'Sun Sippers', goal: 'Soak up the most sunlight!',
    rule: 'Tap to Rise or Hide. Slide past short gusts or duck before they reach you. A hit folds your sail for 1.5 seconds. Keep all your sun. Each tenth of a second fully open earns 1.',
    control: 'move', action: 'Rise', horizontal: true, unit: 'tenths', lane: false,
    color: 0xd78428, targets: [330, 285, 235, 200, 250, 300, 350, 400]
  },
  {
    id: 'drumfoot', title: 'Underfoot', goal: 'Stay on the crust until the horn!',
    rule: 'Steer inward off the drifting ramp. Follow the dust from the broken ring to the whole ring to read the burrower’s path. Dodge the ridge and stay away from the edge. Every survivor earns 5.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0xb15d37, targets: [10, 10, 5, 5, 10, 10, 10, 10]
  },
  {
    id: 'tessera', title: 'Mosaic Mender', goal: 'Fit all four carvings first!',
    rule: 'Aim and Seat a plug. Match the outline and both route ends. A miss spins the arms. Pick again after each try. First in 0.4 s blocks earns 6, later finishes 5. If short, earn 1 per fit.',
    control: 'move', action: 'Seat', unit: 'points', lane: false,
    color: 0x327fa3, targets: [18, 14, 10, 8, 10, 12, 14, 16]
  },
  {
    id: 'capstan', title: 'Capstan Climb', goal: 'Raise your bell first!',
    rule: 'Walk clockwise on the brass strip. Follow each bend for three turns. Too close to the shaft, the arm slips. Repeating an arc earns nothing. First in 0.4 s blocks earns 5, later finishes 4. No finish earns 0.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0x6e5bac, targets: [8, 5, 4, 4, 5, 5, 5, 5]
  }
]

const live = 792, horn = 840, tau = Math.PI * 2
const arrows = ['→', '↓', '←', '↑']
const axis = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0
const point = (r, a) => ({ x: Math.cos(a) * r, z: Math.sin(a) * r })
const norm = p => Math.hypot(p.x, p.z)
function bearing(x, z) {
  return Math.hypot(x, z) < .24 ? -1 : (Math.round(Math.atan2(z, x) * 4 / tau) + 4) % 4
}

export const role = () => ''
export const actionWave = () => 0

export function controlsFor(s, seat) {
  const p = s.players[seat]
  if (s.event.phase === 'reveal' || p.out) return { control: 'watch', action: '' }
  // Keep both verbs available for late corrections, even after a predicted hit or finish.
  if (s.id === 'sipper') return { control: 'move', action: p.rising ? 'Hide' : 'Rise' }
  if (s.id === 'tessera') return { control: 'move', action: 'Seat' }
  return { control: 'steer', action: '' }
}

// Publish only approaching gusts. The extra 48 ticks cover prediction lead.
// Retain earlier gusts so a correction sees precisely the same crossing.
function warn(e) {
  while (e.private.wind[0]?.start <= e.tick + 168) e.gusts.push(e.private.wind.shift())
}

export function gusts(s, p) {
  const visible = []
  for (const { dir, start, end } of s.event.gusts) {
    const age = p.tick - start
    if (age >= -120 && age <= end) visible.push({ dir, age, end, x: dir * (Math.max(0, age) / 15 - 5) })
  }
  return visible
}

function sip(e, p, x, action) {
  p.vx = 0
  if (p.stun) {
    p.stun--
    return
  }
  const at = p.x
  p.x = Math.max(-3.6, Math.min(3.6, p.x + x * .081))
  p.z = .065 * p.x * p.x
  p.vx = (p.x - at) * 60
  if (action && (p.lift === 0 || p.lift === 11)) p.rising = !p.rising
  p.lift = Math.max(0, Math.min(11, p.lift + (p.rising ? 1 : -1)))
  if (p.lift !== 11) return
  for (const g of gusts({ event: e }, p)) {
    if (g.age < 0 || Math.abs(g.x - p.x) > .6 + 1e-9) continue
    p.lift = 0
    p.rising = false
    p.stun = 90
    return
  }
  p.exposed++
}

// Only the two public footprints determine the heading. Choose a chord
// whose far end lies on the crust and trace it in the last 90 steps.
function path(trail) {
  const { old, last } = trail
  const x = last.x - old.x, z = last.z - old.z, len = Math.hypot(x, z)
  return { dx: x / len, dz: z / len }
}

export function ridge(s) {
  const t = s.event.trail
  if (t.age < 120) return null
  const { x, z } = t.last, { dx, dz } = path(t)
  const along = x * dx + z * dz
  const span = Math.sqrt(4.4 ** 2 - (x * dz - z * dx) ** 2) - along
  const dist = span * (t.age - 120) / 89
  return { x: x + dist * dx, z: z + dist * dz, dx, dz }
}

function cross(s, p, input, front) {
  if (p.out) return
  const x = axis(input.x), z = axis(input.z), speed = 4.3 / Math.max(1, Math.hypot(x, z))
  const drift = p.ramp ? .54 / Math.max(1, norm(p)) : 0
  p.vx = x * speed + p.x * drift
  p.vz = z * speed + p.z * drift
  p.x += p.vx / 60
  p.z += p.vz / 60
  if (p.vx || p.vz) p.angle = Math.atan2(p.vx, p.vz)
  if (norm(p) < 2.7) p.ramp = false
  if (norm(p) > 4.4) p.cause = 'Edge'
  else if (front && Math.hypot(p.x - front.x, p.z - front.z) <= 1.25) {
    p.cause = 'Ridge'
    s.event.reveal = { x: front.x, z: front.z, tick: s.event.tick }
  }
  if (p.cause) {
    p.out = s.event.tick
    p.vx = p.vz = 0
  }
}

// Four reliefs. For every outline, one impostor has only that outline,
// one has only the correct route and a third matches neither feature.
function reliefs(draw) {
  const shapes = [0, 1, 2, 3], wall = []
  let arm = Math.floor(draw() * 4)
  while (shapes.length) {
    const [shape] = shapes.splice(Math.floor(draw() * shapes.length), 1)
    const left = Math.floor(draw() * 2), right = Math.floor(draw() * 2)
    const other = (shape + 1 + Math.floor(draw() * 3)) % 4
    const third = (other + 1) % 4
    const arms = [
      draw() < .5 ? { shape, left: 1 - left, right } : { shape, left, right: 1 - right },
      { shape: other, left, right },
      { shape: third === shape ? (other + 2) % 4 : third, left: 1 - left, right: 1 - right }
    ]
    arms.splice(Math.floor(draw() * 3), 0, arms.pop())
    arms.splice(arm, 0, { shape, left, right })
    wall.push({ shape, left, right, arms })
    arm = (arm + 1 + Math.floor(draw() * 3)) % 4
  }
  return wall
}

export function carving(s, p) {
  const c = s.event.carvings[p.fitted - Number(p.seating > 0 || p.finish != null)]
  if (!p.shift) return c
  return { ...c, arms: [...c.arms.slice(-p.shift), ...c.arms.slice(0, -p.shift)] }
}
export const fits = (c, plug) => c.shape === plug.shape && c.left === plug.left && c.right === plug.right

function seatPlug(e, p, x, z, action) {
  const arm = bearing(x, z)
  // Keep the old plug on screen for the complete drop or recoil. A miss
  // turns the sample rack so blind cycling cannot sweep every socket.
  if (p.retry || p.seating) {
    if (p.retry && --p.retry === 0) p.shift = (p.shift + e.shifts[p.misses++]) % 4
    if (p.seating && --p.seating === 0) p.shift = 0
    p.held = arm
    return
  }
  if (arm !== -1 && arm !== p.held) {
    p.arm = arm
    p.angle = Math.PI / 2 - arm * tau / 4
  }
  p.held = arm
  if (!action || p.arm === -1) return
  const c = carving({ event: e }, p)
  p.lastArm = p.arm
  p.arm = -1
  p.seatedAt = p.tick
  p.badFit = !fits(c, c.arms[p.lastArm])
  if (p.badFit) p.retry = 33
  else if (++p.fitted === 4) p.finish = p.tick
  else p.seating = 24
}

// Resolve a walk into radial and tangential travel. The collar guides a
// cardinal key around a bend, then waits for the next direction. A stick
// pointed straight across the shaft can only walk to the inner wall.
function wind(p, x, z) {
  const r = norm(p), dx = p.x / r, dz = p.z / r
  const length = Math.hypot(x, z), speed = Math.min(1, length)
  const dir = x * z === 0 && speed ? bearing(x, z) : -1
  let tangent = (z * dx - x * dz) / Math.max(1, length)
  let radial = (x * dx + z * dz) / Math.max(1, length)
  if (dir === -1 || p.bend !== dir) p.bend = -1
  if (p.slip && dir !== -1 && radial > speed * .68 && p.bend === -1) {
    radial = speed
    tangent = 0
  } else if (dir !== -1 && Math.abs(tangent) >= speed * .52) {
    p.bend = dir
    tangent = Math.sign(tangent) * speed
    radial = 0
  } else if (p.bend !== -1) tangent = radial = 0
  else if (Math.abs(radial) < speed * .12) {
    tangent = Math.sign(tangent) * speed
    radial = 0
  }
  const radius = Math.max(1.25, Math.min(3.7, r + radial * .0875))
  // Unwrapped angle carries across the seam. Slip still consumes new arc.
  p.turn += tangent * .0875 / ((r + radius) / 2)
  p.slip = radius < 2.2
  if (p.turn > p.peak) {
    if (!p.slip) p.wound += p.turn - p.peak
    p.peak = p.turn
  }
  const next = point(radius, p.turn)
  p.vx = (next.x - p.x) * 60
  p.vz = (next.z - p.z) * 60
  if (p.vx || p.vz) p.angle = Math.atan2(p.vx, p.vz)
  Object.assign(p, next)
  if (p.wound >= 3 * tau - 1e-9) {
    p.wound = 3 * tau
    p.finish = p.tick
    p.vx = p.vz = 0
  }
}

export function advancePrivate(id, e, p, input, tick) {
  p.tick = tick
  if (p.finish) return
  const x = axis(input.x), z = axis(input.z)
  const action = input.action && !input.alt && (input.wave === undefined || input.wave === 0)
  if (id === 'sipper') sip(e, p, x, action)
  if (id === 'tessera') seatPlug(e, p, x, z, action)
  if (id === 'capstan') wind(p, x, z)
}

// Bots make their choices from the same visible wind, footprints and plugs.
// The private schedule holds reaction delays and mistakes, never solutions.
function botInput(s, p, i) {
  const e = s.event, bot = e.private.bots[i]
  if (p.finish || p.out || e.tick < bot.delay) return {}
  if (s.id === 'sipper') {
    const danger = gusts(s, p).some(g => {
      const ahead = (p.x - g.x) * g.dir
      return ahead >= -.6 - bot.delay / 26 && ahead <= .55 + bot.delay / 37
    })
    return { action: !p.stun && p.rising === danger }
  }
  if (s.id === 'tessera') {
    if (p.seating || p.retry) return {}
    const c = carving(s, p), plan = bot.turns[p.fitted]
    const second = p.seatedAt > 0 && p.badFit
    const duration = second ? 69 + 25 * plan.pace : bot.study + 30 * plan.pace
    if (e.tick - p.seatedAt < duration - 23) return {}
    const index = c.arms.findIndex(a => !second && plan.error < .27
      ? a.shape === c.shape && !fits(c, a) : fits(c, a))
    return { ...point(1, index * tau / 4), action: e.tick - p.seatedAt >= duration }
  }
  if (s.id === 'capstan') {
    const plan = bot.turns[Math.floor(e.tick / 99)]
    const r = norm(p), target = plan.error < .13 ? 2.12 : 2.32 + plan.pace * .31
    const correction = Math.max(-.45, Math.min(.45, (target - r) * 2.6))
    return point(.8 + .14 * plan.pace, p.turn + tau / 4 - correction)
  }
  const t = e.trail, plan = bot.turns[e.wave]
  if (t.age < bot.delay) return {}
  const { dx, dz } = path(t)
  const side = (plan.error < .15 ? .6 : 2.05) * bot.side
  const along = i < 3 ? -.8 : .8
  const x = -dz * side + dx * along - p.x, z = dx * side + dz * along - p.z
  const n = Math.max(1, Math.hypot(x, z))
  return { x: x / n, z: z / n }
}

export function setup(s, random = seeded) {
  const draw = () => random(s)
  const e = s.event = { tick: 0, time: 0, phase: 'live', wave: 0, first: null, private: { bots: [] } }
  s.radius = 5.45
  if (s.id === 'sipper') {
    e.gusts = []
    const side = draw() < .5 ? -1 : 1
    const directions = [side, draw() < .5 ? -1 : 1, -side, side, -side]
    e.private.wind = [120, 268, 413, 556, 704].map((base, i) => ({
      start: i ? base + Math.floor(draw() * 37) - 18 : base,
      dir: directions[i], end: i === 1 || i === 4 ? 149 : 105
    }))
    warn(e)
  }
  if (s.id === 'tessera') {
    e.carvings = reliefs(draw)
    e.shifts = Array.from({ length: Math.ceil(live / 33) }, () => 1 + Math.floor(draw() * 3))
  }
  if (s.id === 'drumfoot') {
    const first = draw() * tau
    e.private.trails = Array.from({ length: 4 }, (_, i) => {
      const a = first + i * tau * .37 + .52 * draw()
      return { old: point(4.28, a), last: point(3, a + (draw() - .5) * .15), age: 0 }
    })
    e.trail = e.private.trails.shift()
    e.reveal = null
  }
  s.players.forEach((p, i) => {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, stun: 0, cooldown: 0,
      shield: 0, tick: 0, finish: null, score: 0, out: null })
    if (s.id === 'sipper') Object.assign(p, { lift: 0, rising: false, exposed: 0 })
    if (s.id === 'tessera') Object.assign(p, { fitted: 0, arm: -1, held: -1, retry: 0,
      lastArm: -1, seatedAt: 0, badFit: false, misses: 0, shift: 0, seating: 0 })
    if (s.id === 'capstan') Object.assign(p, { x: 2.5, turn: 0, wound: 0, peak: 0, slip: false, bend: -1 })
    if (s.id === 'drumfoot') Object.assign(p, point(3.45, tau * i / s.players.length + tau / 4),
      { cause: '', ramp: true, angle: Math.PI - tau * i / s.players.length })
    if (i >= s.humans) e.private.bots[i] = {
      delay: 14 + Math.floor(draw() * 21), side: i % 2 ? 1 : -1, study: 64 + 26 * draw(),
      turns: Array.from({ length: 9 }, () => ({ pace: draw(), error: draw() }))
    }
  })
}

function settle(s) {
  const e = s.event
  e.phase = 'reveal'
  delete e.private
  for (const p of s.players) if (p.finish) {
    const band = Math.floor(p.finish / 24)
    if (e.first == null || band < e.first) e.first = band
  }
  for (const p of s.players) {
    const first = p.finish && Math.floor(p.finish / 24) === e.first
    if (s.id === 'sipper') p.score = Math.floor(p.exposed / 6)
    if (s.id === 'drumfoot') p.score = p.out ? 0 : 5
    if (s.id === 'tessera') p.score = p.finish ? (first ? 6 : 5) : Math.min(3, p.fitted)
    if (s.id === 'capstan') p.score = p.finish ? (first ? 5 : 4) : 0
  }
}

export function step(s, inputs) {
  const e = s.event
  if (e.tick >= horn) return
  e.time = ++e.tick / 60
  if (s.id === 'drumfoot') {
    if (e.tick > 1 && e.tick % 210 === 1) {
      e.trail = e.private.trails.shift()
      e.wave++
    }
    e.trail.age = (e.tick - 1) % 210
    const front = ridge(s)
    s.players.forEach((p, i) => {
      p.tick = e.tick
      cross(s, p, i < s.humans ? inputs[i] || {} : botInput(s, p, i), front)
    })
  } else {
    if (s.id === 'sipper') warn(e)
    if (e.tick >= live) e.phase = 'transit'
    s.players.forEach((p, i) => {
      if (i < s.humans) {
        replayPrivate(s.id, e, p, i, inputs[i], advancePrivate)
      } else if (e.tick <= live) {
        advancePrivate(s.id, e, p, botInput(s, p, i), e.tick)
      }
    })
  }
  if (e.tick === horn) settle(s)
}

function hint(s, p) {
  if (s.id === 'sipper') {
    const sun = (Math.floor(p.exposed / 6) / 10).toFixed(1) + 's'
    if (p.tick >= live) return sun
    if (p.stun) return 'Hit · ' + sun
    const wind = gusts(s, p)
    if (!p.rising) {
      const danger = wind.some(g => g.age + 11 <= g.end && (p.x - g.x) * g.dir >= -.6 &&
        (p.x - g.x) * g.dir < 1.9 && g.age > -10)
      return (danger ? 'Wait ' : 'Rise ') + sun
    }
    const next = wind.find(g => (p.x - g.x) * g.dir >= -.6)
    if (!next) return 'Soak ' + sun
    if (next.end === 105) {
      const safe = p.x * next.dir > 2.6 || wind.some(g => g.age >= 0 && g !== next && Math.abs(g.x - p.x) < 2.5)
      return (safe ? 'Soak ' : next.dir > 0 ? 'Slide → ' : 'Slide ← ') + sun
    }
    return (next.age > -10 && Math.abs(p.x - next.x) < 2.2 ? 'Hide! ' : 'Gust ') + sun
  }
  if (s.id === 'drumfoot') return p.cause || (p.ramp ? 'Steer inward' : p.tick === horn ? 'Safe!' :
    s.event.trail.age >= 120 ? 'Dodge!' : 'Read rings')
  if (s.id === 'tessera') {
    if (p.finish) return 'Map lit!'
    if (s.event.phase === 'reveal' && s.event.first == null) return 'Most fitted'
    return (p.retry ? 'Retry' : p.seating ? 'Fit!' : p.arm === -1 ? 'Aim' : 'Seat ' + arrows[p.arm]) + ' ' + p.fitted + '/4'
  }
  if (p.finish) return 'Bell up!'
  const percent = Math.floor(p.wound / (3 * tau) * 100) + '%'
  if (p.tick >= live) return percent
  const a = p.turn + (p.slip ? 0 : tau / 4)
  return (p.slip ? 'Out ' : 'Walk ') + arrows[bearing(Math.cos(a), Math.sin(a))] + ' ' + percent
}

export function cue(s, seat, shared) {
  return shared ? 'P1 ' + hint(s, s.players[0]) + ' · P2 ' + hint(s, s.players[1]) : hint(s, s.players[seat])
}
