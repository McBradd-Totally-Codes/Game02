export function teamLabel(s, seat) {
  if (s.event?.teams) return 'Team ' + (s.players[seat].crew + 1)
  if (s.id === 'snore') return s.event.sleeper === seat ? 'Sleeper' : 'Mice'
  return ''
}

// Describe the pilot's own result independently of the round or VIP winner.
export function pilotResult(s, seat) {
  const p = s.players[seat]
  switch (s.id) {
    case 'choir': return p.found ? 'Found!' : p.samples + '/3 forks'
    case 'dewdrop': return p.score + (p.score === 1 ? ' drop' : ' drops') + ' · ' + p.lost + ' lost'
    case 'hem': return (p.fitted ? 'Fitted · ' : 'No fit · ') + p.percent
    case 'luggage': return p.reunited ? 'All reunited' : p.correct + '/4 correct'
    case 'lodestone':
    case 'molt': return p.out ? (p.score ? 'Last fall' : 'Out') : p.score ? 'Survived' : 'No win'
    case 'crackle': return p.score / 2 + (p.score === 2 ? ' wrench' : ' wrenches')
    case 'springtail': return p.finish >= 0 ? 'Delivered' : p.leaf + '/6 leaves'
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
  if (s.id === 'hem' || s.id === 'luggage') {
    const fit = s.id === 'hem'
    const count = s.players.filter(p => fit ? p.fitted : p.reunited).length
    if (!count) return fit ? 'No fits' : 'No perfect sets'
    return count + (count === 1 ? ' pilot' : ' pilots') + (fit ? ' fitted!' : ' matched all!')
  }
  if (s.id === 'choir' && s.event.first < 0) return tied ? 'Best survey tied!' : 'Best survey · ' + (mine ? 'You' : pilots[first])
  if (s.id === 'lodestone' || s.id === 'molt') {
    const fell = s.players[first].out
    if (tied) return fell ? 'Last fall tied!' : 'Shared survival!'
    if (fell) return mine ? 'You win!' : pilots[first] + ' wins!'
    return (mine ? 'You' : pilots[first]) + ' survived!'
  }

  // Count distinct winning teams, not the number of helpers on the podium.
  if (s.event?.teams) {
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
      s.id === 'choir' && p.found || s.id === 'springtail' && p.finish >= 0) {
    if (tied) return 'First place tie!'
    return mine ? 'You’re first!' : pilots[first] + ' is first!'
  }
  if (s.id === 'suds' && p.won && tied) return 'Bubbles tied!'
  if (tied) return 'Round tied!'
  return mine ? 'You win!' : pilots[first] + ' wins!'
}
