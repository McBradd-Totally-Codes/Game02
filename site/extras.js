import { random as seeded } from './voyage.js'

export const extraGames = [
  {
    id: 'shelter', title: 'Solar Shelter', goal: 'Reach either shield before the flash!',
    action: 'Dash', control: 'move', unit: 'saves', targets: [20, 19, 17, 16, 20, 24, 28, 32]
  },
  {
    id: 'relay', title: 'Fuel Relay', goal: 'Tap at a cell, then tap at a dock!',
    action: 'Load', control: 'move', unit: 'cells', targets: [21, 18, 15, 12, 15, 18, 21, 24]
  },
  {
    id: 'echo', title: 'Echo Code', goal: 'Remember the code, then tap it back!',
    action: 'Sun', control: 'echo', unit: 'symbols', targets: [34, 31, 29, 28, 35, 42, 49, 56]
  },
  {
    id: 'meteors', title: 'Meteor Shuffle', goal: 'Stay outside the red circles at impact!',
    action: 'Dash', control: 'move', unit: 'dodges', targets: [28, 26, 24, 22, 28, 33, 39, 44]
  },
  {
    id: 'precision', title: 'Power Lock', goal: 'Lock the needle on the bullseye!',
    action: 'Lock', control: 'tap', unit: 'points', targets: [35, 30, 26, 22, 28, 33, 39, 44]
  },
  {
    id: 'turf', title: 'Color Circuit', goal: 'Paint pads and hold them for each count!',
    action: 'Pulse', control: 'move', unit: 'pads', targets: [136, 126, 116, 105, 110, 115, 120, 125]
  }
]

const turn = Math.PI * 2
const pulseTime = .35
const polar = (r, angle) => ({ x: r * Math.cos(angle), z: r * Math.sin(angle) })
const ring = (n, r) => Array.from({ length: n }, (_, i) => polar(r, turn * i / n - turn / 4))
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const nearest = (p, targets) => targets.reduce((a, b) => distance(p, a) < distance(p, b) ? a : b)

export function setupExtra(s, random = seeded) {
  const count = s.players.length
  s.progress = s.flash = s.wave = 0
  s.players.forEach((p, seat) => {
    Object.assign(p, { pulse: 0, shield: 0, carry: false, next: 0, lock: -1, lockPoints: 0, answers: [], target: -1 })
    if (s.id === 'precision' || s.id === 'echo') {
      p.x = (seat - (count - 1) / 2) * Math.min(2, 8 / Math.max(1, count - 1))
      p.z = 2.2
      p.angle = 0
    }
  })
  if (s.id === 'shelter' || s.id === 'meteors') startWave(s, random)
  if (s.id === 'relay') {
    s.cells = ring(3, 1.25)
    s.docks = ring(4, 4.7)
  }
  if (s.id === 'echo') startCode(s, random)
  if (s.id === 'precision') {
    s.needle = 0
    newBull(s, random)
  }
  if (s.id === 'turf') {
    s.pads = Array.from({ length: 25 }, (_, i) => ({
      x: (i % 5 - 2) * 1.65, z: (Math.floor(i / 5) - 2) * 1.65, owner: -1
    }))
  }
}

function feedback(p, points) {
  p.score += points
  p.stun = points ? 0 : .24
  p.shield = points ? .28 : 0
}

function walk(p, input, dt, dashable) {
  const x = input.x || 0, z = input.z || 0
  const length = Math.hypot(x, z)
  if (length > .01) p.angle = Math.atan2(x, z)
  if (dashable && input.action && !p.cooldown) {
    p.cooldown = .86
    p.dash = .16
  }
  const pace = 4.8 / Math.max(1, length)
  p.vx = p.dash ? 11 * Math.sin(p.angle) : x * pace
  p.vz = p.dash ? 11 * Math.cos(p.angle) : z * pace
  p.x += dt * p.vx
  p.z += dt * p.vz
  const scale = Math.max(1, Math.hypot(p.x, p.z) / 5.5)
  p.x /= scale
  p.z /= scale
}

function startWave(s, random) {
  if (s.id === 'shelter') {
    // Rotate far enough that holding still never covers two successive flashes.
    s.sunAngle = s.wave ? s.sunAngle + (.19 + random(s) * .12) * turn : random(s) * turn
    s.zones = [0, Math.PI].map(offset => ({ ...polar(3.25, s.sunAngle + offset), r: 1.65 }))
  } else {
    // Commit to each pilot's current location. Even a stationary pilot on the rim must move.
    s.zones = s.players.map(p => {
      const shift = polar(.45, random(s) * turn)
      return { x: p.x + shift.x, z: p.z + shift.z, r: 1.6 }
    })
    while (s.zones.length < 6) s.zones.push({ ...polar(random(s) * 4.5, random(s) * turn), r: 1.6 })
  }
  // Stagger the slower reactions so a whole bot crew rarely misses the same flash.
  for (const [i, p] of s.players.slice(s.humans).entries()) {
    const late = s.id === 'shelter' && (i + s.wave) % 3 === 0
    p.wait = s.id === 'shelter' ? (late ? 1.08 : .48) + random(s) * .42 : .22 + random(s) * .76
    p.boost = random(s) < .38 && !late
    p.aim = null
  }
}

function resolveWave(s, elapsed, random) {
  const shelter = s.id === 'shelter'
  const interval = shelter ? 2 : 1.4
  const end = interval * (s.wave + 1)
  const until = end - elapsed
  s.progress = Math.min(1, (interval - until) / (interval - .28))
  if (until <= .28 && !s.flash) {
    for (const p of s.players) {
      const inside = s.zones.some(zone => distance(p, zone) <= zone.r)
      feedback(p, inside === shelter ? 1 : 0)
    }
  }
  s.flash = until <= .28 ? Math.max(0, until) : 0
  if (until < 1e-8 && s.remaining) {
    s.wave++
    s.progress = s.flash = 0
    startWave(s, random)
  }
}

function relay(s, p, input) {
  if (p.cooldown || !input.action) return
  const targets = p.carry ? s.docks : s.cells
  if (distance(p, nearest(p, targets)) > 1.2) return
  if (p.carry) p.score++
  p.carry = !p.carry
  p.cooldown = p.shield = .18
}

// Longer codes get more study time and more time for the reply.
const codes = [
  { start: 0, hide: 1.35, end: 3.8 },
  { start: 3.8, hide: 5.5, end: 8.5 },
  { start: 8.5, hide: 10.5, end: 14 }
]

function startCode(s, random) {
  s.showing = true
  s.code = Array.from({ length: 3 + s.wave }, () => Number(random(s) >= .5))
  // Include both symbols even in the first short code.
  if (s.code.every(bit => bit === s.code[0])) s.code[s.code.length - 1] ^= 1
  for (const p of s.players) {
    p.answers = []
    p.next = 0
    p.wait = .25 + random(s) * .32
  }
}

function codeClock(s, elapsed, random) {
  if (s.wave + 1 < codes.length && elapsed >= codes[s.wave].end) {
    s.wave++
    startCode(s, random)
  }
  const { start, hide, end } = codes[s.wave]
  s.showing = elapsed < hide
  s.progress = s.showing ? (elapsed - start) / (hide - start) : (elapsed - hide) / (end - hide)
}

function answer(s, p, input) {
  if (s.showing || p.next >= s.code.length || !!input.action === !!input.alt) return
  const correct = s.code[p.next++] === Number(!!input.alt)
  p.answers.push(correct)
  feedback(p, Number(correct))
}

function newBull(s, random) {
  s.bull = .32 + .36 * random(s)
  for (const p of s.players.slice(s.humans)) {
    p.aim = s.bull + (random(s) - .5) * .34
    p.wait = 0
  }
}

function meter(s, elapsed, random) {
  const sweeps = elapsed / 1.4
  const wave = Math.min(9, Math.floor(sweeps))
  if (wave !== s.wave) {
    s.wave = wave
    newBull(s, random)
  }
  s.needle = wave % 2 ? 1 - (sweeps - wave) : sweeps - wave
}

function lock(s, p, input) {
  if (!input.action || p.cooldown) return
  p.lock = s.needle
  p.cooldown = .65
  const error = Math.abs(p.lock - s.bull)
  p.lockPoints = error <= .045 ? 2 : error <= .12 ? 1 : 0
  feedback(p, p.lockPoints)
}

function paint(s, elapsed) {
  // Resolve all claims after movement, retaining the owner on exact ties.
  for (const pad of s.pads) {
    let best = Infinity, owner = pad.owner
    s.players.forEach((p, seat) => {
      const d = distance(p, pad)
      if (d > (p.pulse === pulseTime ? 2.35 : .72)) return
      if (d < best - 1e-8) {
        best = d
        owner = seat
      } else if (Math.abs(best - d) < 1e-8) owner = pad.owner
    })
    pad.owner = owner
  }
  s.progress = elapsed / 2 - s.wave
  if (s.progress < 1 - 1e-8) return
  for (const pad of s.pads) if (pad.owner >= 0) s.players[pad.owner].score++
  s.wave++
  s.progress = 0
}

function approach(p, point, speed) {
  const scale = speed / Math.max(.6, distance(p, point))
  return { x: (point.x - p.x) * scale, z: (point.z - p.z) * scale }
}

function escape(s, p) {
  let aim, best = -Infinity
  for (const offset of ring(16, 2.7)) {
    const point = { x: p.x + offset.x, z: p.z + offset.z }
    if (Math.hypot(point.x, point.z) > 5.5) continue
    const clearance = distance(point, nearest(point, s.zones))
    if (clearance > best) {
      best = clearance
      aim = point
    }
  }
  return aim
}

function bot(s, p, seat, dt, random) {
  if (s.id === 'precision') {
    if (p.wait || (s.wave % 2 ? s.needle > p.aim : s.needle < p.aim)) return {}
    p.wait = 1
    return { action: true }
  }
  if (s.id === 'echo' && (s.showing || p.next >= s.code.length)) return {}
  p.wait -= dt
  if (p.wait > 0) return {}
  if (s.id === 'echo') {
    p.wait = .31 + random(s) * .31
    const alt = Boolean(s.code[p.next]) !== (random(s) < .23)
    return { action: !alt, alt }
  }
  if (s.id === 'relay') {
    const goal = nearest(p, p.carry ? s.docks : s.cells)
    if (distance(p, goal) > .85) return approach(p, goal, .69)
    p.wait = .36 + random(s) * .42
    return { action: true }
  }
  if (s.id === 'turf') {
    if (p.target < 0 || s.pads[p.target].owner === seat || distance(p, s.pads[p.target]) < .15) {
      const choices = s.pads.filter(pad => pad.owner !== seat && distance(p, pad) > .2)
      if (!choices.length) return {}
      const rivals = choices.filter(pad => pad.owner >= 0)
      const hunt = rivals.length && random(s) < .55
      p.target = s.pads.indexOf(nearest(p, hunt ? rivals : choices))
    }
    const goal = s.pads[p.target]
    const action = !p.cooldown && random(s) < .006
    if (action) p.wait = .58
    return { ...approach(p, goal, .39), action }
  }
  if (s.flash) return {}
  if (!p.aim) {
    if (s.id === 'meteors') p.aim = escape(s, p)
    else {
      const goal = nearest(p, s.zones)
      const offset = polar(.78, turn * seat / s.players.length)
      p.aim = { x: goal.x + offset.x, z: goal.z + offset.z }
    }
  }
  return { ...approach(p, p.aim, .72), action: p.boost && distance(p, p.aim) > 2.4 && s.progress > .66 }
}

export function stepExtra(s, inputs, dt, random = seeded) {
  const elapsed = 14 - s.remaining
  const zones = s.id === 'shelter' || s.id === 'meteors'
  if (s.id === 'echo') codeClock(s, elapsed, random)
  if (s.id === 'precision') meter(s, elapsed, random)
  s.players.forEach((p, seat) => {
    for (const key of ['cooldown', 'dash', 'stun', 'shield', 'pulse']) p[key] = Math.max(0, p[key] - dt)
    const input = seat < s.humans ? inputs[seat] || {} : bot(s, p, seat, dt, random)
    if (s.id === 'echo') return answer(s, p, input)
    if (s.id === 'precision') return lock(s, p, input)
    walk(p, input, dt, zones)
    if (s.id === 'relay') relay(s, p, input)
    if (s.id === 'turf' && input.action && !p.cooldown) {
      p.pulseX = p.x
      p.pulseZ = p.z
      p.pulse = pulseTime
      p.cooldown = 2.5
    }
  })
  if (zones) resolveWave(s, elapsed, random)
  if (s.id === 'turf') paint(s, elapsed)
}
