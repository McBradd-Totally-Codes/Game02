export function teamLabel(s, seat) {
  if (s.event?.teams) return 'Team ' + (s.players[seat].crew + 1)
  if (s.id === 'snore') return s.event.sleeper === seat ? 'Sleeper' : 'Mice'
  return ''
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
  if (s.players[first].won) {
    if (s.id === 'latch' || s.id === 'gobble') {
      if (tied) return 'First place tie!'
      return mine ? 'You’re first!' : pilots[first] + ' is first!'
    }
    if (s.id === 'suds' && tied) return 'Bubbles tied!'
  }
  if (tied) return 'Round tied!'
  return mine ? 'You win!' : pilots[first] + ' wins!'
}
