import { nodes, drops, finish } from './planet.js'

export function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}

const roll = s => 1 + Math.floor(random(s) * 6)
const pipTime = .26

function reveal(b, node) {
  b.seen[node] = true
  for (const next of nodes[node].next) b.seen[next] = true
}

function stage(s, name, seconds) {
  s.board.stage = name
  s.remaining = seconds
}

export function board(s) {
  const initiative = s.players.map(() => roll(s))
  const order = s.players.map((_, i) => (s.leg + i) % s.players.length)
  order.sort((a, b) => initiative[b] - initiative[a])
  const seats = value => s.players.map(() => value)
  s.phase = 'board'
  s.winners = []
  s.board = {
    initiative, order, captain: order[0], votes: s.board?.votes ?? seats(-1),
    die: seats(0), bonus: seats(0), arrived: seats(0), from: s.players.map(p => p.node),
    to: s.players.map(p => p.node), progress: seats(0),
    remaining: seats(0), choices: seats(-1), effects: seats(''),
    seen: s.board?.seen ?? nodes.map(() => false)
  }
  for (const d of drops) reveal(s.board, d)
  reveal(s.board, finish)
  stage(s, s.leg ? 'roll' : 'drop', s.leg ? 5 : 8)
}

function drop(s, inputs) {
  const b = s.board
  s.players.forEach((p, i) => {
    if (b.votes[i] !== -1) return
    const choice = inputs[i]?.choice
    if (choice === 0 || choice === 1) b.votes[i] = choice
    else if (i >= s.humans || !s.remaining) b.votes[i] = Math.floor(random(s) * 2)
    if (b.votes[i] === -1) return
    p.node = drops[b.votes[i]]
    b.from[i] = b.to[i] = p.node
    reveal(b, p.node)
  })
  if (!b.votes.includes(-1)) stage(s, 'roll', 5)
}

function dice(s, inputs) {
  const b = s.board
  for (const i of b.order) {
    if (b.die[i] || (i < s.humans && s.remaining && !inputs[i]?.action)) continue
    b.die[i] = roll(s)
    b.bonus[i] = s.players[i].bonus
    s.players[i].bonus = 0
    b.remaining[i] = b.die[i] + b.bonus[i]
  }
  if (!b.die.includes(0)) {
    if (!b.rolled) {
      b.rolled = true
      s.remaining = .7
    } else if (!s.remaining) beginStep(s)
  }
}

function beginStep(s) {
  const b = s.board
  if (!b.remaining.some(n => n > 0)) return land(s)
  const pending = s.players.some((p, i) =>
    b.remaining[i] && nodes[p.node].next.length > 1 && b.choices[i] < 0)
  if (pending) {
    s.players.forEach((p, i) => {
      if (!b.remaining[i] || nodes[p.node].next.length < 2) return
      for (const route of nodes[p.node].next) {
        let tile = route
        for (let step = 1; step <= b.remaining[i]; step++) {
          b.seen[tile] = true
          if (nodes[tile].next.length > 1) break
          tile = nodes[tile].next[0]
        }
      }
    })
    return stage(s, 'fork', 8)
  }
  s.players.forEach((p, i) => {
    b.from[i] = p.node
    b.to[i] = b.remaining[i] ? nodes[p.node].next[Math.max(0, b.choices[i])] : p.node
    b.progress[i] = 0
    b.choices[i] = -1
    reveal(b, b.to[i])
  })
  stage(s, 'move', pipTime)
}

function choose(s, inputs) {
  const b = s.board
  let waiting = false
  s.players.forEach((p, i) => {
    if (!b.remaining[i] || nodes[p.node].next.length < 2 || b.choices[i] >= 0) return
    const choice = inputs[i]?.choice
    if (choice === 0 || choice === 1) b.choices[i] = choice
    else if (i >= s.humans || !s.remaining) b.choices[i] = Math.floor(random(s) * 2)
    else waiting = true
  })
  if (!waiting) beginStep(s)
}

function advance(s) {
  const b = s.board
  b.progress.fill(1 - s.remaining / pipTime)
  if (s.remaining) return
  for (const i of b.order) {
    if (!b.remaining[i]) continue
    const p = s.players[i]
    p.node = b.to[i]
    b.remaining[i]--
    b.arrived[i]++
    if (p.node === finish) {
      p.laps++
      p.points += 3
      s.launch = true
      b.effects[i] = 'Lap +3 VIP'
    }
  }
  beginStep(s)
}

function land(s) {
  const b = s.board
  const claimed = new Set()
  const arrival = [...b.order].sort((a, other) => b.arrived[a] - b.arrived[other])
  for (const i of arrival) {
    const p = s.players[i]
    const node = nodes[p.node]
    b.from[i] = b.to[i] = p.node
    b.progress[i] = 0
    let effect = ''
    if (node.type === 'energy') {
      s.fuel++
      effect = 'Fuel +1'
    } else if (node.type === 'game') {
      if (claimed.has(p.node)) effect = 'Already claimed'
      else {
        p.points++
        claimed.add(p.node)
        effect = 'VIP +1'
      }
    } else if (node.type === 'boost' || node.type === 'setback') {
      b.to[i] = node.warp
      effect = node.type === 'boost' ? 'Boost' : 'Setback'
      reveal(b, node.warp)
    }
    if (effect) b.effects[i] = [b.effects[i], effect].filter(Boolean).join(' · ')
  }
  stage(s, 'land', 1.5)
}

export function travel(s, inputs) {
  const b = s.board
  const waiting = b.stage === 'drop' || b.stage === 'fork' || b.stage === 'roll' && !b.rolled
  if (waiting && (s.solo || s.local)) s.remaining = b.stage === 'roll' ? 5 : 8
  if (b.stage === 'drop') drop(s, inputs)
  else if (b.stage === 'roll') dice(s, inputs)
  else if (b.stage === 'fork') choose(s, inputs)
  else if (b.stage === 'move') advance(s)
  else {
    b.progress.fill(Math.min(1, (1.5 - s.remaining) * 1.8))
    if (!s.remaining) {
      s.players.forEach((p, i) => { p.node = b.to[i] })
      return true
    }
  }
  return false
}
