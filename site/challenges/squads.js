import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'snail', title: 'Sail Snails', goal: 'Race your snail across five bends!',
    rule: 'Driver, steer on every bend. Flick and release for center. Sailor, tap Trim in the band. Finish with at least one good trim on the stripe. Helpers get 7 for first or 6 for finishing.',
    control: 'move', horizontal: true, action: 'Trim', unit: 'points', lane: false,
    color: 0x299998, targets: [16, 16, 16, 16, 20, 24, 28, 32]
  },
  {
    id: 'ember', title: 'Ember Ambulance', goal: 'Bring a live spark home!',
    rule: 'Steer at each crossing. Carrier, dodge the vent. Escort, face the hail and tap Shield once. Each hit costs one ember. Deliver two for 6 points each or one for 4. An empty furnace only rehearses.',
    control: 'move', horizontal: true, action: 'Shield', unit: 'points', lane: false,
    color: 0xd2512f, targets: [14, 14, 12, 12, 15, 18, 21, 24]
  },
  {
    id: 'lung', title: 'Foam Lung', goal: 'Keep one bubble alive!',
    rule: 'Inlet taps In. Exhaust taps Out. Tap as soon as your valve lights, once per squeeze. A mistake bursts the bubble and freezes your score. Helpers get 1 per seal or 6 for all five.',
    control: 'choice', action: 'In', primary: 'In', secondary: 'Out', unit: 'points', lane: false,
    color: 0x377dcd, targets: [13, 13, 10, 10, 13, 15, 18, 20]
  },
  {
    id: 'copper', title: 'Copper Comets', goal: 'Pass and shoot for the first goal!',
    rule: 'Feeder, aim and Pass. Striker, steer to catch. Release or turn, then Shoot up to one lane away. Flick and release for center. Guard, steer to block. Helpers get 5 for first, 4 for later or 1 per feed.',
    control: 'move', horizontal: true, action: 'Pass', unit: 'points', lane: false,
    color: 0xb25b35, targets: [11, 11, 10, 14, 19, 21, 25, 28]
  }
]

const eps = 1e-8
const side = n => n < .5 ? -1 : 1
const lane = n => Math.floor(n * 3) - 1
const clamp = n => Math.max(-1, Math.min(1, n))
const teamFor = (s, seat) => s.event.teams[s.players[seat].crew]
const jobs = { snail: ['driver', 'sail'], ember: ['carrier', 'escort'], lung: ['in', 'out'], copper: ['striker', 'feeder'] }

export function role(s, seat) {
  const t = teamFor(s, seat)
  if (seat === t.seats[0]) return jobs[s.id][0]
  if (s.id === 'copper' && t.phase !== 'pass') return seat === t.next ? 'guard' : 'next'
  return seat === t.owner ? jobs[s.id][1] : 'next'
}

export function controlsFor(s, seat) {
  const job = role(s, seat)
  if (job === 'next') return { control: 'watch', action: '' }
  if (job === 'sail') return { control: 'tap', action: 'Trim' }
  if (job === 'escort') return { control: 'move', action: 'Shield' }
  if (job === 'feeder') return { control: 'move', action: 'Pass' }
  if (job === 'striker' && teamFor(s, seat).phase !== 'pass') return { control: 'move', action: 'Shoot' }
  if (s.id === 'lung') return { control: 'choice', action: 'In' }
  return { control: 'steer', action: '' }
}

function rotation(t) {
  t.owner = t.seats[1 + t.wave % (t.seats.length - 1)]
  t.next = t.seats[1 + (t.wave + 1) % (t.seats.length - 1)]
}

// Practice only. Keep avatars, input devices and bot plans on their original
// seats. Both control hints and bots read the assignment from the team.
export function swapJobs(s) {
  if (s.practice && s.humans === 1 && s.phase === 'ready' && jobs[s.id]) {
    const t = s.event.teams[0]
    t.seats.reverse()
    rotation(t)
  }
  return s
}

function credit(s, t, points, helpers = []) {
  for (const seat of helpers) s.players[seat].helped = true
  t.score = points
  for (const seat of t.seats) {
    const p = s.players[seat]
    if (!p.helped) continue
    if (p.score < points) p.shield = .35
    p.score = points
  }
}

function startWave(s, t) {
  const course = s.event.private.course[t.wave]
  rotation(t)
  t.age = 0
  if (s.id === 'snail') Object.assign(t, course, { phase: 'trim', moved: false, lane: 0, trim: '' })
  if (s.id === 'ember') Object.assign(t, course, { phase: 'cross', lane: 0, plate: 0, locked: false })
  if (s.id === 'lung') Object.assign(t, {
    phase: 'seal', first: course, upcoming: s.event.private.course[t.wave + 1] ?? null, in: '', out: '',
    opened: null, closed: null
  })
  if (s.id === 'copper') Object.assign(t, {
    phase: 'pass', feeder: 0, receiver: 0, moved: false, passed: false, puck: null,
    aim: null, fired: false, shot: null, guard: null, result: ''
  })
}

export function setup(s, random = seeded) {
  const count = Math.floor(s.players.length / 2)
  const course = [], bots = s.players.map(() => null)
  const e = s.event = { time: 0, teams: [], first: null, private: { course, bots, held: [] } }
  s.radius = 5.45
  for (let i = 0; i < 5; i++) {
    if (s.id === 'snail') course.push({ groove: lane(random(s)), band: .4 + .25 * random(s) })
    if (s.id === 'ember') course.push({ vent: side(random(s)), hail: side(random(s)) })
    if (s.id === 'lung') course.push(random(s) < .5 ? 'in' : 'out')
  }
  for (let i = 0; i < count; i++) {
    const seats = [2 * i, 2 * i + 1]
    if (i === count - 1 && s.players.length % 2) seats.push(2 * i + 2)
    const t = { seats, score: 0, wave: 0, start: 0, x: count === 3 && i === 2 ? 0 : i % 2 ? 2.65 : -2.65,
      z: count === 2 ? 0 : i < 2 ? -2.65 : 2.65 }
    e.teams.push(t)
    for (const seat of seats) {
      Object.assign(s.players[seat], {
        crew: i, helped: false, score: 0, x: t.x, z: t.z, y: 0, vx: 0, vz: 0,
        angle: 0, cooldown: 0, shield: 0, stun: 0
      })
      if (seat < s.humans) continue
      // Only delays, preferences and mistakes are drawn in advance. A bot
      // chooses a direction from the same public cue its teammate can see.
      bots[seat] = Array.from({ length: 5 }, () => ({
        delay: .26 + .23 * random(s), aim: random(s), slip: random(s)
      }))
    }
    if (s.id === 'snail') Object.assign(t, { duration: 1.8, progress: 0, completed: 0, finish: null, tip: false })
    if (s.id === 'ember') t.embers = 2
    if (s.id === 'lung') Object.assign(t, { leak: false, sealed: 0 })
    if (s.id === 'copper') Object.assign(t, { defends: (i + count - 1) % count, rival: (i + 1) % count, feeds: 0, goal: null })
    startWave(s, t)
  }
}

// A deliberate center catch or block needs a flick and release. Holding an
// old direction into the next crossing never counts as fresh steering.
function steer(target, age, delay) {
  return age < delay ? 0 : target || (age < delay + .18 ? 1 : 0)
}

function bot(s, seat) {
  const t = teamFor(s, seat), job = role(s, seat)
  const plan = s.event.private.bots[seat][t.wave]
  const { delay, aim, slip } = plan
  const age = t.age
  if (job === 'driver') return { x: steer(slip < .16 ? lane(aim) : t.groove, age, delay) }
  if (job === 'sail') return { action: age >= t.band + (slip < .14 ? -.2 : delay) }
  if (job === 'carrier' || job === 'escort') {
    const escort = job === 'escort', target = escort ? t.hail : -t.vent
    const miss = slip < .14 && t.embers === 2 && t.wave > 0
    return { x: age >= delay ? miss ? -target : target : 0, action: escort && age >= delay + .32 }
  }
  if (job === 'in' || job === 'out') {
    const first = (job === t.first) !== (slip < .12 && t.wave >= 2)
    if (age >= (first ? .47 : 1.34) + delay) return job === 'in' ? { action: true } : { alt: true }
  }
  if (job === 'feeder') return { x: steer(lane(aim), age, delay), action: age >= delay + .3 }
  if (job === 'striker' && t.phase === 'pass') {
    if (plan.seen !== t.feeder) {
      plan.seen = t.feeder
      plan.react = age + delay
    }
    if (age >= plan.react) plan.lane = slip < .14 && t.wave ? lane(aim) : plan.seen
    return { x: steer(plan.lane ?? 0, age, .55 + delay) }
  }
  if (job === 'striker' && t.puck != null) {
    return { x: steer(clamp(t.puck + lane(aim)), age - 2.1, delay), action: age >= 2.85 + delay }
  }
  if (job === 'guard') {
    const receiving = s.event.teams[t.defends].puck
    if (receiving != null) return { x: steer(clamp(receiving + lane(aim)), age - 2.1, delay) }
  }
  return {}
}

function read(s, seat, input) {
  const x = Math.abs(input?.x || 0) >= .25 ? Math.sign(input.x) : 0
  const held = s.event.private.held
  // A quick flick can start and finish between two simulation ticks.
  // Ember's plate latches that side, while a lane control springs to center.
  const flick = !x && Math.abs(input?.flick) === 1
  const fresh = flick || x !== 0 && (input?.released || held[seat] !== x)
  held[seat] = x
  return { x: flick && s.id === 'ember' ? input.flick : x, fresh,
    action: !!input?.action, alt: !!input?.alt, observedAge: input?.observedAge }
}

// Judge taps against the prompt the guest actually saw. The host still
// closes each wave at its own deadline and rejects out-of-range reports.
function tapAge(t, input) {
  const a = input.observedAge
  if (a === undefined) return t.age
  return Number.isFinite(a) && a >= 0 && a <= t.age + eps && t.age - a <= .85 + eps ? a : -1
}

// Leave room for a pair of 350 ms trips plus one snapshot interval. The
// host still accepts a late press in the wider window if it arrives in time.
const transit = .75
export function trimOpen(t) {
  return t.phase === 'trim' && !t.trim && t.age >= t.band - eps &&
    t.age <= Math.min(t.band + 1, t.duration - transit) + eps
}

function snail(s, t, orders) {
  const e = s.event
  const [driver] = t.seats
  if (t.phase === 'trim') {
    const move = orders[driver]
    if (move.fresh) t.moved = true
    if (t.moved) t.lane = move.x
    if (!t.trim && orders[t.owner].action) {
      const age = tapAge(t, orders[t.owner])
      t.trim = age < t.band - eps ? 'early' : age > t.band + 1 + eps ? 'late' : 'good'
    }
  }
  // Every run except the last doubles as preparation for the next bend.
  if (t.start) t.progress = t.completed + Math.min(1, t.age / t.duration)
  if (t.age < t.duration - eps) return
  t.start = Math.round((t.start + t.duration) * 10) / 10
  if (t.completed < t.progress) {
    t.completed++
    t.progress = t.completed
  }
  if (t.phase === 'run') {
    t.phase = 'done'
    // An effective trim requires a correct steer too. Even the slowest
    // eligible run finishes on the horn (1.8 + 1.8 + 4 × 2.6 = 14).
    if (!t.seats.slice(1).some(i => s.players[i].helped)) return
    t.finish = t.start
    const band = Math.floor(t.finish / .4 + eps)
    e.first ??= band
    credit(s, t, band === e.first ? 7 : 6)
    return
  }
  const grip = t.moved && t.lane === t.groove
  const sail = t.trim === 'good'
  t.tip = sail && !grip
  t.duration = grip ? sail ? 1.8 : 2.2 : 2.6
  if (grip) credit(s, t, 0, sail ? [driver, t.owner] : [driver])
  if (t.wave < 4) {
    t.wave++
    startWave(s, t)
  } else t.phase = 'run'
  t.age = Math.max(0, e.time - t.start)
}

function ember(s, t, orders) {
  const [carrier] = t.seats
  const route = orders[carrier], escort = orders[t.owner]
  if (route.fresh) t.lane = route.x
  if (!t.locked && escort.fresh) t.plate = escort.x
  if (escort.action) t.locked = true
  if (t.age < 2.85 - eps) return
  t.phase = 'reveal'
  if (!t.embers) return
  const helpers = []
  if (t.lane === -t.vent) helpers.push(carrier)
  if (t.locked && t.plate === t.hail) helpers.push(t.owner)
  t.embers = Math.max(0, t.embers - (2 - helpers.length))
  credit(s, t, t.wave === 3 && t.embers ? 2 + 2 * t.embers : 0, helpers)
}

function valveWindow(t, job, age) {
  return job === t.first ? age >= .45 - eps && age <= 1.55 + eps : age >= 1.3 - eps && age <= 2.45 + eps
}

export function valveOpen(t, job) {
  if (t.phase !== 'seal' || t[job]) return false
  // Both pilots can follow the ring without waiting for a remote acknowledgement.
  return valveWindow(t, job, t.age) && t.age <= (job === t.first ? 1.15 : 2.45 - transit) + eps
}

function lung(s, t, orders) {
  for (const job of ['in', 'out']) {
    const press = orders[job === 'in' ? t.seats[0] : t.owner]
    if (t[job] || !(press.action || press.alt)) continue
    const correct = press.action !== press.alt && press.action === (job === 'in')
    const age = tapAge(t, press)
    t[job] = correct && valveWindow(t, job, age) ? 'good' : 'miss'
    if (job === t.first) t.opened = age
    else t.closed = age
    if (t[job] === 'miss') t.leak = true
  }
  // Resolve by the local presentation clocks. A delayed opening can
  // arrive second, but simultaneous presses are never a valid exchange.
  if (t.opened != null && t.closed != null && t.closed <= t.opened + eps) {
    t[t.first === 'in' ? 'out' : 'in'] = 'miss'
    t.leak = true
  }
  if (t.age < 2.45 - eps) return
  t.phase = 'reveal'
  t.in ||= 'miss'
  t.out ||= 'miss'
  if (t.in !== 'good' || t.out !== 'good') t.leak = true
  if (!t.leak) {
    t.sealed++
    credit(s, t, t.sealed === 5 ? 6 : t.sealed, [t.seats[0], t.owner])
  }
}

function copper(s, t, orders) {
  const striker = orders[t.seats[0]]
  if (t.phase === 'pass') {
    const feeder = orders[t.owner]
    if (!t.passed) {
      t.feeder = feeder.x
      t.passed = feeder.action
    }
    if (striker.fresh) t.moved = true
    if (t.moved) t.receiver = striker.x
    if (t.age < 2.1 - eps) return
    t.phase = 'shoot'
    if (t.passed && t.moved && t.receiver === t.feeder) {
      t.puck = t.receiver
      if (!t.puck) t.aim = 0
      t.feeds++
      credit(s, t, t.goal == null ? t.feeds : t.score, [t.seats[0], t.owner])
    }
    return
  }
  if (t.puck != null && !t.fired) {
    if (!striker.x || striker.fresh || t.aim != null) t.aim = t.puck + clamp(striker.x - t.puck)
    t.fired = striker.action
  }
  const guard = orders[t.next]
  if (guard.fresh || t.guard != null) t.guard = guard.x
}

function revealShots(s) {
  // Read only the final shutters, after every alley has moved this tick.
  const e = s.event
  for (const t of e.teams) {
    t.phase = 'reveal'
    const rival = e.teams[t.rival]
    if (!t.fired || t.aim == null) {
      t.result = 'miss'
      continue
    }
    t.shot = t.aim
    if (rival.guard === t.shot) {
      t.result = 'save'
      credit(s, rival, rival.score, [rival.next])
    } else {
      t.result = 'goal'
      t.goal ??= t.wave
      e.first ??= t.wave
      credit(s, t, t.goal === e.first ? 5 : 4)
    }
  }
}

const length = { ember: 3.3, lung: 2.6, copper: 4.5 }
const waves = { ember: 4, lung: 5, copper: 3 }

export function step(s, inputs, dt) {
  const e = s.event
  e.time = 14 - s.remaining
  for (const p of s.players) p.shield = Math.max(0, p.shield - dt)
  for (const t of e.teams) {
    if (t.phase !== 'done') t.age = e.time - t.start
  }
  const orders = s.players.map((p, i) => read(s, i, i < s.humans ? inputs[i] : bot(s, i)))
  for (const t of e.teams) {
    if (t.phase === 'done') continue
    if (s.id === 'snail') {
      snail(s, t, orders)
    } else if (t.phase !== 'reveal') {
      if (s.id === 'ember') ember(s, t, orders)
      if (s.id === 'lung') lung(s, t, orders)
      if (s.id === 'copper') copper(s, t, orders)
    } else if (t.age >= length[s.id] - eps) {
      if (t.wave + 1 === waves[s.id]) t.phase = 'done'
      else {
        t.start = ++t.wave * length[s.id]
        startWave(s, t)
      }
    }
  }
  const lead = e.teams[0]
  if (s.id === 'copper' && lead.phase === 'shoot' && lead.age >= 4.2 - eps) revealShots(s)
}

const direction = n => ['Left', 'Center', 'Right'][n + 1]
const mark = n => ['←', '•', '→'][n + 1]

function hint(s, t, seat, shared) {
  const job = role(s, seat)
  const dir = shared ? mark : direction
  if (job === 'next') return 'Watch P' + ((t.phase === 'shoot' ? t.next : t.owner) + 1)
  if (job === 'driver') {
    if (t.groove === 0 && !t.moved) return 'Flick'
    if (!t.groove) return t.lane ? 'Release' : 'Center'
    return (t.lane === t.groove ? 'Hold ' : 'Steer ') + dir(t.groove)
  }
  if (job === 'sail') {
    if (t.trim) return t.trim === 'good' ? 'Set' : 'Miss'
    if (trimOpen(t)) return 'Trim!'
    return t.age < t.band ? 'Wait' : 'Closing'
  }
  if (job === 'carrier') return 'Go ' + dir(-t.vent)
  if (job === 'escort') return t.locked ? t.plate === t.hail ? 'Blocked' : 'Miss' : 'Shield ' + dir(t.hail)
  if (job === 'in' || job === 'out') {
    if (t[job]) return t[job] === 'good' ? 'Set' : 'Miss'
    const name = job === 'in' ? 'In' : 'Out'
    if (valveOpen(t, job)) return name + '!'
    if (t.age > (job === t.first ? 1.15 : 2.45 - transit)) return 'Closing'
    return name + (job === t.first ? ' 1st' : ' 2nd')
  }
  if (job === 'feeder') return (t.passed ? 'Sent ' : 'Pass ') + dir(t.feeder)
  if (job === 'guard') return 'Guard T' + (t.defends + 1)
  if (t.phase === 'pass') {
    if (t.feeder === 0 && !t.moved) return 'Flick'
    return 'Catch ' + dir(t.feeder)
  }
  if (t.puck == null) return 'No puck'
  if (t.aim == null) return t.fired ? 'Miss' : 'Release'
  return t.fired ? 'Shot!' : 'Shoot ' + dir(t.aim)
}

export function cue(s, seat, shared) {
  const t = teamFor(s, seat)
  if (s.id === 'snail') {
    if (t.phase === 'run') return 'Final bend!'
    if (t.phase === 'done') return t.finish == null ? 'Both jobs needed' : t.finish.toFixed(1) + ' s'
  }
  if (t.phase === 'reveal' || t.phase === 'done') {
    if (s.id === 'ember') return ['Spark out', '1 ember', '2 embers'][t.embers]
    if (s.id === 'lung') return (t.leak ? 'Burst · ' : 'Sealed · ') + t.sealed + '/5'
    if (s.id === 'copper') return t.result === 'goal' ? 'Goal!' : t.result === 'save' ? 'Blocked!' : 'No shot'
  }
  const show = i => hint(s, t, i, shared)
  return shared ? 'P1 ' + show(0) + ' · P2 ' + show(1) : show(seat)
}
