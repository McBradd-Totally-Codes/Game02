import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'seedling', title: 'Seed Caravan', goal: 'Bring the seedling home!',
    rule: 'Weave through the gaps. Tap Free beside a stuck pilot within 2.4 seconds. Crawl toward help if caught. Get yourself and the gardener home between 8 and 13.5 seconds for 5 each.',
    jobs: ['Gardener', 'Guide'], control: 'move', action: 'Free', unit: 'points', lane: false,
    color: 0x36a066, targets: [15, 15, 10, 10, 15, 15, 20, 20]
  },
  {
    id: 'relayreef', title: 'Relay Reef', goal: 'Get the gauge to the pump!',
    rule: 'Meet at the rock tips. Aim at a pilot and tap Pass. Stay near the landing to catch or pick up a miss. Dodge the rush or lure it toward the walkway. Deliver for 5 per helper. Theft loses all.',
    jobs: ['Carrier', 'Receiver'], control: 'move', action: 'Pass', unit: 'points', lane: false,
    color: 0x268bb0, targets: [20, 20, 20, 20, 20, 20, 20, 20]
  },
  {
    id: 'mothrun', title: 'Moth Roundup', goal: 'Trap the moth between two pilots!',
    rule: 'Take opposite routes around the hulls. Cover the escape fan, then pinch the moth. Touch it while a partner is within two body lengths on the opposite side. Each crew earns 5 per helper for a catch.',
    jobs: ['Left', 'Right'], control: 'steer', action: '', unit: 'points', lane: false,
    color: 0x9671cf, targets: [10, 10, 10, 10, 10, 10, 10, 10]
  },
  {
    id: 'chorus', title: 'Pearl Chorus', goal: 'Lift together under the richest shoal!',
    rule: 'Tap Lift once per tide. Each cylinder rises for 0.6 seconds. When all overlap, catch the pearls in the band once. Smooth pearls count 1 and ribbed ones 2. Everyone shares the total over five tides.',
    jobs: ['First', 'Second'], control: 'tap', action: 'Lift', unit: 'pearls', lane: false,
    color: 0x276dc3, targets: [24, 24, 20, 20, 25, 30, 35, 40]
  }
]

export const seed = { x: 5, z: 2, home: 4.5, open: 480, close: 810, hit: .54, reach: 1.3, bind: 144, gap: .9, thorn: .12, gate: 4.32 }
export const reef = { half: .9, z: 2, path: 1.55, width: .3, pump: .55, reach: 1.74, catch: .86, pickup: .44, hit: .43, air: 48, height: 1.4, angle: .95 }
export const moth = { x: 3.2, z: 2.1, touch: .65, block: 1.3, fan: Math.PI / 3 }
export const pearl = { band: 5, live: 114, duration: 36 }

const hz = 60, horn = 840
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const heading = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const forward = (a, angle, d) => ({ x: a.x + d * Math.sin(angle), z: a.z + d * Math.cos(angle) })
const go = (p, x, z) => distance(p, { x, z }) < .045 ? {} : { x: (x - p.x) * 10, z: (z - p.z) * 10 }

function move(p, input, speed, confine) {
  const x = Number.isFinite(input.x) ? input.x : 0, z = Number.isFinite(input.z) ? input.z : 0
  const step = speed / hz / Math.max(1, Math.hypot(x, z))
  if (Math.hypot(x, z) > .08) p.angle = Math.atan2(x, z)
  const next = confine({ x: p.x + step * x, z: p.z + step * z })
  const dx = next.x - p.x, dz = next.z - p.z
  p.vx = dx * hz
  p.vz = dz * hz
  p.travel += Math.hypot(dx, dz)
  Object.assign(p, next)
}

export function role(s, i) {
  const p = s.players[i]
  if (s.id === 'seedling') return i === s.event.gardener ? 'gardener' : 'guide'
  if (s.id === 'relayreef') return i === s.event.carrier ? 'carrier' : 'receiver'
  if (s.id === 'mothrun') return ['left', 'right', 'center'][p.flank]
  return ['first', 'second'][p.slot] || 'pump'
}

export function controlsFor(s, i) {
  const e = s.event, p = s.players[i]
  if (e.phase === 'reveal' || e.decided != null || p.lost || e.teams?.[p.crew]?.finish)
    return { control: 'watch', action: '' }
  if (s.id === 'chorus') return { control: 'tap', action: 'Lift' }
  if (s.id === 'seedling' && p.bound == null) return { control: 'move', action: 'Free' }
  if (s.id === 'relayreef' && e.carrier === i) return { control: 'move', action: 'Pass' }
  return { control: 'steer', action: '' }
}

export function actionWave(s, i) {
  return s.id === 'seedling' ? s.players[i].rescueWave : s.event.wave
}

function tapped(s, i, input) {
  return input.action === true && (input.wave === undefined || input.wave === actionWave(s, i)) &&
    (input.token === undefined || input.token === s.event.token)
}

function positions(s) {
  const e = s.event, n = s.players.length
  if (s.id === 'seedling') e.gardener = +e.swapped
  if (s.id === 'relayreef') e.carrier = +e.swapped
  s.players.forEach((p, i) => {
    const slot = p.slot = e.swapped && i < 2 ? 1 - i : i
    if (s.id === 'seedling') {
      Object.assign(p, { x: -4.75, z: slot ? (slot % 2 ? -1 : 1) * Math.ceil(slot / 2) * 3.6 / n : 0,
        angle: Math.PI / 2, bound: null, lost: false, home: false, target: -1, rescueWave: 0 })
    }
    if (s.id === 'relayreef') {
      const bank = [0, 1, 2, 3, 1, 2, 3, 1][slot]
      Object.assign(p, { bank, x: e.rocks[bank] + (slot ? .28 : -.36),
        z: slot < 4 ? 0 : slot === 7 ? -1.5 : .78, angle: slot ? -Math.PI / 2 : Math.PI / 2 })
    }
    if (s.id === 'mothrun') {
      p.crew = Math.min(Math.floor(i / 2), e.teams.length - 1)
      p.flank = slot - 2 * p.crew
      Object.assign(p, { x: [-2.85, 2.85, 0][p.flank], z: p.flank === 2 ? 2 : 1.25, angle: Math.PI })
    }
  })
  if (s.id === 'relayreef') {
    const p = s.players[e.carrier]
    e.gauge = { x: p.x, y: 0, z: p.z }
  }
}

export function swapJobs(s) {
  if (s.practice && s.humans === 1 && s.phase === 'ready' && s.event.tick === 0) {
    s.event.swapped = !s.event.swapped
    positions(s)
  }
  return s
}

export function setup(s, random = seeded) {
  const e = s.event = { tick: 0, time: 0, phase: 'live', wave: 0, token: null, swapped: false, private: {} }
  s.radius = 5.5
  for (const p of s.players) Object.assign(p, {
    score: 0, helped: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, travel: 0, angle: 0,
    cooldown: 0, stun: 0, shield: 0
  })
  const n = s.players.length
  if (s.id === 'seedling') {
    e.roots = [-2.8, 0, 2.8]
    const opening = random(s) < .5 ? -1.08 : 1.08
    e.gaps = [opening, -opening]
    e.bugs = Array.from({ length: Math.floor(n / 2) }, (_, i) => {
      const cx = e.roots[[0, 2, 1, 1][i]], cz = random(s) * .6 - .3
      const r = .85, phase = random(s) * Math.PI * 2, speed = (i % 2 ? -1 : 1) * (1.4 + random(s))
      return { x: cx + r * Math.cos(phase), z: cz + r * Math.sin(phase), cx, cz, r, phase, speed, rest: 0 }
    })
  }
  if (s.id === 'relayreef') {
    Object.assign(e, { rocks: [-4.5, -1.5, 1.5, 4.5], pump: { x: 5, z: 0 }, target: -1,
      stolen: false, delivered: false, flight: null, since: 0 })
    e.hunters = [1, 2, 3].map(bank => {
      const x = e.rocks[bank] - .24, phase = random(s)
      const launch = 120 + (bank - 1) * 102 + Math.floor(phase * 9)
      return { x, z: -2, bank, aim: { x, z: 1.8 }, launch, end: launch + 84, lure: -1 }
    })
  }
  if (s.id === 'mothrun') {
    e.teams = Array.from({ length: Math.floor(n / 2) }, (_, i) => {
      const seats = [i * 2, i * 2 + 1]
      if (i * 2 + 3 === n) seats.push(i * 2 + 2)
      const hulls = [-1.45, 1.45].map(x => ({ x, z: 0, r: seats.length === 3 ? .56 : .78 }))
      const angle = Math.PI + random(s) * 2 - 1
      return { seats, score: 0, finish: null, hulls, moth: { x: 0, z: -.6, angle, fan: angle } }
    })
  }
  if (s.id === 'chorus') {
    e.private.shoals = Array.from({ length: 5 }, (_, wave) => {
      const center = wave ? 57 + Math.floor(random(s) * 36) : 77
      return [{ tick: 20 + Math.floor(random(s) * 9), value: 1 },
        { tick: center - 3, value: 2 }, { tick: center, value: 1 }, { tick: center + 3, value: 2 }]
    })
    e.last = null
    e.total = 0
    startTide(s)
  }
  e.private.bots = s.players.map(() => ({
    delay: 11 + Math.floor(random(s) * 14), lean: random(s) < .5 ? -1 : 1,
    error: Array.from({ length: 5 }, () => Math.round((random(s) - .5) * 6))
  }))
  positions(s)
}

// Rescue targets are computed from one snapshot. A late tap for a previous
// strand must never release a different pilot or rescue the rescuer.
function rescueTargets(s) {
  const e = s.event
  for (const p of s.players) {
    let target = -1
    if (!p.lost && p.bound == null) s.players.forEach((q, i) => {
      if (q.bound == null || q.lost || distance(p, q) > seed.reach) return
      if (target < 0 || i === e.gardener ||
        target !== e.gardener && q.bound < s.players[target].bound) target = i
    })
    if (p.target !== target) p.rescueWave++
    p.target = target
  }
}

function throughArch(e, p, x, z) {
  const d = Math.sign(x - p.x)
  for (const j of d > 0 ? [0, 1] : [1, 0]) {
    const gate = e.roots[j]
    if (d * (gate - p.x) < -.17 || d * (gate - x) > 0) continue
    return go(p, gate + d * .29, e.gaps[j] + Math.sign(z) * .39)
  }
  return go(p, x, z)
}

function caravanBot(s, i) {
  const e = s.event, p = s.players[i], bot = e.private.bots[i], gardener = s.players[e.gardener]
  if (e.tick < bot.delay || p.lost) return {}
  if (p.bound != null) {
    const ally = s.players.filter(q => !q.lost && q.bound == null).sort((a, b) => distance(p, a) - distance(p, b))[0]
    return ally ? go(p, ally.x, ally.z) : {}
  }
  const caught = s.players.filter(q => !q.lost && q.bound != null && e.tick >= q.bound + bot.delay)
    .sort((a, b) => a === gardener ? -1 : b === gardener ? 1 : distance(p, a) - distance(p, b))
  const q = caught[0]
  if (q && (p !== gardener || distance(p, q) < seed.reach) && distance(p, q) < 3.85)
    return { ...throughArch(e, p, q.x, q.z), action: p.target !== -1 }
  const flank = (p.slot % 2 ? -1 : 1) * (1.78 + .04 * p.slot)
  if (p === gardener) {
    const escort = s.players.some(q => q !== p && !q.lost && q.bound == null && distance(p, q) < 2.65)
    if (!escort && e.tick < 360 && e.roots.some(x => x - p.x > .8 && x - p.x < 1.5)) return {}
    return throughArch(e, p, 4.75, bot.lean * 1.78)
  }
  return throughArch(e, p, gardener.home || e.tick > 470 ? 4.8 : Math.min(4.8, gardener.x + .95), flank)
}

// The round clock still runs to the horn, but losing the only seed ends
// everyone's attempt. Reaching the nursery after that cannot earn credit.
function settleCaravan(s, tick) {
  const e = s.event, gardener = s.players[e.gardener]
  e.decided = tick
  for (const p of s.players) {
    p.vx = p.vz = p.shield = 0
    p.target = -1
    p.helped = !gardener.lost && gardener.home && p.home
    p.score = p.helped ? 5 : 0
  }
}

function caravan(s, inputs) {
  const e = s.event, tick = e.tick + 1
  if (e.decided != null) return
  const orders = s.players.map((p, i) => i < s.humans ? inputs[i] || {} : caravanBot(s, i))
  const freed = new Set()
  s.players.forEach((p, i) => {
    if (p.target !== -1 && tapped(s, i, orders[i])) freed.add(p.target)
  })
  for (const i of freed) Object.assign(s.players[i], { bound: null, shield: 1.2 })
  for (const [i, p] of s.players.entries()) {
    if (p.lost) continue
    move(p, orders[i], p.bound == null ? 1.46 : .55, q => {
      q.x = clamp(q.x, -seed.x, tick < seed.open ? seed.gate : seed.x)
      q.z = clamp(q.z, -seed.z, seed.z)
      e.gaps.forEach((gap, j) => {
        const gate = e.roots[j]
        if (Math.abs(q.x - gate) >= seed.thorn || Math.abs(q.z - gap) <= seed.gap) return
        if (Math.abs(p.x - gate) < seed.thorn - 1e-8) q.z = clamp(q.z, gap - seed.gap, gap + seed.gap)
        else q.x = gate + Math.sign(p.x - gate) * seed.thorn
      })
      return q
    })
    p.home = p.x >= seed.home && p.bound == null
    if (p.bound != null && tick - p.bound >= seed.bind) Object.assign(p, { lost: true, bound: null, vx: 0, vz: 0 })
  }
  if (s.players[e.gardener].lost) return settleCaravan(s, tick)
  // A free guide already home can still come back for the stranded pilot.
  let free = s.players.filter(p => !p.lost && p.bound == null)
  for (const bug of e.bugs) {
    const a = bug.phase + bug.speed * tick / hz
    bug.x = bug.cx + bug.r * Math.cos(a)
    bug.z = bug.cz + bug.r * Math.sin(a)
    if (tick < 120 || tick < bug.rest || free.length <= 1) continue
    const p = free.find(p => !p.home && !p.shield && distance(bug, p) <= seed.hit)
    if (p) {
      p.bound = tick
      bug.rest = tick + 90
      free = free.filter(q => q !== p)
    }
  }
  if (tick === seed.close) settleCaravan(s, tick)
  else rescueTargets(s)
}


// One visible ruler for the entire room. All release times stay on the host
// until the final in-flight response can arrive.
function startTide(s) {
  const e = s.event
  e.phase = 'live'
  e.age = 0
  e.token = 'tide-' + e.wave
  e.shoal = e.private.shoals[e.wave]
  e.next = e.private.shoals[e.wave + 1] || null
  e.private.presses = s.players.map(() => null)
}

export function pearlValue(shoal, tick) {
  return shoal.reduce((sum, p) => sum + (Math.abs(p.tick - tick) <= pearl.band ? p.value : 0), 0)
}

function chorus(s, inputs) {
  const e = s.event, age = e.tick % 168, { presses, bots } = e.private
  if (age < 162) for (const [i] of s.players.entries()) {
    if (presses[i] != null) continue
    if (i >= s.humans) {
      const center = e.shoal[2].tick
      const previous = e.last?.presses.slice(0, s.humans).filter(t => t != null)
      const drift = previous?.length ? clamp(Math.round((previous.reduce((a, b) => a + b) /
        previous.length - e.last.center) * .35), -10, 4) : 0
      if (age === center + bots[i].error[e.wave] + drift) presses[i] = age
    } else {
      const input = inputs[i] || {}
      if (!tapped(s, i, input)) continue
      const t = input.response === undefined ? age : Number.isFinite(input.response)
        ? Math.floor(input.response * hz + 1e-8) : -1
      if (t >= 0 && t < pearl.live && t <= age && age - t <= 48) presses[i] = t
    }
  }
  e.age = (age + 1) / hz
  if (age === pearl.live - 1) e.phase = 'transit'
  if (age === 161) {
    e.phase = 'reveal'
    const latest = Math.max(...presses)
    const tick = presses.every(t => t != null && latest - t < pearl.duration) ? latest : null
    const value = tick == null ? 0 : pearlValue(e.shoal, tick)
    e.last = { wave: e.wave, presses, tick, catch: value, center: e.shoal[2].tick }
    e.total += value
    if (value) for (const p of s.players) Object.assign(p, { helped: true, score: e.total, shield: .35 })
  }
  if (age === 167 && e.wave < 4) {
    e.wave++
    startTide(s)
  }
}

function hint(s, i) {
  const e = s.event, p = s.players[i]
  if (s.id === 'seedling') {
    if (s.players[e.gardener].lost) return 'Seed lost'
    if (e.decided != null) return p.score ? 'Home!' : 'Lost'
    if (p.lost) return 'Stuck'
    if (p.bound != null) return 'Crawl to help'
    if (p.target >= 0) return 'Free P' + (p.target + 1)
    if (p.home) return 'Home!'
    if (e.tick < seed.open && p.x > 4.2) return 'Wait for arch'
    return i === e.gardener ? 'Carry seed →' : 'Guard seed →'
  }
  if (s.id === 'relayreef') {
    if (e.stolen) return 'Stolen'
    if (e.delivered) return 'Delivered!'
    if (e.carrier === i) {
      if (p.bank === 3) return 'To pump!'
      if (e.target < 0) return 'Aim at pilot'
      if (unsafeLanding(e, s.players[e.target])) return 'Wait for rush'
      return 'Pass P' + (e.target + 1)
    }
    if (e.flight?.to === i) return 'Hold position'
    if (e.carrier < 0 && !e.flight) return 'Pick it up!'
    return p.slot > 3 ? 'Lure to path' : 'Meet at tip'
  }
  if (s.id === 'mothrun') {
    const team = e.teams[p.crew]
    return team.finish ? 'Caught!' : distance(p, team.moth) <= moth.block ? 'Pinch!' : 'Cover the fan'
  }
  if (e.phase === 'reveal') return e.last.catch ? '+' + e.last.catch + ' pearls' : 'Missed'
  return e.phase === 'transit' ? 'Checking' : 'Lift together'
}

export function cue(s, seat, shared) {
  return shared ? 'P1 ' + hint(s, 0) + ' · P2 ' + hint(s, 1) : hint(s, seat)
}

export function step(s, inputs) {
  const e = s.event
  if (e.tick >= horn) return
  for (const p of s.players) p.shield = Math.max(0, p.shield - 1 / hz)
  if (s.id === 'seedling') caravan(s, inputs)
  if (s.id === 'relayreef') relay(s, inputs)
  if (s.id === 'mothrun') for (const t of e.teams) roundup(s, t, inputs)
  if (s.id === 'chorus') chorus(s, inputs)
  e.time = ++e.tick / hz
  if (e.tick === horn) {
    e.phase = 'reveal'
    delete e.private
  }
}

// A walkway is traversable only without the gauge. The carrier must find
// a receiver on another bank. Release samples both pilots after movement.
function bankAt(e, x) {
  return e.rocks.findIndex(center => Math.abs(x - center) <= reef.half + 1e-8)
}

export function recipient(s, i, angle = s.players[i].angle) {
  const p = s.players[i]
  let best = Infinity, target = -1
  s.players.forEach((q, j) => {
    if (q.bank < 0 || Math.abs(q.bank - p.bank) !== 1 || distance(p, q) > reef.reach) return
    const diff = Math.abs(wrap(heading(p, q) - angle))
    if (diff > reef.angle) return
    const cost = diff + distance(p, q) * .06
    if (cost < best) {
      best = cost
      target = j
    }
  })
  return target
}

function unsafeLanding(e, q) {
  const danger = e.hunters[q.bank - 1], landing = e.tick + reef.air
  return danger && danger.lure < 0 && landing > danger.launch - 15 && landing < danger.end - 16
}

function reefBot(s, i) {
  const e = s.event, p = s.players[i], bot = e.private.bots[i]
  if (e.tick < bot.delay) return {}
  const rock = e.rocks[p.bank]
  if (i === e.carrier) {
    if (p.bank === 3) return go(p, e.pump.x, e.pump.z)
    if (p.x < rock + .72 || Math.abs(p.z) > .14) return go(p, rock + .81, 0)
    const j = recipient(s, i, Math.PI / 2)
    if (j < 0 || e.tick < e.since + bot.delay) return { x: 1 }
    const q = s.players[j]
    return { x: 1, action: !unsafeLanding(e, q) && Math.abs(q.z) < .65 }
  }
  if (e.flight?.to === i) return go(p, e.flight.x, e.flight.z)
  if (!e.flight && e.carrier === -1 && p.bank === bankAt(e, e.gauge.x))
    return go(p, e.gauge.x, e.gauge.z)
  if (p.slot > 3 && s.players.some(q => q !== p && q.bank === p.bank && q.x < rock - .32))
    return go(p, rock + .5, 1.65)
  return go(p, rock - .73, 0)
}

function rush(s, hunter, tick) {
  const e = s.event, startX = e.rocks[hunter.bank] - .24
  if (tick > hunter.end) {
    Object.assign(hunter, { x: startX, z: -2, launch: tick + 120, end: tick + 204,
      aim: { x: startX, z: 1.8 }, lure: -1 })
  }
  if (tick < hunter.launch) {
    // Deliberately enter the walkway end of a threatened bank. A stationary
    // receiver never draws the rush by default.
    if (hunter.lure < 0) {
      const i = s.players.findIndex((p, i) => i !== e.carrier && p.bank === hunter.bank &&
        p.z >= reef.path - reef.width && p.z - p.vz / hz < reef.path - reef.width)
      if (i !== -1) {
        hunter.lure = i
        hunter.aim.x = e.rocks[hunter.bank] + .85
        s.players[i].helped = true
      }
    }
    return
  }
  const u = (tick - hunter.launch) / (hunter.end - hunter.launch)
  hunter.x = startX + u * (hunter.aim.x - startX)
  hunter.z = -2 + u * (hunter.aim.z + 2)
  if (!e.flight && distance(hunter, e.gauge) <= reef.hit) e.stolen = true
}

function take(s, i, tick) {
  const e = s.event, p = s.players[i]
  e.carrier = i
  e.since = tick
  e.wave++
  if (p.travel > .15) p.helped = true
  e.gauge = { x: p.x, y: 0, z: p.z }
}

function relay(s, inputs) {
  const e = s.event, tick = e.tick + 1
  if (e.stolen || e.delivered) return
  const orders = s.players.map((p, i) => i < s.humans ? inputs[i] || {} : reefBot(s, i))
  s.players.forEach((p, i) => {
    const carrying = e.carrier === i
    move(p, orders[i], p.bank < 0 ? .83 : carrying && p.bank === 0 ? .54 : 2.05, q => {
      const path = !carrying && Math.abs(q.z - reef.path) <= reef.width
      const center = e.rocks[p.bank]
      if (p.bank < 0) q.z = clamp(q.z, reef.path - reef.width, reef.path + reef.width)
      else if (!path) q.x = clamp(q.x, center - reef.half, center + reef.half)
      return { x: clamp(q.x, -5.4, 5.4), z: clamp(q.z, -reef.z, reef.z) }
    })
    p.bank = bankAt(e, p.x)
  })
  e.target = -1
  if (e.carrier >= 0) {
    const i = e.carrier, p = s.players[i]
    e.gauge = { x: p.x, y: 0, z: p.z }
    e.target = recipient(s, i)
    if (e.target >= 0 && tapped(s, i, orders[i])) {
      const q = s.players[e.target]
      e.flight = { start: tick, to: e.target, fromX: p.x, fromZ: p.z, x: q.x, z: q.z }
      e.carrier = e.target = -1
      p.helped = true
      e.wave++
    }
  } else if (e.flight) {
    const f = e.flight, u = (tick - f.start) / reef.air, q = s.players[f.to]
    e.gauge = { x: f.fromX + u * (f.x - f.fromX), y: reef.height * Math.sin(Math.PI * u), z: f.fromZ + u * (f.z - f.fromZ) }
    if (u >= 1) {
      e.flight = null
      e.gauge.y = 0
      if (q.bank === bankAt(e, f.x) && distance(f, q) <= reef.catch) take(s, f.to, tick)
    }
  } else {
    const i = s.players.findIndex(p => p.bank === bankAt(e, e.gauge.x) && distance(p, e.gauge) <= reef.pickup)
    if (i >= 0) take(s, i, tick)
  }
  for (const h of e.hunters) rush(s, h, tick)
  if (!e.stolen && e.carrier >= 0 && distance(e.pump, e.gauge) <= reef.pump) {
    e.delivered = true
    if (s.players[e.carrier].travel > .15) s.players[e.carrier].helped = true
    for (const p of s.players) if (p.helped) p.score = 5
  }
  if (e.delivered || e.stolen) {
    e.decided = tick
    for (const p of s.players) p.vx = p.vz = 0
  }
}

// Circles are the inflated hull collision bounds, shared by pilots, sight
// lines and the moth's look-ahead. Project short moves onto the tangent.
function dock(t, p, q) {
  const stride = distance(p, q)
  q.x = clamp(q.x, -moth.x, moth.x)
  q.z = clamp(q.z, -moth.z, moth.z)
  for (const h of t.hulls) if (distance(q, h) < h.r) {
    // A radial correction alone can give a pilot extra speed on a tangent.
    // Bound the chord by this tick's original stride.
    const d = distance(h, p), a = heading(h, p)
    const limit = Math.acos(clamp((d * d + h.r * h.r - stride * stride) / (2 * d * h.r), -1, 1))
    q = forward(h, a + clamp(wrap(heading(h, q) - a), -limit, limit), h.r)
  }
  return q
}

function obstruction(t, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z
  return t.hulls.find(h => {
    const u = clamp(((h.x - a.x) * dx + (h.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    return Math.hypot(a.x + u * dx - h.x, a.z + u * dz - h.z) < h.r - 1e-6
  })
}

function mothBot(s, t, i) {
  const e = s.event, p = s.players[i], bot = e.private.bots[i], m = t.moth
  if (e.tick < bot.delay) return {}
  if (bot.order && e.tick < bot.change) return bot.order
  const ally = s.players[t.seats.find(j => i !== j)]
  const ahead = { x: ally.x + .38 * ally.vx, z: ally.z + .38 * ally.vz }
  const away = heading(ahead, m)
  const intercept = Math.abs(wrap(away - m.fan)) < Math.PI / 2 ? m.fan : away
  let target = forward(m, intercept, distance(p, m) < moth.block ? .28 : 1.4)
  if (distance(ally, m) < moth.block) target = forward(m, away, .35)
  const h = obstruction(t, p, target)
  if (h) {
    const a = heading(h, p)
    const turn = Math.sign(wrap(heading(h, target) - a)) || bot.lean
    target = forward(h, a + turn * .86, h.r + .22)
  }
  bot.order = go(p, target.x, target.z)
  bot.change = e.tick + Math.ceil(bot.delay / 2)
  return bot.order
}

function chooseExit(t, crew) {
  const m = t.moth, seen = crew.filter(p => !obstruction(t, p, m))
  let best = -Infinity
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12
    const next = forward(m, angle, .46), far = forward(m, angle, 1.2)
    if (Math.abs(next.x) > moth.x || Math.abs(next.z) > moth.z || obstruction(t, m, next)) continue
    let value = .47 * Math.cos(angle - m.angle)
    if (Math.abs(far.x) > moth.x || Math.abs(far.z) > moth.z || obstruction(t, m, far)) value -= .77
    let nearest = 4
    for (const p of seen) {
      const gap = distance(p, far)
      nearest = Math.min(gap, nearest)
      value -= .45 / (.24 + gap)
    }
    value += nearest
    if (value > best) {
      best = value
      m.fan = angle
    }
  }
}

function roundup(s, t, inputs) {
  if (t.finish != null) return
  const m = t.moth, crew = t.seats.map(i => s.players[i])
  const orders = t.seats.map(i => i < s.humans ? inputs[i] || {} : mothBot(s, t, i))
  crew.forEach((p, j) => move(p, orders[j], 2.1, q => dock(t, p, q)))
  if (s.event.tick % 6 === 0) chooseExit(t, crew)
  m.angle += clamp(wrap(m.fan - m.angle), -.12, .12)
  // Two opposing jets of air fold the wings as pilots converge. The
  // moth gets its speed back immediately when they fall out of formation.
  const jets = crew.filter(p => p.travel > .15 && distance(p, m) < 1.95 && !obstruction(t, m, p))
  m.fold = jets.some(p => jets.some(q => Math.abs(wrap(heading(m, q) - heading(m, p))) > 1.98))
  Object.assign(m, dock(t, m, forward(m, m.angle, (m.fold ? .65 : 2.625) / hz)))
  const close = crew.filter(p => p.travel > .15 && distance(p, m) <= moth.block && !obstruction(t, m, p))
  for (const p of close) {
    if (Math.abs(wrap(heading(m, p) - m.fan)) <= moth.fan) p.helped = true
    if (distance(p, m) > moth.touch) continue
    const partner = close.find(q => Math.abs(wrap(heading(m, q) - heading(m, p))) >= 2 * Math.PI / 3)
    if (!partner) continue
    p.helped = partner.helped = true
    t.finish = s.event.tick + 1
    t.score = 5
  }
  if (t.finish) for (const p of crew) {
    p.vx = p.vz = 0
    if (p.helped) p.score = 5
  }
}
