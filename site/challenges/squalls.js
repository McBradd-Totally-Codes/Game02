import { random, replayPrivate, operator, swapOperator } from './orchard.js'

export const games = [
  {
    id: 'porters', title: 'Crate Migration', goal: 'Stay on the conveyor!',
    rule: 'Steer against the belt. Watch the windows and slip through the gaps. Crates can push you but only going over an edge puts you out. Last pilot or everyone still on deck at the horn earns 5. A wipe earns nothing.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0xa35a29, targets: [5, 5, 5, 5, 5, 5, 5, 5]
  },
  {
    id: 'irisrain', title: 'Iris Rain', goal: 'Fit your helmet through a moving opening!',
    rule: 'Follow the hinge as the canopy swings down. Get your whole helmet under a gap when it shuts. Any number of pilots can share. Last pilot or everyone clear after four closures earns 5. A wipe earns nothing.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0x5765aa, targets: [5, 5, 5, 5, 10, 10, 10, 10]
  },
  {
    id: 'fanfold', title: 'Fan Dance', goal: 'Sweep the bridge or hop the fold!',
    rule: 'Operator, steer to sweep. Reverse to close the seam and cancel queued hops. Drop everyone with at least one seam fall for 5. Runners, leave the strip in 2.5 s. Hop across, then steer away from the seam as Hop recharges. If one lasts, everyone who reached the bridge earns 5.',
    control: 'move', action: 'Hop', horizontal: true, jobs: ['Operator', 'Runner'], unit: 'points', lane: false,
    color: 0x247978, targets: [5, 5, 5, 5, 5, 5, 5, 5]
  },
  {
    id: 'softstop', title: 'Soft Stop', goal: 'Stop closest above your helmet!',
    rule: 'Watch the pad speed up. Stripes show roughly how far it coasts after you tap Brake once. Helmet contact scores 0. Round safe gaps up to whole millimeters. Closest stops share first and earn 5 each. Other safe stops earn 3.',
    control: 'tap', action: 'Brake', unit: 'points', lane: false,
    color: 0xb14a68, targets: [8, 8, 8, 8, 11, 14, 17, 20]
  }
]

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const axis = v => Number.isFinite(v) ? clamp(v, -1, 1) : 0
function steer(input, speed) {
  const x = axis(input.x), z = axis(input.z), factor = speed / Math.max(1, Math.hypot(x, z))
  return { x: x * factor, z: z * factor }
}

export function role(s, i) {
  return s.id !== 'fanfold' ? '' : i === s.event.solo ? 'Operator' : 'Runner'
}
export const actionWave = (s, i) => s.id === 'fanfold' ? s.players[i].attempt : 0
export function controlsFor(s, i) {
  const e = s.event, p = s.players[i]
  if (e.phase !== 'live' || e.decided || p.out ||
      s.id === 'softstop' && (p.tick >= 744 || p.brake || p.hit)) return { control: 'watch', action: '' }
  if (s.id === 'softstop') return { control: 'tap', action: 'Brake' }
  if (s.id === 'fanfold' && i !== e.solo && !p.arm && !p.cooldown) return { control: 'move', action: 'Hop' }
  return { control: 'steer', action: '' }
}

function pilot(p) {
  Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, stun: 0, shield: 0, cooldown: 0,
    strike: -99, miss: -99, tick: 0, score: 0, out: 0, effort: 0, active: false })
}

export function setup(s, rng = random) {
  s.radius = 5.5
  const e = s.event = { tick: 0, time: 0, wave: 0, phase: 'live', decided: 0, private: { bots: [] } }
  s.players.forEach(pilot)
  if (s.id === 'irisrain') {
    e.iris = canopy(s, rng, 0)
    s.players.forEach((p, i) => {
      p.x = (i - (s.players.length - 1) / 2) * .92
      p.z = 2.1
      p.snag = null
    })
  } else if (s.id === 'softstop') {
    e.press = pressCourse(s, rng)
    s.players.forEach(p => Object.assign(p, {
      brake: 0, hit: 0, gap: e.press.start, minGap: e.press.start, speed: 0, coast: 0, mm: null
    }))
  } else if (s.id === 'fanfold') {
    operator(s, rng)
    resetBridge(s)
  } else {
    e.rows = []
    e.private.rows = migration(s, rng)
    unveil(e)
    s.players.forEach((p, i) => {
      p.x = ((i % 4) - 1.5) * 1.18
      p.z = Math.floor(i / 4) * 1.2 - 1.5
    })
  }
}

function eliminate(p, tick) {
  p.out = tick
  p.miss = tick / 60
  p.vx = p.vz = 0
}

// Count departures only after every pilot has faced the same contact frame.
function survivors(s, end) {
  const standing = s.players.filter(p => !p.out)
  if (standing.length > 1 && !end || standing.length === 1 && !standing[0].active && !end) return
  s.event.decided = s.event.tick
  for (const p of standing) if (p.active) p.score = 5
}

export const irisDeck = { width: 4.3, depth: 3, helmet: .33, height: 1.08 }
export const closures = [204, 408, 600, 780]
function canopy(s, rng, wave) {
  const dir = rng(s) < .5 ? -1 : 1
  const dx = dir * (1.35 + rng(s) * .95)
  const holes = [-1, 1].map(side => {
    const endX = side * (1.48 + rng(s) * 1.16)
    const z = wave === 0 ? -1.7 + rng(s) * 1.95 : (wave % 2 ? 1 : -1) * (.42 + rng(s) * 1.28)
    return { x: endX - dx, z, r: 1.07 + rng(s) * .28 }
  })
  return { start: s.event.tick, close: closures[wave], dx, holes }
}

// Offset hinge arms carry a horizontal shutter. The blade cutouts and
// their shadows share the same translated circles throughout the swing.
export function irisPose(iris, tick) {
  const t = clamp((tick - iris.start) / (iris.close - iris.start), 0, 1)
  const angle = t * Math.PI / 2
  const shift = iris.dx * (1 - Math.cos(angle))
  return { shift, angle, y: irisDeck.height + Math.abs(iris.dx) * (1 - Math.sin(angle)),
    holes: iris.holes.map(h => ({ ...h, x: h.x + shift })) }
}

export function irisClear(p, h) {
  return Math.hypot(p.x - h.x, p.z - h.z) + irisDeck.helmet <= h.r + 1e-10
}

function rain(s, inputs, rng) {
  const e = s.event
  if (e.tick === e.iris.close + 24) e.iris = canopy(s, rng, ++e.wave)
  const closure = e.tick === e.iris.close
  const pose = irisPose(e.iris, e.tick)
  s.players.forEach((p, i) => {
    if (p.out) return
    const v = steer(inputs[i], .072)
    p.vx = clamp(p.x + v.x, -irisDeck.width, irisDeck.width) - p.x
    p.vz = clamp(p.z + v.z, -irisDeck.depth, irisDeck.depth) - p.z
    p.x += p.vx
    p.z += p.vz
    p.active ||= !!(p.vx || p.vz)
    if (!closure) return
    if (pose.holes.some(h => irisClear(p, h))) p.strike = e.time
    else {
      p.snag = pose.holes.reduce((a, b) =>
        Math.hypot(p.x - a.x, p.z - a.z) - a.r < Math.hypot(p.x - b.x, p.z - b.z) - b.r ? a : b)
      eliminate(p, e.tick)
    }
  })
  if (closure) survivors(s, e.wave === 3)
}

// Integer micrometers avoid rounding a tiny positive near miss into a hit.
// Free descent gains speed in two stages after the cable runs out of slack.
const freeSpeed = (c, t) => t <= c.release ? 0 :
  c.rate + (t - c.release) * c.accel + Math.max(0, t - c.late) * c.boost
function pressCourse(s, rng) {
  const c = { release: 32 + Math.floor(rng(s) * 92), rate: 680 + Math.floor(rng(s) * 420),
    accel: 1 + Math.floor(rng(s) * 2), late: 315 + Math.floor(rng(s) * 105),
    boost: 3 + Math.floor(rng(s) * 6), start: 0 }
  const end = 485 + Math.floor(rng(s) * 289)
  for (let t = 1; t <= end; t++) c.start += freeSpeed(c, t)
  c.start -= Math.floor(rng(s) * freeSpeed(c, end))
  return c
}

export function pressPose(p) {
  // A coarse ruler mark for roughly 20 steps of extra travel. The
  // estimate uses current speed only, never a future gap or tap time.
  const coast = p.brake || p.hit || p.tick >= 744 ? 0 : Math.ceil(p.speed / 500) / 100
  return { gap: p.gap / 1e6, minimum: p.minGap / 1e6, velocity: p.speed * 60 / 1e6,
    coast,
    compression: p.hit ? .034 * Math.sin(Math.PI * clamp((p.tick - p.hit) / 18, 0, 1)) : 0 }
}

export function advancePrivate(id, e, p, input, tick) {
  p.tick = tick
  if (p.hit || p.mm !== null) return
  if (!p.brake && input.action && tick <= 744) {
    p.brake = tick
    p.coast = p.speed
    p.strike = tick / 60
  }
  if (!p.brake) p.speed = freeSpeed(e.press, tick)
  else {
    const age = tick - p.brake + 1
    // Friction stops descent at 40 ticks. The spring then lifts the
    // surface for six ticks. Keep the bottom of the sweep for scoring.
    p.speed = age <= 40 ? Math.round(p.coast * (40 - age) / 40) :
      age < 47 ? -Math.round(p.coast * (47 - age) / 18) : 0
    if (age === 47) p.mm = Math.ceil(p.minGap / 1000)
  }
  p.gap = Math.max(0, p.gap - p.speed)
  p.minGap = Math.min(p.minGap, p.gap)
  if (!p.gap) {
    p.hit = tick
    p.miss = tick / 60
    p.speed = 0
    p.mm = 0
  }
}

function pressRound(s, inputs) {
  const e = s.event
  s.players.forEach((p, i) => {
    if (i < s.humans) replayPrivate(s.id, e, p, i, inputs[i], advancePrivate)
    else if (e.tick <= 792) advancePrivate(s.id, e, p, inputs[i], e.tick)
  })
  if (e.tick === 792) e.phase = 'transit'
  if (e.tick === 840) {
    const best = Math.min(...s.players.map(p => p.mm || Infinity))
    for (const p of s.players) if (p.mm) p.score = p.mm === best ? 5 : 3
  }
}

export const bridge = { end: 6, depth: 2.4, apron: .68, retract: 150, air: 54, recharge: 90, width: .56 }
export function fanSeam(e) {
  const { x, dir, bend, charge } = e.rack
  const half = charge < 120 ? 0 : bridge.width * Math.max(0, 1 - Math.min(bend, 48 - bend) / 12)
  return { x, dir, half, bend, charge }
}
export const supported = (x, seam) => Math.abs(x - seam.x) >= seam.half

function resetBridge(s) {
  const e = s.event
  e.private.bots = []
  e.rack = { x: 6.6, dir: -1, bend: 0, charge: 0, speed: 0, serial: 0 }
  e.falls = 0
  e.decided = 0
  let j = 0
  s.players.forEach((p, i) => {
    pilot(p)
    Object.assign(p, { attempt: 0, arm: 0, approach: 0, jump: 0, spring: 0,
      apron: i !== e.solo, takeoff: 0, cross: false, assist: 0 })
    p.z = i === e.solo ? -3.3 : 4 * (j++ / (s.players.length - 2) - .5)
  })
}

export const swapJobs = s => swapOperator(s, 'fanfold', resetBridge)

function turnRack(e, input, pilot) {
  const r = e.rack, x = axis(input.x)
  r.speed = 0
  pilot.angle = x
  // A change of mind during wind-up selects the other entrance. Give
  // that side its full warning instead of driving the rack off the end.
  if (r.charge < 120 && x && (!r.charge || r.dir * x < 0)) {
    r.charge = 0
    r.dir = Math.sign(x)
    r.x = -6.6 * r.dir
  }
  if (!r.bend && x * r.dir < 0) {
    r.bend = 48
    r.dir *= -1
    r.serial++
  }
  if (r.bend) {
    r.bend--
    return
  }
  if (x) {
    if (r.charge < 120) {
      r.charge++
      return
    }
    r.speed = clamp(r.x + x * .088, -6.6, 6.6) - r.x
    r.x += r.speed
    pilot.active ||= !!r.speed
  }
}

function launch(p, e, seam) {
  p.attempt++
  p.jump = e.tick
  p.cooldown = bridge.recharge
  p.arm = 0
  p.takeoff = p.x - seam.x
  p.assist = Math.abs(p.takeoff) <= 2.1 && p.takeoff * seam.dir > 0 ? -seam.dir : 0
  p.strike = e.time
}

function runner(p, input, e, seam) {
  if (p.out) return
  const r = e.rack, x = axis(input.x), tick = e.tick
  if (p.cooldown) p.cooldown--
  if (p.arm && p.approach !== r.serial) {
    p.arm = 0
    p.attempt++
  }
  const range = (p.x - seam.x) * seam.dir - seam.half
  const closing = Math.abs(r.speed) - x * seam.dir * .068
  const eta = closing > .01 ? range / closing : Infinity
  if (!p.arm && !p.cooldown && input.action && (input.wave === undefined || input.wave === p.attempt)) {
    if (seam.half && !r.bend && r.speed && eta > 13 && eta <= 49) {
      p.arm = tick + Math.ceil(eta - 13)
      p.approach = r.serial
      p.attempt++
    } else launch(p, e, seam)
  }
  if (p.arm && (tick >= p.arm || eta <= 13)) launch(p, e, seam)
  const age = tick - p.jump
  p.y = p.jump && age < bridge.air ? 1.15 * Math.sin(Math.PI * age / bridge.air) : 0
  p.vx = p.spring ? -Math.sign(p.x) * .11 :
    p.assist && p.jump && age < 19 ? p.assist * .086 : x * .068
  if (p.spring) p.spring--
  p.x += p.vx
  if (Math.abs(p.x) >= bridge.end) {
    p.x = Math.sign(p.x) * bridge.end
    p.spring = 18
  }
  if (p.apron && Math.abs(p.x) >= bridge.apron) {
    p.apron = false
    p.active = true
  }
  if (p.apron && tick >= bridge.retract) {
    eliminate(p, tick)
    p.arm = 0
    return
  }
  if (p.y > 0 || p.jump === tick) return
  if (!p.apron && !supported(p.x, seam)) {
    eliminate(p, tick)
    p.arm = 0
    e.falls++
  } else if (p.jump && age >= bridge.air) {
    p.cross ||= !!seam.half && p.takeoff * (p.x - seam.x) < 0
    p.jump = 0
  }
}

function dance(s, inputs) {
  const e = s.event, pilot = s.players[e.solo]
  turnRack(e, inputs[e.solo], pilot)
  const seam = fanSeam(e)
  const runners = s.players.filter((_, i) => i !== e.solo)
  s.players.forEach((p, i) => {
    if (i !== e.solo) runner(p, inputs[i], e, seam)
  })
  if (runners.every(p => p.out)) {
    if (pilot.active && e.falls) pilot.score = 5
    e.decided = e.tick
  } else if (e.tick === 840) {
    for (const p of runners) if (p.active) p.score = 5
    e.decided = e.tick
  }
}

export const porterRadius = .30
export const porterDeck = z => 3.3 + 1.2 * clamp((z + 4.8) / 9.6, 0, 1)
const belt = .024, stride = .076

// The three mouths lean toward one another. The two narrow porters
// share a shoulder while the wide one occupies the opposite bank.
function migration(s, rng) {
  const rows = []
  let side = rng(s) < .5 ? -1 : 1
  for (let i = 0; i < 7; i++) {
    if (i && rng(s) > .22) side *= -1
    rows.push({ id: i, at: 120 + i * 95, side, gap: .52 + rng(s) * 1.46,
      sway: (rng(s) - .5) * 1.12, give: [0, 0, 0] })
  }
  return rows
}

function unveil(e) {
  while (e.private.rows[0]?.at <= e.tick + 120) e.rows.push(e.private.rows.shift())
  e.rows = e.rows.filter(row => e.tick <= row.at + 148)
}

export function porterCrates(e, tick = e.decided || e.tick) {
  const crates = []
  for (const row of e.rows) {
    const eta = row.at - tick
    const z = -4.8 - .53 - eta * stride
    const u = clamp((z + 5.33) / 10.66, 0, 1)
    const offset = row.sway * Math.sin(Math.PI * u)
    const left = row.gap - 1.07, right = row.gap + 1.07
    const cut = (left - 5.4) / 2
    const intervals = [[-5.4, cut - .1], [cut + .1, left], [right, Math.max(5.4, right + 3.34)]]
    intervals.forEach(([a, b], j) => {
      const small = j < 2
      const bend = (j - 1) * .56 * (1 - u) ** 2
      const x = row.side * ((a + b) / 2 + bend + offset) + row.give[j]
      crates.push({ id: row.id * 3 + j, x, z, hx: (b - a) / 2, hz: .53, r: .20, eta, small })
    })
  }
  return crates
}

// Minkowski sum of the rounded body and pilot disk. Project along the
// closest face or corner normal. Motion is substepped to stop tunneling.
export function cratePush(p, c) {
  const x = p.x - c.x, z = p.z - c.z
  const dx = x - clamp(x, c.r - c.hx, c.hx - c.r)
  const dz = z - clamp(z, c.r - c.hz, c.hz - c.r)
  const d = Math.hypot(dx, dz), reach = c.r + porterRadius
  if (d >= reach) return null
  if (d === 0) {
    const px = c.hx + porterRadius - Math.abs(x), pz = c.hz + porterRadius - Math.abs(z)
    if (px < pz && x) return { x: Math.sign(x) * px, z: 0 }
    return { x: 0, z: (Math.sign(z) || 1) * pz }
  }
  return { x: dx * (reach / d - 1), z: dz * (reach / d - 1) }
}

function traffic(s, inputs) {
  const e = s.event
  unveil(e)
  const seats = s.players.map((p, i) => ({ p, v: steer(inputs[i], .081) })).filter(a => !a.p.out)
  const give = new Map()
  for (const { p, v } of seats) {
    p.vx = v.x
    p.vz = v.z + belt
    p.effort += Math.hypot(v.x, v.z)
    p.active ||= p.effort >= .6
  }
  for (const t of [e.tick - .5, e.tick]) {
    const crates = porterCrates(e, t).filter(c => c.eta <= 0)
    for (const { p } of seats) {
      p.x += p.vx / 2
      p.z += p.vz / 2
    }
    // Jacobi passes use one common snapshot, including diagonal squeezes.
    for (let pass = 0; pass < 4; pass++) {
      let moved = false
      for (const a of seats) {
        a.dx = a.dz = 0
        const p = a.p
        for (const c of crates) {
          if (Math.abs(p.z - c.z) > c.hz + porterRadius) continue
          const push = cratePush(p, c)
          if (!push) continue
          a.dx += push.x
          a.dz += push.z
          if (c.small) give.set(c.id, (give.get(c.id) || 0) - push.x * .22)
        }
      }
      for (let i = 0; i < seats.length; i++) {
        const a = seats[i]
        for (let j = i + 1; j < seats.length; j++) {
          const b = seats[j], dx = a.p.x - b.p.x, dz = a.p.z - b.p.z
          const d2 = dx * dx + dz * dz
          if (d2 >= .36 || !d2) continue
          const f = (.6 / Math.sqrt(d2) - 1) * .43
          a.dx += dx * f
          a.dz += dz * f
          b.dx -= dx * f
          b.dz -= dz * f
        }
      }
      for (const a of seats) {
        a.p.x += a.dx
        a.p.z += a.dz
        moved ||= Math.abs(a.dx) + Math.abs(a.dz) > 1e-7
      }
      if (!moved) break
    }
  }
  for (const row of e.rows) {
    for (let j = 0; j < 2; j++) row.give[j] = clamp(row.give[j] * .97 + (give.get(row.id * 3 + j) || 0), -.09, .09)
  }
  for (const { p } of seats) {
    if (Math.abs(p.z) > 4.8 || Math.abs(p.x) > porterDeck(p.z)) eliminate(p, e.tick)
  }
  survivors(s, e.tick === 840)
}

// Bots react in batches to the same visible geometry. Plans never appear
// on guests and are calculated before any seat moves for this step.
function bot(s, i, rng) {
  const e = s.event, p = s.players[i]
  if (p.out) return {}
  const b = e.private.bots[i] ??= { next: 9 + Math.floor(rng(s) * 15), input: {}, wave: -1 }
  if (e.tick < b.next) return b.input
  b.next = e.tick + 6 + Math.floor(rng(s) * 8)
  if (s.id === 'softstop') {
    // Read speed and clearance, never the release or acceleration table.
    b.margin ??= 24 + rng(s) * 15
    return { action: p.speed && p.gap < b.margin * p.speed }
  }
  if (s.id === 'irisrain') {
    if (e.wave !== b.wave) {
      b.wave = e.wave
      b.lead = rng(s) < .28 ? .29 + rng(s) * .38 : .76 + rng(s) * .29
      b.scatter = rng(s) * .66 - .33
      const pose = irisPose(e.iris, e.tick)
      const cost = h => Math.hypot(h.x + (e.iris.dx - pose.shift) * b.lead - p.x, h.z - p.z)
      b.open = cost(pose.holes[0]) < cost(pose.holes[1]) ? 0 : 1
    }
    const h = e.iris.holes[b.open]
    return b.input = { x: h.x + e.iris.dx * b.lead - p.x, z: h.z + b.scatter - p.z }
  }
  if (s.id === 'porters') {
    const row = e.rows.find(r => (r.at - e.tick) * stride + p.z + 5.33 > -.95)
    if (row && row.id !== b.wave) {
      b.wave = row.id
      b.bias = (rng(s) - .5) * 1.16
      // A sliver of daylight between the two little crates can fool
      // a pilot. Once pushed, allow time to notice and change course.
      b.confused = rng(s) < .115
    }
    if (b.confused && p.z > 1.85) b.confused = false
    const gap = row && (b.confused ? (row.gap - 6.47) / 2 : row.gap)
    const target = row ? row.side * (gap + row.sway) + b.bias : 0
    return b.input = { x: clamp(target - p.x, -1, 1), z: clamp((-1.35 - p.z) * .48 - .30, -.87, .5) }
  }
  const seam = fanSeam(e)
  if (i === e.solo) {
    const crew = s.players.filter((q, j) => j !== i && !q.out)
    const nearby = q => crew.filter(r => Math.abs(r.x - q.x) < 2).length
    const focus = crew.reduce((a, b) => nearby(a) >= nearby(b) ? a : b)
    const ahead = (focus.x - seam.x) * seam.dir
    return b.input = { x: seam.charge < 120 || seam.bend || ahead > -1.55 ? seam.dir : -seam.dir }
  }
  const ahead = (p.x - seam.x) * seam.dir
  if (seam.charge < 120) return b.input = { x: p.apron ? (i % 2 ? 1 : -1) : 0 }
  if (b.wave !== e.rack.serial) {
    b.wave = e.rack.serial
    b.jump = rng(s) < .125 ? .66 : 2.1 + rng(s) * 1.12
  }
  const x = p.cooldown > 8 ? Math.sign(p.x - seam.x) :
    !seam.bend && ahead > 0 && ahead < 3.7 ? -seam.dir : clamp(-p.x * .5, -1, 1)
  b.input = { x }
  return { x, action: !seam.bend && ahead > 0 && ahead < b.jump && !p.cooldown && !p.arm }
}

export function step(s, inputs = [], dt, rng = random) {
  const e = s.event
  if (e.tick >= 840) return
  e.time = ++e.tick / 60
  if (!e.decided) {
    const frame = s.players.map((_, i) => i < s.humans ? inputs[i] ?? {} :
      s.id === 'softstop' && e.tick > 792 ? {} : bot(s, i, rng))
    if (s.id === 'irisrain') rain(s, frame, rng)
    else if (s.id === 'porters') traffic(s, frame)
    else if (s.id === 'fanfold') dance(s, frame)
    else pressRound(s, frame)
  }
  if (e.tick === 840) {
    e.phase = 'reveal'
    delete e.private
  }
}

function prompt(s, i) {
  const e = s.event, p = s.players[i]
  if (s.id === 'softstop') {
    if (p.hit) return 'Helmet contact · 0'
    if (p.mm !== null) return p.mm + ' mm' + (e.phase === 'reveal' ? ' · ' + p.score + ' points' : '')
    if (p.brake) return 'Braking…'
    return p.tick >= 744 ? 'Brake closed' : 'Brake once · stripes show extra travel'
  }
  if (e.decided) return p.score ? 'Win · 5' : 'Out · 0'
  if (p.out) return s.id === 'fanfold' && p.active ? 'Out · cheering for crew' : 'Out'
  if (s.id === 'porters') return 'Steer through the gap'
  if (s.id === 'irisrain') return 'Follow the swing · ' + (e.wave + 1) + '/4'
  if (i === e.solo) return e.rack.bend ? 'Operator · turning' : 'Operator · steer to sweep'
  if (p.apron) return 'Runner · leave the strip'
  if (p.arm) return 'Runner · Hop queued'
  if (p.cooldown) return 'Runner · steer away as Hop recharges'
  if (e.rack.bend) return 'Runner · reversal cancels queued Hop'
  return 'Runner · Hop across the seam'
}

export function cue(s, i, shared) {
  return shared ? 'P1 ' + prompt(s, 0) + ' · P2 ' + prompt(s, 1) : prompt(s, i)
}
