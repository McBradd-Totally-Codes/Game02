import { extraGames, setupExtra, stepExtra } from './extras.js'
import { familyFor, setupChallenge, stepChallenge } from './challenges/index.js'

const extraIds = new Set(extraGames.map(game => game.id))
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
export const goalRadius = id => id === 'motor' ? 1.35 : 1.25

export function setupEvent(s, random) {
  if (familyFor(s.id)) return setupChallenge(s, random)
  if (extraIds.has(s.id)) return setupExtra(s, random)
  const count = s.players.length
  s.fish = []
  // The first human in initiative order starts the chase. Solo always goes first.
  s.it = s.board.order.find(seat => seat < s.humans)
  s.tagTimer = 0
  s.green = true
  s.progress = s.beat = 0
  s.hurdle = -5
  s.gates = s.outline = []
  if (s.id === 'fishing') {
    s.fish = Array.from({ length: 8 }, (_, i) => ({ angle: i * turn / 8 }))
    swim(s, 0, 0)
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
    } else if (input.action) p.wait = .87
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
    return { action: random(s) < .7 }
  }
  if (s.id === 'dance') {
    if (s.beat < .79 || s.beat > .94) return {}
    p.wait = .47
    if (random(s) < .32) return {}
  } else {
    p.wait = .41 + random(s) * .3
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

function steer(s, p, input, dt, human) {
  const motor = s.id === 'motor'
  const path = motor ? s.gates : s.outline
  if (Math.hypot(input.x || 0, input.z || 0) > .1) {
    const desired = Math.atan2(input.x || 0, input.z || 0)
    const delta = Math.atan2(Math.sin(desired - p.angle), Math.cos(desired - p.angle))
    const limit = dt * (motor ? 7.2 : 10.5)
    p.angle += Math.max(-limit, Math.min(limit, delta))
  }
  const speed = motor ? 4.3 + (14 - s.remaining) * .12 : 4.8
  walk(p, { x: Math.sin(p.angle), z: Math.cos(p.angle) }, dt, human ? speed : speed * .68)
  if (distance(p, path[p.next]) < goalRadius(s.id)) {
    p.score++
    p.next = (p.next + 1) % path.length
    p.cooldown = .18
  }
}

function swim(s, elapsed, dt) {
  s.fish.forEach((fish, i) => {
    fish.angle += dt * (i % 2 ? -.46 : .52)
    const r = 3.25 + 1.35 * Math.sin(elapsed * 1.55 + i)
    fish.x = r * Math.cos(fish.angle)
    fish.z = r * Math.sin(fish.angle)
  })
}

function closest(p, targets, range) {
  let best
  for (const target of targets) {
    if (target === p || target.shield) continue
    const d = distance(p, target)
    if (d < range) {
      best = target
      range = d
    }
  }
  return best
}

function catchFish(s, p) {
  const fish = closest(p, s.fish, 1.55)
  if (!fish) return
  p.score++
  fish.angle += Math.PI
  fish.x = -fish.x
  fish.z = -fish.z
}

function tag(s, p, seat) {
  if (s.it !== seat) return
  const target = closest(p, s.players, 1.6)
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
  if (!p.y) p.vy = 0
  if (s.hurdle < -2) p.pass = false
  if (s.hurdle >= 2 && !p.pass) {
    p.pass = true
    if (p.y > .48) p.score++
    else p.stun = .4
  }
}

const beatNumber = s => Math.round((14 - s.remaining) * 1.5)
export function beatOpen(s, p) {
  return (s.beat < .24 || s.beat > .76) && p.lastBeat !== beatNumber(s)
}

function tap(s, p, input) {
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
    if (!beatOpen(s, p)) return
    p.lastBeat = beatNumber(s)
  }
  p.score++
  p.next = 1 - p.next
  p.cooldown = .13
}

export function stepEvent(s, inputs, dt, random) {
  if (familyFor(s.id)) return stepChallenge(s, inputs, dt, random)
  if (extraIds.has(s.id)) return stepExtra(s, inputs, dt, random)
  const elapsed = 14 - s.remaining
  if (s.id === 'fishing') swim(s, elapsed, dt)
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
  const attempts = []
  s.players.forEach((p, i) => {
    for (const key of ['stun', 'cooldown', 'shield']) p[key] = Math.max(0, p[key] - dt)
    const human = i < s.humans
    const input = human ? inputs[i] || {} : bot(s, p, i, random, dt)
    if (s.id === 'motor' || s.id === 'draw') return steer(s, p, input, dt, human)
    if (s.id === 'runner') return jumps(s, p, input, dt)
    if (s.id === 'fishing' || s.id === 'tag') {
      walk(p, input, dt, s.id === 'tag' && i === s.it ? 5.8 : 4.5)
      if (input.action && !p.cooldown && (s.id !== 'tag' || i === s.it)) attempts[i] = true
      return
    }
    tap(s, p, input)
  })
  // Resolve simultaneous actions after everyone has moved. Initiative breaks ties.
  for (const seat of s.board.order) {
    if (!attempts[seat]) continue
    const p = s.players[seat]
    p.cooldown = .26
    if (s.id === 'tag') tag(s, p, seat)
    else catchFish(s, p)
  }
}
