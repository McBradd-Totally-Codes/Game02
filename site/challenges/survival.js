import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'tempest', title: 'Pulse Tide', goal: 'Be the last pilot standing in each heat!',
    action: 'Jump', control: 'tap', unit: 'points', lane: false, color: 0xff755a,
    targets: [27, 26, 25, 24, 30, 36, 42, 48],
    rule: 'Jump each ring for one point. A hit ends your heat. Clear more rings than any rival in a heat for two extra points. Most points across three heats wins.'
  },
  {
    id: 'glacier', title: 'Glacier Run', goal: 'Slip through the ice gaps and reach the summit!',
    action: '', control: 'steer', horizontal: true, unit: 'points', lane: false, color: 0x4ed9ff,
    targets: [26, 24, 22, 20, 25, 30, 35, 40],
    rule: 'Steer left or right as you climb. Each moving gap earns one point. Clear at least six of eight to reach the finish for two more. Most points wins.'
  },
  {
    id: 'sentry', title: 'Sentry Shift', goal: 'Take turns aiming and dodging the beam!',
    action: '', control: 'steer', horizontal: true, unit: 'points', lane: false, color: 0xffb845,
    targets: [11, 10, 9, 8, 13, 18, 25, 32],
    rule: 'Steer left or right. Take one turn aiming the beam for one point per hit. On crew, move outside the beam or into cover for one point. Standing still earns nothing. Most points wins.'
  },
  {
    id: 'lifeline', title: 'Tiny Tow', goal: 'Shield the baby bots before the spiky rocks hit!',
    action: 'Guard', control: 'move', unit: 'saves', lane: false, color: 0x4be3a1,
    targets: [13, 12, 11, 10, 13, 15, 18, 20],
    rule: 'Move near a baby bot and tap Guard before impact. Each pilot who guarded it gets one point when it arrives safely. Guard several in a trip. Most saves wins.'
  }
]

const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x))
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const turn = Math.PI * 2
export const guardRadius = 1.65

function score(p, amount = 1) {
  p.score += amount
  p.shield = .32
}

// Each heat has four rings. Their different centers change each pilot's
// contact time, so rank by rings cleared, never by the order of collisions.
function heat(s, number, random) {
  const angle = random(s) * turn
  const rings = [0, 1.18, 2.27, 3.29].map((start, i) => ({
    start, x: .84 * Math.cos(angle + i * 2), z: .84 * Math.sin(angle + i * 2),
    speed: 4.1 + number * .38 + i * .48, r: 0
  }))
  s.event = { heat: number, rings, done: false }
  s.players.forEach((p, i) => {
    const angle = turn * (i + .5) / s.players.length
    p.x = 3.65 * Math.sin(angle)
    p.z = 3.65 * Math.cos(angle)
    p.angle = angle + Math.PI
    p.next = p.out = p.y = p.cooldown = p.shield = p.stun = 0
    p.eta = distance(p, rings[0]) / rings[0].speed
    if (i >= s.humans) p.skip = 1 + (i + number) % 3
  })
}

function tide(s, inputs, elapsed, random) {
  const number = Math.min(2, Math.floor(elapsed * 3 / 14 + 1e-8))
  // The tap on the transition tick belongs to the previous heat.
  const changed = number !== s.event.heat
  if (changed) heat(s, number, random)
  const e = s.event
  if (e.done) return
  const time = elapsed - number * 14 / 3
  for (const r of e.rings) r.r = clamp(Math.max(0, time - r.start) * r.speed, 6.15)
  s.players.forEach((p, i) => {
    if (p.out) return
    const jump = i < s.humans ? inputs[i]?.action : p.next !== p.skip && p.eta <= .28
    if (!changed && jump && !p.cooldown && p.next < e.rings.length) p.cooldown = .67
    const t = Math.max(0, .67 - p.cooldown)
    p.y = Math.max(0, 12 * t * (.62 - t))
    const r = e.rings[p.next]
    if (!r) return
    p.eta = r.start + distance(p, r) / r.speed - time
    if (p.eta > 0) return
    if (p.y < .32) {
      p.stun = .3
      p.out = 1
      p.y = 0
    } else {
      score(p)
      const next = e.rings[++p.next]
      p.eta = next ? next.start + distance(p, next) / next.speed - time : 10
    }
  })
  if (time < 4.24) return
  for (const p of s.players) p.y = 0
  e.done = true
  const best = Math.max(...s.players.map(p => p.next))
  const leaders = s.players.filter(p => p.next === best)
  if (best && leaders.length === 1) score(leaders[0], 2)
}

function course(s, random) {
  const side = random(s) < .5 ? 1 : -1
  const gates = Array.from({ length: 8 }, (_, index) => ({
    index, x: 0, z: 0, r: 1.4, side: side * (-1) ** index, phase: random(s) * turn
  }))
  s.event = { gates }
  ice(s.event, 0)
  s.players.forEach((p, i) => {
    p.x = (i % 2 ? -1 : 1) * .54
    p.z = .5 + 2.6 * i / (s.players.length - 1)
    p.angle = Math.PI
    p.next = 0
    p.finished = false
    if (i >= s.humans) p.skip = Math.floor(random(s) * 4)
  })
}

function ice(e, elapsed) {
  e.scroll = Math.min(62, elapsed * 5)
  e.finishZ = e.scroll - 60
  for (const g of e.gates) {
    g.z = e.scroll - 7 - g.index * 7
    g.x = g.side * (2.8 + .82 * Math.sin(elapsed * 1.9 + g.phase))
  }
}

function climb(s, inputs, elapsed, dt) {
  const e = s.event
  ice(e, elapsed)
  s.players.forEach((p, i) => {
    const g = e.gates[p.next]
    if (!g) {
      // Stop the camera at the line. Keep pilots who missed qualification
      // below it so the scene and the results show the same finishers.
      const qualified = p.score >= 6
      const row = i / (s.players.length - 1)
      const z = qualified ? -1.8 + 2.8 * row : 2.7 + 1.5 * row
      p.vx = dt ? clamp(((row - .5) * 8 - p.x) / dt, 6.5) : 0
      p.x += p.vx * dt
      p.z += clamp(z - p.z, 4 * dt)
      p.angle = Math.PI
      if (!p.finished && qualified && e.finishZ >= p.z) {
        p.finished = true
        score(p, 2)
      }
      return
    }
    const steer = i < s.humans ? inputs[i]?.x || 0 :
      g.index % 4 === p.skip ? 0 : clamp(g.x - p.x, .82)
    p.vx = p.stun ? 0 : 8 * clamp(steer, 1)
    p.x = clamp(p.x + p.vx * dt, 4.75)
    p.angle = Math.atan2(p.vx, -5)
    if (g.z < p.z) return
    p.next++
    if (Math.abs(g.x - p.x) <= g.r) score(p)
    else {
      p.stun = .3
      p.z = Math.min(4.2, p.z + .38)
    }
  })
}

function shift(s, number, random) {
  const n = s.players.length
  const covers = [-1, 1].map(side => ({ x: side * 2.4, r: .9 }))
  const e = s.event = {
    sentry: number, aim: 0, width: 1.85, locked: false, fired: false, progress: 0,
    covers, direction: random(s) < .5 ? -1 : 1
  }
  s.players.forEach((p, i) => {
    const row = (i - number + n) % n - 1
    p.x = row < 0 ? 0 : (row % 2 ? -1 : 1) * (row % 3 + 1)
    p.z = row < 0 ? -4.1 : .2 + row * 3.6 / (n - 2)
    p.angle = row < 0 ? 0 : Math.PI
    p.covered = p.moved = p.hit = false
    p.vx = p.stun = p.shield = 0
    if (i >= s.humans) {
      p.wait = .2 + random(s) * .32
      // One runner cuts across open ground each shift. Others seek
      // the moving shelters, leaving a shot for a watchful sentry.
      p.target = row < 0 ? (i + 1 + Math.floor(random(s) * (n - 1))) % n :
        row === 0 ? -1 : Number(random(s) < .5)
    }
  })
  return e
}

function sweep(s, inputs, elapsed, dt, random) {
  const n = s.players.length
  const number = Math.min(n - 1, Math.floor(elapsed * n / 14 + 1e-8))
  const e = s.event.sentry === number ? s.event : shift(s, number, random)
  e.progress = elapsed * n / 14 - number
  if (e.fired) return
  const gun = s.players[e.sentry]
  e.locked = (.83 - e.progress) * 14 / n <= .32
  const drift = e.direction * 1.25 * Math.sin(turn * e.progress)
  e.covers[0].x = -2.4 + drift
  e.covers[1].x = 2.4 + drift
  s.players.forEach((p, i) => {
    const aiming = i === e.sentry
    let steer = inputs[i]?.x || 0
    if (i >= s.humans) {
      p.wait -= dt
      const target = aiming ? s.players[p.target].x :
        p.target === -1 ? -e.direction * (e.progress - .5) * 2 : e.covers[p.target].x
      steer = p.wait > 0 ? 0 : clamp(target - p.x, .66)
    }
    p.vx = aiming && e.locked ? 0 : 6.6 * clamp(steer, 1)
    if (Math.abs(p.vx) > .45) p.moved = true
    p.x = clamp(p.x + p.vx * dt, aiming ? 3.45 : 4.75)
    if (aiming) e.aim = p.x
    else p.covered = e.covers.some(c => Math.abs(c.x - p.x) <= c.r)
  })
  if (e.progress < .83) return
  e.fired = true
  for (const p of s.players) {
    p.vx = 0
    if (p === gun) continue
    if (!p.covered && Math.abs(p.x - e.aim) <= e.width) {
      p.hit = true
      p.stun = .3
      if (gun.moved) score(gun)
    } else if (p.moved) score(p)
  }
}

function convoy(s, wave, random) {
  const count = s.players.length < 6 ? 2 : 3
  const babies = Array.from({ length: count }, (_, i) => ({
    x: 0, z: 4.3, lane: (i - (count - 1) / 2) * 3.2,
    phase: random(s) * turn, helpers: [], guarded: false, dead: false, safe: false
  }))
  const dangers = babies.map((b, i) => ({
    x: 0, z: 0, r: .56, side: b.lane > 0 || (!b.lane && wave % 2) ? 1 : -1,
    impact: 1.72 + .37 * ((wave + i) % count), spent: false
  }))
  s.event = { babies, dangers, wave }
  positions(s.event, 0)
  s.players.forEach((p, i) => {
    if (i < s.humans) return
    p.target = (i + wave) % count
    p.wait = wave === i % 4 ? 3.5 : .12 + random(s) * .32
  })
}

function positions(e, time) {
  e.babies.forEach((b, i) => {
    const d = e.dangers[i]
    if (!b.safe && !b.dead) {
      b.x = b.lane + .66 * Math.sin(b.phase + time * 2)
      b.z = 4.3 - Math.min(time, 3.15) * 8.6 / 3.15
    }
    d.z = 4.3 - d.impact * 8.6 / 3.15
    const target = b.lane + .66 * Math.sin(b.phase + d.impact * 2)
    d.x = target + (d.side * 5.6 - target) * (1 - Math.min(1, time / d.impact) ** 2)
  })
}

export function nearby(e, p, seat) {
  let closest, range = guardRadius
  e.babies.forEach((b, i) => {
    if (e.dangers[i].spent || b.helpers.includes(seat)) return
    const gap = distance(p, b)
    if (gap <= range) {
      closest = b
      range = gap
    }
  })
  return closest
}

function escort(s, inputs, elapsed, dt, random) {
  const wave = Math.min(3, Math.floor(elapsed / 3.5 + 1e-8))
  const changed = wave !== s.event.wave
  if (changed) convoy(s, wave, random)
  const e = s.event
  const time = elapsed - wave * 3.5
  positions(e, time)
  s.players.forEach((p, i) => {
    let { x = 0, z = 0, action } = inputs[i] || {}
    if (i >= s.humans) {
      p.wait -= dt
      const b = e.babies[p.target]
      const gap = distance(b, p)
      // After guarding, flank the baby instead of hiding behind it.
      // Two bots escorting one baby take opposite sides.
      const guarding = b.helpers.includes(i)
      const side = i - s.humans < e.babies.length ? 1 : -1
      const dx = b.x - p.x + (guarding ? Math.sign(b.lane) * side * 1.22 : 0)
      const dz = b.z - p.z + (guarding ? .72 : 0)
      const speed = p.wait > 0 || b.dead || b.safe ? 0 : .85 / Math.max(1, Math.hypot(dx, dz))
      x = dx * speed
      z = dz * speed
      action = p.wait <= 0 && gap < 1.35 && nearby(e, p, i) === b
    }
    const speed = 6.8 / Math.max(1, Math.hypot(x, z))
    p.vx = x * speed || 0
    p.vz = z * speed || 0
    if (x || z) p.angle = Math.atan2(x, z)
    p.x += p.vx * dt
    p.z += p.vz * dt
    const scale = Math.max(1, Math.hypot(p.x, p.z) / 5.5)
    p.x /= scale
    p.z /= scale
    if (changed || !action || p.cooldown) return
    p.cooldown = .42
    p.pulse = .3
    const b = nearby(e, p, i)
    if (!b) p.stun = .3
    else {
      b.guarded = true
      b.helpers.push(i)
    }
  })
  e.babies.forEach((b, i) => {
    if (b.dead || b.safe) return
    const d = e.dangers[i]
    if (!d.spent && distance(d, b) < d.r + .32) {
      d.spent = true
      b.dead = !b.guarded
    }
    if (time >= 3.15 && !b.dead) {
      b.safe = true
      for (const seat of b.helpers) score(s.players[seat])
    }
  })
}

export function setup(s, random = seeded) {
  s.players.forEach((p, i) => {
    Object.assign(p, { y: 0, vx: 0, vz: 0, out: 0, stun: 0, shield: 0, cooldown: 0, pulse: 0 })
    if (s.id === 'lifeline') {
      p.x = (i - (s.players.length - 1) / 2) * 7 / (s.players.length - 1)
      p.z = 2.35
      p.angle = 0
    }
  })
  if (s.id === 'tempest') heat(s, 0, random)
  if (s.id === 'glacier') course(s, random)
  if (s.id === 'sentry') shift(s, 0, random)
  if (s.id === 'lifeline') convoy(s, 0, random)
}

export function step(s, inputs, dt, random = seeded) {
  for (const p of s.players) {
    for (const key of ['cooldown', 'stun', 'shield', 'pulse']) p[key] = Math.max(0, p[key] - dt)
  }
  const elapsed = 14 - s.remaining
  if (s.id === 'tempest') tide(s, inputs, elapsed, random)
  if (s.id === 'glacier') climb(s, inputs, elapsed, dt)
  if (s.id === 'sentry') sweep(s, inputs, elapsed, dt, random)
  if (s.id === 'lifeline') escort(s, inputs, elapsed, dt, random)
}

export function cue(s, seat, shared) {
  const e = s.event
  function hint(i) {
    const p = s.players[i]
    if (s.id === 'tempest') {
      if (p.out) return e.heat < 2 ? 'Next heat' : 'Out'
      if (e.done || p.next === 4) return 'Still up!'
      return !p.cooldown && p.eta <= .52 ? 'Jump!' : 'Heat ' + (e.heat + 1)
    }
    if (s.id === 'glacier') {
      const g = e.gates[p.next]
      if (!g) return p.finished ? 'Finished!' : p.score >= 6 ? 'Final glide' : 'Short'
      if (p.stun) return 'Ice hit!'
      return Math.abs(g.x - p.x) <= g.r ? 'On track' : g.x > p.x ? 'Go right' : 'Go left'
    }
    if (s.id === 'sentry') {
      if (i === e.sentry) return e.fired ? 'Fired!' : e.locked ? 'Locked' : 'Aim beam'
      if (e.fired) return p.hit ? 'Hit!' : p.moved ? 'Safe!' : 'Move next'
      if (!p.moved) return 'Dodge!'
      if (p.covered) return 'Covered'
      return Math.abs(e.aim - p.x) <= e.width ? 'Dodge!' : 'Clear'
    }
    if (nearby(e, p, i)) return p.cooldown ? 'Charging' : 'Guard!'
    if (e.babies.some(b => b.helpers.includes(i))) return p.shield ? 'Saved!' : 'Guarding'
    return e.dangers.every(d => d.spent) ? 'Next trip' : 'Find a bot'
  }
  return shared ? 'P1 ' + hint(0) + ' · P2 ' + hint(1) : hint(seat)
}
