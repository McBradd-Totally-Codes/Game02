import { random, replayPrivate } from './fair.js'

export const games = [
  {
    id: 'guyline', title: 'Ribbon Rise', goal: 'Climb to the highest buckle!',
    rule: 'Choose left or right, then Leap to the next open loop. Your glove remembers the side. Leap straight up if that side repeats. A closed end drops you to a lower loop or the net. Only your last secure height counts.',
    control: 'move', horizontal: true, action: 'Leap', unit: 'notches', lane: false,
    color: 0x217a80, targets: [60, 52, 48, 44, 55, 66, 77, 88]
  },
  {
    id: 'drumskin', title: 'Drum Kites', goal: 'Send the most kites soaring!',
    rule: 'Strike just before each knot reaches the drum. The rim takes a sixth of a second to rise. Watch the speed as the line pulls tight. Only your first strike on each of eight lines counts. Each kite earns one point.',
    control: 'tap', action: 'Strike', unit: 'kites', lane: false,
    color: 0xad4d1b, targets: [16, 14, 12, 10, 13, 15, 18, 20]
  },
  {
    id: 'postmark', title: 'Postmark', goal: 'Land closest to the wax seal!',
    rule: 'Aim left or right against the wind. Up tightens the cords for a longer shot. Down eases them. Center to keep your settings. Send once in the first 12 seconds. Closest to the seal in whole centimeters earns 6. Other landings on the canopy earn 3.',
    control: 'move', action: 'Send', unit: 'pts', lane: false,
    color: 0xb23761, targets: [15, 12, 12, 12, 15, 18, 21, 24]
  },
  {
    id: 'skywhale', title: 'Whale Crew', goal: 'Pump the most air as a pair!',
    rule: 'Pump again each time your bellows rise. Both pilots can pump at once. Every stroke pulls your strap one tooth. Live totals can change. Each pilot who helped a leading pair earns 5, including ties. A spare pump bot fills an odd pair.',
    control: 'tap', action: 'Pump', unit: 'pts', lane: false,
    color: 0x4e58a7, targets: [10, 10, 10, 10, 10, 10, 10, 10]
  }
]

const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
const axis = x => Number.isFinite(x) ? clamp(x, -1, 1) : 0
const lerp = (a, b, t) => a + (b - a) * t
const base = () => ({ x: 0, y: 0, z: 0, angle: 0, vx: 0, vz: 0, stun: 0,
  shield: 0, cooldown: 0, strike: -99, miss: -99, score: 0 })

// The indexed rungs include the net. During descent the hand reaches out
// to the closed end first, then catches the first open loop below launch.
export function buckle(e, index, side = e.rungs[index].side, tick = 0) {
  const y = e.rungs[index].height
  return { x: side ? side * 1.35 + .1 * Math.sin(tick * .045 + y * .33) : 0, y, z: 0 }
}

export function glove(e, p) {
  const start = buckle(e, p.grip, undefined, p.tick), jump = p.leap
  if (!jump) return start
  const end = buckle(e, jump.to, undefined, p.tick)
  const t = clamp((p.tick - jump.at) / jump.duration, 0, 1)
  const arc = 4 * t * (1 - t)
  if (jump.hit) return { x: lerp(start.x, end.x, t), y: lerp(start.y, end.y, t) + arc * .95, z: 0 }
  const closed = buckle(e, p.grip + 1, jump.side, p.tick)
  const crest = .4
  const u = t < crest ? t / crest : (t - crest) / (1 - crest)
  const from = t < crest ? start : closed, to = t < crest ? closed : end
  return { x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, t < crest ? u * (2 - u) : u * u), z: 0 }
}

function climb(e, p, input) {
  const x = axis(input.x)
  if (Math.abs(x) >= .25) p.hand = Math.sign(x)
  if (!p.leap && input.action && p.hand) {
    let to = p.grip + 1
    const hit = e.rungs[to].side === p.hand
    if (!hit) {
      to = Math.max(0, p.grip - 1)
      while (to && e.rungs[to].side !== p.hand) to--
    }
    p.leap = { at: p.tick, to, side: p.hand, duration: hit ? 30 : 44, hit }
  }
  const jump = p.leap
  if (jump && p.tick - jump.at === jump.duration) {
    p.grip = jump.to
    p.height = e.rungs[jump.to].height
    p[jump.hit ? 'strike' : 'miss'] = p.tick
    p.leap = null
  }
  Object.assign(p, glove(e, p))
}

// Each line passes once through x=0 at the height of the drum center.
// The rim sweeps .08 m per tick. Its cloth extends .48 m each side,
// giving six ticks of margin either side of a centered rebound.
const lineIndex = tick => Math.min(7, Math.floor(tick / 99))
const drumReach = .48
export function drumPose(e, p, tick = p.tick) {
  const slot = lineIndex(tick), age = tick - slot * 99
  const { at, kind } = e.lines[slot], delta = at - tick
  const t = Math.min(1, age / (at - slot * 99))
  const u = kind === 0 ? t + .12 * t * (1 - t) :
    kind === 1 ? t + .04 * Math.sin(t * Math.PI * 2) : t - .38 * t * (1 - t)
  const hit = !!(p.kites & (1 << slot))
  const after = Math.max(0, -delta)
  const knot = {
    x: 4 * (1 - u) + (hit ? .052 : -.02) * Math.min(20, after),
    y: (1 - u) * (1 + 3.2 * u) + (hit ? .12 : -.09) * Math.min(20, after),
    z: 0
  }
  const elapsed = tick - p.swung[slot]
  const spent = p.swung[slot] >= 0 && elapsed >= 0
  const rim = { x: 0, y: spent ? .08 * clamp(Math.min(elapsed - 10, 30 - elapsed), -10, 10) : -.8,
    z: spent && elapsed > 20 && elapsed < 40 ? -.6 : 0 }
  return { slot, age, delta, hit, spent, rim, knot, reach: drumReach }
}

function strikeDrum(e, p, input) {
  const slot = lineIndex(p.tick - 1), at = e.lines[slot].at
  if (input.action && p.swung[slot] < 0) p.swung[slot] = p.tick
  if (p.tick !== at) return
  const { knot, rim, reach } = drumPose(e, p)
  // Only the upward sweep can launch a kite. The return stroke folds
  // behind the silk and cannot provide another chance on this pass.
  if (Math.hypot(knot.x - rim.x, knot.y - rim.y, knot.z - rim.z) <= reach + 1e-9) {
    p.kites |= 1 << slot
    p.count++
    p.strike = p.tick
  } else p.miss = p.tick
}

// The sling points down the -z axis. Bearing increases clockwise.
// The pennant shows the horizontal drift after a full 72-tick flight.
const radius = angle => 1.44 + .095 * Math.cos(12 * angle)
export function canopyRim(e, angle) {
  const r = radius(angle)
  return { x: e.seal.x + r * Math.cos(angle), z: e.seal.z + r * Math.sin(angle) }
}

export function letter(e, p, tick = p.tick) {
  const t = p.sent == null ? 0 : clamp((tick - p.sent) / 72, 0, 1)
  return {
    x: t * p.range * Math.sin(p.bearing) + e.wind * t * t,
    y: (1 - t) * (.25 + 4.3 * t),
    z: -t * p.range * Math.cos(p.bearing)
  }
}

function send(e, p, input) {
  if (p.sent == null && p.tick <= 720) {
    const x = axis(input.x), z = axis(input.z), scale = Math.max(1, Math.hypot(x, z))
    p.bearing = clamp(p.bearing + .006 * x / scale, -.65, .65)
    p.range = clamp(p.range - .02 * z / scale, 2.5, 5.7)
    if (input.action) {
      p.sent = p.tick
      p.locked = true
    }
  }
  if (p.sent == null || p.tick !== p.sent + 72) return
  const { x, z } = letter(e, p)
  p.landing = { x, z }
  const dx = x - e.seal.x, dz = z - e.seal.z, d = Math.hypot(dx, dz)
  if (d <= radius(Math.atan2(dz, dx)) + 1e-10) {
    // Subtracting two metre positions can put an exact half-centimetre
    // a few ulps below the boundary. Round that boundary upward as usual.
    p.cm = Math.round(d * 100 + 1e-10)
    p.strike = p.tick
  } else p.miss = p.tick
}

// This is deliberately an allowlist. Even the time of a launch and any
// future feedback fields must stay local until the last replay settles.
export function maskPostmark(p) {
  const visible = base()
  for (const key of ['points', 'node', 'laps', 'bonus', 'badge', 'cores', 'credits', 'gear',
    'guard', 'miles', 'assists', 'visits', 'wins', 'hits']) {
    if (Object.hasOwn(p, key)) visible[key] = p[key]
  }
  return visible
}

function pump(p, input) {
  if (input.action && p.tick - p.strike >= 8) {
    p.pumps++
    p.strike = p.tick
  }
}

export function whaleCrew(s, i) {
  const { players, event: e } = s, p = players[i]
  const own = p.pumps, partner = (players[p.partner] ?? e.ghost).pumps
  let best = 0
  for (let j = 0; j < players.length; j += 2) {
    if (j === i || j + 1 === i) continue
    const sum = players[j].pumps + (players[j + 1] ?? e.ghost).pumps
    best = Math.max(best, sum)
  }
  return { own, partner, total: own + partner, best }
}

export function advancePrivate(id, e, p, input, tick) {
  if (tick < 1 || tick > 792) return
  p.tick = tick
  if (id === 'guyline') climb(e, p, input)
  if (id === 'drumskin') strikeDrum(e, p, input)
  if (id === 'postmark') send(e, p, input)
  if (id === 'skywhale') pump(p, input)
}

function drawCourse(id, e, draw) {
  if (id === 'guyline') {
    e.rungs = [{ height: 0, side: 0 }]
    for (let n = 1; n <= 31; n++) {
      const last = e.rungs.at(-1)
      const repeat = n > 2 && last.side === e.rungs[n - 2].side
      const side = repeat ? -last.side : draw() < .5 ? -1 : 1
      e.rungs.push({ side, height: last.height + (draw() < .45 ? 1 : 2) })
    }
  }
  if (id === 'drumskin') {
    const offset = Math.floor(draw() * 3)
    e.lines = Array.from({ length: 8 }, (_, i) => {
      const kind = (offset + i + Math.floor(i / 3)) % 3
      const time = [50, 72, 60][kind] + Math.floor(draw() * 13)
      return { at: i * 99 + time, kind }
    })
  }
  if (id === 'postmark') {
    e.seal = { x: draw() * 1.8 - .9, z: -4 }
    e.wind = (draw() < .5 ? -1 : 1) * (.12 + .33 * draw())
  }
}

const bellows = () => ({ pumps: 0, tick: 0, strike: -99 })
function brain(seed) {
  return { seed, observe: 1, pending: null, stick: {}, slot: -1 }
}

export function setup(s, rng = random) {
  const n = s.players.length
  const draw = () => rng(s)
  const e = s.event = { tick: 0, time: 0, phase: 'live', wave: 0, private: { bots: [] } }
  s.radius = 5.5
  drawCourse(s.id, e, draw)
  const virtual = s.id === 'skywhale' && n % 2 === 1
  if (s.id === 'skywhale') e.ghost = virtual ? bellows() : null
  s.players.forEach((p, i) => {
    Object.assign(p, base(), { tick: 0 })
    if (s.id === 'guyline') Object.assign(p, { grip: 0, height: 0, hand: 0, leap: null })
    if (s.id === 'drumskin') Object.assign(p, { x: -1.2, kites: 0, count: 0, swung: Array(8).fill(-99) })
    if (s.id === 'postmark') Object.assign(p, {
      bearing: 0, range: 3.1, sent: null, locked: false, landing: null, cm: null
    })
    if (s.id === 'skywhale') Object.assign(p, bellows(), { partner: (i ^ 1) < n ? (i ^ 1) : -1 })
  })
  // A bot's mistakes depend only on its own stream and visible station.
  for (let i = 0; i < n + Number(virtual); i++) {
    e.private.bots.push(i < s.humans ? null : brain(Math.floor(draw() * 4294967296)))
  }
}

// Watch the next buckle, the current knot or the marks on the catapult.
// Decisions reach the controls several ticks later and never inspect peers.
function observe(id, e, p, bot) {
  const draw = () => random(bot)
  const delay = 4 + Math.floor(draw() * 6)
  const due = p.tick + delay
  const rest = id === 'skywhale' ? Math.floor(4 * p.tick / 792 + draw() * 6) : Math.floor(draw() * 9)
  bot.observe += 12 + Math.min(8, rest)
  if (bot.pending) return
  if (id === 'skywhale') {
    bot.pending = { due: Math.max(due, p.strike + 10), action: true }
  } else if (id === 'guyline' && !p.leap) {
    const next = e.rungs[p.grip + 1].side
    const repeated = p.grip >= 2 && e.rungs[p.grip].side === e.rungs[p.grip - 1].side
    const x = draw() < (repeated ? .18 : .07) ? -next : next
    bot.pending = { due, action: true, x }
  } else if (id === 'drumskin') {
    const { knot, slot, age, spent } = drumPose(e, p)
    if (spent || age < 4 || knot.x <= 0 || slot === bot.slot) return
    const speed = (drumPose(e, p, p.tick - 4).knot.x - knot.x) / 4
    const estimate = knot.x / speed
    if (estimate > 39) return
    bot.slot = slot
    const swing = p.tick + Math.round(estimate + 16 * (draw() - .5)) - 10
    bot.pending = { due: Math.max(due, swing), action: true }
  } else if (id === 'postmark' && !p.locked) {
    if (!bot.aim) {
      const x = e.seal.x - e.wind * (.6 + draw() * .8)
      bot.aim = {
        bearing: Math.atan2(x, -e.seal.z) + (draw() - .5) * .13,
        range: Math.hypot(x, e.seal.z) + (draw() - .55) * .76
      }
    }
    const trim = bot.aim.bearing - p.bearing, tighten = bot.aim.range - p.range
    if (Math.abs(trim) > .055) bot.pending = { due, x: Math.sign(trim) * .55 }
    else if (Math.abs(tighten) > .18) bot.pending = { due, z: -Math.sign(tighten) * .55 }
    else bot.pending = { due, action: true }
  }
}

function automatic(id, e, p, i) {
  const bot = e.private.bots[i]
  if (e.tick >= bot.observe) observe(id, e, p, bot)
  const order = bot.pending
  if (!order || e.tick < order.due) return bot.stick
  bot.pending = null
  bot.stick = { x: order.x ?? 0, z: order.z ?? 0 }
  return order.action ? { ...bot.stick, action: true } : bot.stick
}

function settle(s) {
  const { id, players } = s
  const nearest = id === 'postmark' ? Math.min(...players.map(p => p.cm ?? Infinity)) : null
  players.forEach((p, i) => {
    if (id === 'guyline') p.score = p.height
    if (id === 'drumskin') p.score = p.count
    if (id === 'postmark') p.score = p.cm == null ? 0 : p.cm === nearest ? 6 : 3
    if (id === 'skywhale') {
      const { own, total, best } = whaleCrew(s, i)
      p.score = own > 0 && total >= best ? 5 : 0
    }
  })
}

export function step(s, inputs = [], dt, rng = random) {
  const { id, event: e, players } = s
  if (e.tick >= 840) return
  e.tick++
  e.time = e.tick / 60
  const botStep = (p, i) => {
    if (e.tick <= 792) advancePrivate(id, e, p, automatic(id, e, p, i), e.tick)
  }
  players.forEach((p, i) => {
    if (i < s.humans) replayPrivate(id, e, p, i, inputs[i] ?? {}, advancePrivate)
    else botStep(p, i)
  })
  if (e.ghost) botStep(e.ghost, players.length)
  if (e.tick === 792) e.phase = 'transit'
  if (e.tick === 840) {
    settle(s)
    e.phase = 'reveal'
    delete e.private
  }
}

export const role = () => ''
export const actionWave = () => 0

export function controlsFor(s, i) {
  const { id, event: e } = s, p = s.players[i]
  const { control, action } = games.find(game => game.id === id)
  if (!e?.phase) return { control, action }
  if (e.phase !== 'live' || p.tick >= 792 ||
      id === 'postmark' && (p.locked || p.tick >= 720) ||
      id === 'drumskin' && p.swung[lineIndex(p.tick)] >= 0) return { control: 'watch', action: '' }
  if (id === 'guyline' && p.leap) return { control: 'steer', action: '' }
  return { control, action }
}

export function cue(s, i, shared) {
  const { id, event: e } = s
  function status(seat) {
    const p = s.players[seat]
    if (p.tick == null) return ''
    if (id === 'guyline') {
      const hand = p.hand < 0 ? '←' : p.hand > 0 ? '→' : 'Choose a hand'
      return p.height + ' · ' + (p.tick >= 792 ? 'Secured' : p.leap && !p.leap.hit ? 'Miss' : hand)
    }
    if (id === 'drumskin') {
      const progress = p.count + '/8'
      if (p.tick >= 792) return progress + ' kites'
      const { delta, spent, hit } = drumPose(e, p)
      return progress + ' · ' + (delta <= 0 ? hit ? 'Kite up!' : 'Miss' : spent ? 'Swing' : 'Watch the knot')
    }
    if (id === 'postmark') {
      if (p.landing) return p.cm == null ? 'Off canopy' : p.cm + ' cm'
      if (p.locked) return 'Sent'
      if (p.tick >= 720) return 'Time up'
      return '← → Aim · ↑ ↓ Range · ' + Math.ceil((720 - p.tick) / 60) + 's'
    }
    const { own, partner, total } = whaleCrew(s, seat)
    return (e.phase === 'reveal' ? '' : 'Live ') + own + ' + ' +
      (p.partner === -1 ? 'bot ' : '') + partner + ' = ' + total
  }
  return shared ? 'P1 ' + status(0) + ' · P2 ' + status(1) : status(i)
}
