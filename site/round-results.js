import { role } from './challenges/index.js'

const survival = new Set(['lodestone', 'molt', 'faultline', 'knuckle', 'gimbal', 'vane'])
const duelRival = (s, seat) => s.players[seat ^ 1] ?? s.event.rival

export function teamLabel(s, seat) {
  const team = s.players[seat].crew
  if (s.event?.teams?.[team]) return 'Team ' + (team + 1)
  if (s.id === 'snore') return s.event.sleeper === seat ? 'Sleeper' : 'Mice'
  return ''
}

export function jobLabel(s, seat) {
  const job = role(s, seat)
  return job.charAt(0).toUpperCase() + job.slice(1)
}

// Describe the objective even when no eligible pilot earned points.
export function roundDetail(s) {
  const e = s.event
  switch (s.id) {
    case 'wake':
    case 'glimmer':
    case 'reefway': return e.reason
    case 'sluice': return e.reason + ' · ' + e.goals + '/8 in'
    case 'chime': return 'Buoys · ' + e.teams.map(t => t.total).join(' / ')
    case 'parcelwing': return 'Mail value · ' + e.teams.map(t => t.total).join(' / ')
    case 'bore': return e.first == null ? 'Most cleared · ' + Math.max(...e.teams.map(t => t.chips)) + '/18' :
      e.teams.filter(t => t.finish).length + '/' + e.teams.length + ' pods free'
    case 'rebound': return 'Leaks · ' + e.teams.map(t => t.leaks).join(' / ')
    case 'seedling': return s.players[e.gardener].lost ? 'Seed lost' : s.players[e.gardener].home ?
      s.players.filter(p => p.home).length + '/' + s.players.length + ' home' : 'Seed missed the arch'
    case 'relayreef': return e.stolen ? 'Gauge stolen' : e.delivered ? 'Gauge delivered' : 'Time ran out'
    case 'mothrun': return 'Catches · ' + e.teams.filter(t => t.finish).length + '/' + e.teams.length
    case 'chorus': return e.total + (e.total === 1 ? ' pearl each' : ' pearls each')
    default: return ''
  }
}

// Describe the pilot's own result independently of the round or VIP winner.
export function pilotResult(s, seat) {
  const p = s.players[seat]
  const help = p.helped ? 'Helped' : 'No help'
  if (survival.has(s.id)) return p.out ? (p.score ? 'Last fall' : 'Out') : p.score ? 'Survived' : 'No win'
  switch (s.id) {
    case 'chime':
    case 'parcelwing':
    case 'rebound':
    case 'bore': return jobLabel(s, seat) + ' · ' + help
    case 'wake':
    case 'glimmer':
    case 'reefway':
    case 'sluice': {
      const result = p.parked ? 'Docked' : !p.helped ? 'No help' : p.caught ?
        (p.score ? 'Caught · Won' : 'Caught') : p.score ? 'Won' : 'Helped'
      return jobLabel(s, seat) + ' · ' + result
    }
    case 'seedling': return jobLabel(s, seat) + ' · ' + (p.home ? 'Home' : p.lost ? 'Stuck' : 'Left behind')
    case 'relayreef': return (p.slot === 0 ? 'Carrier' : 'Receiver') + ' · ' + help
    case 'mothrun': return !p.helped ? 'No help' : p.score ? 'Caught moth' : 'Moth escaped'
    case 'chorus': return p.score ? 'Shared catch' : 'No catch'
    case 'choir': return p.found ? 'Found!' : p.samples + '/3 forks'
    case 'dewdrop': return p.score + (p.score === 1 ? ' drop' : ' drops') + ' · ' + p.lost + ' lost'
    case 'hem': return (p.fitted ? 'Fitted · ' : 'No fit · ') + p.percent
    case 'luggage': return p.reunited ? 'All reunited' : p.correct + '/4 correct'
    case 'crackle': return p.score / 2 + (p.score === 2 ? ' wrench' : ' wrenches')
    case 'springtail': return p.finish >= 0 ? 'Delivered' : p.leaf + '/6 leaves'
    case 'inlay': return p.quality.replaceAll('0', '').length + '/60 marks'
    case 'caliper': {
      const exact = p.dishes.filter(([x, y], i) => x === s.event.model[i][0] && y === s.event.model[i][1])
      return exact.length + '/4 matched'
    }
    case 'whisker':
      if (p.won) return duelRival(s, seat).won ? 'Duel tied' : 'Duel won'
      return p.claim >= 0 ? 'Too slow' : p.tick >= 0 ? 'Wrong pick' : 'Missed'
    case 'spritz': return p.score + '/5 plugs'
    case 'gondola': return p.finish != null ? 'Reached tower' : p.tray + '/4 trays'
    case 'vapor': return p.finish != null ? 'Escaped' : 'Caught'
    case 'tiller':
    case 'warren':
    case 'snail':
    case 'ember':
    case 'lung':
    case 'copper': return p.helped ? 'Helped' : 'No help'
    default: return ''
  }
}

export function roundTitle(s, pilots, seat, shared) {
  const { winners } = s
  const [first] = winners
  const tied = winners.length > 1
  const mine = !shared && first === seat
  if (s.phase === 'final' && !s.practice) {
    if (tied) return 'Shared VIP!'
    return mine ? 'You’re VIP!' : pilots[first] + ' is VIP!'
  }
  if (!winners.length) return 'No score'
  if (s.event?.winner === 'solo' || s.event?.winner === 'crew') {
    const crew = { wake: 'Pumps', glimmer: 'Scouts', reefway: 'Skiffs', sluice: 'Launchers' }[s.id]
    if (crew) return s.event.winner === 'solo' ? jobLabel(s, s.event.solo) + ' wins!' : crew + ' win!'
  }
  if (s.id === 'seedling') return 'Seedling home!'
  if (s.id === 'relayreef') return 'Pump restored!'
  if (s.id === 'chorus') return 'Shared catch!'
  if (s.id === 'mothrun') {
    const count = s.event.teams.filter(t => t.finish).length
    return count === 1 ? teamLabel(s, first) + ' caught it!' : count + ' moths caught!'
  }
  if (s.id === 'rebound' && s.event.teams[0].leaks === s.event.teams[1].leaks) return 'Docks tied!'
  if (s.id === 'hem' || s.id === 'luggage') {
    const fit = s.id === 'hem'
    const count = s.players.filter(p => fit ? p.fitted : p.reunited).length
    if (!count) return fit ? 'No fits' : 'No perfect sets'
    return count + (count === 1 ? ' pilot' : ' pilots') + (fit ? ' fitted!' : ' matched all!')
  }
  if (s.id === 'choir' && s.event.first < 0) return tied ? 'Best survey tied!' : 'Best survey · ' + (mine ? 'You' : pilots[first])
  if (survival.has(s.id)) {
    const fell = s.players[first].out
    if (tied) return fell ? 'Last fall tied!' : 'Shared survival!'
    if (fell) return mine ? 'You win!' : pilots[first] + ' wins!'
    return (mine ? 'You' : pilots[first]) + ' survived!'
  }
  if (s.id === 'vapor') return tied ? winners.length + ' pilots escaped!' : (mine ? 'You' : pilots[first]) + ' escaped!'
  if (s.id === 'whisker') {
    if (duelRival(s, first).won && winners.every(i => (i >> 1) === (first >> 1))) return 'Duel tied!'
    if (tied) return winners.length + ' pilots scored!'
    return (mine ? 'You' : pilots[first]) + ' won a duel!'
  }
  if (s.id === 'gondola' && s.event.first == null) return 'Farthest crossing'

  // Count distinct winning teams, not the number of helpers on the podium.
  if (s.event?.teams?.length) {
    const team = s.players[first].crew
    if (winners.some(i => s.players[i].crew !== team)) return 'Teams tied!'
    return teamLabel(s, first) + ' wins!'
  }
  if (s.id === 'snore') {
    if (!s.event.meter) return 'Sides tied!'
    return s.event.meter > 0 ? 'Mice win!' : 'Sleeper wins!'
  }
  const p = s.players[first]
  if (p.won && (s.id === 'latch' || s.id === 'gobble') ||
      s.id === 'choir' && p.found || s.id === 'springtail' && p.finish >= 0 ||
      s.id === 'gondola' && p.finish != null) {
    if (tied) return 'First place tie!'
    return mine ? 'You’re first!' : pilots[first] + ' is first!'
  }
  if (s.id === 'suds' && p.won && tied) return 'Bubbles tied!'
  if (tied) return 'Round tied!'
  return mine ? 'You win!' : pilots[first] + ' wins!'
}
