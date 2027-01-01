import { random as seeded } from '../random.js'

const survival = { control: 'steer', action: '', unit: 'points', lane: false, targets: Array(8).fill(5) }
export const games = [
  {
    ...survival, id: 'faultline', title: 'Faultline Ferry', color: 0xff9653,
    goal: 'Keep your boots on the ferry!',
    rule: 'Floats break away every 3 s. Steer off fading ones and shoulder rivals aside. Stay aboard for 5 points. After the first break, the last pilots to fall together also tie for 5.'
  },
  {
    ...survival, id: 'knuckle', title: 'Knuckle Springs', color: 0xe25d76,
    control: 'move', action: 'Plant', goal: 'Carry speed into rivals and stay on the ramp!',
    rule: 'Move in before the ramps fold at 2.5 s. Hit rivals at your height. Plant once per hop for grip. Higher drops turn faster. Survive for 5. After the fold, a shared last fall also wins 5.'
  },
  {
    ...survival, id: 'gimbal', title: 'Rain Barrel', color: 0x58bfde,
    goal: 'Dodge hail and climb against the tilt!',
    rule: 'Move in before the ramps fold at 2.5 s. Dodge splashes and run uphill as pilots and hail tip the bowl. Stay in for 5 points. After the fold, the last pilots to fall together also tie for 5.'
  },
  {
    ...survival, id: 'vane', title: 'Vane Whisper', color: 0x74c990,
    goal: 'Point your fin with the final bend!',
    rule: 'Steer again each gust. Match the reeds up, down, left or right when the ring lands. A miss knocks you out. Survive for 5. After one correct gust, the last pilots to fall together also tie for 5.'
  }
]

const turn = Math.PI * 2
const eps = 1e-8
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const radius = p => Math.hypot(p.x, p.z)
const distance = (p, q) => Math.hypot(q.x - p.x, q.z - p.z)
const polar = (a, r) => ({ x: Math.cos(a) * r, z: Math.sin(a) * r })
const approach = (p, q, gain = 1) => ({ x: (q.x - p.x) * gain, z: (q.z - p.z) * gain })
const origin = { x: 0, z: 0 }

function steer(p, input, speed) {
  const x = input?.x || 0, z = input?.z || 0
  const len = Math.hypot(x, z)
  // Boots stay secured to the starting float or ramp until the pilot
  // steers. A bump or the bowl's tilt cannot carry an idle pilot to safety.
  if (p.secured && len <= .08) return origin
  p.secured = false
  if (len > .08) p.angle = Math.atan2(x, z)
  const k = speed / Math.max(1, len)
  return { x: x * k, z: z * k }
}

function fall(p, e) {
  p.out = 1
  p.fellAt = e.time
}

// Even a lone pilot must survive the first break, fold or gust. Resolve
// the entire batch before deciding whether a later fall is a tie.
function settle(s, batch, hazard) {
  const e = s.event
  if (hazard && !e.cleared) {
    for (const p of batch) if (p.secured && !p.out) fall(p, e)
  }
  const alive = batch.filter(p => !p.out)
  if (alive.length && hazard) e.cleared = true
  if (s.remaining > eps && (alive.length > 1 || alive.length === 1 && !e.cleared)) return
  e.done = true
  e.finishedAt = e.time
  e.phase = 'reveal'
  const winners = alive.length ? alive : e.cleared ? batch : []
  for (const p of winners) p.score = 5
}

// Compute all equal-mass impulses from the same velocities. No pilot gains
// priority by going first. A purely tangential pass transfers no momentum.
function shoulders(batch, springs) {
  const change = batch.map(() => ({ x: 0, z: 0, vx: 0, vz: 0 }))
  const width = springs ? .94 : .83
  const contacts = new Set()
  for (let i = 0; i < batch.length; i++) {
    const a = batch[i]
    for (let j = i + 1; j < batch.length; j++) {
      const b = batch[j]
      if (a.secured || b.secured) continue
      const d = distance(a, b)
      if (d >= width || springs && Math.abs(a.y - b.y) >= .9) continue
      const relative = Math.hypot(a.vx - b.vx, a.vz - b.vz)
      if (d < eps && relative < eps) continue
      const x = d < eps ? (a.vx - b.vx) / relative : (b.x - a.x) / d
      const z = d < eps ? (a.vz - b.vz) / relative : (b.z - a.z) / d
      const closing = (a.vx - b.vx) * x + (a.vz - b.vz) * z
      // The stilt spring adds a bounded rebound. Both the normal impulse
      // and spring compression vanish on a glancing or separating pass.
      const kick = springs && closing > 0 ? .92 * closing + .7 * Math.min(5, closing) : 0
      const separate = (width - d) / 2
      if (closing > .05) {
        contacts.add(a)
        contacts.add(b)
      }
      for (const index of [i, j]) {
        const sign = index === i ? -1 : 1
        const delta = change[index]
        delta.x += sign * separate * x
        delta.z += sign * separate * z
        delta.vx += sign * kick * x
        delta.vz += sign * kick * z
      }
    }
  }
  batch.forEach((p, i) => {
    for (const axis of ['x', 'z', 'vx', 'vz']) p[axis] += change[i][axis]
  })
  return contacts
}

// Five rows of two-unit basalt pontoons. Once the middle column (then
// row) shears off, both banks carry their riders toward the empty seam.
export function deck(e, t = e.finishedAt ?? e.time) {
  const tiles = []
  const spacing = when => 2 - clamp((t - when) / .9, 0, 1)
  const dx = spacing(e.columnFirst ? 6 : 9), dz = spacing(e.columnFirst ? 9 : 6)
  for (let id = 0; id < 25; id++) {
    const col = id % 5 - 2, row = Math.floor(id / 5) - 2
    const first = e.columnFirst ? col : row
    const second = e.columnFirst ? row : col
    const drop = Math.max(Math.abs(col), Math.abs(row)) === 2 ? 3 :
      !first ? 6 : !second ? 9 : first === e.nose ? 12 : 15
    if (t + eps >= drop) continue
    tiles.push({ id, x: col * dx, z: row * dz, y: .052 * Math.sin(id * 3 + t * 2), drop })
  }
  return tiles
}

const beneath = (tiles, p) => tiles.find(tile =>
  Math.abs(p.x - tile.x) <= 1 + eps && Math.abs(p.z - tile.z) <= 1 + eps)

function ferryBot(s, batch, p, bot, random) {
  const e = s.event
  // Some riders react to a long gold vein, others wait for the last
  // red stretch. Reading it too late leaves little room for a detour.
  if (bot.wave !== e.wave) {
    bot.wave = e.wave
    bot.notice = Math.max(.57, .5 + random(s) + bot.error)
  }
  const tiles = deck(e)
  const here = beneath(tiles, p)
  if (!here || here.drop === 15 || here.drop - e.time > bot.notice) return {}
  const route = new Map([[here, null]])
  let best = here, value = -Infinity
  // Flood fill by full shared edge. A path across the empty seam does not
  // become available again until its two banks actually meet.
  for (const tile of route.keys()) {
    const crowd = batch.filter(q => q !== p && distance(q, tile) < 1.5).length
    const merit = tile.drop - .25 * distance(p, tile) - 1.5 * crowd + bot.error * Math.sin(tile.id)
    if (tile.drop > here.drop && merit > value) {
      value = merit
      best = tile
    }
    for (const other of tiles) {
      if (!route.has(other) && distance(tile, other) <= 2 + eps) route.set(other, route.get(tile) || other)
    }
  }
  return approach(p, route.get(best) || best)
}

function ferry(s, batch, moves, dt) {
  const e = s.event
  const old = deck(e, e.time - dt), now = deck(e)
  for (const p of batch) {
    const from = beneath(old, p), to = from && now.find(t => t.id === from.id)
    if (to) {
      p.x += to.x - from.x
      p.z += to.z - from.z
    }
    const drive = steer(p, moves.get(p), 3.65)
    p.vx = drive.x
    p.vz = drive.z
    p.x += p.vx * dt
    p.z += p.vz * dt
  }
  shoulders(batch, false)
  for (const p of batch) {
    const tile = beneath(now, p)
    if (!tile) fall(p, e)
    else {
      p.y = tile.y
      p.drop = tile.drop
    }
  }
  if (old.length !== now.length) e.wave++
  settle(s, batch, old.length !== now.length)
}

export const lipRadius = 5.35, lipHalf = .66
const foldTime = 2.5
const folding = (e, dt) => e.time >= foldTime - eps && e.time - dt < foldTime - eps

export function rampRadius(e, angle) {
  return 3.95 + .32 * Math.cos(3 * angle + e.spin) + .15 * Math.sin(5 * angle + e.spin)
}

export function supported(s, p, rim, time = s.event.time) {
  if (radius(p) <= rim) return true
  if (time >= foldTime - eps) return false
  return s.players.some(({ start }) => {
    const along = p.x * Math.cos(start) + p.z * Math.sin(start)
    const side = p.z * Math.cos(start) - p.x * Math.sin(start)
    return along >= 3 && along <= lipRadius && Math.abs(side) <= lipHalf
  })
}

function springBot(e, batch, p, bot) {
  const r = rampRadius(e, Math.atan2(p.shadowZ, p.shadowX))
  const unsafe = Math.hypot(p.shadowX, p.shadowZ) > r - .45
  if (unsafe || e.time < 1.4) return { ...approach(p, origin), action: unsafe }
  const q = batch.filter(q => q !== p).sort((a, b) => distance(p, a) - distance(p, b))[0]
  if (!q) return approach(p, origin)
  const lead = .24 + bot.error
  return {
    ...approach(p, { x: q.x + q.vx * lead + bot.error, z: q.z + q.vz * lead }, 2),
    action: q.y < .6 && distance(p, q) < 1.7
  }
}

function springs(s, batch, moves, dt) {
  const e = s.event
  const hop = Math.floor((e.time + eps) / 1.2)
  const age = e.time - hop * 1.2
  for (const p of batch) {
    if (hop !== p.hop) p.planted = false
    p.hop = hop
    const input = moves.get(p)
    const landing = !p.planted && age < .84 && input.action && (input.hop == null || input.hop === hop)
    // Cutting a higher hop short compresses the spring more. The boot
    // redirects part of the motion toward the stick on touchdown only.
    const brace = landing ? p.y * .36 : 0
    if (landing) p.planted = true
    p.y = p.planted ? 0 : Math.max(0, 7.6 * age * (.84 - age))
    const drive = steer(p, input, 5.65)
    // Ordinary foot traction is finite, including after a heavy shoulder
    // hit. Already grounded boots cannot cancel that impulse instantly.
    const change = Math.hypot(drive.x - p.vx, drive.z - p.vz)
    const traction = 1 - Math.exp(-(p.y > .02 ? 1.6 : 5.2) * dt)
    const grip = brace + Math.min(traction, 16 * dt / Math.max(.001, change))
    p.vx += (drive.x - p.vx) * grip
    p.vz += (drive.z - p.vz) * grip
    p.x += p.vx * dt
    p.z += p.vz * dt
  }
  const contacts = shoulders(batch, true)
  for (const p of batch) {
    if (contacts.has(p)) p.bump = e.time
    const flight = p.y > 0 ? Math.max(0, .84 - age) : 0
    p.flight = flight
    p.shadowX = p.x + p.vx * flight
    p.shadowZ = p.z + p.vz * flight
    if (!supported(s, p, rampRadius(e, Math.atan2(p.z, p.x)))) fall(p, e)
  }
  settle(s, batch, folding(e, dt))
}

function rainBot(e, p, bot, s, random) {
  if (bot.wave !== e.wave) {
    bot.wave = e.wave
    bot.delay = random(s) < .37 ? .28 : 1.65
  }
  const aim = {
    x: -e.tiltX * 1.4 - p.vx * .28 + bot.error,
    z: -e.tiltZ * 1.4 - p.vz * .28 - bot.error
  }
  const h = e.hail
  if (h && h.at - e.time < bot.delay && distance(aim, h) < e.blast) {
    const away = approach(h, aim, e.blast / Math.max(.1, distance(aim, h)))
    aim.x = h.x + away.x
    aim.z = h.z + away.z
  }
  return approach(p, aim)
}

function rain(s, batch, moves, dt) {
  const e = s.event
  const h = e.hail
  const strike = h && e.time + eps >= h.at
  const torque = 1 - Math.exp(-2.35 * dt)
  for (const key of ['x', 'z']) {
    const mean = batch.reduce((sum, p) => sum + p[key], 0) / batch.length
    const axis = key === 'x' ? 'tiltX' : 'tiltZ'
    e[axis] += (mean / 3.1 - e[axis]) * torque
    if (strike) e[axis] += .84 * h[key] / radius(h)
  }
  const size = Math.max(1, Math.hypot(e.tiltX, e.tiltZ))
  e.tiltX /= size
  e.tiltZ /= size
  for (const p of batch) {
    const drive = steer(p, moves.get(p), 4.3)
    if (p.secured) continue
    const grip = 1 - Math.exp(-3.1 * dt)
    const slope = radius(p) <= e.rim ? .12 : 0
    p.vx += (drive.x + e.tiltX * 3.2 - slope * p.x - p.vx) * grip
    p.vz += (drive.z + e.tiltZ * 3.2 - slope * p.z - p.vz) * grip
    if (strike && distance(p, h) < e.blast) {
      const d = distance(p, h)
      // The stone presses down at the dent. The sideways splash is
      // strongest just outside it, then falls to zero at the marked rim.
      const push = (13 + 10 * Math.min(1, d / .42)) * (1 - (d / e.blast) ** 2)
      const dir = d > eps ? approach(h, p, 1 / d) : polar(Math.atan2(h.z, h.x), 1)
      p.vx += push * dir.x
      p.vz += push * dir.z
      p.bump = e.time
    }
    p.x += p.vx * dt
    p.z += p.vz * dt
  }
  shoulders(batch, false)
  for (const p of batch) {
    p.y = .025 * radius(p) ** 2
    if (!supported(s, p, e.rim)) fall(p, e)
  }
  if (strike) {
    e.dent = h
    e.wave++
    e.hail = e.private.weather[e.wave] ?? null
  }
  settle(s, batch, folding(e, dt) || strike)
}

const arrows = ['↑', '→', '↓', '←']
// Each pulse gives 2.4 seconds to steer, .8 for packets to arrive and
// .3 to see the verdict before the next pulse. All times below use host ticks.
const pulseTicks = 210, liveTicks = 144, transitTicks = 48

export function direction({ x = 0, z = 0 } = {}) {
  if (Math.max(Math.abs(x), Math.abs(z)) < .24) return -1
  return Math.abs(x) > Math.abs(z) ? x > 0 ? 1 : 3 : z > 0 ? 2 : 0
}

function gust(s, inputs, random, wave) {
  const e = s.event, secret = e.private
  const wind = Math.floor(random(s) * 4)
  const bends = Math.floor(random(s) * 3)
  const last = 24 + Math.floor(random(s) * 43)
  secret.changes = []
  let angle = wind
  for (let n = bends; n > 0; n--) {
    angle = (angle + 1 + Math.floor(random(s) * 3)) % 4
    secret.changes.push({ tick: Math.floor(last / n), wind: angle })
  }
  // Public nonce never consumes or exposes the private simulation seed.
  const token = wave + '-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36)
  Object.assign(e, { age: 0, wave, phase: 'live', wind, token })
  secret.axes = s.players.map((p, i) => {
    if (!p.out) p.fin = -1
    return { held: direction(inputs[i]), seq: -1, response: -1, clocked: false }
  })
}

function revise(e, p, axis, input) {
  const timed = input.token !== undefined || input.response !== undefined
  if (timed) {
    const { token, seq, response } = input
    if (token !== e.token || !Number.isSafeInteger(seq) || seq <= axis.seq ||
        !Number.isFinite(response) || response < 0 || response >= liveTicks / 60 ||
        response < axis.response || e.age + 1 / 60 + eps < response ||
        e.age - response > (transitTicks + 1) / 60 + eps) return
    Object.assign(axis, { seq, response, clocked: true })
  } else if (axis.clocked || e.phase !== 'live') return
  const next = direction(input)
  if (next !== -1 && (axis.held !== next || input.fresh || input.released)) p.fin = next
  axis.held = next
}

function vane(s, batch, inputs, random) {
  const e = s.event, secret = e.private
  const tick = Math.round(e.time * 60) - 1
  const wave = Math.floor(tick / pulseTicks), elapsed = tick % pulseTicks
  if (wave !== e.wave) gust(s, inputs, random, wave)
  e.age = elapsed / 60
  if (e.phase === 'reveal') return
  if (elapsed >= liveTicks) e.phase = 'transit'
  if (secret.changes[0]?.tick === elapsed) e.wind = secret.changes.shift().wind
  s.players.forEach((p, i) => {
    if (p.out) return
    const bot = secret.bots[i]
    if (bot) {
      // Observe the visible reed only, then queue a delayed response. A bot
      // can finish copying one bend after another has already appeared.
      if (e.phase !== 'live') return
      if (!elapsed || bot.seen !== e.wind) {
        bot.seen = e.wind
        if (!elapsed) bot.moves = []
        if (!elapsed || random(s) > .27) {
          bot.moves.push({ at: elapsed + 18 + Math.floor(random(s) * 35), fin: e.wind })
        }
      }
      if (bot.moves[0]?.at <= elapsed) p.fin = bot.moves.shift().fin
    } else if (elapsed) revise(e, p, secret.axes[i], inputs[i] || {})
    if (p.fin >= 0) p.angle = (2 - p.fin) * Math.PI / 2
  })
  if (elapsed !== liveTicks + transitTicks) return
  e.phase = 'reveal'
  for (const p of batch) if (p.fin !== e.wind) fall(p, e)
  settle(s, batch, true)
}

export function setup(s, random = seeded) {
  const e = s.event = { time: 0, phase: 'play', wave: 0, cleared: false, done: false, private: {} }
  s.radius = 5.5
  if (s.id === 'faultline') {
    e.columnFirst = random(s) < .5
    e.nose = random(s) < .5 ? -1 : 1
  }
  if (s.id === 'knuckle') e.spin = turn * random(s)
  if (s.id === 'gimbal') {
    Object.assign(e, { tiltX: 0, tiltZ: 0, rim: 4.15, blast: 2.25 })
    e.private.weather = Array.from({ length: 4 }, (_, wave) => ({
      ...polar(turn * random(s), .17 + random(s) * 1.6), at: (wave + 1) * 3.3
    }))
    e.hail = e.private.weather[0]
  }
  if (s.id === 'vane') Object.assign(e, { phase: 'cold', age: 0, wave: -1, wind: -1, token: null })
  const starts = [[-1, 4], [1, -4], [-4, -1], [4, 1], [1, 4], [-1, -4], [-4, 1], [4, -1]]
  e.private.bots = s.players.map((p, i) => {
    const start = turn * (i + .5) / s.players.length
    Object.assign(p, polar(start, s.id === 'vane' ? 3.5 : 4.95), {
      y: 0, vx: 0, vz: 0, angle: -start - Math.PI / 2,
      cooldown: 0, stun: 0, shield: 0, out: 0, score: 0, fellAt: -1
    })
    if (s.id !== 'vane') p.secured = true
    if (s.id === 'faultline') {
      const [x, z] = starts[i]
      Object.assign(p, { x, z, angle: Math.atan2(-x, -z), drop: 3 })
    }
    if (s.id === 'knuckle') Object.assign(p, { start, hop: 0, planted: false, flight: 0, shadowX: p.x, shadowZ: p.z, bump: -1 })
    if (s.id === 'gimbal') Object.assign(p, { start, bump: -1, y: .025 * radius(p) ** 2 })
    if (s.id === 'vane') p.fin = -1
    return i < s.humans ? null : { wait: .24 + .4 * random(s), error: .45 * random(s) - .225, input: {} }
  })
}

export function step(s, inputs, dt, random = seeded) {
  const e = s.event
  e.time = 14 - s.remaining
  if (e.done) return
  const batch = s.players.filter(p => !p.out)
  if (s.id === 'vane') {
    vane(s, batch, inputs, random)
    if (!e.done && !s.remaining) settle(s, batch, false)
    return
  }
  const moves = new Map()
  s.players.forEach((p, i) => {
    if (p.out) return
    const bot = e.private.bots[i]
    if (bot && e.time >= bot.wait) {
      if (s.id === 'faultline') bot.input = ferryBot(s, batch, p, bot, random)
      if (s.id === 'knuckle') bot.input = springBot(e, batch, p, bot)
      if (s.id === 'gimbal') bot.input = rainBot(e, p, bot, s, random)
      bot.wait = s.id === 'faultline' ? e.time + .27 + .28 * random(s) : e.time + .12 + .14 * random(s)
    }
    moves.set(p, bot ? { ...bot.input } : inputs[i] || {})
    if (bot) bot.input.action = false
  })
  if (s.id === 'faultline') ferry(s, batch, moves, dt)
  if (s.id === 'knuckle') springs(s, batch, moves, dt)
  if (s.id === 'gimbal') rain(s, batch, moves, dt)
}

export function cue(s, seat, shared) {
  const e = s.event
  const label = p => {
    if (p.out) return p.score ? 'Last fall' : 'Out'
    if (e.done) return 'Survived'
    if (s.id === 'faultline') return p.drop === 15 ? 'Safe' : 'Breaks in ' + (p.drop - e.time).toFixed(1)
    if (s.id === 'vane') return e.phase === 'cold' ? 'Watch' :
      e.phase === 'reveal' ? 'Clear' : (arrows[p.fin] || 'Aim') + (e.phase === 'transit' ? ' · Wait' : '')
    if (e.time < foldTime && radius(p) > (e.rim ?? rampRadius(e, Math.atan2(p.z, p.x)))) return 'Move in!'
    if (s.id === 'knuckle') return p.planted ? 'Planted' : p.y > .05 ? 'Plant' : 'Spring'
    if (s.id === 'gimbal') return e.hail ? 'Hail in ' + (e.hail.at - e.time).toFixed(1) : 'Hold on'
  }
  return shared ? 'P1 ' + label(s.players[0]) + ' · P2 ' + label(s.players[1]) : label(s.players[seat])
}
