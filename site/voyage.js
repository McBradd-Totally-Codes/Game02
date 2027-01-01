import { games } from './catalog.js'
import { newTurn, forecast, pass, buy, challenge, cost, price, kind, exit,
  raid, prize, log, late, items, distance, gateOpen, team } from './circuit.js'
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
    offers: seats(''), gear: seats(0), extra: seats(0),
    seen: s.board?.seen ?? nodes.map(() => false)
  }
  if (!s.practice) newTurn(s)
  for (const d of drops) reveal(s.board, d)
  reveal(s.board, finish)
  stage(s, s.leg ? 'roll' : 'drop', 8)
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
  if (!b.votes.includes(-1)) stage(s, 'roll', 8)
}

export function loadout(p) {
  const list = [{item:'', label:'No item'}]
  p.gear.forEach((item,index) => {
    if (item === 'dial') {
      for (let face = 1; face <= 6; face++) list.push({item,index,face,label:'Dial ' + face})
    } else if (item !== 'guard' || !p.guard) list.push({item,index,label:items[item][0]})
  })
  return list
}

function dice(s, inputs) {
  const b = s.board
  for (const i of b.order) {
    if (b.die[i]) continue
    const p = s.players[i], options = loadout(p)
    if (inputs[i]?.alt) b.gear[i] = (b.gear[i]+1) % options.length
    if (i < s.humans && !inputs[i]?.action) {
      if (s.remaining) continue
      b.gear[i] = 0
    }
    if (i >= s.humans) {
      const target = distance(s,p.node,s.circuit.core) - p.bonus
      const ideal = s.leg && p.credits >= price(s) ? options.findIndex(o => o.face === target) : -1
      b.gear[i] = ideal > 0 ? ideal : options.findIndex(o => o.item && o.item !== 'dial')
      if (b.gear[i] < 0) b.gear[i] = 0
    }
    const option = options[b.gear[i]]
    b.die[i] = option.face || roll(s)
    b.bonus[i] = p.bonus
    p.bonus = 0
  }
  if (b.die.includes(0)) return
  if (b.rolled) {
    if (!s.remaining) beginStep(s)
    return
  }
  // Resolve gear together in initiative order, independent of network timing.
  b.rolled = true
  // A Magnet can break a Guard, changing the list of usable items mid-roll.
  const committed = s.players.map((p,i) => loadout(p)[b.gear[i]])
  for (const i of b.order) {
    const p = s.players[i]
    const {item,index} = committed[i]
    if (!item) continue
    p.gear.splice(index,1)
    if (item === 'twin') b.extra[i] += roll(s)
    if (item === 'tow') {
      b.towed ??= {}
      b.towed[team(s,i)] = true
      b.extra[i] += 2
      b.extra[i ^ 1] += 2
    }
    if (item === 'snare') {
      s.circuit.traps.push({id:p.node,owner:i})
      log(s,i,'Snare armed')
    }
    if (item === 'guard') p.guard = true
    if (item === 'magnet') raid(s,i)
  }
  b.remaining = b.die.map((n,i) => n + b.bonus[i] + b.extra[i])
  s.remaining = .8
}

function beginStep(s) {
  const b = s.board
  if (!b.remaining.some(Boolean)) return land(s)
  let pending = false
  s.players.forEach((p,i) => {
    if (!b.remaining[i] || nodes[p.node].next.length < 2 || b.choices[i] >= 0) return
    pending = true
    for (const lane of [0,1]) {
      for (const id of forecast(s,p.node,lane,b.remaining[i]).path) b.seen[id] = true
    }
  })
  if (pending) return stage(s,'fork',8)
  s.players.forEach((p,i) => {
    b.from[i] = p.node
    b.to[i] = b.remaining[i] ? exit(s,p.node,Math.max(0,b.choices[i])) : p.node
    b.progress[i] = 0
    b.choices[i] = -1
    reveal(b,b.to[i])
  })
  stage(s,'move',pipTime)
}

function autoPick(s,i) {
  const b = s.board, p = s.players[i]
  if (b.offers[i] === 'core') return 0
  if (b.offers[i]) {
    const reserve = p.credits >= price(s) && distance(s,p.node,s.circuit.core) <= b.remaining[i] + 6
    return Number(i < s.humans || reserve && p.credits - cost(s,p.node) < price(s))
  }
  const values = [0,1].map(lane => {
    const route = forecast(s,p.node,lane,b.remaining[i],i)
    const end = route.path.at(-1)
    const tile = kind(s,end)
    // Distance from the dock to itself measures the next lap, not this purchase.
    const dock = route.dock && p.credits >= price(s)
    return (route.drone ? 4 : 0) + (dock ? 12 : -distance(s,end,s.circuit.core)*.45)
      + (route.path.some(id => gateOpen(s,id)) ? 4 : 0) + (tile === 'energy' ? 3 : tile === 'setback' && !p.guard ? -6 : 0)
      + random(s)*2
  })
  return Number(values[1] > values[0])
}

function choose(s, inputs) {
  const b = s.board, stop = b.stage === 'stop'
  let waiting = false
  s.players.forEach((p,i) => {
    if (stop ? !b.offers[i] : !b.remaining[i] || nodes[p.node].next.length < 2) return
    if (b.choices[i] >= 0) return
    const choice = inputs[i]?.choice
    if (choice === 0 || choice === 1) b.choices[i] = choice
    else if (i >= s.humans || !s.remaining) b.choices[i] = autoPick(s,i)
    else waiting = true
  })
  if (waiting) return
  if (stop) {
    for (const i of b.order) if (b.choices[i] === 0) buy(s,i)
    b.choices.fill(-1)
    b.offers.fill('')
  }
  beginStep(s)
}

function advance(s) {
  const b = s.board
  b.progress.fill(1 - s.remaining / pipTime)
  if (s.remaining) return
  const moving = b.order.filter(i => b.remaining[i])
  for (const i of moving) {
    const p = s.players[i]
    p.node = b.to[i]
    b.remaining[i]--
    b.arrived[i]++
    if (p.node === finish) {
      p.laps++
      p.points += 3
      s.launch = true
      p.credits += 6
      log(s,i,'Lap +6 cr')
    }
  }
  for (const i of moving) b.offers[i] = pass(s,i)
  if (b.offers.some(Boolean)) stage(s,'stop',8)
  else beginStep(s)
}

function land(s) {
  const b = s.board, c = s.circuit
  const claimed = new Set()
  const arrival = [...b.order].sort((a,other) => b.arrived[a] - b.arrived[other])
  for (const i of arrival) {
    const p = s.players[i], id = p.node
    const tile = kind(s,id)
    b.from[i] = b.to[i] = id
    b.progress[i] = 0
    if (id === c.secret) {
      p.credits += 8
      c.secret = -1
      log(s,i,'Hidden cache +8')
    }
    const payout = late(s) ? 6 : 3
    if (tile === 'energy') {
      s.fuel++
      p.assists++
      log(s,i,'Fuel +1')
    } else if (tile === 'game') {
      if (claimed.has(id)) log(s,i,'Prize taken')
      else {
        p.points++
        claimed.add(id)
        prize(s,i,s.mode === 'chart' ? 7 : 5 + Math.floor(random(s)*6))
      }
    } else if (tile === 'boost' || tile === 'setback') {
      if (tile === 'setback') {
        if (!prize(s,i,-payout)) continue
        p.hits++
      } else log(s,i,'Boost')
      b.to[i] = nodes[id].warp
      reveal(b,b.to[i])
    } else if (tile === 'switch') {
      c.nextSun = (c.sun + 2) % 4
      log(s,i,'Gate shifted')
    } else if (tile === 'cache' && p.gear.length < 3 && s.leg+1 < s.lineup.length) {
      const item = s.mode === 'chart' ? 'dial' : ['twin','guard','magnet','snare'][Math.floor(random(s)*4)]
      p.gear.push(item)
      log(s,i,items[item][0] + ' stored')
    } else if (tile === 'theft') raid(s,i)
    else if (tile === 'battle') {
      if (!claimed.has(id)) {
        for (const pilot of s.players) {
          const fee = Math.min(pilot.credits,3)
          pilot.credits -= fee
          c.bank += fee
        }
        claimed.add(id)
      }
      log(s,i,'Pot ' + c.bank + ' cr')
    } else if (tile !== 'start' && tile !== 'sun') prize(s,i,payout)
  }
  challenge(s)
  // Check partners after jumps, slips and Guard. Two Tows still pay once.
  if (s.mode === 'pairs' && b.towed) {
    for (const i of b.order) {
      if (!b.towed[team(s,i)] || b.to[i] !== b.to[i ^ 1]) continue
      s.players[i].credits += 6
      log(s,i,'Tow together +6 cr')
    }
  }
  if (s.mode === 'chart' && s.leg+1 < s.lineup.length) stage(s,'vote',8)
  else stage(s,'land',2)
}

function vote(s,inputs) {
  const b = s.board
  s.players.forEach((_,i) => {
    if (b.choices[i] >= 0) return
    const vote = inputs[i]?.choice
    if ([0,1].includes(vote)) b.choices[i] = vote
    else if (i >= s.humans || !s.remaining) b.choices[i] = Math.floor(random(s)*2)
  })
  if (b.choices.includes(-1)) return
  const count = b.choices.reduce((a,n) => a+n,0)
  if (count*2 > b.choices.length || (count*2 === b.choices.length && b.choices[b.captain])) {
    const next = s.leg + 1
    ;[s.lineup[s.leg],s.lineup[next]] = [s.lineup[next],s.lineup[s.leg]]
    s.round = s.lineup[s.leg]
    s.id = games[s.round].id
  }
  stage(s,'land',2)
}

export function travel(s, inputs) {
  const b = s.board
  const waiting = ['drop','fork','stop','vote'].includes(b.stage) || b.stage === 'roll' && !b.rolled
  if (waiting && (s.solo || s.local)) s.remaining = 8
  if (b.stage === 'drop') drop(s, inputs)
  else if (b.stage === 'vote') vote(s, inputs)
  else if (b.stage === 'roll') dice(s, inputs)
  else if (b.stage === 'fork' || b.stage === 'stop') choose(s, inputs)
  else if (b.stage === 'move') advance(s)
  else {
    b.progress.fill(Math.min(1,(2 - s.remaining) * 1.8))
    if (!s.remaining) {
      s.players.forEach((p,i) => { p.node = b.to[i] })
      return true
    }
  }
  return false
}
