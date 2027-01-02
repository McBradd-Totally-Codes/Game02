import { operator, random, swapOperator } from './fair.js'

const tau = 2 * Math.PI
const epsilon = 1e-9
const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
const axis = v => Number.isFinite(v) ? clamp(v, -1, 1) + 0 : 0
const point = ({ x, z }) => ({ x, z })
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const along = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
const base = () => ({ score: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, out: 0,
  stun: 0, cooldown: 0, shield: 0, strike: -99, miss: -99, attempt: 0, awake: false })

function steer({ x, z }) {
  x = axis(x)
  z = axis(z)
  const d = Math.max(1, Math.hypot(x, z))
  return { x: x / d, z: z / d }
}

function heading(p, input) {
  const x = axis(input.tapX ?? input.x), z = axis(input.tapZ ?? input.z)
  return x || z ? Math.atan2(x, z) : p.angle
}

function walk(p, input) {
  const d = steer(input)
  if (d.x || d.z) {
    p.awake = true
    p.angle = Math.atan2(d.x, d.z)
  }
  return d
}

function spend(p, input, tick, interval) {
  if (!input.action || p.cooldown || (input.wave !== undefined && input.wave !== p.attempt)) return false
  p.awake = true
  p.attempt++
  p.strike = tick
  p.cooldown = interval
  return true
}

function limit(p, r) {
  const d = Math.hypot(p.x, p.z)
  if (d > r) {
    p.x *= r / d
    p.z *= r / d
  }
}

// Intersect two swept discs. A grazing contact counts even if neither
// endpoint lies in the other disc. Return a fraction of this host step.
function contact(a, b, c, d, r) {
  const x = a.x - c.x, z = a.z - c.z
  const vx = b.x - d.x - x, vz = b.z - d.z - z
  const gap = x * x + z * z - r * r
  if (gap <= epsilon) return 0
  const dot = x * vx + z * vz
  const disc = dot * dot - gap * (vx * vx + vz * vz)
  if (dot >= 0 || disc < -1e-12) return Infinity
  const t = gap / (Math.sqrt(Math.max(0, disc)) - dot)
  return t > 1 + epsilon ? Infinity : Math.min(1, t)
}

export const games = [
  {
    id: 'canopy', title: 'Sag Circus', goal: 'Dodge the weights and stay on the canopy!',
    rule: 'Move or hop by the first impact. Run uphill out of each shadow. Tap at “Hop now” to clear the ripple. Keep steering while “Hop set” shows. Direct hits and crossing the rim still knock you out. Survive alone or to the end for 5.',
    control: 'move', action: 'Hop', unit: 'points', lane: false,
    color: 0xa74a65, targets: [10, 10, 10, 10, 10, 15, 15, 15]
  },
  {
    id: 'turncoat', title: 'Turncoat', goal: 'Catch the most rosettes!',
    rule: 'Your sleeves bend every move a quarter turn. Follow the arrow to see where up takes you. The next curl appears on the bunting. Intercept each flower for one point. Pilots arriving together share the catch.',
    control: 'steer', action: '', unit: 'rosettes', lane: false,
    color: 0x277370, targets: [5, 5, 5, 5, 6, 6, 6, 6]
  },
  {
    id: 'cameo', title: 'Cameo', goal: 'Take center stage and face the hoop!',
    rule: 'Only the final pose counts. Use Fan to shove rivals after the pleat opens. Stand on the dais for 1 to 4 points, highest in the middle. Face down toward the hoop for one more. Off the dais earns zero.',
    control: 'move', action: 'Fan', unit: 'points', lane: false,
    color: 0xb56026, targets: [11, 10, 9, 8, 10, 12, 14, 16]
  },
  {
    id: 'silkrun', title: 'Silk Run', goal: 'Carry the sash through the gate or catch its bearer!',
    rule: 'Courier, steer past the partitions with two speed bursts. Guards, aim ahead and tap Snare to lunge after a short delay. A catch beats a tied crossing. Guards also win at timeout. Move a body width or try a lunge to help defend. Each active winner earns 5.',
    control: 'move', action: 'Burst', jobs: ['Courier', 'Guard'], unit: 'points', lane: false,
    color: 0x6757b0, targets: [5, 5, 5, 5, 5, 5, 5, 5]
  }
]

export const silk = { gate: -4.6, start: 4.6, burst: 36, windup: 24, lunge: 24,
  recovery: 84, reach: 1.5, tag: .52, body: .26, speed: .0195 }
export const laneCenter = (e, z) => e.bend * Math.sin(Math.PI * z / silk.start)

function resetSilk(s) {
  const { players, event: e } = s
  e.end = 0
  e.outcome = ''
  e.private.bots = []
  let rank = 0
  players.forEach((p, i) => {
    const courier = i === e.solo
    const z = courier ? silk.start : [2.25, .6, -2.55, -.6, 3.05, -2.05, -2.95][rank]
    const side = ((rank % 2) * 2 - 1) * e.side
    const x = laneCenter(e, z) + (courier ? 0 : side * (e.half * .6))
    Object.assign(p, base(), { x, z, startX: x, startZ: z, angle: courier ? Math.PI : 0,
      bursts: courier ? 2 : 0, burst: 0, windup: 0, lunge: 0, lane: courier ? 0 : side })
    if (!courier) rank++
  })
}

export const swapJobs = s => swapOperator(s, 'silkrun', resetSilk)

// A pilot occupies a square footprint at each partition. Keep the instant
// of first contact so a stopped lunge cannot cut across a corner or tag
// through it. Walking pilots can slide along the unobstructed axis.
function wallHit(p, vx, vz, w) {
  const x = w.half + silk.body, z = w.depth + silk.body
  const dx = p.x - w.x, dz = p.z - w.z
  if (Math.abs(vx) < epsilon && Math.abs(dx) >= x - epsilon ||
      Math.abs(vz) < epsilon && Math.abs(dz) >= z - epsilon) return null
  const tx = Math.abs(vx) < epsilon ? -Infinity : (-Math.sign(vx) * x - dx) / vx
  const tz = Math.abs(vz) < epsilon ? -Infinity : (-Math.sign(vz) * z - dz) / vz
  const leaveX = Math.abs(vx) < epsilon ? Infinity : (Math.sign(vx) * x - dx) / vx
  const leaveZ = Math.abs(vz) < epsilon ? Infinity : (Math.sign(vz) * z - dz) / vz
  const t = Math.max(tx, tz)
  return t >= -epsilon && t < Math.min(leaveX, leaveZ, 1) - epsilon
    ? { t: Math.max(0, t), stopX: tx > tz } : null
}

function silkPath(e, p, courier, lunging) {
  const from = point(p)
  const min = courier ? -Infinity : silk.gate + (lunging ? 0 : silk.reach)
  const top = Math.min(p.z, min)
  const z = clamp(p.z + p.vz, top, silk.start)
  const mid = laneCenter(e, z), width = e.half - silk.body
  const x = clamp(p.x + p.vx, mid - width, mid + width)
  const path = [{ ...from, t: 0 }]
  let to = { x, z, t: 1 }
  for (const w of e.walls) {
    const hit = wallHit(p, x - p.x, z - p.z, w)
    if (!hit) continue
    const corner = along(from, to, hit.t)
    if (hit.t > 0) path.push({ ...corner, t: hit.t })
    if (lunging || hit.stopX) to.x = corner.x
    if (lunging || !hit.stopX) to.z = corner.z
    break
  }
  path.push(to)
  return path
}

function at(path, t) {
  const a = path.length > 2 && t > path[1].t ? 1 : 0
  const start = path[a], end = path[a + 1]
  return along(start, end, (t - start.t) / (end.t - start.t))
}

function snareTime(a, b) {
  const stops = [a[1].t, b[1].t, 1].sort((x, y) => x - y)
  let start = 0
  for (const end of stops) {
    if (start === end) continue
    const t = contact(at(a, start), at(a, end), at(b, start), at(b, end), silk.tag)
    if (t <= 1) return start + t * (end - start)
    start = end
  }
  return Infinity
}

function courierStep(p, input, tick) {
  const d = walk(p, input)
  if (p.bursts && spend(p, input, tick, 90)) {
    p.bursts--
    p.burst = silk.burst
  }
  const speed = silk.speed * (p.burst ? 2.45 : 1)
  p.vx = d.x * speed
  p.vz = d.z * speed
  if (p.burst) p.burst--
}

function guardStep(p, input, tick) {
  if (!p.stun && !p.windup && !p.lunge && spend(p, input, tick, silk.windup + silk.lunge + silk.recovery)) {
    p.angle = heading(p, input)
    p.windup = silk.windup
  }
  p.vx = p.vz = 0
  if (p.stun) p.stun--
  else if (p.windup) {
    if (!--p.windup) p.lunge = silk.lunge
  } else if (p.lunge) {
    p.vx = Math.sin(p.angle) * silk.reach / silk.lunge
    p.vz = Math.cos(p.angle) * silk.reach / silk.lunge
    if (!--p.lunge) {
      p.stun = silk.recovery
      p.miss = tick
    }
    return true
  } else {
    const d = steer(input)
    if (d.x || d.z) p.angle = Math.atan2(d.x, d.z)
    p.vx = d.x * .022
    p.vz = d.z * .022
  }
  return false
}

function runSilk({ players, event: e }, inputs) {
  const active = []
  const paths = players.map((p, i) => {
    const courier = i === e.solo
    // A missed lunge can finish beyond the rail. Withdraw the guard during
    // recovery so the next windup always starts in the defending zone.
    if (courier) courierStep(p, inputs[i], e.tick)
    else {
      active[i] = guardStep(p, inputs[i], e.tick)
      if (!active[i] && p.z < silk.gate + silk.reach) {
        p.vz = Math.min(.04, silk.gate + silk.reach - p.z)
      }
    }
    return silkPath(e, p, courier, active[i])
  })
  const route = paths[e.solo]
  const gate = route.at(-1).z <= silk.gate + epsilon
    ? clamp((route[0].z - silk.gate) / (route[0].z - route.at(-1).z || 1), 0, 1) : Infinity
  const catches = paths.map((path, i) => active[i] ? snareTime(route, path) : Infinity)
  const tag = Math.min(...catches)
  const t = Math.min(1, gate, tag)
  players.forEach((p, i) => {
    const pos = at(paths[i], t)
    p.vx = pos.x - p.x
    p.vz = pos.z - p.z
    Object.assign(p, pos)
    if (Math.hypot(p.x - p.startX, p.z - p.startZ) + epsilon >= 2 * silk.body) p.awake = true
    if (catches[i] <= t + epsilon) p.miss = -99
  })
  if (tag <= 1 && tag <= gate + epsilon) e.outcome = 'tag'
  else if (gate <= 1) e.outcome = 'gate'
  else if (e.tick === 840) e.outcome = 'time'
  if (e.outcome) e.end = e.tick
}

export function snareEnd(e, p) {
  const tip = { ...point(p), vx: Math.sin(p.angle) * silk.reach / silk.lunge,
    vz: Math.cos(p.angle) * silk.reach / silk.lunge }
  for (let n = p.lunge || silk.lunge; n; n--) Object.assign(tip, point(silkPath(e, tip, false, true).at(-1)))
  return point(tip)
}

// Sag Circus. Evaluate the same pinned fabric under the feet, under the
// weight and on every seam. The travelling ring follows the local dent.
export const canopy = { apothem: 4.3, hit: .87, shock: 4.4, hop: 54, warning: 135, cue: 78 }
const extent = (x, z) => Math.max(Math.abs(x), Math.abs(z), (Math.abs(x) + Math.abs(z)) / Math.SQRT2)

export function canopyHeight(e, x, z) {
  const tick = e.end || e.tick
  let y = -.2
  for (const w of e.weights) {
    const age = tick - w.at
    if (age < -48 || age > 115) continue
    const d = Math.hypot(x - w.x, z - w.z)
    const dent = age < 0 ? ((age + 48) / 48) ** 2 : Math.max(0, 1 - age / 60) ** 2
    const crest = age < 0 ? 0 : Math.sin(Math.PI * age / 115) * Math.exp(-((d - age * .062) ** 2) / .33)
    y += -.94 * dent * Math.exp(-d * d / 4.4) + .36 * crest
  }
  return y * clamp((canopy.apothem - extent(x, z)) / .95, 0, 1) + 0
}

export function weightHeight(e, w) {
  const age = (e.end || e.tick) - w.at
  return canopyHeight(e, w.x, w.z) + (age < 0 ? 4.8 * (1 - (1 + age / canopy.warning) ** 4)
    : 4.8 * Math.min(1, age / 55))
}

function slope(e, p) {
  const h = .025, y = canopyHeight
  return {
    x: (y(e, p.x + h, p.z) - y(e, p.x - h, p.z)) / (2 * h),
    z: (y(e, p.x, p.z + h) - y(e, p.x, p.z - h)) / (2 * h)
  }
}

function targetWeight(e, players, rng) {
  const eligible = players.filter(p => !p.out)
  if (!eligible.length) return
  const p = eligible[Math.floor(rng(e.private) * eligible.length)]
  const target = { x: p.x + .85 * (rng(e.private) - .5), z: p.z + .85 * (rng(e.private) - .5) }
  limit(target, 3.2)
  e.weights.push({ ...target, at: e.tick + canopy.warning })
}

function bounce({ players, event: e }, inputs, rng) {
  if (e.tick >= 30 && (e.tick - 30) % 150 === 0 && e.tick <= 630) targetWeight(e, players, rng)
  const next = e.weights.find(w => w.at >= e.tick)
  const impact = next?.at === e.tick
  // A press on displayed tick u first acts at u + 1. From the cue onward,
  // reserve the hop immediately but center its arc on the shock. Later
  // arrivals launch immediately. Steering and rim checks never pause.
  const takeoff = next && next.at - e.tick < canopy.cue
    ? Math.max(e.tick, next.at - canopy.hop / 2) : e.tick
  players.forEach((p, i) => {
    if (p.out) return
    if (p.hop) p.hop--
    if (!p.hop && !p.stun) spend(p, inputs[i], takeoff, 84 + takeoff - e.tick)
    if (p.strike === e.tick) p.hop = canopy.hop
    const d = p.stun ? { x: 0, z: 0 } : walk(p, inputs[i])
    const g = slope(e, p)
    const pull = p.hop ? 0 : .024 / (1 + g.x * g.x + g.z * g.z)
    const grip = p.stun ? .024 : p.hop ? .06 : .12
    p.vx += (.057 * d.x - p.vx) * grip - pull * g.x
    p.vz += (.057 * d.z - p.vz) * grip - pull * g.z
    p.x += p.vx
    p.z += p.vz
    if (p.stun) p.stun--
    const air = p.hop ? 1.24 * Math.sin(Math.PI * p.hop / (canopy.hop + 1)) : 0
    p.y = canopyHeight(e, p.x, p.z) + air
    const hit = next && distance(p, next) <= canopy.hit + epsilon &&
      (impact || weightHeight(e, next) <= p.y + .88)
    if (hit || extent(p.x, p.z) > canopy.apothem + epsilon || (e.tick === 165 && !p.awake)) {
      p.out = p.miss = e.tick
      p.cause = hit ? 'hit' : p.awake ? 'rim' : 'idle'
    } else if (impact && !p.hop) {
      const d = distance(p, next)
      const push = .04 + .12 * Math.max(0, 1 - d / canopy.shock)
      p.stun = 24
      p.vx += push * (p.x - next.x) / d
      p.vz += push * (p.z - next.z) / d
      p.miss = e.tick
    }
  })
  const alive = players.filter(p => !p.out)
  if (!alive.length || alive.length === 1 && alive[0].awake || e.tick === 840) e.end = e.tick
}

// Turncoat keeps both camera and court fixed. Only the direction of
// the sleeve changes. The next public route can be read during the lull.
export const turncoat = { radius: 4.5, pickup: .57, speed: .087, vertices: [
  { x: 0, z: -4.5 }, { x: 4.5, z: .55 }, { x: 0, z: 4.15 }, { x: -4.5, z: .55 }
] }
export const rotate = (x, z, turn) => ({ x: -turn * z + 0, z: turn * x + 0 })

function court(p) {
  const k = Math.abs(p.x) / turncoat.radius + (p.z < .55 ? (.55 - p.z) / 5.05 : (p.z - .55) / 3.6)
  if (k > 1) {
    p.x /= k
    p.z = .55 + (p.z - .55) / k
  }
}

function rosette(at, e, rng) {
  const a = tau * rng(e.private)
  const side = rng(e.private) * 2 - 1
  const spot = d => ({ x: d * Math.cos(a) - side * Math.sin(a), z: d * Math.sin(a) + side * Math.cos(a) })
  const from = spot(-2.28), to = spot(2.28)
  return { ...from, at, until: at + 104, from, to, vx: (to.x - from.x) / 104,
    vz: (to.z - from.z) / 104, taken: 0 }
}

function chase({ players, event: e }, inputs, rng) {
  if (e.tick > e.prize.until) {
    e.prize = e.next
    e.next = e.prize.until === 840 ? null : rosette(e.prize.until + 1, e, rng)
  }
  if (e.tick % 210 === 0 && e.tick < 840) {
    e.turn *= -1
    e.nextTurn = 0
  }
  if (e.tick % 210 === 90 && e.tick < 630) e.nextTurn = -e.turn
  const prize = e.prize
  const old = point(prize)
  if (!prize.taken) Object.assign(prize, along(prize.from, prize.to, (e.tick - prize.at) / 104))
  const caught = []
  players.forEach((p, i) => {
    const input = steer(inputs[i]), before = point(p)
    p.inputX = input.x
    p.inputZ = input.z
    const d = rotate(input.x, input.z, e.turn)
    if (d.x || d.z) p.angle = Math.atan2(d.x, d.z)
    p.x += p.vx += (turncoat.speed * d.x - p.vx) * .36
    p.z += p.vz += (turncoat.speed * d.z - p.vz) * .36
    court(p)
    p.vx = p.x - before.x
    p.vz = p.z - before.z
    if ((d.x || d.z) && Math.hypot(p.x - p.startX, p.z - p.startZ) >= .1) p.awake = true
    if (p.awake && !prize.taken && contact(before, p, old, prize, turncoat.pickup) <= 1) caught.push(p)
  })
  for (const p of caught) {
    p.catches++
    p.strike = prize.taken = e.tick
  }
}

// Cameo. The dais settles before the last three seconds. Fan direction
// locks at the tap, even if the pilot turns to face the hoop during opening.
export const cameo = { radius: 4.5, bands: [.6, 1.2, 1.8, 2.4], facing: Math.PI / 4,
  fan: 1.9, arc: Math.PI * .4, windup: 24, body: .33, shove: .96 }

export function daisAt(e, tick) {
  const u = Math.max(0, 1 - tick / 660), a = 2.7 * Math.PI * u
  return { x: e.target.x + u * 1.15 * Math.sin(a), z: e.target.z + u * 1.15 * Math.cos(a) }
}

function measure(e, p) {
  const d = distance(p, e.dais)
  const band = p.awake ? cameo.bands.filter(r => d <= r + 1e-12).length : 0
  const facing = !!band && Math.cos(p.angle) >= Math.cos(cameo.facing) - 1e-12
  return { band, facing }
}

export function cameoScore(e, p) {
  const { band, facing } = measure(e, p)
  return band + Number(facing)
}

function portrait({ players, event: e }, inputs) {
  e.dais = daisAt(e, e.tick)
  const opened = []
  const forces = players.map((p, i) => {
    const input = inputs[i]
    if (spend(p, input, e.tick, 90)) {
      p.fanAngle = heading(p, input)
      p.windup = cameo.windup
    } else if (p.windup && !--p.windup) opened.push(p)
    const d = walk(p, input)
    p.vx = d.x * .059
    p.vz = d.z * .059
    return { x: 0, z: 0, fx: 0, fz: 0 }
  })
  // Contacts and all fans see the same pre-movement pose.
  for (let i = 0; i < players.length; i++) {
    const p = players[i], shove = forces[i]
    for (let j = 0; j < i; j++) {
      const q = players[j], d = distance(p, q)
      if (d >= 2 * cameo.body) continue
      const push = .24 * (2 * cameo.body - d)
      // If foot centers coincide, separate along the pilots' original
      // bearings. Choosing a direction by loop order would favor one seat.
      const dx = d ? p.x - q.x : p.startX - q.startX
      const dz = d ? p.z - q.z : p.startZ - q.startZ
      const scale = push / (d || Math.hypot(dx, dz) || 1)
      const x = dx * scale, z = dz * scale
      shove.x += x
      shove.z += z
      forces[j].x -= x
      forces[j].z -= z
    }
    for (const q of opened) {
      if (p === q) continue
      const d = distance(p, q)
      const x = Math.sin(q.fanAngle), z = Math.cos(q.fanAngle)
      if (d > cameo.fan || x * (p.x - q.x) + z * (p.z - q.z) < d * Math.cos(cameo.arc)) continue
      shove.fx += x * cameo.shove
      shove.fz += z * cameo.shove
    }
  }
  players.forEach((p, i) => {
    const f = forces[i], d = Math.hypot(f.fx, f.fz)
    const scale = (p.shield ? .25 : 1) * cameo.shove / Math.max(cameo.shove, d)
    if (p.shield) p.shield--
    if (d > epsilon) {
      p.miss = e.tick
      p.shield = 30
    }
    p.x += p.vx += f.x + f.fx * scale
    p.z += p.vz += f.z + f.fz * scale
    limit(p, cameo.radius)
    Object.assign(p, measure(e, p))
  })
}

export function setup(s, rng = random) {
  const n = s.players.length
  s.radius = 5
  const e = s.event = { tick: 0, time: 0, phase: 'live', wave: 0, end: 0,
    private: { seed: Math.floor(rng(s) * 4294967296), bots: [],
      seeds: s.players.map(() => Math.floor(rng(s) * 4294967296)) } }
  if (s.id === 'silkrun') {
    operator(s, rng)
    e.side = rng(s) < .5 ? 1 : -1
    e.half = 2.75 + Math.max(0, n - 4) * .3
    e.bend = .57 * e.side
    e.walls = [1.45, -1.45].map(z => ({
      x: laneCenter(e, z), z, half: .84 + .12 * (n - 4), depth: .16
    }))
    resetSilk(s)
    return
  }
  if (s.id === 'canopy') e.weights = []
  if (s.id === 'turncoat') {
    e.turn = rng(s) < .5 ? 1 : -1
    e.nextTurn = 0
    e.prize = rosette(1, e, rng)
    e.next = rosette(106, e, rng)
  }
  if (s.id === 'cameo') {
    const a = rng(s) * tau
    e.target = { x: .82 * Math.cos(a), z: .82 * Math.sin(a) }
    e.dais = daisAt(e, 0)
  }
  s.players.forEach((p, i) => {
    const a = tau * i / n, r = s.id === 'cameo' ? 3.35 : 2.55
    const x = r * Math.sin(a), z = r * Math.cos(a)
    Object.assign(p, base(), { x, z, angle: Math.atan2(-x, -z) })
    if (s.id === 'canopy') Object.assign(p, { hop: 0, y: canopyHeight(e, x, z), cause: '' })
    if (s.id === 'turncoat') Object.assign(p, { startX: x, startZ: z, catches: 0, inputX: 0, inputZ: 0 })
    if (s.id === 'cameo') Object.assign(p, { startX: x, startZ: z, windup: 0, fanAngle: p.angle, band: 0, facing: false })
  })
}

function aim(p, x, z, brake = .55) {
  const d = Math.max(brake, Math.hypot(x - p.x, z - p.z))
  return { x: (x - p.x) / d, z: (z - p.z) / d }
}

function silkBot(e, players, p, i, roll) {
  const runner = players[e.solo]
  if (i !== e.solo) {
    if (p.stun || p.windup || p.lunge) return {}
    const dx = runner.x - p.x, dz = runner.z - p.z
    const lead = 25 + roll() * 38
    const line = runner.x + runner.vx * lead + (roll() - .5) * 2
    const reach = Math.hypot(line - p.x, runner.z + runner.vz * lead - p.z)
    // Cover the approach, leaving a runner who slips past to the next
    // guard. Keep the team's rate of lunges steady on a wider field.
    const commit = .07 * 3 / (players.length - 1)
    if (dz > 0 && Math.hypot(dx, dz) < 2.65 && reach < 2.25 && roll() < commit) {
      return { ...aim(p, line, runner.z + runner.vz * lead), action: true }
    }
    // Give the other defenders room to cover their own arch.
    const home = laneCenter(e, p.startZ) + p.lane * e.half * .58
    const track = p.lane * dx > -1.35 && dz < 2.1
    return aim(p, track ? line : home, track ? runner.z - 1.45 : p.startZ, .92)
  }
  const wall = e.walls.find(w => w.z - w.depth - silk.body <= p.z)
  // Pick either entrance, then inspect the next passage just once after
  // clearing the first wall. A recovering guard leaves an opening.
  const plan = e.private.bots[i]
  plan.lane ??= roll() < .5 ? -1 : 1
  const gap = wall ? wall.half + silk.body + .4 : 1.28
  if (wall === e.walls[1] && !plan.committed) {
    plan.committed = true
    const guarded = players.some(g => g !== p && !g.stun && g.z < p.z &&
      Math.abs(g.x - wall.x - plan.lane * gap) < 1.4)
    if (guarded && roll() < .72) plan.lane *= -1
  }
  let x = (wall?.x ?? laneCenter(e, p.z - .5)) + plan.lane * gap
  let action = false
  for (const g of players) {
    if (g === p || g.stun || distance(p, g) > 1.65 || g.z > p.z + .35) continue
    const crossing = g.windup || g.lunge
    const face = Math.sin(g.angle)
    if (!wall || wall.z < p.z - 1) x += crossing ? -.7 * face : Math.sign(p.x - g.x) * .34
    if (roll() < (crossing ? .76 : .22)) action = true
  }
  const blocked = wall && Math.abs(p.x - wall.x) < wall.half + silk.body + .12 && p.z - wall.z < .75
  return { ...aim(p, x + .24 * (roll() - .5), p.z - (blocked ? .05 : .79)), action }
}

function decide({ id, players, event: e }, p, i, roll) {
  if (id === 'silkrun') return silkBot(e, players, p, i, roll)
  if (id === 'canopy') {
    const w = e.weights.find(w => w.at >= e.tick)
    const g = slope(e, p)
    const scale = w && distance(w, p) < 2.25 ? 1.4 : 0
    const x = w ? (p.x - w.x) * scale : 0
    const z = w ? (p.z - w.z) * scale : 0
    return { ...aim(p, p.x * .72 + x + g.x * 2 + .68 * (roll() - .5),
      p.z * .72 + z + g.z * 2 + .68 * (roll() - .5), 1.3),
      action: !!w && w.at - e.tick < 27 + roll() * 46 && roll() < .69 }
  }
  if (id === 'turncoat') {
    const f = e.prize.taken ? e.next : e.prize
    if (!f) return {}
    const lead = Math.min(f.until - e.tick, 10 + 23 * roll())
    const d = aim(p, f.x + lead * f.vx, f.z + lead * f.vz)
    const oldCurl = e.tick > 210 && e.tick % 210 < 42 && roll() < .44
    return rotate(d.x, d.z, oldCurl ? e.turn : -e.turn)
  }
  const a = tau * i / players.length
  const nearby = players.find(q => q !== p && distance(p, q) < 1.42)
  if (nearby && !p.cooldown && roll() < (e.tick < 660 ? .14 : .33)) {
    return { ...aim(p, nearby.x, nearby.z), action: true }
  }
  const d = distance(p, e.dais)
  if (d < .58) return Math.cos(p.angle) > .8 ? {} : { z: .21 }
  return aim(p, e.dais.x + .46 * Math.sin(a), e.dais.z + .46 * Math.cos(a), 1.6)
}

// Sample only visible poses, then hold each decision for a small motor
// delay. Each bot has its own seed. A queued press lasts one host step.
function bot(s, p, i) {
  const e = s.event
  const b = e.private.bots[i] ??= { seed: e.private.seeds[i], next: 1 + i, due: -1, stick: {} }
  const roll = () => random(b)
  if (e.tick === b.next) {
    b.next += 12 + Math.floor(9 * roll())
    b.due = e.tick + 5 + Math.floor(7 * roll())
    const plan = roll() < .075 ? {} : decide(s, p, i, roll)
    const d = steer(plan)
    b.pending = { ...d, action: !!plan.action && !p.cooldown, wave: p.attempt }
  }
  if (e.tick === b.due) {
    b.stick = point(b.pending)
    return b.pending
  }
  return b.stick
}

function settle({ id, players, event: e }) {
  players.forEach((p, i) => {
    if (!p.awake) return
    if (id === 'canopy') p.score = p.out ? 0 : 5
    if (id === 'turncoat') p.score = p.catches
    if (id === 'cameo') p.score = cameoScore(e, p)
    if (id === 'silkrun') p.score = (i === e.solo) === (e.outcome === 'gate') ? 5 : 0
  })
  e.phase = 'reveal'
  delete e.private
}

export function step(s, inputs = [], dt, rng = random) {
  const e = s.event
  if (e.tick >= 840) return
  e.tick++
  e.time = e.tick / 60
  if (!e.end) {
    const frame = s.players.map((p, i) => i < s.humans ? inputs[i] ?? {} : bot(s, p, i))
    if (s.id === 'canopy') bounce(s, frame, rng)
    if (s.id === 'turncoat') chase(s, frame, rng)
    if (s.id === 'cameo') portrait(s, frame)
    if (s.id === 'silkrun') runSilk(s, frame)
    for (const p of s.players) if (!p.out && p.cooldown) p.cooldown--
  }
  if (e.tick === 840) settle(s)
}

export const actionWave = (s, i) => s.id === 'turncoat' ? 0 : s.players[i].attempt ?? 0
export const role = (s, i) => s.id !== 'silkrun' ? '' : i === (s.event?.solo ?? 0) ? 'Courier' : 'Guard'

export function controlsFor(s, i) {
  const p = s.players[i], e = s.event
  if (e?.phase === 'reveal' || e?.end || p.out) return { control: 'watch', action: '' }
  if (s.id === 'silkrun' && (p.lunge || p.windup || p.stun)) return { control: 'watch', action: '' }
  if (s.id === 'turncoat' || p.cooldown || p.stun ||
      s.id === 'silkrun' && role(s, i) === 'Courier' && p.bursts === 0) return { control: 'steer', action: '' }
  const action = s.id === 'canopy' ? 'Hop' : s.id === 'cameo' ? 'Fan'
    : role(s, i) === 'Courier' ? 'Burst' : 'Snare'
  return { control: 'move', action }
}

export function cue(s, seat, shared) {
  const e = s.event
  function status(i) {
    const p = s.players[i]
    if (s.id === 'canopy') {
      if (p.out) return p.cause === 'idle' ? 'Sat out' : p.cause === 'hit' ? 'Hit' : 'Over rim'
      if (e.end) return 'Survived'
      if (p.strike > e.tick) return 'Hop set'
      if (p.stun || p.hop) return p.stun ? 'Sliding' : 'Airborne'
      // Stop prompting before the final 42 ticks of two-way travel plus
      // a small frame margin. A locally received later hop still works.
      const lead = e.weights?.find(w => w.at > e.tick)?.at - e.tick
      if (!p.cooldown && lead <= canopy.cue && lead >= 45) return 'Hop now'
      return p.awake ? 'Dodge shadows' : 'Move or hop'
    }
    if (s.id === 'turncoat') return (e.turn === 1 ? 'Up → right' : 'Up → left') + ' · ' + (p.catches ?? 0)
    if (s.id === 'cameo') return p.band ? 'Ring ' + p.band + (p.facing ? ' + 1' : ' · Face down') : 'Find center'
    const job = role(s, i)
    if (e.end) return job + ' · ' + (e.outcome === 'gate' ? 'Through' : e.outcome === 'tag' ? 'Caught' : 'Time')
    if (job === 'Courier') return 'Courier · ' + (p.bursts ?? 2) + ' left'
    return 'Guard · ' + (p.stun ? 'Recover' : p.windup ? 'Aim locked' : p.lunge ? 'Lunging' : p.awake ? 'Intercept' : 'Move or snare')
  }
  return shared ? 'P1 ' + status(0) + ' · P2 ' + status(1) : status(seat)
}
