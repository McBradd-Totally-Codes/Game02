import { random, raceScores, replayPrivate } from './fair.js'

export const games = [
  {
    id: 'clasp', title: 'Pin Rescue', goal: 'Free both moth pins before the thread runs out!',
    rule: 'Move over a comb. Lift its top bundle and Set it on another comb. Stack three matching pieces to free a pin. Move the cap off first. A full comb doubles thread use. Free both for 2 plus each second left, rounded up.',
    control: 'move', horizontal: true, action: 'Lift', unit: 'points', lane: false,
    color: 0x9d4271, targets: [31, 24, 16, 10, 13, 16, 19, 22]
  },
  {
    id: 'tassel', title: 'Tassel Mill', goal: 'Clear 12 tassels before the mill spills!',
    rule: 'Turn the crown and Feed under the arm. It feeds itself after 1.1 s. Join four matching tassels up, down or around the rim. Clear any fourth layer within 1.2 s or the mill stops. Earn 1 each, up to 12.',
    control: 'move', horizontal: true, action: 'Feed', unit: 'points', lane: false,
    color: 0x127a81, targets: [32, 28, 24, 20, 25, 30, 35, 40]
  },
  {
    id: 'pleat', title: 'Pocket Pleats', goal: 'Clear 16 beads first or be the last with room!',
    rule: 'Move or Flip by the first drop to enter. Pairs fall each second. Join three alike across or up. Every third drop removes a bottom spacer. A pair needs two spaces. First to 16 or last left after a rival blocks earns 5. Tied firsts share the win.',
    control: 'move', horizontal: true, action: 'Flip', unit: 'points', lane: false,
    color: 0x7453a3, targets: [5, 5, 5, 5, 5, 5, 5, 5]
  },
  {
    id: 'batik', title: 'Waxwing', goal: 'Waterproof all eight patches first!',
    rule: 'Move along the rim to tilt the sail. Wax slides downhill and banks off ribs. Steer back to slow it. Cover each dry stitch once. The first 0.4 s finish group earns 6, later finishers 5. No finish earns 0.',
    control: 'steer', action: '', unit: 'points', lane: false,
    color: 0xb15920, targets: [18, 13, 8, 5, 6, 10, 11, 11]
  }
]

const live = 792, horn = 840
const clamp = (v, low, high) => Math.max(low, Math.min(high, v))
const axis = v => Number.isFinite(v) ? clamp(v, -1, 1) : 0
const side = x => Math.abs(axis(x)) < .3 ? 0 : Math.sign(x)
const copy = stacks => stacks.map(c => c.slice())
const wrap = i => (i + 6) % 6
export const role = () => ''
export const actionWave = () => 0

// Waxwing. Both the raised stitching and the pressure marks use these radii.
export const sail = { patch: .35, wax: .21, rib: .08 }
export function sailRim(e, angle) {
  const x = Math.cos(angle), z = Math.sin(angle)
  const lobe = .93 - .103 * Math.cos(4 * angle) + e.hand * .045 * x + .045 * x * z
  const radius = lobe / Math.hypot(x / 4.5, z / 3.3)
  return { x: x * radius, z: z * radius }
}

function cutSail(e, draw) {
  e.hand = draw() < .5 ? -1 : 1
  const point = (x, z) => ({ x: e.hand * x, z })
  e.patches = [point(1.4, -2.1), point(2.84, -1.25), point(2.97, .84), point(1.46, 2.15),
    point(-1.36, 2.13), point(-2.93, 1.03), point(-2.87, -1.14), point(-1.48, -2.11)]
  e.ribs = [-1, 1].map(sign => Array.from({ length: 7 }, (_, i) => {
    const t = i / 6
    return point(sign * (.64 + 1.3 * t), sign * (.34 + 1.43 * t - .78 * t * t))
  }))
}

// Differentiate this same curved cloth surface for downhill acceleration.
export function sailHeight(p, x, z) {
  const u = x * p.tiltX + z * p.tiltZ
  return -.19 * u - .011 * u * u
}

function project(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z
  const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  const nx = x - a.x - t * dx, nz = z - a.z - t * dz
  return { nx, nz, distance: Math.hypot(nx, nz) }
}

function bounce(p, nx, nz, overlap) {
  p.x += nx * overlap
  p.z += nz * overlap
  const impulse = 1.22 * Math.min(0, p.vx * nx + p.vz * nz)
  p.vx -= impulse * nx
  p.vz -= impulse * nz
}

function bank(e, p) {
  for (const rib of e.ribs) {
    let best = null
    for (let i = 1; i < rib.length; i++) {
      const hit = project(p.x, p.z, rib[i - 1], rib[i])
      if (!best || hit.distance < best.distance) best = hit
    }
    const r = sail.rib + sail.wax
    if (best.distance < r) {
      const d = best.distance || 1
      bounce(p, best.nx / d, best.nz / d, r - best.distance)
    }
  }
  const angle = Math.atan2(p.z, p.x), edge = sailRim(e, angle)
  const gap = Math.hypot(edge.x, edge.z) - Math.hypot(p.x, p.z)
  if (gap < .35) {
    const a = sailRim(e, angle - .001), b = sailRim(e, angle + .001)
    const length = Math.hypot(a.x - b.x, a.z - b.z)
    const nx = (a.z - b.z) / length, nz = (b.x - a.x) / length
    const inset = (p.x - edge.x) * nx + (p.z - edge.z) * nz
    if (inset < sail.wax) bounce(p, nx, nz, sail.wax - inset)
  }
}

function wax(e, p, input) {
  const x = axis(input.x), z = axis(input.z), power = Math.hypot(x, z)
  const weight = power < .12 ? 0 : Math.min(power, 1)
  if (weight) {
    const turn = Math.atan2(z, x) - p.angle
    p.angle += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -.32, .32)
  }
  p.tiltX += .28 * (Math.cos(p.angle) * weight - p.tiltX)
  p.tiltZ += .28 * (Math.sin(p.angle) * weight - p.tiltZ)
  const pull = .064 * (.19 + .022 * (p.x * p.tiltX + p.z * p.tiltZ))
  p.vx = .91 * p.vx + pull * p.tiltX
  p.vz = .91 * p.vz + pull * p.tiltZ
  // Resolve banks on short segments and sweep the entire footprint between them.
  const steps = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) / .18))
  for (let j = 0; j < steps; j++) {
    const from = { x: p.x, z: p.z }
    p.x += p.vx / steps
    p.z += p.vz / steps
    bank(e, p)
    for (let i = 0; i < e.patches.length; i++) {
      if (p.mask & 1 << i) continue
      const patch = e.patches[i]
      if (project(patch.x, patch.z, from, p).distance > sail.patch + sail.wax) continue
      p.mask |= 1 << i
      p.cleared++
      p.strike = p.tick
      if (p.cleared === 8) {
        p.finish = p.tick
        return
      }
    }
  }
}

// Pin Rescue. A fixed pin uses its motif plus three. Grip stops at the pin.
function lift(c) {
  const tip = c.at(-1)
  if (!(tip < 3)) return []
  let i = c.length - 1
  while (i && c[i - 1] === tip) i--
  return c.splice(i)
}

function unravel(stacks) {
  let pins = 0, pieces = 0
  for (const c of stacks) {
    for (let i = 0; i < c.length;) {
      let j = i + 1
      while (j < c.length && c[j] % 3 === c[i] % 3) j++
      if (j - i < 3) {
        i = j
        continue
      }
      if (c[i] >= 3) pins++
      pieces += j - i
      c.splice(i, j - i)
      i = 0
    }
  }
  return { pins, pieces }
}

function transfers(stacks, visit) {
  for (let i = 0; i < stacks.length; i++) {
    const start = copy(stacks), run = lift(start[i])
    if (!run.length) continue
    for (let j = 0; j < stacks.length; j++) {
      if (i === j || run.length + stacks[j].length > 4) continue
      const next = copy(start)
      next[j].push(...run)
      if (visit(next, i, j, unravel(next))) return true
    }
  }
  return false
}

// Search in transfer order, identifying equivalent permutations of the combs.
export function rackDepth(stacks) {
  const queue = [{ stacks, depth: 0 }], seen = new Set()
  for (let h = 0; h < queue.length; h++) {
    const current = queue[h], depth = current.depth + 1
    if (transfers(current.stacks, next => {
      if (next.every(c => !(c[0] >= 3))) return true
      if (depth < 8 && queue.length < 512) {
        const key = next.map(c => c.join('')).sort().join('/')
        if (!seen.has(key)) {
          seen.add(key)
          queue.push({ stacks: next, depth })
        }
      }
    })) return depth
  }
  return 0
}

function shuffle(items, draw) {
  for (let i = items.length - 1; i; i--) {
    const j = Math.floor(draw() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

function cutRack(a, b, c, draw) {
  const rack = draw() < .5 ? [[a + 3, b], [b + 3, a], [a], [b], [c, c]] :
    [[a + 3, c], [b + 3, c], [a, a], [b, b], [c]]
  if (rackDepth(rack) < 4) throw new Error('Unplayable combs')
  return shuffle(rack, draw)
}

function clasp(p, action) {
  const pressure = p.stacks.some(c => c.length === 4)
  const c = p.stacks[p.slot]
  if (action) {
    if (!p.hook.length) {
      p.hook = lift(c)
      if (!p.hook.length) p.miss = p.tick
    } else if (c.length + p.hook.length > 4) p.miss = p.tick
    else {
      c.push(...p.hook)
      p.hook = []
      const { pins, pieces } = unravel(p.stacks)
      if (pieces) p.strike = p.tick
      p.cleared += pins
      if (p.cleared === 2) p.finish = p.tick
    }
  }
  p.thread = Math.max(0, p.thread - (pressure ? 2 : 1))
}

// Linked cells clear simultaneously before compacting. Only the mill wraps.
function settle(stacks, mill) {
  let total = 0
  const width = stacks.length
  for (;;) {
    const seen = new Set(), remove = new Set()
    stacks.forEach((c, x) => c.forEach((motif, y) => {
      const start = y * width + x
      if (motif < 0 || seen.has(start)) return
      const group = [start]
      seen.add(start)
      function add(i, j) {
        if (mill) i = wrap(i)
        const key = j * width + i
        if (stacks[i]?.[j] !== motif || seen.has(key)) return
        seen.add(key)
        group.push(key)
      }
      for (const key of group) {
        const i = key % width, j = Math.floor(key / width)
        add(i - 1, j)
        add(i + 1, j)
        add(i, j - 1)
        add(i, j + 1)
      }
      if (group.length >= (mill ? 4 : 3)) for (const key of group) remove.add(key)
    }))
    if (!remove.size) return total
    total += remove.size
    stacks.forEach((c, i) => { stacks[i] = c.filter((_, j) => !remove.has(j * width + i)) })
  }
}

// Index under the arm. The selected destination changes at the start of a turn.
export const spindle = p => p.slot - p.turn / 8

// A ready three by the arm, a pair or a three opposite, and two staggered
// fringes at the seam. Feeding the lower seam flute first bridges the step.
function loadMill(e, a, b, c, seed) {
  const course = { seed }
  const draw = () => random(course)
  const opening = shuffle([[a, a], [a]], draw)
  const far = [[c, b], [a, b]]
  const tall = Math.floor(draw() * 3)
  if (tall < 2) far[tall].push(b)
  const stacks = [[b, c], ...opening, ...far, [draw() < .5 ? b : c, a, c]]
  // Count out balanced bags up front so every station replays the same
  // course. The comb previews three, and bots only see that visible queue.
  e.fringes = [a, ...shuffle([b, c, b, c], draw)]
  while (e.fringes.length < 47) {
    const bag = shuffle([a, b, c, a, b, c], draw)
    // Keep runs of three from building themselves across a bag boundary.
    const last = e.fringes.at(-1)
    if (last === bag[0] && (last === bag[1] || last === e.fringes.at(-2))) {
      const i = bag.findIndex(v => v !== last)
      ;[bag[0], bag[i]] = [bag[i], last]
    }
    e.fringes.push(...bag)
  }
  return draw() < .5 ? [stacks[0], ...stacks.slice(1).reverse()] : stacks
}

function tassel(e, p, action) {
  if (!p.started) return
  if (p.cooldown) p.cooldown--
  if (--p.drop === 0 || action && !p.cooldown) {
    const c = p.stacks[p.slot]
    if (c.length === 4) {
      p.miss = p.tick
      p.drop = Math.max(1, p.drop)
    } else {
      c.push(p.queue.shift())
      p.queue.push(e.fringes[++p.feeds + 2])
      p.drop = 66
      p.cooldown = 18
      p.feed = p.tick
      const count = settle(p.stacks, true)
      if (count) p.strike = p.tick
      p.cleared = Math.min(12, p.cleared + count)
      if (p.cleared === 12) p.finish = p.tick
    }
  }
  if (!p.stacks.some(c => c.length > 3) || p.finish) p.grace = 0
  else if (!p.grace) p.grace = 72
  else if (!--p.grace) {
    p.spill = true
    p.miss = p.tick
  }
}

function fold(stacks, slot, pair, press) {
  stacks[slot].push(...pair)
  let count = settle(stacks, false)
  if (press) {
    for (const c of stacks) if (c[0] === -1) c.shift()
    count += settle(stacks, false)
  }
  return count
}

function pleat(e, p, action) {
  if (action) {
    p.flip = p.tick
    p.pair.reverse()
  }
  if (--p.drop) return
  if (p.stacks[p.slot].length > 2) {
    p.miss = p.block = p.tick
    return
  }
  const press = ++p.deliveries % 3 === 0
  if (press) p.press = p.tick
  const count = fold(p.stacks, p.slot, p.pair, press)
  if (count) p.strike = p.tick
  p.cleared += count
  if (p.cleared >= 16) p.finish = p.tick
  p.drop = 60
  p.pair = e.pairs[p.deliveries].slice()
}

function decidePleats(s) {
  // Reconstruct standings in simulation time. A late correction can undo a
  // block, and a survivor need not stay unblocked after clinching the win.
  const entered = s.players.filter(p => p.qualified)
  const times = new Set(entered.flatMap(p => [p.finish, p.block]).filter(Boolean))
  for (const tick of [...times].sort((a, b) => a - b)) {
    const first = entered.filter(p => p.finish === tick)
    const left = entered.filter(p => !p.block || p.block > tick)
    const winners = first.length ? first : entered.length > 1 && left.length === 1 ? left : []
    if (winners.length) {
      for (const p of winners) p.score = 5
      s.event.decided = tick
      s.event.noWinner = false
      return
    }
  }
  s.event.noWinner = true
}

export function setup(s, rng = random) {
  const e = s.event = { tick: 0, time: 0, phase: 'live', wave: 0, private: { bots: [] } }
  s.radius = 5.4
  const draw = () => rng(s)
  const [a, b, c] = shuffle([0, 1, 2], draw)
  let stacks
  if (s.id === 'clasp') stacks = cutRack(a, b, c, draw)
  if (s.id === 'tassel') stacks = loadMill(e, a, b, c, Math.floor(draw() * 4294967296))
  if (s.id === 'pleat') {
    stacks = [[a], [a], [], [-1, b]]
    e.pairs = [[b, a], [b, c], [b, c], [c, a], [a, a], [c, b], [b, c], [b, a],
      ...Array.from({ length: 6 }, () => shuffle([a, b, c], draw).slice(0, 2))]
  }
  if (s.id === 'batik') cutSail(e, draw)
  s.players.forEach((p, i) => {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, stun: 0, shield: 0,
      cooldown: 0, strike: -99, miss: -99, tick: 0, score: 0, finish: null, cleared: 0 })
    if (stacks) Object.assign(p, { stacks: copy(stacks), slot: 2, held: 0, repeat: 0 })
    if (s.id === 'clasp') Object.assign(p, { hook: [], thread: live })
    if (s.id === 'tassel') Object.assign(p, { slot: 0, queue: e.fringes.slice(0, 3),
      started: false, drop: 66, feeds: 0, feed: -99, turn: 0, grace: 0, spill: false })
    if (s.id === 'pleat') Object.assign(p, { pair: e.pairs[0].slice(), drop: 60, deliveries: 0,
      qualified: false, block: null, flip: -99, press: -99 })
    if (s.id === 'batik') Object.assign(p, { mask: 0, tiltX: 0, tiltZ: 0 })
    if (i >= s.humans) e.private.bots[i] = {
      seed: (Math.floor(draw() * 4294967296) ^ (i + 1) * 2654435761) >>> 0,
      observe: 12 + Math.floor(draw() * 9), apply: -1, stick: {}, target: -1
    }
  })
}

function stopped(id, p) {
  return p.finish || (id === 'clasp' && !p.thread) || (id === 'tassel' && p.spill) ||
    (id === 'pleat' && (p.block || p.tick >= 60 && !p.qualified))
}

function select(p, dir, mill) {
  if (p.held !== dir) p.repeat = 0
  p.held = dir
  if (!dir || (mill ? p.turn : p.repeat && --p.repeat)) return
  p.slot = mill ? wrap(p.slot + dir) : clamp(p.slot + dir, 0, p.stacks.length - 1)
  if (mill) p.turn = 8 * dir
  else p.repeat = 14
}

export function advancePrivate(id, e, p, input, tick) {
  const done = stopped(id, p)
  p.tick = tick
  if (id === 'tassel' && p.turn) p.turn -= Math.sign(p.turn)
  if (done || tick > live) return
  if (id === 'batik') return wax(e, p, input)
  const dir = side(input.x)
  select(p, dir, id === 'tassel')
  if (id === 'clasp') return clasp(p, input.action)
  if (id === 'tassel') {
    if (dir || input.action) p.started = true
    return tassel(e, p, input.action)
  }
  if (tick <= 60 && (dir || input.action)) p.qualified = true
  pleat(e, p, input.action)
}

// Bots plan one visible move per observation, then send the same legal edges
// as a player after a short motor delay. A flick does not repeat a held tap.
function pickRun(p, bot, draw, mistake) {
  if (!p.hook.length) {
    let best = -Infinity
    transfers(p.stacks, (next, i, j, { pins, pieces }) => {
      const frees = p.stacks[i][0] >= 3 && next[i].length === 1
      const joins = p.stacks[i].at(-1) === p.stacks[j].at(-1)
      const value = pins * (mistake ? 1 : 10) + pieces * (mistake ? 3 : 1) +
        3 * frees + 2 * joins - (next[j][0] >= 3 ? 4 : 0) + draw() * (mistake ? 6 : 1)
      if (value > best) {
        best = value
        bot.target = i
        bot.destination = j
      }
    })
  } else bot.target = bot.destination
  const d = bot.target - p.slot
  return { x: Math.sign(d), action: d === 0 }
}

function pickFlute(p, bot, draw, mistake) {
  // Look for exposed tips. A hurried pilot can read the second fringe or
  // overlook a connection around the back. Commit to one flute per piece.
  if (bot.feed !== p.feeds) {
    bot.feed = p.feeds
    const motif = p.queue[mistake ? 1 : 0]
    let best = -Infinity
    p.stacks.forEach((c, i) => {
      if (c.length === 4) return
      const joins = [i - 1, i + 1].filter(j => p.stacks[j]?.[c.length] === motif).length
      const d = wrap(i - p.slot + 3) - 3
      const value = (c.at(-1) === motif ? 4 : 0) + joins - c.length * .5 - Math.abs(d) * .4 + draw()
      if (value > best) { best = value; bot.target = i }
    })
    // The stationary opening gives them time to line up. Under the running
    // escapement, a rushed turn can stop one detent short or run one past.
    if (p.feeds && draw() < .55) {
      const drift = wrap(bot.target + (draw() < .5 ? -1 : 1))
      if (p.stacks[drift].length < 4) bot.target = drift
    }
  }
  const turn = wrap(bot.target - p.slot + 3) - 3
  return { x: Math.sign(turn), action: Math.abs(turn) <= 1 && p.cooldown <= 3 }
}

function pickPocket(p, draw, mistake) {
  let best = -Infinity, x = 0, action = false
  p.stacks.forEach((c, i) => {
    if (c.length > 2) return
    for (const flip of [false, true]) {
      const pair = flip ? p.pair.slice().reverse() : p.pair
      const points = fold(copy(p.stacks), i, pair, !mistake && p.deliveries % 3 === 2)
      const value = points * 2 + (c.at(-1) === pair[0] ? 1 : 0) - c.length * .4 +
        draw() * (mistake ? 6 : .45) - (flip ? .5 : 0)
      if (value > best) { best = value; x = Math.sign(i - p.slot); action = flip }
    }
  })
  return { x, action }
}

function aimWax(e, p, bot, draw, mistake) {
  if (bot.target < 0 || p.mask & 1 << bot.target || p.tick >= bot.rethink) {
    let best = Infinity
    e.patches.forEach(({ x, z }, i) => {
      if (p.mask & 1 << i) return
      const d = Math.hypot(p.x - x, p.z - z) + draw() * .8
      if (d < best) { best = d; bot.target = i }
    })
    bot.rethink = p.tick + 95
  }
  const patch = e.patches[bot.target]
  const lead = mistake ? 0 : 11
  const x = patch.x - p.x - lead * p.vx, z = patch.z - p.z - lead * p.vz
  const scale = Math.max(1.65, Math.hypot(x, z))
  return { x: x / scale, z: z / scale }
}

function auto(id, e, p, bot) {
  if (stopped(id, p)) return {}
  if (p.tick === bot.observe) {
    const draw = () => random(bot)
    const mistake = draw() < (id === 'tassel' ? (p.feeds ? .4 : .26) : .18)
    bot.next = id === 'clasp' ? pickRun(p, bot, draw, mistake) :
      id === 'tassel' ? pickFlute(p, bot, draw, mistake) :
      id === 'pleat' ? pickPocket(p, draw, mistake) : aimWax(e, p, bot, draw, mistake)
    bot.apply = p.tick + 3 + Math.floor(draw() * 5)
    bot.observe += 12 + Math.floor(draw() * 9)
  }
  if (p.tick !== bot.apply) return bot.stick
  if (id === 'batik') bot.stick = bot.next
  return bot.next
}

export function step(s, inputs = [], dt, rng = random) {
  const { id, event: e } = s
  if (e.tick >= horn) return
  e.time = ++e.tick / 60
  s.players.forEach((p, i) => {
    if (i < s.humans) replayPrivate(id, e, p, i, inputs[i] ?? {}, advancePrivate)
    else if (e.tick <= live) advancePrivate(id, e, p, auto(id, e, p, e.private.bots[i]), e.tick)
  })
  if (e.tick >= live) e.phase = 'transit'
  if (e.tick !== horn) return
  if (id === 'clasp') for (const p of s.players) p.score = p.finish ? 2 + Math.ceil(p.thread / 60) : 0
  if (id === 'tassel') for (const p of s.players) p.score = p.started ? p.cleared : 0
  if (id === 'pleat') decidePleats(s)
  if (id === 'batik') e.noFinish = !raceScores(s.players)
  e.phase = 'reveal'
  delete e.private
}

export function controlsFor(s, i) {
  const p = s.players[i]
  if (s.event.phase !== 'live' || stopped(s.id, p)) return { control: 'watch', action: '' }
  if (s.id === 'batik' || s.id === 'tassel' && p.cooldown > 1) return { control: 'steer', action: '' }
  return { control: 'move', action: s.id === 'clasp' ? p.hook?.length ? 'Set' : 'Lift' :
    s.id === 'tassel' ? 'Feed' : 'Flip' }
}

export function cue(s, i, shared) {
  const e = s.event
  function status(seat) {
    const p = s.players[seat]
    if (e.phase === 'transit') return 'Settling'
    if (e.phase === 'reveal') {
      if (s.id === 'pleat') return p.cleared + ' beads · ' + (p.score ? 'Win +5' : e.noWinner ? 'No winner' : '+0')
      if (s.id === 'batik') return p.finish ? (p.finish / 60).toFixed(1) + ' s · +' + p.score : 'No finish'
      return p.cleared + (s.id === 'clasp' ? ' pins' : ' tassels') + ' · +' + p.score
    }
    if (s.id === 'clasp') {
      const tip = p.finish ? 'Free!' : !p.thread ? 'Out of thread' : p.tick - p.miss < 18 ?
        p.hook.length ? 'No room' : 'No bundle' : p.hook.length ? 'Set' : 'Lift'
      return tip + ' · ' + p.cleared + '/2 · ' + Math.ceil(p.thread / 60) + ' s' +
        (p.stacks.some(c => c.length === 4) ? ' ×2' : '')
    }
    if (s.id === 'tassel') return p.cleared + '/12 · ' + (p.spill ? 'Spill' : p.finish ? 'Done' :
      p.grace ? 'Clear top ' + (p.grace / 60).toFixed(1) + ' s' : !p.started ? 'Turn or Feed' : 'Feed ' + (p.drop / 60).toFixed(1) + ' s')
    if (s.id === 'pleat') return p.cleared + '/16 · ' + (p.block ? 'Blocked' : p.finish ? 'Goal' :
      !p.qualified ? p.tick < 60 ? 'Move or Flip' : 'Sat out' : p.deliveries % 3 === 2 ? 'Press next' : 'Flip')
    return p.cleared + '/8 · ' + (p.finish ? (p.finish / 60).toFixed(1) + ' s' : 'Tilt')
  }
  return shared ? 'P1 ' + status(0) + ' · P2 ' + status(1) : status(i)
}
