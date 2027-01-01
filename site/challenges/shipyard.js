import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'chime', title: 'Bell Buoys', goal: 'Raise the most buoys!',
    rule: 'Both partners move to line up with a hollow. Cast once. Tune over that shell after it lands. An early strike breaks it. Each tuned buoy earns both helpers 1.',
    control: 'move', horizontal: true, action: 'Cast', jobs: ['Caster', 'Tuner'], unit: 'buoys', lane: false,
    color: 0xc1772b, targets: [10, 10, 8, 8, 10, 12, 14, 16]
  },
  {
    id: 'bore', title: 'Coral Cutters', goal: 'Free your pod first!',
    rule: 'Move to a seam and Chip. Raised seams take three hits. Split up to avoid wasting blows. Cutters get 20 for first in 0.4 s blocks, 18 for finishing or 1 per chip if short.',
    control: 'move', action: 'Chip', jobs: ['Left cutter', 'Right cutter'], unit: 'points', lane: false,
    color: 0xd55d4f, targets: [60, 50, 42, 36, 45, 54, 63, 72]
  },
  {
    id: 'parcelwing', title: 'Kelp Post', goal: 'Deliver the most mail!',
    rule: 'Move to the pod and Send within 1.5 s. Your partner catches in the landing ring. Stamp there in the last 0.5 s of flight or after catching. Helpers get 1 per letter or 2 for heavy mail.',
    control: 'move', horizontal: true, action: 'Send', jobs: ['Sender', 'Receiver'], unit: 'points', lane: false,
    color: 0x228e7d, targets: [10, 10, 8, 8, 10, 12, 14, 16]
  },
  {
    id: 'rebound', title: 'Dock Sparks', goal: 'Sink the other dock!',
    rule: 'Move near an incoming spark. Face up or down and Deflect to pick a return lane. Share two paddles. Three leaks sink a dock. Fewer leaks wins. Defenders get 5 for a win or 2 for a tie.',
    control: 'move', action: 'Deflect', jobs: ['Rear', 'Forward'], unit: 'points', lane: false,
    color: 0x327cc2, targets: [5, 5, 5, 5, 6, 6, 8, 8]
  }
]

const hz = 60, horn = 840
const length = { chime: 204, parcelwing: 276 }
const tides = { chime: 4, parcelwing: 3 }
const clamp = (n, r) => Math.max(-r, Math.min(r, n))
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
const team = (s, i) => s.event.teams[s.players[i].crew]
const first = t => t.seats[0]
const side = c => c ? 1 : -1
const powered = (t, i) => t.tools.some(tool => tool.seat === i)
const resting = (t, i) => i !== first(t) && i !== t.owner
const lastTide = (s, t) => t.wave + 1 === tides[s.id]

export function role(s, i) {
  const t = team(s, i)
  if (s.id === 'bore') return t.seats[0] === i ? 'Left cutter' : t.seats[1] === i ? 'Right cutter' : 'Relief'
  if (s.id === 'rebound') return t.seats[0] === i ? 'Rear' : t.seats[1] === i ? 'Forward' : 'Relief'
  // Both partners performed the second job. Waiting is only a live status.
  if (resting(t, i) && !t.done && s.event.phase === 'live') return lastTide(s, t) ? 'Watch' : 'Next'
  if (s.id === 'chime') return first(t) === i ? 'Caster' : 'Tuner'
  return first(t) === i ? 'Sender' : 'Receiver'
}

export function actionWave(s, i) {
  return length[s.id] ? team(s, i).wave : s.players[i].jobWave
}

export function controlsFor(s, i) {
  const t = team(s, i), e = s.event, lead = i === first(t)
  let action = ''
  if (e.phase !== 'live' || e.ended != null || t.done ||
    lastTide(s, t) && resting(t, i)) return { control: 'watch', action }
  if (s.id === 'chime' && !t.result) {
    if (lead && t.cast == null) action = 'Cast'
    if (i === t.owner && t.tune == null) action = 'Tune'
  }
  if (s.id === 'parcelwing' && !t.result) {
    if (lead && t.sent == null && t.age < 90) action = 'Send'
    if (i === t.owner && t.stamp == null) action = 'Stamp'
  }
  if (t.tools && powered(t, i) && !s.players[i].cooldown && t.release == null) {
    action = s.id === 'bore' ? 'Chip' : 'Deflect'
  }
  return { control: action ? 'move' : 'steer', action }
}

function startTeam(s, seats) {
  const e = s.event, crew = e.teams.length
  const t = { seats, score: 0, wave: 0, age: 0, done: false }
  e.teams.push(t)
  seats.forEach((i, k) => {
    const p = s.players[i]
    Object.assign(p, { crew, helped: false, score: 0, shield: 0, cooldown: 0, stun: 0,
      vx: 0, vz: 0, y: 0, angle: k ? 0 : Math.PI, x: k ? 1.15 : -1.15,
      z: [1.55, -1.55, -2.5][k], strike: -99 })
    if (s.id === 'chime') Object.assign(p, { moved: false, homeX: p.x })
    if (length[s.id]) return
    p.jobWave = 0
    if (s.id === 'bore') Object.assign(p, { x: [-.85, .85, 0][k], z: 1.95, angle: Math.PI })
    else {
      const x = side(crew) * [3.8, 1.4, 2.8, 2][k], z = [0, 0, 2.55, -2.55][k]
      Object.assign(p, { x, z, homeX: x, homeZ: z, angle: -side(crew) * Math.PI / 2,
        lane: k % 2 ? 1 : -1, moved: false })
    }
  })
  if (length[s.id]) {
    t.total = 0
    beginTide(s, t)
  } else {
    t.tools = seats.slice(0, 2).map(seat => ({ seat, ready: 0 }))
    t.waiting = seats.slice(2)
    if (s.id === 'bore') {
      Object.assign(t, { chips: 0, release: null, finish: null })
      collar(s, t)
    } else t.leaks = 0
  }
}

function assign(s) {
  const seats = s.players.map((_, i) => i)
  if (s.event.swapped) [seats[0], seats[1]] = [1, 0]
  s.event.teams = []
  if (s.id === 'rebound') startTeam(s, seats.splice(0, Math.ceil(seats.length / 2)))
  else while (seats.length > 3) startTeam(s, seats.splice(0, 2))
  startTeam(s, seats)
}

export function setup(s, random = seeded) {
  const course = [], bots = []
  const e = s.event = { tick: 0, time: 0, phase: 'live', swapped: false, first: null, private: { course, bots } }
  s.radius = 5.45
  const flip = () => random(s) < .5 ? -1 : 1
  if (s.id === 'parcelwing') {
    const heavy = Math.floor(tides.parcelwing * random(s))
    for (let i = 0; i < tides.parcelwing; i++) course.push({ value: i === heavy ? 2 : 1, wind: flip() * 1.35, drift: flip() })
  }
  if (s.id === 'chime') for (let i = 0; i < tides.chime; i++) course.push(random(s) * 2 * Math.PI)
  if (s.id === 'bore') {
    const start = Math.floor(random(s) * 4), dir = flip()
    for (let i = 0; i < 3; i++) course.push((start + dir * i + 4) % 4)
  }
  if (s.id === 'rebound') {
    const target = random(s) < .5 ? 0 : 1, lane = flip()
    e.balls = [serve(target, lane, 0), serve(1 - target, -lane, 48)]
  }
  for (let i = s.humans; i < s.players.length; i++) {
    bots[i] = Array.from({ length: 24 }, () => ({
      delay: 13 + Math.floor(14 * random(s)), aim: random(s), slip: random(s)
    }))
  }
  assign(s)
}

export function swapJobs(s) {
  if (s.practice && s.humans === 1 && s.phase === 'ready' && s.event.tick === 0) {
    s.event.swapped = !s.event.swapped
    assign(s)
  }
  return s
}

function beginTide(s, t) {
  const plan = s.event.private.course[t.wave]
  t.owner = t.seats[1 + t.wave % (t.seats.length - 1)]
  t.age = 0
  t.result = ''
  for (const i of t.seats.slice(1)) s.players[i].z = i === t.owner ? -1.55 : -2.5
  if (s.id === 'chime') Object.assign(t, { tilt: plan, shell: null, cast: null, tune: null })
  else Object.assign(t, plan, { flight: plan.value === 1 ? 126 : 120, sent: null, stamp: null, caught: false })
  track(s, t)
}

function track(s, t) {
  if (s.id === 'chime') {
    const offset = 1.15 * Math.sin(t.tilt + t.age / 36)
    t.hollows = [-2.3 + offset, offset, 2.3 + offset]
    t.focus = 1 + Math.round(clamp((s.players[first(t)].x - offset) / 2.3, 1))
  } else if (t.sent == null) {
    t.pod = t.drift * 2.15 * Math.sin((t.age - 43) / 34)
    t.landing = clamp(t.pod + t.wind, 2.85)
  }
}

function bank(s, t, result, value) {
  t.result = result
  t.total += value
  for (const i of [first(t), t.owner]) {
    s.players[i].helped = true
    s.players[i].shield = .4
  }
}

function tide(s, t, inputs) {
  const e = s.event, a = first(t), b = t.owner
  const x = s.players[a].x, y = s.players[b].x
  const cast = inputs[a].action, strike = inputs[b].action
  if (!t.result && s.id === 'chime') {
    // Resolve both contacts against the shell that was visible before this step.
    if (strike) {
      t.tune = e.tick
      if (t.shell == null || !s.players[b].moved || Math.abs(y - t.hollows[t.shell]) > reach.chime) t.result = 'broken'
      else bank(s, t, 'tuned', 1)
    }
    if (cast) {
      t.cast = e.tick
      if (s.players[a].moved && Math.abs(x - t.hollows[t.focus]) <= reach.chime) t.shell = t.focus
      else t.result = 'broken'
    }
  } else if (!t.result) {
    if (cast) {
      if (Math.abs(x - t.pod) <= reach.pod) t.sent = e.tick
      else t.result = 'lost'
    }
    const left = t.sent == null ? Infinity : t.sent + t.flight - e.tick
    const inside = Math.abs(y - t.landing) <= reach.landing
    if (strike) {
      t.stamp = e.tick
      if (left > 30 || !inside && !t.caught) t.result = 'lost'
    }
    if (left === 0) {
      t.caught = inside
      if (!inside) t.result = 'lost'
    }
    if (t.caught && t.stamp != null && !t.result) bank(s, t, 'stamped', t.value)
    if (t.sent == null && t.age === 89) t.result = 'lost'
  }
  if (++t.age === length[s.id]) {
    if (lastTide(s, t)) t.done = true
    else {
      t.wave++
      beginTide(s, t)
    }
  } else track(s, t)
}

export const reach = { chime: .76, pod: .88, landing: .91, bore: 1, rebound: 1.08 }

function collar(s, t) {
  t.seams = [-2.25, -.9, .9, 2.25].map((x, i) => {
    const hp = s.event.private.course[t.wave] === i ? 3 : 1
    return { x, z: i === 0 || i === 3 ? .64 : -.74, hp, max: hp }
  })
}

export function seamIndex(t, p) {
  let target = -1, best = reach.bore
  t.seams.forEach((seam, index) => {
    const d = distance(seam, p)
    if (seam.hp && d <= best) {
      best = d
      target = index
    }
  })
  return target
}

// A spent feed travels with its recharge clock. Even two hits in one
// step can never leave more than two tools in circulation.
function spend(s, t, i, ticks, handoff) {
  const tool = t.tools.find(tool => tool.seat === i)
  tool.ready = s.event.tick + ticks
  s.players[i].jobWave++
  if (handoff && t.waiting.length) {
    tool.seat = t.waiting.shift()
    t.waiting.push(i)
    s.players[tool.seat].jobWave++
  }
}

function charge(s, t) {
  for (const i of t.seats) s.players[i].cooldown = 0
  for (const tool of t.tools) {
    s.players[tool.seat].cooldown = Math.max(0, tool.ready - s.event.tick - 1) / hz
  }
}

function bore(s, t, inputs) {
  const e = s.event
  if (t.release != null) {
    if (e.tick === t.release) {
      t.wave++
      t.release = null
      collar(s, t)
      for (const i of t.seats) s.players[i].jobWave++
    }
    return
  }
  const hits = new Set()
  for (const i of t.seats) {
    if (!inputs[i].action) continue
    const p = s.players[i], index = seamIndex(t, p)
    spend(s, t, i, 39, index !== -1)
    if (index === -1) continue
    hits.add(index)
    p.shield = .24
    p.helped = true
  }
  for (const index of hits) {
    t.seams[index].hp--
    t.chips++
  }
  if (t.chips === 18) {
    t.finish = e.tick
    t.release = e.tick + 30
    e.first ??= Math.floor(e.tick / 24)
    t.done = true
  } else if (hits.size && t.chips % 6 === 0) t.release = e.tick + 30
}

function serve(target, lane, start, fromX = 0, fromZ = -lane * 1.65) {
  const end = start + 120 + Math.round(14 * Math.abs(fromX))
  return { x: fromX, z: fromZ, fromX, fromZ, start, end, target, lane }
}

export function sparkAt(b, tick) {
  const progress = Math.min(1, Math.max(0, (tick - b.start) / (b.end - b.start)))
  const sign = side(b.target), x = b.fromX + progress * (4.6 * sign - b.fromX)
  const lane = b.lane * 1.65
  if (x * sign < 0) {
    const u = 1 - x / b.fromX
    return { x, z: b.fromZ + (-lane - b.fromZ) * u * u }
  }
  const u = Math.abs(x) / 4.6
  const vane = b.fromX === 0 ? b.fromZ : -lane
  return { x, z: lane + (vane - lane) * (1 - u) ** 2 }
}

export function deflectable(s, i, visibleTick = s.event.tick) {
  const p = s.players[i], e = s.event
  let target = -1, best = reach.rebound
  e.balls.forEach((b, j) => {
    if (b.target !== p.crew || visibleTick < b.start || b.x * side(p.crew) < 0) return
    const d = distance(p, b)
    if (d <= best) {
      best = d
      target = j
    }
  })
  return target
}

function rebound(s, inputs) {
  const e = s.event
  const shots = new Map()
  for (const t of e.teams) for (const i of t.seats) {
    if (!inputs[i].action) continue
    const p = s.players[i], j = deflectable(s, i, e.tick - 1)
    spend(s, t, i, 60, true)
    if (!p.moved || j < 0) continue
    p.shield = .3
    p.helped = true
    const prior = shots.get(j), b = e.balls[j]
    if (!prior || distance(p, b) < distance(prior, b)) shots.set(j, p)
  }
  // Last-step interceptions use the visible position. Resolve both lips
  // together before deciding whether a third leak has ended the contest.
  e.balls.forEach((b, j) => {
    if (shots.has(j)) {
      const p = shots.get(j)
      e.balls[j] = serve(1 - b.target, p.lane, e.tick, b.x, b.z)
    } else if (e.tick >= b.end) {
      const dock = e.teams[b.target]
      dock.leaks = Math.min(3, dock.leaks + 1)
      e.balls[j] = serve(1 - b.target, -b.lane, e.tick + 48)
    } else Object.assign(b, sparkAt(b, e.tick))
  })
  if (e.teams.some(t => t.leaks >= 3)) e.ended = e.tick
}

function move(s, i, u) {
  const p = s.players[i], e = s.event
  let x = Number.isFinite(u.x) ? clamp(u.x, 1) : 0
  let z = !length[s.id] && Number.isFinite(u.z) ? clamp(u.z, 1) : 0
  const norm = Math.max(1, Math.hypot(x, z))
  x /= norm
  z /= norm
  const speed = s.id === 'rebound' ? 3.85 : 4.5
  const beforeX = p.x, beforeZ = p.z
  p.x = clamp(p.x + x * speed / hz, s.id === 'rebound' ? 4.6 : 3)
  if (s.id === 'chime' && Math.abs(p.x - p.homeX) > .01) p.moved = true
  if (s.id === 'bore') p.z = clamp(p.z + z * speed / hz, 2.2)
  if (s.id === 'rebound') {
    p.z = clamp(p.z + z * speed / hz, 2.9)
    const sign = side(p.crew)
    p.x = sign * Math.max(.32, sign * p.x)
    if (Math.abs(z) >= .25) p.lane = Math.sign(z)
    if (Math.hypot(p.x - p.homeX, p.z - p.homeZ) >= .3) p.moved = true
  }
  p.vx = (p.x - beforeX) * 3 * hz / speed
  p.vz = (p.z - beforeZ) * 3 * hz / speed
  if (!length[s.id] && (x || z)) p.angle = Math.atan2(x, z)
  if (u.action) p.strike = e.tick
}

const aim = (dx, dz = 0, action = false) => {
  const scale = Math.max(.075, Math.hypot(dx, dz))
  return { x: dx / scale, z: dz / scale, action }
}

function cutBot(s, i, t) {
  const p = s.players[i], e = s.event
  const plan = e.private.bots[i][t.chips]
  if (e.tick < plan.delay || t.release != null) return {}
  let target, best = Infinity
  for (const q of t.seams) {
    if (!q.hp) continue
    const d = distance(p, q)
    const reserved = t.seats.some(j => j !== i && powered(t, j) && distance(s.players[j], q) + .15 < d)
    const cost = d + (reserved ? 4 : 0) - .15 * q.hp
    if (cost < best) {
      best = cost
      target = q
    }
  }
  if (!target) return {}
  const close = distance(p, target) < .84
  const tap = plan.slip < .13 && e.tick - p.strike > 53 || close && e.tick - p.strike >= 32 + plan.delay
  return aim(target.x - p.x, target.z - p.z, tap)
}

function paddleBot(s, i, t) {
  const e = s.event, p = s.players[i]
  // Reserve a different incoming lane for each paddle. Waiting partners
  // shadow uncovered branches before receiving the next spent tool.
  const available = t.tools.map(tool => tool.seat)
  const incoming = e.balls.filter(b => b.target === p.crew).sort((a, b) => a.end - b.end)
  for (const b of incoming) {
    const plan = e.private.bots[i][Math.floor(b.start / 48)]
    if (e.tick < b.start + plan.delay) continue
    const point = sparkAt(b, b.end - 22)
    available.sort((a, b) => distance(s.players[a], point) - distance(s.players[b], point))
    if (available.shift() !== i) continue
    if (plan.slip < .26) return aim(point.x - p.x, -point.z - p.z)
    if (b.end - e.tick < 42 && distance(p, b) < .97) {
      const other = e.teams[1 - p.crew]
      const gap = lane => Math.min(...other.seats.map(j => Math.abs(s.players[j].z - lane * 1.65)))
      return { z: gap(1) > gap(-1) ? 1 : -1, action: true }
    }
    return aim(point.x - p.x, point.z - p.z)
  }
  const k = t.seats.indexOf(i)
  return aim(side(p.crew) * (k ? 1.75 : 3.5) - p.x, (k % 2 ? 1 : -1) * 1.6 - p.z)
}

function bot(s, i) {
  const t = team(s, i), p = s.players[i], e = s.event
  if (s.id === 'bore') return cutBot(s, i, t)
  if (s.id === 'rebound') return paddleBot(s, i, t)
  const plan = e.private.bots[i][t.wave]
  if (t.age < plan.delay || t.result) return {}
  const lead = first(t) === i, miss = plan.slip < .16 && t.wave > 0
  if (s.id === 'chime') {
    const slot = lead ? Math.floor(plan.aim * 3) : t.shell ?? t.focus
    const dx = t.hollows[slot] - p.x
    const ready = lead ? t.age > plan.delay + 30 : t.shell != null && e.tick - t.cast >= plan.delay
    return aim(dx, 0, miss ? t.age === plan.delay : ready && Math.abs(dx) < .53)
  }
  const dx = (lead ? t.pod : t.landing) - p.x
  const ready = lead ? t.age >= 32 && Math.abs(dx) < .73 :
    t.sent != null && t.sent + t.flight - e.tick < 24 && Math.abs(dx) < .8
  return aim(dx, 0, miss ? t.age === plan.delay : ready)
}

function settle(s) {
  const e = s.event
  for (const t of e.teams) {
    if (length[s.id]) t.score = t.total
    if (s.id === 'bore') t.score = !t.finish ? Math.min(17, t.chips) : Math.floor(t.finish / 24) === e.first ? 20 : 18
    if (s.id === 'rebound') {
      const other = e.teams.find(q => q !== t)
      if (t.seats.some(i => s.players[i].helped)) {
        t.score = t.leaks < other.leaks ? 5 : t.leaks === other.leaks ? 2 : 0
      }
    }
    for (const i of t.seats) if (s.players[i].helped) s.players[i].score = t.score
  }
  delete e.private
  e.phase = 'reveal'
}

export function step(s, inputs, dt) {
  const e = s.event
  if (e.tick >= horn) return
  const orders = s.players.map((p, i) => {
    const { control } = controlsFor(s, i)
    if (control === 'watch') return {}
    const u = i < s.humans ? inputs[i] || {} : bot(s, i)
    const action = !!u.action && !u.alt && (u.wave === undefined || u.wave === actionWave(s, i)) &&
      control === 'move'
    return { x: u.x, z: u.z, action }
  })
  e.time = ++e.tick / hz
  s.players.forEach((p, i) => {
    p.shield = Math.max(0, p.shield - 1 / hz)
    move(s, i, orders[i])
  })
  if (e.ended == null) {
    if (s.id === 'rebound') rebound(s, orders)
    for (const t of e.teams) {
      if (t.done) continue
      if (length[s.id]) tide(s, t, orders)
      else {
        if (s.id === 'bore') bore(s, t, orders)
        charge(s, t)
      }
    }
  }
  if (e.tick === horn) settle(s)
}

function hint(s, i) {
  const t = team(s, i), p = s.players[i], e = s.event
  const steer = x => x < p.x ? '←' : '→'
  if (s.id === 'bore') {
    if (e.phase === 'reveal' && e.first == null) return 'Most cleared'
    if (e.phase === 'reveal' && !t.finish) return t.chips + '/18'
    if (t.finish) return 'Pod free!'
    if (t.release != null) return 'Clear!'
    if (!powered(t, i)) return 'Next cutter'
    if (p.cooldown) return 'Cooling'
    return seamIndex(t, p) < 0 ? 'Find seam' : 'Chip!'
  }
  if (s.id === 'rebound') {
    if (e.ended != null || e.phase === 'reveal') return e.teams.map(q => q.leaks).join(' – ') + ' leaks'
    if (!powered(t, i)) return 'Next paddle'
    if (!p.moved) return 'Cover a lane'
    if (p.cooldown) return 'Recharge'
    if (deflectable(s, i) >= 0) return 'Deflect!'
    return 'Cover ' + (p.lane < 0 ? '↑' : '↓')
  }
  if (t.result || t.done) return (t.result || 'Miss') + ' · ' + t.total
  if (resting(t, i)) return lastTide(s, t) ? 'Watch P' + (t.owner + 1) : 'Next · P' + (t.owner + 1) + ' up'
  if (s.id === 'chime') {
    const at = t.hollows[t.shell ?? t.focus]
    if (!p.moved) return 'Slide ' + steer(at)
    if (i === first(t) && t.cast != null) return 'Cast set'
    const name = i === first(t) ? 'Cast' : t.shell == null ? 'Wait' : 'Tune'
    return name + (Math.abs(at - p.x) <= reach.chime ? '!' : ' ' + steer(at))
  }
  if (i === first(t)) return t.sent != null ? 'Sent' : Math.abs(p.x - t.pod) <= reach.pod ? 'Send!' : 'Send ' + steer(t.pod)
  if (t.caught) return 'Stamp!'
  if (Math.abs(p.x - t.landing) > reach.landing) return 'Catch ' + steer(t.landing)
  if (t.stamp != null) return 'Stay!'
  return t.sent != null && t.sent + t.flight - e.tick <= 30 ? 'Stamp!' : 'Wait'
}

export function cue(s, seat, shared) {
  return shared ? 'P1 ' + hint(s, 0) + ' · P2 ' + hint(s, 1) : hint(s, seat)
}
