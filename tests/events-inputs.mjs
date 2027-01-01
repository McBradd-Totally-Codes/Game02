import assert from 'node:assert/strict'

// Follow visible course markers using the same touch drag or standard pad
// as the other challenges. A horizontal event ignores the depth of the marker.
function target({ id, event: e, players: [p, rival] }) {
  if (id === 'glacier') return { x: e.gates[p.next].x, z: p.z, arrived: p.score > 0 }
  if (id === 'sentry') {
    const goal = e.sentry === 0 ? rival : e.covers[0]
    return { x: goal.x, z: p.z, arrived: p.score > 0 }
  }
  if (id === 'lifeline') return e.babies[0]
  if (id === 'keeper' || id === 'volley') return e.target
  if (id === 'maze') {
    // Seed 3/16 starts facing down the open corridor in the first maze.
    const corners = [[-1, 1], [1, 1], [1, 3], [3, 3]]
    const [x, z] = corners.find(([x, z]) => p.x < x - .22 || p.z < z - .22) ?? [3, 3]
    return { x, z, ease: .55, arrived: p.found }
  }
  assert.fail('Missing course for ' + id)
}

const odd = e => e.left.some(i => !e.right.includes(i + 2 - 2 * (i % 3)))

export async function playEvent(page, touch, game, { action, mode, prompt, steer }) {
  const { id, control, horizontal } = game
  // Some cues are shorter than locator polling intervals. Read each frame.
  const cue = pattern => page.waitForFunction(source =>
    new RegExp(source, 'i').test(document.querySelector('#cue').textContent), pattern.source)
  if (game.action) assert.equal(await page.textContent('#action span'), game.action)
  if (control === 'move' || control === 'steer') {
    await prompt(page, '#moveHint', touch ? /drag/i : /point/i)
    if (horizontal) await prompt(page, '#moveHint', touch ? /sideways/i : /left.*right/i)
    if (id === 'maze') {
      await action('gamepad')
      await page.waitForFunction(() => getParty().players[0].cooldown > 0)
    }
    await steer(page, touch, target)
    await mode(page, touch ? 'touch' : 'gamepad')
    await prompt(page, '#moveHint', touch ? /drag/i : /stick|d-pad/i)
    if (id === 'lifeline') {
      await cue(/^Guard!$/i)
      await action('gamepad')
      await cue(/guarding/i)
    } else if (id === 'keeper') {
      await cue(/deflect!/i)
      await action('gamepad')
    } else if (id === 'volley') await cue(/rally ×1/i)
    else if (id === 'glacier') await page.waitForFunction(() => getParty().players[0].next > 0)
    else if (id === 'sentry') await cue(/fired|safe/i)
    else if (id === 'maze') await cue(/exit reached/i)
    else assert.fail('Missing movement check for ' + id)
  } else if (id === 'tempest') {
    await cue(/jump!/i)
    await action('keyboard')
    await page.waitForFunction(() => getParty().players[0].y > 0)
  } else if (id === 'discus') {
    await cue(/tailwind.*throw/i)
    await action('mouse')
    await page.waitForFunction(() => getParty().players[0].meters > 0)
    const p = await page.evaluate(() => getParty().players[0])
    assert.ok(p.meters > 60 && p.score === p.meters, 'A well aimed tailwind throw should travel over 60 m')
  } else if (id === 'putt') {
    await page.waitForFunction(() => {
      const p = getParty().players[0]
      return Math.abs(p.error) < .05 && document.querySelector('#cue').textContent === 'Aim!'
    })
    await action('keyboard')
    await page.locator('#action span').filter({ hasText: /putt/i }).waitFor()
    await page.waitForFunction(() => {
      const p = getParty().players[0]
      return Math.abs(p.power * p.range - Math.hypot(p.x - p.cup.x, p.z - p.cup.z)) < .37 &&
        document.querySelector('#cue').textContent === 'Putt!'
    })
    await action('mouse')
    await cue(/rolling/i)
    await page.waitForFunction(() => getParty().players[0].score === 3)
  } else if (control === 'choice') {
    // Work out the answer from the same shapes visible to players.
    const e = await page.evaluate(() => getParty().event)
    const alternate = id === 'conduit' ? (e.elbow + 1) % 4 === e.goal :
      id === 'orbitals' ? e.stacks[1].at(-1) === e.piece :
      odd(e)
    if (touch) {
      const primary = await page.locator('#action').boundingBox()
      const secondary = await page.locator('#alt').boundingBox()
      assert.ok(primary.x + primary.width < secondary.x)
    }
    const device = { conduit: 'keyboard', orbitals: 'mouse', mirror: 'gamepad' }[id]
    await action(device, alternate)
    await cue(new RegExp((alternate ? game.secondary : game.primary) + ' locked'))
    assert.equal(await page.evaluate(() => getParty().players[0].choice), Number(alternate))
    await page.waitForFunction(() => getParty().event.phase === 'reveal')
    assert.equal(await page.evaluate(() => getParty().players[0].score), 1)
    if (id === 'mirror') {
      // Deliberately miss the next one, then try to change our locked vote.
      await page.waitForFunction(() => getParty().event.wave === 1)
      const correct = odd(await page.evaluate(() => getParty().event))
      await action('keyboard', !correct)
      await cue(/locked/i)
      await action('gamepad', correct)
      await page.waitForFunction(() => getParty().event.phase === 'reveal')
      const pilot = await page.evaluate(() => getParty().players[0])
      assert.equal(pilot.choice, Number(!correct))
      assert.equal(pilot.score, 1)
    }
  } else assert.fail('Missing event check for ' + id)
}
