import assert from 'node:assert/strict'

// Aim at the same targets shown on the course. The only input into the
// simulation is the virtual controller or a drag on the actual touch surface.
function target({ id, event: e, players }) {
  const p = players[0]
  if (id === 'crater') return { ...e.arm, arrived: e.cracked && p.ready }
  if (id === 'spark') return { ...players[p.partner], arrived: p.ready }
  if (id === 'keel') return { x: e.target, z: p.z, ease: .8, arrived: Math.abs(p.x - e.target) < .3 }
  if (id === 'lasso') return { x: e.fish.x, z: e.fish.z + 2.2, arrived: e.progress > .5 && p.ready }
  if (id === 'fault') return e.cells[e.row * 2 + e.col]
  if (id === 'burrow') return { x: e.hills[0], z: p.z, arrived: p.hill === 0 }
  if (id === 'quarry') return e.ledges[0][0]
  assert.fail('Missing course for ' + id)
}

const cue = (page, pattern) => page.waitForFunction(source =>
  new RegExp(source, 'i').test(document.querySelector('#cue').textContent), pattern.source)

export async function playExpedition(page, touch, game, { action, mode, prompt, steer }) {
  const { id, control } = game
  if (game.action) assert.equal(await page.textContent('#action span'), game.action)
  if (control === 'move' || control === 'steer') {
    await prompt(page, '#moveHint', touch ? /drag/i : /point/i)
    if (game.horizontal) await prompt(page, '#moveHint', touch ? /sideways/i : /left.*right/i)
  }
  if (control === 'choice') {
    if (touch) {
      const a = await page.locator('#action').boundingBox()
      const b = await page.locator('#alt').boundingBox()
      assert.ok(a.x + a.width < b.x)
    }
    const alternate = id !== 'auction'
    const device = { auction: 'keyboard', spore: 'mouse', freight: 'gamepad' }[id]
    await action(device, alternate)
    await cue(page, /locked/i)
    assert.ok(await page.isDisabled('#action') && await page.isDisabled('#alt'))
    // A second press before reveal must not replace the first choice.
    await action(device, !alternate)
    await page.waitForFunction(() => getParty().event.phase === 'reveal')
    const { event: e, players: [p] } = await page.evaluate(() => getParty())
    assert.equal(id === 'freight' ? p.choice : e.shown[0], Number(alternate))
    if (id === 'auction') assert.equal(p.tickets, 1)
    if (id === 'spore') assert.equal(p.score, 3)
    if (id === 'freight') await page.waitForFunction(() => getParty().players[0].travel === 1.8)
    return
  }
  if (id === 'hitch') {
    await page.waitForFunction(() => getParty().event.post === 1)
    await action('mouse')
    await page.waitForFunction(() => !getParty().players[0].riding)
    await action('keyboard')
    assert.equal(await page.evaluate(() => getParty().players[0].score), 2)
    return
  }
  if (id === 'sling') {
    await cue(page, /burst!/i)
    assert.ok(await page.isVisible('#action.next:enabled'))
    await action('keyboard')
    await page.waitForFunction(() => getParty().players[0].burst > 0)
    return
  }
  if (id === 'fault') await page.waitForFunction(() => {
    const e = getParty().event
    return e.row >= 0 && e.col >= 0
  })
  await steer(page, touch, target)
  await mode(page, touch ? 'touch' : 'gamepad')
  await prompt(page, '#moveHint', touch ? /drag/i : /stick|d-pad/i)
  if (id === 'keel') return cue(page, /hold!/i)
  if (id === 'burrow') return cue(page, /escaped/i)
  await cue(page, new RegExp(game.action))
  assert.ok(await page.isVisible('#action.next:enabled'), game.title + ' ready to act')
  await action('gamepad')
  if (id === 'crater') await cue(page, /hit!/i)
  if (id === 'spark') await cue(page, /linked!/i)
  if (id === 'lasso') await cue(page, /caught!/i)
  if (id === 'quarry') {
    await page.waitForFunction(() => getParty().event.ledges[0][0].owner === 0)
    await steer(page, touch, ({ players: [p] }) => ({ x: p.x, z: -4, arrived: p.level > 0 }))
  }
}

// Fast mode skips only the wait after the last input. All controls and
// scoring windows above run on the browser clock at normal speed.
async function finish(page) {
  if (process.env.GAME02_FAST === '1') await page.evaluate(async () => {
    const clock = performance.now.bind(performance)
    let offset = 0
    performance.now = () => clock() + offset
    try {
      while (offset < 15000 && getParty().phase === 'play') {
        offset += 1000
        await poll()
      }
    } finally {
      performance.now = clock
    }
  })
  await page.locator('#again').waitFor({ timeout: 20_000 })
  const score = await page.evaluate(() => getParty().players[0].score)
  assert.equal(await page.textContent('#totals .mine b'), score + ' pts')
  return score
}

export async function replayExpedition(page, touch, game, { action, pick, fit, play, hud, steer }) {
  const { id } = game
  assert.ok(await finish(page) > 0, game.title)
  await fit(page, 'results-' + id, '#result,#totals,#again,#home')
  assert.equal(await page.textContent('#again'), 'Replay')
  const viewport = page.viewportSize()
  await pick('#again')
  const rotate = touch && viewport.width < viewport.height
  if (rotate) await page.setViewportSize({ width: viewport.height, height: viewport.width })
  await play(page, id)
  assert.deepEqual(await page.locator('#scores b').allTextContents(), ['0', '0', '0', '0'])
  await fit(page, 'replay-' + id, hud)
  // Deliberately miss the opening shot or pass, decline the lot, or
  // sit out. Nobody should inherit points or a held input on replay.
  if (['crater', 'spark', 'lasso'].includes(id)) {
    if (id === 'lasso') await steer(page, touch, () => ({ x: 0, z: 5.4 }))
    await action('keyboard')
    await cue(page, /missed/i)
  } else if (id === 'keel') {
    await steer(page, touch, ({ event: e, players: [p] }) => ({ x: -e.target, z: p.z }))
  } else if (id === 'burrow') {
    await steer(page, touch, ({ event: e, players: [p] }) => ({ x: e.hills[2], z: p.z }))
    await cue(page, /caught/i)
  } else if (id === 'auction') {
    await action('mouse', true)
    await cue(page, /locked/i)
  } else if (id === 'fault' || id === 'quarry') {
    // Spend the attempt away from the battery or seam.
    await action('keyboard')
    await page.locator('#action:disabled').waitFor()
  } else if (id === 'sling') {
    await action('gamepad')
    await cue(page, /stall/i)
  } else if (id === 'freight') {
    await cue(page, /miss/i)
    await action('mouse')
    assert.equal(await page.evaluate(() => getParty().players[0].choice), -1)
  }
  assert.equal(await finish(page), 0, 'Missed or idle replay of ' + game.title)
  await pick('#home')
  if (rotate) await page.setViewportSize(viewport)
}
