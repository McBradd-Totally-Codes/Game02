import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'choir', title: 'Compass Choir', goal: 'Find the buried singer first!',
    control: 'move', action: 'Listen', unit: 'points', lane: false, color: 0x639ccb,
    rule: 'Listen at two different forks. Tap Open at the bud in both fans. A wrong bud locks you out for 1 s. First finds earn 5, later finds 4. Otherwise earn 1 per fork, up to 2.',
    targets: [14, 12, 11, 10, 13, 15, 18, 20]
  },
  {
    id: 'dewdrop', title: 'Dew Divers', goal: 'Bring the most drops home!',
    control: 'move', action: 'Bottle', unit: 'drops', lane: false, color: 0x3ab3b7,
    rule: 'Leaving home starts a 5 s seal. Tap Bottle once per cloud for 1, 2 or 4 drops. Steer home to bank them before the seal or round ends. Each banked drop pays 1 voyage credit.',
    targets: [22, 17, 14, 12, 15, 18, 21, 24]
  },
  {
    id: 'hem', title: 'Halo Tailor', goal: 'Fit 75% of the helmet rim!',
    control: 'steer', horizontal: true, action: '', unit: 'points', lane: false, color: 0xe876a8,
    rule: 'Look ahead. Steer left to stitch inward, right to stitch outward. Use both directions and fit 45 of 60 stitches for 6 points. Otherwise earn 1 per 10, up to 4. Parking or steering one way earns at most 1.',
    targets: [15, 14, 13, 12, 15, 18, 21, 24]
  },
  {
    id: 'luggage', title: 'Lost Luggage', goal: 'Match every traveler to a case!',
    control: 'move', action: 'Return', unit: 'points', lane: false, color: 0xd89544,
    rule: 'Remember which case holds each shape. For each traveler hold a fresh direction and tap Return once. All cases stay available. Earn 1 per match and 2 extra for all four.',
    targets: [11, 10, 9, 8, 10, 12, 14, 16]
  }
]

const tau = Math.PI * 2
const eps = 1e-8
const home = { x: 0, z: 0 }
const names = ['Star', 'Heart', 'Moon', 'Crown']
const pick = (s, random, n) => Math.floor(n * random(s))
const polar = (r, a) => ({ x: r * Math.cos(a), z: r * Math.sin(a) })
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const toward = (a, b) => ({ x: b.x - a.x, z: b.z - a.z })
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))

function shuffled(s, random, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = pick(s, random, i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

function move(p, input, speed, dt) {
  const x = input.x || 0, z = input.z || 0
  const factor = speed * dt / Math.max(1, Math.hypot(x, z))
  p.x += x * factor
  p.z += z * factor
  if (x || z) p.angle = Math.atan2(x, z)
  const radius = Math.hypot(p.x, p.z)
  if (radius > 5.15) {
    p.x *= 5.15 / radius
    p.z *= 5.15 / radius
  }
}

function nearest(p, list, radius, skip = []) {
  let best = -1
  list.forEach((item, i) => {
    if (skip.includes(i)) return
    const d = distance(p, item)
    if (d <= radius + eps) {
      best = i
      radius = d
    }
  })
  return best
}

// These contiguous angular sectors have a unique intersection for every
// pair of forks, with room for an edge on either side of the outer buds.
// The singer is the row index before shuffling, never a fixed position.
const sectors = [
  [[1, 0, 4], [3, 0, 6], [5, 0, 2]],
  [[1, 0, 4], [1, 2], [6, 1]],
  [[2, 3], [1, 2], [5, 0, 2]],
  [[2, 3, 1], [3, 0, 6], [3, 4]],
  [[1, 0, 4], [4, 5], [3, 4]],
  [[5, 6], [4, 5, 3], [5, 0, 2]],
  [[5, 6], [3, 0, 6], [6, 1]]
]

function plant(s, random) {
  const e = s.event
  Object.assign(e, { first: -1, singer: -1, radius: .97, speed: 3.6 })
  const spin = random(s) * tau, sign = random(s) < .5 ? -1 : 1
  const beds = [[.17, -57], [2.12, 6], [2.38, 65], [2.25, 128], [2.44, 187], [2.13, 244], [2.3, 307]]
  const order = shuffled(s, random, beds.map((_, i) => i))
  e.buds = order.map(i => polar(beds[i][0], spin + sign * tau * beds[i][1] / 360))
  e.forks = [0, 1, 2].map(i => polar(4.55, spin + sign * tau * i / 3))
  const row = pick(s, random, beds.length)
  e.private.singer = order.indexOf(row)
  e.private.fans = sectors[row].map((indices, fork) => {
    const buds = indices.map(index => order.indexOf(index))
    const origin = e.forks[fork]
    const center = Math.atan2(-origin.z, -origin.x)
    const offsets = buds.map(index => {
      const { x, z } = toward(origin, e.buds[index])
      const a = Math.atan2(z, x) - center
      return Math.atan2(Math.sin(a), Math.cos(a))
    })
    const lo = Math.min(...offsets), hi = Math.max(...offsets)
    return { fork, buds, angle: center + (lo + hi) / 2, half: (hi - lo) / 2 + .065 }
  })
  e.private.routes = s.players.map((p, i) => {
    Object.assign(p, { fork: -1, near: -1, fans: [], samples: 0, attempt: 0, wrong: -1, found: false, band: -1 })
    if (i < s.humans) return null
    return { fork: pick(s, random, 3), wait: .55 + random(s), mistake: random(s) < .41 }
  })
}

function scout(e, p, route) {
  if (p.stun || e.time < route.wait) return {}
  if (p.samples < 2) {
    if (p.fork === route.fork) return { action: true }
    return toward(p, e.forks[route.fork])
  }
  // Bots see the same two fans as the player, including decoys.
  const [a, b] = p.fans
  const index = a.buds.find(j => b.buds.includes(j) !== route.mistake)
  return p.near === index ? { action: true } : toward(p, e.buds[index])
}

function choir(s, inputs, dt, random) {
  const e = s.event
  s.players.forEach((p, i) => {
    if (p.found) return
    const route = e.private.routes[i]
    const input = route ? scout(e, p, route) : inputs[i] || {}
    const available = p.fork >= 0 && !p.fans.some(f => f.fork === p.fork)
    const probe = p.samples >= 2 && p.near >= 0
    if (!p.stun) p.wrong = -1
    if (input.action && !p.stun && (available || probe)) {
      p.attempt++
      if (available) {
        p.fans.push(e.private.fans[p.fork])
        p.samples++
        p.shield = .35
        if (route) {
          route.wait = e.time + (p.samples === 1 ? .55 : 1.1) + random(s)
          route.fork = nearest(p, e.forks, 10, [p.fork])
        }
      } else if (p.near !== e.private.singer) {
        p.wrong = p.near
        p.stun = 1
        if (route) route.mistake = false
      } else {
        p.found = true
        p.band = Math.floor((e.time + eps) / .4)
        if (e.first < 0) e.first = p.band
        p.score = p.band === e.first ? 5 : 4
        p.shield = .5
        return
      }
    }
    // Leave time to stop and tap even with a delayed keyboard release.
    move(p, input, available || probe ? 1.55 : e.speed, dt)
    p.fork = nearest(p, e.forks, e.radius)
    p.near = nearest(p, e.buds, e.radius)
  })
  if (!s.remaining) {
    e.phase = 'reveal'
    e.singer = e.private.singer
    for (const p of s.players) if (!p.found) p.score = Math.min(2, p.samples)
  }
}

function clouds(s, random) {
  const e = s.event
  Object.assign(e, { home: .75, radius: .65, speed: 1.8 })
  const angle = pick(s, random, 8) * tau / 8
  const turn = (random(s) < .5 ? 1 : -1) * tau / 8
  e.clouds = [.8, 1.45, 2.1].map((t, i) => ({
    ...polar(e.home + e.speed * t, angle + [0, turn, turn * 4][i]), value: 2 ** i
  }))
  e.private.routes = s.players.map((p, i) => {
    Object.assign(p, { near: -1, used: [], trip: 0, diving: false, seal: 5, back: 0, load: 0, lost: 0 })
    if (i < s.humans) return null
    return { goal: -1, wait: .35 + random(s) * .5, cautious: random(s) < .56 }
  })
}

function returnTime(e, p) {
  return Math.max(0, (Math.hypot(p.x, p.z) - e.home) / e.speed) + .4
}

function diver(s, p, route, random) {
  const e = s.event
  if (e.time < route.wait) return {}
  if (route.goal < 0 && !p.load) {
    // Plan against the visible time left. Allow a small aiming delay.
    const options = e.clouds.filter(c => (!route.cautious || c.value < 4) &&
      distance(p, c) / e.speed + returnTime(e, c) < s.remaining)
    if (!options.length) return {}
    route.goal = e.clouds.indexOf(options[pick(s, random, options.length)])
  }
  if (route.goal >= 0 && p.near === route.goal) {
    route.wait = e.time + .25 + random(s) * .4
    const next = e.clouds[1]
    const detour = distance(p, next) / e.speed + returnTime(e, next) + route.wait - e.time
    route.goal = !route.cautious && !p.load && !route.goal && detour < Math.min(p.seal, s.remaining) ? 1 : -1
    return { action: true }
  }
  return toward(p, e.clouds[route.goal] || home)
}

function dock(p, bank) {
  if (bank) {
    if (p.load) p.shield = .4
    p.score += p.load
  } else {
    p.lost += p.load
    p.stun = .5
  }
  // Keep the point of entry so the diver can swim through the spring
  // without teleporting past its center on a delayed release.
  Object.assign(p, { diving: false, seal: 5, back: 0, used: [], load: 0, near: -1 })
}

function dewdrop(s, inputs, dt, random) {
  const e = s.event
  s.players.forEach((p, i) => {
    if (p.stun) return
    const route = e.private.routes[i]
    const input = route ? diver(s, p, route, random) : inputs[i] || {}
    if (input.action && p.near >= 0) {
      p.used.push(p.near)
      p.load += e.clouds[p.near].value
      p.shield = .22
    }
    // A fresh cloud catches a diver moving out through it. Leave time for
    // the Bottle prompt and its reply to cross the network. Turning home
    // always uses cruise speed so the displayed return time stays valid.
    const outbound = p.x * (input.x || 0) + p.z * (input.z || 0) > 0
    const caught = outbound && p.near >= 0 && !input.action
    move(p, input, caught ? e.radius : e.speed, dt)
    const outside = Math.hypot(p.x, p.z) > e.home + eps
    if (p.diving) {
      p.seal = Math.max(0, p.seal - dt)
      // Resolve the crossing before the deadline in the same physics tick.
      if (!outside || p.seal <= eps || !s.remaining) {
        dock(p, !outside)
        if (route) Object.assign(route, { goal: -1, wait: e.time + .45 + random(s) * .55 })
        return
      }
    } else if (outside && s.remaining) {
      p.diving = true
      p.trip++
    }
    p.back = p.diving ? returnTime(e, p) : 0
    p.near = nearest(p, e.clouds, e.radius, p.used)
  })
  if (!s.remaining) e.phase = 'reveal'
}

function pattern(s, random) {
  const e = s.event
  Object.assign(e, { phase: 'intro', progress: 0, speed: 2.25, tolerance: .36 })
  const offset = random(s) * tau
  e.profile = Array.from({ length: 60 }, (_, j) => {
    const a = tau * (j + 1) / 60
    return 2.6 + .53 * Math.cos(6 * a + .72 * Math.sin(a + offset)) + .08 * Math.cos(2 * a + offset)
  })
  e.target = e.profile[59]
  e.private.tailors = s.players.map((p, i) => {
    Object.assign(p, {
      needle: 3.6, seam: [], good: 0, percent: '0%', fitted: false, inward: false, outward: false
    })
    if (i < s.humans) return null
    return { start: .23 + .4 * random(s), slip: pick(s, random, 6), bias: .25 + .13 * random(s) }
  })
}

function rim(e, t) {
  const j = Math.floor(t * 5)
  const a = e.profile[(j + 59) % 60], b = e.profile[j % 60]
  return a + (b - a) * (t * 5 - j)
}

// A lobe has ten stitches. Look for real travel in both directions on
// more than one lobe. Waiting between two nudges adds no travel.
function tracedLobes(seam, tolerance) {
  let count = 0
  for (let start = 0; start < seam.length; start += 10) {
    let inward = 0, outward = 0
    for (let j = Math.max(start, 1); j < start + 10; j++) {
      const change = seam[j] - seam[j - 1]
      if (change < 0) inward -= change
      else outward += change
    }
    if (Math.min(inward, outward) >= tolerance / 2) count++
  }
  return count
}

function hem(s, inputs, dt) {
  const e = s.event
  if (e.phase === 'reveal' || e.time < 1 - eps) return
  const t = clamp(e.time - 1, 0, 12)
  const start = clamp(e.time - dt - 1, 0, 12)
  e.phase = t >= 12 - eps ? 'reveal' : 'play'
  e.age = t
  e.progress = t / 12
  e.target = rim(e, t)
  s.players.forEach((p, i) => {
    let steer = clamp(inputs[i]?.x || 0, -1, 1)
    const bot = e.private.tailors[i]
    if (bot) {
      const next = rim(e, t + .12)
      const drift = Math.floor(t / 2) === bot.slip ? .65 : bot.bias
      steer = t < bot.start ? 0 : clamp((next + drift - p.needle) * 4, -1, 1)
    }
    // The carriage starts outside the hoop. Once engaged its stops sit
    // inside the broad tips, so an overdue release cannot skip a lobe.
    const at = time => clamp(p.needle + steer * e.speed * (time - start), 2.22, Math.max(2.98, p.needle))
    const finish = at(t)
    if (finish < p.needle - eps) p.inward = true
    if (finish > p.needle + eps) p.outward = true
    // Stitch at exact fifths of a second, even on a frame spanning a mark.
    while (p.seam.length < 60 && (p.seam.length + 1) / 5 <= t + eps) {
      const j = p.seam.length
      const sample = at((j + 1) / 5)
      p.seam.push(sample)
      if ((p.inward || p.outward) && Math.abs(sample - e.profile[j]) <= e.tolerance + eps) p.good++
      p.percent = Number((100 * p.good / 60).toFixed(1)) + '%'
    }
    p.needle = finish
    if (e.phase === 'reveal') {
      const both = p.inward && p.outward
      p.fitted = both && p.good >= 45
      const tracking = both && tracedLobes(p.seam, e.tolerance) >= 2
      p.score = p.fitted ? 6 : Math.min(tracking ? 4 : 1, Math.floor(p.good / 10))
    }
  })
}

function carousel(s, random) {
  const e = s.event, secret = e.private
  secret.cases = shuffled(s, random, [0, 1, 2, 3])
  secret.owners = shuffled(s, random, [0, 1, 2, 3])
  Object.assign(e, { phase: 'intro', wave: -1, owner: -1, cases: secret.cases })
  secret.guesses = s.players.map(() => [-1, -1, -1, -1])
  secret.held = s.players.map(() => -1)
  secret.blocked = s.players.map(() => -1)
  secret.memory = s.players.map((p, i) => {
    Object.assign(p, { aim: -1, locked: false, correct: 0, reunited: false })
    if (i < s.humans) return null
    const memory = [...e.cases]
    if (random(s) < .73) {
      const a = pick(s, random, 4), b = (a + 1 + pick(s, random, 3)) % 4
      ;[memory[a], memory[b]] = [memory[b], memory[a]]
    }
    return memory
  })
}

function spoke({ x = 0, z = 0 }) {
  if (Math.max(Math.abs(x), Math.abs(z)) < .2) return -1
  return Math.abs(x) > Math.abs(z) ? x > 0 ? 1 : 3 : z > 0 ? 2 : 0
}

function luggage(s, inputs, random) {
  const e = s.event, secret = e.private
  if (e.phase === 'reveal') return
  e.age = e.wave < 0 ? e.time : e.time - 3 - 2.6 * e.wave
  // A press on the handoff tick still belongs to the departing traveler.
  // Nothing about a receipt's correctness is public until all four lock.
  s.players.forEach((p, i) => {
    const input = inputs[i] || {}
    const held = secret.held[i] = spoke(input)
    if (input.released || secret.blocked[i] !== held) secret.blocked[i] = -1
    if (p.locked || e.phase !== 'play') return
    let press = input.action
    p.aim = held === secret.blocked[i] ? -1 : held
    if (secret.memory[i]) {
      if (e.age < secret.wait[i] - .2) return
      p.aim = secret.memory[i].indexOf(e.owner)
      press = e.age >= secret.wait[i]
    }
    if (press) {
      p.locked = true
      secret.guesses[i][e.wave] = p.aim
      p.aim = -1
    }
  })
  if (e.time < 3 + (e.wave + 1) * 2.6 - eps) return
  e.age = 0
  if (++e.wave === 4) {
    Object.assign(e, { phase: 'reveal', cases: secret.cases, owners: secret.owners, owner: -1 })
    s.players.forEach((p, i) => {
      p.aim = -1
      p.guesses = secret.guesses[i]
      p.correct = p.guesses.filter((guess, j) => e.cases[guess] === e.owners[j]).length
      p.reunited = p.correct === 4
      p.score = p.correct + (p.reunited ? 2 : 0)
    })
    return
  }
  Object.assign(e, { phase: 'play', cases: [], owner: secret.owners[e.wave] })
  secret.wait = s.players.map(() => .83 + random(s) * 1.24)
  secret.blocked = [...secret.held]
  for (const p of s.players) {
    p.aim = -1
    p.locked = false
  }
}

export function setup(s, random = seeded) {
  s.radius = 5.45
  const e = s.event = { time: 0, age: 0, wave: 0, phase: 'play', private: {} }
  for (const p of s.players) {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, stun: 0, shield: 0, cooldown: 0 })
  }
  if (s.id === 'choir') plant(s, random)
  if (s.id === 'dewdrop') clouds(s, random)
  if (s.id === 'hem') pattern(s, random)
  if (s.id === 'luggage') carousel(s, random)
}

export function step(s, inputs, dt, random = seeded) {
  const e = s.event
  e.time = e.age = 14 - s.remaining
  for (const p of s.players) {
    if (p.stun && p.stun <= dt + eps && s.id === 'dewdrop') p.x = p.z = 0
    p.stun = p.stun > dt + eps ? p.stun - dt : 0
    p.shield = Math.max(0, p.shield - dt)
  }
  if (s.id === 'choir') choir(s, inputs, dt, random)
  if (s.id === 'dewdrop') dewdrop(s, inputs, dt, random)
  if (s.id === 'hem') hem(s, inputs, dt)
  if (s.id === 'luggage') luggage(s, inputs, random)
}

export function cue(s, seat, shared) {
  const e = s.event
  const status = fn => shared ? 'P1 ' + fn(s.players[0]) + ' · P2 ' + fn(s.players[1]) : fn(s.players[seat])
  if (s.id === 'choir') return status(p => {
    if (p.found) return p.score === 5 ? 'First!' : 'Found!'
    if (e.phase === 'reveal') return 'Survey ' + p.score
    if (p.stun) return 'Wrong bud'
    if (p.fork >= 0 && !p.fans.some(f => f.fork === p.fork)) return 'Listen!'
    return p.samples < 2 ? p.samples + '/2 forks' : p.near < 0 ? 'Overlap' : 'Bud ' + (p.near + 1)
  })
  if (s.id === 'dewdrop') return status(p => {
    if (e.phase === 'reveal') return p.score + ' in ' + p.lost + ' lost'
    if (p.stun) return 'Popped!'
    if (p.diving && p.back > Math.min(p.seal, s.remaining)) return 'Hurry ' + p.load
    if (p.near >= 0) return 'Bottle ' + e.clouds[p.near].value
    return p.load ? 'Home · ' + p.load : 'Dive'
  })
  if (s.id === 'hem') return status(p => {
    if (e.phase === 'intro') return 'Left = in'
    if (e.phase === 'reveal') return p.percent + (p.fitted ? ' Fit!' : '')
    const shift = e.target - p.needle
    return Math.abs(shift) <= e.tolerance ? 'On line' : shift < 0 ? 'In ←' : 'Out →'
  })
  if (s.id === 'luggage') {
    if (e.phase === 'intro') return 'Remember the cases'
    if (e.phase === 'reveal') return status(p => p.reunited ? 'All four!' : p.correct + '/4')
    return names[e.owner] + ' · ' + status(p => p.locked ? 'Sealed' :
      e.age >= 2.2 ? 'Transit' : ['↑', '→', '↓', '←'][p.aim] ?? 'Aim')
  }
  return ''
}
