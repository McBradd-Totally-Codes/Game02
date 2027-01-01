import { random, raceScores, replayPrivate } from './orchard.js'

const award = ' First 0.4 s finish group earns 6, later finishers 5. No finish earns 0.'
export const games = [
  {
    id: 'branchline', title: 'Branch Line', goal: 'Bank through the bends to reach the summit!',
    rule: 'Steer or Puff to start. Lean into turns to avoid scraping the wall. Puff on straights. Coast 0.9 s to refill one chamber. Emptying the last folds your sail for 1.3 s.' + award,
    control: 'move', horizontal: true, action: 'Puff', unit: 'points', lane: false,
    color: 0x187f81, targets: [19, 16, 16, 16, 21, 26, 31, 36]
  },
  {
    id: 'husk', title: 'Husk Express', goal: 'Time your gear changes to reach the bell first!',
    rule: 'Tap once to launch. Tap Gear up each time the teeth mesh. An early tap makes you slip and locks the lever for 0.55 s. If the teeth pass, tap anyway to change gears.' + award,
    control: 'tap', action: 'Gear up', unit: 'points', lane: false,
    color: 0xad582c, targets: [19, 16, 16, 16, 21, 26, 31, 36]
  },
  {
    id: 'windstitch', title: 'Windstitch', goal: 'Balance across three ribs to the canopy!',
    rule: 'Lean left or right to pick a rib. Walk up or back down. The short rib banks outward. Stop walking to lean against the gust. A slip costs 0.8 s and returns you to the fork.' + award,
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0x618026, targets: [19, 16, 16, 16, 21, 26, 31, 36]
  },
  {
    id: 'barkecho', title: 'Bark Echo', goal: 'Ride three rising sap lines out of the trunk!',
    rule: 'Steer to a siphon and tap Ride. Flick and release to pick center. Bubbles reveal each route for everyone. A loop costs 1.15 s. Steer again at each pool.' + award,
    control: 'move', horizontal: true, action: 'Ride', unit: 'points', lane: false,
    color: 0x8f529f, targets: [19, 16, 16, 16, 21, 26, 31, 36]
  }
]

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const axis = v => Number.isFinite(v) ? clamp(v, -1, 1) : 0
const side = v => Math.abs(v) < .3 ? 0 : Math.sign(v)
const live = 792, horn = 840
export const role = () => ''
export const actionWave = (s, i) => s.id === 'barkecho' ? s.players[i].attempt : 0

export function controlsFor(s, i) {
  const p = s.players[i]
  if (s.event.phase !== 'live' || p.finish) return { control: 'watch', action: '' }
  if (s.id === 'husk') return p.cooldown || p.huskGear === 4 ?
    { control: 'watch', action: '' } : { control: 'tap', action: 'Gear up' }
  if (s.id === 'branchline' && !p.fold) return { control: 'move', action: 'Puff' }
  if (s.id === 'barkecho' && !p.ride) return { control: 'move', action: 'Ride' }
  return { control: 'steer', action: '' }
}

export function setup(s, rng = random) {
  const e = s.event = { tick: 0, time: 0, phase: 'live', wave: 0, private: { bots: [] } }
  s.radius = 5.6
  const sign = () => rng(s) < .5 ? -1 : 1
  if (s.id === 'branchline') {
    const dir = sign()
    e.length = 86
    // [end station, signed curvature]. Two bends and a rising spiral.
    e.track = [[12, 0], [24, dir * (.09 + rng(s) * .03)], [34, 0],
      [46, -dir * (.11 + rng(s) * .035)], [53, 0], [81, dir * (.15 + rng(s) * .02)], [86, 0]]
  } else if (s.id === 'husk') {
    e.height = 75
    e.teeth = [0, 76 + Math.floor(rng(s) * 68), 154 + Math.floor(rng(s) * 154),
      245 + Math.floor(rng(s) * 212)]
  } else if (s.id === 'windstitch') {
    e.short = [sign(), sign(), sign()]
    e.gusts = [140, 380].map(start => ({ start: start + Math.floor(rng(s) * 94), dir: sign() }))
  } else {
    e.private.rises = Array.from({ length: 3 }, () => Math.floor(rng(s) * 3))
    e.marks = Array.from({ length: 3 }, () => [null, null, null])
  }
  s.players.forEach((p, i) => {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, stun: 0, shield: 0,
      cooldown: 0, strike: -99, miss: -99, tick: 0, finish: null, score: 0 })
    if (s.id === 'branchline') Object.assign(p, { distance: 0, offset: 0, speed: 0,
      air: 3, coast: 0, fold: 0, rub: 0 })
    if (s.id === 'husk') Object.assign(p, { huskGear: 0, rpm: 0, shaft: 0, turns: 0 })
    if (s.id === 'windstitch') Object.assign(p, { junction: 0, side: 0, distance: 0, offset: 0 })
    if (s.id === 'barkecho') Object.assign(p, { junction: 0, attempt: 0, line: -1,
      ride: 0, held: 0, steered: false })
    if (i >= s.humans) e.private.bots[i] = {
      wait: 9 + Math.floor(rng(s) * 20), skill: rng(s), input: {}, target: -1
    }
  })
}

// Forward is -Z, positive yaw turns right. width is the channel half-width.
export function branchPoint(e, distance, offset = 0) {
  const d = clamp(distance, 0, e.length)
  let prev = 0, curve = 0, yaw = 0, x = 0, z = 0
  for (const [end, k] of e.track) {
    curve = k
    const arc = Math.min(end, d) - prev, a = yaw + arc * k
    x += k ? (Math.cos(yaw) - Math.cos(a)) / k : arc * Math.sin(yaw)
    z -= k ? (Math.sin(a) - Math.sin(yaw)) / k : arc * Math.cos(yaw)
    yaw = a
    if (d < end) break
    prev = end
  }
  const width = 1.95 - .4 * clamp((d - 46) / 7, 0, 1)
  return { x: x + offset * Math.cos(yaw), z: z + offset * Math.sin(yaw),
    y: Math.max(0, d - 53) * .21, yaw, curve, width }
}

export const hullRadius = .36
function sail(e, p, input) {
  const bank = axis(input.x)
  if (!p.speed && !input.action && !bank) return
  const channel = branchPoint(e, p.distance)
  if (input.action && !p.fold && p.air) {
    p.strike = p.tick
    p.coast = 0
    p.speed = Math.min(.196, p.speed + .058)
    if (--p.air === 0) p.fold = 78
  } else if (p.air < 3 && ++p.coast === 54) {
    p.coast = 0
    p.air++
  }
  const cruise = p.distance >= 53 ? .121 : .134
  p.speed += p.fold ? (.061 - p.speed) * .051 : (cruise - p.speed) * .029
  p.angle += (bank * .48 - p.angle) * .28
  // The nose banks before the hull slides. At speed, the same turn needs
  // more countersteer, and a folded sail has less lateral authority.
  p.vx = .83 * p.vx + Math.sin(p.angle) * p.speed * (p.fold ? .085 : .17)
    - 2.05 * channel.curve * p.speed ** 2
  p.distance = Math.min(e.length, p.distance + p.speed * Math.cos(p.angle))
  p.offset += p.vx
  const limit = branchPoint(e, p.distance).width - hullRadius
  p.rub = 0
  if (Math.abs(p.offset) > limit) {
    p.rub = Math.sign(p.offset)
    p.miss = p.tick
    p.offset = p.rub * limit
    p.vx = 0
    p.speed *= .922
  }
  const at = branchPoint(e, p.distance, p.offset)
  p.x = at.x
  p.y = at.y
  p.z = at.z
  if (p.fold) p.fold--
  if (p.distance >= e.length) p.finish = p.tick
}

// Shaft speed rises by one unit per step. A full turn advances the cable
// by .05. Each gear carries 33 full-speed steps of meshing teeth.
export function huskMesh(e, p) {
  if (!p.huskGear || p.huskGear === 4) return { progress: 0, ready: false, late: false }
  const start = e.teeth[p.huskGear]
  const ready = p.shaft >= start && p.shaft < start + p.huskGear * 33
  return { progress: p.shaft / start, ready, late: p.shaft >= start + p.huskGear * 33 }
}

function climb(e, p, input) {
  if (p.cooldown) {
    p.cooldown--
    p.y = Math.max(0, p.y - .038)
    return
  }
  if (input.action && p.huskGear < 4) {
    const mesh = huskMesh(e, p)
    if (p.huskGear && !mesh.ready && !mesh.late) {
      p.cooldown = 33
      p.miss = p.tick
      p.rpm = 0
      return
    }
    p.strike = p.tick
    if (mesh.late) p.rpm = 0
    p.huskGear++
    p.shaft = 0
  }
  if (!p.huskGear) return
  // Integrate in twentieths to keep both inclusive window edges exact.
  p.rpm = Math.min(p.huskGear * 20, p.rpm + 1)
  p.shaft = Math.round(p.shaft * 20 + p.rpm) / 20
  p.turns = Math.round(p.turns * 20 + p.rpm) / 20
  p.y = Math.min(e.height, p.y + p.rpm / 400)
  if (p.y >= e.height) p.finish = p.tick
}

// Distances are walking lengths. Each fork joins at the same landing.
// width is the half-width from the central vein to the physical edge.
export function ribPoint(e, j, side, distance, offset = 0) {
  const short = e.short[j] === side, length = short ? 10 : 13.6
  const u = clamp(distance / length, 0, 1)
  const bend = Math.sin(Math.PI * u)
  return { x: side * (short ? 1.9 : 4.45) * bend + offset,
    y: (j + u) * 1.2 + .45 * bend - (short ? side * offset * .19 : 0),
    z: -(j + u) * 9, width: (short ? .96 : 1.54) + .35 * (1 - bend), length }
}

export function gustAt(e, tick) {
  for (const g of e.gusts) {
    const t = tick - g.start
    if (t >= 0 && t < 48) return g.dir * Math.sin(Math.PI * (t + .5) / 48)
  }
  return 0
}

export const bootRadius = .16
function walk(e, p, input) {
  if (p.stun) {
    if (!--p.stun) {
      p.distance = p.side = p.offset = p.vx = p.angle = 0
      p.x = 0
      p.z = 0 - p.junction * 9
      p.y = p.junction * 1.2
    }
    return
  }
  const lean = axis(input.x), pace = -axis(input.z)
  if (p.distance === 0) {
    if (side(lean)) p.side = side(lean)
    if (pace <= 0 || !p.side) return
  }
  const short = p.side === e.short[p.junction]
  p.distance = Math.max(0, p.distance + pace * .07)
  const wind = gustAt(e, p.tick)
  p.angle = lean * .42
  p.vx = .72 * p.vx + .28 * (lean * .053 + wind * (short ? .064 : .047)
    + p.side * pace ** 2 * (short ? .007 : .002))
  p.offset += p.vx
  const at = ribPoint(e, p.junction, p.side, p.distance, p.offset)
  p.x = at.x
  p.y = at.y
  p.z = at.z
  if (Math.abs(p.offset) + bootRadius > at.width) {
    p.miss = p.tick
    p.stun = 48
  } else if (p.distance >= at.length || !p.distance) {
    if (p.distance) {
      p.strike = p.tick
      if (++p.junction === 3) p.finish = p.tick
    }
    p.distance = p.side = p.offset = p.vx = p.angle = 0
    p.x = 0
    p.z = 0 - p.junction * 9
    p.y = p.junction * 1.2
  }
}

export function advancePrivate(id, e, p, input, tick) {
  p.tick = tick
  if (p.finish) return
  if (id === 'branchline') sail(e, p, input)
  if (id === 'husk') climb(e, p, input)
  if (id === 'windstitch') walk(e, p, input)
}

export const rideTicks = 69
export function barkPoint(j, line, rise, t) {
  const u = clamp(t, 0, 1), arc = Math.sin(Math.PI * u)
  return { x: (line - 1) * 2.5 * (1 - u) + (line === 0 ? -1 : 1) * arc * (rise ? .7 : 1.35),
    y: 3 * j + (rise ? 3 * u : 1.7 * arc), z: -arc * (line + 1) * .44 }
}

function ride(e, p, input) {
  if (p.finish) return
  p.tick = e.tick
  const dir = side(axis(input.x))
  if (p.ride) {
    p.held = dir
    const rise = e.marks[p.junction][p.line].rise
    const at = barkPoint(p.junction, p.line, rise, 1 - --p.ride / rideTicks)
    Object.assign(p, at)
    if (!p.ride) {
      if (rise) {
        p.strike = e.tick
        if (++p.junction === 3) p.finish = e.tick
      } else p.miss = e.tick
      p.x = p.z = 0
      p.y = 3 * p.junction
      p.line = -1
      p.steered = false
    }
    return
  }
  // A held direction from a previous trip is inert until changed.
  // After any fresh flick, neutral actively centers the board.
  if (input.flick || dir && dir !== p.held) p.steered = true
  p.held = dir
  if (!p.steered) return
  p.x += clamp(dir * 2.5 - p.x, -.2, .2)
  p.line = Math.abs(dir * 2.5 - p.x) < .001 ? dir + 1 : -1
  if (p.line < 0 || !input.action || (input.wave !== undefined && input.wave !== p.attempt)) return
  p.ride = rideTicks
  p.attempt++
  e.marks[p.junction][p.line] ??= {
    start: e.tick, rise: e.private.rises[p.junction] === p.line
  }
}

function scout(e, p, bot, draw) {
  if (p.ride || p.finish) {
    if (bot.target >= 0) {
      bot.target = -1
      bot.wait = 10 + Math.floor(draw() * 13)
    }
    return {}
  }
  if (bot.target < 0 && --bot.wait > 0) return {}
  const lines = e.marks[p.junction]
  // Give bubbles time to visibly separate before reacting to the route.
  const known = lines.map(m => m && e.tick - m.start > 24 ? m.rise : null)
  if (bot.target < 0 || known[bot.target] === false) {
    const empty = [0, 1, 2].filter(i => known[i] === null)
    bot.target = known.includes(true) ? known.indexOf(true) : empty[Math.floor(draw() * empty.length)]
    bot.wait = 7 + Math.floor(draw() * 12)
  }
  const x = bot.target === 1 && !p.steered ? 1 : bot.target - 1
  return { x, action: p.line === bot.target && --bot.wait <= 0 }
}

function auto(s, p, i, rng) {
  const e = s.event, bot = e.private.bots[i], draw = () => rng(s)
  if (s.id === 'barkecho') return scout(e, p, bot, draw)
  if (p.finish) return {}
  if (--bot.wait > 0) return bot.input
  bot.wait = 6 + Math.floor(draw() * 8)
  const mistake = draw() < .15 - .11 * bot.skill
  if (s.id === 'husk') {
    const mesh = huskMesh(e, p)
    if (p.cooldown || p.huskGear === 4) return {}
    if (mesh.ready && mistake) {
      bot.wait = 36
      return {}
    }
    return { action: !p.huskGear || mesh.ready || mesh.late || (mistake && mesh.progress > .85) }
  }
  if (s.id === 'branchline') {
    const next = branchPoint(e, p.distance + 1.1)
    const x = axis(next.curve * p.speed * 25 - .76 * p.offset - 6 * p.vx)
    bot.input = { x: mistake ? 0 : x }
    const open = next.width > 1.6 && !next.curve
    const action = !p.speed || !p.fold && (p.air >= 2 && p.tick - p.strike > (open ? 30 : 69)
      || mistake && p.air === 1 && p.tick - p.strike < 40 && draw() < .34)
    return { ...bot.input, action }
  }
  if (p.stun) return bot.input = {}
  if (!p.distance && !p.side) {
    const hurry = p.tick > (p.junction + 1) * 172
    return bot.input = { x: e.short[p.junction] * (hurry || mistake ? 1 : -1) }
  }
  const wind = gustAt(e, p.tick)
  const lean = axis(-1.4 * p.offset - wind)
  return bot.input = mistake ? { z: -1 } : Math.abs(lean) > .56 ?
    { x: lean } : { z: -1 }
}

export function step(s, inputs = [], dt, rng = random) {
  const e = s.event
  if (e.tick >= horn) return
  e.tick++
  e.time = e.tick / 60
  if (s.id === 'barkecho') {
    // Everyone chooses from the same set of publicly discovered routes.
    const actions = s.players.map((p, i) => i < s.humans ? inputs[i] ?? {} : auto(s, p, i, rng))
    s.players.forEach((p, i) => ride(e, p, actions[i]))
  } else {
    s.players.forEach((p, i) => {
      if (i < s.humans) replayPrivate(s.id, e, p, i, inputs[i] ?? {}, advancePrivate)
      else if (e.tick <= live) advancePrivate(s.id, e, p, auto(s, p, i, rng), e.tick)
    })
    if (e.tick >= live) e.phase = 'transit'
  }
  if (e.tick === horn) {
    e.phase = 'reveal'
    e.noFinish = !raceScores(s.players)
    delete e.private
  }
}

export function cue(s, i, shared) {
  const e = s.event
  function status(seat) {
    const p = s.players[seat]
    if (e.phase === 'reveal') return e.noFinish || !p.finish ? 'No finish' : 'Finished +' + p.score
    if (p.finish) return 'Finish ' + (p.finish / 60).toFixed(1) + ' s'
    if (e.phase === 'transit') return 'Settling'
    if (s.id === 'branchline') {
      const tip = p.fold ? 'Sail folded' : p.rub ? 'Wall!' : p.air === 1 ? 'Coast' : 'Air'
      return tip + ' ' + p.air + '/3 · ' + Math.floor(p.distance / e.length * 100) + '%'
    }
    if (s.id === 'husk') {
      const mesh = huskMesh(e, p)
      return (!p.huskGear ? 'Tap to launch' : p.cooldown ? 'Slip!' : p.huskGear === 4 ? 'Top gear' :
        mesh.ready ? 'Gear up!' : mesh.late ? 'Late · Gear up' : 'Wait') + ' · ' + Math.floor(p.y) + ' m'
    }
    const stage = (p.junction + 1) + '/3 · '
    if (s.id === 'windstitch') {
      const gust = gustAt(e, p.tick)
      return stage + (p.stun ? 'Rescue' : gust ? (gust > 0 ? 'Lean ←' : 'Lean →') :
        !p.distance ? 'Choose a rib' : Math.abs(p.offset) > .65 ? 'Center' : 'Walk ↑')
    }
    return stage + (p.ride ? 'Riding' : p.line < 0 ? 'Steer' : ['Left', 'Center', 'Right'][p.line] + ' · Ride')
  }
  return shared ? 'P1 ' + status(0) + ' · P2 ' + status(1) : status(i)
}
