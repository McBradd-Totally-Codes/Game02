import { random } from '../random.js'
export { random }
export { replayPrivate } from './motion.js'

function assign(s, seat) {
  s.event.solo = seat
  s.event.swapped = !!s.practice && seat === 1
  return seat
}

// Called once inside actual setup. Practice and the two voyage rotations
// never advance one another. Keep the seeded order across board legs.
export function operator(s, rng = random) {
  if (s.practice) return assign(s, 0)
  const n = s.players.length
  const start = s.id + 'Start', count = s.id + 'Count'
  s[start] ??= Math.floor(rng(s) * n)
  s[count] ??= 0
  return assign(s, (s[start] + s[count]++) % n)
}

// replayPractice builds a fresh ready state before applying any requested
// swap. The family only needs to rebuild seat-dependent parts of that state.
export function swapOperator(s, id, reset) {
  if (s.id === id && (id === 'draft' || id === 'fanfold') && s.practice &&
      s.humans === 1 && s.phase === 'ready' && s.event?.tick === 0) {
    assign(s, s.event.swapped ? 0 : 1)
    reset(s)
  }
  return s
}

// Only the final host drain knows all the valid finish times. Round to
// fixed 0.4 s bands just as in Outposts, never relative to the first finish.
export function raceScores(players) {
  const bands = players.map(({ finish }) =>
    Number.isInteger(finish) && finish > 0 && finish <= 840 ? Math.floor(finish / 24) : Infinity)
  const first = Math.min(...bands)
  players.forEach((p, i) => {
    p.score = bands[i] === Infinity ? 0 : bands[i] === first ? 6 : 5
  })
  return first !== Infinity
}
