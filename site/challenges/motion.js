export const privateRuns = new Set(['corkscrew', 'pumice', 'dimple', 'prismpress', 'sipper', 'tessera', 'capstan',
  'branchline', 'husk', 'windstitch', 'hatrack', 'softstop',
  'clasp', 'tassel', 'pleat', 'batik', 'guyline', 'drumskin', 'postmark', 'skywhale'])
export const pulses = { scarline: 144, geode: 144, facet: 144 }

// Shared between private host replay and the local player's prediction.
// A release later in a tap's frame changes the *next* held direction.
export function frameInput(lane, edges) {
  let tap
  for (const edge of edges) {
    lane.stick = edge
    if (edge.action) tap ??= edge
  }
  const { x = 0, z = 0 } = tap ?? lane.stick
  return { x, z, action: !!tap }
}

// The host has already advanced its clock. An edge stamped at zero acts
// on step one. Revisit only this pilot, never the course or another pilot.
export function replayPrivate(id, e, p, seat, input, advancePrivate) {
  // Direct simulation supplies a complete sample every step. Timed lanes
  // supply an edges array, even while the first packet is still in flight.
  if (!Array.isArray(input?.edges) && !e.private.history?.[seat]) {
    if (e.tick <= 792) advancePrivate(id, e, p, input ?? {}, e.tick)
    return
  }
  const history = e.private.history ??= []
  const lane = history[seat] ??= { frames: new Map(), stick: {}, seq: -1 }
  const { frames } = lane
  const end = Math.min(e.tick, 792)
  if (e.tick <= end) frames.set(e.tick, { edges: [] })
  let from = e.tick
  for (const edge of Array.isArray(input?.edges) ? input.edges : []) {
    if (!Number.isSafeInteger(edge?.seq) || edge.seq < 0 ||
      !Number.isFinite(edge.response) || edge.response < 0) continue
    const at = Math.floor(edge.response * 60 + 1e-8) + 1
    const frame = frames.get(at)
    if (!frame || e.tick - at > 48 || edge.seq <= (frame.seq ?? lane.seq) ||
      frame.edges.some(prev => prev.seq === edge.seq)) continue
    frame.edges.push(edge)
    frame.edges.sort((a, b) => a.seq - b.seq)
    from = Math.min(from, at)
  }
  if (from < e.tick) {
    const before = frames.get(from)
    for (const key of Object.keys(p)) if (!Object.hasOwn(before.pose, key)) delete p[key]
    Object.assign(p, before.pose)
    lane.stick = before.stick
    lane.seq = before.seq
  }
  for (let tick = from; tick <= end; tick++) {
    const frame = frames.get(tick)
    // Dimple Duel, for example, mutates nested bead positions in place.
    frame.pose = structuredClone(p)
    frame.stick = lane.stick
    frame.seq = lane.seq
    const control = frameInput(lane, frame.edges)
    if (frame.edges.length) lane.seq = frame.edges.at(-1).seq
    advancePrivate(id, e, p, control, tick)
  }
  frames.delete(e.tick - 48)
}
