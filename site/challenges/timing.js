import { replayAim } from './trials.js'
import { direction } from './tremors.js'
import { pearl } from './lifelines.js'
import { actionWave, challengeGames, controlsFor, familyFor } from './index.js'

import { privateRuns, pulses } from './motion.js'
import { replayProspect } from './prospectors.js'

const timed = new Set(['trials', 'tremors', 'outposts', 'shipyard', 'pursuit', 'lifelines', 'rimworks', 'prospectors', 'hollows',
  'runways', 'forage', 'squalls', 'loomhouse', 'fairground', 'masque'])
const games = new Map(challengeGames.filter(g => timed.has(familyFor(g.id))).map(g => [g.id, g]))
const privateMotion = new Set(['inlay', 'caliper', 'gondola', 'vapor', ...privateRuns])
const windows = { whisker: 90, spritz: 96, vane: 144, chorus: pearl.live, ...pulses }
// Reserve settling time for the lens, brake and 72-step letter flight.
const single = id => id === 'chorus' || id === 'prismpress' || id === 'softstop' || !!pulses[id]
const fairStation = id => familyFor(id) === 'loomhouse' || familyFor(id) === 'fairground'
const buttons = new Set(['husk', 'softstop', 'drumskin', 'skywhale'])
const tapOnly = id => id === 'whisker' || id === 'chorus' || id === 'prismpress' || buttons.has(id)
const limit = id => id === 'postmark' ? 720 : id === 'softstop' ? 744 : id === 'prismpress' ? 774 : privateMotion.has(id) ? 792 : windows[id]
const tick = seconds => Math.floor(seconds * 60 + 1e-8)
const transit = 48, tolerance = 1 / 60 + 1e-8
const live = phase => phase === 'live' || phase === 'transit'
const contest = id => id === 'whisker' || id === 'spritz'
export const usesTiming = s => s?.phase === 'play' && games.has(s.id)

// A normal first draw starts at zero. After reserving 350 ms each way,
// only six ticks of the transit allowance remain for a delayed first draw.
// A pilot returning later joins the visible shoal where it already is.
export function firstCueAge(id, e) {
  return (id === 'chorus' || pulses[id]) && tick(e.age) > transit - 42 ? e.age : 0
}

function attempt(s, i) {
  const { id, event: e } = s, p = s.players[i]
  // A private action may arrive after the host has moved past the visible
  // opportunity. Replay evaluates availability at the original step.
  const base = games.get(id)
  const tools = privateRuns.has(id) ? base : controlsFor(s, i)
  const control = tools?.control ?? base.control
  const horizontal = !!(base.horizontal || tools?.horizontal)
  const enabled = control === 'move' || control === 'tap' || control === 'choice'
  const wave = actionWave(s, i) ?? (id === 'tiller' ? e.teams[p.crew].wave
    : id === 'knuckle' ? p.hop : e.wave ?? 0)
  const token = privateMotion.has(id) ? e.roundId : e.token ?? null
  return { roundId: e.roundId, decision: s.leg + '/' + id, turn: id + ':' + wave, wave, token, enabled, horizontal }
}

function axes(horizontal, { x = 0, z = 0 }) {
  if (horizontal) z = 0
  const scale = Math.max(1, Math.hypot(x, z))
  return { x: x / scale, z: z / scale }
}

// Keep the host's send clock, each local presentation and all input queues
// out of public snapshots. The host checks elapsed times against receipt
// bounds, but relies on honest reports of the first visible frame.
export function createTiming() {
  let local = [], seats = [], roundId, sent, token, decision
  function reset() {
    local = []
    seats = []
    roundId = token = sent = decision = undefined
  }

  function sync(s, now = performance.now()) {
    if (!usesTiming(s)) {
      if (roundId) reset()
      return false
    }
    const e = s.event
    const start = !roundId || roundId !== e.roundId || decision !== s.leg + '/' + s.id
    if (start) {
      reset()
      decision = s.leg + '/' + s.id
      e.roundId = roundId = crypto.getRandomValues(new Uint32Array(4)).join('-')
      seats = Array.from({ length: s.humans }, () => ({
        seq: -1, held: { x: 0, z: 0 }, queue: [], recent: []
      }))
    }
    if (!start && token === e.token) return false
    if (s.id === 'spritz') for (const lane of seats) lane.held = { x: 0, z: 0 }
    token = e.token
    sent = now
    return true
  }

  // A first glimpse during transit cannot start a clock.
  function present(s, i, input, now = performance.now(), receivedAt = now) {
    if (!usesTiming(s) || !s.event.roundId) {
      local[i] = undefined
      return
    }
    const { id, event: e } = s, a = attempt(s, i), old = local[i]
    // A guest's first station frame may be expensive to draw. Its pose
    // dates from receipt, but the initial stick goes out after the draw.
    const station = fairStation(id)
    const offset = privateMotion.has(id) ? tick(e.time) * 1000 / 60 : firstCueAge(id, e) * 1000
    const at = (station ? receivedAt : now) - offset
    if (a.roundId === old?.roundId && a.turn === old.turn && a.token === old.token) {
      old.observedPhase = e.phase
      old.enabled = a.enabled
      // A queued opening snapshot can also exhaust the six steps left
      // after a 350 ms trip each way. Only catch up during startup, never
      // rewind or skip the end of an already running course.
      if (station && e.phase === 'live' && e.tick <= transit && old.at != null &&
        old.at - at > (transit - 42) * 1000 / 60 + 1e-5) {
        old.at = at
        if (input.x || input.z) {
          old.stick = null
          return capture(i, input, undefined, now)
        }
      }
      return
    }
    local[i] = {
      ...a, id, cue: pulses[id] ? e : null, observedPhase: e.phase, seq: a.roundId === old?.roundId ? old.seq : 0,
      at: e.phase === 'live' ? at : null, history: [], stick: id === 'vane' ? axes(a.horizontal, input) : null
    }
    if (id !== 'vane' && id !== 'whisker' && id !== 'chorus') {
      return capture(i, input, undefined, now)
    }
  }

  // Local prediction uses the same epoch and emitted edges as the host.
  function elapsed(i, now = performance.now()) {
    const v = local[i]
    return v?.at == null || !live(v.observedPhase) ? null : (now - v.at) / 1000
  }

  function capture(i, input, key, now = performance.now()) {
    const v = local[i]
    if (!v) return
    const { id, roundId, decision, turn, wave, token, observedPhase, stick } = v
    const action = key === 'action', alt = key === 'alt', tap = action || alt
    if (observedPhase === 'reveal' || observedPhase === 'warmup' ||
      alt && id !== 'whisker' || tap && !v.enabled ||
      tapOnly(id) && !tap) return
    const next = buttons.has(id) ? { x: 0, z: 0 } : axes(v.horizontal, input)
    if (!tap && stick && next.x === stick.x && next.z === stick.z) return
    v.stick = next
    const m = { type: 'input', roundId, decision, turn, wave, token, observedPhase,
      seq: ++v.seq, ...next, action, alt }
    if (!limit(id)) {
      // The stick remains live through changing hazards, hops and strokes.
      // Only taps belong to the particular action window on the screen.
      if (!tap) {
        m.turn = id + ':steer'
        m.wave = null
      } else if (id === 'knuckle') m.hop = wave
      return m
    }
    if (observedPhase === 'cold') return contest(id) && tap ? m : undefined
    if (!live(observedPhase) || v.at == null || v.locked != null) return
    m.response = elapsed(i, now)
    const t = tick(m.response)
    if (!Number.isFinite(t) || t < 0 || t >= limit(id)) return
    // A faster downlink can deliver a settling snapshot before the
    // predicted tool closes. Report the phase of this on-screen step.
    if (observedPhase === 'transit' && fairStation(id)) m.observedPhase = 'live'
    if (id === 'vane') {
      if (direction(stick) === direction(next)) return
      m.released = direction(next) === -1
      m.fresh = !m.released
    }
    if (id === 'spritz' || pulses[id]) {
      if (v.history.at(-1)?.[0] === t) v.history.pop()
      v.history.push([t, next.x, next.z])
      if (tap) m.history = v.history.slice()
    }
    // Conceal the preview until a valid commitment. The tap carries
    // the complete steering history, so packet arrival cannot steer the tool.
    if (pulses[id] && (!tap || replayProspect(id, v.cue, v.history, t) == null)) return
    if (tap && (contest(id) || single(id) || id === 'postmark')) v.locked = now
    return m
  }

  function prospect(i, event, now) {
    const v = local[i]
    if (!pulses[v?.id] || v.at == null || v.token !== event.token) return null
    const at = tick(((v.locked ?? now) - v.at) / 1000)
    return replayProspect(v.id, event, v.history, Math.min(pulses[v.id] - 1, at))
  }

  function lift(i) {
    const v = local[i]
    return v?.id === 'chorus' && v.locked != null && live(v.observedPhase)
      ? tick((v.locked - v.at) / 1000) : null
  }

  function aim(i, now = performance.now()) {
    const v = local[i]
    if (v?.id === 'spritz' && v.at != null && live(v.observedPhase)) {
      return replayAim(v.history, Math.min(1.6, ((v.locked ?? now) - v.at) / 1000))
    }
  }

  function receive(s, i, m, now = performance.now()) {
    const lane = seats[i]
    if (!usesTiming(s) || !lane || !Number.isInteger(i) || !roundId ||
      s.event.roundId !== roundId || m?.type !== 'input') return false
    const { id, event: e } = s, a = attempt(s, i)
    const { seq, x, z, action, alt, response, observedPhase: phase } = m
    const steering = !limit(id) && !action && !alt
    if (m.roundId !== roundId || m.decision !== a.decision ||
      m.turn !== (steering ? id + ':steer' : a.turn) || m.wave !== (steering ? null : a.wave) ||
      e.phase === 'reveal' || e.phase === 'warmup' ||
      !Number.isSafeInteger(seq) || seq <= lane.seq || lane.queue.length >= 128 ||
      !Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) > 1 + 1e-8 ||
      a.horizontal && z !== 0 || typeof action !== 'boolean' ||
      typeof alt !== 'boolean' || alt && (action || id !== 'whisker') ||
      action && !a.enabled || tapOnly(id) && !action && !alt ||
      buttons.has(id) && (x !== 0 || z !== 0) ||
      id === 'knuckle' && action && m.hop !== a.wave) return false
    const age = (now - sent) / 1000
    if (!Number.isFinite(age) || age < 0) return false
    if (single(id) && (!action || lane.lockToken === a.token)) return false
    // The letter can only be sent once. A steering update from before
    // Send may still be in flight and must replay before the launch.
    if (id === 'postmark' && lane.sendSeq != null && (action || seq >= lane.sendSeq)) return false
    if (phase === 'cold') {
      if (!contest(id) || a.wave !== 0 || !(action || alt) || m.token !== null || response != null ||
        e.phase !== 'cold' && (!live(e.phase) || age > transit / 60 + tolerance)) return false
    } else if (limit(id)) {
      // Precision rounds reserve exactly 48 steps for transit.
      const slack = single(id) || privateRuns.has(id) ? 1e-8 : tolerance
      if (fairStation(id) && phase !== 'live') return false
      if (!live(phase) || !live(e.phase) || !a.token || m.token !== a.token ||
        !Number.isFinite(response) || response < 0 || tick(response) >= limit(id) ||
        response > age + slack || age > response + transit / 60 + slack ||
        (id === 'chorus' || pulses[id]) && tick(e.age) - tick(response) > transit) return false
      if (privateMotion.has(id) && tick(e.time) - tick(response) > transit) return false
      if (pulses[id]) {
        const t = tick(response), h = m.history
        if (!Array.isArray(h) || !h.length || h.length > t + 1 ||
          h.at(-1)?.[0] !== t || h.at(-1)?.[1] !== x || h.at(-1)?.[2] !== z ||
          replayProspect(id, e, h, t) == null) return false
      }
      if (id === 'spritz' && action && (!replayAim(m.history, response) ||
        m.history.some(([, u, v]) => Math.hypot(u, v) > 1 + 1e-8))) return false
      if (id === 'vane' && (m.fresh !== (direction(m) >= 0) || m.released !== !m.fresh)) return false
    } else if (phase !== e.phase || m.token !== a.token || response != null) return false

    // Accept reordered bursts, including late private movement, only when
    // the sequence and elapsed time agree with both neighbors in this cue.
    const { recent } = lane
    const j = recent.findLastIndex(r => r.seq <= seq)
    const before = recent[j], after = recent[j + 1], time = response ?? -1
    if (before?.seq === seq || before?.wave === a.wave && before.time > time ||
      after?.wave === a.wave && after.time < time) return false
    recent.splice(j + 1, 0, { seq, time, wave: a.wave })

    // Only retain fields used by the simulation, never a guest's seat,
    // score, additional edges or other client-supplied state.
    const sample = { seq, x, z, action, alt, turn: m.turn, wave: m.wave,
      token: m.token, response, observedPhase: phase }
    if (id === 'knuckle' && action) sample.hop = a.wave
    if (id === 'vane') Object.assign(sample, { fresh: m.fresh, released: m.released })
    if ((id === 'spritz' || pulses[id]) && action && live(phase)) sample.history = m.history.map(row => row.slice())
    if (single(id)) lane.lockToken = a.token
    if (id === 'postmark' && action) lane.sendSeq = seq
    lane.queue.push(sample)
    return true
  }

  function drain(s) {
    if (!usesTiming(s) || !roundId || roundId !== s.event.roundId) return null
    const { id, event: e } = s
    return seats.map((lane, i) => {
      const a = attempt(s, i), edges = [], queue = lane.queue
      lane.queue = []
      let tap, revision, flick
      for (const m of queue.sort((l, r) => l.seq - r.seq)) {
        // Another pilot may have taken the tool since this tap was queued.
        if (familyFor(id) === 'masque' && m.observedPhase !== e.phase) continue
        if (m.action && !a.enabled || m.wave !== null && a.turn !== m.turn || e.phase === 'reveal' ||
          a.token !== m.token && m.observedPhase !== 'cold') continue
        if (privateMotion.has(id)) {
          if (tick(m.response) > tick(e.time)) lane.queue.push(m)
          else edges.push(m)
          continue
        }
        if (m.seq <= lane.seq) continue
        if ((contest(id) && tap) || (m.response != null && tick(m.response) > tick(e.age))) {
          lane.queue.push(m)
          continue
        }
        lane.seq = m.seq
        // Only a flick before Ride can select center for that tap.
        if (id === 'barkecho' && !tap && Math.abs(m.x) >= .3 &&
          (Math.abs(lane.held.x) < .3 || lane.held.x * m.x < 0)) flick = true
        lane.held = { x: m.x, z: m.z }
        if (m.action || m.alt) tap ??= m
        if (id === 'vane' && (m.fresh || !revision)) revision = m
      }
      if (privateMotion.has(id)) {
        // Only the most recent 48 steps can still receive corrections.
        while (lane.recent.length && tick(lane.recent[0].time) + transit <= tick(e.time)) {
          lane.seq = lane.recent.shift().seq
        }
        return { edges }
      }
      while (lane.recent.length > 1 && lane.recent[1].seq <= lane.seq) lane.recent.shift()
      // An empty object activates Vane's direct simulation fallback. An
      // explicit null token keeps a pre-held direction from committing.
      if (id === 'vane') return revision ?? { token: null }
      if (tap && familyFor(id) === 'masque') {
        // A quick release can arrive in the same frame as a directional
        // Fan or Snare. Keep the attack heading independent of movement.
        return { ...tap, ...lane.held, tapX: tap.x, tapZ: tap.z }
      }
      // Ride, Fill and Hop use the axes at the press. A later release or
      // reversal is already in lane.held for the next simulation step.
      const sample = tap ?? lane.held
      return flick && Math.abs(sample.x) < .3 ? { ...sample, flick } : sample
    })
  }

  return { sync, present, capture, elapsed, aim, lift, prospect, receive, drain, reset }
}
