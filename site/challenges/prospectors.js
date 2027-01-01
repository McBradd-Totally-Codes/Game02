import { random as seeded } from '../random.js'
import { replayPrivate } from './motion.js'

export const games = [
  {
    id: 'scarline', title: 'Scar Line', goal: 'Leave the hot seam for the next pilot!',
    rule: 'Choose left for 1 notch or right for 3, then Cut. Cuts play in helmet order. Touch a fault or skip a cut and you’re out. Last pilot or all survivors after four passes earn 5 each.',
    control: 'move', horizontal: true, action: 'Cut', unit: 'points', lane: false, color: 0xd75537,
    targets: [5, 5, 5, 5, 5, 5, 5, 5]
  },
  {
    id: 'geode', title: 'Hollow Geodes', goal: 'Pick a stone and ride the crack!',
    rule: 'Luck! Aim ← ↑ → ↓ and tap Ride. Miss a lift or pick the hollow stone and you’re out. Down goes away after two lifts. Last pilot or all survivors after four lifts earn 5 each. A wipe scores zero.',
    control: 'move', action: 'Ride', unit: 'points', lane: false, color: 0x8867c8,
    targets: [5, 5, 5, 5, 5, 5, 5, 5]
  },
  {
    id: 'facet', title: 'Vein Splitter', goal: 'Chip a rich crystal or double your haul!',
    rule: 'Move the mallet left or right. Chip the face under its shadow once per pass. Take +2, +5 or double your haul. A blank face adds nothing. Highest total in four passes wins.',
    control: 'move', horizontal: true, action: 'Chip', unit: 'gems', lane: false, color: 0x238fa6,
    targets: [68, 56, 48, 44, 55, 66, 77, 88]
  },
  {
    id: 'prismpress', title: 'Prism Press', goal: 'Trap the richest cluster in one squeeze!',
    rule: 'Seal once in 12.9 seconds. The lens closes 0.3 seconds later. Only centers inside at closure count. Forks are worth 4 and single grains 1. Highest catch wins.',
    control: 'tap', action: 'Seal', unit: 'gems', lane: false, color: 0xcd5a8e,
    targets: [15, 15, 16, 16, 20, 24, 28, 32]
  }
]

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const ticks = time => Math.floor(time * 60 + 1e-8)
const directions = [[-1, 0], [0, -1], [1, 0], [0, 1]]

// The cursor is the last consumed notch. A fracture stops the blade right
// at the fault. The uncut tail of the slab never moves the next chisel.
export function scarCut(e, start, cut) {
  const fault = e.faults.find(n => n > start && n <= start + cut)
  return { start, cut, end: fault ?? start + cut, lost: !cut || fault != null }
}

// Include a possible timeout for every earlier pilot. No queued choices
// participate in this forecast, even on the host or a shared keyboard.
export function scarReach(e, i) {
  let starts = new Set([0])
  for (const j of e.order) {
    if (j === i) return [...starts].sort((a, b) => a - b)
    const next = new Set(starts)
    for (const start of starts) for (const cut of [1, 3]) next.add(scarCut(e, start, cut).end)
    starts = next
  }
  return []
}

function scarBot(e, i, roll) {
  // Sample possible prefixes using only the advertised order and strip.
  const starts = [0]
  for (const j of e.order) {
    if (i === j) break
    starts.push(...starts.map(n => scarCut(e, n, 3).end))
    for (let k = 0; k < starts.length / 2; k++) starts[k] = scarCut(e, starts[k], 1).end
  }
  const grade = cut => starts.reduce((sum, start) => {
    const hit = scarCut(e, start, cut)
    if (hit.lost) return sum - 4
    return sum + (scarCut(e, hit.end, 1).lost ? 2 : scarCut(e, hit.end, 3).lost ? 1 : 0)
  }, 0)
  const advantage = grade(3) - grade(1)
  return roll < .5 + .35 * Math.sign(advantage) ? 3 : 1
}

const cap = 2.35, speed = .065

export function facetWall(e, tick) {
  const shift = .34 * Math.sin(tick * Math.PI / 84 + e.faces[0].offset)
  return e.faces.map(({ value, offset }, j) => {
    const angle = offset + tick * Math.PI / 54
    return { x: j - 2 + shift, value, angle, open: Math.cos(angle) >= 0 }
  })
}

export function facetHit(e, tick, x) {
  return clamp(Math.round(x - facetWall(e, tick)[0].x), 0, 4)
}

// A stick sample at tick t turns the mallet from t to t+1. Discrete
// selections can be released before the tap. The last direction sticks.
export function replayProspect(id, e, history, tick) {
  if (!Number.isInteger(tick) || tick < 0 || tick >= 144 || !Array.isArray(history) ||
      !history.length || history.length > tick + 1) return null
  let aim = id === 'facet' ? 0 : null, previous = -1, held = 0
  for (const row of history) {
    if (!Array.isArray(row) || row.length !== 3) return null
    const [t, x, z] = row
    if (!Number.isInteger(t) || t <= previous || t > tick || !Number.isFinite(x) ||
        !Number.isFinite(z) || Math.hypot(x, z) > 1 + 1e-8 || id !== 'geode' && z) return null
    if (id === 'facet') aim = clamp(aim + (t - previous) * held * speed, -cap, cap)
    if (id === 'scarline' && Math.abs(x) >= .3) aim = x < 0 ? 1 : 3
    if (id === 'geode' && Math.max(Math.abs(x), Math.abs(z)) >= .3) {
      aim = Math.abs(x) >= Math.abs(z) ? x < 0 ? 0 : 2 : z < 0 ? 1 : 3
      if (aim >= e.count) aim = null
    }
    previous = t
    held = x
  }
  return id === 'facet' ? clamp(aim + (tick - previous) * held * speed, -cap, cap) : aim
}

export const prismLens = { x: 1.22, y: .92, z: .64 }

export function prismWithin({ x, y, z }) {
  return (x / prismLens.x) ** 2 + (y / prismLens.y) ** 2 + (z / prismLens.z) ** 2 <= 1 + 1e-10
}

export function prismGrains(e, tick) {
  const grains = []
  for (const [id, [center, y, z, velocity, value]] of e.flow.entries()) {
    const x = (tick - center) * velocity
    if (Math.abs(x) > 3.8) continue
    const g = { id, x, y, z, value }
    g.inside = prismWithin(g)
    grains.push(g)
  }
  return grains
}

export const prismValue = grains => grains.reduce((sum, g) => sum + (g.inside ? g.value : 0), 0)

function flow(random) {
  const grains = []
  for (let k = 0; k < 7; k++) {
    const center = 76 + 110 * k + Math.floor(random() * 15)
    const forks = Math.floor(random() * 3)
    const count = 3 + Math.floor(random() * 3)
    for (let j = 0; j < count; j++) {
      const fork = j < forks
      const y = [-.36, .34, 0, .67, -.68][j] + (random() - .5) * .2
      const z = (random() - .5) * 1.04
      const velocity = (.05 + random() * .018) * (fork ? -1 : 1)
      grains.push([center + Math.floor(random() * 35) - 17, y, z, velocity, fork ? 4 : 1])
    }
  }
  return grains
}

export function advancePrivate(id, e, p, input, tick) {
  p.tick = tick
  if (input.action && p.seal < 0 && tick <= 774) p.seal = tick
  if (p.seal >= 0 && tick === p.seal + 18) {
    p.preview = prismValue(prismGrains(e, tick))
    p.helped = p.preview > 0
  }
}

function press(s, inputs) {
  const e = s.event
  for (const [i, p] of s.players.entries()) {
    if (i < s.humans) {
      replayPrivate(s.id, e, p, i, inputs[i], advancePrivate)
    } else if (e.tick <= 792) {
      const b = e.private.bots[i]
      // React to the visible overlap, sometimes before the forks arrive.
      if (p.seal < 0 && !b.press && e.tick >= b.wait && e.tick % 4 === 0 &&
          prismValue(prismGrains(e, e.tick)) >= (e.tick > 610 ? 1 : b.goal)) b.press = e.tick + b.delay
      advancePrivate(s.id, e, p, { action: e.tick === b.press }, e.tick)
    }
    if (e.tick === 840) p.score = p.preview
  }
  if (e.tick === 792) e.phase = 'transit'
}

function startPass(s, random) {
  const e = s.event, n = s.players.length
  Object.assign(e, { phase: 'live', age: 0, token: s.id + '-' + e.wave })
  if (s.id === 'scarline') {
    const first = e.order ? e.order[0] + 1 : e.first
    e.order = Array.from({ length: n }, (_, i) => (i + first) % n)
      .filter(i => !s.players[i].out)
    e.faults = []
    let end = 0
    while (end < n * 3) e.faults.push(end += 4 + Math.floor(random(s) * 3))
  }
  if (s.id === 'geode') {
    e.count = e.wave < 2 ? 4 : 3
    e.hollow = -1
    e.private.hollow = Math.floor(random(s) * e.count)
  }
  if (s.id === 'facet') {
    // Opposite phases guarantee at least one gain and one multiplier at
    // any instant. Reorder the faces so a fixed aim cannot farm a cycle.
    const a = random(s) * Math.PI * 2
    e.faces = [5, -2, 2, -2, 2].map((value, j) => ({
      value, offset: a + [0, 0, Math.PI, Math.PI, Math.PI / 2][j]
    }))
    for (let j = 4; j; j--) {
      const k = Math.floor(random(s) * (j + 1))
      const swap = e.faces[k]
      e.faces[k] = e.faces[j]
      e.faces[j] = swap
    }
  }
  e.private.lanes = s.players.map((p, i) => {
    if (i < s.humans || p.out) return { history: [] }
    const bot = { history: [], wait: 11 + Math.floor(random(s) * 23),
      tap: 48 + Math.floor(random(s) * 80), roll: random(s) }
    if (s.id === 'scarline') bot.cut = scarBot(e, i, bot.roll)
    if (s.id === 'geode') bot.stone = Math.floor(bot.roll * e.count)
    return bot
  })
}

export function setup(s, random = seeded) {
  const e = s.event = { tick: 0, time: 0, phase: 'live', wave: 0, token: null, private: {} }
  s.radius = 4
  for (const p of s.players) Object.assign(p, {
    x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, shield: 0, stun: 0, cooldown: 0,
    score: 0, out: false, helped: false, locked: false, aim: s.id === 'facet' ? 0 : null
  })
  if (s.id === 'prismpress') {
    for (const p of s.players) Object.assign(p, { tick: 0, seal: -1, preview: 0 })
    e.flow = flow(() => random(s))
    e.private.bots = s.players.map(() => ({
      wait: 28 + Math.floor(random(s) * 180),
      goal: 2 + Math.floor(random(s) * 5),
      delay: 2 + Math.floor(random(s) * 9)
    }))
  } else {
    e.trail = []
    if (s.id === 'scarline') e.first = Math.floor(random(s) * s.players.length)
    startPass(s, random)
  }
}

function botInput(id, e, p, b, t) {
  if (t < b.wait) return {}
  if (id === 'scarline') return { x: b.cut === 3 ? 1 : -1, action: t === b.tap }
  if (id === 'geode') {
    const [x, z] = directions[b.stone]
    return { x, z, action: t === b.tap }
  }
  if (b.commit != null) return { action: t === b.commit }
  const wall = facetWall(e, t)
  const aim = replayProspect(id, e, b.history, t)
  const contact = wall[facetHit(e, t, aim)]
  const target = p.score > 4 && b.roll > .36 ? -2 : 5
  const goal = wall.find(f => f.value === target && f.open) ??
    wall.find(f => f.value === 5 && f.open) ?? wall.find(f => f.value > 0 && f.open)
  const gap = goal.x - aim
  // Give the bot a real windup. It commits to its estimate and cannot
  // cancel the swing when a face turns away during that hesitation.
  if (t >= 126 || t >= b.wait + 10 && contact.open &&
      (contact.value === target || t >= b.tap && contact.value > 0 || t >= 120)) {
    b.commit = t + 6 + b.tap % 10
    return {}
  }
  return { x: Math.abs(gap) < .1 ? 0 : Math.sign(gap) }
}

function queue(id, e, lane, input, age) {
  if (input.wave !== undefined && input.wave !== e.wave ||
      input.token !== undefined && input.token !== e.token) return
  const { x = 0, z = 0 } = input
  // Direct simulations and bots use held axes. Guests send their complete
  // local aim history only once, on commitment, with a displayed timestamp.
  if (age < 144 && !input.history) {
    const last = lane.history.at(-1)
    if (!last || last[1] !== x || last[2] !== z) lane.history.push([age, x, z])
  }
  if (input.action !== true) return
  const t = input.response === undefined ? age : ticks(input.response)
  if (!Number.isFinite(t) || t < 0 || t >= 144 || t > age || age - t > 48) return
  const aim = replayProspect(id, e, input.history ?? lane.history, t)
  if (aim != null) lane.lock = { aim, tick: t }
}

function resolvePass(s) {
  const e = s.event, { lanes } = e.private
  e.trailTick = e.tick + 1
  if (s.id === 'scarline') {
    let cursor = 0
    e.lastFaults = e.faults
    e.trail = e.order.map(i => {
      const cut = scarCut(e, cursor, lanes[i].lock?.aim ?? 0)
      cursor = cut.end
      return { i, ...cut }
    })
  }
  if (s.id === 'geode') {
    e.lastHollow = e.hollow = e.private.hollow
    e.trail = []
    for (const [i, p] of s.players.entries()) if (!p.out) {
      const stone = lanes[i].lock?.aim ?? -1
      e.trail.push({ i, stone, lost: stone < 0 || stone === e.hollow })
    }
  }
  if (s.id === 'facet') {
    e.lastFaces = e.faces
    e.trail = s.players.map((p, i) => {
      const { aim: x = 0, tick = -1 } = lanes[i].lock ?? {}
      const index = tick === -1 ? -1 : facetHit(e, tick, x)
      const face = index < 0 ? null : facetWall(e, tick)[index]
      const value = face?.open ? face.value : 0
      p.score = value === -2 ? p.score * 2 : p.score + value
      p.helped = p.score > 0
      return { i, x, tick, index, value }
    })
  } else {
    for (const hit of e.trail) if (hit.lost) s.players[hit.i].out = true
    const survivors = s.players.filter(p => !p.out)
    if (survivors.length <= 1 || e.wave === 3) {
      for (const p of survivors) Object.assign(p, { score: 5, helped: true })
      e.decided = e.trailTick
    }
  }
  if (e.wave === 3) e.decided = e.trailTick
}

function pulse(s, inputs, random) {
  const e = s.event, age = e.tick % 210
  if (e.decided) return
  if (age < 192) for (const [i, p] of s.players.entries()) {
    const lane = e.private.lanes[i]
    if (p.out || lane.lock) continue
    const input = i < s.humans ? inputs[i] ?? {} : botInput(s.id, e, p, lane, age)
    queue(s.id, e, lane, input, age)
  }
  e.age = (age + 1) / 60
  if (age === 143) e.phase = 'transit'
  if (age === 191) {
    e.phase = 'reveal'
    resolvePass(s)
  }
  if (age === 209) {
    e.wave++
    startPass(s, random)
  }
}

export function step(s, inputs = [], dt, random = seeded) {
  const e = s.event
  if (e.tick >= 840) return
  if (s.id !== 'prismpress') pulse(s, inputs, random)
  e.time = ++e.tick / 60
  if (s.id === 'prismpress') press(s, inputs)
  if (e.tick === 840) {
    e.phase = 'reveal'
    delete e.private
  }
}

export const role = () => ''
export const actionWave = s => s.event.wave

export function controlsFor(s, i) {
  const e = s.event, p = s.players[i]
  // The clock blocks new presses at 774 but a prior tap can still be in flight.
  if (p.out || p.locked || e.phase === 'reveal' || p.seal >= 0)
    return { control: 'watch', action: '' }
  const { control, action } = games.find(g => g.id === s.id)
  return { control, action }
}

function hint(s, i, shared) {
  const e = s.event, p = s.players[i]
  if (s.id === 'prismpress') {
    if (p.seal >= 0) return p.tick < p.seal + 18 ? 'Closing' : p.preview + ' caught'
    return p.tick >= 774 ? 'Time up' : 'Seal once'
  }
  if (p.out) return 'Out'
  if (e.phase === 'reveal') {
    if (s.id !== 'facet') return e.decided ? 'Survived!' : 'Safe!'
    const value = e.trail[i].value
    return value === -2 ? 'Doubled' : value ? '+' + value : 'Miss'
  }
  if (p.locked && !(shared && s.id !== 'facet')) return 'Locked'
  if (e.phase === 'transit') return 'Checking'
  if (s.id === 'scarline') return shared || p.aim == null ? '← 1 · 3 →' : 'Cut ' + p.aim
  if (s.id === 'geode') return !shared && p.aim != null ? 'Ride ' + ['←', '↑', '→', '↓'][p.aim] :
    e.count === 4 ? '← ↑ → ↓' : '← ↑ →'
  return p.score + ' gems'
}

export function cue(s, seat, shared) {
  return shared ? 'P1 ' + hint(s, 0, true) + ' · P2 ' + hint(s, 1, true) : hint(s, seat, false)
}
