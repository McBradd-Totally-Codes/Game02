import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'customs', title: 'Critter Customs', goal: 'Match the boots and wings!',
    rule: 'Aim diagonally and tap Send once per hatchling. Two boots go left, four go right. Wings go up, bare backs go down. Earn 1 point per match. Most points wins.',
    control: 'move', action: 'Send', unit: 'points', lane: false,
    color: 0x58bf89, targets: [25, 23, 21, 20, 25, 30, 35, 40]
  },
  {
    id: 'nap', title: 'Nap Capsule', goal: 'Count 3 seconds, then 5!',
    rule: 'Watch two 1-second breaths. From lights out, tap Mark after 3 seconds, then 5 seconds after your first tap. Each count earns 3 points within 0.25 s, 2 within 0.6 s or 1 within 1.2 s. Most points wins.',
    control: 'tap', action: 'Mark', unit: 'points', lane: false,
    color: 0x9882e6, targets: [12, 11, 10, 8, 10, 12, 14, 16]
  },
  {
    id: 'shutter', title: 'Firefly Camera', goal: 'Track the sparkling firefly!',
    rule: 'Move the lens and tap Snap once per sparkle. Follow that insect through the crossing. Earn 1 point for the right insect and 1 extra for open wings. Watch the sparkle change hands. Most points wins.',
    control: 'move', action: 'Snap', unit: 'points', lane: false,
    color: 0x29acb5, targets: [15, 14, 13, 12, 15, 18, 21, 24]
  },
  {
    id: 'kernels', title: 'Popcorn Panic', goal: 'Scoop or risk a roast!',
    rule: 'Scoop for 1 point or Roast for 3 if the shared draw pops, 0 if it burns. Each bowl shows the odds. More roasts remove one safe kernel next time. More scoops add one. Most points wins.',
    control: 'choice', primary: 'Scoop', secondary: 'Roast', action: 'Scoop', unit: 'points', lane: false,
    color: 0xe99143, targets: [34, 27, 23, 20, 25, 30, 35, 40]
  }
]

const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x))
const reached = (time, end) => time >= end - 1e-8
const pick = (s, random, count) => Math.floor(random(s) * count)

function shuffle(s, random, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = pick(s, random, i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

function result(p, points) {
  p.score += points
  if (points) p.shield = .36
  else p.stun = .36
}

export function setup(s, random = seeded) {
  s.radius = 5.45
  const e = s.event = { time: 0, age: 0, wave: -1, phase: 'intro', private: {} }
  for (const p of s.players) {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, cooldown: 0, stun: 0, shield: 0 })
  }
  if (s.id === 'customs') {
    e.burrows = [0, 1, 2, 3].map(i => ({
      boots: i % 2 ? 4 : 2, wings: i < 2, x: i % 2 ? 3 : -3, z: i < 2 ? -2.3 : 2.3
    }))
    e.private.queue = shuffle(s, random, Array.from({ length: 12 }, (_, i) => i % 4))
    e.critter = e.private.queue[0]
    for (const p of s.players) Object.assign(p, { aim: -1, sent: -1, sentAt: -1 })
  }
  if (s.id === 'nap') {
    e.wave = 0
    e.private.marks = s.players.map(() => [])
    for (const p of s.players) p.taps = 0
  }
  if (s.id === 'shutter') {
    e.radius = 1.35
    e.subject = pick(s, random, 3)
    e.previous = -1
    e.bugs = [{}, {}, {}]
    for (const p of s.players) Object.assign(p, { near: -1, photo: null })
    flutter(e)
  }
  if (s.id === 'kernels') {
    Object.assign(e, { wave: 0, safe: 4 })
    bowl(s, random)
  }
  // Vary which cues bots misread, without giving them future answers.
  if (s.id === 'customs' || s.id === 'shutter') {
    const count = s.id === 'customs' ? 12 : 5
    e.private.errors = s.players.map((_, i) => {
      if (i < s.humans) return []
      const errors = count === 12 ? 4 + pick(s, random, 3) : i === s.players.length - 1 ? 2 : 3
      return shuffle(s, random, Array.from({ length: count }, (_, j) => j < errors))
    })
  }
}

// Remember each axis independently. Two keyboard keys need not land on
// the same tick, and releasing a touch stick preserves the selected sign.
function aim(p, x, z) {
  if (!(Math.abs(x) > .2 || Math.abs(z) > .2)) return
  const right = Math.abs(x) > .2 ? x > 0 : p.aim % 2 === 1
  const down = Math.abs(z) > .2 ? z > 0 : p.aim >= 2
  p.aim = Number(right) + 2 * Number(down)
}

function customs(s, inputs, random) {
  const e = s.event
  e.age = e.time - (e.wave + 1)
  // Dispatch the hatchling still on screen before the carousel advances.
  if (e.phase === 'play') s.players.forEach((p, i) => {
    if (p.sent >= 0) return
    let input = inputs[i] || {}
    if (i >= s.humans) {
      const wait = e.private.wait[i]
      if (e.age < wait - .15) return
      const error = e.private.errors[i][e.wave]
      const sign = e.burrows[error ? e.critter ^ (i % 2 ? 1 : 2) : e.critter]
      input = { x: Math.sign(sign.x), z: Math.sign(sign.z), action: e.age >= wait }
    }
    aim(p, input.x, input.z)
    if (!input.action || p.aim < 0) return
    p.sent = p.aim
    p.sentAt = e.time
    result(p, Number(p.sent === e.critter))
  })
  if (e.phase === 'reveal' || !reached(e.age, 1)) return
  e.age = 0
  if (++e.wave === 12) {
    e.phase = 'reveal'
    return
  }
  e.phase = 'play'
  e.critter = e.private.queue[e.wave]
  e.private.wait = s.players.map(() => .4 + .44 * random(s))
  for (const p of s.players) {
    p.sent = p.sentAt = -1
    p.stun = p.shield = 0
  }
}

function precision(length, goal) {
  const error = Math.abs(length - goal)
  return error <= .25 + 1e-8 ? 3 : error <= .6 + 1e-8 ? 2 : error <= 1.2 + 1e-8 ? 1 : 0
}

function nap(s, inputs, random) {
  const e = s.event
  e.age = e.time - [0, 2, 13][e.wave]
  if (e.phase === 'intro') {
    if (reached(e.time, 2)) {
      Object.assign(e, { phase: 'play', wave: 1, age: 0 })
      e.private.wait = s.players.map(() => 3 + 2.4 * (random(s) - .5))
    }
    return
  }
  if (e.phase !== 'play') return
  // Award both intervals together at lights on. Even the fuel meter and
  // victory sound must stay silent about the timing of other pilots.
  if (reached(e.time, 13)) {
    Object.assign(e, { phase: 'reveal', wave: 2, age: 0 })
    s.players.forEach((p, i) => {
      const marks = e.private.marks[i]
      p.lengths = marks.map((t, j) => t - (j ? marks[0] : 2))
      p.lengths.forEach((length, j) => { p.score += precision(length, j ? 5 : 3) })
    })
    return
  }
  s.players.forEach((p, i) => {
    if (p.taps === 2) return
    if (i < s.humans ? !inputs[i]?.action : e.age < e.private.wait[i]) return
    e.private.marks[i].push(e.time)
    if (++p.taps === 1 && i >= s.humans) {
      const drift = (random(s) < .5 ? -1 : 1) * (.32 + .83 * random(s))
      e.private.wait[i] = e.age + 5 + drift
    }
  })
}

// Cross paths in the first second, then linger apart so a late shot can
// still catch open wings. Reflect the triangle at each end for continuity.
function flutter(e) {
  const age = e.phase === 'intro' ? 0 : e.phase === 'play' ? e.age : 2.4
  const side = e.wave % 2 === 1 && e.phase === 'play' ? -1 : 1
  const t = Math.min(1, Math.max(0, (age - .23) / 1.1))
  const travel = Math.cos(Math.PI * t) * side
  e.sparkle = e.phase === 'intro' || e.phase === 'play' && e.age < .5
  e.bugs.forEach((bug, i) => {
    const bend = Math.sin(Math.PI * t)
    bug.x = (i - 1) * 3.1 * travel + (i === 1 ? 1 : -.55) * bend
    bug.z = (i === 1 ? 2.5 : -1.75) * travel + (i - 1) * bend * .65
    const flap = .4 * (1 + Math.cos(15 * e.time + i))
    const stretch = 1.35 - Math.abs(age - 1.77) * 1.35
    bug.spread = Math.min(1, Math.max(.9 * flap, stretch))
    bug.open = bug.spread >= .8
  })
}

function closest(p, e) {
  let near = -1, distance = e.radius
  e.bugs.forEach((bug, i) => {
    const d = Math.hypot(p.x - bug.x, p.z - bug.z)
    if (d <= distance) {
      distance = d
      near = i
    }
  })
  return near
}

function photograph(s, inputs, dt, random) {
  const e = s.event
  // Freeze the exact insect and pose visible when the button was pressed.
  // A click on the handoff frame belongs to the outgoing exposure.
  if (e.phase === 'play') s.players.forEach((p, i) => {
    if (p.photo || (i < s.humans ? !inputs[i]?.action : e.age < e.private.wait[i])) return
    const bug = e.bugs[p.near]
    const open = !!bug?.open
    const points = p.near === e.subject ? 1 + Number(open) : 0
    p.photo = { bug: p.near, open, spread: bug?.spread ?? 0, points, time: e.time }
    result(p, points)
  })
  const wave = Math.floor((e.time - 1.5 + 1e-8) / 2.4)
  const change = wave !== e.wave
  e.age = wave < 0 ? e.time : Math.max(0, e.time - 1.5 - wave * 2.4)
  if (change) {
    e.wave = wave
    e.phase = wave === 5 ? 'reveal' : 'play'
    if (wave < 5) {
      if (wave) {
        e.previous = e.subject
        e.subject = (e.subject + 1 + pick(s, random, 2)) % 3
      }
      e.private.wait = s.players.map(() => 1.31 + .94 * random(s))
      for (const p of s.players) {
        p.photo = null
        p.shield = p.stun = 0
      }
    }
  }
  flutter(e)
  if (e.phase !== 'play') return
  s.players.forEach((p, i) => {
    if (p.photo) return
    let input = inputs[i] || {}
    if (i >= s.humans) {
      const tracked = e.private.errors[i][wave] ? (e.subject + 1) % 3 : e.subject
      const bug = e.bugs[tracked]
      input = e.age < .35 ? {} : { x: bug.x - p.x, z: bug.z - p.z }
    }
    const x = input.x || 0, z = input.z || 0
    // Slow down inside any viewfinder hit, including a decoy, so a
    // keyboard player has time to release the keys before overshooting.
    const speed = (p.near >= 0 ? 3.2 : 7) / Math.max(1, Math.hypot(x, z))
    p.x = clamp(p.x + dt * x * speed, 4)
    p.z = clamp(p.z + dt * z * speed, 3.25)
    p.near = closest(p, e)
  })
}

function bowl(s, random) {
  const e = s.event
  Object.assign(e, { age: 0, phase: 'play', next: e.safe, draw: -1 })
  for (const p of s.players) p.choice = -1
  e.private.wait = s.players.map(() => .37 + random(s) * .8)
}

function kernels(s, inputs, random) {
  const e = s.event
  e.age = Math.max(0, e.time - 2 * e.wave)
  if (e.phase === 'reveal') {
    if (e.wave < 6 && reached(e.age, 2)) {
      e.wave++
      e.safe = e.next
      bowl(s, random)
    }
    return
  }
  let balance = 0
  s.players.forEach((p, i) => {
    if (p.choice < 0) {
      if (i < s.humans) {
        const input = inputs[i] || {}
        if (!!input.action !== !!input.alt) p.choice = Number(!!input.alt)
      } else if (e.age >= e.private.wait[i]) {
        p.choice = Number(e.safe > 2 && random(s) < e.safe / 6)
      }
    }
    if (p.choice >= 0) balance += p.choice ? -1 : 1
  })
  e.next = Math.max(1, Math.min(5, e.safe + Math.sign(balance)))
  if (!reached(e.age, 1.5)) return
  e.phase = 'reveal'
  e.draw = pick(s, random, 6)
  for (const p of s.players) {
    if (p.choice >= 0) result(p, p.choice === 0 ? 1 : e.draw < e.safe ? 3 : 0)
  }
}

export function step(s, inputs, dt, random = seeded) {
  s.event.time = 14 - s.remaining
  for (const p of s.players) {
    p.stun = Math.max(0, p.stun - dt)
    p.shield = Math.max(0, p.shield - dt)
  }
  if (s.id === 'customs') customs(s, inputs, random)
  if (s.id === 'nap') nap(s, inputs, random)
  if (s.id === 'shutter') photograph(s, inputs, dt, random)
  if (s.id === 'kernels') kernels(s, inputs, random)
}

export function cue(s, seat, shared) {
  const e = s.event
  const status = fn => shared ? 'P1 ' + fn(s.players[0]) + ' · P2 ' + fn(s.players[1]) : fn(s.players[seat])
  if (s.id === 'customs') {
    if (e.phase === 'intro') return 'Aim diagonally'
    if (e.phase === 'reveal') return status(p => p.score + '/12')
    const sign = e.burrows[e.critter]
    return sign.boots + ' boots · ' + (sign.wings ? 'Wings' : 'Bare')
  }
  if (s.id === 'nap') {
    if (e.phase === 'intro') return '1 s breath · ' + (e.age < 1 ? '1/2' : '2/2')
    if (e.phase === 'play') return status(p => ['Count 3 s', 'Count 5 s', 'Marked'][p.taps])
    return status(p => [0, 1].map(i => p.lengths[i]?.toFixed(1) ?? '–').join(' / ') + ' s')
  }
  if (s.id === 'shutter') {
    if (e.phase === 'intro') return 'Follow the sparkle'
    return status(p => p.photo ? (p.photo.points ? '+' + p.photo.points : 'Miss') :
      e.phase === 'reveal' ? 'Time!' : p.near < 0 ? 'Track' : e.bugs[p.near].open ? 'Open!' : 'Snap!')
  }
  if (s.id === 'kernels') {
    if (e.phase === 'reveal') return (e.draw < e.safe ? 'Pop!' : 'Burn!') + ' · ' + status(p =>
      p.choice < 0 ? 'Miss' : p.choice ? e.draw < e.safe ? '+3' : '0' : '+1')
    return e.safe + '/6 pop · ' + status(p => p.choice < 0 ? 'Pick' : p.choice ? 'Roast' : 'Scoop')
  }
  return ''
}
