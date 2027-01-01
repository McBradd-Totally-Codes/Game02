// Match rules shared by the host, route planner and 3D board.
import { nodes } from './planet.js'

export const modes = {
  orbit: ['Orbit', 'Full tour · Moving cores, duels and surprise awards'],
  chart: ['Charted', 'Vote on games · Set prizes, limited shops and a core for most steps'],
  pairs: ['Wingmates', 'Pair up · Pool scores and launch together with a tow'],
  flash: ['Flash', 'Five turns · Loaded wallets, twin dice and immediate duels']
}
export const items = {
  twin: ['Twin', 'Roll twice', 8],
  snare: ['Snare', 'Trap this spot', 5],
  dial: ['Dial', 'Choose 1–6', 6],
  magnet: ['Magnet', 'Take up to 6 cr from a leader', 7],
  guard: ['Guard', 'Block the next hit', 4],
  tow: ['Tow', 'Both pilots move +2', 6]
}
export const gates = [25, 26, 28, 31]
export const bypass = [7, 11, 18, 23]
export const regions = ['Palm', 'Glacier', 'Crater', 'Candy']
export const stores = [9, 15, 21, 27]
export const coreStops = [6, 12, 16, 1, 8, 18, 20, 4]
const droneStops = [5, 13, 19, 2]
export const awards = { miles:'Most steps', assists:'Most bolts', visits:'Most shop buys', wins:'Most wins', hits:'Most setbacks' }
export const late = s => s.leg >= s.lineup.length - 3
export const team = (s, i) => s.mode === 'pairs' ? Math.floor(i / 2) : i
export const zone = s => regions[s.circuit.sun]
export const price = s => s.mode === 'flash' || late(s) ? 12 : 20
export const shopItem = (s, id) => {
  const stock = s.mode === 'pairs' ? ['tow','dial','guard','magnet','twin'] : ['twin','dial','guard','magnet','snare']
  return stock[(stores.indexOf(id) + s.leg) % stock.length]
}
export const cost = (s, id) => Math.ceil(items[shopItem(s,id)][2] / (late(s) ? 2 : 1))
function shopOpen(s,id,p) {
  const index = stores.indexOf(id)
  return index >= 0 && s.leg+1 < s.lineup.length && (s.mode !== 'chart' || s.circuit.stock[index] > 0)
    && (!p || p.gear.length < 3 && p.credits >= cost(s,id))
}
export const gateOpen = (s, id) => id === gates[s.circuit.sun]
export const exit = (s, id, lane = 0) => gateOpen(s,id) ? bypass[s.circuit.sun] : nodes[id].next[lane]
export const kind = (s,id) => gateOpen(s,id) ? 'sun' : nodes[id].type
export const tileNames = {
  plain:'+3 cr', energy:'+1 fuel', game:'Prize', boost:'Jump', setback:'Slip −3', start:'Lap +6',
  fork:'+3 cr', cache:'Gear', switch:'Shift gate', battle:'Pot', theft:'Raid', sun:'Sun +6'
}

export function tileName(s,id) {
  const tile = kind(s,id)
  if (late(s) && ['plain','fork'].includes(tile)) return '+6 cr'
  if (late(s) && tile === 'setback') return 'Slip −6'
  if (tile === 'cache' && s.leg === s.lineup.length-1) return '+6 cr'
  return tileNames[tile]
}

export function distance(s, from, target) {
  const queue = [from], seen = new Set()
  const dist = { [from]: 0 }
  for (const id of queue) {
    for (let j = 0; j < nodes[id].next.length; j++) {
      const next = exit(s,id,j)
      if (next === target) return dist[id] + 1
      if (seen.has(next) || next === from) continue
      seen.add(next)
      dist[next] = dist[id] + 1
      queue.push(next)
    }
  }
  return Infinity
}

// Plan one segment, leaving later junctions to the pilot. A stop is triggered
// even when passing through, whereas a pad only fires on the final step.
export function forecast(s, id, lane, steps, seat) {
  const path = []
  while (path.length < steps) {
    id = exit(s, id, path.length ? 0 : lane)
    path.push(id)
    if (nodes[id].next.length > 1) break
  }
  const dock = path.includes(s.circuit.core)
  const drone = path.includes(s.circuit.drone)
  const p = s.players[seat]
  const shop = path.some(n => shopOpen(s,n,p))
  const trap = s.circuit.traps.some(t => path.includes(t.id) && (!p || team(s,t.owner) !== team(s,seat)))
  const guard = p?.guard && !trap
  const tile = kind(s,id)
  const landing = tile === 'boost' || tile === 'setback' && !guard ? nodes[id].warp : id
  const heat = s.circuit.flare && inCrater(landing)
  let end = tileName(s,id)
  if (path.length < steps) end = 'Fork'
  else if (heat) end = guard && tile !== 'setback' ? 'Guard' : 'Heat −8'
  else if (tile === 'setback' && guard) end = 'Guard'
  else if (tile === 'cache' && p?.gear.length === 3) end = late(s) ? '+6 cr' : '+3 cr'
  const via = trap ? 'Trap' : dock ? 'Core' : drone ? 'Pip' : shop ? 'Shop' : path.some(n => gateOpen(s,n)) ? 'Sun' : ''
  return {path, dock, shop, drone, detail: via && !end.startsWith(via) ? via + ' · ' + end : end}
}

export function prepare(s, mode) {
  s.mode = Object.hasOwn(modes,mode) ? mode : 'orbit'
  const flash = s.mode === 'flash'
  if (flash) {
    s.lineup = s.lineup.slice(0,5)
    s.fuelGoal = Math.ceil(s.fuelGoal * s.lineup.length / s.done.length)
  }
  for (const p of s.players) Object.assign(p, {
    cores: flash ? 1 : 0, credits: flash ? 42 : 20,
    gear: s.mode === 'chart' ? ['dial','twin','guard'] : [flash ? 'twin' : s.mode === 'pairs' ? 'tow' : 'dial'],
    guard:false, miles:0, assists:0, visits:0, wins:0, hits:0
  })
  s.circuit = {
    core:6, stock:stores.map(() => 2), traps:[], secret:-1, sun:1, nextSun:2, drone:-1, carrier:-1, expires:-1, finder:-1,
    awards:[], log:[], round:[], bank:0
  }
}

export function standings(s) {
  const rows = []
  s.players.forEach((p,i) => {
    const id = team(s,i)
    const row = rows[id] ??= {seats:[], cores:0, credits:0, points:0}
    row.seats.push(i)
    for (const key of ['cores','credits','points']) row[key] += p[key]
  })
  return rows.sort(compare)
}
const compare = (a,b) => b.cores-a.cores || b.credits-a.credits || b.points-a.points
export const champions = s => {
  const rows = standings(s)
  return rows.filter(row => !compare(rows[0],row)).flatMap(row => row.seats)
}

export function newTurn(s) {
  const c = s.circuit
  c.log = []
  c.flare = s.mode !== 'chart' && s.leg % 4 === 3
  c.round = []
  c.duel = []
  c.stake = 0
  c.sides = []
  c.secret = s.mode === 'chart' ? -1 : [2,24,27,3,7,13,15,19,21][s.seed % 9]
  c.finder = -1
  c.sun = s.leg ? c.nextSun : 1
  c.nextSun = (c.sun + 1) % 4
  if (s.leg > c.expires) c.carrier = -1
  if (c.carrier < 0 && s.leg < s.lineup.length-1) {
    // Spawn in front of the pilot bringing up the rear.
    const last = standings(s).at(-1).seats[0]
    const spot = s.players[last].node
    c.drone = s.leg ? droneStops.slice().sort((a,b) => distance(s,spot,a)-distance(s,spot,b))[0] : 5
  } else c.drone = -1
  if (s.mode !== 'chart' && s.leg === s.lineup.length-3) {
    const rows = standings(s)
    if (compare(rows[0],rows.at(-1))) {
      for (const row of rows.filter(row => !compare(row,rows.at(-1)))) {
        for (const i of row.seats) {
          s.players[i].credits += 8
          log(s,i,'Catch-up +8')
        }
      }
    }
  }
}

export function log(s, i, text) {
  s.circuit.log.push([i,text])
  s.board.effects[i] = text
}

export function prize(s, i, amount) {
  const p = s.players[i]
  if (amount < 0 && p.guard) {
    p.guard = false
    log(s,i,'Guard saved you')
    return false
  }
  const delta = Math.max(-p.credits, amount * (s.circuit.carrier === i ? 2 : 1))
  p.credits += delta
  log(s,i,(delta >= 0 ? '+' : '') + delta + ' cr')
  return true
}

export function raid(s, i) {
  const target = standings(s).flatMap(row => row.seats)
    .find(j => team(s,j) !== team(s,i) && s.players[j].credits > 0)
  if (target === undefined) return log(s,i,'No credits to take')
  const rival = s.players[target]
  if (rival.guard) {
    rival.guard = false
    log(s,target,'Guard blocked raid')
    return log(s,i,'Raid blocked')
  }
  const amount = Math.min(6,rival.credits)
  rival.credits -= amount
  s.players[i].credits += amount
  log(s,target,'Raided −' + amount)
  log(s,i,'Raid +' + amount)
}

export function pass(s, i) {
  const c = s.circuit, p = s.players[i]
  const id = p.node
  p.miles++
  if (id === c.drone) {
    c.finder = i
    c.drone = -1
    log(s,i,'Pip challenge!')
  } else if (c.carrier >= 0 && team(s,c.carrier) !== team(s,i) &&
      !s.board.remaining[c.carrier] && s.players[c.carrier].node === id && !s.board.swapped) {
    log(s,c.carrier,'Pip switched!')
    c.carrier = i
    s.board.swapped = true
    log(s,i,'Caught Pip!')
  }
  const trap = c.traps.findIndex(t => t.id === id && team(s,t.owner)!==team(s,i))
  if (trap >= 0) {
    const [{owner}] = c.traps.splice(trap,1)
    const before=p.credits
    if (prize(s,i,-5)) {
      const loot=before-p.credits
      s.players[owner].credits+=loot
      log(s,owner,'Snare +'+loot)
    }
  }
  if (gateOpen(s,id)) prize(s,i,6)
  if (id === c.core) {
    if (s.board.openingBuyers?.includes(i)) log(s,i,'Turn 1 · One core per pilot')
    else if (p.credits >= price(s)) return 'core'
    else log(s,i,'Need ' + (price(s)-p.credits) + ' cr')
  }
  if (shopOpen(s,id,p)) return 'shop'
  return ''
}

export function buy(s,i) {
  const c = s.circuit, p = s.players[i], id = p.node
  if (s.board.offers[i] === 'core') {
    if (c.core !== id) return log(s,i,'Core already sold')
    const n = c.carrier === i && p.credits >= 2*price(s) ? 2 : 1
    p.credits -= n * price(s)
    p.cores += n
    if (s.mode === 'flash' && !s.leg) (s.board.openingBuyers ??= []).push(i)
    c.core = coreStops[(coreStops.indexOf(id)+1) % coreStops.length]
    log(s,i,'+' + n + (n === 1 ? ' core!' : ' cores!'))
  } else {
    if (s.mode === 'chart') {
      const index = stores.indexOf(id)
      if (!c.stock[index]) return log(s,i,'Sold out')
      c.stock[index]--
    }
    const item = shopItem(s,id)
    p.credits -= cost(s,id)
    p.gear.push(item)
    p.visits++
    log(s,i,items[item][0] + ' stored')
  }
}

// The landing colours create asymmetric team challenges without changing
// any minigame controls or scoring. Averages let one pilot face a larger side.
export const inCrater = id => id >= 13 && id <= 17 || id >= 28 && id <= 30

export function challenge(s) {
  const c = s.circuit
  const seats = s.board.order
  if (c.flare) {
    for (const i of seats) {
      if (!inCrater(s.board.to[i])) continue
      const p=s.players[i]
      if (p.guard) {
        p.guard=false
        log(s,i,'Guard blocked heat')
      } else {
        const loss=Math.min(8,p.credits)
        p.credits-=loss
        c.bank+=loss
        log(s,i,'Flare −'+loss)
      }
    }
  }
  c.sides = s.players.map(p => ['setback','battle','theft','switch'].includes(kind(s,p.node)) ? 1 : 0)
  if (late(s) || s.mode === 'flash') {
    for (const i of seats) {
      const j = seats.find(j => team(s,j) !== team(s,i) && s.board.to[i] === s.board.to[j])
      if (j !== undefined) {
        c.duel = [i,j]
        break
      }
    }
  }
}

export function settle(s, final) {
  const c = s.circuit, ps = s.players
  const best = Math.max(...ps.map(p => p.score))
  const top = s.board.order.filter(i => ps[i].score === best)
  const mean = side => {
    const players = ps.filter((_,i) => c.sides[i] === side)
    return players.reduce((n,p) => n+p.score,0) / players.length
  }
  const sideWin = new Set(c.sides).size > 1 ? Math.sign(mean(1)-mean(0)) : 0
  c.sideWin = sideWin ? Number(sideWin > 0) : -1
  c.paidPot = best ? Math.floor(c.bank/top.length) : 0
  c.round = ps.map((p,i) => {
    const won = p.score === best && best > 0
    if (won) p.wins++
    // Dew Divers banks one credit per returned drop, regardless of rank.
    const base = s.id === 'dewdrop' ? p.score
      : won ? 10 : 2 + Math.floor(5 * ps.filter(q => q.score < p.score).length / (ps.length-1))
    const teamBonus = sideWin && c.sides[i] === Number(sideWin > 0) ? 3 : 0
    const pot = won ? c.paidPot : 0
    p.credits += base + teamBonus + pot
    return base + teamBonus + pot
  })
  if (best) c.bank %= top.length
  if (c.duel.length) {
    const [i,j] = c.duel.sort((a,b) => ps[b].score-ps[a].score)
    const stake = ps[i].score === ps[j].score ? 0 : Math.min(s.mode === 'flash' ? 10 : 5, ps[j].credits)
    c.stake = stake
    ps[i].credits += stake
    ps[j].credits -= stake
    c.round[i] += stake
    c.round[j] -= stake
  }
  if (c.finder >= 0) {
    c.carrier = top.includes(c.finder) ? c.finder : top[0]
    c.expires = s.leg + 3
  }
  if (final) {
    const pool = Object.keys(awards)
    const list = s.mode === 'chart' ? ['miles'] : []
    const available = pool.filter(key => ps.some(p => p[key] > 0))
    while (s.mode !== 'chart' && available.length && list.length < (s.mode === 'flash' ? 1 : 2)) {
      s.seed = (Math.imul(s.seed,1664525) + 1013904223) >>> 0
      list.push(available.splice(Math.floor(s.seed / 4294967296 * available.length),1)[0])
    }
    for (const stat of list) {
      const record = Math.max(...ps.map(p => p[stat]))
      if (!record) continue
      const seats = ps.flatMap((p,i) => p[stat] === record ? [i] : [])
      for (const i of seats) ps[i].cores++
      c.awards.push({stat,seats})
    }
  }
}
