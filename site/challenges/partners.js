import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'jelly', title: 'Jelly Crane', goal: 'Carry the jelly together!',
    rule: 'Your tray follows the average of your handles. Reach the glowing saucer for 1 point. Stay close together there for 0.35 s for 1 extra. Pull toward the saucer or tray to share the score.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0xbc6abe, targets: [38, 35, 19, 20, 25, 30, 35, 40]
  },
  {
    id: 'flutes', title: 'Fog Flutes', goal: 'Land your creature in the nest!',
    rule: 'Short adds 1 and Long adds 2. Change your stroke until launch. Get within 1 of the target for 1 point or land exactly for 2. Play on a scoring breath to share the total.',
    control: 'choice', action: 'Short', primary: 'Short', secondary: 'Long', unit: 'points', lane: false,
    color: 0x238695, targets: [32, 26, 17, 20, 25, 30, 35, 40]
  },
  {
    id: 'eclipse', title: 'Pocket Eclipse', goal: 'Light the moth together!',
    rule: 'Aim two lights at the moth for 1 point per second. When it splits, cover both copies to charge twice as fast. Keep moving to help and share the score. Still lights fade after 1 s.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0x596cc1, targets: [16, 16, 12, 8, 10, 12, 14, 16]
  },
  {
    id: 'circus', title: 'Spring Circus', goal: 'Take turns bouncing the acrobat!',
    rule: 'Tap as the shadow lands on your hat for 1 point. An early tap spends it. A perfect bounce sends a gold hoop worth 1 extra if the next pilot lands. Bounce once to share the score.',
    control: 'tap', action: 'Bounce', unit: 'points', lane: false,
    color: 0xd05a52, targets: [32, 31, 19, 20, 25, 30, 35, 40]
  }
]

const eps = 1e-8
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const offset = (team, x, z) => ({ x: team.x + x, z: team.z + z })
const limit = x => Math.max(-2.05, Math.min(2.05, x))

// Keep the workbench in world coordinates, including for mouse aiming.
export function setup(s, random = seeded) {
  s.radius = 5.45
  const e = s.event = { time: 0, wave: 0, teams: [], private: s.players.map(() => 0) }
  const count = Math.floor(s.players.length / 2)
  for (let i = 0; i < count; i++) {
    const seats = [2 * i, 2 * i + 1]
    if (i === count - 1 && s.players.length % 2) seats.push(2 * i + 2)
    const team = { seats, score: 0, x: count === 3 && i === 2 ? 0 : i % 2 ? 2.65 : -2.65,
      z: count === 2 ? 0 : i < 2 ? -2.65 : 2.65 }
    e.teams.push(team)
    seats.forEach((seat, j) => {
      const p = s.players[seat]
      const center = j - (seats.length - 1) / 2
      Object.assign(p, offset(team, center * 1.55, 1.5), {
        crew: i, helped: false, score: 0, y: 0, vx: 0, vz: 0, angle: 0, cooldown: 0, shield: 0, stun: 0
      })
      if (s.id === 'jelly') Object.assign(p, offset(team, center * 1.1, 0), { pull: 0 })
      if (s.id === 'eclipse') Object.assign(p, { cover: -1, focus: 0 })
    })
    if (s.id === 'jelly') {
      Object.assign(e, { radius: .58, squeeze: .77 })
      const pads = [[0, -1.5], [1.5, .8], [-1.5, .8], [1.4, -1.15], [-1.4, -1.15]]
      Object.assign(team, { pads: pads.map(([x, z]) => offset(team, x, z)), pad: 0,
        tray: offset(team, 0, 0), arrived: false, settle: 0 })
      jellyDelay(s, team, random)
    }
    if (s.id === 'eclipse') {
      e.radius = .92
      e.split = false
      Object.assign(team, { fill: 0, lit: false, moths: [offset(team, 0, -.96)] })
      for (const seat of seats) {
        if (seat >= s.humans) e.private[seat] = .25 + .3 * random(s)
      }
    }
    if (s.id === 'circus') team.history = []
  }
  if (s.id === 'flutes') breath(s, random)
  if (s.id === 'circus') spring(s, random)
}

// A helper joins at the team's current score, including late arrivals.
function credit(s, team, points, helpers) {
  team.score += points
  for (const seat of helpers) s.players[seat].helped = true
  for (const seat of team.seats) {
    const p = s.players[seat]
    if (!p.helped) continue
    p.score = team.score
    if (points) p.shield = .35
  }
}

function aim(p, target, pace) {
  const factor = pace / Math.max(.25, dist(p, target))
  return { x: (target.x - p.x) * factor, z: (target.z - p.z) * factor }
}

function move(p, team, input, speed, dt) {
  const x = input?.x || 0, z = input?.z || 0
  const scale = speed / Math.max(1, Math.hypot(x, z))
  p.vx = x * scale
  p.vz = z * scale
  if (x || z) p.angle = Math.atan2(x, z)
  p.x = team.x + limit(p.x + p.vx * dt - team.x)
  p.z = team.z + limit(p.z + p.vz * dt - team.z)
}

function jellyDelay(s, team, random) {
  const e = s.event
  for (const seat of team.seats) {
    if (seat >= s.humans) e.private[seat] = .27 + .45 * random(s)
  }
}

function jelly(s, team, inputs, dt, random) {
  const e = s.event, pad = team.pads[team.pad]
  const pilots = team.seats.map(i => s.players[i])
  const helpers = []
  for (const seat of team.seats) {
    const p = s.players[seat]
    let input = inputs[seat]
    if (seat >= s.humans) input = (e.private[seat] -= dt) > 0 ? {} : aim(p, pad, .7)
    const before = dist(p, pad), stretch = dist(p, team.tray)
    move(p, team, input, 2.55, dt)
    const progress = Math.max(before - dist(p, pad), stretch - dist(p, team.tray))
    p.pull += Math.max(0, progress)
    if (p.pull >= .12) helpers.push(seat)
  }
  for (const axis of ['x', 'z']) team.tray[axis] = pilots.reduce((sum, p) => sum + p[axis], 0) / pilots.length
  const onPad = dist(team.tray, pad) <= e.radius
  const landed = onPad && !team.arrived
  if (landed) {
    team.arrived = true
    team.until = e.time + .8
  }
  const close = onPad && pilots.every(p => dist(p, team.tray) <= e.squeeze)
  team.settle = close ? team.settle + dt : 0
  const bonus = team.settle >= .35 - eps
  credit(s, team, Number(landed) + Number(bonus), helpers)
  if (!bonus && (!team.arrived || e.time < team.until - eps)) return
  team.pad = (team.pad + 1) % team.pads.length
  team.arrived = false
  team.settle = 0
  jellyDelay(s, team, random)
}

function breath(s, random) {
  const e = s.event
  Object.assign(e, { age: 0, phase: 'play' })
  // Match the mix of short and long strokes across all tables.
  const fraction = random(s)
  for (const team of e.teams) {
    const n = team.seats.length
    const target = n + Math.floor(fraction * (n + 1))
    Object.assign(team, { target, sum: 0, gain: 0 })
    for (const seat of team.seats) {
      const p = s.players[seat]
      p.stroke = 0
      if (seat >= s.humans) e.private[seat] = .45 + random(s) * .55
    }
  }
}

function flutes(s, inputs, random) {
  const e = s.event
  e.age = e.time - 2.2 * e.wave
  if (e.phase === 'reveal') {
    if (e.wave < 5 && e.age >= 2.2 - eps) {
      e.wave++
      breath(s, random)
    }
    return
  }
  for (const team of e.teams) {
    const { seats, target } = team
    for (const seat of seats) {
      const p = s.players[seat], input = inputs[seat] || {}
      if (seat < s.humans) {
        if (!!input.action !== !!input.alt) p.stroke = input.alt ? 2 : 1
      } else if (!p.stroke && e.age >= e.private[seat]) {
        // Leave at least a short stroke for each undecided partner.
        const rest = seats.reduce((sum, i) => sum + (i === seat ? 0 : s.players[i].stroke || 1), 0)
        const stroke = rest + 1 < target ? 2 : 1
        p.stroke = random(s) < .21 ? 3 - stroke : stroke
      }
    }
    team.sum = seats.reduce((sum, i) => sum + s.players[i].stroke, 0)
    if (e.age < 1.8 - eps) continue
    team.gain = Math.max(0, 2 - Math.abs(target - team.sum))
    if (team.gain) credit(s, team, team.gain, seats.filter(i => s.players[i].stroke))
    else for (const seat of seats) s.players[seat].stun = .4
  }
  if (e.age >= 1.8 - eps) e.phase = 'reveal'
}

function eclipse(s, inputs, dt, random) {
  const e = s.event
  const split = (e.time - eps) % 3 >= 2
  const changed = split !== e.split
  e.split = split
  for (const team of e.teams) {
    team.moths = split ? [offset(team, -1.12, 0), offset(team, 1.12, 0)] :
      [offset(team, Math.sin(1.25 * e.time), -.96 * Math.cos(1.25 * e.time))]
    const covering = []
    for (const seat of team.seats) {
      const p = s.players[seat]
      let input = inputs[seat]
      if (seat >= s.humans) {
        if (changed) e.private[seat] = .29 + random(s) * .38
        let side = 0
        if (split) {
          const partner = s.players[team.seats[0]]
          side = team.seats[0] < s.humans ? Number(partner.x < team.x) : seat % 2
        }
        input = (e.private[seat] -= dt) > 0 ? {} : aim(p, team.moths[side], .68)
      }
      const { x, z } = p
      // Apply gentle braking only when steering out of an illuminated
      // target. A delayed release can otherwise overshoot the entire moth.
      const leaving = team.moths.some(m => dist(p, m) < e.radius &&
        (m.x - x) * (input?.x || 0) + (m.z - z) * (input?.z || 0) < 0)
      move(p, team, input, leaving ? 1.4 : 3.1, dt)
      const moving = Math.hypot(p.x - x, p.z - z) > .1 * dt
      p.focus = moving ? 1 : Math.max(0, p.focus - dt)
      p.cover = p.focus > eps ? team.moths.findIndex(m => dist(m, p) <= e.radius) : -1
      if (p.cover >= 0) covering.push(seat)
    }
    team.lit = covering.length >= 2 && (!split || team.moths.every((_, j) => covering.some(i => s.players[i].cover === j)))
    if (!team.lit) continue
    team.fill += dt * (split ? 2 : 1)
    const points = Math.floor(team.fill + eps)
    team.fill = Math.max(0, team.fill - points)
    credit(s, team, points, covering)
  }
}

function spring(s, random) {
  const e = s.event
  e.done = false
  e.landing = 1.55 + 1.45 * e.wave
  for (const team of e.teams) {
    team.owner = team.seats[e.wave % team.seats.length]
    team.hoop = team.hit === 'perfect'
    team.hit = ''
    // Bots alternate between aiming for a safe late bounce and risking a hoop.
    if (team.owner >= s.humans) {
      const safe = e.wave % 4 === 0 || e.wave % 4 === 3
      e.private[team.owner] = e.landing + (safe ? .18 + .18 * random(s) : -.46 + .87 * random(s))
    }
  }
}

function circus(s, inputs, random) {
  const e = s.event
  if (e.done) return
  const delta = e.time - e.landing
  for (const team of e.teams) {
    if (team.hit) continue
    const p = s.players[team.owner]
    const tap = team.owner < s.humans ? inputs[team.owner]?.action : e.time >= e.private[team.owner]
    if (tap && delta < -.38 - eps) team.hit = 'early'
    else if (tap && delta <= .38 + eps) {
      team.hit = Math.abs(delta) <= .16 + eps ? 'perfect' : 'good'
      credit(s, team, team.hoop ? 2 : 1, [team.owner])
    } else if (delta >= .38 - eps) team.hit = 'miss'
    if (team.hit === 'early' || team.hit === 'miss') p.stun = .4
  }
  if (delta < .38 - eps) return
  for (const team of e.teams) team.history.push(team.hit)
  if (e.wave === 8) e.done = true
  else {
    e.wave++
    spring(s, random)
  }
}

export function step(s, inputs, dt, random = seeded) {
  s.event.time = 14 - s.remaining
  for (const p of s.players) {
    p.shield = Math.max(0, p.shield - dt)
    p.stun = Math.max(0, p.stun - dt)
  }
  if (s.id === 'jelly') for (const team of s.event.teams) jelly(s, team, inputs, dt, random)
  if (s.id === 'flutes') flutes(s, inputs, random)
  if (s.id === 'eclipse') eclipse(s, inputs, dt, random)
  if (s.id === 'circus') circus(s, inputs, random)
}

export function cue(s, seat, shared) {
  const e = s.event, team = e.teams[s.players[seat].crew]
  const status = fn => shared ? 'P1 ' + fn(0) + ' · P2 ' + fn(1) : fn(seat)
  if (s.id === 'flutes') {
    const aim = team.sum + '/' + team.target
    if (e.phase === 'reveal') return aim + (team.gain ? ' · +' + team.gain : ' · Miss')
    if (shared) return status(i => s.players[i].stroke || '?') + ' → ' + aim
    return ['Pick', 'Short', 'Long'][s.players[seat].stroke] + ' → ' + aim
  }
  if (s.id === 'circus') {
    if (e.done) return team.score + ' points'
    const left = e.landing - e.time
    const turn = team.hit || (left > .38 + eps ? left.toFixed(1) + 's' : 'Tap!')
    return status(i => i === team.owner ? turn : shared ? 'Next' : 'Pilot ' + (team.owner + 1))
  }
  if (s.id === 'jelly') return status(i => {
    const p = s.players[i]
    if (team.settle) return 'Hold!'
    if (team.arrived && dist(p, team.tray) > e.squeeze) return 'Pull in'
    const target = team.pads[team.pad]
    return dist(p, target) <= .35 ? 'Hold' : 'Carry'
  })
  if (s.id === 'eclipse') return status(i => {
    const p = s.players[i]
    if (team.lit) return 'Lit!'
    if (!p.focus) return 'Move!'
    if (!e.split) return 'Track'
    return i % 2 ? 'Right' : 'Left'
  })
}
