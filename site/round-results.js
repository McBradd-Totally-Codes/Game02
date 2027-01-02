import { whaleCrew } from './challenges/fairground.js'
import { familyFor, role } from './challenges/index.js'

const survival = new Set(['lodestone', 'molt', 'faultline', 'knuckle', 'gimbal', 'vane'])
const duelRival = (s, seat) => s.players[seat ^ 1] ?? s.event.rival
const best = s => Math.max(...s.players.map(p => p.score))
const sunlight = score => (score / 10).toFixed(1) + 's'

function dimpleTied(s, p) {
  const rival = s.players[p.rival] ?? s.event.ghost
  return rival.finish != null && Math.floor(p.finish / 24) === Math.floor(rival.finish / 24)
}

export function teamLabel(s, seat) {
  const team = s.players[seat].crew
  if (s.event?.teams?.[team]) return 'Team ' + (team + 1)
  if (s.id === 'skywhale') return 'Pair ' + (1 + (seat >> 1))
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
  if (familyFor(s.id) === 'runways' || s.id === 'batik') {
    const count = s.players.filter(p => p.finish).length
    return count ? count + '/' + s.players.length + ' finished' : 'No finish'
  }
  switch (s.id) {
    case 'clasp': return s.players.filter(p => p.finish).length + '/' + s.players.length + ' freed both'
    case 'tassel': return 'Most cleared · ' + best(s) + '/12'
    case 'pleat': return e.noWinner ? 'No winner' :
      s.players.some(p => p.score && p.finish === e.decided) ? 'First to 16' : 'Last with room'
    case 'guyline': return 'Highest · ' + best(s) + ' notches'
    case 'drumskin': return 'Most launched · ' + best(s) + '/8'
    case 'postmark': {
      const gap = Math.min(...s.players.map(p => p.cm ?? Infinity))
      return Number.isFinite(gap) ? 'Closest · ' + gap + ' cm' : 'No landing'
    }
    case 'skywhale': return 'Best pair · ' + Math.max(...s.players.map((_, i) => whaleCrew(s, i).total)) + ' pumps'
    case 'canopy': return s.players.filter(p => p.score).length + '/' + s.players.length + ' survived'
    case 'turncoat': return 'Most rosettes · ' + best(s)
    case 'cameo': return 'Best pose · ' + best(s) + '/5'
    case 'silkrun': return e.outcome === 'gate' ? 'Through the gate' : e.outcome === 'tag' ? 'Sash caught' : 'Time ran out'
    case 'hatrack': return 'Most collars · ' + best(s)
    case 'sunspool': return 'Most turns · ' + best(s)
    case 'nectar': return 'Most delivered · ' + best(s)
    case 'draft': return 'Most fins · ' + best(s)
    case 'porters':
    case 'irisrain': return s.players.filter(p => p.score).length + '/' + s.players.length + ' survived'
    case 'fanfold': return e.falls + (e.falls === 1 ? ' seam fall' : ' seam falls')
    case 'softstop': {
      const gap = Math.min(...s.players.map(p => p.mm || Infinity))
      return Number.isFinite(gap) ? 'Closest · ' + gap + ' mm' : 'No safe stop'
    }
    case 'corkscrew': return 'Best spin · ' + best(s) * 90 + '°'
    case 'bellows': return e.winner === 'held' ? 'Both stops held' :
      e.winner === 'solo' ? 'Operator broke through' : 'Crew broke through'
    case 'pumice': return 'Farthest · ' + best(s) + ' dm'
    case 'dimple': return s.players.filter(p => p.finish != null).length + '/' + s.players.length + ' cleared both'
    case 'scarline':
    case 'geode':
    case 'drumfoot': return s.players.filter(p => !p.out).length + '/' + s.players.length + ' survived'
    case 'facet': return 'Best haul · ' + best(s)
    case 'prismpress': return 'Best catch · ' + best(s)
    case 'sipper': return 'Most sun · ' + sunlight(best(s))
    case 'tessera': return e.first == null ? 'Most fitted · ' + best(s) + '/4' :
      s.players.filter(p => p.finish).length + '/' + s.players.length + ' maps lit'
    case 'capstan': return s.players.filter(p => p.finish).length + '/' + s.players.length + ' bells up'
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
  if (familyFor(s.id) === 'runways' || s.id === 'batik') return p.finish ?
    (p.score === 6 ? 'First · ' : '') + (p.finish / 60).toFixed(2) + ' s' : 'No finish'
  const help = p.helped ? 'Helped' : 'No help'
  if (survival.has(s.id)) return p.out ? (p.score ? 'Last fall' : 'Out') : p.score ? 'Survived' : 'No win'
  switch (s.id) {
    case 'clasp': return p.cleared + '/2 pins · ' + Math.ceil(p.thread / 60) + ' s left'
    case 'tassel': return p.cleared + '/12 tassels'
    case 'pleat': return p.qualified ? p.cleared + ' beads' + (p.score ? ' · Won' : p.block ? ' · Blocked' : '') : 'Missed entry'
    case 'guyline': return p.height + (p.height === 1 ? ' notch' : ' notches')
    case 'drumskin': return p.count + '/8 kites'
    case 'postmark': return p.cm != null ? p.cm + ' cm' : p.sent == null ? 'No send' : 'Off canopy'
    case 'skywhale': {
      const { own, partner, total } = whaleCrew(s, seat)
      return own + ' + ' + (p.partner < 0 ? 'bot ' : '') + partner + ' = ' + total
    }
    case 'canopy': return p.score ? 'Survived' : p.awake ? 'Out' : 'Missed entry'
    case 'turncoat': return p.catches + (p.catches === 1 ? ' rosette' : ' rosettes')
    case 'cameo': return p.band && p.awake ? 'Zone ' + p.band + (p.facing ? ' + 1 facing' : '') : p.awake ? 'Off dais' : 'No pose'
    case 'silkrun': return jobLabel(s, seat) + ' · ' + (p.score ? 'Won' : p.awake ? 'No win' : 'Idle')
    case 'hatrack': return p.stack + (p.stack === 1 ? ' collar' : ' collars')
    case 'sunspool': return p.score + (p.score === 1 ? ' turn' : ' turns')
    case 'nectar': return p.score + ' delivered'
    case 'draft': return (p.captured ? 'Kept' : jobLabel(s, seat)) + ' · ' + p.score + (p.score === 1 ? ' fin' : ' fins')
    case 'porters':
    case 'irisrain': return p.score ? 'Survived' : p.out ? 'Out' : 'No win'
    case 'fanfold': return jobLabel(s, seat) + ' · ' + (p.score ? 'Won' : p.out ? 'Out' : 'No win')
    case 'softstop': return p.mm ? p.mm + ' mm' : p.hit ? 'Hit' : 'No stop'
    case 'corkscrew': return p.turns * 90 + '°'
    case 'bellows': return jobLabel(s, seat) + ' · ' + p.strokes + (p.strokes === 1 ? ' pump' : ' pumps')
    case 'pumice': return p.score + ' dm'
    case 'dimple':
      if (p.finish == null) return (2 * p.face + p.balls.filter(b => b.seat >= 0).length) + '/4 beads'
      return dimpleTied(s, p) ? 'Duel tied' : p.score ? 'Duel won' : 'Too slow'
    case 'scarline':
    case 'geode': {
      if (!p.out) return 'Survived'
      const hit = s.event.trail.find(h => h.i === seat)
      if (!hit) return 'Out'
      if (s.id === 'geode') return hit.stone < 0 ? 'Missed lift' : 'Hollow stone'
      return hit.cut ? 'Hit fault' : 'Missed cut'
    }
    case 'facet': {
      const hit = s.event.trail[seat]
      return hit.value === -2 ? 'Last ×2' : hit.value ? 'Last +' + hit.value : 'Last miss'
    }
    case 'prismpress': return p.seal < 0 ? 'No seal' : p.preview ? 'Caught' : 'Empty lens'
    case 'sipper': return sunlight(p.score) + ' sun'
    case 'drumfoot': return p.cause || 'Survived'
    case 'tessera': return p.finish ? p.score === 6 ? 'First map' : 'Map lit' : p.fitted + '/4 fitted'
    case 'capstan': return p.finish ? p.score === 5 ? 'First bell' : 'Bell up' :
      Math.floor(p.wound * 100 / (6 * Math.PI)) + '% raised'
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
  if (familyFor(s.id) === 'runways' || s.id === 'batik') {
    if (!winners.length) return 'No finish'
    return tied ? 'First place tie!' : mine ? 'You’re first!' : pilots[first] + ' is first!'
  }
  if (!winners.length) return s.id === 'softstop' ? 'No safe stop' : 'No score'
  if (s.id === 'silkrun') return first === s.event.solo ? 'Courier wins!' : 'Guards win!'
  if (s.id === 'skywhale') return winners.some(i => (i >> 1) !== (first >> 1)) ? 'Pairs tied!' : teamLabel(s, first) + ' wins!'
  if (s.id === 'fanfold') return first === s.event.solo ? 'Operator wins!' : 'Runners win!'
  if (s.id === 'bellows') return s.event.winner === 'held' ? 'Both sides held!' :
    s.event.winner === 'solo' ? 'Operator wins!' : 'Crew wins!'
  if (s.id === 'dimple') {
    if (dimpleTied(s, s.players[first]) && winners.every(i => (i >> 1) === (first >> 1))) return 'Duel tied!'
    if (tied) return winners.length + ' pilots scored!'
    return (mine ? 'You' : pilots[first]) + ' won a duel!'
  }
  if (['scarline', 'geode', 'drumfoot', 'porters', 'irisrain', 'canopy'].includes(s.id)) {
    return tied ? winners.length + ' pilots survived!' : (mine ? 'You' : pilots[first]) + ' survived!'
  }
  if (s.id === 'tessera' && s.event.first == null) return tied ? 'Most fitted tied!' : 'Most fitted · ' + (mine ? 'You' : pilots[first])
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
