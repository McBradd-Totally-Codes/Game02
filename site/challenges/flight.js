import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'drift', title: 'Dockside Drift', goal: 'Brake on each glowing fuel pad!',
    rule: 'Your hovercraft keeps gliding. Tap Brake on the lit pad and stay still until it fills. Each refill earns one point.',
    control: 'move', action: 'Brake', unit: 'refills', targets: [25, 21, 18, 14, 18, 21, 25, 28],
    color: 0x7bf5ff, lane: false
  },
  {
    id: 'slingshot', title: 'Parcel Pitch', goal: 'Launch ahead of the moving basket!',
    rule: 'Watch the launcher swing. Tap to send a parcel where the basket will be. Earn two points for the center or one for the edge.',
    control: 'tap', action: 'Launch', unit: 'points', targets: [26, 25, 23, 22, 28, 33, 39, 44],
    color: 0xf8a58f, lane: true
  },
  {
    id: 'tether', title: 'Satellite Sweep', goal: 'Tow your satellite through the lit ring!',
    rule: 'Steer past the glowing ring so the satellite trailing behind you swings through it. Each ring earns one point.',
    control: 'steer', action: '', unit: 'rings', targets: [24, 22, 20, 18, 23, 27, 32, 36],
    color: 0x8060be, lane: false
  },
  {
    id: 'boost', title: 'Rocket Raceway', goal: 'Boost on straights. Coast into bends!',
    rule: 'Tap to speed up on the straight. Stop tapping before the bend or you’ll skid and lose speed. Each meter earns one point.',
    control: 'tap', action: 'Boost', unit: 'meters', targets: [177, 174, 171, 168, 210, 252, 294, 336],
    color: 0x87edc4, lane: false
  }
]

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const radial = (i, radius) => ({ x: radius * Math.sin(i * Math.PI / 4), z: -radius * Math.cos(i * Math.PI / 4) })
const basket = time => 3 * Math.sin(time * .94)
const aim = time => -4.5 * Math.cos(time * 2.25)
const flight = .56
const straight = 5.2
const halfLap = straight + Math.PI * 2.75
const turns = [2, 1, -2, 3, 1, -3]

export function setup(s, random = seeded) {
  const count = s.players.length
  if (s.id === 'boost') s.event = { limit: 6.2 }
  else if (s.id === 'slingshot') s.event = { aim: aim(0), target: basket(0), radius: 1.4 }
  else s.event = { pads: Array.from({ length: 8 }, (_, i) => radial(i, 3.95)), radius: 1.2 }
  s.players.forEach((p, seat) => {
    Object.assign(p, { angle: 0, vx: 0, vz: 0, y: 0, shield: 0, stun: 0, cooldown: 0 })
    if (seat >= s.humans) p.wait = .18 + random(s) * .6
    if (s.id === 'boost') {
      // Opposite starting lines give every pilot a full straight and a clear view.
      const track = 2.85 - 1.65 * Math.floor(seat / 2) / Math.max(1, Math.ceil(count / 2) - 1)
      Object.assign(p, { track, meters: 0, speed: 0, y: .2 })
      racePosition(s, p, seat)
    } else if (s.id === 'slingshot') {
      const spacing = Math.min(1.75, 6.5 / Math.max(1, count - 1))
      Object.assign(p, { x: (seat - (count - 1) / 2) * spacing, z: 4.4, shot: null, award: 0 })
    } else {
      const next = Math.floor(seat * 8 / count)
      Object.assign(p, radial(next, 1.8), { next, angle: Math.PI - next * Math.PI / 4 })
      if (s.id === 'tether') p.orb = { ...radial(next, .93), vx: 0, vz: 0 }
      else p.charge = p.brake = 0
    }
  })
}

function integrate(body, dt) {
  body.x += body.vx * dt
  body.z += body.vz * dt
  const d = Math.hypot(body.x, body.z)
  if (d <= 5.5) return
  const x = body.x / d, z = body.z / d
  // Slide along the arena edge without storing any outward momentum.
  const normal = Math.max(0, x * body.vx + z * body.vz)
  body.vx -= x * normal
  body.vz -= z * normal
  body.x = 5.5 * x
  body.z = 5.5 * z
}

function steer(s, p, input, dt) {
  const x = input.x || 0, z = input.z || 0
  const length = Math.hypot(x, z)
  if (length > .01) p.angle = Math.atan2(x, z)
  const speed = (p.orb ? 5.6 : 7.2) / Math.max(1, length)
  const response = p.orb ? 1 : 1 - Math.exp(-3.2 * dt)
  p.vx += (speed * x - p.vx) * response
  p.vz += (speed * z - p.vz) * response
  if (!p.orb) {
    p.brake = Math.max(0, p.brake - dt)
    if (input.action && !p.cooldown) {
      p.brake = .33
      p.cooldown = .57
    }
    if (p.brake) p.vx = p.vz = 0
  }
  integrate(p, dt)
  const pad = s.event.pads[p.next]
  if (p.orb) {
    // Slack cable at short range. A stretched cable pulls the satellite, which
    // carries its own momentum when the pilot turns or stops.
    const orb = p.orb
    const gap = distance(p, orb)
    const pull = gap > .55 ? 46 * (gap - .55) / gap : 0
    orb.vx += ((p.x - orb.x) * pull - 8 * orb.vx) * dt
    orb.vz += ((p.z - orb.z) * pull - 8 * orb.vz) * dt
    integrate(orb, dt)
    if (distance(orb, pad) > s.event.radius) return
  } else {
    const stopped = distance(p, pad) <= s.event.radius && Math.hypot(p.vx, p.vz) < .75
    p.charge = stopped ? p.charge + dt / .28 : 0
    if (p.charge < 1) return
    p.charge = 0
  }
  p.next = (p.next + turns[p.score % turns.length] + 8) % 8
  p.score++
  p.shield = .32
}

function launch(s, p, input, dt) {
  if (!p.shot && !p.cooldown && input.action) {
    p.shot = { x: 0, z: 3.7, y: .6, destination: s.event.aim, age: 0 }
    p.cooldown = .88
  }
  if (!p.shot) return
  const shot = p.shot
  shot.age += dt
  const t = Math.min(1, shot.age / flight)
  shot.x = shot.destination * t
  shot.z = 3.7 - 7 * t
  shot.y = .6 + 7 * t * (1 - t)
  if (t < 1) return
  const landing = 14 - s.remaining - (shot.age - flight)
  const gap = Math.abs(shot.x - basket(landing))
  const points = gap <= .65 ? 2 : gap <= s.event.radius ? 1 : 0
  p.award = points
  p.score += points
  p.shield = points ? .32 : 0
  p.stun = points ? 0 : .32
  p.shot = null
}

const boostSpeed = speed => Math.min(10, Math.max(5, speed + 2.35))
const drag = 4

function racePosition(s, p, seat) {
  // Score on a common center line. Compress the visible inner bends so no
  // seat gains distance from a shorter lane.
  const leg = Math.floor(p.meters / halfLap)
  const sign = (leg + seat) % 2 ? -1 : 1
  const run = p.meters % halfLap
  p.curve = run >= straight
  const theta = Math.max(0, (run - straight) / 2.75)
  p.x = sign * (Math.min(run, straight) - straight / 2 + p.track * Math.sin(theta))
  p.z = -sign * p.track * Math.cos(theta)
  p.angle = sign * Math.PI / 2 - theta
  // Warn before the next tap would exceed safe corner speed, with a small
  // margin for the delay between seeing the cue and reacting to it.
  p.warning = p.curve || boostSpeed(p.speed) ** 2 > s.event.limit ** 2 + 2 * drag * (straight - run - .45)
}

function race(s, p, seat, input, dt) {
  if (input.action && !p.cooldown && !p.stun) {
    p.speed = boostSpeed(p.speed)
    p.cooldown = .22
    p.shield = .18
  }
  const floor = p.curve ? 4 : 0
  p.speed = p.stun ? 1.8 : Math.max(floor, p.speed - (p.curve ? .5 : drag) * dt)
  p.meters += p.speed * dt
  p.score = Math.floor(p.meters)
  racePosition(s, p, seat)
  if (p.curve && p.speed > s.event.limit) {
    p.speed = 1.8
    p.stun = .98
    p.shield = 0
  }
}

function bot(s, p, dt, random) {
  p.wait -= dt
  if (p.wait > 0) return {}
  if (s.id === 'boost') {
    p.wait = .25 + random(s) * .36
    return { action: !p.warning || random(s) < .2 }
  }
  if (s.id === 'slingshot') {
    if (Math.abs(s.event.target - s.event.aim) > .9) return {}
    p.wait = 1.32 + random(s) * .85
    return { action: true }
  }
  const goal = s.event.pads[p.next]
  const gap = distance(p, goal)
  if (gap < (p.orb ? .18 : .85)) {
    p.wait = .42 + random(s) * .55
    return { action: !p.orb }
  }
  const speed = (p.orb ? .63 : .65) / gap
  return { x: (goal.x - p.x) * speed, z: (goal.z - p.z) * speed }
}

export function step(s, inputs, dt, random = seeded) {
  s.players.forEach((p, seat) => {
    for (const key of ['cooldown', 'shield', 'stun']) p[key] = Math.max(0, p[key] - dt)
    const input = seat < s.humans ? inputs[seat] || {} : bot(s, p, dt, random)
    if (s.id === 'boost') race(s, p, seat, input, dt)
    else if (s.id === 'slingshot') launch(s, p, input, dt)
    else steer(s, p, input, dt)
  })
  // Launch along the line the player saw before advancing the launcher.
  if (s.id === 'slingshot') {
    const time = 14 - s.remaining
    s.event.aim = aim(time)
    s.event.target = basket(time)
  }
}

export function cue(s, seat, shared) {
  const p = s.players[seat]
  if (s.id === 'drift') {
    if (shared) return 'Brake on your lit pad'
    if (p.charge) return 'Refueling…'
    return distance(p, s.event.pads[p.next]) <= s.event.radius ? 'Brake here!' : 'Glide to the lit pad'
  }
  if (s.id === 'tether') return 'Tow through the ring'
  if (s.id === 'slingshot') return 'Aim ahead of the basket'
  const signal = pilot => pilot.stun ? 'Skid!' : pilot.warning ? 'Coast' : 'Boost'
  return shared ? 'P1 ' + signal(s.players[0]) + ' · P2 ' + signal(s.players[1]) : signal(p)
}
