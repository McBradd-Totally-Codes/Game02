import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'bridge', title: 'Switch Span', goal: 'Light your switch alongside a teammate!',
    action: 'Link', control: 'move', unit: 'links', lane: false, color: 0x38c8b2,
    targets: [22, 17, 15, 14, 18, 21, 25, 28],
    rule: 'Move into your numbered switch and tap. It stays lit until the switches move. Light at least two together to earn one point per pilot who linked.'
  },
  {
    id: 'rescue', title: 'Pod Patrol', goal: 'Blast each threat with a teammate!',
    action: 'Blast', control: 'move', unit: 'saves', lane: false, color: 0xff825b,
    targets: [22, 18, 14, 14, 18, 22, 26, 30],
    rule: 'Run close and blast the nearest threat before it hits the pod. Two different pilots must hit it to score one point each. Look for a threat with one hit.'
  },
  {
    id: 'duet', title: 'Echo Duet', goal: 'Take turns on the Call and Reply beats!',
    action: 'Pulse', control: 'tap', unit: 'beats', lane: true, color: 0xc096ff,
    targets: [21, 17, 15, 14, 18, 21, 25, 28],
    rule: 'Tap once when your beat lights up. Call goes first, then Reply. Both groups must hit for one point per successful pilot. An early tap misses this round.'
  },
  {
    id: 'forge', title: 'Satellite Forge', goal: 'Supply a part, then let a partner build it!',
    action: 'Panel', primary: 'Panel', secondary: 'Coil', control: 'choice', unit: 'parts',
    lane: true, color: 0xf4b83a, targets: [24, 20, 16, 16, 20, 24, 28, 32],
    rule: 'Supply the part shown or wait to Build its match. One try per order. Each helper earns one point per completed order. Jobs swap each time.'
  }
]

const turn = Math.PI * 2
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const polar = (r, angle) => ({ x: r * Math.cos(angle), z: r * Math.sin(angle) })
export const blastRadius = 1.72

function walk(p, input, dt) {
  const x = input.x || 0, z = input.z || 0
  const length = Math.hypot(x, z)
  if (length > .01) p.angle = Math.atan2(x, z)
  const speed = 5.8 / Math.max(1, length)
  p.vx = x * speed
  p.vz = z * speed
  p.x += p.vx * dt
  p.z += p.vz * dt
  const limit = Math.max(1, Math.hypot(p.x, p.z) / 5.5)
  p.x /= limit
  p.z /= limit
}

function score(p) {
  p.score++
  p.shield = .32
  p.stun = 0
}

function startWave(s, wave, random) {
  const e = s.event
  e.wave = wave
  e.progress = 0
  e.reply = false
  e.linked = false
  const count = s.players.length
  if (s.id === 'bridge') {
    e.angle += (.9 + random(s) * .3) * (random(s) < .5 ? 1 : -1)
    e.pads = s.players.map((_, i) => ({
      ...polar(3.85, e.angle + (i + .5) * turn / count), r: 1.15, lit: false
    }))
  }
  if (s.id === 'rescue') {
    const n = Math.ceil(count / 2)
    e.angle += .9 + random(s) * .5
    e.threats = Array.from({ length: n }, (_, i) => ({
      ...polar(5.55, e.angle + turn * i / n), hits: [], dead: false
    }))
  }
  // The two sides trade jobs. Rotate partners every two orders, including
  // the extra supplier/builder in odd crews. A trio works on one batch.
  const stations = Math.floor(count / 2)
  const parts = s.id === 'forge' ? Array.from({ length: stations }, () => Number(random(s) < .5)) : []
  s.players.forEach((p, i) => {
    p.hit = p.ready = p.scored = p.missed = false
    p.cooldown = p.stun = 0
    const first = (i + wave) % 2 === 0
    if (s.id === 'duet') p.role = first ? 'Call' : 'Reply'
    if (s.id === 'forge') {
      const shift = Math.floor(wave / 2)
      p.station = (Math.floor(i / 2) + (i % 2 ? shift : 0)) % stations
      if (i === stations * 2) p.station = (2 * shift + Math.floor(shift / stations)) % stations
      p.role = first ? 'Supply' : 'Build'
      p.ready = first
      p.part = first ? parts[p.station] : -1
    }
    if (i < s.humans) return
    p.wait = .25 + random(s) * .28
    // Spread late bot reactions across waves. The opening exchange is
    // reliable so a solo pilot can learn what a successful link looks like.
    if (wave === 1 + (i * 2) % 6 && s.id !== 'rescue' && p.role !== 'Supply') p.wait = 3
    if (s.id === 'duet') p.wait += first ? .12 : 1.12
  })
}

export function setup(s, random = seeded) {
  s.event = { total: 0, angle: 0, flash: 0 }
  if (s.id === 'rescue') s.event.pod = polar(1.55, 0)
  const count = s.players.length
  s.players.forEach((p, i) => {
    p.pulse = p.shield = p.vx = p.vz = 0
    if (s.id === 'duet' || s.id === 'forge') {
      p.x = (i - (count - 1) / 2) * Math.min(2, 8 / (count - 1))
      p.z = 2.2
      p.angle = 0
    } else {
      Object.assign(p, polar(3.3, (i + .5) * turn / count))
      p.angle = Math.atan2(-p.x, -p.z)
    }
  })
  startWave(s, 0, random)
}

function bot(s, p, i, dt) {
  if (s.id === 'forge' && !p.ready) return {}
  p.wait -= dt
  if (p.wait > 0 || p.hit) return {}
  if (s.id === 'duet') return { action: p.ready }
  if (s.id === 'forge') return { action: !p.part, alt: !!p.part }
  const bridge = s.id === 'bridge'
  const target = bridge ? s.event.pads[i] : s.event.threats[Math.floor(i / 2)]
  if (!target || target.dead || target.hits?.includes(i)) return {}
  const d = distance(target, p)
  if (d <= (bridge ? .85 : 1.38)) return { action: true }
  const scale = .78 / d
  return { x: (target.x - p.x) * scale, z: (target.z - p.z) * scale }
}

function link(p, pad, input) {
  if (!input.action || pad.lit || p.cooldown) return
  if (distance(p, pad) <= pad.r) p.hit = pad.lit = true
  else p.stun = p.cooldown = .16
}

// Resolve after all inputs. A later partner can complete an earlier press,
// and simultaneous actions get the same result regardless of seat order.
function join(s) {
  const e = s.event
  const participants = s.players.filter(p => p.hit)
  const linked = s.id === 'bridge' ? participants.length >= 2
    : participants.some(p => p.role !== participants[0].role)
  if (!linked) return
  if (!e.linked) e.total++
  e.linked = true
  for (const p of participants) {
    if (!p.scored) score(p)
    p.scored = true
  }
}

function approachPod(e, elapsed, dt) {
  e.pod = polar(1.55, elapsed * .94)
  e.flash = Math.max(0, e.flash - dt)
  if (e.progress >= .9) {
    if (e.threats.some(t => !t.dead)) e.flash = .2
    e.threats = e.threats.filter(t => t.dead)
    return
  }
  for (const t of e.threats) {
    if (t.dead) continue
    const fraction = dt / (1.8 - e.progress * 2 + dt)
    t.x += (e.pod.x - t.x) * fraction
    t.z += (e.pod.z - t.z) * fraction
  }
}

export function nearby(e, p, i) {
  let closest, range = blastRadius
  for (const t of e.threats) {
    if (t.dead || t.hits.includes(i)) continue
    const d = distance(t, p)
    if (d <= range) {
      closest = t
      range = d
    }
  }
  return closest
}

function blast(e, p, i, input) {
  if (!input.action || p.cooldown) return
  p.pulse = .28
  p.cooldown = .42
  const threat = nearby(e, p, i)
  if (threat) (threat.shots ??= []).push(i)
  else p.stun = .18
}

function defend(s) {
  for (const t of s.event.threats) {
    if (!t.shots) continue
    // The closest shots connect first. Rotate priority for exact ties.
    const n = s.players.length
    const rank = i => (i - s.event.wave + n * 2) % n
    t.shots.sort((a, b) => distance(t, s.players[a]) - distance(t, s.players[b]) || rank(a) - rank(b))
    t.hits.push(...t.shots.slice(0, 2 - t.hits.length))
    delete t.shots
    if (t.hits.length < 2) continue
    t.dead = true
    s.event.total++
    for (const i of t.hits) score(s.players[i])
  }
}

function attempt(p, correct) {
  p.hit = correct
  p.ready = false
  p.missed = !correct
  if (!correct) p.stun = .26
}

function assemble(s) {
  for (const p of s.players) {
    if (p.role !== 'Build') continue
    const partners = s.players.filter(q => q.station === p.station && q.role === 'Supply')
    if (partners.every(q => q.missed)) p.missed = true
    const supply = partners.filter(q => q.hit)
    if (!supply.length) continue
    if (p.part < 0) {
      p.part = supply[0].part
      p.ready = true
    }
    if (!p.hit) continue
    if (!p.scored) {
      if (!supply.some(q => q.scored)) s.event.total++
      score(p)
      p.scored = true
    }
    for (const q of supply) {
      if (!q.scored) score(q)
      q.scored = true
    }
  }
}

export function step(s, inputs, dt, random = seeded) {
  const e = s.event
  // Resolve taps against the displayed job, beat or target. Only advance
  // the clock and swap roles after every pilot has used the same prompt.
  s.players.forEach((p, i) => {
    for (const key of ['cooldown', 'stun', 'shield', 'pulse']) p[key] = Math.max(0, p[key] - dt)
    const input = i < s.humans ? inputs[i] || {} : bot(s, p, i, dt)
    if (s.id === 'duet') {
      if (!p.hit && !p.missed && input.action) attempt(p, p.ready)
      return
    }
    if (s.id === 'forge') {
      if (p.ready && (input.action || input.alt)) attempt(p, !(input.action && input.alt) && p.part === Number(!!input.alt))
      return
    }
    walk(p, input, dt)
    if (s.id === 'bridge') link(p, e.pads[i], input)
    else blast(e, p, i, input)
  })
  if (s.id === 'forge') assemble(s)
  else if (s.id === 'rescue') defend(s)
  else join(s)

  const elapsed = 14 - s.remaining
  const interval = s.id === 'forge' ? 1.75 : 2
  const wave = Math.min(14 / interval - 1, Math.floor(elapsed / interval + 1e-8))
  e.progress = Math.min(1, Math.max(0, elapsed / interval - e.wave))
  if (s.id === 'rescue') approachPod(e, elapsed, dt)
  if (wave !== e.wave) return startWave(s, wave, random)
  if (s.id === 'duet') {
    e.reply = e.progress >= .5
    e.progress = e.progress * 2 - Number(e.reply)
    for (const p of s.players) {
      const active = e.reply === (p.role === 'Reply')
      if (!p.hit && active && e.progress > .92) p.missed = true
      p.ready = !p.hit && !p.missed && active && e.progress >= .24
    }
  }
}

export function cue(s, seat, shared) {
  const e = s.event
  function hint(i) {
    const p = s.players[i]
    if (s.id === 'rescue') {
      if (e.threats.every(t => t.dead)) return e.flash ? 'Pod hit!' : 'Wave clear!'
      if (p.cooldown) return 'Recharging'
      if (nearby(e, p, i)) return 'Blast!'
      return e.threats.some(t => !t.dead && !t.hits.includes(i)) ? 'Chase threats' : 'Need a partner'
    }
    if (p.missed) return 'Next round'
    if (p.scored) return s.id === 'forge' ? 'Part built!' : 'Linked!'
    if (p.hit) return 'Waiting'
    if (s.id === 'bridge') {
      const pad = e.pads[i]
      return distance(p, pad) <= pad.r ? 'Link!' : 'Find switch ' + (i + 1)
    }
    if (s.id === 'duet') return p.role + (p.ready ? ' now!' : ' soon')
    if (!p.ready) return 'Wait for part'
    return p.role + (p.part ? ' Coil' : ' Panel')
  }
  return shared ? 'P1 ' + hint(0) + ' · P2 ' + hint(1) : hint(seat)
}
