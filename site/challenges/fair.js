// Keep the Fair on the Orchard timeline, race bands and voyage seat rotation.
export { random, replayPrivate, raceScores, operator } from './orchard.js'

// Practice builds a fresh ready state before restoring the requested job.
// Only seat-dependent state changes. Keep the course and its seed intact.
export function swapOperator(s, id, reset) {
  if (id === 'silkrun' && s.id === id && s.practice && s.humans === 1 &&
      s.phase === 'ready' && s.event?.tick === 0) {
    const e = s.event
    e.swapped = !e.swapped
    e.solo = Number(e.swapped)
    reset(s)
  }
  return s
}
