import { random as seeded } from '../voyage.js'

export const games = [
  {
    id: 'cache', title: 'Glint Garden', goal: 'Remember the glints, then dig where they hid!',
    rule: 'Each of the three glowing pads hides a glint. Dig nearby after the lights fade for one point each. Everyone can dig the same pads. Watch for a second set.',
    action: 'Dig', control: 'move', lane: false, color: 0x53c6a5, unit: 'glints',
    targets: [12, 11, 10, 10, 13, 15, 18, 20]
  },
  {
    id: 'tracker', title: 'Beacon Drift', goal: 'Follow the marked drone when its light goes out!',
    rule: 'Stay close to the drone as it crosses paths with the others. Dash to catch up. Earn one point each time you are in its ring when it lights up again.',
    action: 'Dash', control: 'move', lane: false, color: 0x739aff, unit: 'finds',
    targets: [6, 5, 5, 5, 6, 7, 8, 9]
  },
  {
    id: 'census', title: 'Nova Count', goal: 'Count the gold stars. Lower or higher?',
    rule: 'Compare the number of gold stars with the number shown. Pick Lower or Higher once per group. Each correct answer earns one point.',
    primary: 'Lower', secondary: 'Higher', action: 'Lower', control: 'choice',
    lane: true, color: 0x858aef, unit: 'answers', targets: [10, 10, 10, 10, 13, 15, 18, 20]
  },
  {
    id: 'decoder', title: 'Signal Bloom', goal: 'Read the arrow as the signal clears!',
    rule: 'Pick Up or Down once per arrow. Correct answers score two points early or one as the signal clears. Answer early to help reach the team target.',
    primary: 'Up', secondary: 'Down', action: 'Up', control: 'choice',
    lane: true, color: 0x48bdce, unit: 'points', targets: [19, 21, 23, 25, 31, 37, 43, 49]
  }
]

const waves = { cache: 2, tracker: 3, census: 4, decoder: 5 }
const show = { cache: 1.5, tracker: 1, census: 0, decoder: 0 }
const turn = 2 * Math.PI
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const ring = (i, count, r) => ({ x: r * Math.sin(turn * i / count), z: -r * Math.cos(turn * i / count) })

function shuffle(s, random, size) {
  const list = Array.from({ length: size }, (_, i) => i)
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export function setup(s, random = seeded) {
  const n = s.players.length
  s.players.forEach((p, seat) => {
    if (show[s.id]) {
      Object.assign(p, ring(seat + .5, n, 1.45))
      p.angle = Math.atan2(p.x, p.z)
    } else {
      p.x = (seat - (n - 1) / 2) * Math.min(2, 8 / Math.max(1, n - 1))
      p.z = 3.45
      p.angle = 0
    }
    // Stagger memory lapses so every bot has at least one good wave.
    if (seat >= s.humans) {
      if (s.id !== 'cache') p.lapses = shuffle(s, random, waves[s.id]).slice(0, 1 + Number(random(s) < .55))
      // Keep a space in the middle of the drone's ring for the human pilot.
      if (s.id === 'tracker') p.offset = ring(seat - s.humans, n - s.humans, 1)
    }
  })
  startWave(s, random, 0)
}

function startWave(s, random, wave) {
  const previous = s.event
  const e = s.event = { wave, progress: 0, timeLeft: 1, phase: show[s.id] ? 'show' : 'play' }
  if (s.id === 'cache') {
    e.radius = 1.35
    e.pads = Array.from({ length: 8 }, (_, i) => ring(i, 8, 3.65))
    const pads = shuffle(s, random, 8)
    e.glints = pads.slice(0, 3)
    if (wave && e.glints.every(i => previous.glints.includes(i))) e.glints[2] = pads[3]
    for (const p of s.players) {
      p.found = []
      p.dug = []
    }
  } else if (s.id === 'tracker') {
    e.radius = 1.7
    e.target = Math.floor(random(s) * 4)
    e.rotation = random(s) * turn
    e.column = random(s) < .5 ? 1 : -1
    e.orbs = Array.from({ length: 4 }, () => ({}))
    drift(e, 0)
  } else {
    for (const p of s.players) {
      p.choice = -1
      p.value = 0
    }
    e.points = 1
    e.answer = wave && previous.streak === 2 ? 1 - previous.answer : Number(random(s) >= .5)
    e.streak = wave && previous.answer === e.answer ? previous.streak + 1 : 1
    if (s.id === 'census') {
      e.threshold = 4 + Math.floor(random(s) * 3)
      e.count = e.threshold + (e.answer ? 1 : -1) * (1 + Math.floor(random(s) * 2))
      e.items = shuffle(s, random, 10).map(i => ({ star: i < e.count, z: -1.5 }))
      floatItems(e, 0)
    } else {
      e.order = shuffle(s, random, 25)
      // Reveal a lit barb before the double-point window closes.
      const barb = (e.answer ? 16 : 6) + (random(s) < .5 ? 2 : 0)
      const index = e.order.indexOf(barb)
      if (index > 10) [e.order[10], e.order[index]] = [barb, e.order[10]]
      e.cells = Array(25).fill(-1)
      decode(e, 0)
    }
  }
  for (const p of s.players.slice(s.humans)) {
    const lapse = s.id === 'cache' ? random(s) < .5 : p.lapses.includes(wave)
    if (s.id === 'cache') {
      const order = shuffle(s, random, 8)
      const decoy = order.find(i => !e.glints.includes(i))
      p.path = order.filter(i => e.glints.includes(i)).slice(0, lapse ? 1 : 2)
      p.path.splice(1, 0, decoy)
      p.wait = .2 + random(s) * .5
    } else if (s.id === 'tracker') {
      p.target = lapse ? (e.target + 1 + Math.floor(random(s) * 3)) % 4 : e.target
      p.wait = .25 + random(s) * .6
    } else {
      p.target = lapse ? 1 - e.answer : e.answer
      p.wait = s.id === 'census' ? 1.2 + random(s) * 1.4 : .75 + random(s) * 1.3
    }
  }
}

// Each pair crosses on shallow opposing arcs. One column then trades
// places while the other circles back. Leave time to catch the last drift.
function drift(e, t) {
  const first = Math.min(1, t / 1.32)
  const second = Math.min(1, Math.max(0, t / 1.32 - 1))
  const sin = Math.sin(e.rotation), cos = Math.cos(e.rotation)
  e.orbs.forEach((orb, i) => {
    const side = i % 2 ? 1 : -1, row = i < 2 ? 1 : -1
    const arc = Math.sin(Math.PI * second)
    const x = side * 2.68 * (1 - 2 * first) + row * .8 * arc
    const z = row * 2.68 + side * .8 * Math.sin(Math.PI * first)
      - row * (-side === e.column ? 5.36 * second : 1.2 * arc)
    orb.x = x * cos - z * sin
    orb.z = x * sin + z * cos
  })
}

function floatItems(e, t) {
  e.items.forEach((item, i) => {
    item.x = (i % 5 - 2) * 2 + .2 * Math.sin(t * 3 + i * 2)
    item.y = (i < 5 ? 3.4 : 1.6) + .12 * Math.cos(t * 4 + i)
  })
}

const arrow = '00100' + '01110' + '11111' + '00100' + '00100'
function decode(e, t) {
  e.points = t < 1.4 ? 2 : 1
  const visible = Math.min(25, 4 + Math.floor(t * 12))
  for (let i = 0; i < visible; i++) {
    const cell = e.order[i]
    e.cells[cell] = Number(arrow[e.answer ? 24 - cell : cell])
  }
}

function feedback(p, points) {
  p.score += points
  p.shield = points ? .4 : 0
  p.stun = points ? 0 : .28
}

function dig(e, p) {
  const index = e.pads.findIndex(pad => distance(p, pad) <= e.radius)
  if (index < 0 || p.dug.includes(index)) return
  p.dug.push(index)
  const hit = e.glints.includes(index)
  if (hit) p.found.push(index)
  p.cooldown = hit ? .24 : .65
  feedback(p, Number(hit))
}

function walk(p, input, dt, dashable) {
  const x = input.x || 0, z = input.z || 0
  const length = Math.hypot(x, z)
  if (length > .01) p.angle = Math.atan2(x, z)
  if (dashable && input.action && !p.cooldown) {
    p.dash = .16
    p.cooldown = .85
  }
  const pace = 5.2 / Math.max(1, length)
  p.vx = p.dash ? 11 * Math.sin(p.angle) : x * pace
  p.vz = p.dash ? 11 * Math.cos(p.angle) : z * pace
  p.x += p.vx * dt
  p.z += p.vz * dt
  const scale = Math.max(1, Math.hypot(p.x, p.z) / 5.5)
  p.x /= scale
  p.z /= scale
}

function bot(s, p, t) {
  const e = s.event
  if (t < p.wait || e.phase === 'reveal') return {}
  if (!show[s.id]) return { action: !p.target, alt: !!p.target }
  const cache = s.id === 'cache'
  const goal = cache ? e.pads[p.path[p.dug.length]] : {
    x: e.orbs[p.target].x + p.offset.x, z: e.orbs[p.target].z + p.offset.z
  }
  if (!goal) return {}
  const d = distance(p, goal)
  const speed = .82 / Math.max(.55, d)
  return {
    x: (goal.x - p.x) * speed, z: (goal.z - p.z) * speed,
    action: cache ? d < .86 : d > 3
  }
}

export function step(s, inputs, dt, random = seeded) {
  const duration = 14 / waves[s.id]
  const elapsed = 14 - s.remaining + 1e-8
  const wave = Math.min(waves[s.id] - 1, Math.floor(elapsed / duration))
  const changed = wave !== s.event.wave
  if (changed) startWave(s, random, wave)
  const e = s.event
  const t = elapsed - duration * wave
  e.timeLeft = Math.max(0, 1 - t / (duration - .55))
  const reveal = e.timeLeft === 0
  const resolve = reveal && e.phase !== 'reveal'
  e.progress = Math.min(1, t / duration)
  e.phase = reveal ? 'reveal' : t < show[s.id] ? 'show' : 'play'
  if (s.id === 'tracker') drift(e, Math.max(0, t - show.tracker))
  if (s.id === 'census') floatItems(e, t)
  if (s.id === 'decoder') decode(e, t)
  s.players.forEach((p, seat) => {
    for (const key of ['cooldown', 'dash', 'stun', 'shield']) p[key] = Math.max(0, p[key] - dt)
    const input = seat < s.humans ? inputs[seat] || {} : bot(s, p, t)
    if (show[s.id]) {
      if (resolve && s.id === 'tracker') feedback(p, Number(distance(p, e.orbs[e.target]) <= e.radius))
      if (reveal) {
        p.vx = p.vz = p.dash = 0
        return
      }
      walk(p, input, dt, s.id === 'tracker')
      if (s.id === 'cache' && e.phase === 'play' && input.action && !p.cooldown) dig(e, p)
    } else {
      // Score all votes together so public scores cannot give away the answer.
      if (resolve) feedback(p, p.choice === e.answer ? p.value : 0)
      // An input collected before this tick still belongs to the previous question.
      if (changed || reveal || p.choice !== -1 || !!input.action === !!input.alt) return
      p.choice = Number(!!input.alt)
      p.value = e.points
    }
  })
}

export function cue(s, seat, shared) {
  const e = s.event, p = s.players[seat]
  if (s.id === 'cache') {
    if (e.phase === 'show') return 'Remember 3 glints'
    if (e.phase === 'reveal') return 'Glints revealed!'
    if (shared) return 'Dig where they glowed'
    return p.found.length === 3 ? 'All 3 found!' : 'Dig · ' + p.found.length + '/3 found'
  }
  if (s.id === 'tracker') {
    if (e.phase === 'show') return 'Watch the beacon'
    return e.phase === 'reveal' ? 'Beacon revealed!' : 'Follow the drone'
  }
  const census = s.id === 'census'
  const labels = census ? ['Lower', 'Higher'] : ['Up', 'Down']
  if (e.phase === 'reveal') return (census ? e.count + ' stars · ' : 'Arrow · ') + labels[e.answer]
  if (!shared && p.choice !== -1) return labels[p.choice] + ' locked'
  if (census) return 'Stars vs ' + e.threshold + '?'
  return 'Up or down? · ' + (e.points === 2 ? '2 points' : '1 point')
}
