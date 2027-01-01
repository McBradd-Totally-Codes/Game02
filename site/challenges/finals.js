import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'lodestone', title: 'Magnet Moon', goal: 'Link rivals and stay on the moon!',
    rule: 'Move inward to arm in 2 s. Aim at a nearby rival and tap Link. Steer inside before the spring throws both of you apart. Survive the shrinking rim after a snap to win 5 points. A final fall together ties.',
    control: 'move', action: 'Link', unit: 'points', lane: false,
    color: 0x689de8, targets: [5, 5, 5, 5, 5, 5, 5, 5]
  },
  {
    id: 'crackle', title: 'First Crackle', goal: 'Claim the instant the bolt rises!',
    rule: 'Tap Claim once when the radio raises its bolt. An early tap loses the trial. The fastest quarter-second group within 1 second wins 2 points each. Most points after four trials wins.',
    control: 'tap', action: 'Claim', unit: 'points', lane: false,
    color: 0xf0ac44, targets: [8, 8, 8, 8, 8, 8, 8, 8]
  },
  {
    id: 'molt', title: 'Lantern Molt', goal: 'Anchor to the clasped emblem!',
    rule: 'Wait for the clasp. The emblem can change! Move to its matching shell and tap Anchor once. An early, wrong or missed anchor knocks you out. Last survivors win 5 points each. Clear at least one storm.',
    control: 'move', action: 'Anchor', unit: 'points', lane: false,
    color: 0x39bfa0, targets: [5, 5, 5, 5, 5, 5, 5, 5]
  },
  {
    id: 'springtail', title: 'Springtail Mail', goal: 'Deliver across six leaves first!',
    rule: 'Float to near leaves. Kick to far ones. Either works on wide leaves and Kick is faster. Queue the next jump in flight. Miss and retry. First arrivals earn 7 points, later arrivals 6, others 1 per leaf.',
    control: 'choice', primary: 'Float', secondary: 'Kick', action: 'Float', unit: 'points', lane: false,
    color: 0x84bc4b, targets: [22, 20, 19, 16, 20, 24, 28, 32]
  }
]

const reached = (time, end) => time >= end - 1e-8
const distance = p => Math.hypot(p.x, p.z)
const names = ['Spiral', 'Fan', 'Pearl']
const gaps = ['Near', 'Far', 'Wide']
const hops = ['Float', 'Kick']

function shuffle(s, random, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

export function setup(s, random = seeded) {
  const e = s.event = { time: 0, age: 0, wave: 0, private: {} }
  s.radius = 5.5
  for (const p of s.players) {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, cooldown: 0, stun: 0, shield: 0, out: 0 })
  }
  if (s.id === 'lodestone') {
    e.phase = 'boots'
    s.radius = 5.4
    e.private.wait = s.players.map(() => .3 + .6 * random(s))
    s.players.forEach((p, i) => {
      const a = i * Math.PI * 2 / s.players.length
      Object.assign(p, { x: 4.25 * Math.sin(a), z: 4.25 * Math.cos(a), angle: a + Math.PI,
        armed: false, target: -1, partner: -1, snap: -1, spark: 0, links: 0, turn: 0 })
    })
  }
  if (s.id === 'crackle') {
    e.previous = []
    tune(s, random)
  }
  if (s.id === 'molt') {
    e.radius = 1.28
    e.shells = [{ x: -2.85, z: 1.6 }, { x: 0, z: -2.3 }, { x: 2.85, z: 1.6 }]
    e.private.decoy = shuffle(s, random, [true, false, true, false])
    storm(s, random)
  }
  if (s.id === 'springtail') {
    e.phase = 'ready'
    e.gaps = shuffle(s, random, [0, 0, 1, 1, 2, 2])
    e.first = -1
    e.private.wait = s.players.map(() => .5 + .7 * random(s))
    for (const p of s.players) Object.assign(p, {
      leaf: 0, launch: 0, queued: -1, jump: -1, lastJump: -1, takeoff: -1, land: -1, recover: -1, finish: -1
    })
  }
}

function award(p, points) {
  p.score += points
  p.shield = .4
}

function free(p) {
  return p.armed && !p.out && p.partner < 0 && !p.cooldown
}

function aim(players, p) {
  let target = -1, closest = 3
  if (!free(p)) return -1
  players.forEach((q, i) => {
    if (q === p || !free(q)) return
    const x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z)
    if (d <= closest && x * Math.sin(p.angle) + z * Math.cos(p.angle) >= .42 * d) {
      target = i
      closest = d
    }
  })
  return target
}

function magnetBot(s, p, i, dt, random) {
  const e = s.event, wait = e.private.wait
  if (e.time < .25 + .03 * i) return {}
  // Seek the inside end of a link. Turn to face an opponent only
  // after getting in position, and give them time to steer away.
  if (e.phase === 'boots' || !free(p)) {
    return distance(p) > (e.phase === 'boots' ? 1.55 : .45) ? { x: -p.x, z: -p.z } : {}
  }
  let rival, closest = Infinity
  for (const q of s.players) {
    if (p === q || !free(q)) continue
    const d = Math.hypot(q.x - p.x, q.z - p.z)
    if (d < closest) {
      closest = d
      rival = q
    }
  }
  if (!rival || closest < 3 && distance(p) > 1.65) return { x: -p.x, z: -p.z }
  wait[i] -= dt
  const action = wait[i] <= 0 && closest <= 2.85
  if (action) wait[i] = .42 + random(s)
  if (closest > 2.85 || action) return { x: rival.x - p.x, z: rival.z - p.z, action }
  return distance(p) > 1 ? { x: -p.x, z: -p.z } : {}
}

// Resolve requests against a single snapshot. Mutual links form one pair.
// Two different pairs sharing an endpoint both bounce without a cooldown.
function link(s, moves) {
  const pairs = [], counts = s.players.map(() => 0)
  s.players.forEach((p, i) => {
    if (!moves[i].action || !free(p)) return
    const j = p.target
    if (j < 0) {
      p.turn++
      p.cooldown = 1.2
      p.stun = .28
      return
    }
    if (j < i && moves[j].action && s.players[j].target === i) return
    pairs.push([i, j])
    counts[i]++
    counts[j]++
  })
  for (const [i, j] of pairs) {
    const p = s.players[i], q = s.players[j]
    if (counts[i] > 1 || counts[j] > 1) {
      p.spark = q.spark = .3
      continue
    }
    p.partner = j
    q.partner = i
    // Even after 350 ms each way and a 300 ms reaction, the other end
    // can still steer the spring for 400 ms before the impulse.
    p.snap = q.snap = s.event.time + 1.4
  }
}

function separate(p, q, i, time) {
  const x = p.x - q.x, z = p.z - q.z, d = Math.hypot(x, z)
  const dx = d ? x / d : 1, dz = d ? z / d : 0
  const linked = q.partner === i
  // Boots keep bodies distinct and a stretched spring limits separation.
  const push = d < .84 ? (.84 - d) / 2 : linked && d > 3 ? (3 - d) / 2 : 0
  p.x += push * dx
  p.z += push * dz
  q.x -= push * dx
  q.z -= push * dz
  if (!linked || !reached(time, p.snap)) return
  p.vx = dx * 16
  p.vz = dz * 16
  q.vx = -p.vx || 0
  q.vz = -p.vz || 0
  for (const end of [p, q]) {
    end.links++
    end.turn++
    end.partner = end.snap = -1
    end.cooldown = 1.5
  }
}

function moon(s, inputs, dt, random) {
  const { event: e, players } = s
  if (e.phase === 'reveal') return
  const opening = e.phase === 'boots'
  s.radius = reached(e.time, 12) ? 2.4 : reached(e.time, 9) ? 3.4 : reached(e.time, 6) ? 4.4 : 5.4
  const moves = players.map((p, i) => p.out ? {} : i < s.humans ? inputs[i] || {} : magnetBot(s, p, i, dt, random))
  players.forEach((p, i) => {
    if (p.out) return
    const { x = 0, z = 0 } = moves[i]
    const length = Math.hypot(x, z)
    if (length > .08) p.angle = Math.atan2(x, z) || 0
    p.cooldown = Math.max(0, p.cooldown - dt)
    p.spark = Math.max(0, p.spark - dt)
    // The fourth snap now lands on the smallest rim. Give steering
    // back after .2 s so a pilot on the inside can still recover.
    const steer = (p.cooldown > 1.3 ? 0 : p.partner >= 0 ? 2.25 : 3.8) / Math.max(1, length)
    const decay = Math.exp(-5.4 * dt)
    p.x += x * steer * dt + p.vx * (1 - decay) / 5.4
    p.z += z * steer * dt + p.vz * (1 - decay) / 5.4
    p.vx *= decay
    p.vz *= decay
    if (opening) {
      const d = distance(p)
      if (d <= 3.25 && length > .08) p.armed = true
      if (d > 4.25) {
        p.x *= 4.25 / d
        p.z *= 4.25 / d
      }
    }
  })
  const batch = players.filter(p => !p.out)
  players.forEach((p, i) => {
    if (p.out) return
    for (let j = i + 1; j < players.length; j++) {
      if (!players[j].out) separate(p, players[j], i, e.time)
    }
  })
  if (opening && reached(e.time, 2)) e.phase = 'play'
  if (e.phase === 'play') {
    for (const p of batch) {
      if (p.armed && distance(p) <= s.radius) continue
      p.out = 1
      if (p.partner >= 0) {
        const q = players[p.partner]
        p.partner = p.snap = q.partner = q.snap = -1
        q.turn++
      }
    }
    const alive = batch.filter(p => !p.out)
    if (alive.length < 2 || reached(e.time, 14)) {
      e.phase = 'reveal'
      for (const p of alive.length ? alive : batch) if (p.links) award(p, 5)
      return
    }
  }
  for (const p of players) p.target = aim(players, p)
  if (!opening) {
    link(s, moves)
    for (const p of players) p.target = aim(players, p)
  }
}

function tune(s, random) {
  const e = s.event
  e.age = 0
  e.phase = 'cold'
  e.token = null
  e.private.onset = .8 + .7 * random(s)
  e.private.delay = s.players.map(() => .23 + .55 * random(s))
  for (const p of s.players) {
    p.claim = -2
    p.wrench = false
  }
}

function crackle(s, inputs, random) {
  const e = s.event
  e.age = e.time - 3.5 * e.wave
  if (e.phase === 'reveal') {
    if (e.wave < 3 && reached(e.age, 3.5)) {
      e.previous = s.players.flatMap((p, i) => p.wrench ? [i] : [])
      e.wave++
      tune(s, random)
    }
    return
  }
  if (e.phase === 'cold' && reached(e.age, e.private.onset)) {
    e.phase = 'live'
    // This public nonce is independent of the host's private game seed.
    e.token = e.wave + '-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36)
  }
  // The first local paint starts each pilot's clock. A press sent before
  // that paint has no token, regardless of when the host processes it.
  if (e.age <= 3.35 + 1e-8) s.players.forEach((p, i) => {
    if (p.claim !== -2) return
    let input = inputs[i]
    if (i >= s.humans) {
      const response = e.private.delay[i]
      if (e.age < e.private.onset + response) return
      input = { action: true, token: e.token, response }
    }
    if (!input?.action) return
    const { response, token } = input
    const valid = e.token && token === e.token && Number.isFinite(response) && response >= 0 && response <= 1
    p.claim = valid ? Math.min(3, Math.floor(4 * response)) : -1
    if (!valid) p.stun = .35
  })
  if (!reached(e.age, 3.35)) return
  e.phase = 'reveal'
  const first = Math.min(...s.players.map(p => p.claim).filter(n => n >= 0))
  for (const p of s.players) {
    if (p.claim !== first) continue
    p.wrench = true
    award(p, 2)
  }
}

function storm(s, random) {
  const e = s.event
  e.age = 0
  e.phase = 'preview'
  const order = shuffle(s, random, [0, 1, 2])
  if (order.every((v, i) => e.shells[i].emblem === v)) order.push(order.shift())
  e.shells.forEach((shell, i) => { shell.emblem = order[i] })
  e.emblem = Math.floor(random(s) * 3)
  e.private.fault = s.players.map(() => random(s) < .21)
  e.private.wait = s.players.map(() => .24 + random(s) * .2)
  for (const p of s.players) {
    if (p.out) continue
    Object.assign(p, { x: 0, z: 0, near: -1, anchor: -1 })
  }
}

function molt(s, inputs, dt, random) {
  const e = s.event
  e.age = e.time - 3.4 * e.wave
  if (e.phase === 'reveal') return
  if (e.phase === 'strike') {
    if (reached(e.age, 3.4)) {
      e.wave++
      storm(s, random)
    }
    return
  }
  const target = e.shells.findIndex(shell => shell.emblem === e.emblem)
  const alive = s.players.filter(p => !p.out)
  s.players.forEach((p, i) => {
    if (p.out || p.anchor !== -1) return
    let input = inputs[i] || {}
    if (i >= s.humans) {
      const early = e.private.fault[i]
      if (e.age < e.private.wait[i] + (early ? 0 : .9)) return
      input = { ...e.shells[target], action: p.near === target }
    }
    if (input.action) {
      p.anchor = e.phase === 'preview' || input.preview || p.near < 0 ? -2 : p.near
      if (p.anchor !== target) p.stun = .35
      return
    }
    const { x = 0, z = 0 } = input
    if (Math.hypot(x, z) < .15 || z > 0 && Math.abs(x) < .1) return
    // Snap the stick to a spoke. A delayed release can't overshoot a
    // shell, and diagonals and single arrow keys reach the same spots.
    const index = -z > Math.abs(x) * .85 ? 1 : x < 0 ? 0 : 2
    const shell = e.shells[index], dx = shell.x - p.x, dz = shell.z - p.z
    // Leap across the exposed reef, then glide to a stop inside the
    // lantern. This leaves time for a guest to see arrival before tapping.
    const d = Math.hypot(dx, dz)
    const speed = d > e.radius ? 13.5 : 4.2
    const amount = d ? Math.min(1, dt * speed / d) : 0
    if (dx || dz) p.angle = Math.atan2(dx, dz)
    p.x += dx * amount
    p.z += dz * amount
    p.near = e.shells.findIndex(q => Math.hypot(q.x - p.x, q.z - p.z) <= e.radius)
  })
  if (e.phase === 'preview' && reached(e.age, .9)) {
    if (e.private.decoy[e.wave]) e.emblem = (e.emblem + 1 + Math.floor(random(s) * 2)) % 3
    e.phase = 'latched'
  }
  if (!reached(e.age, 3.1)) return
  for (const p of alive) if (p.anchor !== target) p.out = 1
  const attached = alive.filter(p => !p.out)
  if (attached.length > 1 && e.wave < 3) {
    e.phase = 'strike'
    for (const p of attached) p.shield = .3
    return
  }
  e.phase = 'reveal'
  if (attached.length || e.wave) for (const p of attached.length ? attached : alive) award(p, 5)
}

export function nextGap(e, p) {
  const gap = e.gaps[p.leaf]
  return p.jump >= 0 && (gap === 2 || gap === p.jump) ? e.gaps[p.leaf + 1] : gap
}

function mail(s, inputs, random) {
  const e = s.event
  if (reached(e.time, 1.8)) e.phase = 'play'
  s.players.forEach((p, i) => {
    if (p.finish >= 0) return
    const gap = nextGap(e, p)
    if (p.queued < 0 && gap !== undefined) {
      if (i < s.humans) {
        const input = inputs[i] || {}
        if (!!input.action !== !!input.alt) p.queued = Number(!!input.alt)
      } else if (reached(e.time, e.private.wait[i])) {
        const choice = Number(gap !== 0)
        p.queued = random(s) < .18 ? 1 - choice : choice
      }
    }
    if (p.jump >= 0 && reached(e.time, p.land)) {
      const hit = e.gaps[p.leaf] === 2 || e.gaps[p.leaf] === p.jump
      p.lastJump = p.jump
      p.jump = -1
      if (hit) {
        p.leaf++
        p.shield = .24
        if (p.leaf === 6) {
          p.finish = p.land
          const band = Math.floor((p.finish + 1e-8) / .4)
          if (e.first < 0) e.first = band
          p.score = band === e.first ? 7 : 6
          return
        }
        p.score = p.leaf
      } else {
        p.stun = .36
        p.recover = p.land + .9
      }
    }
    if (p.jump >= 0 || !reached(e.time, p.recover)) return
    p.recover = -1
    if (e.phase !== 'play' || p.queued < 0) return
    p.jump = p.queued
    p.queued = -1
    p.launch++
    p.takeoff = e.time
    p.land = p.takeoff + (p.jump ? 1.35 : 1.8)
    e.private.wait[i] = e.time + .38 + .64 * random(s)
  })
}

export function step(s, inputs, dt, random = seeded) {
  const e = s.event
  e.time = e.age = 14 - s.remaining
  for (const p of s.players) {
    p.stun = Math.max(0, p.stun - dt)
    p.shield = Math.max(0, p.shield - dt)
  }
  if (s.id === 'lodestone') moon(s, inputs, dt, random)
  if (s.id === 'crackle') crackle(s, inputs, random)
  if (s.id === 'molt') molt(s, inputs, dt, random)
  if (s.id === 'springtail') mail(s, inputs, random)
}

export function cue(s, seat, shared) {
  const e = s.event
  const status = fn => shared ? 'P1 ' + fn(s.players[0]) + ' · P2 ' + fn(s.players[1]) : fn(s.players[seat])
  const survivor = p => p.score ? '+5' : p.out ? 'Out' : 'No link'
  if (s.id === 'lodestone') {
    if (e.phase === 'reveal') return status(survivor)
    return status(p => p.out ? 'Out' : !p.armed ? 'Move in' : e.phase === 'boots' ? 'Ready' :
      p.partner >= 0 ? 'Snap ' + (p.snap - e.time).toFixed(1) : p.cooldown ? p.cooldown.toFixed(1) + ' s' :
        p.spark ? 'Clash' : p.target < 0 ? 'Aim' : 'Link ' + (p.target + 1))
  }
  if (s.id === 'crackle') {
    return status(p => p.wrench ? '+2' : p.claim === -1 || e.phase === 'reveal' ? 'Miss' :
      p.claim >= 0 ? 'Locked' : e.phase === 'cold' ? 'Wait' : 'Claim!')
  }
  if (s.id === 'molt') {
    if (e.phase === 'reveal') return status(survivor)
    return status(p => p.out ? 'Out' : p.anchor === -2 ? 'Miss' : p.anchor >= 0 ? 'Anchored' :
      e.phase === 'preview' ? 'Wait' : e.age >= 2.7 ? 'Last call' : names[e.emblem])
  }
  if (s.id === 'springtail') {
    return status(p => p.finish >= 0 ? '+' + p.score : p.queued >= 0 ? hops[p.queued] :
      gaps[nextGap(e, p)] || 'Mail!')
  }
  return ''
}
