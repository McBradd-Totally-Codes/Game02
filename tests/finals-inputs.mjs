import assert from 'node:assert/strict'

export async function finals({ game, read, until, move, act, miss }) {
  const { players: [start], event } = await read()
  assert.equal(start.score, 0)
  assert.equal(event.wave, 0)
  assert.ok(!start.out)

  if (game === 'crackle') {
    assert.equal(start.claim, -2)
    assert.ok(!start.wrench)
    const tokens = new Set()
    for (let wave = 0; wave < 4; wave++) {
      const { event: cue } = await until(s => s.event.wave === wave &&
        s.event.phase === (miss ? 'cold' : 'live'))
      if (!miss) {
        assert.ok(cue.token && !tokens.has(cue.token))
        tokens.add(cue.token)
      }
      await act()
      const { players: [pilot] } = await until(s => s.players[0].claim !== -2)
      assert.equal(pilot.claim, miss ? -1 : 0)
    }
    return ({ players: [pilot] }) => assert.equal(pilot.score, miss ? 0 : 8)
  }

  if (game === 'springtail') {
    assert.deepEqual([start.leaf, start.launch, start.queued, start.jump, start.finish], [0, 0, -1, -1, -1])
    const choices = event.gaps.map(gap => gap === 0 ? 0 : 1)
    if (miss) {
      const leaf = event.gaps.findIndex(gap => gap !== 2)
      for (let i = 0; i < leaf; i++) {
        await act(true)
        await until(s => s.players[0].leaf === i + 1)
      }
      await act(choices[leaf] === 0)
      const { players: [pilot] } = await until(s => s.players[0].recover > s.event.time)
      assert.equal(pilot.leaf, leaf)
      return ({ players: [end] }) => {
        assert.equal(end.finish, -1)
        assert.equal(end.score, leaf)
      }
    }
    for (const [i, choice] of choices.entries()) {
      await act(choice === 1)
      const { players: [pilot] } = await until(s => s.players[0].launch === i + 1)
      assert.equal(pilot.jump, choice)
      assert.equal(pilot.leaf, i)
    }
    return ({ players: [pilot], event: result }) => {
      assert.equal(pilot.leaf, 6)
      assert.ok(pilot.finish >= 0)
      const band = Math.floor((pilot.finish + 1e-8) / 0.4)
      assert.equal(pilot.score, band === result.first ? 7 : 6)
    }
  }

  if (game === 'molt') {
    assert.equal(start.anchor, -1)
    if (miss) {
      await act()
      await until(s => s.players[0].anchor === -2)
      return ({ players: [pilot] }) => assert.ok(pilot.out && pilot.score === 0)
    }
    for (let wave = 0; wave < 4; wave++) {
      const { event: storm } = await until(s => s.event.phase === 'reveal' ||
        (s.event.wave === wave && s.event.phase === 'latched'))
      if (storm.phase === 'reveal') break
      const index = storm.shells.findIndex(shell => shell.emblem === storm.emblem)
      const { x, z } = storm.shells[index]
      await move(Math.sign(x), Math.sign(z))
      await until(s => s.players[0].near === index)
      await move(0, 0)
      await act()
      await until(s => s.players[0].anchor === index)
    }
    return ({ players: [pilot] }) => assert.equal(pilot.score, 5)
  }

  assert.equal(game, 'lodestone')
  assert.deepEqual([start.armed, start.links, start.partner], [false, 0, -1])
  if (miss) {
    await move(0, 1)
    await until(s => s.event.time >= 0.2)
    await move(0, 0)
    return ({ players: [pilot] }) => assert.ok(pilot.out && !pilot.armed && pilot.score === 0)
  }
  await move(0, -1)
  await until(s => s.players[0].armed)
  await move(0, 0)
  let lastX = 0
  let lastZ = 0
  let state = await read()
  // A drag dispatched from the final frame can land on the podium instead
  // of the stick. Release before the horn, then watch the actual last snap.
  while (state.phase === 'play' && state.event.phase !== 'reveal' && state.event.time < 13.8) {
    const [pilot] = state.players
    if (pilot.out) break
    if (state.event.phase === 'play' && pilot.target >= 0 && pilot.partner === -1 && !pilot.cooldown) {
      await act()
    }
    const x = Math.abs(pilot.x) > 0.25 ? -Math.sign(pilot.x) : 0
    const z = Math.abs(pilot.z) > 0.25 ? -Math.sign(pilot.z) : 0
    if (x !== lastX || z !== lastZ) {
      await move(x, z)
      lastX = x
      lastZ = z
    }
    state = await until(s => s.event.time > state.event.time || s.phase !== 'play')
  }
  await move(0, 0)
  await until(s => s.phase === 'final' || s.event.phase === 'reveal')
  return ({ players: [pilot] }) => {
    assert.ok(pilot.links > 0)
    assert.equal(pilot.score, 5)
  }
}
