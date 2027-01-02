import assert from 'node:assert/strict'

// Practice seed with adjacent transfer routes and a seven-drop bead win.
export const seeds = { clasp: 3 / 16, tassel: 3 / 16, pleat: 3 / 16, batik: 3 / 16 }

export async function drive({ game, miss, read, until, move, act }) {
  const wait = test => until(({ players: [p], event }) => test(p, event))
  const initial = await read()
  const start = initial.players[0]
  const trace = []

  async function select(slot) {
    const { players: [p] } = await read()
    if (p.slot === slot) return
    await move(Math.sign(slot - p.slot), 0)
    await wait(p => p.slot === slot)
    await move(0, 0)
    await wait(p => !p.held && !p.turn)
  }

  if (game === 'clasp') {
    // Remove each cap onto a matching single, then return both pairs.
    assert.deepEqual(start.stacks, [[1], [3, 1], [4, 0], [0], [2, 2]])
    for (const [from, to] of [[1, 0], [2, 3], [0, 2], [3, miss ? 4 : 1]]) {
      await select(from)
      await act()
      const lifted = await wait(p => p.hook.length)
      assert.equal(lifted.players[0].slot, from)
      const bundle = lifted.players[0].hook
      await select(to)
      await act()
      const { players: [p] } = await wait(p => !p.hook.length)
      assert.equal(p.slot, to)
      trace.push({ from, to, bundle, observed: p.tick, strike: p.strike, pins: p.cleared })
    }
  } else if (game === 'tassel') {
    // Join the opening pair beside the arm. Prefer a connected run
    // that can clear now, then the shorter and nearer matching flute.
    const turn = (from, to) => (to - from + 9) % 6 - 3
    for (let i = 0; i < 4; i++) {
      const { players: [p] } = await read()
      const motif = p.queue[0]
      const run = stack => stack.length - stack.findLastIndex(m => m !== motif) - 1
      const matches = p.stacks.map((stack, slot) => {
        const neighbors = [1, 5].map(offset => p.stacks[(slot + offset) % 6])
        const linked = neighbors.filter(other => other[stack.length - 1] === motif)
        const count = run(stack) + linked.reduce((n, other) => n + run(other), 0)
        return { stack, count, delta: turn(p.slot, slot) }
      }).filter(({ stack }) => stack.length < 4 && stack.at(-1) === motif)
        .sort((a, b) => b.count - a.count || a.stack.length - b.stack.length ||
          Math.abs(a.delta) - Math.abs(b.delta))
      const target = i === 0 ? matches.find(m => Math.abs(m.delta) === 1) : matches[0]
      assert.ok(target, 'No visible matching flute for ' + motif)
      // Turn the opposite way on the missed opening. Leave that flute
      // beneath the arm as the automatic feeds fill the overhang.
      const delta = miss ? -target.delta : target.delta
      const slot = (p.slot + delta + 6) % 6
      if (delta) {
        await move(Math.sign(delta), 0)
        await wait(q => q.slot === slot)
        await move(0, 0)
        await wait(q => !q.turn && !q.held)
      }
      const { players: [ready] } = await wait(p => !p.cooldown)
      assert.equal(ready.feeds, i)
      assert.equal(ready.slot, slot)
      assert.equal(ready.queue[0], motif)
      assert.equal(ready.stacks[slot].at(-1) === motif, !miss)
      await act()
      const { players: [fed] } = await wait(p => p.feeds > i)
      assert.equal(fed.slot, slot)
      assert.equal(fed.feeds, i + 1)
      assert.ok(fed.feed > ready.tick && fed.feed < ready.tick + ready.drop)
      trace.push({ slot, motif, tick: fed.feed, cleared: fed.cleared })
      if (miss || fed.finish) break
    }
  } else if (game === 'pleat') {
    // Flip the opening pair to extend the row at the bottom. The wrong
    // pocket takes the original order and blocks the next delivery.
    assert.deepEqual(start.stacks, [[1], [1], [], [-1, 0]])
    assert.deepEqual(start.pair, [0, 1])
    const placements = miss ? [[1, false]] :
      [[2, true], [1, false], [0, true], [0, true], [1, false], [2, true], [1, true]]
    for (const [i, [slot, flip]] of placements.entries()) {
      await select(slot)
      const { players: [ready] } = await read()
      assert.equal(ready.deliveries, i)
      assert.ok(ready.drop > 8, 'Too late to choose bead order')
      if (flip) {
        await act()
        const { players: [p] } = await wait(p => p.flip > ready.flip)
        assert.deepEqual(p.pair, ready.pair.slice().reverse())
      }
      const { players: [p] } = await wait(p => p.deliveries > i)
      assert.equal(p.slot, slot)
      assert.ok(p.qualified)
      trace.push({ slot, flip, tick: 60 * p.deliveries, cleared: p.cleared })
    }
  } else {
    assert.equal(game, 'batik')
    if (miss) {
      await move(1, 0)
      await wait(p => p.cleared > 0)
    } else {
      // Aim for the nearest dry stitch, allowing for the shuttle's coast.
      // Eight directions work with digital keys as well as analog sticks.
      let state = initial
      let direction
      while (!state.players[0].finish && state.event.tick < 780) {
        const { players: [p], event } = state
        const distance = q => Math.hypot(q.x - p.x, q.z - p.z)
        const target = event.patches.filter((_, i) => !(p.mask & (1 << i)))
          .sort((a, b) => distance(a) - distance(b))[0]
        const angle = Math.atan2(target.z - p.z - 9 * p.vz, target.x - p.x - 9 * p.vx)
        const next = Math.round(angle * 4 / Math.PI)
        if (direction !== next) {
          direction = next
          await move(Math.cos(next * Math.PI / 4), Math.sin(next * Math.PI / 4))
          trace.push({ tick: event.tick, direction, mask: p.mask })
        }
        state = await wait((q, e) => q.finish || e.tick >= event.tick + 5)
      }
    }
    await move(0, 0)
  }

  return ({ players: [p], event }) => {
    const evidence = JSON.stringify({ game, miss, trace, result: p })
    assert.equal(event.tick, 840, evidence)
    assert.equal(event.phase, 'reveal', evidence)
    if (game === 'clasp') {
      assert.deepEqual(trace.map(t => t.pins), [0, 0, 1, miss ? 1 : 2], evidence)
      assert.equal(p.score, miss ? 0 : 2 + Math.ceil(p.thread / 60), evidence)
      assert.ok(miss ? !p.thread && !p.finish : p.finish === trace.at(-1).strike, evidence)
    } else if (game === 'tassel') {
      assert.deepEqual(trace.map(t => t.cleared), miss ? [0] : [4, 4, 8, 12], evidence)
      assert.equal(p.spill, miss, evidence)
      assert.equal(p.score, miss ? 0 : 12, evidence)
      assert.equal(p.finish, miss ? null : trace.at(-1).tick, evidence)
      if (miss) assert.ok(p.feeds > trace.length && p.stacks[trace[0].slot].length === 4, evidence)
    } else if (game === 'pleat') {
      assert.deepEqual(trace.map(t => t.cleared), miss ? [0] : [3, 3, 6, 6, 9, 9, 16], evidence)
      assert.equal(miss ? p.block : p.finish, miss ? 120 : 420, evidence)
      assert.equal(p.score, miss ? 0 : 5, evidence)
    } else {
      assert.equal(p.cleared, miss ? 1 : 8, evidence)
      assert.equal(p.mask, miss ? 1 << 5 : 255, evidence)
      assert.ok(miss ? !p.finish && !p.score : p.finish && [5, 6].includes(p.score), evidence)
    }
  }
}
