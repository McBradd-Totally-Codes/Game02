import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'freight', title: 'Freight Falls', goal: 'Pick the fastest route!',
    rule: 'Pick in the first second. Lift takes 1.2 s, or 2.4 s if over half ride. Ramp takes 1.8 s. Earn 1 point per trip. Finish all four for 1 extra per pilot, minus 1 per faster finisher. Fastest total time wins.',
    control: 'choice', action: 'Lift', primary: 'Lift', secondary: 'Ramp', unit: 'points',
    lane: false, color: 0xdb7445, targets: [25, 21, 17, 12, 15, 18, 21, 24]
  },
  {
    id: 'sling', title: 'Slipstream Sling', goal: 'Draft behind a skiff and burst past!',
    rule: 'Steer into a wake for 0.7 s. Tap Burst when charged. Pass up to two rivals per burst and stay ahead for 0.3 s to earn 1 point each. An early tap stalls you. The pack reverses halfway. Most passes win.',
    control: 'move', horizontal: true, action: 'Burst', unit: 'passes',
    lane: false, color: 0x2694b7, targets: [27, 18, 15, 12, 15, 18, 21, 24]
  },
  {
    id: 'quarry', title: 'Switchback Quarry', goal: 'Carve stairs and climb together!',
    rule: 'Move up to a seam. Tap Cut once per ledge or follow a rival. Walk up an open stair for 1 point. Earn 1 extra the first time another pilot uses your stair. Most points wins.',
    control: 'move', action: 'Cut', unit: 'points',
    lane: false, color: 0xb38448, targets: [27, 21, 17, 12, 15, 18, 21, 24]
  },
  {
    id: 'hitch', title: 'Rocket Hitch', goal: 'Jump off before the engine vents!',
    rule: 'Each rider adds 1 heat per post. Tap Uncouple for 1 point plus the posts passed. Go over the limit and riders score zero. Reach the finish and tap at the bell for 8. Most points wins.',
    control: 'tap', action: 'Uncouple', unit: 'points',
    lane: false, color: 0x8d53c2, targets: [15, 12, 10, 8, 10, 12, 14, 16]
  }
]

const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x))
const elapsed = s => 14 - s.remaining

function award(p, points = 1) {
  p.score += points
  p.shield = .35
}

export function setup(s, random = seeded) {
  s.radius = 5.45
  const e = s.event = { time: 0, wave: 0 }
  const n = s.players.length
  for (const p of s.players) {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, cooldown: 0, shield: 0, stun: 0 })
  }
  if (s.id === 'freight') {
    e.capacity = Math.floor(n / 2)
    for (const p of s.players) Object.assign(p, { travel: 0, rank: 0 })
    departure(s, random)
  }
  if (s.id === 'sling') {
    Object.assign(e, { wakeLength: 4.4, wakeWidth: 2.6 })
    s.players.forEach((p, i) => {
      Object.assign(p, { x: i < 2 ? 0 : (i % 2 ? -3 : 3), z: 3.4 - 6.8 * i / (n - 1),
        charge: 0, wake: i ? -1 : 1, burst: 0, bursts: 0, passes: [], wait: (i === 1 ? 1.1 : .35) + random(s) * .42 })
    })
  }
  if (s.id === 'quarry') {
    e.radius = 1.15
    e.ledges = Array.from({ length: 6 }, (_, i) => [-1, 1].map(side => ({
      x: side * (i ? (i % 2 ? 3.2 : 1.2) + .38 * random(s) : 2.2), z: 3 - i * 1.5,
      owner: -1, progress: 0, used: false
    })))
    s.players.forEach((p, i) => {
      Object.assign(p, { x: (i % 2 ? 1 : -1) * (.5 + Math.floor(i / 2)), z: 4.5,
        level: 0, cut: false, near: -1, wait: .65 + random(s) * .7 })
    })
  }
  if (s.id === 'hitch') {
    Object.assign(e, { post: 0, heat: 0, limit: 4 * n, riders: n, vent: false, bell: false, progress: 0 })
    // Early exits at posts 2, 3 and 4 leave exactly enough heat for a
    // solo rider to make the bell. Other crews may instead force a vent.
    const early = s.humans === 1 && random(s) < .25
    e.private = s.players.map((p, seat) => {
      const wild = seat === s.humans + 1
      const bail = early ? seat + 1 : wild && random(s) < .65 ? 3 : 7
      Object.assign(p, { riding: true, leftAt: -1 })
      return { wait: .28 + random(s) * .34, bail, risk: wild && bail === 7 }
    })
  }
}

function departure(s, random) {
  Object.assign(s.event, { age: 0, phase: 'play', load: 0, sunk: false })
  for (const p of s.players) Object.assign(p, { choice: -1, progress: 0, wait: .28 + random(s) * .55, start: p.travel })
}

function freight(s, inputs, random) {
  const e = s.event
  e.age = e.time - e.wave * 3.5
  if (e.wave < 3 && e.age >= 3.5 - 1e-8) {
    e.wave++
    return departure(s, random) // The last reveal's taps cannot buy a new ticket.
  }
  if (e.phase === 'play') {
    s.players.forEach((p, i) => {
      if (p.choice !== -1) return
      const input = inputs[i] || {}
      if (i < s.humans) {
        if (!!input.action !== !!input.alt) p.choice = Number(!!input.alt)
      } else if (e.age >= p.wait) {
        p.choice = random(s) < e.capacity / s.players.length + .12 ? 0 : 1
      }
    })
    if (e.age < 1 - 1e-8) return
    e.phase = 'reveal'
    e.load = s.players.filter(p => p.choice === 0).length
    e.sunk = e.load > e.capacity
    for (const p of s.players) {
      if (p.choice < 0) p.stun = .4
      if (p.choice === 0 && e.sunk) p.stun = .55
    }
  }
  for (const p of s.players) {
    if (p.choice < 0 || p.progress === 1) continue
    const duration = p.choice ? 1.8 : e.sunk ? 2.4 : 1.2
    p.progress = e.age >= 1 + duration - 1e-8 ? 1 : Math.max(0, e.age - 1) / duration
    p.travel = Math.round((p.start + p.progress * duration) * 100) / 100
    if (p.progress === 1) award(p)
  }
  // Compare only completed trips. Waiting for the final arrival avoids
  // favoring a lift rider who actually took longer on earlier terraces.
  if (e.wave === 3 && s.players.every(p => p.choice < 0 || p.progress === 1)) {
    const finishers = s.players.filter(p => p.score === 4)
    for (const p of finishers) {
      p.rank = 1 + finishers.filter(q => q.travel < p.travel).length
      award(p, s.players.length + 1 - p.rank)
      p.shield = .6
    }
  }
}

function wake(s, p, inLane) {
  const e = s.event
  let closest = -1, best = Infinity
  s.players.forEach((q, i) => {
    const gap = p.z - q.z, offset = Math.abs(q.x - p.x)
    if (gap <= 0 || inLane && (gap > e.wakeLength || offset > e.wakeWidth / 2)) return
    const distance = gap + offset
    if (distance < best) {
      best = distance
      closest = i
    }
  })
  return closest
}

function slingBot(s, p, dt, random) {
  if (p.stun) return {}
  // Pull out of a crowded center lane for the pass, so a pilot cannot
  // keep drafting the whole field by simply sitting in the middle.
  if (p.burst) return { x: p.flank }
  p.wait -= dt
  if (p.wait > 0) return {}
  if (p.charge === 1) {
    p.wait = .24 + .55 * random(s)
    p.flank = Math.abs(p.x) < 1.5 ? (random(s) < .5 ? -1 : 1) : 0
    return { action: true }
  }
  const leader = s.players[p.wake < 0 ? wake(s, p, false) : p.wake]
  return leader ? { x: clamp(leader.x - p.x, .84) } : {}
}

function sling(s, inputs, dt, random) {
  const e = s.event, pilots = s.players
  // Reverse the pack without awarding any passes from the reshuffle.
  if (!e.wave && e.time >= 7 - 1e-8) {
    e.wave++
    for (const p of pilots) {
      p.z *= -1
      p.charge = p.burst = p.stun = 0
      p.wake = -1
      p.passes = []
    }
    return
  }
  const moves = pilots.map((p, i) => i < s.humans ? inputs[i] || {} : slingBot(s, p, dt, random))
  pilots.forEach((p, i) => {
    const input = moves[i]
    if (input.action && !p.stun && !p.burst) {
      p.bursts++
      if (p.charge === 1) {
        p.burst = .8
        p.passes = pilots.map(q => q.z < p.z ? 0 : -1)
        p.earned = 0
      } else p.stun = .5
      p.charge = 0
    }
    // A released stick settles in the nearest lane.
    const x = input.x || 0
    p.vx = Math.abs(x) > .1 ? 8 * x : clamp(3 * Math.round(p.x / 3) - p.x, dt * 7) / dt
    p.x = clamp(p.x + p.vx * dt, 3)
    p.angle = Math.atan2(p.vx, -8)
  })
  // The wind tunnel keeps the pack together. Apply the same shift and
  // zoom to every pilot so neither can create a pass by itself.
  let front = Infinity, back = -Infinity
  pilots.forEach((p, i) => {
    const wind = .56 * Math.sin(e.time * 1.7 + i * 2.4)
    p.z += (wind - .24 * p.z - (p.burst ? 7.4 : 0)) * dt
    front = Math.min(front, p.z)
    back = Math.max(back, p.z)
  })
  for (const p of pilots) p.z = (p.z - (front + back) / 2) * Math.min(1, 6.8 / (back - front))
  for (const [seat, p] of pilots.entries()) {
    // Only pilots ahead at launch are eligible. Allow a pass on the
    // final burst tick to finish its confirmation after thrust ends.
    p.passes.forEach((hold, i) => {
      if (hold < 0 || p.earned === 2) return
      if (p.z >= pilots[i].z) p.passes[i] = p.burst ? 0 : -1
      else if (!p.burst && !hold) p.passes[i] = -1
      else if (hold + dt < .3 - 1e-8) p.passes[i] += dt
      else {
        p.passes[i] = -1
        p.earned++
        award(p)
      }
    })
    p.wake = wake(s, p, true)
    if (p.burst) {
      p.burst = p.burst > dt + 1e-8 ? p.burst - dt : 0
    } else if (!p.stun && p.charge < 1) {
      p.charge = p.wake < 0 ? 0 : Math.min(1, p.charge + dt / .7 + 1e-10)
      if (p.charge === 1 && seat >= s.humans) p.wait = .32 + .63 * random(s)
    }
  }
}

function quarryBot(p, row, dt) {
  p.wait -= dt
  if (p.wait > 0) return {}
  const seam = row[p.x < 0 ? 0 : 1]
  return { x: clamp(seam.x - p.x, .85), z: -.75, action: p.near >= 0 && seam.owner === -1 && !p.cut }
}

function quarry(s, inputs, dt, random) {
  const e = s.event
  // If every cutter at a closed ledge misses, a single unowned stair
  // crumbles open on a timer. It cannot pay an assist.
  e.ledges.forEach((row, level) => {
    if (e.time >= 2 * (level + 1) && row.every(seam => seam.owner === -1) &&
        s.players.some(p => p.level === level && p.cut)) row[level % 2].owner = -2
    for (const seam of row) {
      if (seam.owner !== -1) seam.progress = Math.min(1, seam.progress + dt / .6 + 1e-10)
    }
  })
  // Rotate priority for simultaneous cuts on the very same seam.
  const n = s.players.length
  for (let k = 0; k < n; k++) {
    const i = (k + Math.floor(e.time * 60)) % n
    const p = s.players[i], row = e.ledges[p.level]
    if (!row) continue
    const input = i < s.humans ? inputs[i] || {} : quarryBot(p, row, dt)
    if (input.action && !p.cut) {
      p.cut = true
      const seam = row[p.near]
      if (!seam) p.stun = .35
      else if (seam.owner === -1) seam.owner = i
    }
    const x = input.x || 0, z = input.z || 0, speed = 4.7 / Math.max(1, Math.hypot(x, z))
    p.vx = x * speed
    p.vz = z * speed
    if (x || z) p.angle = Math.atan2(x, z)
    p.x = clamp(p.x + p.vx * dt, 4)
    p.z = Math.max(row[0].z, Math.min(row[0].z + 1.5, p.z + p.vz * dt))
    p.near = row.findIndex(seam => Math.hypot(seam.x - p.x, seam.z - p.z) <= e.radius)
    const stair = row[p.near]
    if (stair?.progress !== 1 || p.z > stair.z + .12) continue
    award(p)
    if (!stair.used && stair.owner >= 0 && stair.owner !== i) {
      award(s.players[stair.owner])
      stair.used = true
    }
    p.z = stair.z
    p.level++
    p.near = -1
    p.cut = false
    p.vx = p.vz = 0
    if (i >= s.humans) p.wait = .3 + random(s) * 1.3
  }
}

export function uncoupleNow(e) {
  return e.bell || e.heat + e.riders > e.limit && (e.heat === e.limit || e.progress >= .65)
}

function hitch(s, inputs) {
  const e = s.event
  if (e.vent) return
  // Everyone reacts to the same heat forecast, even on the crossing tick.
  const danger = e.heat + e.riders > e.limit
  s.players.forEach((p, i) => {
    if (!p.riding) return
    const bot = e.private[i]
    const jump = i < s.humans ? inputs[i]?.action :
      e.bell ? e.time >= 13 + bot.wait * .7 :
        e.progress >= bot.wait && (danger && !bot.risk || e.post >= bot.bail)
    if (!jump) return
    award(p, e.post + 1)
    p.shield = .6
    p.leftAt = e.time
    p.riding = false
    e.riders--
  })
  if (e.bell) return
  e.progress = e.time * 7 / 13 - e.post
  if (e.progress < 1 - 1e-8) return
  if (e.heat + e.riders > e.limit) {
    e.vent = true
    e.progress = 1
    for (const p of s.players) {
      if (!p.riding) continue
      p.riding = false
      p.leftAt = e.time
      p.stun = .65
    }
    e.riders = 0
    return
  }
  e.heat += e.riders
  e.bell = ++e.post === 7
  e.progress = e.bell ? 1 : 0
}

export function step(s, inputs, dt, random = seeded) {
  s.event.time = elapsed(s)
  for (const p of s.players) {
    for (const key of ['stun', 'shield', 'cooldown']) p[key] = Math.max(0, p[key] - dt)
  }
  if (s.id === 'freight') freight(s, inputs, random)
  if (s.id === 'sling') sling(s, inputs, dt, random)
  if (s.id === 'quarry') quarry(s, inputs, dt, random)
  if (s.id === 'hitch') hitch(s, inputs)
}

export function cue(s, seat, shared) {
  const e = s.event, me = s.players[seat]
  const status = fn => shared ? 'P1 ' + fn(s.players[0]) + ' · P2 ' + fn(s.players[1]) : fn(me)
  if (s.id === 'freight') {
    if (e.phase === 'play') return status(p => p.choice === -1 ? shared ? 'Pick' : 'Lift or Ramp?' : 'Locked')
    if (e.age < 1.9 && e.load) return e.sunk ? 'Lift sank!' : 'Lift clear!'
    return status(p => p.choice < 0 ? 'Miss' : p.rank ? '#' + p.rank : p.travel.toFixed(1) + ' s')
  }
  if (s.id === 'quarry') return status(p => {
    const row = e.ledges[p.level]
    if (!row) return 'Summit!'
    const seam = row[p.near]
    if (seam?.progress === 1) return 'Climb!'
    if (seam && seam.owner !== -1) return 'Opening'
    if (p.cut) return row.some(q => q.owner !== -1) ? 'Follow' : 'Wait'
    return seam ? 'Cut!' : 'Find seam'
  })
  if (s.id === 'sling') return status(p => {
    if (p.stun) return 'Stall'
    if (p.burst) return 'Surge!'
    if (p.charge === 1) return 'Burst!'
    if (p.wake >= 0) return 'Hold'
    const q = s.players[wake(s, p, false)]
    if (!q) return 'Leading'
    if (Math.abs(q.x - p.x) <= e.wakeWidth / 2) return 'Hold'
    return q.x < p.x ? '← Wake' : 'Wake →'
  })
  if (s.id === 'hitch') {
    if (!me.riding && !(shared && s.players[1].riding)) return status(p => p.score ? '+' + p.score : 'Vented')
    if (e.bell) return 'Bell! Uncouple!'
    if (uncoupleNow(e)) return 'Too hot! Uncouple!'
    if (e.heat + e.riders > e.limit) return 'Watch riders!'
    return 'Heat ' + e.heat + '/' + e.limit + ' · +' + e.riders
  }
  return ''
}
