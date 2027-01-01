import { prepare, settle, champions } from './circuit.js'
import { games } from './catalog.js'
import { board, travel, random } from './voyage.js'
import { setupEvent, stepEvent } from './events.js'
import { hasJobs, jobIndex, swapJobs } from './challenges/index.js'

const TAU = Math.PI * 2
const radius = 6
const maxHumans = 8
const duration = 14
const body = .48
const pickup = .85
const firstSpeed = 1.65
const averageSpeed = 6 * TAU / duration
const beamSpeed = elapsed => firstSpeed + 2 * (averageSpeed - firstSpeed) * elapsed / duration

function spawn(p, seat, distance, count) {
  const angle = (seat + .5) * TAU / count
  Object.assign(p, {
    x: Math.cos(angle) * distance, z: Math.sin(angle) * distance,
    y: 0, vy: 0, vx: 0, vz: 0, angle: Math.atan2(-Math.cos(angle), -Math.sin(angle)),
    stun: 0, out: 0, dash: 0, cooldown: 0, hitter: -1, shield: .6
  })
}

function scatter(s) {
  for (let attempt = 0; attempt < 24; attempt++) {
    const angle = random(s) * TAU
    const d = 1 + Math.sqrt(random(s)) * 4.3
    const x = Math.cos(angle) * d, z = Math.sin(angle) * d
    if (s.stars.some(o => Math.hypot(o.x - x, o.z - z) < 1.3)) continue
    if (s.players.some(o => Math.hypot(o.x - x, o.z - z) < 1.2)) continue
    s.stars.push({ x, z })
    break
  }
}

function startCountdown(s) {
  delete s.readySeats
  s.phase = 'ready'
  s.remaining = 3
}

// Ready is a separate confirmation. A roll, vote or queued game action
// cannot shorten the reading time, even on the tick travel ends.
export function readyPilot(s, seat) {
  if (s.phase !== 'brief' || !Number.isInteger(seat) || seat < 0 || seat >= s.humans || s.readySeats[seat]) return false
  s.readySeats[seat] = true
  if (s.readySeats.every(Boolean)) startCountdown(s)
  return true
}

function reset(s) {
  s.id = games[s.round].id

  if (s.practice) startCountdown(s)
  else {
    s.phase = 'brief'
    s.remaining = 30
    s.readySeats = s.players.map((_, i) => i >= s.humans)
  }
  Object.assign(s, { radius, beam: 0, stars: [], winners: [] })
  s.players.forEach((p, i) => {
    spawn(p, i, 3.3, s.players.length)
    Object.assign(p, { score: 0, wait: 0, target: -1, pass: false, shield: 0 })
  })
  if (!['stars', 'laser', 'bumper'].includes(s.id)) setupEvent(s, random)
  if (s.id === 'stars') for (let i = 0; i < 8; i++) scatter(s)
}

function beginLeg(s) {
  // Snapshots are sent to every guest. Don't carry past courses, answers or
  // effects into the next game. Keep the last scores until its briefing.
  if (s.leg) {
    for (const key of ['stars', 'fish', 'gates', 'outline', 'zones', 'cells', 'docks', 'code', 'pads', 'event']) {
      delete s[key]
    }
    s.players = s.players.map(({ points, node, laps, bonus, badge, score,
        cores, credits, gear, guard, miles, assists, visits, wins, hits }) =>
      ({ points, node, laps, bonus, badge, score,
        cores, credits, gear, guard, miles, assists, visits, wins, hits }))
  }
  s.round = s.lineup[s.leg]
  s.id = games[s.round].id
  board(s)
}

export function createParty(solo, previousWinners = [], mode = 'orbit', humanCount = solo ? 1 : 2) {
  const humans = Number.isInteger(humanCount) ? Math.min(maxHumans, Math.max(1, humanCount)) : (solo ? 1 : 2)
  return setupParty(humans, previousWinners, -1, mode)
}

export function createPractice(id, humanCount = 1) {
  const round = games.findIndex(game => game.id === id)
  if (round < 0) throw new RangeError('Unknown practice game')
  if (!Number.isInteger(humanCount) || humanCount < 1 || humanCount > maxHumans) throw new RangeError('Invalid crew size')
  return setupParty(humanCount, [], round)
}

export function replayPractice(previous, swap = false) {
  if (!previous.practice) throw new RangeError('Only Practice can be replayed')
  const next = createPractice(previous.id, previous.humans)
  if (next.solo && hasJobs(next.id) && Boolean(jobIndex(previous)) !== swap) swapJobs(next)
  return next
}

function setupParty(humans, previousWinners, practiceRound = -1, mode = 'orbit') {
  const practice = practiceRound >= 0
  const seats = Math.max(4, humans + (mode === 'pairs' ? humans % 2 : 0))
  const s = {
    humans, solo: humans === 1, practice, local: practice && humans === 2,
    leg: 0, seed: Math.floor(Math.random() * 4294967296),
    fuel: 0, fuelGoal: Math.round((20 + 2 * Math.max(0, humans - 4)) * games.length / 11),
    launch: false, success: false,
    done: games.map(() => false), lit: games.map(() => false),
    targets: games.map(game => game.targets[humans - 1]),
    lineup: practice ? [practiceRound] : games.map((_, i) => i),
    players: Array.from({ length: seats }, (_, i) => ({
      points: 0, node: 0, laps: 0, bonus: 0, score: 0, badge: previousWinners.includes(i)
    }))
  }
  for (let i = s.lineup.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1))
    ;[s.lineup[i], s.lineup[j]] = [s.lineup[j], s.lineup[i]]
  }
  if (!practice) prepare(s, mode)
  // Practice skips travel but keeps initiative and the same minigame setup.
  beginLeg(s)
  if (practice) reset(s)
  return s
}

function ahead(p, beam) {
  return (Math.atan2(p.z, p.x) - beam + TAU * 2) % TAU
}

export function jumpCue(s, player) {
  if (player.cooldown || player.stun || player.y) return false
  if (s.id === 'runner') return s.hurdle >= -3 && s.hurdle < 1
  if (s.id !== 'laser') return false
  const gap = ahead(player, s.beam) / beamSpeed(duration - s.remaining)
  return gap < .6 && gap > .1
}

function bot(s, p, i, speed, dt) {
  p.wait -= dt
  if (s.id === 'laser') {
    const gap = ahead(p, s.beam) / speed
    if (gap > .65) p.wait = 0
    const action = gap < .38 && gap > .08 && p.wait <= 0
    if (action) p.wait = 1
    return { x: 0, z: 0, action: action && random(s) < .68 }
  }
  const stars = s.id === 'stars'
  const targets = stars ? s.stars : s.players
  if (p.wait <= 0 || !targets[p.target]) {
    p.wait = .26 + random(s) * .37
    let best = Infinity
    targets.forEach((o, j) => {
      if (!stars && (j === i || o.out || o.shield)) return
      const d = Math.hypot(o.x - p.x, o.z - p.z) + random(s) * 1.3
      if (d < best) {
        p.target = j
        best = d
      }
    })
  }
  const target = targets[p.target] || { x: 0, z: 0 }
  const x = target.x - p.x, z = target.z - p.z
  const dist = Math.hypot(x, z)
  const risk = Math.hypot(p.x, p.z) > s.radius - 1.2
  if (!stars && risk && p.x * x + p.z * z > 0) return { x: -p.x, z: -p.z }
  const action = !p.cooldown && !risk && dist < (stars ? 2.7 : 2.1) && dist > 1 && random(s) < (stars ? .08 : .13)
  const pace = stars ? .55 : .88
  return { x: x * pace / Math.max(1, dist), z: z * pace / Math.max(1, dist), action }
}

function move(s, p, input, dt) {
  const x = input?.x || 0, z = input?.z || 0
  const length = Math.hypot(x, z)
  for (const key of ['stun', 'cooldown', 'dash', 'shield']) {
    p[key] = Math.max(0, p[key] - dt)
  }
  if (p.out) {
    p.out = Math.max(0, p.out - dt)
    p.y -= 7 * dt
    if (!p.out) spawn(p, s.players.indexOf(p), 1.7, s.players.length)
    return
  }
  if (!p.stun && !p.dash) {
    if (length > .01) p.angle = Math.atan2(x, z)
    if (input?.action && !p.cooldown) {
      if (s.id === 'laser') {
        if (p.y === 0) {
          p.vy = 8.5
          p.cooldown = .8
        }
      } else {
        p.cooldown = .95
        p.dash = .21
      }
    }
    const speed = s.id === 'laser' ? 3.5 : 4.7
    p.vx = speed * x / Math.max(1, length)
    p.vz = speed * z / Math.max(1, length)
  }
  if (p.dash) {
    p.vx = 14 * Math.sin(p.angle)
    p.vz = 14 * Math.cos(p.angle)
  }
  p.x += p.vx * dt
  p.z += p.vz * dt
  p.vy -= 21 * dt
  p.y = Math.max(0, p.y + p.vy * dt)
  if (!p.y) p.vy = 0
}

function push(p, dx, dz, attacker) {
  p.stun = .32
  p.dash = 0
  p.hitter = attacker
  p.vx = dx * 13
  p.vz = dz * 13
}

function collide(s) {
  const count = s.players.length
  for (let i = 0; i < count; i++) {
    const a = s.players[i]
    if (a.out) continue
    for (let j = i + 1; j < count; j++) {
      const b = s.players[j]
      if (b.out) continue
      const x = b.x - a.x, z = b.z - a.z
      const d = Math.hypot(x, z)
      if (d >= body * 2) continue
      const dx = d ? x / d : 1, dz = d ? z / d : 0
      const overlap = (body * 2 - d) / 2
      a.x -= dx * overlap
      a.z -= dz * overlap
      b.x += dx * overlap
      b.z += dz * overlap
      if (a.shield || b.shield) continue
      const hitA = b.dash && b.vx * dx + b.vz * dz < 0
      const hitB = a.dash && a.vx * dx + a.vz * dz > 0
      if (hitA) push(a, -dx, -dz, j)
      if (hitB) push(b, dx, dz, i)
    }
  }
}

function boundary(s, p) {
  if (p.out) return
  const distance = Math.hypot(p.x, p.z)
  if (s.id !== 'bumper') {
    const limit = s.radius - body
    if (s.id === 'laser' && distance < 1.65) {
      const direction = distance ? Math.atan2(p.z, p.x) : p.angle
      p.x = 1.65 * Math.cos(direction)
      p.z = 1.65 * Math.sin(direction)
    }
    if (distance > limit) {
      p.x *= limit / distance
      p.z *= limit / distance
    }
  } else if (distance > s.radius) {
    if (p.stun && p.hitter >= 0) s.players[p.hitter].score++
    else p.score = Math.max(0, p.score - 1)
    p.out = 1.25
    p.dash = p.stun = 0
  }
}

function collect(s) {
  s.stars = s.stars.filter(star => {
    let closest = null, distance = pickup
    for (const seat of s.board.order) {
      const p = s.players[seat]
      const d = Math.hypot(p.x - star.x, p.z - star.z)
      if (d < distance) {
        closest = p
        distance = d
      }
    }
    if (closest) closest.score++
    return !closest
  })
  while (s.stars.length < 8) {
    const n = s.stars.length
    scatter(s)
    if (s.stars.length === n) break
  }
}

function sweep(s, speed, dt) {
  s.beam = (s.beam + speed * dt) % TAU
  for (const p of s.players) {
    const gap = ahead(p, s.beam)
    if (gap > .6 && gap < TAU - .6 && !p.shield) p.pass = false
    if (p.pass || gap > .05 && gap < TAU - .05) continue
    p.pass = true
    p.shield = 1.1
    if (p.y >= .48) p.score++
    else {
      p.stun = .45
      p.vx = p.vz = 0
    }
  }
}

function finish(s) {
  const scores = s.players.map(p => p.score)
  s.done[s.round] = true
  const final = s.leg === s.lineup.length - 1
  // Team games credit only helpers. Personal badges stay separate from
  // the highest positive score that decides the round and its rewards.
  const best = Math.max(...scores)
  const winners = scores.flatMap((score, i) => score === best && best > 0 ? [i] : [])
  if (!s.practice) {
    s.players.forEach((p, i) => {
      p.points += scores.filter(score => score < p.score).length
      p.bonus = Number(winners.includes(i))
    })
    settle(s, final)
    if (final) s.success = s.launch && s.fuel >= s.fuelGoal
  }
  s.phase = final ? 'final' : 'break'
  s.remaining = final ? 0 : 3
  s.winners = final && !s.practice ? champions(s) : winners
}

export function stepParty(s, inputs, dt) {
  if (s.phase === 'final') return
  s.remaining = Math.max(0, s.remaining - dt)
  if (s.remaining < 1e-8) s.remaining = 0
  if (s.phase === 'board') {
    if (travel(s, inputs)) reset(s)
    return
  }
  if (s.phase !== 'play') {
    if (s.remaining) return
    if (s.phase === 'brief') startCountdown(s)
    else if (s.phase === 'ready') {
      s.phase = 'play'
      s.remaining = duration
    } else {
      s.leg++
      beginLeg(s)
    }
    return
  }
  if (['stars', 'laser', 'bumper'].includes(s.id)) {
    const elapsed = duration - s.remaining
    // Integrate six full turns at the midpoint of each physics tick.
    const speed = beamSpeed(elapsed - dt / 2)
    if (s.id === 'bumper') s.radius = radius - 2.2 * elapsed / duration
    s.players.forEach((p, i) => {
      const input = i < s.humans ? inputs[i] : bot(s, p, i, speed, dt)
      move(s, p, input, dt)
    })
    if (s.id !== 'laser') collide(s)
    for (const p of s.players) boundary(s, p)
    if (s.id === 'stars') collect(s)
    if (s.id === 'laser') sweep(s, speed, dt)
  } else stepEvent(s, inputs, dt, random)
  if (!s.lit[s.round] && s.players.reduce((sum, player) => sum + player.score, 0) >= s.targets[s.round]) {
    if (!s.practice) s.fuel += 2
    s.lit[s.round] = true
  }
  if (!s.remaining) finish(s)
}
