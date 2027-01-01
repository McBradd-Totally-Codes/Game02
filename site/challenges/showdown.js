import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'latch', title: 'Spindle Sprint', goal: 'Climb ten grips before your rivals!',
    control: 'move', horizontal: true, action: 'Latch', unit: 'points', lane: true, color: 0xaf76db,
    rule: 'Swing left or right. Tap Latch at the lit grip for 1 point. A miss knocks you back for 0.3 s. First to 10 earns 11 points. Later finishers earn 10. If nobody finishes, most grips wins.',
    targets: [32, 24, 20, 16, 20, 24, 28, 32]
  },
  {
    id: 'suds', title: 'Soap Skates', goal: 'Keep the last bubble afloat!',
    control: 'steer', action: '', unit: 'points', lane: false, color: 0x42c4bf,
    rule: 'Beads earn 1 point each, up to 6. Trails cost a skin. After 10 s bubbles can pop and the rim or stopping hurts. Last bubble with a bead before 10 s wins 7. Ties share it. If none qualify, most beads wins. Ducks still collect.',
    targets: [22, 17, 14, 12, 15, 18, 21, 24]
  },
  {
    id: 'gobble', title: 'Magma Mouth', goal: 'Feed your volcano exactly 12 chunks!',
    control: 'choice', action: 'Bite', primary: 'Bite', secondary: 'Spit', unit: 'points', lane: true, color: 0xed6334,
    rule: 'Bite adds the front rock. Spit removes 1 chunk. Skip by waiting. Going over 12 leaves your pile unchanged. First to 12 scores 13 points. Later finishers score 12. Otherwise your pile is your score.',
    targets: [40, 30, 26, 22, 27, 32, 37, 42]
  },
  {
    id: 'snore', title: 'Snore War', goal: 'Wake the sleeper or silence the mice!',
    control: 'move', horizontal: true, action: 'Wind / Throw', unit: 'points', lane: true, color: 0x666ace,
    rule: 'Slide to a post. Mice wind a toy for +1 after 1 s, changing posts each time. Throw a pillow just before it rings for −2. Positive wins for mice, negative for sleeper. Wind or throw at a toy to score 3 points for winning, 2 for tying or 1 for losing.',
    targets: [6, 6, 6, 6, 7, 8, 9, 10]
  }
]

const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x))
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const epsilon = 1e-8

export function setup(s, random = seeded) {
  s.radius = 5.3
  const e = s.event = { time: 0, wave: 0, private: {} }
  const n = s.players.length
  for (const p of s.players) Object.assign(p, {
    x: 0, y: 0, z: 0, vx: 0, vz: 0, angle: 0, stun: 0, shield: 0, cooldown: 0, won: false
  })
  if (s.id === 'latch') {
    Object.assign(e, { reach: .7, side: random(s) < .5 ? 1 : -1, finished: false })
    e.private.wait = s.players.map(() => .4 + random(s) * .5)
    for (const p of s.players) Object.assign(p, { turn: 0, grips: 0, anchor: 0, target: stud(e, 0), near: false })
  }
  if (s.id === 'suds') {
    e.beads = []
    e.finished = false
    e.private.bots = s.players.map(() => ({ wait: .3 + .4 * random(s) }))
    s.players.forEach((p, i) => {
      const a = i * 2 * Math.PI / n
      const onRing = r => ({ x: r * Math.sin(a), z: r * Math.cos(a) })
      Object.assign(p, onRing(4), { skins: 3, trail: [], beads: 0, eligible: false, danger: false,
        marker: onRing(4), rest: 0 })
      e.beads.push(onRing(2.65))
    })
  }
  if (s.id === 'gobble') {
    // Eight bites total ten or eleven. No later rock fits without a skip
    // or spit. Adjust to nine for a three or eight for a four.
    const batch = [1, 1, 1, 1, 1, 2, random(s) < .5 ? 2 : 3]
    for (let i = batch.length - 1; i > 0; i--) {
      const j = Math.floor(random(s) * (i + 1))
      ;[batch[i], batch[j]] = [batch[j], batch[i]]
    }
    e.private.rocks = [1, ...batch, random(s) < .5 ? 3 : 4, 3, 4, 4]
    e.finished = false
    for (const p of s.players) p.pile = 0
    feed(s, random)
  }
  if (s.id === 'snore') {
    Object.assign(e, { sleeper: Math.floor(random(s) * n), meter: 0, posts: [-3, 0, 3], windDelay: Math.max(1.6, (n - 1) * .5),
      toys: [], pillow: -1, until: 0, outcomes: [] })
    e.private.bots = s.players.map(() => ({ wait: .4 + .8 * random(s), post: Math.floor(random(s) * 3) }))
    s.players.forEach((p, i) => {
      Object.assign(p, { post: 1, lastPost: -1, turn: 0, played: false, z: i === e.sleeper ? -3 : 2.8 })
    })
  }
}

function stud(e, level) {
  const swing = Math.sin(e.time * 3.2 + level) * .14
  return e.side * (level % 2 ? -2.1 : 1.6) + swing
}

function finish(p, e, goal) {
  p.won = !e.finished
  p.score = goal + Number(p.won)
  p.shield = .55
}

function latch(s, inputs, dt, random) {
  const e = s.event
  s.players.forEach((p, i) => {
    if (p.grips === 10) return
    const bot = i >= s.humans
    const input = bot ? e.time < e.private.wait[i] ? {} :
      { x: clamp(p.target - p.x, .9), action: p.near } : inputs[i] || {}
    // Resolve the fresh press at the position shown before this tick.
    if (!p.stun && input.action) {
      p.turn++
      if (!p.near) p.stun = .3
      else {
        p.anchor = p.target
        p.score = ++p.grips
        p.shield = .24
        if (bot) e.private.wait[i] = e.time + .55 + random(s) * .7
        if (p.grips === 10) {
          p.near = false
          p.vx = 0
          return finish(p, e, 10)
        }
      }
    }
    p.target = stud(e, p.grips)
    const x = input.x || 0
    p.vx = p.stun ? (p.anchor - p.x) * 4 : x ? x * (p.near ? 2.2 : 4.8) : .42 * Math.cos(e.time * 3)
    p.x = clamp(p.x + p.vx * dt, 2.33)
    p.near = !p.stun && Math.abs(p.x - p.target) <= e.reach
  })
  // Same-tick arrivals all receive first place.
  e.finished ||= s.players.some(p => p.won)
}

function feed(s, random) {
  const e = s.event
  e.front = e.private.rocks[e.wave]
  e.next = e.private.rocks[e.wave + 1] || 0
  e.phase = 'play'
  e.progress = 0
  e.private.wait = s.players.map(() => .3 + random(s) * .64)
  for (const p of s.players) p.choice = -1
}

function gobble(s, inputs, random) {
  const e = s.event
  if (e.phase !== 'play') return
  e.progress = Math.min(1, e.time / 1.15 - e.wave + epsilon)
  s.players.forEach((p, i) => {
    if (p.pile === 12 || p.choice !== -1) return
    if (i >= s.humans) {
      if (e.progress >= e.private.wait[i]) p.choice = Number(e.next && p.pile + e.front > 12 && random(s) < .68)
    } else {
      const input = inputs[i] || {}
      if (!!input.action !== !!input.alt) p.choice = Number(!!input.alt)
    }
  })
  if (e.progress < 1) return
  for (const p of s.players) {
    if (p.pile === 12 || p.choice < 0) continue
    if (p.choice) p.pile = Math.max(0, p.pile - 1)
    else if (p.pile + e.front > 12) p.stun = .45
    else {
      p.pile += e.front
      p.shield = .32
    }
    if (p.pile === 12) finish(p, e, 12)
    else p.score = p.pile
  }
  e.finished ||= s.players.some(p => p.won)
  if (!e.next) e.phase = 'end'
  else {
    e.wave++
    feed(s, random)
  }
}

function skateBot(s, p, i) {
  const e = s.event, bot = e.private.bots[i]
  if (bot.wait > e.time) return {}
  let nearest = e.beads[0]
  for (const bead of e.beads) if (distance(p, bead) < distance(p, nearest)) nearest = bead
  const a = i + e.time * 1.25
  const r = s.radius * .55
  const target = p.beads === 6 ? { x: r * Math.cos(a), z: r * Math.sin(a) } : nearest
  const speed = .72 / Math.max(.1, distance(p, target))
  return { x: speed * (target.x - p.x), z: speed * (target.z - p.z) }
}

function scatter(s, bead, random) {
  // Prefer open ice. Close spacing becomes unavoidable near the horn.
  for (let attempt = 0; attempt < 20; attempt++) {
    const a = 2 * Math.PI * random(s), r = Math.sqrt(random(s)) * (s.radius - .2)
    bead.x = r * Math.sin(a)
    bead.z = r * Math.cos(a)
    if (s.players.every(p => distance(p, bead) > .95) &&
        s.event.beads.every(b => b === bead || distance(b, bead) > .8)) break
  }
}

function suds(s, inputs, dt, random) {
  const e = s.event, final = e.time >= 10 - epsilon
  s.radius = 5.3 - .95 * Math.max(0, e.time - 10)
  const sample = e.time >= (e.wave + 1) * .15 - epsilon
  if (sample) e.wave++
  const contenders = s.players.filter(p => p.eligible && p.skins)
  s.players.forEach((p, i) => {
    const input = i < s.humans ? inputs[i] || {} : skateBot(s, p, i)
    const x = input.x || 0, z = input.z || 0
    const speed = 4.6 / Math.max(1, Math.hypot(x, z))
    p.vx = x * speed
    p.vz = z * speed
    p.x += dt * p.vx
    p.z += dt * p.vz
    if (x || z) p.angle = Math.atan2(x, z)
    const r = Math.hypot(p.x, p.z)
    if (r > s.radius) {
      p.x *= s.radius / r
      p.z *= s.radius / r
    }
    const last = p.trail.at(-1)
    if (sample && p.skins && (x || z) && (!last || Math.hypot(last[0] - p.x, last[1] - p.z) > .15)) {
      p.trail.push([p.x, p.z, e.time])
    }
    while (p.trail.length && p.trail[0][2] <= e.time - 2.5) p.trail.shift()
  })
  // A new trail cuts across a rival's path as well as its owner's.
  // Staying on a crossing never charges twice.
  for (const p of s.players) {
    if (!p.skins) continue
    const rim = s.radius - Math.hypot(p.x, p.z)
    if (distance(p, p.marker) >= .45) {
      p.marker = { x: p.x, z: p.z }
      p.rest = 0
    } else p.rest += dt
    let touching = false
    p.danger = final && (rim < .55 || p.rest >= .45)
    for (const q of s.players) {
      for (const [x, z, t] of q.trail) {
        if (e.time - t < .45 - epsilon) continue
        const dx = p.x - x, dz = p.z - z
        if (dx * dx + dz * dz < .42 ** 2) touching = true
        if ((dx + p.vx * .16) ** 2 + (dz + p.vz * .16) ** 2 < .6 ** 2) p.danger = true
      }
    }
    if (!p.shield && (final && (rim < epsilon || p.rest >= .95) || touching && !p.touching)) {
      p.skins = Math.max(final ? 0 : 1, p.skins - 1)
      p.shield = .6
      p.stun = .25
    }
    p.touching = touching
  }
  for (const bead of e.beads) {
    if (Math.hypot(bead.x, bead.z) > s.radius) scatter(s, bead, random)
    const collectors = s.players.filter(p => (p.vx || p.vz) && p.beads < 6 && distance(p, bead) < .73)
    for (const p of collectors) {
      if (!final) p.eligible = true
      p.beads++
      if (!p.won) p.score = p.beads
      const i = s.players.indexOf(p)
      if (i >= s.humans) e.private.bots[i].wait = e.time + .5 + random(s) * .75
    }
    if (collectors.length) scatter(s, bead, random)
  }
  if (!final || e.finished || !contenders.length) return
  const survivors = contenders.filter(p => p.skins)
  if (survivors.length > 1 && s.remaining) return
  e.finished = true
  for (const p of survivors.length ? survivors : contenders) {
    p.score = 7
    p.won = true
  }
}

export function throwNow(e, p) {
  return e.toys.some(t => t.post === p.post && t.ring <= e.time + .7 + epsilon)
}

export function canWind(e, p) {
  return !p.cooldown && e.time <= 13 + epsilon && p.post !== p.lastPost
}

function snoreBot(s, i, random) {
  const e = s.event, p = s.players[i], bot = e.private.bots[i]
  if (i === e.sleeper) {
    const toy = e.toys.find(t => t.ring < e.time + .76)
    if (!toy || p.cooldown) return {}
    // A sleepy bot sometimes reacts too late. Decide once per visible toy.
    if (bot.ring !== toy.ring) {
      bot.ring = toy.ring
      bot.wait = e.time + .12 + random(s) * .88
    }
    return { x: clamp(e.posts[toy.post] - p.x, .9), action: p.post === toy.post && bot.wait <= e.time }
  }
  if (bot.post === p.lastPost) {
    bot.post = (p.lastPost + 1 + Math.floor(random(s) * 2)) % 3
    bot.wait = e.time + 1.8 + random(s) * 1.15
  }
  return { x: clamp(e.posts[bot.post] - p.x, .9), action: p.post === bot.post && bot.wait <= e.time }
}

function snore(s, inputs, dt, random) {
  const e = s.event, sleeper = s.players[e.sleeper]
  const moves = s.players.map((p, i) => i < s.humans ? inputs[i] || {} : snoreBot(s, i, random))
  if (e.time > e.until + epsilon) e.pillow = -1
  e.outcomes = e.outcomes.filter(o => e.time - o.time < .4)
  // Throw against the visible toys before admitting new ones from this tick.
  if (moves[e.sleeper].action && !sleeper.cooldown) {
    sleeper.turn++
    sleeper.cooldown = 1.4
    e.pillow = sleeper.post
    e.until = e.time + .7
    sleeper.played ||= e.toys.some(t => t.post === e.pillow)
  }
  s.players.forEach((p, i) => {
    const input = moves[i]
    if (i !== e.sleeper && input.action && canWind(e, p)) {
      p.lastPost = p.post
      p.played = true
      p.turn++
      p.cooldown = e.windDelay
      e.toys.push({ seat: i, post: p.post, ring: e.time + 1 })
    }
    const x = input.x || 0
    p.vx = x ? 12 * x : clamp(e.posts[p.post] - p.x, 10 * dt) / dt
    p.x = clamp(p.x + p.vx * dt, 3)
    p.post = Math.round(p.x / 3 + 1)
  })
  while (e.toys.length && e.toys[0].ring <= e.time + epsilon) {
    const { seat, post } = e.toys.shift(), hit = post === e.pillow
    e.outcomes.push({ seat, post, hit, time: e.time })
    e.meter += hit ? -2 : 1
    if (hit) {
      sleeper.shield = .4
      s.players[seat].stun = .4
    } else s.players[seat].shield = .4
  }
  if (!s.remaining) s.players.forEach((p, i) => {
    if (!p.played) return
    p.score = 2 + Math.sign(e.meter) * (i === e.sleeper ? -1 : 1)
    p.won = p.score >= 2
  })
}

export function step(s, inputs, dt, random = seeded) {
  s.event.time = 14 - s.remaining
  for (const p of s.players) {
    for (const key of ['stun', 'shield', 'cooldown']) p[key] = p[key] <= dt + epsilon ? 0 : p[key] - dt
  }
  if (s.id === 'latch') latch(s, inputs, dt, random)
  if (s.id === 'suds') suds(s, inputs, dt, random)
  if (s.id === 'gobble') gobble(s, inputs, random)
  if (s.id === 'snore') snore(s, inputs, dt, random)
}

export function cue(s, seat, shared) {
  const e = s.event
  const status = fn => shared ? 'P1 ' + fn(s.players[0], 0) + ' · P2 ' + fn(s.players[1], 1) : fn(s.players[seat], seat)
  if (s.id === 'latch') return status(p => {
    if (p.grips === 10) return p.won ? 'First!' : 'Finish!'
    if (p.stun) return 'Miss'
    return p.near ? 'Latch!' : p.x < p.target ? 'Swing →' : '← Swing'
  })
  if (s.id === 'suds') return status(p => {
    if (p.won) return 'Last!'
    if (!p.eligible) return e.time < 10 ? 'Get bead' : 'Beads'
    if (!p.skins) return 'Duck'
    if (e.time >= 10 && p.rest >= .45) return 'Move!'
    return p.danger ? 'Dodge!' : p.skins + ' left'
  })
  if (s.id === 'gobble') {
    if (e.phase === 'end') return 'Last rock!'
    const pile = status(p => {
      if (p.pile === 12) return p.won ? 'First!' : 'Full'
      if (p.choice !== -1) return p.choice ? 'Spit' : 'Bite'
      return p.pile + '+' + e.front + (p.pile + e.front > 12 ? '!' : '')
    })
    return shared || !e.next ? pile : pile + ' · Next ' + e.next
  }
  if (s.id === 'snore') return status((p, i) => {
    if (p.cooldown) return p.cooldown.toFixed(1) + ' s'
    if (i === e.sleeper) {
      const toy = e.toys.find(t => t.post === p.post) || e.toys[0]
      if (!toy) return 'Watch'
      if (toy.post !== p.post) return toy.post < p.post ? '← Toy' : 'Toy →'
      return throwNow(e, p) ? 'Throw!' : 'Aim'
    }
    if (e.time > 13) return 'Listen'
    return p.post === p.lastPost ? 'Slide' : 'Wind!'
  })
  return ''
}
