import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'gondola', title: 'Gondola Gap', goal: 'Jump across four freight trays!',
    rule: 'Walk left or right. Tap Jump to land on a level tray. A fall ends your run. Reach the tower for 6 points if first or 5 later. Times tie in 0.4 s blocks. Short of the tower, earn 1 per tray.',
    control: 'move', horizontal: true, action: 'Jump', unit: 'points', lane: false,
    color: 0xc47b2f, targets: [17, 14, 10, 9, 11, 13, 15, 17]
  },
  {
    id: 'vapor', title: 'Vent Crawl', goal: 'Reach the hatch ahead of the frost!',
    rule: 'Steer uphill. Ride the sliding shutters or walk around the water. Falling or touching frost before the hatch ends your run. Everyone who escapes earns 5 points.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0x268d89, targets: [15, 15, 10, 10, 15, 15, 20, 20]
  },
  {
    id: 'tiller', title: 'Tiller Twins', goal: 'Race the canal in a reed boat!',
    rule: 'Tap Pump together once per pulse. Lean to take the inside line. Coast to avoid scraping. Helpers earn 6 for first, 5 for finishing later or 1 per bend if short. Times tie in 0.4 s blocks.',
    control: 'move', horizontal: true, action: 'Pump', unit: 'points', lane: false,
    color: 0x4b8ac0, targets: [14, 14, 11, 10, 13, 15, 18, 20]
  },
  {
    id: 'warren', title: 'Warren Wardens', goal: 'Keep roots out of the nursery!',
    rule: 'Split up and tap Prune near a root. Wait 1 second between cuts. A breach ends your run. Pruners earn 6 for an intact nursery. If all fall, pruners on the last crews standing earn 5.',
    control: 'move', action: 'Prune', unit: 'points', lane: false,
    color: 0x729637, targets: [12, 12, 10, 10, 10, 12, 12, 12]
  }
]

const hz = 60, horn = 840, close = 792, eps = 1e-8
const clamp = (v, n = 1) => Math.max(-n, Math.min(n, v))
const axis = v => Number.isFinite(v) ? clamp(v) : 0
const band = tick => Math.floor(tick / 24)
const towards = (x, z, speed) => {
  const scale = Math.max(Math.hypot(x, z), speed / hz)
  return { x: x / scale, z: z / scale }
}
const axes = input => {
  const x = axis(input?.x), z = axis(input?.z)
  const length = Math.max(1, Math.hypot(x, z))
  return { x: x / length, z: z / length }
}

// The shared pilot rig reaches a full stride at speed three. Count only
// walking relative to the support, excluding swing, shutter and boat travel.
function stride(p, x = 0, z = 0) {
  p.vx = Math.abs(x) < eps ? 0 : 3 * clamp(x)
  p.vz = Math.abs(z) < eps ? 0 : 3 * clamp(z)
}

export function setup(s, random = seeded) {
  const e = s.event = { tick: 0, time: 0, phase: 'live', first: null,
    private: { bots: s.players.map(() => null), history: [] } }
  s.radius = 5.45
  const size = s.players.length
  if (s.id === 'tiller' || s.id === 'warren') {
    e.teams = []
    for (let i = 0; i < Math.floor(size / 2); i++) {
      const seats = [i * 2, i * 2 + 1]
      if (size === 2 * i + 3) seats.push(size - 1)
      const t = { seats, score: 0 }
      if (s.id === 'tiller') Object.assign(t, {
        distance: 0, speed: 0, rudder: 0, roll: 0, bends: 0, scrapes: 0, scrape: -60,
        wave: 0, surge: 0, finish: null
      })
      else Object.assign(t, { cuts: 0, breach: null, retract: [0, 0, 0] })
      e.teams.push(t)
      for (const seat of seats) Object.assign(s.players[seat], { crew: i, helped: false })
    }
  }
  s.players.forEach((p, i) => {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: Math.PI, shield: 0,
      cooldown: 0, stun: 0, score: 0, finish: null })
    if (s.id === 'gondola') Object.assign(p, { tray: 0, jump: null, fallen: null, lift: 0, landed: 0 })
    if (s.id === 'vapor') Object.assign(p, { caught: null, caughtTick: null, rider: -1 })
    if (s.id === 'tiller') Object.assign(p, { pump: -84, lean: 0 })
    if (s.id === 'warren') {
      const seats = e.teams[p.crew].seats
      Object.assign(p, { x: (seats.indexOf(i) - (seats.length - 1) / 2) * .62,
        z: .76, intent: -1, cut: -60 })
    }
    if (i >= s.humans) {
      // Latencies and mistakes only. Bot decisions use the visible courses.
      e.private.bots[i] = Array.from({ length: 10 }, () => ({
        wait: 12 + Math.floor(random(s) * 14), miss: random(s), bias: random(s) * 2 - 1
      }))
    }
  })
}

// Surface coordinates are local to a pilot's crossing. Positive x is right.
// Deck height at boot x is (x - deck.x) * tan(bank).
export function trayAt(index, time) {
  if (index === 0 || index === 5) return { x: 0, half: index ? 1.65 : 2.3, bank: 0, dx: 0, steep: false }
  const phase = (time - [0, 2.7, 3.8, 5, 6.1][index]) * Math.PI / 1.4
  const bank = .68 * Math.sin(2 * phase)
  return { x: 1.6 * Math.sin(phase), half: .8 * Math.cos(bank), bank,
    dx: 1.6 * Math.PI / 1.4 * Math.cos(phase), steep: Math.abs(bank) > .59 }
}

export function stepGondola(p, input, tick) {
  stride(p)
  if (p.fallen != null || p.finish != null) return
  const time = tick / hz, x = axis(input.x)
  if (p.jump == null && input.action) {
    p.jump = tick - 1
    p.lift = p.y
    p.angle = Math.PI
  }
  if (p.jump == null) {
    const prev = trayAt(p.tray, (tick - 1) / hz), now = trayAt(p.tray, time)
    const before = (p.x - prev.x) / Math.cos(prev.bank)
    const walk = clamp(before + 2.85 * x / hz, p.tray ? .8 : 2.3)
    p.x = now.x + walk * Math.cos(now.bank)
    p.y = (p.x - now.x) * Math.tan(now.bank) || 0
    if (tick < close) stride(p, (walk - before) * hz / 2.85)
    if (p.vx) p.angle = Math.sign(p.vx) * Math.PI / 2
    return
  }
  const a = (tick - p.jump) / 42
  p.x += x * .85 / hz
  p.z = -2 * (p.tray + a)
  const deck = trayAt(p.tray + 1, (p.jump + 42) / hz)
  const landing = clamp(p.x - deck.x, deck.half) * Math.tan(deck.bank)
  p.y = (1 - a) * p.lift + a * landing + 4.8 * a * (1 - a)
  if (a < 1) return
  p.jump = null
  if (deck.steep || Math.abs(p.x - deck.x) > deck.half + eps) p.fallen = tick
  else {
    p.landed = tick
    if (++p.tray === 5) p.finish = tick
  }
}

// Channel depths measure distance uphill, i.e. -z. The edge path is always
// dry on the indicated side. Shutters slide continuously underneath riders.
export const channels = [{ start: 1.8, end: 2.9, side: -1 }, { start: 5.1, end: 6.2, side: 1 }]
export const pipes = [{ x: -.93, d: .32 }, { x: .93, d: 7.68 }, { x: 1.93, d: 3.44 }, { x: -1.93, d: 4.56 }]
export const shutterHalf = .67, detour = 1.75, pipeRadius = .23
export const shutterAt = (i, time) => -channels[i].side * .9 * Math.sin((time - channels[i].start - .3) * Math.PI / 1.65)
export const frostAt = time => .76 * time - 2
export const groundAt = d => d * .18

// First fraction of a step at which the signed gap closes, including
// contact exactly at the endpoint. Infinity means no contact.
const crossing = (start, end) => start <= eps ? 0 : end > eps ? Infinity : Math.min(1, start / (start - end))

export function hatchResult(x0, x1, d0, d1, ice0, ice1) {
  const frost = crossing(d0 - ice0, d1 - ice1)
  // Intersect the two half planes at the sides of the hatch as well as
  // its front. Walking sideways into the opening also counts.
  const enter = Math.max(crossing(8 - d0, 8 - d1), crossing(x0 - .42, x1 - .42), crossing(-x0 - .42, -x1 - .42))
  if (enter <= 1 && enter <= frost + eps && Math.abs(x0 + (x1 - x0) * enter) <= .42 + eps &&
      d0 + (d1 - d0) * enter >= 8 - eps) return 'escaped'
  if (frost <= 1) return 'frost'
}

export function stepVapor(p, input, tick) {
  stride(p)
  if (p.caught || p.finish != null) return
  const move = axes(input)
  const t0 = (tick - 1) / hz, t1 = tick / hz
  const d0 = -p.z, x0 = p.x
  // A small shoulder extends beside the hatch. Running past the opening
  // without crossing it still does not qualify, even ahead of the frost.
  let d = Math.max(0, Math.min(8.2, d0 - move.z / hz))
  let x = clamp(x0 + move.x / hz, 2.45)
  for (const pipe of pipes) {
    const dx = x - pipe.x, dz = d - pipe.d
    const r = Math.hypot(dx, dz)
    if (r >= pipeRadius || !r) continue
    x = pipe.x + dx * pipeRadius / r
    d = pipe.d + dz * pipeRadius / r
  }
  const walkX = x - x0
  p.rider = -1
  for (const [i, c] of channels.entries()) {
    if (Math.max(d0, d) <= c.start + eps || Math.min(d0, d) >= c.end - eps) continue
    const a = d === d0 ? 0 : Math.max(0, Math.min(1, ((d > d0 ? c.start : c.end) - d0) / (d - d0)))
    const b = d === d0 ? 1 : Math.max(0, Math.min(1, ((d > d0 ? c.end : c.start) - d0) / (d - d0)))
    const on = x0 + (x - x0) * a, off = x0 + (x - x0) * b
    const start = shutterAt(i, t0 + a / hz), end = shutterAt(i, t0 + b / hz)
    if (Math.abs(on - start) <= shutterHalf + eps && Math.abs(off - start) <= shutterHalf + eps) {
      x += end - start
      if (d > c.start + eps && d < c.end - eps) p.rider = i
    } else if (Math.min(c.side * on, c.side * off) < detour - eps) p.caught = 'water'
  }
  const result = hatchResult(x0, x, d0, d, frostAt(t0), frostAt(t1))
  if (result === 'escaped') p.finish = tick
  else if (result === 'frost') p.caught = 'frost'
  if (p.caught) p.caughtTick = tick
  p.x = x
  p.z = -d || 0
  p.y = groundAt(d)
  if (!p.caught && !p.finish && tick < close) stride(p, walkX * hz, (d0 - d) * hz)
  if (move.x || move.z) p.angle = Math.atan2(move.x, move.z)
}

function crossingBot(id, p, tick, plans) {
  if (p.finish || p.fallen || p.caught) return {}
  if (id === 'gondola') {
    const plan = plans[p.tray]
    if (tick <= p.landed + plan.wait) return {}
    const deck = trayAt(p.tray + 1, (tick - 1) / hz)
    // Estimate the next position from current swing and velocity. Misread
    // swings bias the estimated landing, including the small air correction.
    const dt = .7 - (p.jump == null ? 0 : (tick - 1 - p.jump) / hz)
    const omega = Math.PI / 1.4
    const aim = deck.x * Math.cos(dt * omega) + deck.dx * Math.sin(dt * omega) / omega
    const error = aim - p.x + plan.bias * (plan.miss < .12 ? 1.2 : .24)
    return { x: clamp(error * 5), action: p.jump == null && Math.abs(error) < .54 &&
      (p.tray === 4 || Math.abs(deck.bank) < .4) }
  }
  const plan = plans[0]
  if (tick <= plan.wait) return {}
  const d = -p.z
  // Cross the long path when the shutter is moving away and the bot
  // hesitates. A late start can cost the short path its boarding window.
  if (plan.around == null) plan.around = shutterAt(0, (tick - 1) / hz) > .16 && plan.bias < .2
  if (plan.around) {
    const aim = [[-1.99, 1.79], [-1.99, 2.91], [1.99, 5.09], [1.99, 6.21], [0, 8]]
    const [x, depth] = aim.find(([, end]) => d < end - eps) || aim.at(-1)
    return towards(x - p.x, d - depth, 1)
  }
  // Allow for ordinary reaction variation and the occasional misjudged swing.
  const wait = 36 + Math.round(plan.bias * (plan.miss < .21 ? 18 : 9))
  if (d >= 1.7 - eps && tick <= 102 + wait) return {}
  if (p.rider !== -1) return { z: -1 }
  return towards(-p.x, -Math.min(.7, 8 - d), 1)
}

// Copy only the fields changed by the two private movement functions. Never
// rewind a pilot's inventory, board progress, input queue or score.
function copyMotion(to, from) {
  to.x = from.x
  to.y = from.y
  to.z = from.z
  to.vx = from.vx
  to.vz = from.vz
  to.angle = from.angle
  to.finish = from.finish
  if (from.tray != null) {
    to.tray = from.tray
    to.jump = from.jump
    to.landed = from.landed
    to.fallen = from.fallen
    to.lift = from.lift
  } else {
    to.rider = from.rider
    to.caught = from.caught
    to.caughtTick = from.caughtTick
  }
}

// Keep the last 48 steps host-only. Re-simulate only the affected interval
// on late changes. A release can arrive before an earlier movement packet.
function replay(e, p, seat, input, move) {
  const stopped = p.finish ?? p.fallen ?? p.caughtTick
  if (stopped != null && e.tick - stopped > 48) {
    e.private.history[seat] = null
    return
  }
  const history = e.private.history[seat] ??= { past: new Map(), changes: new Map(), seq: -1, stick: {} }
  const edges = Array.isArray(input.edges) ? input.edges : []
  history.stream ||= Array.isArray(input.edges)
  const end = Math.min(close, e.tick)
  let from = e.tick
  for (const edge of edges) {
    if (!Number.isSafeInteger(edge?.seq) || edge.seq < 0 || !Number.isFinite(edge.response) || edge.response < 0) continue
    const at = Math.floor(edge.response * hz + eps) + 1
    if (at < 1 || at > end || e.tick - at > 48 || history.changes.has(edge.seq)) continue
    const before = history.past.get(at)
    if (edge.seq <= (before?.seq ?? history.seq)) continue
    history.changes.set(edge.seq, { at, seq: edge.seq, x: axis(edge.x), z: axis(edge.z), action: edge.action === true })
    from = Math.min(from, at)
  }
  if (from < e.tick) {
    const before = history.past.get(from)
    copyMotion(p, before.pose)
    history.seq = before.seq
    history.stick = before.stick
  }
  const changes = [...history.changes.values()].sort((a, b) => a.at - b.at || a.seq - b.seq)
  let cursor = 0
  while (cursor < changes.length && changes[cursor].at < from) cursor++
  for (let tick = from; tick <= end; tick++) {
    const frame = history.past.get(tick) ?? { pose: {} }
    copyMotion(frame.pose, p)
    frame.stick = history.stick
    frame.seq = history.seq
    history.past.set(tick, frame)
    let action = false
    while (cursor < changes.length && changes[cursor].at === tick) {
      const change = changes[cursor++]
      if (change.seq <= history.seq) continue
      history.seq = change.seq
      history.stick = change
      action ||= change.action
    }
    // Retain neutral opening frames in case the first change arrives late.
    move(p, history.stream ? { x: history.stick.x, z: history.stick.z, action } : input, tick)
  }
  history.past.delete(e.tick - 48)
  for (const change of changes) if (change.at <= e.tick - 48) history.changes.delete(change.seq)
}

function crossings(s, inputs) {
  const e = s.event, gondola = s.id === 'gondola'
  const move = gondola ? stepGondola : stepVapor
  e.phase = e.tick === horn ? 'reveal' : e.tick >= close ? 'transit' : 'live'
  s.players.forEach((p, i) => {
    const input = inputs[i] || {}
    if (i < s.humans) replay(e, p, i, input, move)
    else if (e.tick <= close) move(p, crossingBot(s.id, p, e.tick, e.private.bots[i]), e.tick)
  })
  if (e.tick < horn) return
  const finishes = s.players.filter(p => p.finish != null).map(p => band(p.finish))
  e.first = finishes.length ? Math.min(...finishes) : null
  for (const p of s.players) {
    if (gondola) p.score = p.finish ? (band(p.finish) === e.first ? 6 : 5) : p.tray
    else if (p.finish) p.score = 5
    else p.caught ||= 'timeout'
  }
}

export const bends = [
  { start: 3.1, end: 5.3, turn: -1, curve: .29 },
  { start: 7.4, end: 9.9, turn: 1, curve: .42 },
  { start: 12.7, end: 15.2, turn: -1, curve: .35 }
]
export const finishLine = 17

function tillerBot(s, t, seat, wave) {
  const plan = s.event.private.bots[seat][wave]
  const bend = bends[t.bends], tick = s.event.tick
  const close = bend && bend.start - t.distance < t.speed * .62
  const partner = s.players[t.seats.find(i => i !== seat)]
  if (!plan.cadence) {
    const last = partner.pump - (wave - 1) * 84
    plan.cadence = wave && last >= 1 && last <= 84 ? Math.max(plan.wait, Math.min(80, last + Math.round(plan.bias * 6))) : plan.wait
  }
  const deliberate = plan.miss > .18
  const coast = close && deliberate && (t.speed + 1.25) ** 2 * bend.curve > 2.25
  return { x: close && deliberate ? bend.turn : 0,
    action: tick - wave * 84 === plan.cadence && !coast }
}

function row(s, t, inputs) {
  if (t.finish != null) return
  const tick = s.event.tick, size = t.seats.length
  const wave = t.wave = Math.floor((tick - 1) / 84)
  const orders = t.seats.map(i => i < s.humans ? inputs[i] || {} : tillerBot(s, t, i, wave))
  let thrust = 0, lean = 0
  t.seats.forEach((seat, j) => {
    const p = s.players[seat], input = orders[j]
    p.lean = axis(input.x)
    lean += p.lean
    if (!input.action || p.pump > wave * 84 || (input.wave != null && input.wave !== wave)) return
    // Every participating pair adds exactly one synchrony bonus. A full
    // simultaneous stroke has the same impulse for a duo and a trio.
    const nearby = t.seats.filter(i => s.players[i].pump > wave * 84 && tick - s.players[i].pump <= 21).length
    thrust += .8 / size + .5 * nearby / (size * (size - 1) / 2)
    p.pump = tick
    p.helped = true
  })
  t.surge = thrust || Math.max(0, t.surge - .04)
  t.speed = (t.speed + thrust) * Math.exp(-.45 / hz)
  t.rudder = lean / size
  const bend = bends[t.bends]
  const inside = bend && t.distance >= bend.start
  const outward = inside ? -bend.turn * bend.curve * t.speed ** 2 : 0
  if (inside && t.speed > .15) {
    for (const seat of t.seats) {
      const p = s.players[seat]
      if (p.lean * bend.turn > .2) p.helped = true
    }
  }
  t.roll += (outward + t.rudder * .9 - t.roll) * .095
  if (Math.abs(t.roll) > 1.1 && tick - t.scrape > 30) {
    t.scrapes++
    t.scrape = tick
    t.speed *= .35
    t.roll = 0
  }
  // The unsteered boat travels a longer arc around the outside of a
  // bend. Both pilots leaning inward gives full forward progress.
  const insideLine = inside ? Math.max(0, bend.turn * t.rudder) : 1
  t.distance += t.speed * (.68 + .32 * insideLine) / hz
  if (inside && t.distance >= bend.end) t.bends++
  if (t.distance >= finishLine) {
    t.distance = finishLine
    t.finish = tick
  }
}

export const tunnels = [{ x: -1, z: 0 }, { x: 0, z: -.75 }, { x: 1, z: 0 }]
export const reach = .3
const runSpeed = 1.25 / .7
const distance = (p, i) => Math.hypot(p.x - tunnels[i].x, p.z - tunnels[i].z)

// Equal-sized crews see the same growth. Nearby warnings can overlap.
// The three numbered slots per wave fit in one small bit mask.
const growth = [[1], [0, 2], [1, 2], [0, 1], [0, 2]]
const deadlines = [180, 360, 540, 660, 828]
export function rootsAt(t, tick) {
  const roots = []
  deadlines.forEach((due, wave) => {
    const start = due - 156
    if (tick < start || tick > due) return
    for (let lane = 0; lane < 3; lane++) {
      if (!growth[wave].includes(lane) && !(wave && t.seats.length === 3)) continue
      const id = 3 * wave + lane
      if (!(t.cuts & 1 << id)) roots.push({ lane, start, due, id })
    }
  })
  return roots
}

function pruneBot(s, t, seat, roots, reserved) {
  const p = s.players[seat], tick = s.event.tick
  const plan = s.event.private.bots[seat]
  const choices = roots.filter(root => tick >= root.start + plan[Math.floor(root.id / 3)].wait)
  choices.sort((a, b) => a.due - b.due || distance(p, a.lane) - distance(p, b.lane))
  const root = choices.find(r => !reserved.has(r.lane))
  if (!root) return {}
  const lane = root.lane, target = tunnels[lane]
  reserved.add(lane)
  // Telegraph the chosen lane before committing. Re-aiming after a
  // partner takes a tip also takes time, so splitting up saves ground.
  const aim = plan[Math.floor(root.id / 3)]
  if (aim.id !== root.id) {
    aim.id = root.id
    aim.ready = tick + Math.ceil(aim.wait * 1.5)
  }
  if (tick < aim.ready) return { intent: lane }
  const action = tick >= t.retract[lane] && distance(p, lane) < (aim.miss < .13 ? .39 : .22)
  return { ...towards(target.x - p.x, target.z - p.z, runSpeed), action, intent: lane }
}

function defend(s, t, inputs) {
  if (t.breach != null) return
  const tick = s.event.tick, roots = rootsAt(t, tick)
  const reserved = new Set()
  for (const seat of t.seats) {
    const p = s.players[seat]
    if (seat < s.humans && p.intent >= 0 && p.cooldown <= .25) reserved.add(p.intent)
  }
  const orders = t.seats.map(i => i < s.humans ? inputs[i] || {} : pruneBot(s, t, i, roots, reserved))
  t.seats.forEach((seat, i) => {
    const p = s.players[seat], move = axes(orders[i])
    const x = p.x, z = p.z
    p.x = clamp(p.x + runSpeed * move.x / hz, 1.4)
    p.z = clamp(p.z + runSpeed * move.z / hz, 1.1)
    stride(p, (p.x - x) * hz / runSpeed, (p.z - z) * hz / runSpeed)
    if (move.x || move.z) p.angle = Math.atan2(move.x, move.z)
    const near = { x: p.x + move.x * .45, z: p.z + move.z * .45 }
    const aim = roots.slice().sort((a, b) => distance(near, a.lane) - distance(near, b.lane))[0]
    const goal = aim && (Math.hypot(move.x, move.z) > .15 || distance(p, aim.lane) <= reach)
    p.intent = seat < s.humans ? (goal ? aim.lane : -1) : (orders[i].intent ?? -1)
    p.cooldown = Math.max(0, p.cut + 60 - tick) / hz
    if (!orders[i].action || p.cooldown) return
    p.cut = tick
    p.cooldown = 1
    const root = roots.find(r => distance(p, r.lane) <= reach && tick >= t.retract[r.lane])
    if (!root) return
    t.retract[root.lane] = tick + 120
    t.cuts |= 1 << root.id
    p.helped = true
  })
  if (roots.some(r => tick === r.due && !(t.cuts & 1 << r.id))) t.breach = tick
  if (t.breach || tick === horn) for (const seat of t.seats) stride(s.players[seat])
}

function settleTeams(s) {
  const e = s.event
  const finished = e.teams.filter(t => t.finish != null)
  if (finished.length) e.first = Math.min(...finished.map(t => band(t.finish)))
  const intact = e.teams.some(t => t.breach == null)
  const last = Math.max(0, ...e.teams.filter(t => t.cuts).map(t => t.breach))
  for (const t of e.teams) {
    if (s.id === 'tiller') t.score = t.finish ? (band(t.finish) === e.first ? 6 : 5) : t.bends
    else if (!t.breach) t.score = 6
    else if (!intact && t.cuts && t.breach === last) t.score = 5
    for (const seat of t.seats) {
      const p = s.players[seat]
      if (p.helped) p.score = t.score
    }
  }
}

export function step(s, inputs, dt) {
  const e = s.event
  if (e.tick >= horn) return
  e.time = ++e.tick / hz
  if (!e.teams) crossings(s, inputs)
  else for (const t of e.teams) {
    if (s.id === 'tiller') row(s, t, inputs)
    else defend(s, t, inputs)
  }
  if (e.tick === horn) {
    if (e.teams) settleTeams(s)
    delete e.private
    e.phase = 'reveal'
  }
}

function hint(s, i) {
  const e = s.event, p = s.players[i]
  if (s.id === 'gondola') {
    if (p.finish) return 'Tower!'
    if (e.phase === 'reveal' && e.first == null) return 'Farthest crossing'
    if (p.fallen) return 'Fell · ' + p.tray + '/4'
    if (e.phase !== 'live') return p.tray + '/4'
    if (p.jump != null) return 'In flight'
    const deck = trayAt(p.tray + 1, e.time + .7)
    if (deck.steep) return 'Wait'
    return Math.abs(deck.x - p.x) < deck.half ? 'Jump!' : deck.x > p.x ? 'Right' : 'Left'
  }
  if (s.id === 'vapor') {
    if (p.finish) return 'Escaped'
    if (p.caught) return 'Caught'
    if (e.phase === 'transit') return 'Checking'
    return p.rider >= 0 ? 'Ride!' : -p.z < 6.2 ? 'Cross uphill' : 'Hatch!'
  }
  const t = e.teams[p.crew]
  if (s.id === 'tiller') {
    if (t.finish) return 'Finish!'
    if (t.scrape > e.tick - 24) return 'Scrape!'
    const bend = bends[t.bends]
    const lean = bend && bend.start - t.distance < t.speed * .85
    if (lean) return bend.turn < 0 ? 'Lean ←' : 'Lean →'
    return p.pump > t.wave * 84 ? 'Pumped' : 'Pump!'
  }
  if (t.breach) return 'Breach!'
  if (e.phase === 'reveal') return 'Intact!'
  if (p.cooldown) return 'Reopen'
  const roots = rootsAt(t, e.tick)
  if (roots.some(r => distance(p, r.lane) <= reach && e.tick >= t.retract[r.lane])) return 'Prune!'
  return roots.length ? 'Split up' : 'Watch'
}

export function cue(s, seat, shared) {
  const a = hint(s, shared ? 0 : seat)
  if (!shared) return a
  const b = hint(s, 1)
  return a === b ? a : 'P1 ' + a + ' · P2 ' + b
}
