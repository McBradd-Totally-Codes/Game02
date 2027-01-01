import { operator, random, replayPrivate, swapOperator } from './orchard.js'

export const games = [
  {
    id: 'hatrack', title: 'Hat Rack', goal: 'Stack the most bark collars!',
    rule: 'Run to a ring’s shadow before it reaches your mast. Each catch adds one point and raises the mast. Turn earlier as the stack grows. Missed rings fall through to the moss.',
    control: 'steer', action: '', unit: 'collars', lane: false,
    color: 0xb35b2e, targets: [26, 22, 20, 18, 22, 27, 31, 36]
  },
  {
    id: 'sunspool', title: 'Sun Spool', goal: 'Wind the most silk in sunlight!',
    rule: 'Leave the starting strip and follow the bright oval. Give other pilots room and dodge the sails’ shadows. Earn one point per tenth of a second in sunlight. Partial turns carry over.',
    control: 'steer', action: '', unit: 'turns', lane: false,
    color: 0xb87512, targets: [350, 300, 267, 242, 302, 363, 423, 484]
  },
  {
    id: 'nectar', title: 'Nectar Nurse', goal: 'Feed the glider the most nectar!',
    rule: 'Tap Fill at a flower, then touch the moving collar to deliver. Carry one bulb at a time. Broad flowers give one point and ribbed flowers give three. Pilots filling together share the rare draw before it moves.',
    control: 'move', action: 'Fill', unit: 'nectar', lane: false,
    color: 0x9e4081, targets: [39, 34, 30, 26, 32, 39, 45, 52]
  },
  {
    id: 'draft', title: 'Draft Dividend', goal: 'Collect the most seed fins!',
    rule: 'Operator, sweep left or right to start suction and catch seeds in the mouth. Gatherers, leave the strip and touch seeds first. Count one point per fin. Gatherers win mouth ties. Lowest helmet number breaks pickup ties. A trapped pilot keeps earlier points.',
    control: 'steer', action: '', jobs: ['Operator', 'Gatherer'], unit: 'fins', lane: false,
    color: 0x227e73, targets: [16, 16, 16, 16, 19, 22, 25, 28]
  }
]

const TAU = 2 * Math.PI
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const axis = x => Number.isFinite(x) ? clamp(x, -1, 1) : 0
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const point = ({ x, z }) => ({ x, z })
const tidy = x => Math.round(x * 10000) / 10000 + 0
const lerp = (a, b, t) => a + (b - a) * t
const along = (a, b, t) => ({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) })
const base = () => ({ x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, score: 0,
  stun: 0, shield: 0, cooldown: 0, strike: -99, miss: -99 })

function steer(input, speed) {
  const x = axis(input.x), z = axis(input.z), v = speed / Math.max(1, Math.hypot(x, z))
  return { x: x * v, z: z * v }
}

function inside(p, radius) {
  const d = Math.hypot(p.x, p.z)
  if (d > radius) {
    p.x *= radius / d
    p.z *= radius / d
  }
}

function move(p, delta) {
  p.x += p.vx = delta.x
  p.z += p.vz = delta.z
  if (delta.x || delta.z) p.angle = Math.atan2(delta.x, delta.z)
}

// First contact between two moving centers during a single fixed step.
function touch(a, b, c, d, radius) {
  const x = a.x - c.x, z = a.z - c.z
  const vx = b.x - d.x - x, vz = b.z - d.z - z
  const gap = x * x + z * z - radius * radius
  if (gap <= 1e-10) return 0
  const speed = vx * vx + vz * vz, dot = x * vx + z * vz
  const disc = dot * dot - gap * speed
  if (dot >= 0 || disc < -1e-12) return Infinity
  const t = gap / (-dot + Math.sqrt(Math.max(0, disc)))
  return t <= 1 + 1e-9 ? Math.min(t, 1) : Infinity
}

// Hat Rack. Each ring's 'at' is the instant it crosses a bare mast.
// Four ticks of falling distance per collar keeps the crossing exact.
export const hat = { radius: 3.65, mast: 1.08, height: .14, catch: .65, warning: 160, speed: .084 }
export const mastTop = p => hat.mast + hat.height * p.stack
export const ringHeight = (ring, tick) => hat.mast + (ring.at - tick) * hat.height / 4

export function fallingRings(e, p) {
  return e.rings.filter(r => p.tick >= r.at - hat.warning && ringHeight(r, p.tick) > 0 &&
    !(p.caught & (1 << r.id)))
}

function showRings(e) {
  const queue = e.private.queue
  while (queue.length && queue[0].at <= e.tick + hat.warning) e.rings.push(queue.shift())
}

function trellis(s, rng) {
  const e = s.event
  e.rings = []
  const queue = e.private.queue = []
  let angle = rng(s) * TAU
  function ring(at, a, r) {
    queue.push({ id: queue.length, at, x: tidy(r * Math.cos(a)), z: tidy(r * Math.sin(a)) })
  }
  for (let i = 0; i < 10; i++) {
    const at = 128 + i * 73
    angle += (rng(s) < .5 ? 1 : -1) * (1.15 + 1.7 * rng(s))
    ring(at, angle, 1.3 + 1.5 * rng(s))
    if (i % 3 === 2) ring(at, angle + Math.PI, 3.05)
  }
  showRings(e)
}

export function advancePrivate(id, e, p, input, tick) {
  if (id !== 'hatrack' || tick < 1 || tick > 792) return
  const wish = steer(input, hat.speed), dx = wish.x - p.vx, dz = wish.z - p.vz
  const accel = .0075 / (1 + .25 * p.stack)
  const ratio = accel / Math.max(accel, Math.hypot(dx, dz))
  p.leanX = -dx * ratio / accel * p.stack * .021 + 0
  p.leanZ = -dz * ratio / accel * p.stack * .021 + 0
  const before = point(p)
  move(p, { x: p.vx + dx * ratio, z: p.vz + dz * ratio })
  inside(p, hat.radius)
  p.vx = p.x - before.x
  p.vz = p.z - before.z
  p.tick = tick
  let crossed = false
  for (const ring of e.rings) {
    if (ring.at - p.stack * 4 !== tick) continue
    crossed = true
    if (distance(p, ring) <= hat.catch) {
      p.caught |= 1 << ring.id
      p.stack++
      p.strike = tick
      return
    }
  }
  if (crossed) p.miss = tick
}

// Sun Spool. The light rays are parallel. Project each horizontal sail
// onto the spindle-head plane along those rays for both drawing and shade.
export const spool = { radius: 4.6, strip: 3.15, body: .38, head: 1, rayX: .36, rayZ: .24 }
export function bundleShadow(bundle, height = spool.head) {
  const h = bundle.y - height
  return { x: bundle.x + spool.rayX * h, z: bundle.z + spool.rayZ * h, r: bundle.r }
}
export function sunAt(e, tick) {
  const { phase, rate, rx, rz } = e.mirror
  const a = phase + rate * tick
  return { x: 2.85 * Math.sin(a), z: 1.8 * Math.sin(2 * a),
    vx: rate * 2.85 * Math.cos(a), vz: rate * 3.6 * Math.cos(2 * a), rx, rz }
}
export function sailsAt(e, tick) {
  return e.sails.map(({ phase, rate, z, y, r }) =>
    ({ x: 5.7 * Math.sin(phase + rate * tick), z, y, r }))
}
export function inLight(e, p) {
  const { x, z, rx, rz } = e.sun
  if (((p.x - x) / rx) ** 2 + ((p.z - z) / rz) ** 2 > 1) return false
  return !e.bundles.some(b => distance(p, bundleShadow(b)) <= b.r)
}

function windSilk(s, commands) {
  const { players, event: e } = s
  e.sun = sunAt(e, e.tick)
  e.bundles = sailsAt(e, e.tick)
  const pushes = players.map((p, i) => {
    const delta = steer(commands[i], .084)
    if (delta.z < 0 && p.z + delta.z < spool.strip) p.awake = true
    move(p, delta)
    return { x: 0, z: 0 }
  })
  // Sum soft body contacts from a common pose before displacing anyone.
  for (let i = 1; i < players.length; i++) for (let j = 0; j < i; j++) {
    const a = players[i], b = players[j], d = distance(a, b)
    if (d >= 2 * spool.body) continue
    const amount = .24 * (2 * spool.body - d)
    const x = d ? amount * (a.x - b.x) / d : amount
    const z = d ? amount * (a.z - b.z) / d : 0
    pushes[i].x += x
    pushes[i].z += z
    pushes[j].x -= x
    pushes[j].z -= z
  }
  players.forEach((p, i) => {
    p.x += pushes[i].x
    p.z += pushes[i].z
    inside(p, spool.radius)
    p.lit = p.awake && inLight(e, p)
    if (p.lit) {
      p.light++
      if (p.light % 6 === 0) p.strike = e.tick
      p.score = Math.floor(p.light / 6)
    }
  })
}

// Nectar Nurse. The collar eases into each turn as both components
// approach their extrema. Direction reverses independently of position.
export const nectar = { radius: 4.85, flower: 4.3, fill: .85, feed: .72, height: .68 }
export function gliderAt(e, tick) {
  const { phase, rate, side } = e.flight, a = phase + rate * tick
  return { x: 2.4 * Math.sin(a), z: side * 1.72 * Math.cos(2 * a),
    vx: 2.4 * rate * Math.cos(a), vz: -side * 3.44 * rate * Math.sin(2 * a) }
}
export function blossomAt(e, p) {
  return e.flowers.find(f => distance(f, p) <= nectar.fill)
}
function flower(e, slot, value) {
  const a = e.bloom + TAU * slot / e.slots
  return { x: tidy(nectar.flower * Math.cos(a)), z: tidy(nectar.flower * Math.sin(a)), slot, value }
}
function feed(s, commands, rng) {
  const { players, event: e } = s
  const old = e.glider, spent = new Set()
  e.glider = gliderAt(e, e.tick)
  players.forEach((p, i) => {
    const before = point(p), input = commands[i]
    move(p, steer(input, .088))
    inside(p, nectar.radius)
    if (p.bulb) {
      if (touch(before, p, old, e.glider, nectar.feed) <= 1) {
        p.score += p.bulb
        p.bulb = 0
        p.strike = e.tick
      }
    } else if (input.action && (input.wave === undefined || input.wave === p.attempt)) {
      const f = blossomAt(e, p)
      if (f) {
        p.bulb = f.value
        p.attempt++
        p.filled = e.tick
        if (f.value === 3) spent.add(f.slot)
      } else p.miss = e.tick
    }
  })
  if (!spent.size) return
  // Draw from previously empty slots only. Even a double rare draw
  // leaves no immediate refill at either location.
  const empty = Array.from({ length: e.slots }, (_, i) => i)
    .filter(i => !e.flowers.some(f => f.slot === i))
  e.flowers = e.flowers.map(f => {
    if (!spent.has(f.slot)) return f
    const [slot] = empty.splice(Math.floor(rng(s) * empty.length), 1)
    return flower(e, slot, 3)
  })
}

// Draft Dividend. Coordinates on the bed are horizontal projections.
// The fan travels on an arc, with a sliding lip along the far rail.
export const draft = { width: 4.6, depth: 3.5, strip: 2.65, lip: -3.1, pickup: .53, body: .33 }
export const draftHeight = z => .064 * (z + draft.depth)
export const ribs = [{ x: -1.9, z: -.65, r: .35 }, { x: 1.9, z: -.65, r: .35 },
  { x: 0, z: 1.05, r: .38 }]

export function mouthAt(angle, n) {
  return { x: 4.2 * Math.sin(angle), z: draft.lip, half: 1.03 - (n - 4) * .075 }
}

export function draftWind(e, p) {
  if (!e.on) return { x: 0, z: 0 }
  const dx = e.mouth.x - p.x, dz = e.mouth.z - p.z
  const d = Math.max(.1, Math.hypot(dx, dz))
  const width = e.mouth.half * 1.5 + .3 * Math.max(0, -dz)
  const alignment = Math.max(0, 1 - (dx / width) ** 2)
  let strength = alignment * (.032 + .114 / (1 + d * .66)), bend = 0
  for (const r of ribs) {
    const x = p.x - r.x, z = p.z - r.z
    const behind = -(x * dx + z * dz) / d
    if (behind < 0 || behind > 2) continue
    const lateral = (z * dx - x * dz) / d
    const shade = Math.max(0, 1 - Math.abs(lateral) / (r.r + .67)) * (1 - .5 * behind)
    strength *= 1 - .93 * shade
    bend += Math.sign(lateral) * shade
  }
  return { x: strength * (dx - bend * dz) / d, z: strength * (dz + bend * dx) / d }
}

function onBed(p, radius) {
  p.x = clamp(p.x, -draft.width, draft.width)
  p.z = clamp(p.z, -draft.depth, draft.depth)
  for (const r of ribs) {
    const d = distance(r, p)
    if (d < r.r + radius) {
      p.x = r.x + (r.r + radius) * (d ? (p.x - r.x) / d : 1)
      p.z = r.z + (r.r + radius) * (d ? (p.z - r.z) / d : 0)
    }
  }
}

// Intersect the segment with the translating mouth. Clip on three
// half-planes so the fan can also catch a seed from the side.
export function intakeTime(a, b, old, mouth) {
  const x = a.x - old.x, end = b.x - mouth.x
  let enter = 0, exit = 1
  for (const [first, last] of [[a.z - old.z, b.z - mouth.z],
    [x - old.half, end - mouth.half], [-x - old.half, -end - mouth.half]]) {
    if (first > 0 && last > 0) return Infinity
    if (first > 0) enter = Math.max(enter, first / (first - last))
    if (last > 0) exit = Math.min(exit, first / (first - last))
  }
  return enter <= exit ? enter : Infinity
}

function distribute(s, rng) {
  const e = s.event, n = s.players.length
  e.rotation = Math.floor(rng(s) * (n - 1))
  const slots = []
  for (let row = 0; row < 5; row++) for (let col = 0; col < 9; col++) {
    const x = tidy(col - 4 + .3 * (rng(s) - .5))
    const z = tidy(.99 * row - 2.21 + .3 * (rng(s) - .5))
    if (ribs.every(r => distance(r, { x, z }) > r.r + .36)) slots.push({ x, z })
  }
  e.seeds = Array.from({ length: 7 + n * 2 }, (_, i) => ({
    ...slots.splice(Math.floor(rng(s) * slots.length), 1)[0],
    value: i % 3 ? 1 : 2, owner: -1, at: 0
  }))
}

function priority(s) {
  const e = s.event, count = s.players.length - 1
  const first = (e.rotation + Math.floor(e.tick / 120)) % count
  let order = 0
  s.players.forEach((p, i) => {
    p.priority = i === e.solo ? 0 : 1 + (count + order++ - first) % count
  })
}

function resetDraft(s) {
  const e = s.event, n = s.players.length
  Object.assign(e, { angle: 0, spin: 0, on: false, mouth: mouthAt(0, n) })
  e.private.bots = []
  let order = 0
  s.players.forEach((p, i) => {
    Object.assign(p, base(), { awake: false, captured: 0 })
    if (i === e.solo) p.z = -4
    else {
      p.x = (order++ / (n - 2) - .5) * 7.8
      p.z = 3.16
      p.y = draftHeight(p.z)
    }
  })
  priority(s)
}

export const swapJobs = s => swapOperator(s, 'draft', resetDraft)

function suction(s, commands) {
  const { players, event: e } = s, old = e.mouth, fan = players[e.solo]
  const sweep = axis(commands[e.solo].x)
  if (Math.abs(sweep) >= .15) e.on = true
  e.spin += .16 * ((e.on ? sweep * .012 : 0) - e.spin)
  e.angle = clamp(e.angle + e.spin, -1.02, 1.02)
  e.mouth = mouthAt(e.angle, players.length)
  fan.vx = e.mouth.x - old.x
  fan.x = e.mouth.x
  fan.angle = e.angle
  const runners = []
  players.forEach((p, i) => {
    if (i === e.solo || p.captured) return
    const start = point(p), walk = steer(commands[i], .079)
    const wind = p.awake ? draftWind(e, p) : { x: 0, z: 0 }
    move(p, { x: walk.x + wind.x, z: walk.z + wind.z })
    onBed(p, draft.body)
    p.y = draftHeight(p.z)
    if (p.z < draft.strip) p.awake = true
    if (!p.awake) return
    const until = e.on ? intakeTime(start, p, old, e.mouth) : Infinity
    runners.push({ start, p, i, until })
  })
  for (const seed of e.seeds) {
    if (seed.owner >= 0) continue
    const start = point(seed), wind = draftWind(e, seed)
    seed.x = tidy(seed.x + wind.x * .63)
    seed.z = tidy(seed.z + wind.z * .63)
    onBed(seed, .15)
    let when = e.on ? intakeTime(start, seed, old, e.mouth) : Infinity
    let owner = e.solo, best = Infinity
    for (const { start: from, p, i, until } of runners) {
      const t = touch(start, seed, from, p, draft.pickup)
      if (t > 1 || t > until + 1e-9) continue
      if (t < when - 1e-9 || (Math.abs(t - when) <= 1e-9 && p.priority < best)) {
        owner = i
        best = p.priority
        when = t
      }
    }
    if (when <= 1) {
      Object.assign(seed, along(start, seed, when), { owner, at: e.tick })
      players[owner].score += seed.value
      players[owner].strike = e.tick
    }
  }
  for (const { p, start, until } of runners) if (until <= 1) {
    Object.assign(p, along(start, p, until), { captured: e.tick, miss: e.tick, vx: 0, vz: 0 })
    p.y = draftHeight(p.z)
  }
  // The helmet number a pilot saw before this step governs this pickup.
  if (e.tick % 120 === 0 && e.tick < 840) priority(s)
}

export function setup(s, rng = random) {
  const n = s.players.length
  s.radius = 5
  const e = s.event = { tick: 0, time: 0, phase: 'live', wave: 0, private: { bots: [] } }
  if (s.id === 'draft') {
    operator(s, rng)
    distribute(s, rng)
    resetDraft(s)
    return
  }
  if (s.id === 'hatrack') trellis(s, rng)
  if (s.id === 'sunspool') {
    const scale = Math.sqrt(n / 4)
    e.mirror = { phase: TAU * rng(s), rate: (.013 + .004 * rng(s)) * (rng(s) < .5 ? 1 : -1),
      rx: 1.39 * scale, rz: 1.05 * scale }
    e.sails = [-1, 1].map(side => ({ phase: TAU * rng(s), rate: .015 * side,
      z: side * .92 - .28, y: 2.1, r: .74 }))
    e.sun = sunAt(e, 0)
    e.bundles = sailsAt(e, 0)
  }
  if (s.id === 'nectar') {
    e.flight = { phase: TAU * rng(s), rate: (.013 + .005 * rng(s)) * (rng(s) < .5 ? 1 : -1),
      side: rng(s) < .5 ? 1 : -1 }
    e.glider = gliderAt(e, 0)
    e.bloom = TAU * rng(s)
    const count = Math.max(7, n + 1)
    e.slots = count + 3
    e.flowers = Array.from({ length: count }, (_, i) =>
      flower(e, Math.floor(i * e.slots / count), i === 0 || n >= 6 && i === 4 ? 3 : 1))
  }
  s.players.forEach((p, i) => {
    Object.assign(p, base())
    if (s.id === 'hatrack') Object.assign(p, { tick: 0, stack: 0, caught: 0, leanX: 0, leanZ: 0 })
    if (s.id === 'sunspool') Object.assign(p, { x: 5.5 * (i / (n - 1) - .5), z: 3.55,
      light: 0, lit: false, awake: false })
    if (s.id === 'nectar') Object.assign(p, { x: 2.7 * Math.cos(i * TAU / n),
      z: 2.7 * Math.sin(i * TAU / n), bulb: 0, attempt: 0, filled: -99 })
  })
}

function aim(p, target, reach = .65) {
  const d = Math.max(reach, distance(p, target))
  return { x: (target.x - p.x) / d, z: (target.z - p.z) / d }
}

// Bots inspect visible poses at intervals and keep a direction until their
// next look. They never receive hidden drops or advance the future course.
function decide(s, p, i, rng) {
  const e = s.event
  if (s.id === 'hatrack') {
    const options = fallingRings(e, p)
      .filter(r => r.at - 4 * p.stack - p.tick > 0)
      .sort((a, b) => a.at - b.at || distance(p, a) - distance(p, b))
    const ring = options.find(r => distance(p, r) < .52 + hat.speed * (r.at - p.stack * 4 - p.tick))
    if (!ring) return {}
    const brake = (5 + p.stack) * (.6 + rng(s))
    return aim({ x: p.x + p.vx * brake, z: p.z + p.vz * brake }, ring, 1.2)
  }
  if (s.id === 'sunspool') {
    const sun = e.sun, lead = rng(s) * 44, offset = rng(s) - .5
    return aim(p, { x: sun.x + lead * sun.vx + offset * sun.rx, z: sun.z + lead * sun.vz }, 1)
  }
  if (s.id === 'nectar') {
    const g = e.glider
    if (p.bulb) {
      const lead = 8 + rng(s) * 21
      return aim(p, { x: g.x + g.vx * lead, z: g.z + g.vz * lead })
    }
    if (blossomAt(e, p)) return { action: true }
    const worth = .38 + .52 * rng(s)
    const trip = f => (distance(p, f) + .65 * distance(f, g)) / f.value ** worth
    return aim(p, e.flowers.reduce((a, b) => trip(a) < trip(b) ? a : b))
  }
  const loose = e.seeds.filter(a => a.owner < 0)
  if (!loose.length || p.captured) return {}
  if (i === e.solo) {
    const lead = 12 + 20 * rng(s)
    const clusters = loose.map(a => {
      const x = a.x + draftWind(e, a).x * lead
      const value = loose.reduce((v, b) => v + b.value * Math.max(0, 1 - Math.abs(b.x - x) / 1.6)
        / (2 + b.z - draft.lip), 0)
      return { x, value }
    })
    const target = clusters.reduce((a, b) => a.value > b.value ? a : b)
    return { x: axis(1.8 * (target.x - e.mouth.x) + .44 * (rng(s) - .5)) }
  }
  const wind = draftWind(e, p)
  if (wind.z < -.059 && rng(s) < .8) return { x: p.x < e.mouth.x ? -1 : 1, z: .56 }
  const cost = a => distance(a, p) / Math.sqrt(a.value)
  const target = loose.reduce((a, b) => cost(a) < cost(b) ? a : b)
  const move = aim(p, target)
  // Turn around a rib if the direct route intersects its footprint.
  for (const r of ribs) {
    const x = r.x - p.x, z = r.z - p.z
    if (Math.hypot(x, z) < 1.18 && x * move.x + z * move.z > .35 &&
        Math.abs(x * move.z - z * move.x) < r.r + draft.body) {
      const sign = x * move.z < z * move.x ? -1 : 1
      return { x: -sign * z, z: sign * x }
    }
  }
  return move
}

function bot(s, p, i, rng) {
  const plan = s.event.private.bots[i] ??= { wait: 10 + Math.floor(15 * rng(s)), stick: {} }
  if (--plan.wait > 0) return plan.stick
  const tracking = s.id === 'hatrack' || s.id === 'sunspool'
  plan.wait = (tracking ? 13 : 9) + Math.floor(rng(s) * (tracking ? 13 : 10))
  const input = rng(s) < (tracking ? .16 : .09) ? {} : decide(s, p, i, rng)
  plan.stick = input.action ? {} : input
  return input
}

export function step(s, inputs = [], dt, rng = random) {
  const e = s.event
  if (e.tick >= 840) return
  e.tick++
  e.time = e.tick / 60
  e.phase = e.tick === 840 ? 'reveal' : s.id === 'hatrack' && e.tick >= 792 ? 'transit' : 'live'
  if (s.id === 'hatrack') {
    showRings(e)
    s.players.forEach((p, i) => {
      if (i < s.humans) replayPrivate(s.id, e, p, i, inputs[i] ?? {}, advancePrivate)
      else if (e.tick <= 792) advancePrivate(s.id, e, p, bot(s, p, i, rng), e.tick)
      if (e.tick === 840) p.score = p.stack
    })
  } else {
    const commands = s.players.map((p, i) => i < s.humans ? inputs[i] ?? {} : bot(s, p, i, rng))
    if (s.id === 'sunspool') windSilk(s, commands)
    if (s.id === 'nectar') feed(s, commands, rng)
    if (s.id === 'draft') suction(s, commands)
  }
  if (e.tick === 840) delete e.private
}

export const role = (s, i) => s.id !== 'draft' ? '' : i === s.event.solo ? 'Operator' : 'Gatherer'
export const actionWave = (s, i) => s.id === 'nectar' ? s.players[i].attempt : 0

export function controlsFor(s, i) {
  const p = s.players[i]
  if (s.event.phase !== 'live' || s.id === 'draft' && p.captured) return { control: 'watch', action: '' }
  if (s.id === 'nectar' && !p.bulb) return { control: 'move', action: 'Fill' }
  if (s.id === 'draft' && i === s.event.solo) return { control: 'steer', horizontal: true, action: '' }
  return { control: 'steer', action: '' }
}

export function cue(s, seat, shared) {
  const e = s.event
  function status(i) {
    const p = s.players[i]
    if (s.id === 'hatrack') return (p.stack === 1 ? '1 collar' : p.stack + ' collars') +
      (e.phase !== 'live' ? '' : p.stack ? ' · Turn early' : ' · Find a shadow')
    if (s.id === 'sunspool') return (e.phase === 'reveal' ? 'Silk' :
      !p.awake ? 'Leave strip' : p.lit ? 'Winding' : 'In shade') + ' ' + p.score
    if (s.id === 'nectar') return (e.phase === 'reveal' ? 'Fed' : p.bulb ? 'Carry ×' + p.bulb :
      blossomAt(e, p) ? 'Fill' : 'Find flower') + ' · ' + p.score
    return (i === e.solo ? 'Operator' : p.captured ? 'Kept' : 'Gatherer') + ' ' + p.score
  }
  return shared ? 'P1 ' + status(0) + ' · P2 ' + status(1) : status(seat)
}
