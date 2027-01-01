import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'keeper', title: 'Solar Saves', goal: 'Slide to the mark and deflect!',
    rule: 'Move left or right to cover the mark. Tap Deflect just before impact. Your guard lasts half a second. Each save earns 1 point. Save the most to win.',
    control: 'move', horizontal: true, action: 'Deflect', unit: 'saves', lane: true,
    color: 0x2487bd, targets: [24, 23, 21, 20, 25, 30, 35, 40]
  },
  {
    id: 'volley', title: 'Cloud Rally', goal: 'Keep the ball in the air!',
    rule: 'Stand in the ring as the ball lands. Each return earns 1 point, plus 1 extra every third return in a row. A miss resets your streak. Highest score wins.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0x6e6cd4, targets: [35, 30, 26, 22, 28, 33, 39, 44]
  },
  {
    id: 'discus', title: 'Gale Disc', goal: 'Throw upfield with a tailwind!',
    rule: 'Tap Throw as the dial points upfield. A tailwind adds distance. Each throw takes two seconds to recharge. Your longest throw in meters is your score. Farthest wins.',
    control: 'tap', action: 'Throw', unit: 'meters', lane: true,
    color: 0x11786b, targets: [260, 255, 250, 240, 300, 360, 420, 480]
  },
  {
    id: 'putt', title: 'Pebble Putt', goal: 'Stop your ball in the cup!',
    rule: 'Tap to lock your aim, then tap to set power. Stop inside the cup. Earn 3 points for a hole in one, 2 in two strokes or 1 in three or more. Highest score wins.',
    control: 'tap', action: 'Aim', unit: 'points', lane: false,
    color: 0x4b914d, targets: [27, 22, 17, 12, 15, 18, 21, 24]
  }
]

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const clamp = (n, limit) => Math.max(-limit, Math.min(limit, n))
const turn = 2 * Math.PI
const cups = [[2.25, -2.75], [-3.2, -1.45], [1.15, 2.9], [2.8, -.55], [-2.5, 2.3], [-.4, -3.4]]
const volleys = 10

export function setup(s, random = seeded) {
  const e = s.event = {}
  if (s.id === 'discus') {
    Object.assign(e, { goodAim: .87, tailwind: .35 })
    spin(e, 0)
  } else if (s.id === 'putt') {
    Object.assign(e, { radius: .73, goodAim: .075 })
  } else {
    const keeper = s.id === 'keeper'
    Object.assign(e, {
      shot: 0, age: 0, done: false, window: .48, radius: keeper ? 1 : 1.32,
      previous: { x: 0, z: keeper ? -3.2 : 0 },
      target: keeper ? { x: 2.5, z: 3.2 } : { x: 2.8, z: -1.8 },
      ball: {}
    })
    trajectory(e, keeper)
  }
  s.players.forEach((p, seat) => {
    const fraction = seat / (s.players.length - 1)
    Object.assign(p, {
      x: 6.5 * (fraction - .5), y: 0, z: 3.2, vx: 0, vz: 0,
      angle: Math.PI, cooldown: 0, shield: 0, stun: 0, wait: 0
    })
    if (s.id === 'putt') {
      // Rotate identical greens around the center to separate the tees.
      p.rotation = turn * seat / s.players.length
      Object.assign(p, rotate(0, 3, p.rotation), { hole: 0, strokes: 0, shot: null, range: 8.6, award: 0 })
      tee(p)
    } else if (s.id === 'discus') {
      Object.assign(p, { z: 3.8, shot: null, meters: 0 })
    } else {
      Object.assign(p, { deflectTime: 0, streak: 0, last: false })
      if (s.id === 'volley') {
        const angle = turn * seat / s.players.length
        p.x = 1.4 * Math.sin(angle)
        p.z = 1.4 * Math.cos(angle)
        p.angle += angle
      }
    }
    if (seat >= s.humans) prepareBot(s, p, random)
  })
}

// Each pilot gets the same ten chances. The next ball starts from the last
// contact point in a rally, or from a fresh kick on the far side of the pitch.
const interval = (e, keeper) => keeper ? 1.615 - .05 * e.shot : 1.55 - .04 * e.shot

function trajectory(e, keeper) {
  const duration = interval(e, keeper)
  const t = Math.min(1, e.age / duration)
  e.eta = Math.max(0, duration - e.age)
  e.ball.x = e.previous.x * (1 - t) + e.target.x * t
  e.ball.z = keeper ? 6.4 * t - 3.2 : e.previous.z * (1 - t) + e.target.z * t
  e.ball.y = keeper ? .52 + 2 * t * (1 - t) : .75 + 7 * t * (1 - t)
}

function intercept(p, input, keeper, dt, window) {
  const x = input.x || 0, z = input.z || 0
  if (keeper) {
    p.vx = clamp(x, 1) * 8.5
    p.x = clamp(p.x + p.vx * dt, 4)
    if (input.action && !p.cooldown) {
      p.deflectTime = window
      p.cooldown = .92
    }
    return
  }
  const speed = 6.5 / Math.max(1, Math.hypot(x, z))
  p.vx = x * speed
  p.vz = z * speed
  if (x || z) p.angle = Math.atan2(x, z)
  p.x += p.vx * dt
  p.z += p.vz * dt
  const scale = 5.5 / Math.max(5.5, Math.hypot(p.x, p.z))
  p.x *= scale
  p.z *= scale
}

function rally(s, dt, random) {
  const e = s.event, keeper = s.id === 'keeper'
  e.age += dt
  if (e.done) return
  trajectory(e, keeper)
  if (e.eta > 1e-9) return
  for (const p of s.players) {
    p.last = distance(p, e.target) <= e.radius && (!keeper || p.deflectTime > 0)
    if (p.last) {
      p.streak++
      p.score += !keeper && p.streak % 3 === 0 ? 2 : 1
      p.shield = .32
    } else {
      p.streak = 0
      p.stun = .3
    }
    p.deflectTime = 0
  }
  e.age = Math.max(0, e.age - interval(e, keeper))
  e.previous = e.target
  e.done = ++e.shot === volleys
  if (e.done) return
  if (keeper) {
    const side = random(s) < .72 ? -1 : 1
    const x = Math.sign(e.previous.x) * side * (1.2 + 2.5 * random(s))
    e.target = { x: Math.abs(x - e.previous.x) < 1.5 ? -x : x, z: 3.2 }
  } else {
    const angle = Math.atan2(e.previous.x, e.previous.z) + (random(s) < .5 ? -1 : 1) * (1.35 + .75 * random(s))
    e.target = { x: 3.15 * Math.sin(angle), z: 3.15 * Math.cos(angle) }
  }
  trajectory(e, keeper)
  for (const p of s.players.slice(s.humans)) prepareBot(s, p, random)
}

function spin(e, time) {
  e.spin = (Math.PI + time * turn / 1.8) % turn
  e.alignment = (1 + Math.cos(e.spin)) / 2
  e.wind = Math.sin(time * turn / 5)
}

// Throws and strokes released before the buzzer still count. Settle the
// remaining travel on the final tick so results never change afterward.
function shotProgress(s, shot, dt, duration) {
  shot.t = s.remaining ? Math.min(1, shot.t + dt / duration) : 1
  return shot.t
}

function throwDisc(s, p, input, dt) {
  const e = s.event
  if (!p.shot && !p.cooldown && input.action) {
    const meters = Math.round(10 + e.alignment ** 2 * (72 + 18 * e.wind))
    p.shot = { x: p.x, t: 0, meters }
    p.cooldown = 2.1
  }
  const shot = p.shot
  if (!shot) return
  const t = shotProgress(s, shot, dt, .48 + .006 * shot.meters)
  shot.z = p.z - 7.6 * t * shot.meters / 100
  shot.y = .4 + 6 * t * (1 - t)
  if (t < 1) return
  p.meters = shot.meters
  if (p.meters > p.score) {
    p.score = p.meters
    p.shield = .32
  }
  p.shot = null
}

function rotate(x, z, a) {
  return { x: x * Math.cos(a) + z * Math.sin(a), z: z * Math.cos(a) - x * Math.sin(a) }
}

function tee(p) {
  const [x, z] = cups[p.hole % cups.length]
  p.cup = rotate(x, z, p.rotation)
  p.onTarget = false
  p.locked = false
  p.power = p.clock = 0
  sight(p)
}

function sight(p) {
  // Ease through the cup instead of sweeping fastest over the ideal line.
  // The endpoints still allow a wide miss, even on the first stroke.
  const sweep = Math.cos(Math.PI * p.clock / 1.4)
  p.error = -.1 * sweep - .16 * sweep ** 3
  p.aim = Math.atan2(p.cup.x - p.x, p.z - p.cup.z) + p.error
  p.angle = Math.PI - p.aim
  // Stop at the rim along the actual shot line, even for a glancing miss.
  const dot = p.x * Math.sin(p.aim) - p.z * Math.cos(p.aim)
  p.edge = Math.sqrt(Math.max(0, dot * dot + 4.6 ** 2 - p.x ** 2 - p.z ** 2)) - dot
}

function putt(s, p, input, dt) {
  const e = s.event
  if (p.cooldown) return
  if (!p.shot) {
    if (!input.action) {
      // Slow down while the projected stop lies inside the cup. The
      // preview and the actual shot always use the same power.
      p.clock += dt * (p.onTarget ? .45 : 1)
      if (p.locked) {
        p.power = 1 - Math.abs(1 - (p.clock / 1.8) % 2)
        const run = Math.min(p.edge, p.range * p.power)
        const end = { x: p.x + run * Math.sin(p.aim), z: p.z - run * Math.cos(p.aim) }
        p.onTarget = distance(end, p.cup) <= e.radius
      } else sight(p)
      return
    }
    if (!p.locked) {
      p.locked = true
      p.clock = 0
      return
    }
    const length = Math.min(p.edge, p.range * p.power)
    p.shot = { x: p.x, z: p.z, length, t: 0 }
    p.strokes++
  }
  const shot = p.shot
  const t = shotProgress(s, shot, dt, .24 + shot.length * .065)
  const run = shot.length * t * (2 - t)
  p.x = shot.x + run * Math.sin(p.aim)
  p.z = shot.z - run * Math.cos(p.aim)
  if (t < 1) return
  p.shot = null
  if (distance(p, p.cup) <= e.radius) {
    p.award = Math.max(1, 4 - p.strokes)
    p.score += p.award
    p.x = p.cup.x
    p.z = p.cup.z
    p.hole++
    p.strokes = 0
    p.cooldown = p.shield = .36
  } else {
    p.award = 0
    p.cooldown = p.stun = .24
  }
  tee(p)
}

function prepareBot(s, p, random) {
  if (s.id === 'keeper') p.wait = random(s) < .65 ? .21 : .61
  if (s.id === 'volley') p.wait = .14 + random(s) * .74
  if (s.id === 'discus') p.wait = .35 + random(s) * .5
  if (s.id === 'putt') {
    p.aimAt = .16 + random(s) * 1.08
    // Bots judge a short recovery putt more accurately than a long drive.
    const gap = distance(p, p.cup)
    p.powerAt = Math.min(.98, gap / p.range + (gap < 2 ? .12 : .28) * (random(s) - .5))
  }
}

function bot(s, p, dt, random) {
  const e = s.event
  if (s.id === 'putt') {
    if (p.shot || p.cooldown) return {}
    return { action: p.locked ? p.power >= p.powerAt : p.clock >= p.aimAt }
  }
  if (s.id === 'discus') {
    p.wait -= dt
    if (p.wait > 0 || e.alignment < .68) return {}
    p.wait = 2.2 + 1.05 * random(s)
    return { action: true }
  }
  const x = e.target.x - p.x, z = e.target.z - p.z
  if (s.id === 'keeper') return { x: clamp(x * 2, .88), action: e.eta <= p.wait }
  p.wait -= dt
  const speed = .78 / Math.max(.6, Math.hypot(x, z))
  return p.wait > 0 ? {} : { x: x * speed, z: z * speed }
}

export function step(s, inputs, dt, random = seeded) {
  s.players.forEach((p, seat) => {
    for (const key of ['cooldown', 'shield', 'stun']) p[key] = Math.max(0, p[key] - dt)
    const human = seat < s.humans
    const input = human ? inputs[seat] || {} : bot(s, p, dt, random)
    if (s.id === 'discus') throwDisc(s, p, input, dt)
    else if (s.id === 'putt') {
      const rolling = p.shot
      putt(s, p, input, dt)
      if (!human && rolling && !p.shot) prepareBot(s, p, random)
    } else {
      p.deflectTime = Math.max(0, p.deflectTime - dt)
      intercept(p, input, s.id === 'keeper', dt, s.event.window)
    }
  })
  // Resolve taps against the sight and wind from the displayed frame.
  if (s.id === 'discus') spin(s.event, 14 - s.remaining)
  if (s.id === 'keeper' || s.id === 'volley') rally(s, dt, random)
}

export function cue(s, seat, shared) {
  const e = s.event
  if (e.done) return 'Full time'
  if (s.id === 'keeper') return e.eta <= e.window ? 'Deflect!' : 'Cover the mark'
  if (s.id === 'volley') return shared ? 'Stand in the ring' : 'Rally ×' + s.players[seat].streak + ' · Follow the ring'
  if (s.id === 'discus') {
    if (!shared && s.players[seat].shot) return 'In flight'
    if (!shared && s.players[seat].cooldown) return s.players[seat].meters + ' m'
    if (shared) {
      const [first, second] = s.players
      if (first.cooldown && second.cooldown) return 'Recharging'
      if (first.cooldown || second.cooldown) {
        const pilot = first.cooldown ? 'P2' : 'P1'
        return pilot + (e.alignment >= e.goodAim ? ' Throw!' : ' ready')
      }
    }
    if (e.alignment >= e.goodAim) return e.wind > e.tailwind ? 'Tailwind · Throw!' : 'Throw!'
    return e.wind > e.tailwind ? 'Tailwind' : e.wind < -e.tailwind ? 'Headwind' : 'Light wind'
  }
  const stage = p => {
    if (p.shot) return 'Rolling'
    if (p.cooldown) return p.award ? '+' + p.award : 'Miss'
    if (!p.locked) return Math.abs(p.error) <= e.goodAim ? 'Aim!' : 'Line up'
    if (Math.abs(Math.sin(p.error)) * distance(p, p.cup) > e.radius) return shared ? 'Wide' : 'Wide aim. Tap to roll'
    return p.onTarget ? 'Putt!' : 'Power'
  }
  return shared ? 'P1 ' + stage(s.players[0]) + ' · P2 ' + stage(s.players[1]) : stage(s.players[seat])
}
