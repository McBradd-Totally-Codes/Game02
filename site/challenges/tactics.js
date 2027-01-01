import { random as seeded } from '../random.js'

export const games = [
  {
    id: 'fault', title: 'Fault Finder', goal: 'Probe the battery where the lit rails cross!',
    action: 'Probe', control: 'move', lane: false, color: 0x28cbb8, unit: 'points',
    rule: 'Step on a scanner to light a row or column early. Both light after 2 seconds. Probe once beside the faulty battery for 2 points, plus 1 if you scanned early. Most points wins.',
    targets: [22, 18, 16, 16, 20, 24, 28, 32]
  },
  {
    id: 'auction', title: 'Scrap Auction', goal: 'Spend two tickets across four lots!',
    action: 'Bid', primary: 'Bid', secondary: 'Pass', control: 'choice', lane: true, color: 0xf8a341, unit: 'points',
    rule: 'Bid one ticket or Pass to save it. Bidders split the lot’s points, rounded down to at least 1 each. You have two tickets for four lots. Most points wins.',
    targets: [9, 9, 9, 8, 10, 12, 14, 16]
  },
  {
    id: 'spore', title: 'Spore Pact', goal: 'Grow together or take the crop alone!',
    action: 'Seed', primary: 'Seed', secondary: 'Pick', control: 'choice', lane: true, color: 0x95d851, unit: 'points',
    rule: 'Decide in secret. All Seed in a plot earns 2 each. A lone picker takes 3. More pickers or a missing vote spoil the crop. Partners rotate each wave. Most points wins.',
    targets: [17, 14, 12, 12, 15, 18, 21, 24]
  },
  {
    id: 'burrow', title: 'Burrow Ambush', goal: 'Escape the cages, then catch the drills!',
    action: '', control: 'steer', horizontal: true, lane: false, color: 0xf38057, unit: 'points',
    rule: 'Steer each wave. Drills dive at 2s and can nudge one hill unseen. Cages snap at 3s. Earn 1 for escaping or catching a drill. Idle pilots sit out. Most points wins.',
    targets: [7, 6, 5, 4, 5, 6, 7, 8]
  }
]

const duration = 3.5
const close = { fault: 3, auction: 2.45, spore: 2.45, burrow: 3 }
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x))

function shuffle(s, random, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

function beds(n, wave) {
  const seats = Array.from({ length: n }, (_, i) => i)
  // Round robin around one anchor. In odd crews rotate the trio instead.
  const plots = []
  if (n % 2) {
    seats.push(...seats.splice(0, 3 * wave % n))
    plots.push(seats.splice(0, 3))
  } else {
    seats.push(...seats.splice(1, wave % (n - 1)))
  }
  while (seats.length) plots.push([seats.shift(), seats.pop()])
  return plots
}

function startWave(s, wave, random) {
  const last = s.event
  const n = s.players.length
  const e = s.event = {
    wave, elapsed: 0, progress: 0, timeLeft: 1, phase: 'play', reveal: 0,
    awards: Array(n).fill(0), locked: Array(n).fill(false), shown: Array(n).fill(-1),
    private: { picks: Array(n).fill(-1), bots: {} }
  }
  if (s.id === 'fault') {
    e.cells = [-1.55, 1.55].flatMap(z => [-1.55, 1.55].map(x => ({ x, z })))
    e.scanners = [{ x: -3.7, z: 0 }, { x: 3.7, z: 0 }]
    e.scanRadius = 1
    e.probeRadius = 1.25
    e.row = e.col = e.fault = -1
    e.private.answer = Math.floor(random(s) * 4)
    e.private.scans = Array(n).fill(false)
  } else if (s.id === 'auction') {
    e.lots = wave ? last.lots : shuffle(s, random, [2, 3, 4, 5])
    e.lot = e.lots[wave]
  } else if (s.id === 'spore') {
    e.beds = beds(n, wave)
  } else {
    e.hills = [-3, 0, 3]
    e.dived = false
    e.private.stick = wave ? last.private.stick : Array(n).fill(0)
    e.private.armed = e.private.stick.map(x => !x)
    e.private.nudged = Array(n).fill(false)
  }
  s.players.forEach((p, i) => {
    p.y = p.angle = p.shield = p.stun = p.vx = p.vz = 0
    if (s.id === 'fault') {
      const angle = Math.floor(i / 2) * Math.PI / Math.ceil(n / 2) + Math.PI / n
      p.x = .83 * Math.sin(angle) * (i % 2 ? 1 : -1)
      p.z = .83 * Math.cos(angle) * (i % 2 ? 1 : -1)
      p.scanned = false
      p.near = -1
    } else if (s.id === 'auction') {
      p.x = (i - (n - 1) / 2) * 1.29
      p.z = 2.35
      if (!wave) p.tickets = 2
    } else if (s.id === 'spore') {
      const plot = e.beds.findIndex(group => group.includes(i))
      p.x = (e.beds.flat().indexOf(i) - (n - 1) / 2) * 1.24 + (plot - (e.beds.length - 1) / 2) * .3
      p.z = 2
    } else {
      p.drill = ((i + wave) % n) % 2 === 0
      p.x = 0
      p.z = p.drill ? 1.8 : -1.8
      p.hill = 1
      p.moved = false
    }
    if (i >= s.humans) {
      const bot = e.private.bots[i] = {
        wait: .36 + random(s) * .6, roll: random(s), side: random(s) < .5 ? -1 : 1,
        scan: random(s) < .64
      }
      if (s.id === 'fault') {
        bot.lapses = wave ? last.private.bots[i].lapses :
          shuffle(s, random, [0, 1, 2, 3]).slice(0, i === s.humans ? 1 : 2)
      } else if (s.id === 'auction') {
        // Take one lot in each tier. Some bidders wait for the second
        // offer, leaving an opportunity to bid against the crowd.
        bot.bids = wave ? last.private.bots[i].bids : [2, 4].map(low => {
          const tier = e.lots.filter(lot => lot === low || lot === low + 1)
          return tier[random(s) < .92 ? 0 : 1]
        })
      } else if (s.id === 'spore') {
        // Push back against habitual pickers. The only evidence is
        // the last public reveal, never this plot's pending decisions.
        const partners = e.beds.find(group => group.includes(i)).filter(j => j !== i)
        const picked = wave && partners.some(j => last.shown[j] === 1)
        bot.pick = bot.roll < (picked ? .74 : .24)
      }
    }
  })
}

export function setup(s, random = seeded) {
  startWave(s, 0, random)
}

function seek(e, p, bot) {
  if (e.elapsed < bot.wait) return {}
  // Read only the public rails. If another pilot scans, still take time to
  // notice it before changing course.
  const ready = e.row >= 0 && e.col >= 0
  if (ready) bot.solveAt ??= e.elapsed + .24
  let goal
  if (ready && e.elapsed >= bot.solveAt) {
    const cell = e.row * 2 + e.col
    goal = e.cells[bot.lapses.includes(e.wave) ? cell ^ 1 : cell]
    if (distance(p, goal) < .9) return { action: true }
  } else if (bot.scan && !p.scanned) {
    goal = e.scanners[p.x < 0 ? 0 : 1]
  } else goal = { x: 0, z: 0 }
  const pace = .78 / Math.max(.4, distance(p, goal))
  return { x: (goal.x - p.x) * pace, z: (goal.z - p.z) * pace }
}

function probe(s, inputs, dt) {
  const e = s.event, secret = e.private
  s.players.forEach((p, i) => {
    const input = i < s.humans ? inputs[i] || {} : seek(e, p, secret.bots[i])
    const x = input.x || 0, z = input.z || 0
    // Brake inside a lit socket so a pilot can react to the probe cue
    // before running through it with a held direction.
    const aligned = e.col >= 0 && e.row >= 0 && p.near === e.row * 2 + e.col
    const pace = (aligned ? 3.35 : 7.2) * dt / Math.max(1, Math.hypot(x, z))
    if (x || z) p.angle = Math.atan2(x, z)
    p.x = clamp(p.x + x * pace, 4.65)
    p.z = clamp(p.z + z * pace, 3)
    if (e.elapsed < 2) {
      const scanner = e.scanners.findIndex(q => distance(q, p) <= e.scanRadius)
      if (scanner === 0) e.row = Math.floor(secret.answer / 2)
      if (scanner === 1) e.col = secret.answer % 2
      if (scanner >= 0) p.scanned = true
    }
    p.near = e.cells.findIndex(q => distance(q, p) <= e.probeRadius)
    if (input.action && !e.locked[i]) {
      secret.picks[i] = p.near
      secret.scans[i] = p.scanned
      e.locked[i] = true
    }
  })
  if (e.elapsed >= 2) {
    e.row = Math.floor(secret.answer / 2)
    e.col = secret.answer % 2
  }
}

function vote(s, inputs) {
  const e = s.event
  s.players.forEach((p, i) => {
    if (e.locked[i]) return
    let pick
    if (i < s.humans) {
      const { action, alt } = inputs[i] || {}
      if (!!action === !!alt) return
      pick = Number(!!alt)
    } else {
      const bot = e.private.bots[i]
      if (e.elapsed < bot.wait * 1.9) return
      if (s.id === 'spore') pick = Number(bot.pick)
      else pick = p.tickets && bot.bids.includes(e.lot) ? 0 : 1
    }
    if (s.id === 'auction' && !pick && !p.tickets) return
    e.private.picks[i] = pick
    e.locked[i] = true
  })
}

function drillBot(e, p, bot) {
  if (e.elapsed < bot.wait) return 0
  if (e.elapsed < bot.wait + .55) return bot.side
  if (e.elapsed < 2.3) return 0
  if (p.drill) return bot.roll < .5 ? 0 : -bot.side
  // Cover the original hill or contest the middle. Never read nudges.
  return bot.roll < .5 && e.elapsed < 2.8 ? -bot.side : 0
}

function steer(s, inputs, dt) {
  const e = s.event, secret = e.private
  s.players.forEach((p, i) => {
    const x = i < s.humans ? inputs[i]?.x || 0 : drillBot(e, p, secret.bots[i])
    const dir = Math.abs(x) > .2 ? Math.sign(x) : 0
    const fresh = dir !== secret.stick[i]
    secret.stick[i] = dir
    if (!dir || fresh) secret.armed[i] = true
    if (!secret.armed[i]) return
    if (p.drill && e.dived) {
      // The dust and every public pilot field stay at the dive point,
      // including on the driver's own screen.
      if (p.moved && dir && fresh && !secret.nudged[i]) {
        secret.picks[i] = 1 + clamp(p.hill + dir - 1, 1)
        secret.nudged[i] = true
      }
      return
    }
    if (dir) {
      p.x = clamp(p.x + clamp(x, 1) * 6 * dt, 3)
      if (Math.abs(p.x) > .3) p.moved = true
      p.hill = 1 + Math.sign(p.x) * Math.round(Math.abs(p.x) / 3)
    }
    if (p.moved) secret.picks[i] = p.hill
    if (p.drill && e.elapsed >= 2) p.x = e.hills[p.hill]
  })
  if (e.elapsed >= 2) e.dived = true
}

function reveal(s) {
  const e = s.event
  e.phase = 'reveal'
  e.shown = e.private.picks.slice()
  if (s.id === 'fault') {
    e.fault = e.private.answer
    e.shown.forEach((pick, i) => {
      if (pick === e.fault) e.awards[i] = e.private.scans[i] ? 3 : 2
    })
  } else if (s.id === 'auction') {
    const bidders = e.shown.filter(pick => pick === 0).length
    e.shown.forEach((pick, i) => {
      if (pick !== 0) return
      s.players[i].tickets--
      e.awards[i] = Math.max(1, Math.floor(e.lot / bidders))
    })
  } else if (s.id === 'spore') {
    for (const group of e.beds) {
      if (group.some(i => e.shown[i] < 0)) continue
      const picks = group.filter(i => e.shown[i] === 1)
      if (!picks.length) for (const i of group) e.awards[i] = 2
      if (picks.length === 1) e.awards[picks[0]] = 3
    }
  } else {
    s.players.forEach((p, i) => {
      if (!p.moved) return
      p.hill = e.shown[i]
      p.x = e.hills[p.hill]
      const contact = s.players.some((q, j) => q.drill !== p.drill && e.shown[j] === p.hill)
      if (p.drill !== contact) e.awards[i] = 1
    })
  }
  s.players.forEach((p, i) => {
    p.score += e.awards[i]
    if (e.awards[i]) p.shield = .45
    else p.stun = .24
  })
}

export function step(s, inputs, dt, random = seeded) {
  const elapsed = 14 - s.remaining + 1e-8
  const wave = Math.min(3, Math.floor(elapsed / duration))
  // A tap during the last frame of a reveal cannot seal the next pick.
  if (wave !== s.event.wave) return startWave(s, wave, random)
  const e = s.event, t = elapsed - duration * wave, deadline = close[s.id]
  e.elapsed = t
  e.progress = Math.min(1, t / duration)
  e.timeLeft = Math.max(0, 1 - t / deadline)
  for (const p of s.players) {
    p.shield = Math.max(0, p.shield - dt)
    p.stun = Math.max(0, p.stun - dt)
  }
  if (e.phase === 'play') {
    if (s.id === 'fault') probe(s, inputs, dt)
    else if (s.id === 'burrow') steer(s, inputs, dt)
    else vote(s, inputs)
    if (t >= deadline) reveal(s)
  }
  e.reveal = Math.max(0, Math.min(1, (t - deadline) / (duration - deadline)))
}

const corners = ['Top left', 'Top right', 'Bottom left', 'Bottom right']

function outcome(s, i) {
  const e = s.event, p = s.players[i]
  if (s.id === 'fault') return corners[e.fault]
  if (e.shown[i] < 0) return s.id === 'burrow' ? 'Idle' : 'Skipped'
  if (s.id === 'auction') {
    if (e.shown[i]) return 'Passed'
    const count = e.shown.filter(pick => pick === 0).length
    return count === 1 ? 'Only bidder' : count + ' bidders'
  }
  if (s.id === 'spore') {
    const group = e.beds.find(group => group.includes(i))
    if (group.some(j => e.shown[j] < 0)) return 'Missing vote'
    if (e.awards[i] === 2) return 'Shared crop'
    if (e.awards[i] === 3) return 'You took the crop'
    return group.some(j => e.awards[j]) ? 'Partner picked' : 'Crop spoiled'
  }
  if (p.drill) return e.awards[i] ? 'Escaped' : 'Caught'
  return e.awards[i] ? 'Caught one' : 'Missed'
}

export function cue(s, seat, shared) {
  const e = s.event
  function prompt(i) {
    const p = s.players[i]
    if (e.phase === 'reveal') {
      const points = '+' + e.awards[i]
      return shared ? points : outcome(s, i) + ' · ' + points
    }
    if (e.locked[i]) return 'Locked'
    if (s.id === 'fault') {
      if (e.row < 0 || e.col < 0) return shared ? 'Scan' : p.scanned ? 'Watch the rails' : 'Scan a side pad'
      if (p.near === e.row * 2 + e.col) return 'Probe!'
      if (!shared) return corners[e.row * 2 + e.col]
      return (e.row ? 'Low' : 'Top') + (e.col ? ' R' : ' L')
    }
    if (s.id === 'auction') {
      if (!p.tickets) return shared ? 'Pass' : 'No tickets · Pass'
      return (shared ? '' : e.lot + ' pts · ') + p.tickets + (p.tickets === 1 ? ' ticket' : ' tickets')
    }
    if (s.id === 'spore') {
      const others = e.beds.find(group => group.includes(i)).filter(j => j !== i)
      return (shared ? 'with ' : 'Grow with ') + others.map(j => 'P' + (j + 1)).join('+')
    }
    if (p.drill && e.dived) return p.moved ? 'Nudge once' : 'Idle'
    const role = p.drill ? 'Drill' : 'Cage'
    if (shared) return role + (p.moved ? ' ' + (p.hill + 1) : '')
    return role + (p.moved ? ' · Hill ' + (p.hill + 1) : ' · Steer now!')
  }
  return shared ? 'P1 ' + prompt(0) + ' · P2 ' + prompt(1) : prompt(seat)
}
