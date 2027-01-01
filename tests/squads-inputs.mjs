import assert from 'node:assert/strict'

export async function squads({ game, read, until, move, act, miss }) {
  const team = state => state.event.teams[state.players[0].crew]
  const wait = async cue => team(await until(state => cue(team(state))))
  const initial = await read()
  const start = team(initial)
  assert.equal(start.wave, 0)
  assert.equal(start.score, 0)
  assert.equal(initial.players[0].helped, false)
  assert.equal(initial.players[0].score, 0)
  if (game === 'snail') {
    assert.equal(start.completed, 0)
    assert.equal(start.finish, null)
    assert.equal(start.moved, false)
  }
  if (game === 'ember') {
    assert.equal(start.embers, 2)
    assert.equal(start.lane, 0)
  }
  if (game === 'lung') {
    assert.equal(start.sealed, 0)
    assert.equal(start.leak, false)
    assert.equal(start.in, '')
  }
  if (game === 'copper') {
    assert.equal(start.feeds, 0)
    assert.equal(start.goal, null)
    assert.equal(start.puck, null)
    assert.equal(start.fired, false)
  }

  // A center catch requires a deliberate flick before returning to neutral.
  async function steer(field, target) {
    await move(target || 1, 0)
    await wait(t => t[field] === (target || 1))
    if (target === 0) {
      await move(0, 0)
      await wait(t => t[field] === 0)
    }
  }

  let elapsed = 1.8
  let sealed = 0
  let feeds = 0
  let goal = null
  try {
    if (game === 'lung' && miss) {
      await wait(t => t.age >= 1.4)
      await act(true)
      await wait(t => t.in === 'miss' && t.leak)
    }
    if (game === 'snail') {
      for (let wave = 0; wave < (miss ? 1 : 5); wave++) {
        const bend = await wait(t => t.wave === wave && t.phase === 'trim')
        await steer('lane', miss ? (bend.groove === 1 ? -1 : 1) : bend.groove)
        const end = await wait(t => t.wave !== wave || t.phase === 'run')
        await move(0, 0)
        if (miss) {
          assert.equal(end.duration, 2.6)
          break
        }
        assert.equal(end.tip, false)
        assert.ok([1.8, 2.2].includes(end.duration))
        elapsed += end.duration
      }
    }
    if (game === 'ember') {
      for (let wave = 0; wave < (miss ? 2 : 4); wave++) {
        const crossing = await wait(t => t.wave === wave && t.phase === 'cross')
        const lane = miss ? crossing.vent : -crossing.vent
        await steer('lane', lane)
        await move(0, 0)
        const end = await wait(t => t.phase === 'reveal')
        assert.equal(end.lane, lane)
        const hits = Number(miss) + Number(end.plate !== end.hail || !end.locked)
        assert.equal(end.embers, Math.max(0, crossing.embers - hits))
      }
    }
    if (!miss && game === 'lung') {
      for (let wave = 0; wave < 5; wave++) {
        await wait(t => t.wave === wave && (t.first === 'in' ? t.age >= .8 : t.age >= 1.5 && t.out === 'good'))
        await act()
        await wait(t => t.in === 'good')
        // The seal persists into the next squeeze. A busy renderer can
        // skip the entire 150 ms reveal between two sampled frames.
        const end = await wait(t => t.sealed > sealed || t.leak)
        assert.equal(end.leak, false, 'Leak on squeeze ' + (wave + 1))
        assert.equal(end.sealed, ++sealed)
      }
    }
    if (game === 'copper') {
      for (let wave = 0; wave < (miss ? 1 : 3); wave++) {
        const pass = await wait(t => t.wave === wave && t.passed)
        await steer('receiver', miss ? (pass.feeder === 1 ? -1 : 1) : pass.feeder)
        const shoot = await wait(t => t.phase === 'shoot')
        if (miss) {
          await move(0, 0)
          assert.equal(shoot.puck, null)
          break
        }
        assert.equal(shoot.puck, pass.feeder)
        feeds++
        await move(0, 0)
        const defense = await until(state => team(state).age >= 3.1)
        const guard = defense.event.teams[shoot.rival].guard
        const target = guard === shoot.puck ? (shoot.puck === 1 ? 0 : shoot.puck + 1) : shoot.puck
        await move(target, 0)
        await wait(t => t.aim === target)
        await act()
        await wait(t => t.fired)
        await move(0, 0)
        const end = await wait(t => t.phase === 'reveal')
        assert.equal(end.shot, target)
        assert.equal(end.result, 'goal')
        goal ??= wave
      }
    }
  } finally {
    await move(0, 0)
  }

  return state => {
    const end = team(state)
    const pilot = state.players[0]
    assert.equal(pilot.helped, !miss)
    assert.equal(pilot.score, miss ? 0 : end.score)
    if (!miss) assert.ok(pilot.score > 0)
    if (game === 'snail') {
      assert.equal(end.finish, miss ? null : Number(elapsed.toFixed(1)))
      if (!miss) assert.equal(end.completed, 5)
    }
    if (game === 'ember') {
      assert.equal(end.score, end.embers ? 2 + 2 * end.embers : 0)
      if (miss) assert.equal(end.embers, 0)
    }
    if (game === 'lung') {
      assert.equal(end.sealed, sealed)
      assert.equal(end.leak, sealed < 5)
      assert.equal(end.score, sealed === 5 ? 6 : sealed)
    }
    if (game === 'copper') {
      assert.equal(end.feeds, feeds)
      assert.equal(end.goal, goal)
      if (!miss) assert.ok([4, 5].includes(end.score))
    }
  }
}
