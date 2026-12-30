const turn = Math.PI * 2
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

function route(size, radius, star = false) {
  return Array.from({ length: size }, (_, i) => {
    const angle = i * turn / size - Math.PI / 2
    const r = star && i % 2 ? radius * .44 : radius
    return { x: Math.cos(angle) * r, z: Math.sin(angle) * r }
  })
}

// Keep the outer lanes inside the playable disk, even at the start line.
export const laneWidth = count => Math.min(2, 7.8 / (count - 1))

export function setupEvent(s) {
  const count = s.players.length
  s.fish = []
  s.it = count > 4 && s.board ? s.board.captain : 0
  s.tagTimer = 0
  s.green = true
  s.progress = s.beat = 0
  s.hurdle = -5
  s.gates = s.outline = []
  if (s.id === 'fishing') {
    s.fish = route(8, 2.6).map((o, i) => ({ ...o, angle: i * turn / 8 }))
  }
  if (s.id === 'motor') s.gates = route(Math.max(6, count), 4)
  if (s.id === 'draw') s.outline = route(10, 4.5, true)
  s.players.forEach((p, i) => {
    p.next = p.lastBeat = 0
    if (['signals', 'runner', 'balloon', 'dance'].includes(s.id)) {
      p.x = (i - (count - 1) / 2) * laneWidth(count)
      p.z = s.id === 'signals' ? 3 : s.id === 'runner' ? 2 : 1.5
      p.angle = 0
    }
    const trail = s.gates.length ? s.gates : s.outline
    if (trail.length) {
      const start = Math.floor(i * trail.length / count)
      const origin = trail[start]
      p.next = (start + 1) % trail.length
      p.x = origin.x
      p.z = origin.z
      const goal = trail[p.next]
      p.angle = Math.atan2(goal.x - p.x, goal.z - p.z)
    }
  })
}

function chase(s, p, target, random) {
  if (!target) return {}
  return {
    x: target.x - p.x, z: target.z - p.z,
    action: distance(p, target) < 1.45 && random(s) < .18
  }
}

function bot(s, p, seat, random, dt) {
  if (s.id === 'fishing') {
    const fish = s.fish.reduce((a, b) => distance(p, a) < distance(p, b) ? a : b)
    const input = chase(s, p, fish, random)
    if (p.wait > 0) {
      p.wait -= dt
      input.action = false
    } else if (input.action) p.wait = .55
    return input
  }
  if (s.id === 'tag') {
    if (s.it !== seat) {
      const rival = s.players[s.it]
      const near = distance(p, rival) < 3
      return { x: near ? p.x - rival.x : -p.x, z: near ? p.z - rival.z : -p.z }
    }
    const targets = s.players.filter(o => o !== p && !o.shield)
    const next = targets.sort((a, b) => distance(a, p) - distance(b, p))[0]
    return chase(s, p, next, random)
  }
  if (s.id === 'motor' || s.id === 'draw') {
    const goal = (s.id === 'motor' ? s.gates : s.outline)[p.next]
    const angle = Math.atan2(goal.x - p.x, goal.z - p.z) + Math.sin(s.remaining * 3 + seat) * .35
    return { x: Math.sin(angle), z: Math.cos(angle) }
  }
  p.wait -= dt
  if (p.wait > 0) return {}
  if (s.id === 'runner') {
    if (s.hurdle < -.9 || s.hurdle > .4) return {}
    p.wait = 1
    return { action: random(s) < .82 }
  }
  if (s.id === 'dance') {
    if (s.beat < .79 || s.beat > .94) return {}
    p.wait = .47
    if (random(s) < .2) return {}
  } else {
    p.wait = .29 + random(s) * .25
    if (s.id === 'signals' && !s.green && random(s) < .9) return {}
  }
  return { action: !p.next, alt: !!p.next }
}

function walk(p, input, dt, speed) {
  const x = input.x || 0, z = input.z || 0
  const length = Math.hypot(x, z)
  if (length > .01) p.angle = Math.atan2(x, z)
  const pace = speed / Math.max(1, length)
  p.vx = x * pace
  p.vz = z * pace
  p.x += p.vx * dt
  p.z += p.vz * dt
  const d = Math.hypot(p.x, p.z)
  if (d > 5.5) {
    p.x *= 5.5 / d
    p.z *= 5.5 / d
  }
}

function steer(s, p, input, dt) {
  const motor = s.id === 'motor'
  const path = motor ? s.gates : s.outline
  if (Math.hypot(input.x || 0, input.z || 0) > .1) {
    const desired = Math.atan2(input.x, input.z)
    const delta = Math.atan2(Math.sin(desired - p.angle), Math.cos(desired - p.angle))
    const limit = dt * (motor ? 5.5 : 9)
    p.angle += Math.max(-limit, Math.min(limit, delta))
  }
  const speed = motor ? 4.3 + (14 - s.remaining) * .12 : 4.8
  walk(p, { x: Math.sin(p.angle), z: Math.cos(p.angle) }, dt, speed)
  if (distance(p, path[p.next]) < 1.15) {
    p.score++
    p.next = (p.next + 1) % path.length
    p.cooldown = .18
  }
}

function catchFish(s, p) {
  const fish = s.fish.find(o => distance(p, o) < 1.55)
  if (!fish) return
  p.score++
  fish.angle += Math.PI
  fish.x = Math.cos(fish.angle) * 4.5
  fish.z = Math.sin(fish.angle) * 4.5
}

function tag(s, p, seat) {
  if (s.it !== seat) return
  const target = s.players.find(o => o !== p && !o.shield && distance(o, p) < 1.6)
  if (!target) return
  p.score++
  p.shield = 1.2
  target.cooldown = .45
  s.it = s.players.indexOf(target)
  s.tagTimer = 0
}

function jumps(s, p, input, dt) {
  if (input.action && !p.cooldown && !p.y) {
    p.vy = 8.5
    p.cooldown = .8
  }
  p.vy -= dt * 21
  p.y = Math.max(0, p.y + p.vy * dt)
  if (s.hurdle < -2) p.pass = false
  if (s.hurdle >= 2 && !p.pass) {
    p.pass = true
    if (p.y > .48) p.score++
    else p.stun = .4
  }
}

function tap(s, p, input, elapsed) {
  if (p.cooldown || p.stun || (!input.action && !input.alt)) return
  if (s.id === 'signals') {
    if (!input.action) return
    if (s.green) {
      p.score++
      p.z = 3 - 6 * ((p.score % 12) / 12)
      p.cooldown = .16
    } else p.stun = .75
    return
  }
  if (Boolean(input.alt) !== Boolean(p.next) || input.action && input.alt) return
  if (s.id === 'dance') {
    const beat = Math.round(elapsed * 1.5)
    if (p.lastBeat === beat || (s.beat > .24 && s.beat < .76)) return
    p.lastBeat = beat
  }
  p.score++
  p.next = 1 - p.next
  p.cooldown = .13
}

export function stepEvent(s, inputs, dt, random) {
  const elapsed = 14 - s.remaining
  if (s.id === 'fishing') {
    s.fish.forEach((fish, i) => {
      fish.angle += dt * (i % 2 ? -.46 : .52)
      const r = 3.25 + 1.35 * Math.sin(elapsed * 1.55 + i)
      fish.x = r * Math.cos(fish.angle)
      fish.z = r * Math.sin(fish.angle)
    })
  }
  if (s.id === 'tag') {
    s.tagTimer += dt
    // A stalled tag must still reach every seat during a 14-second round.
    const timeout = s.players.length > 4 ? 12 / s.players.length : 4
    if (s.tagTimer > timeout) {
      s.it = (s.it + 1) % s.players.length
      s.tagTimer = 0
    }
  }
  s.progress = (elapsed / 2.1) % 1
  s.green = s.progress < .68
  s.beat = (elapsed * 1.5) % 1
  s.hurdle = -5 + 10 * ((elapsed / 1.25) % 1)
  s.players.forEach((p, i) => {
    for (const key of ['stun', 'cooldown', 'shield']) p[key] = Math.max(0, p[key] - dt)
    const human = i < s.humans
    const input = human ? inputs[i] || {} : bot(s, p, i, random, dt)
    if (s.id === 'motor' || s.id === 'draw') return steer(s, p, input, dt)
    if (s.id === 'runner') return jumps(s, p, input, dt)
    if (s.id === 'fishing' || s.id === 'tag') {
      walk(p, input, dt, s.id === 'tag' && i === s.it ? 5.8 : 4.5)
      if (!input.action || p.cooldown) return
      p.cooldown = .32
      if (s.id === 'tag') tag(s, p, i)
      else catchFish(s, p)
      return
    }
    tap(s, p, input, elapsed)
  })
}
