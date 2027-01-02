import { advanceInstrument } from './trials.js'
import { direction } from './tremors.js'
import { stepGondola, stepVapor } from './outposts.js'
import { pearl } from './lifelines.js'
import { firstCueAge } from './timing.js'

import { privateRuns, pulses, frameInput } from './motion.js'
import * as rimworks from './rimworks.js'
import * as prospectors from './prospectors.js'
import * as hollows from './hollows.js'
import * as runways from './runways.js'
import * as forage from './forage.js'
import * as squalls from './squalls.js'
import * as loomhouse from './loomhouse.js'
import * as fairground from './fairground.js'

const simulate = new Map([rimworks, prospectors, hollows, runways, forage, squalls, loomhouse, fairground]
  .flatMap(f => f.games.filter(g => privateRuns.has(g.id)).map(g => [g.id, f.advancePrivate])))
const instruments = new Set(['inlay', 'caliper', 'gondola', 'vapor', ...privateRuns])
const duration = { whisker: 90, spritz: 96, vane: 144, chorus: pearl.live, ...pulses }
const tick = seconds => Math.floor(seconds * 60 + 1e-8)
export const usesPrediction = id => instruments.has(id) || id in duration

// Local changes are already chronological. Apply them once, at the same
// fixed steps as host replay, independently of display refresh and sync rate.
function advance(id, event, lane, end) {
  const p = lane.player
  while (lane.tick < end) {
    if (privateRuns.has(id)) {
      const edges = []
      while (lane.edges.length && tick(lane.edges[0].response) <= lane.tick) edges.push(lane.edges.shift())
      simulate.get(id)(id, event, p, frameInput(lane, edges), ++lane.tick)
      continue
    }
    let action = false
    while (lane.edges.length && tick(lane.edges[0].response) <= lane.tick) {
      lane.stick = lane.edges.shift()
      action ||= lane.stick.action
    }
    const { x, z } = lane.stick
    const input = { x, z, action }
    lane.tick++
    if (id === 'gondola') stepGondola(p, input, lane.tick)
    else if (id === 'vapor') stepVapor(p, input, lane.tick)
    else advanceInstrument(id, event, p, input, 1 / 60)
  }
  return p
}

// Forecast only the local stations. The host screen must conceal
// rivals just as a remote screen does, even before the first play frame.
export function postmarkView(state, local) {
  if (state.id !== 'postmark' || !state.event || state.event.phase === 'reveal') return state
  const { seed, ...view } = state
  const { private: hidden, ...event } = state.event
  view.event = event
  view.players = state.players.map((p, i) => local.includes(i) ? p : fairground.maskPostmark(p))
  return view
}

export function createPrediction(timing) {
  let lanes = []

  function record(i, m) {
    const lane = lanes[i]
    if (!lane || lane.round !== m.roundId || lane.wave !== m.wave) return
    if (lane.player) {
      lane.edges.push(m)
      if ((lane.id === 'prismpress' || lane.id === 'softstop' || lane.id === 'postmark') && m.action) lane.locked = true
    }
    else if (m.fresh) lane.fin = direction(m)
    else if (m.action || m.alt) {
      if (lane.id === 'whisker' && m.observedPhase === 'cold' && !lane.warning) lane.warning = true
      else {
        lane.locked = true
        if (pulses[lane.id]) lane.lockTick = tick(m.response)
      }
    }
  }

  // Keep the host snapshot intact. Only local instruments use prediction.
  // A reveal always replaces the preview with the host's settled result.
  function view(state, local, now = performance.now()) {
    const { id, event: e } = state
    const motion = instruments.has(id)
    if (!usesPrediction(id) || e.phase === 'reveal') return state
    const event = { ...e }, players = state.players.slice()
    for (const i of local) {
      const p = players[i], wave = e.wave ?? 0
      let lane = lanes[i]
      if (!lane || lane.round !== e.roundId || lane.wave !== wave || pulses[id] && lane.token !== e.token) {
        lane = lanes[i] = { id, round: e.roundId, wave, token: e.token }
        // A pilot joining the view late starts at the pose in this snapshot.
        // Replaying from zero would carry them along a moving tray twice.
        if (motion) Object.assign(lane, {
          player: structuredClone(p), tick: Math.min(792, tick(e.time)), stick: {}, edges: []
        })
      }
      // The first frame of a new cue precedes present(). Never reuse the
      // preceding clock, even if a client missed the short reveal between.
      const age = lane.shown && lane.token === e.token ? timing.elapsed(i, now) : null
      lane.shown = true
      lane.token = e.token
      if (age == null && e.phase === 'transit') continue
      if (motion) {
        const end = age == null ? lane.tick : Math.min(792, tick(age))
        event.tick = end
        event.time = end / 60
        event.phase = end < 792 ? 'live' : 'transit'
        players[i] = advance(id, event, lane, end)
        if ((id === 'prismpress' || id === 'softstop' || id === 'postmark') && lane.locked) players[i] = { ...players[i], locked: true }
        continue
      }
      const pilot = players[i] = { ...p }
      if (lane.locked) pilot.locked = true
      if (lane.warning) pilot.warning = true
      if (age == null) {
        if (e.phase === 'live') event.age = firstCueAge(id, e)
        continue
      }
      if (id === 'chorus') pilot.liftTick = timing.lift(i)
      event.age = age
      event.phase = tick(age) < duration[id] ? 'live' : 'transit'
      if (pulses[id] && !p.out) {
        if (lane.locked) pilot.lockTick = lane.lockTick
        if (id !== 'geode' || local.length === 1) pilot.aim = timing.prospect(i, e, now)
      }
      if (id === 'spritz' && !p.locked) pilot.aim = timing.aim(i, now) ?? p.aim
      if (id === 'vane' && lane.fin != null && !p.out) {
        pilot.fin = lane.fin
        pilot.angle = (2 - lane.fin) * Math.PI / 2
      }
    }
    return { ...state, event, players }
  }

  return { record, view, reset() { lanes = [] } }
}
