export const games = [
  {
    id: 'crown', title: 'Halo Heist', goal: 'Pulse near a halo to take it!',
    rule: 'Pulse beside a free halo or its carrier to take it. While carrying it, pulse to shield it from steals. Earn 1 point per half second of possession.',
    control: 'move', action: 'Pulse', unit: 'points', lane: false, color: 0x48267e,
    targets: [25, 23, 22, 21, 40, 40, 40, 40]
  },
  {
    id: 'bank', title: 'Shard Vault', goal: 'Gather gems and run to any bank!',
    rule: 'Carry up to 5 gems. Step into any outer bank to score 1 point per gem. Dash into a rival to knock one loose. Unbanked gems score nothing.',
    control: 'move', action: 'Dash', unit: 'gems', lane: false, color: 0x10506c,
    targets: [70, 54, 42, 32, 40, 48, 56, 64]
  },
  {
    id: 'bluff', title: 'Split Signal', goal: 'Predict the smaller group!',
    rule: 'Lock in Bolt or Leaf before each reveal. The smaller group earns 2 points each. On an even split, each voter gets 1 point. A unanimous pick earns nothing.',
    control: 'choice', action: 'Bolt', primary: 'Bolt', secondary: 'Leaf', unit: 'points', lane: false, color: 0x662b65,
    targets: [10, 10, 8, 8, 10, 12, 14, 16]
  },
  {
    id: 'curl', title: 'Glide Clash', goal: 'Launch when your sight crosses the center!',
    rule: 'Launch one puck per round. Aim for mid power or fire late to bump a rival. Once pucks stop, score 1 point inside the ring and 2 more for closest inside.',
    control: 'tap', action: 'Launch', unit: 'points', lane: false, color: 0x11686b,
    targets: [16, 14, 12, 10, 11, 12, 13, 14]
  }
]

export const limits = { reach: 1.65, pulse: .24, gems: 24, sweet: .09, travel: 6.8, start: 4.15, radius: .35, launch: 2.45 }

const turn = Math.PI * 2
const point = (r, angle) => ({ x: r * Math.cos(angle), z: r * Math.sin(angle) })
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const nearest = (p, items) => items.reduce((a, b) => distance(p, a) <= distance(p, b) ? a : b)
const carries = (e, i) => e.halos.some(h => h.owner === i)
const slots = (s, value) => s.players.map(() => value)
// Offset the launch ring so no pilot stands directly in front of a puck.
const seatAngle = (s, i) => (i + .5) * turn / s.players.length + (s.id === 'curl' ? turn / 4 : 0)

export function setup(s, random) {
  const n = s.players.length
  const e = s.event = {}
  s.players.forEach((p, i) => {
    const angle = seatAngle(s, i)
    Object.assign(p, point(s.id === 'curl' ? 5.5 : 3.3, angle))
    p.angle = Math.atan2(-p.x, -p.z)
    p.pulse = p.dash = p.cooldown = p.shield = p.stun = p.wait = p.vx = p.vz = 0
    if (s.id === 'bluff') {
      const row = Math.ceil(n / 2)
      const width = i < row ? row : n - row
      p.x = (i % row - (width - 1) / 2) * 2.3
      p.z = i < row ? -2.8 : 2.8
      p.angle = 0
    }
  })
  if (s.id === 'crown') {
    e.time = slots(s, 0)
    for (const p of s.players.slice(s.humans)) p.wait = 1.15 + random(s) * .65
    const angle = turn * random(s)
    e.halos = (n > 4 ? [angle, angle + Math.PI] : [angle]).map(a =>
      ({ ...point(n > 4 ? 2.2 : 1, a), owner: -1 }))
  } else if (s.id === 'bank') {
    e.banks = [0, 1, 2, 3].map(i => ({ ...point(4.7, turn * i / 4), r: 1.05 }))
    e.cargo = slots(s, 0)
    e.gems = []
    fillGems(s, random)
  } else if (s.id === 'bluff') {
    beginPick(s, 1, random)
  } else {
    e.target = { x: 0, z: 0, r: 2.1 }
    beginSlide(s, 1, random)
  }
}

function toward(p, goal, speed, action) {
  const gain = speed / Math.max(.25, distance(p, goal))
  return { x: (goal.x - p.x) * gain, z: (goal.z - p.z) * gain, action }
}

function pilot(s, p, i, random) {
  const e = s.event
  if (p.wait) return {}
  if (s.id === 'bank') {
    const bank = nearest(p, e.banks)
    const deposit = e.cargo[i] >= 3 || e.cargo[i] && (s.remaining < 1.45 || distance(p, bank) < 2)
    const goal = deposit || !e.gems.length ? bank : nearest(p, e.gems)
    const dash = !p.cooldown && distance(p, goal) > 2 && random(s) < .035
    return toward(p, goal, .51, dash)
  }

  const holding = carries(e, i)
  const goal = holding ? nearest(p, s.players.filter(q => q !== p)) : nearest(p, e.halos)
  const action = !p.cooldown && distance(p, goal) < (holding ? 2 : 1.5) && random(s) < .1
  if (!holding) return toward(p, goal, .93, action)
  // Veer around the rim instead of backing into it when chased.
  const turnAway = point(4.2, Math.atan2(p.z, p.x) + (i % 2 ? .95 : -.95))
  return toward(p, turnAway, .84, action)
}

function move(s, p, input, dt, holding) {
  const x = input.x || 0, z = input.z || 0
  const length = Math.hypot(x, z)
  if (!p.dash && length > .01) p.angle = Math.atan2(x, z)
  if (s.id === 'bank' && input.action && !p.cooldown && !p.stun) {
    p.dash = .16
    p.cooldown = 1
  }
  const pace = (holding ? 4.1 : 4.9) / Math.max(1, length)
  p.vx = p.dash ? 12 * Math.sin(p.angle) : x * pace
  p.vz = p.dash ? 12 * Math.cos(p.angle) : z * pace
  p.x += dt * p.vx
  p.z += dt * p.vz
}

function separate(players) {
  // A loose pack lets every pilot stay visible while crowding a carrier.
  for (let i = 0; i < players.length; i++) {
    const p = players[i]
    for (let j = 0; j < i; j++) {
      const q = players[j]
      const d = distance(p, q)
      if (d >= .9) continue
      const x = (d ? (p.x - q.x) / d : 1) * (.9 - d) / 2
      const z = (d ? (p.z - q.z) / d : 0) * (.9 - d) / 2
      p.x += x
      p.z += z
      q.x -= x
      q.z -= z
    }
  }
  for (const p of players) {
    const scale = Math.max(1, Math.hypot(p.x, p.z) / 5.5)
    p.x /= scale
    p.z /= scale
  }
}

function pulseTarget(s, p) {
  const open = s.event.halos.filter(h => !s.players[h.owner]?.shield && distance(p, h) <= limits.reach)
  return open.length ? nearest(p, open) : null
}

function heist(s, commands, dt) {
  const e = s.event
  for (const h of e.halos) {
    if (h.owner >= 0) {
      const p = s.players[h.owner]
      h.x = p.x
      h.z = p.z
    } else {
      const a = dt * .95
      const x = h.x
      h.x = x * Math.cos(a) - h.z * Math.sin(a)
      h.z = x * Math.sin(a) + h.z * Math.cos(a)
    }
  }

  // Resolve guards before steals, then nearest challenger, with initiative for ties.
  const challengers = []
  for (const i of s.board.order) {
    const p = s.players[i]
    if (!commands[i].action || p.cooldown || p.stun) continue
    p.pulse = limits.pulse
    p.cooldown = 1.15
    if (carries(e, i)) p.shield = .7
    else challengers.push(i)
  }
  const attempts = new Map()
  for (const i of challengers) {
    const p = s.players[i]
    const h = pulseTarget(s, p)
    if (!h) continue
    const d = distance(p, h)
    if (d < (attempts.get(h)?.d ?? Infinity)) attempts.set(h, { i, d })
  }
  for (const [h, { i }] of attempts) {
    const old = s.players[h.owner]
    if (old) old.stun = .25
    const p = s.players[i]
    p.shield = .7
    Object.assign(h, { owner: i, x: p.x, z: p.z })
  }
  for (const { owner } of e.halos) {
    if (owner < 0) continue
    e.time[owner] += dt
    s.players[owner].score = Math.floor(e.time[owner] * 2 + 1e-8)
  }
}

function fillGems(s, random) {
  const e = s.event
  const target = s.players.length * 2 + 6
  for (let tryNo = 0; tryNo < 36 && e.gems.length < target; tryNo++) {
    const gem = point(3.65 * Math.sqrt(random(s)), random(s) * turn)
    if (e.gems.some(g => distance(g, gem) < .85) || s.players.some(p => distance(p, gem) < 1)) continue
    if (e.banks.every(b => distance(b, gem) > 1.9)) e.gems.push(gem)
  }
}

function vault(s, random) {
  const e = s.event
  // Once inside a bank the entire haul is safe, even on the frame of a hit.
  s.players.forEach((p, i) => {
    if (e.cargo[i] && e.banks.some(b => distance(p, b) <= b.r)) {
      p.score += e.cargo[i]
      p.shield = .4
      if (i >= s.humans) p.wait = .32
      e.cargo[i] = 0
    }
  })
  for (const i of s.board.order) {
    const p = s.players[i]
    if (!p.dash) continue
    s.players.forEach((q, j) => {
      if (i === j || q.shield || !e.cargo[j] || distance(p, q) > 1) return
      if ((q.x - p.x) * p.vx + (q.z - p.z) * p.vz < 0) return
      e.cargo[j]--
      q.shield = .6
      q.stun = .22
      const a = Math.atan2(q.z, q.x)
      if (e.gems.length >= limits.gems) e.gems.shift()
      e.gems.push(point(Math.hypot(q.x, q.z) - 1.15, a))
    })
  }

  e.gems = e.gems.filter(g => {
    let winner = -1, best = .75
    for (const i of s.board.order) {
      const p = s.players[i]
      if (p.stun || e.cargo[i] >= 5) continue
      const d = distance(p, g)
      if (d < best) {
        winner = i
        best = d
      }
    }
    if (winner < 0) return true
    e.cargo[winner]++
    return false
  })
  fillGems(s, random)
}

const pickTime = 1.85
const signalLength = 14 / 5

function beginPick(s, round, random) {
  const e = s.event
  // Bot guesses use only the previous public result. They never inspect live picks.
  const [a, b] = e.counts ?? [0, 0]
  e.forecast = a === b ? -1 : Number(a > b)
  Object.assign(e, {
    round, reveal: false, progress: 0, picks: slots(s, -1), locked: slots(s, false),
    shown: slots(s, -1), awards: slots(s, 0), counts: [0, 0]
  })
  for (const p of s.players.slice(s.humans)) p.wait = .32 + random(s) * 1.2
}

function signal(s, inputs, elapsed, random) {
  const e = s.event
  const round = Math.min(5, 1 + Math.floor(elapsed / signalLength))
  // A tap made during the previous reveal must not lock a new choice.
  if (e.round !== round) return beginPick(s, round, random)
  const time = elapsed - (round - 1) * signalLength
  if (time < pickTime) {
    e.progress = time / pickTime
    s.players.forEach((p, i) => {
      if (e.locked[i]) return
      if (i < s.humans) {
        const { action, alt } = inputs[i] || {}
        if (!!action === !!alt) return
        e.picks[i] = alt ? 1 : 0
      } else {
        if (time < p.wait) return
        e.picks[i] = e.forecast >= 0 && random(s) < .44 ? e.forecast : Math.floor(random(s) * 2)
      }
      e.locked[i] = true
    })
    return
  }
  e.progress = Math.min(1, (time - pickTime) / (signalLength - pickTime))
  if (e.reveal) return
  e.reveal = true
  e.shown = e.picks.slice()
  for (const pick of e.shown) if (pick >= 0) e.counts[pick]++
  e.shown.forEach((pick, i) => {
    if (pick < 0) return
    const own = e.counts[pick], other = e.counts[1 - pick]
    const points = own < other ? 2 : own === other ? 1 : 0
    e.awards[i] = points
    s.players[i].score += points
    if (points) s.players[i].shield = .55
  })
}

const slideLength = 14 / 3
const drag = 10

function beginSlide(s, round, random) {
  const e = s.event
  e.round = round
  e.reveal = false
  e.progress = 0
  e.awards = slots(s, 0)
  e.pucks = s.players.map((p, i) => {
    if (i >= s.humans) p.wait = (random(s) < .5 ? .5 : 1.5) + (random(s) - .5) * .68
    return { ...point(limits.start, seatAngle(s, i)), vx: 0, vz: 0, fired: false, power: 0 }
  })
}

// Constant friction. With no collisions the midpoint of the power meter
// gives exactly the stopping distance from the launch mark to the center.
function glide(p, dt) {
  const speed = Math.hypot(p.vx, p.vz)
  if (!speed) return
  const duration = Math.min(dt, speed / drag)
  const scale = 1 - drag * duration / speed
  p.x += p.vx * duration * (1 + scale) / 2
  p.z += p.vz * duration * (1 + scale) / 2
  p.vx *= Math.max(0, scale)
  p.vz *= Math.max(0, scale)
  const radius = Math.hypot(p.x, p.z)
  if (radius > 5.5) {
    p.x *= 5.5 / radius
    p.z *= 5.5 / radius
    p.vx = p.vz = 0
  }
}

// Measure every contact against the same snapshot. Applying impulses
// immediately would let seat order choose a winner on simultaneous shots.
function collide(pucks) {
  const contacts = []
  const count = pucks.map(() => 0)
  for (let i = 0; i < pucks.length; i++) {
    const a = pucks[i]
    if (!a.fired) continue
    for (let j = 0; j < i; j++) {
      const b = pucks[j]
      if (!b.fired) continue
      const d = distance(a, b)
      if (d >= limits.radius * 2) continue
      const x = d ? (b.x - a.x) / d : 1
      const z = d ? (b.z - a.z) / d : 0
      const impact = (a.vx - b.vx) * x + (a.vz - b.vz) * z
      contacts.push({ i, j, x, z, overlap: limits.radius - d / 2, impact })
      count[i]++
      count[j]++
    }
  }
  for (const { i, j, x, z, overlap, impact } of contacts) {
    const a = pucks[i], b = pucks[j]
    a.x -= overlap * x
    a.z -= overlap * z
    b.x += overlap * x
    b.z += overlap * z
    if (impact <= 0) continue
    const impulse = impact * .9 / Math.max(count[i], count[j])
    a.vx -= impulse * x
    a.vz -= impulse * z
    b.vx += impulse * x
    b.vz += impulse * z
  }
}

function slide(s, inputs, elapsed, dt, random) {
  const e = s.event
  const round = Math.min(3, 1 + Math.floor(elapsed / slideLength))
  if (round !== e.round) return beginSlide(s, round, random)
  const time = elapsed - (round - 1) * slideLength
  e.progress = Math.min(1, time / limits.launch)
  if (e.reveal) return
  e.pucks.forEach((p, i) => {
    if (!p.fired && time <= limits.launch) {
      p.power = 1 - Math.abs(1 - time % 2)
      if (i < s.humans ? inputs[i]?.action : time >= s.players[i].wait) {
        p.fired = true
        const travel = limits.start + limits.travel * (p.power - .5)
        const speed = Math.sqrt(2 * drag * travel)
        p.vx = -p.x / limits.start * speed
        p.vz = -p.z / limits.start * speed
      }
    }
    glide(p, dt)
  })
  collide(e.pucks)
  if (time < 3.9) return
  e.reveal = true
  const gaps = e.pucks.map(p => p.fired ? distance(p, e.target) : Infinity)
  const best = Math.min(...gaps)
  e.pucks.forEach((p, i) => {
    p.vx = p.vz = 0
    if (gaps[i] > e.target.r) return
    const points = gaps[i] - best <= .01 ? 3 : 1
    e.awards[i] = points
    s.players[i].score += points
    s.players[i].shield = .55
  })
}

export function step(s, inputs, dt, random) {
  const elapsed = 14 - s.remaining + 1e-8
  for (const p of s.players) {
    for (const key of ['stun', 'cooldown', 'dash', 'shield', 'pulse']) p[key] = Math.max(0, p[key] - dt)
  }
  if (s.id === 'bluff') return signal(s, inputs, elapsed, random)
  if (s.id === 'curl') return slide(s, inputs, elapsed, dt, random)
  const commands = s.players.map((p, i) => {
    if (i < s.humans) return inputs[i] || {}
    p.wait = Math.max(0, p.wait - dt)
    return pilot(s, p, i, random)
  })
  s.players.forEach((p, i) => move(s, p, commands[i], dt, s.id === 'crown' && carries(s.event, i)))
  separate(s.players)
  if (s.id === 'crown') heist(s, commands, dt)
  else vault(s, random)
}

export function cue(s, seat, shared) {
  const e = s.event
  switch (s.id) {
    case 'crown': {
      if (shared) return 'Pulse to take or shield'
      const p = s.players[seat]
      if (p.shield) return 'Shield up · Keep moving'
      if (p.cooldown || p.stun) return 'Pulse charging'
      if (carries(e, seat)) return 'Pulse to shield'
      const h = pulseTarget(s, p)
      if (!h) return distance(p, nearest(p, e.halos)) > limits.reach ? 'Chase a halo' : 'Wait for shield to fade'
      return h.owner < 0 ? 'Pulse to claim!' : 'Pulse to steal!'
    }
    case 'bank':
      if (shared) return 'P1 ' + e.cargo[0] + '/5 · P2 ' + e.cargo[1] + '/5'
      return e.cargo[seat] ? e.cargo[seat] + '/5 · Reach a bank' : 'Gather loose gems'
    case 'bluff':
      if (e.reveal) return 'Bolt ' + e.counts[0] + ' · Leaf ' + e.counts[1]
      if (shared) return ['P1', 'P2'].map((name, i) => name + (e.locked[i] ? ' locked' : ' pick')).join(' · ')
      return e.locked[seat] ? 'Locked · Wait for reveal' : 'Choose Bolt or Leaf'
    case 'curl': {
      if (e.reveal) return shared ? 'Closest inside gets +2' : 'Round ' + e.round + ' · +' + e.awards[seat]
      if (e.progress >= 1) return 'Watch the pucks'
      const p = e.pucks[seat]
      if (shared ? e.pucks[0].fired && e.pucks[1].fired : p.fired) return 'Watch the pucks'
      const power = shared && p.fired ? e.pucks[1].power : p.power
      return Math.abs(power - .5) <= limits.sweet ? 'Launch!' : 'Aim at center'
    }
  }
}
