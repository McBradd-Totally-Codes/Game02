import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'conduit', title: 'Pipe Pivot', goal: 'Turn the bend to join both pipes!',
    rule: 'Turn the elbow a quarter turn Left or Right to connect both ends. Pick once per bend. Each connection earns one point. Most points wins.',
    action: 'Left', primary: 'Left', secondary: 'Right', control: 'choice',
    lane: true, color: 0x36c6be, unit: 'pipes', targets: [13, 12, 12, 12, 15, 18, 21, 24]
  },
  {
    id: 'orbitals', title: 'Fusion Drop', goal: 'Drop the gem for the longest chain!',
    rule: 'Pick a stack. Two circles merge into a diamond, two diamonds into a star and two stars vanish. Chains keep going. One point per merge. Most points wins.',
    action: 'Left', primary: 'Left', secondary: 'Right', control: 'choice',
    lane: true, color: 0xb988ed, unit: 'merges', targets: [36, 33, 31, 30, 38, 45, 53, 60]
  },
  {
    id: 'mirror', title: 'Star Twins', goal: 'Do the stars mirror each other?',
    rule: 'Pick Match if the right pattern is the left one flipped side to side. Pick Odd if a star moved. Each correct choice earns one point. Most points wins.',
    action: 'Match', primary: 'Match', secondary: 'Odd', control: 'choice',
    lane: true, color: 0x699af9, unit: 'answers', targets: [13, 12, 12, 12, 15, 18, 21, 24]
  },
  {
    id: 'maze', title: 'Gate Run', goal: 'Find a path to the star exit!',
    rule: 'Move and Dash through three mazes. Reach each star exit for one point. Everyone starts near the center again when the maze changes. Most points wins.',
    action: 'Dash', control: 'move', lane: false, color: 0x8fd451, unit: 'exits',
    targets: [7, 6, 6, 6, 8, 9, 11, 12]
  }
]

const waves = { conduit: 5, orbitals: 6, mirror: 5, maze: 3 }
const pick = (s, random, count) => Math.floor(random(s) * count)
function shuffle(s, random, count) {
  const deck = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) {
    const j = pick(s, random, i + 1)
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

// Stacks are bottom first. Each merge consumes the current top, so a
// matching gem underneath can continue the chain until the star clears.
function chain(stack, piece) {
  let merges = 0
  while (stack[stack.length - 1 - merges] === piece + merges) merges++
  return merges
}

function drop(s, random, e) {
  const best = [1, 2, 2, 3, 2, 3][e.wave]
  const other = e.wave < 2 ? 0 : 1
  e.piece = pick(s, random, 4 - best)
  e.stacks = [0, 1].map(side => {
    const depth = side === e.answer ? best : other
    const stack = Array.from({ length: 3 }, () => pick(s, random, 3))
    for (let i = 0; i < depth; i++) stack[2 - i] = e.piece + i
    // Stop at this depth even when a random base would match.
    if (depth < 3 && stack[2 - depth] === e.piece + depth) {
      stack[2 - depth] = (stack[2 - depth] + 1 + pick(s, random, 2)) % 3
    }
    return stack
  })
  e.points = e.stacks.map(stack => chain(stack, e.piece))
}

function constellation(s, random, e) {
  const cells = shuffle(s, random, 9)
  const count = 3 + Math.floor(e.wave / 2)
  e.left = cells.slice(0, count)
  e.right = e.left.map(i => i + 2 - 2 * (i % 3))
  if (e.answer) {
    const vacant = cells[count]
    e.right[0] = vacant + 2 - 2 * (vacant % 3)
  }
}

// Each template has a route to the upper left, then rotates to the chosen
// exit. The eight starting tiles surround the center in every orientation.
const rooms = [
  [
    '#########',
    '#...#...#',
    '###.#.#.#',
    '#.#...#.#',
    '#...#...#',
    '#.#...#.#',
    '#.#.###.#',
    '#...#...#',
    '#########'
  ], [
    '#########',
    '#...#...#',
    '#.###.#.#',
    '#.#...#.#',
    '#.......#',
    '###...###',
    '#.#.#.#.#',
    '#...#...#',
    '#########'
  ], [
    '#########',
    '#.....#.#',
    '#####.#.#',
    '#.....#.#',
    '#.#.#...#',
    '#.#...#.#',
    '#.###.#.#',
    '#...#...#',
    '#########'
  ]
]
const starts = [[-1, -1], [1, 1], [1, -1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]
const steps = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const open = (grid, x, z) => grid[Math.round(z) + 4]?.[Math.round(x) + 4] === '.'

function maze(s, random, e, previous) {
  const last = previous?.corner
  e.corner = e.wave ? (last + 1 + pick(s, random, 3)) % 4 : pick(s, random, 4)
  e.grid = rooms[e.wave]
  let x = -3, z = -3
  for (let i = 0; i < e.corner; i++) {
    const rows = e.grid
    e.grid = rows.map((_, col) => rows.map(row => row[col]).reverse().join(''))
    ;[x, z] = [-z, x]
  }
  e.exit = { x, z }
  s.players.forEach((p, i) => {
    const [x, z] = starts[(i + e.wave * 3) % 8]
    Object.assign(p, { x, z, angle: 0, found: false, cooldown: 0, dash: 0, vx: 0, vz: 0 })
    if (i >= s.humans) {
      const lost = p.lapses.includes(e.wave)
      p.path = path(e.grid, p, lost ? { x: -e.exit.x, z: -e.exit.z } : e.exit)
      p.wait = .4 + random(s) * .7
    }
  })
}

// Bots take the shortest route to their chosen corner, one cell at a time.
function path(grid, start, end) {
  const queue = [{ x: start.x, z: start.z, route: [] }]
  const seen = new Set([start.x + 9 * start.z])
  for (const { x, z, route } of queue) {
    if (x === end.x && z === end.z) return route
    for (const [dx, dz] of steps) {
      const next = { x: x + dx, z: z + dz }
      const key = next.x + 9 * next.z
      if (seen.has(key) || !open(grid, next.x, next.z)) continue
      seen.add(key)
      queue.push({ ...next, route: [...route, next] })
    }
  }
  return []
}

function startWave(s, random, wave) {
  const previous = s.event
  const e = s.event = { wave, phase: 'play', progress: 0, timeLeft: 1, reveal: 0 }
  if (s.id === 'maze') return maze(s, random, e, previous)

  e.answer = wave && previous.streak === 2 ? 1 - previous.answer : pick(s, random, 2)
  e.streak = wave && previous.answer === e.answer ? previous.streak + 1 : 1
  if (s.id === 'conduit') {
    // Clockwise from north + east. Left subtracts a quarter turn.
    e.elbow = wave ? (previous.elbow + 1 + pick(s, random, 3)) % 4 : pick(s, random, 4)
    e.goal = (e.elbow + (e.answer ? 1 : 3)) % 4
  } else if (s.id === 'orbitals') drop(s, random, e)
  else constellation(s, random, e)
  for (const p of s.players) {
    p.choice = -1
    p.value = 0
    p.wait = .55 + random(s) * .95
  }
}

export function setup(s, random = seeded) {
  const n = s.players.length
  s.players.forEach((p, i) => {
    p.x = (i - (n - 1) / 2) * Math.min(2, 8 / (n - 1))
    p.z = 3.45
    p.angle = p.shield = p.stun = 0
    if (i >= s.humans) {
      const misses = s.id === 'maze' || i === s.humans ? 1 : 2
      p.lapses = shuffle(s, random, waves[s.id]).slice(0, misses)
    }
  })
  startWave(s, random, 0)
}

function steer(p, t) {
  if (t < p.wait) return {}
  const goal = p.path[0]
  if (!goal) return {}
  const x = goal.x - p.x, z = goal.z - p.z
  const d = Math.hypot(x, z)
  if (d < .1) {
    p.path.shift()
    return {}
  }
  return { x: x * .8 / d, z: z * .8 / d }
}

function award(p, points) {
  p.score += points
  p.shield = points ? .45 : 0
  p.stun = points ? 0 : .28
}

function run(e, p, input, dt) {
  if (p.found) return
  const x = input.x || 0, z = input.z || 0
  const length = Math.hypot(x, z)
  if (length > .01) p.angle = Math.atan2(x, z)
  if (input.action && !p.cooldown) {
    p.dash = .16
    p.cooldown = .8
  }
  const pace = 4.6 / Math.max(1, length)
  p.vx = p.dash ? 9 * Math.sin(p.angle) : x * pace
  p.vz = p.dash ? 9 * Math.cos(p.angle) : z * pace
  // Sweep each axis separately in short steps so a dash slides along walls
  // and cannot skip over a corner tile or pass through the exit.
  const count = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / .1))
  const pass = (x, z) => open(e.grid, x - .16, z - .16) && open(e.grid, x + .16, z - .16)
    && open(e.grid, x - .16, z + .16) && open(e.grid, x + .16, z + .16)
  for (let i = 0; i < count; i++) {
    const nx = p.x + p.vx * dt / count, nz = p.z + p.vz * dt / count
    if (pass(nx, p.z)) p.x = nx
    if (pass(p.x, nz)) p.z = nz
    if (Math.hypot(p.x - e.exit.x, p.z - e.exit.z) <= .53) {
      p.found = true
      p.vx = p.vz = p.dash = 0
      award(p, 1)
      return
    }
  }
}

export function step(s, inputs, dt, random = seeded) {
  const duration = 14 / waves[s.id]
  const elapsed = 14 - s.remaining + 1e-8
  const wave = Math.min(waves[s.id] - 1, Math.floor(elapsed / duration))
  const changed = wave !== s.event.wave
  if (s.id === 'maze') {
    // Movement from this tick belongs to the maze still on screen.
    const e = s.event, t = elapsed - duration * e.wave
    e.progress = Math.min(1, t / duration)
    e.timeLeft = 1 - e.progress
    s.players.forEach((p, i) => {
      for (const key of ['shield', 'dash', 'cooldown']) p[key] = Math.max(0, p[key] - dt)
      run(e, p, i < s.humans ? inputs[i] || {} : steer(p, t), dt)
    })
    if (changed) startWave(s, random, wave)
    return
  }

  if (changed) startWave(s, random, wave)
  const e = s.event, t = elapsed - duration * wave
  const play = duration - .65
  e.progress = Math.min(1, t / duration)
  e.timeLeft = Math.max(0, 1 - t / play)
  const resolve = e.phase === 'play' && t >= play
  if (resolve) e.phase = 'reveal'
  if (e.phase === 'reveal') e.reveal = Math.min(1, (t - play) / .65)

  s.players.forEach((p, i) => {
    for (const key of ['shield', 'stun']) p[key] = Math.max(0, p[key] - dt)
    const human = i < s.humans
    const input = inputs[i] || {}

    // The closing tick still belongs to the visible puzzle. A tap made
    // during its reveal must not lock a guess on the next puzzle.
    if (!changed && (e.phase === 'play' || resolve) && p.choice === -1) {
      if (human && !!input.action !== !!input.alt) p.choice = Number(!!input.alt)
      if (!human && t >= p.wait) p.choice = p.lapses.includes(wave) ? 1 - e.answer : e.answer
    }
    if (resolve) {
      p.value = s.id === 'orbitals' ? e.points[p.choice] || 0 : Number(p.choice === e.answer)
      award(p, p.value)
    }
  })
}

export function cue(s, seat, shared) {
  const e = s.event, p = s.players[seat]
  if (s.id === 'maze') {
    if (shared && s.players.slice(0, 2).some(q => q.found)) {
      const state = i => s.players[i].found ? 'In!' : 'Find star'
      return 'P1 ' + state(0) + ' · P2 ' + state(1)
    }
    return p.found ? 'Exit reached!' : 'Reach the star! ' + (e.wave + 1) + '/3'
  }
  const labels = s.id === 'mirror' ? ['Match', 'Odd'] : ['Left', 'Right']
  if (e.phase === 'reveal') {
    if (s.id === 'orbitals') return 'Left +' + e.points[0] + ' · Right +' + e.points[1]
    return s.id === 'mirror' ? (e.answer ? 'Odd · star moved' : 'Match!') : 'Turn ' + labels[e.answer]
  }
  if (shared) {
    const state = i => s.players[i].choice === -1 ? 'Pick' : 'Locked'
    if (s.players[0].choice !== -1 || s.players[1].choice !== -1) return 'P1 ' + state(0) + ' · P2 ' + state(1)
  } else if (p.choice !== -1) return labels[p.choice] ? labels[p.choice] + ' locked' : 'Locked'
  if (s.id === 'conduit') return 'Turn left or right?'
  if (s.id === 'mirror') return 'Mirror match?'
  return 'Longest chain?'
}
