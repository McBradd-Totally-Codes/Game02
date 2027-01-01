import { random as seeded } from '../random.js'
import { replayPrivate } from './motion.js'

export const games = [
  {
    id: 'corkscrew', title: 'Corkscrew Cape', goal: 'Spin the most quarter turns!',
    rule: 'Steer to the lit arrow, then follow each new arrow clockwise. Wait for the wing to open before each lift. Every fold adds one quarter turn. Keep your turns through the glide.',
    control: 'steer', action: '', unit: 'quarters', lane: false,
    color: 0x287f97, targets: [68, 62, 57, 54, 68, 81, 95, 108]
  },
  {
    id: 'bellows', title: 'Boiler Breach', goal: 'Push the divider to the far stop!',
    rule: 'Operator against crew. Sweep fully left to fill, then right to pump. Wait for the valve before pumping again. Crew strokes count as an average. Pump at least once to earn 5 for a win or 2 if both ends hold.',
    control: 'steer', horizontal: true, jobs: ['Operator', 'Crew'], action: '', unit: 'points', lane: false,
    color: 0xbc522b, targets: [5, 5, 5, 5, 5, 5, 5, 5]
  },
  {
    id: 'pumice', title: 'Pumice Skipper', goal: 'Skip the farthest in four flights!',
    rule: 'Lean toward the low heel and Flex as it springs up. A bad tap wastes that rebound. Switch sides after each landing. Early pushes carry farther. Count all four flights in decimeters.',
    control: 'move', horizontal: true, action: 'Flex', unit: 'dm', lane: false,
    color: 0x9f4d8b, targets: [1090, 1020, 950, 880, 1100, 1320, 1540, 1760]
  },
  {
    id: 'dimple', title: 'Dimple Duel', goal: 'Clear both faces before your rival!',
    rule: 'Tilt to roll both beads together. Steer back to brake over a hollow. Seat both beads to flip the stone. First in your pair to clear both faces wins 5. Share a 0.4 s finish block. No finish earns 0.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0x62569b, targets: [10, 10, 10, 10, 10, 10, 15, 15]
  }
]

const live = 792, horn = 840
const axis = x => Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0
const directions = [{ z: -1 }, { x: 1 }, { z: 1 }, { x: -1 }]
const arrows = ['↑', '→', '↓', '←']
const base = () => ({ x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, tick: 0, stun: 0,
  shield: 0, strike: -99, miss: -99, score: 0, cooldown: 0, helped: false })

export function role(s, i) {
  return s.id === 'bellows' ? i === s.event.solo ? 'Operator' : 'Crew' : ''
}

export const actionWave = () => 0

export function controlsFor(s) {
  if (s.event.phase === 'reveal' || s.event.winner) return { control: 'watch', action: '' }
  return s.id === 'pumice' ? { control: 'move', action: 'Flex' } : { control: 'steer', action: '' }
}

function bellowsJobs(s, solo) {
  const e = s.event
  e.solo = solo
  e.swapped = !!s.practice && solo === 1
  e.rivals = s.players.map((_, i) => i).filter(i => i !== solo)
  Object.assign(e, { divider: 0, speed: 0, winner: null, decided: null })
  for (const p of s.players) Object.assign(p, base(), { handle: 0, loaded: false, strokes: 0 })
}

export function swapJobs(s) {
  if (s.id === 'bellows' && s.practice && s.humans === 1 && s.phase === 'ready' && !s.event.tick) {
    bellowsJobs(s, s.event.swapped ? 0 : 1)
  }
  return s
}

export function setup(s, random = seeded) {
  const n = s.players.length
  s.radius = 5.4
  const e = s.event = { tick: 0, time: 0, wave: 0, phase: 'live', private: { bots: [] } }
  if (s.id === 'bellows') {
    let solo = 0
    if (!s.practice) {
      s.bellowsStart ??= Math.floor(random(s) * n)
      s.bellowsCount ??= 0
      solo = (s.bellowsStart + s.bellowsCount++) % n
    }
    bellowsJobs(s, solo)
  }
  const corner = Math.floor(random(s) * 4), side = random(s) < .5 ? -1 : 1
  if (s.id === 'dimple' && n % 2) e.ghost = {}
  const pilots = e.ghost ? [...s.players, e.ghost] : s.players
  pilots.forEach((p, i) => {
    Object.assign(p, base())
    if (s.id === 'corkscrew') Object.assign(p, { lift: 0, next: corner, last: -1, turns: 0 })
    if (s.id === 'pumice') Object.assign(p, { side, lean: 0, speed: 0, distance: 0, air: 0, flight: 0,
      ready: false, strokes: 0, used: -1 })
    if (s.id === 'dimple') Object.assign(p, { rival: (i ^ 1) < n ? i ^ 1 : -1,
      face: 0, balls: beads(0), tiltX: 0, tiltZ: 0, flip: 0, finish: null })
    if (i >= s.humans) e.private.bots[i] = {
      wait: 10 + Math.floor(random(s) * 16), pace: random(s), input: {}
    }
  })
}

// Sample fresh directions even during the glide so that pre-holding the
// first corner cannot earn a fold. Arrows stay in the camera's frame.
function cape(p, input, tick) {
  const x = axis(input.x), z = axis(input.z)
  const dir = Math.max(Math.abs(x), Math.abs(z)) < .35 ? -1 :
    Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : (z > 0 ? 2 : 0)
  if (p.lift && dir !== p.last && dir === p.next && !p.cooldown) {
    p.turns++
    p.strike = tick
    p.next = (p.next + 1) % 4
    p.cooldown = 17
    p.helped = true
  }
  p.last = dir
  p.lift = tick >= 48 && tick < 348 ? 1 : tick >= 444 && tick < 744 ? 2 : 0
  p.cooldown = Math.max(0, p.cooldown - 1)
  p.angle = (p.turns - p.cooldown / 17) * Math.PI / 2
}

function stroke(p, input, tick) {
  p.handle = axis(input.x)
  if (p.handle <= -.6) p.loaded = true
  let pushed = 0
  if (p.loaded && p.handle >= .6) {
    p.loaded = false
    if (p.cooldown) p.miss = tick
    else {
      pushed = 1
      p.strike = tick
      p.strokes++
      p.helped = true
    }
    // Venting an uncharged valve starts another refill cycle.
    p.cooldown = 33
  }
  p.cooldown = Math.max(0, p.cooldown - 1)
  return pushed
}

function pump(s, inputs, random) {
  const e = s.event
  if (e.winner) return
  let operator = 0, crew = 0
  s.players.forEach((p, i) => {
    const input = i < s.humans ? inputs[i] || {} : botInput(s, p, i, random)
    const impulse = stroke(p, input, e.tick)
    if (i === e.solo) operator = impulse
    else crew += impulse
  })
  // Reduce simultaneous impulses before moving. A stroke travels .38 of
  // the distance to a stop after drag has fully dissipated the impulse.
  e.speed = .9 * e.speed + .038 * (operator - crew / e.rivals.length)
  e.divider = axis(e.divider + e.speed)
  if (Math.abs(e.divider) === 1) e.winner = e.divider > 0 ? 'solo' : 'crew'
  else if (e.tick === horn) e.winner = 'held'
  if (!e.winner) return
  e.speed = 0
  e.decided = e.tick
  s.players.forEach((p, i) => {
    if (p.helped) p.score = e.winner === 'held' ? 2 : (i === e.solo) === (e.winner === 'solo') ? 5 : 0
  })
}

function skip(p, input, tick) {
  const x = axis(input.x)
  p.lean = Math.abs(x) >= .35 ? Math.sign(x) : 0
  if (tick > 72 && tick <= 720) {
    if (input.action && p.air < 150 && p.used !== Math.floor(p.air / 30)) {
      p.used = Math.floor(p.air / 30)
      if (p.ready && p.lean === p.side) {
        p.strike = tick
        p.strokes++
        p.cooldown = 30
        p.speed += .86
        p.helped = true
      } else p.miss = tick
    }
    p.distance += p.speed / 60
    p.speed *= .996
  }
  p.cooldown = Math.max(0, p.cooldown - 1)
  const elapsed = Math.max(0, Math.min(648, tick - 72))
  const flight = Math.min(3, Math.floor(elapsed / 162))
  if (p.flight !== flight) {
    p.side *= -1
    p.flight = flight
    p.used = -1
    p.speed *= .9
  }
  p.air = elapsed - flight * 162
  const t = p.air / 162
  p.y = 7.2 * t * (1 - t)
  if (tick >= 720) p.speed = 0
  p.ready = p.air < 150 && p.air % 30 >= 8 && p.air % 30 < 28 &&
    p.used !== Math.floor(p.air / 30) && !p.cooldown
}

const stone = { radius: 2.5, ball: .19, hole: .38, width: .12 }
const faces = [
  { ...stone, holes: [{ x: .4, z: -.85 }, { x: 1.62, z: .8 }], ridge: [] },
  { ...stone, holes: [{ x: -1.05, z: -1.1 }, { x: 1.05, z: 1.1 }],
    ridge: [-1.65, -1.1, -.55, 0, .55, 1.1, 1.65].map(z => ({ x: .24 - .16 * z * z, z })) }
]
export const dimpleFace = face => faces[face]

function beads(face) {
  const starts = face ? [[-1.05, 1.45], [1.05, -1.45]] : [[-1.5, -.85], [-1.6, .8]]
  return starts.map(([x, z]) => ({ x, z, vx: 0, vz: 0, seat: -1, vault: 0, over: -1 }))
}

// Resolve contact along the inward normal, preserving tangential speed.
function bounce(b, nx, nz, overlap) {
  b.x += overlap * nx
  b.z += overlap * nz
  const impulse = -1.34 * Math.min(0, b.vx * nx + b.vz * nz)
  b.vx += impulse * nx
  b.vz += impulse * nz
}

function roll(b, p, face) {
  b.vx = b.vx * .947 + p.tiltX * .23
  b.vz = b.vz * .947 + p.tiltZ * .23
  b.x += b.vx / 60
  b.z += b.vz / 60
  constrain(b, face)
}

function constrain(b, face) {
  const radius = Math.hypot(b.x, b.z), limit = face.radius - face.ball
  if (radius > limit) bounce(b, -b.x / radius, -b.z / radius, radius - limit)
  for (let i = 1; i < face.ridge.length; i++) {
    const a = face.ridge[i - 1], c = face.ridge[i]
    const x = c.x - a.x, z = c.z - a.z
    const t = Math.max(0, Math.min(1, ((b.x - a.x) * x + (b.z - a.z) * z) / (x * x + z * z)))
    const dx = b.x - a.x - t * x, dz = b.z - a.z - t * z
    const d = Math.hypot(dx, dz), overlap = face.ball + face.width - d
    if (overlap > 0 && d) bounce(b, dx / d, dz / d, overlap)
  }
}

function collide([a, b], face) {
  const x = b.x - a.x, z = b.z - a.z, d = Math.hypot(x, z)
  if (!d || d >= 2 * face.ball) return
  const nx = x / d, nz = z / d, overlap = 2 * face.ball - d
  if (a.seat >= 0) bounce(b, nx, nz, overlap)
  else if (b.seat >= 0) bounce(a, -nx, -nz, overlap)
  else {
    const impulse = .8 * Math.max(0, (a.vx - b.vx) * nx + (a.vz - b.vz) * nz)
    a.vx -= nx * impulse
    a.vz -= nz * impulse
    b.vx += nx * impulse
    b.vz += nz * impulse
    a.x -= nx * overlap / 2
    a.z -= nz * overlap / 2
    b.x += nx * overlap / 2
    b.z += nz * overlap / 2
  }
  if (a.seat < 0) constrain(a, face)
  if (b.seat < 0) constrain(b, face)
}

function settleBead(b, p, face, tick) {
  b.vault = 0
  for (const [i, h] of face.holes.entries()) {
    const d = Math.hypot(b.x - h.x, b.z - h.z)
    if (d > face.hole || p.balls.some(other => other.seat === i)) continue
    if (Math.hypot(b.vx, b.vz) < 1.25) {
      Object.assign(b, h, { vx: 0, vz: 0, seat: i, over: -1 })
      p.strike = tick
      p.helped = true
    } else {
      if (b.over !== i) p.miss = tick
      b.over = i
      b.vault = 1 - (d / face.hole) ** 2
    }
    return
  }
  b.over = -1
}

function tilt(p, input, tick) {
  if (p.finish != null) return
  if (p.flip) {
    if (--p.flip === 0) {
      p.face = 1
      p.balls = beads(1)
    }
    return
  }
  const x = axis(input.x), z = axis(input.z), scale = Math.max(1, Math.hypot(x, z))
  p.tiltX = x / scale
  p.tiltZ = z / scale
  const face = dimpleFace(p.face)
  for (const b of p.balls) if (b.seat < 0) roll(b, p, face)
  collide(p.balls, face)
  for (const b of p.balls) if (b.seat < 0) settleBead(b, p, face, tick)
  if (p.balls.every(b => b.seat >= 0)) {
    p.tiltX = p.tiltZ = 0
    if (p.face) p.finish = tick
    else p.flip = 30
  }
}

export function advancePrivate(id, e, p, input, tick) {
  if (tick < 1 || tick > live) return
  if (id === 'corkscrew') cape(p, input, tick)
  if (id === 'pumice') skip(p, input, tick)
  if (id === 'dimple') tilt(p, input, tick)
  p.tick = tick
}

// A bot sees only its own instrument and retains the stick between decisions.
function botInput(s, p, i, random) {
  const bot = s.event.private.bots[i]
  if (s.id === 'pumice') {
    if (!p.ready) return { x: p.side }
    if (bot.cycle !== p.flight * 5 + Math.floor(p.air / 30)) {
      bot.cycle = p.flight * 5 + Math.floor(p.air / 30)
      bot.wait = 3 + Math.floor(random(s) * 12)
    }
    if (--bot.wait > 0) return { x: p.side }
    return { x: random(s) < .17 ? -p.side : p.side, action: true }
  }
  if (s.id === 'corkscrew' && !p.lift || s.id === 'dimple' && (p.flip || p.finish != null)) {
    bot.input = {}
    return bot.input
  }
  if (s.id === 'dimple' && p.strike === p.tick) {
    bot.input = {}
    bot.wait = 18 + Math.floor(random(s) * 32)
  }
  if (--bot.wait > 0) return bot.input
  if (s.id === 'bellows') {
    bot.wait = random(s) < .09 ? 10 : 19 + Math.floor(random(s) * 10)
    bot.input = { x: p.loaded ? 1 : -1 }
  } else if (s.id === 'corkscrew') {
    const brisk = bot.pace > .86
    bot.wait = brisk ? 19 + Math.floor(random(s) * 5) : 23 + Math.floor(random(s) * 13)
    bot.input = random(s) < (brisk ? .055 : .13) ? {} : directions[p.next]
  } else {
    bot.wait = 9 + Math.floor(random(s) * 10)
    const b = p.balls.find(ball => ball.seat < 0)
    const holes = dimpleFace(p.face).holes
    const h = p.balls.some(a => a.seat >= 0) ? holes.find((_, j) => !p.balls.some(a => a.seat === j)) : holes[0]
    const drive = (dx, speed) => axis(dx * (.4 + .7 * bot.pace) - speed * .31)
    bot.input = random(s) < .2 ? {} : { x: drive(h.x - b.x, b.vx), z: drive(h.z - b.z, b.vz) }
  }
  return bot.input
}

function award(s, p) {
  if (s.id === 'corkscrew') p.score = p.turns
  if (s.id === 'pumice') p.score = Math.floor(p.distance * 10)
  if (s.id === 'dimple' && p.finish != null) {
    const rival = p.rival < 0 ? s.event.ghost : s.players[p.rival]
    if (rival.finish == null || Math.floor(p.finish / 24) <= Math.floor(rival.finish / 24)) p.score = 5
  }
}

export function step(s, inputs, dt, random = seeded) {
  const e = s.event
  if (e.tick >= horn) return
  e.tick++
  e.time = e.tick / 60
  e.phase = e.tick === horn ? 'reveal' : s.id !== 'bellows' && e.tick >= live ? 'transit' : 'live'
  if (s.id === 'bellows') {
    pump(s, inputs, random)
    if (e.tick === horn) delete e.private
    return
  }
  const pilots = e.ghost ? [...s.players, e.ghost] : s.players
  pilots.forEach((p, i) => {
    if (i < s.humans) {
      replayPrivate(s.id, e, p, i, inputs[i] ?? {}, advancePrivate)
    } else if (e.tick <= live) {
      advancePrivate(s.id, e, p, botInput(s, p, i, random), e.tick)
    }
  })
  if (e.tick === horn) {
    for (const p of s.players) award(s, p)
    delete e.private
  }
}

export function cue(s, seat, shared) {
  const e = s.event
  function status(i) {
    const p = s.players[i]
    if (s.id === 'bellows') {
      if (e.winner) return (e.winner === 'held' ? 'Held' : e.winner === 'solo' ? 'Operator' : 'Crew') + ' +' + p.score
      const next = !p.loaded ? '← Fill' : p.cooldown ? 'Wait' : '→ Pump'
      return role(s, i) + ' ' + next
    }
    if (s.id === 'corkscrew') {
      const next = p.tick >= 744 ? 'Landed' : !p.lift ? 'Glide' : p.cooldown ? 'Turning' : arrows[p.next]
      return next + ' ' + p.turns * 90 + '°'
    }
    if (s.id === 'pumice') {
      const verb = p.tick >= 720 ? 'Landed' : p.tick - p.miss < 10 ? 'Miss' :
        (p.side < 0 ? '← ' : '→ ') + (p.ready ? 'Flex' : 'Lean')
      return verb + ' ' + Math.floor(p.distance * 10) + ' dm'
    }
    const rival = p.rival < 0 ? 'Bot' : 'P' + (p.rival + 1)
    const count = p.face * 2 + p.balls.filter(b => b.seat >= 0).length
    if (e.phase === 'reveal') return (p.finish == null ? 'Short' : 'vs ' + rival) + ' +' + p.score
    if (p.finish != null) return 'Clear ' + (p.finish / 60).toFixed(1) + 's'
    if (p.flip) return 'Flip 2/4'
    const movingFast = p.balls.some(b => b.seat < 0 && Math.hypot(b.vx, b.vz) >= 1.25 &&
      dimpleFace(p.face).holes.some((h, j) => !p.balls.some(a => a.seat === j) &&
        Math.hypot(b.x - h.x, b.z - h.z) < 1.1))
    return (movingFast || p.tick - p.miss < 18 ? 'Brake' : 'vs ' + rival) + ' ' + count + '/4'
  }
  return shared ? 'P1 ' + status(0) + ' · P2 ' + status(1) : status(seat)
}
