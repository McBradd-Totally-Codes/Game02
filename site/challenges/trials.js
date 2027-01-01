import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'inlay', title: 'River Inlay', goal: 'Trace the copper river from spring to bay!',
    rule: 'Follow 60 marks in order. Score 2 points for the center or 1 for the edge. Skips earn zero. Stray copper costs 1 point per mark spacing. Highest score after 13.2 seconds wins.',
    control: 'steer', action: '', unit: 'points', lane: false, color: 0xd77443,
    targets: [300, 255, 220, 200, 250, 300, 350, 400]
  },
  {
    id: 'caliper', title: 'Antenna Orchard', goal: 'Make your tree match the survey model!',
    rule: 'Slide each dish left, right, up or down. Tap Next to cycle dishes. Each dish earns 8 points minus 1 per stop off. Untouched trees score zero. Highest total after 13.2 seconds wins.',
    control: 'move', action: 'Next', unit: 'points', lane: false, color: 0x9abc57,
    targets: [91, 90, 84, 80, 100, 120, 140, 160]
  },
  {
    id: 'whisker', title: 'Whisker Watch', goal: 'Beat your rival to the right repair!',
    rule: 'After two warm-ups, wait for the bend. Choose Curl or Fan once within 1.5 seconds. Two early taps or a wrong choice lose the duel. First correct in each pair earns 5 points. Exact ties share.',
    control: 'choice', primary: 'Curl', secondary: 'Fan', action: 'Curl', unit: 'points', lane: false,
    color: 0xf0a256, targets: [10, 10, 10, 10, 10, 15, 15, 20]
  },
  {
    id: 'spritz', title: 'Spritz Shift', goal: 'Plug the new crack before anyone else!',
    rule: 'Aim at the jagged crack. Tap Spray once inside its rim within 1.6 seconds. An early spray or a miss loses that trial. First hit earns 1 point. Exact ties share. Win the most of five.',
    control: 'move', action: 'Spray', unit: 'points', lane: false, color: 0x49aecc,
    targets: [4, 4, 4, 4, 4, 4, 4, 4]
  }
]

const clamp = (x, low, high) => Math.max(low, Math.min(high, x))
const axis = v => Number.isFinite(v) ? clamp(v, -1, 1) : 0
const reached = (time, cutoff) => time + 1e-8 >= cutoff
const tick = seconds => Math.floor(seconds * 60 + 1e-8)
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const bendNames = ['Curl', 'Fan']
const transit = .8
const transitTicks = tick(transit)
const instrumentTime = 14 - transit
const instrumentTicks = tick(instrumentTime)
const sprayWindow = 1.6

// Three parallel runs and tangent semicircles, sampled by arc length.
// The starting spring is not itself scorable.
const radius = 1.25, bend = radius * Math.PI
const spacing = (6 + bend + 4.8 + bend + 6) / 60
export const nozzleSpeed = 6 * spacing
export const closeRadius = .29, centerRadius = .14
export const river = Array.from({ length: 61 }, (_, i) => {
  let d = i * spacing
  if (d <= 6) return { x: -3.6 + d, z: -2.5 }
  d -= 6
  if (d <= bend) return { x: 2.4 + radius * Math.sin(d / radius), z: -radius * (1 + Math.cos(d / radius)) }
  d -= bend
  if (d <= 4.8) return { x: 2.4 - d, z: 0 }
  d -= 4.8
  if (d <= bend) return { x: -2.4 - radius * Math.sin(d / radius), z: radius * (1 - Math.cos(d / radius)) }
  return { x: -2.4 + d - bend, z: 2.5 }
})

export function inChannel(x, z) {
  if (x >= -3.6 && x <= 2.4 && Math.abs(z + 2.5) <= closeRadius) return true
  if (x >= -2.4 && x <= 2.4 && Math.abs(z) <= closeRadius) return true
  if (x >= -2.4 && x <= 3.6 && Math.abs(z - 2.5) <= closeRadius) return true
  if (x >= 2.4 && Math.abs(Math.hypot(x - 2.4, z + radius) - radius) <= closeRadius) return true
  if (x <= -2.4 && Math.abs(Math.hypot(x + 2.4, z - radius) - radius) <= closeRadius) return true
  return Math.min(Math.hypot(x + 3.6, z + 2.5), Math.hypot(x - 3.6, z - 2.5)) <= closeRadius
}

// Two printable characters per trail vertex. Quantization is only for display.
const encode = (x, z) => String.fromCharCode(79 + Math.round(10 * x), 79 + Math.round(12 * z))
export function unpackTrace(p) {
  const line = []
  for (let i = 0; i < p.trace.length; i += 2) {
    line.push({ x: (p.trace.charCodeAt(i) - 79) / 10, z: (p.trace.charCodeAt(i + 1) - 79) / 12 })
  }
  line.push({ x: p.x, z: p.z })
  return line
}

function drawCopper(p, input, dt) {
  const x = axis(input.x), z = axis(input.z), magnitude = Math.hypot(x, z)
  if (magnitude < .08) return
  const speed = dt * nozzleSpeed / Math.max(1, magnitude)
  const dx = clamp(p.x + x * speed, -4.2, 4.2) - p.x
  const dz = clamp(p.z + z * speed, -3.15, 3.15) - p.z
  const length = Math.hypot(dx, dz)
  if (length < 1e-10) return

  // Sweep the entire stroke. A close pass can improve to centered until
  // the next sample is hit. Passing a later mark seals all previous gaps.
  for (let i = Math.max(0, p.next - 1); i < 60; i++) {
    const a = river[i + 1].x - p.x, b = river[i + 1].z - p.z
    if (Math.abs(a) > length + closeRadius || Math.abs(b) > length + closeRadius) continue
    const t = clamp((a * dx + b * dz) / (length * length), 0, 1)
    const miss = Math.hypot(a - dx * t, b - dz * t)
    if (miss > closeRadius + 1e-8) continue
    const quality = miss <= centerRadius + 1e-8 ? 2 : 1
    if (quality <= Number(p.quality[i])) continue
    p.earned += quality - Number(p.quality[i])
    p.quality = p.quality.slice(0, i) + quality + p.quality.slice(i + 1)
    p.next = i + 1
  }
  // Meter copper by distance instead of frames, carrying the fraction
  // across direction changes. Parked time neither earns nor costs points.
  const pieces = length * 24 / spacing
  for (let n = Math.floor(p.copper + 1e-8) + 1; n <= p.copper + pieces + 1e-8; n++) {
    const t = Math.min(1, (n - p.copper) / pieces)
    const px = p.x + dx * t, pz = p.z + dz * t
    if (!inChannel(px, pz)) p.waste++
    if (n % 12 === 0) p.trace += encode(px, pz)
  }
  p.copper = Math.round((p.copper + pieces) * 1e9) / 1e9
  p.stray = Math.floor(p.waste / 24)
  p.preview = Math.max(0, p.earned - p.stray)
  p.x += dx
  p.z += dz
}

const error = (dish, model) => Math.abs(dish[0] - model[0]) + Math.abs(dish[1] - model[1])
const stop = value => Math.abs(value) < .35 ? 0 : Math.sign(value)

// Each axis has its own initial stop and hold delay. Next disarms any
// direction still held on that axis until the pilot releases or reverses.
function dishStep(direction, previous, repeat, dt, next) {
  if (!direction || next) return [0, 0]
  if (direction !== previous) return [direction, .32]
  if (!repeat) return [0, 0]
  return repeat > dt + 1e-8 ? [0, repeat - dt] : [direction, .19]
}

function adjustTree(e, p, input, dt) {
  const x = stop(axis(input.x)), up = stop(-axis(input.z))
  const [horizontal, repeatX] = dishStep(x, p.dx, p.repeatX, dt, input.action)
  const [vertical, repeatUp] = dishStep(up, p.up, p.repeatUp, dt, input.action)
  p.dx = x
  p.up = up
  p.repeatX = repeatX
  p.repeatUp = repeatUp
  if (input.action) p.dish = (p.dish + 1) % 4
  if (!horizontal && !vertical) return
  const before = p.dishes[p.dish]
  const after = [clamp(before[0] + horizontal, 0, 4), clamp(before[1] + vertical, 0, 4)]
  if (!error(before, after)) return
  p.dishes[p.dish] = after
  p.preview = 32 - p.dishes.reduce((sum, dish, i) => sum + error(dish, e.model[i]), 0)
}

// Shared by the local instrument preview and the authoritative host.
export function advanceInstrument(id, e, p, input, dt) {
  if (id === 'inlay') drawCopper(p, input, dt)
  if (id === 'caliper') adjustTree(e, p, input, dt)
}

function instrumentBot(s, p, bot, random) {
  const e = s.event
  if (!reached(e.time, bot.wait)) return {}
  if (s.id === 'inlay') {
    if (p.next === 60 && distance(p, river[60]) < .07) return {}
    if (reached(e.time, bot.turn)) {
      bot.ahead = random(s) < .25 ? 4 : 1 + Math.floor(random(s) * 2)
      bot.turn = e.time + .42 + random(s) * .36
    }
    const dest = river[Math.min(60, p.next + bot.ahead)]
    const scale = bot.pace / Math.max(.07, distance(dest, p))
    return { x: (dest.x - p.x) * scale, z: (dest.z - p.z) * scale }
  }
  const errors = p.dishes.map((dish, j) => error(dish, e.model[j]))
  if (!Math.max(...errors)) return {}
  // A bot compares the two trees again after every adjustment or switch.
  bot.wait = e.time + .88 + random(s) * .72
  if (errors[p.dish] < Math.max(...errors)) return { action: true }
  const dish = p.dishes[p.dish], goal = e.model[p.dish]
  const sign = random(s) < .19 ? -1 : 1
  return { x: Math.sign(goal[0] - dish[0]) * sign, z: Math.sign(dish[1] - goal[1]) * sign }
}

// Keep a committed prefix and a maximum of 48 pending ticks. Late edges
// replace only the affected pilot's preview, never another player's state.
function replayInstrument(s, p, i, edges) {
  const e = s.event
  const log = e.private.logs[i] ??= { base: structuredClone(p), start: 0, stick: {}, seq: -1, changes: [] }
  const end = Math.min(instrumentTicks, tick(e.time))
  for (const edge of edges) {
    if (!Number.isSafeInteger(edge?.seq) || edge.seq <= log.seq || !Number.isFinite(edge.response)) continue
    const at = tick(edge.response)
    // A response at t affects step t + 1. Allow a full 48 steps after that.
    if (at < log.start || at >= end || tick(e.time) - (at + 1) > transitTicks) continue
    if (log.changes.some(change => change.seq === edge.seq)) continue
    log.changes.push({ at, seq: edge.seq, x: axis(edge.x), z: axis(edge.z), action: edge.action === true })
  }
  log.changes.sort((a, b) => a.at - b.at || a.seq - b.seq)
  function advance(state, from, to) {
    let stick = log.stick, seq = log.seq, cursor = 0
    for (let t = from; t < to; t++) {
      let action = false
      while (cursor < log.changes.length && log.changes[cursor].at === t) {
        const change = log.changes[cursor++]
        if (change.seq <= seq) continue
        seq = change.seq
        stick = { x: change.x, z: change.z }
        action ||= change.action
      }
      advanceInstrument(s.id, e, state, { ...stick, action }, 1 / 60)
    }
    return { stick, seq, cursor }
  }
  const commit = Math.max(0, tick(e.time) - transitTicks)
  if (commit > log.start) {
    const { stick, seq, cursor } = advance(log.base, log.start, commit)
    log.start = commit
    log.stick = stick
    log.seq = seq
    log.changes.splice(0, cursor)
  }
  Object.assign(p, log.base)
  if (p.dishes) p.dishes = p.dishes.slice()
  advance(p, log.start, end)
}

function instruments(s, inputs, dt, random) {
  const e = s.event
  const duration = Math.max(0, Math.min(dt, instrumentTime - (e.time - dt)))
  e.phase = reached(e.time, 14) ? 'reveal' : reached(e.time, instrumentTime) ? 'transit' : 'live'
  s.players.forEach((p, i) => {
    const input = inputs[i] || {}
    if (i < s.humans && (Array.isArray(input.edges) || e.private.logs[i])) {
      replayInstrument(s, p, i, Array.isArray(input.edges) ? input.edges : [])
    } else if (duration > 1e-8) {
      const move = i < s.humans ? input : instrumentBot(s, p, e.private.bots[i], random)
      advanceInstrument(s.id, e, p, move, duration)
    }
    if (e.phase === 'reveal') p.score = p.preview
  })
}

// Yaw/pitch in radians, with the diagonal stops reachable from two keys.
const origin = () => ({ x: 0, z: 0 })
export const spouts = [
  { x: -.7, z: -.7 }, { x: 0, z: -1 }, { x: .7, z: -.7 },
  { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 1, z: 0 }
]
export const rim = .23
export function advanceAim(aim, x, z, dt) {
  x = axis(x)
  z = axis(z)
  const length = Math.hypot(x, z)
  if (length < .15) return { ...aim }
  const dx = x / length - aim.x, dz = z / length - aim.z
  const fraction = Math.min(1, 2 * dt / Math.max(1e-8, Math.hypot(dx, dz)))
  return { x: aim.x + dx * fraction, z: aim.z + dz * fraction }
}

// Input is a bounded list of stick changes, never a client-declared hit.
// The spray samples the position at the start of the press tick.
export function replayAim(history, response) {
  if (!Array.isArray(history) || !Number.isFinite(response) || response < 0 || response > sprayWindow) return null
  const end = tick(response)
  if (history.length > end + 1) return null
  let aim = origin(), prev = -1, x = 0, z = 0
  for (const row of history) {
    if (!Array.isArray(row) || row.length !== 3) return null
    const [at, u, v] = row
    if (!Number.isInteger(at) || at <= prev || at > end || axis(u) !== u || axis(v) !== v) return null
    aim = advanceAim(aim, x, z, (at - Math.max(prev, 0)) / 60)
    prev = at
    x = u
    z = v
  }
  return advanceAim(aim, x, z, (end - Math.max(prev, 0)) / 60)
}

function resetContest(e, competitors) {
  e.phase = 'cold'
  e.token = null
  e.private.results = competitors.map(() => ({ claim: -2, tick: -1, choice: -1, seq: -1 }))
  for (const p of competitors) {
    Object.assign(p, { warning: false, locked: false, claim: -2, tick: -1, choice: -1, won: false })
    if (e.crack !== undefined) p.aim = origin()
  }
}

function beginContest(s, competitors, random) {
  const e = s.event
  e.phase = 'live'
  e.age = 0
  // The public attempt token is independent of the private seeded choices.
  e.token = e.wave + '-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36)
  if (s.id === 'whisker') e.bend = Math.floor(2 * random(s))
  else {
    const previous = e.crack
    const index = Math.floor(random(s) * (previous < 0 ? 6 : 5))
    e.crack = previous < 0 || index < previous ? index : index + 1
  }
  e.private.bots = competitors.map((_, i) => i < s.humans ? null : {
    wait: Math.floor(14 + random(s) * 27), mistake: random(s) < .16
  })
}

function contestBot(s, i, p) {
  const e = s.event
  if (e.phase !== 'live') return {}
  const bot = e.private.bots[i]
  const elapsed = tick(e.age)
  if (elapsed < bot.wait) return {}
  if (s.id === 'whisker') {
    const fan = bot.mistake ? e.bend === 0 : e.bend === 1
    return { action: !fan, alt: fan, token: e.token, response: elapsed / 60 }
  }
  const target = spouts[e.crack]
  const action = distance(p.aim, target) <= (bot.mistake ? .35 : .15)
  return { ...target, action, token: e.token, response: elapsed / 60 }
}

function readContest(s, p, i, input, duration) {
  const e = s.event, duel = s.id === 'whisker', result = e.private.results[i]
  if (p.locked || (input.wave != null && input.wave !== e.wave)) return
  if (!input.action && !(duel && input.alt)) return
  const phase = input.observedPhase ?? e.phase
  if (phase === 'warmup' || phase === 'reveal') return
  if (input.seq != null && (!Number.isSafeInteger(input.seq) || input.seq <= result.seq)) return
  if (phase === 'cold') {
    if (input.token != null || (e.token && e.age > transit + 1 / 60)) return
    if (input.seq != null) result.seq = input.seq
    p.stun = .35
    if (duel && !p.warning) {
      p.warning = true
      return
    }
    result.claim = -1
    p.locked = true
    return
  }
  const r = input.response
  if (!e.token || input.token !== e.token || !['live', 'transit'].includes(phase)) return
  if (!Number.isFinite(r) || r < 0 || tick(r) >= tick(duration)) return
  if (!reached(e.age + 1 / 60, r) || !reached(r + transit + 1 / 60, e.age)) return
  let valid
  if (duel) {
    result.choice = input.action && input.alt ? -1 : Number(!!input.alt)
    valid = result.choice === e.bend
  } else {
    // A delayed spray uses the aim the pilot saw at the press. Bots and
    // direct fixed-step controls have no local clock to replay.
    const aim = input.history !== undefined ? replayAim(input.history, r) :
      i >= s.humans || input.observedPhase == null ? p.aim : null
    if (!aim) return
    p.aim = aim
    valid = distance(aim, spouts[e.crack]) <= rim + 1e-8
  }
  result.tick = tick(r)
  result.claim = valid ? result.tick : -1
  p.locked = true
}

function settleContest(s, competitors) {
  const e = s.event, duel = s.id === 'whisker'
  e.phase = 'reveal'
  competitors.forEach((p, i) => {
    const result = e.private.results[i]
    p.claim = result.claim === -2 ? -1 : result.claim
    p.tick = result.tick
    p.choice = result.choice
    p.locked = true
  })
  const size = duel ? 2 : competitors.length
  for (let j = 0; j < competitors.length; j += size) {
    const group = competitors.slice(j, j + size)
    const first = Math.min(...group.map(p => p.claim >= 0 ? p.claim : Infinity))
    for (const p of group) {
      if (p.claim !== first) continue
      p.won = true
      p.shield = .4
      if (p !== e.rival) p.score += duel ? 5 : 1
    }
  }
}

function contest(s, inputs, dt, random) {
  const e = s.event, duel = s.id === 'whisker'
  const competitors = e.rival ? [...s.players, e.rival] : s.players
  if (e.phase === 'warmup') {
    e.age = e.time % 2.5
    e.bend = e.age < 1.15 ? -1 : Number(e.time >= 2.5)
    if (!reached(e.time, 5)) return
    e.wave = 0
    e.bend = -1
    resetContest(e, competitors)
  }
  const duration = duel ? 1.5 : sprayWindow
  const onset = duel ? e.private.onset : 1 + 2.6 * e.wave
  if (e.phase === 'cold' && reached(e.time, onset)) beginContest(s, competitors, random)
  const start = duel ? 5 : 0
  e.age = Math.max(0, e.time - (e.phase === 'cold' ? start : onset))
  if (e.phase === 'reveal') {
    if (duel || e.wave >= 4 || !reached(e.age, 2.6)) return
    e.wave++
    resetContest(e, competitors)
    beginContest(s, competitors, random)
    return
  }
  if (e.phase === 'live' && reached(e.age, duration)) e.phase = 'transit'
  competitors.forEach((p, i) => {
    if (p.locked) return
    const input = i < s.humans ? inputs[i] || {} : contestBot(s, i, p)
    readContest(s, p, i, input, duration)
    if (!duel && !p.locked && e.phase === 'live') p.aim = advanceAim(p.aim, input.x, input.z, dt)
  })
  if (e.phase === 'transit' && reached(e.age, duration + transit)) settleContest(s, competitors)
}

export function setup(s, random = seeded) {
  const e = s.event = { time: 0, age: 0, wave: 0, phase: 'live', private: {} }
  s.radius = 5.5
  for (const p of s.players) {
    Object.assign(p, { score: 0, x: 0, z: 0, y: 0, vx: 0, vz: 0, angle: 0, shield: 0, stun: 0, cooldown: 0, out: 0 })
  }
  if (s.id === 'inlay' || s.id === 'caliper') {
    e.private.logs = []
    // Rotate slow, medium and quick tracers so a solo pilot never faces
    // three fast opponents or receives three unusually easy ones.
    const first = s.id === 'inlay' ? Math.floor(3 * random(s)) : 0
    e.private.bots = s.players.map((_, i) => ({
      wait: .32 + .38 * random(s), turn: 0, pace: .56 + .05 * ((first + i) % 3) + .06 * random(s)
    }))
    if (s.id === 'inlay') {
      for (const p of s.players) Object.assign(p, {
        ...river[0], trace: encode(river[0].x, river[0].z), quality: '0'.repeat(60),
        next: 0, copper: 0, waste: 0, stray: 0, earned: 0, preview: 0
      })
    } else {
      const pick = () => Math.floor(5 * random(s))
      e.model = Array.from({ length: 4 }, () => [pick(), pick()])
      // Pick a comparable amount of work on every branch, even for a
      // model at the center or the corner of its five-by-five grid.
      const initial = e.model.map(model => {
        const options = []
        for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
          const stops = error([x, y], model)
          if (stops === 3 || stops === 4) options.push([x, y])
        }
        return options[Math.floor(random(s) * options.length)]
      })
      for (const p of s.players) Object.assign(p, {
        dishes: structuredClone(initial), dish: 0, repeatX: 0, repeatUp: 0, dx: 0, up: 0, preview: 0
      })
    }
  } else if (s.id === 'whisker') {
    e.private.onset = (420 + Math.floor(random(s) * 211)) / 60
    if (s.players.length % 2) e.rival = {}
    resetContest(e, e.rival ? [...s.players, e.rival] : s.players)
    e.phase = 'warmup'
    e.wave = -1
    e.bend = -1
  } else if (s.id === 'spritz') {
    e.crack = -1
    resetContest(e, s.players)
  }
}

export function step(s, inputs, dt, random = seeded) {
  const e = s.event
  e.time = e.age = 14 - s.remaining
  for (const p of s.players) {
    p.shield = Math.max(0, p.shield - dt)
    p.stun = Math.max(0, p.stun - dt)
  }
  if (s.id === 'inlay' || s.id === 'caliper') instruments(s, inputs, dt, random)
  else contest(s, inputs, dt, random)
}

export function cue(s, seat, shared) {
  const e = s.event
  const status = fn => shared ? 'P1 ' + fn(s.players[0]) + ' · P2 ' + fn(s.players[1]) : fn(s.players[seat])
  if (s.id === 'inlay') return status(p => p.preview + '/120' + (inChannel(p.x, p.z) ? '' : ' · Stray'))
  if (s.id === 'caliper') {
    return status(p => (e.phase === 'live' ? 'Dish ' + (p.dish + 1) + ' · ' : '') + p.preview + '/32')
  }
  if (e.phase === 'warmup') return 'Warm-up · ' + (bendNames[e.bend] || 'Watch')
  const duel = s.id === 'whisker'
  return status(p => {
    if (e.phase === 'reveal') {
      if (p.won) return duel ? '+5' : '+1'
      return p.claim < 0 ? 'Miss' : 'Later'
    }
    if (e.phase === 'cold') {
      if (p.locked) return duel ? 'Out' : 'Miss'
      if (p.warning) return 'Warning!'
      return duel ? 'Live · Wait' : 'Wait'
    }
    if (p.locked) return 'Locked'
    if (e.phase === 'transit') return 'Checking'
    if (duel) return bendNames[e.bend]
    return distance(p.aim, spouts[e.crack]) <= rim ? 'Spray!' : 'Aim'
  })
}
