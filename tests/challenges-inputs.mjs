import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { familyFor } from '../site/challenges/index.js'

// Follow the moving target with the standard pad or an actual touch drag.
// getParty returns a snapshot. Only controls can change the player's course.
async function steer(page, touch, target = challengeTarget) {
  const session = touch && await page.context().newCDPSession(page)
  const drag = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const y = Math.min(320, page.viewportSize().height / 2)
  if (touch) await drag('touchStart', [{ x: 80, y }])
  try {
    const deadline = Date.now() + 8000
    while (Date.now() < deadline) {
      const state = await page.evaluate(async () => {
        await poll()
        return getParty()
      })
      const p = state.players[0]
      const goal = target(state)
      const dx = goal.x - p.x, dz = goal.z - p.z
      const distance = Math.hypot(dx, dz)
      const speed = Math.max(goal.ease ?? 1.2, distance)
      const arrived = goal.arrived ?? distance < .7
      const x = dx / speed, z = dz / speed
      if (arrived) return
      if (touch) await drag('touchMove', [{ x: 80 + x * 34, y: y + z * 34 }])
      else await page.evaluate(axes => { testPad.axes = axes }, [x, z])
    }
    assert.fail('Pilot did not reach the target')
  } finally {
    if (touch) {
      await drag('touchEnd', [])
      await session.detach()
    } else await page.evaluate(() => { testPad.axes = [0, 0] })
  }
}

function challengeTarget({ id, event: e, players: [p] }) {
  let goal
  switch (id) {
    case 'cache': goal = e.pads[e.glints[0]]; break
    case 'tracker': goal = e.orbs[e.target]; break
    case 'bridge': goal = e.pads[0]; break
    case 'rescue': goal = e.threats[0]; break
    case 'crown': goal = e.halos[0]; break
    case 'bank': {
      const distance = a => Math.hypot(a.x - p.x, a.z - p.z)
      goal = (e.cargo[0] ? e.banks : e.gems).reduce((a, b) => distance(a) <= distance(b) ? a : b)
      break
    }
    case 'drift': goal = e.pads[0]; break
    case 'tether': goal = { x: 0, z: -5.4 }; break
  }
  if (['tracker', 'tether', 'bank'].includes(id)) return { ...goal, arrived: p.score > 0 }
  if (id === 'crown') return { ...goal, arrived: Math.hypot(goal.x - p.x, goal.z - p.z) < 1.45 }
  return goal
}

async function playChallenge(page, touch, game, { action, mode, prompt }) {
  const { id, control } = game
  const device = control === 'move' || id === 'bluff' ? 'gamepad' :
    id === 'census' || id === 'slingshot' ? 'mouse' : 'keyboard'
  const act = alternate => action(device, alternate)
  if (control === 'move' || control === 'steer') {
    await steer(page, touch)
    await mode(page, touch ? 'touch' : 'gamepad')
    if (id === 'cache') await page.locator('#cue').filter({ hasText: /dig/i }).waitFor()
    if (id === 'drift') await prompt(page, '#cue', /brake/i)
    if (id === 'bridge') await prompt(page, '#cue', /link/i)
    if (id === 'rescue') await prompt(page, '#cue', /blast/i)
    if (id === 'crown') await prompt(page, '#cue', /pulse/i)
    if (!['tracker', 'tether', 'bank'].includes(id)) await act()
  } else if (id === 'census' || id === 'decoder') {
    // Read the lit arrowhead on the 5×5 grid, before the full arrow appears.
    if (id === 'decoder') await page.waitForFunction(() => {
      const { cells } = getParty().event
      return [6, 8, 16, 18].some(i => cells[i] === 1)
    })
    const answer = await page.evaluate(() => {
      const e = getParty().event
      return e.items ? e.items.filter(item => item.star).length > e.threshold : e.cells[16] === 1 || e.cells[18] === 1
    })
    await act(answer)
    await page.locator('#cue').filter({ hasText: /locked/i }).waitFor()
    await prompt(page, '#cue', new RegExp(answer ? game.secondary : game.primary, 'i'))
  } else if (id === 'duet' || id === 'forge') {
    await page.waitForFunction(() => getParty().players[0].ready)
    await prompt(page, '#cue', id === 'duet' ? /call.*now/i : /supply.*(coil|panel)/i)
    await act(id === 'forge' && /coil/i.test(await page.innerText('#cue')))
  } else if (id === 'slingshot') {
    await page.waitForFunction(() => getParty().event.aim > 2.45)
    await act()
  } else if (id === 'boost') {
    await prompt(page, '#cue', /boost/i)
    await act()
  } else if (id === 'curl') {
    await page.waitForFunction(() => Math.abs(getParty().event.pucks[0].power - .5) < .03)
    await act()
  } else if (id === 'bluff') {
    await act(true)
    await page.locator('#cue').filter({ hasText: /locked/i }).waitFor()
  } else assert.fail('Missing Practice check for ' + id)
}

async function checkScore(page, touch, game) {
  const { id } = game
  await page.waitForFunction(() => {
    const score = getParty().players[0].score
    return score > 0 && document.querySelector('#scores b').textContent === String(score)
  })
  const score = Number(await page.locator('#scores b').first().textContent())
  if (id === 'decoder' || id === 'bluff') assert.equal(score, 2, game.title)
  console.log(touch ? 'Touch ' + page.viewportSize().width : 'Desktop', game.title, 'scored', score)
}

// Fast mode skips only the wait after the last input. All controls and
// scoring windows above run on the browser clock at normal speed.
export async function finish(page) {
  if (process.env.GAME02_FAST === '1') await page.evaluate(async () => {
    const clock = performance.now.bind(performance)
    let offset = 0
    performance.now = () => clock() + offset
    try {
      // A fresh timed cue discards the part of a long frame before its
      // first draw. Allow an extra second per wave beyond the 14 s round.
      while (offset < 22000 && getParty().phase === 'play') {
        offset += 1000
        await poll()
      }
      if (getParty().phase === 'play') throw new Error(getParty().id + ' did not finish before clock reset')
    } finally {
      performance.now = clock
    }
  })
  await page.locator('#again').waitFor({ timeout: 20_000 })
  const score = await page.evaluate(() => getParty().players[0].score)
  assert.equal(await page.textContent('#totals .mine b'), score + ' pts')
  return score
}

function actions(page, touch, { press, mode }) {
  return async (device, alternate = false) => {
    if (touch) device = 'touch'
    // Hit the rendered button directly. The default click actionability checks
    // can outlast a brief scoring window on a busy GPU.
    if (device === 'touch') {
      const box = await page.locator(alternate ? '#alt' : '#action').boundingBox()
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    } else if (device === 'gamepad') await press(page, Number(alternate))
    else if (device === 'mouse') await page.mouse.click(500, 340, { button: alternate ? 'right' : 'left' })
    else if (device === 'keyboard') await page.keyboard.press(alternate ? 'Enter' : 'Space')
    else assert.fail('Unknown device ' + device)
    await mode(page, device)
    const keys = { touch: ['Tap', 'Tap'], mouse: ['Left click', 'Right click'], gamepad: ['A', 'B'], keyboard: ['Space', 'Enter'] }
    assert.equal(await page.textContent('#action small'), keys[device][0])
    if (await page.isVisible('#alt')) assert.equal(await page.textContent('#alt small'), keys[device][1])
  }
}

// The filter strip may scroll on a narrow screen. Start on the selected
// game, navigate backwards across the filters and open one by controller.
async function browseFilters(page, { press, fit }) {
  const filters = page.locator('[data-practice-filter]')
  const keys = await filters.evaluateAll(buttons => buttons.map(b => b.dataset.practiceFilter))
  const families = ['partners', 'showdown', 'instinct']
  for (const family of families) assert.ok(keys.includes(family))
  await page.locator('[data-practice-round]:focus').waitFor()
  for (const key of keys.reverse()) {
    if (key === 'partners') await press(page, 14)
    else await page.keyboard.press('ArrowLeft')
    const focus = '[data-practice-filter="' + key + '"]:focus'
    await page.locator(focus).waitFor()
    if (families.includes(key)) await fit(page, 'focus-' + key, focus)
    if (key === 'partners') {
      await press(page, 0)
      await page.locator('[data-practice-round]:focus').waitFor()
      assert.equal(await page.textContent('#practiceCount'), '4 games')
      assert.equal(await page.textContent('#practiceFamily'), 'Partners')
      return
    }
  }
}

export async function challenges(page, touch, helpers, families = ['brain', 'flight', 'crew', 'clash'], play = playChallenge, replay) {
  const pick = selector => touch ? page.tap(selector) : page.click(selector)
  await pick('#practice')
  if (families.includes('partners')) await browseFilters(page, helpers)
  const action = actions(page, touch, helpers)
  for (const family of ['classic', 'all', ...families]) {
    const filter = '[data-practice-filter="' + family + '"]'
    await pick(filter)
    assert.equal(await page.getAttribute(filter, 'aria-pressed'), 'true')
    const list = games.filter(g => family === 'all' || (familyFor(g.id) || 'classic') === family)
    const count = family === 'all' ? games.length : family === 'classic' ? 17 : 4
    assert.equal(list.length, count, family)
    await helpers.fit(page, 'filter-' + family, filter + ',#practiceCount,#practiceStart')
    assert.equal(await page.textContent('#practiceCount'), count + ' games')
    assert.deepEqual(await page.locator('[data-practice-round]:visible').allTextContents(), list.map(g => g.title))
    if (count !== 4) continue
    // The halo starts on our side and the first three rivals vote Bolt.
    if (family === 'clash') await page.evaluate(() => { Math.random = () => 3 / 4 })
    for (const game of list) {
      await helpers.practice(page, game.id, touch)
      await helpers.prompt(page, '#cue', /\w/)
      const controls = { move: ',#moveHint,#action', steer: ',#moveHint', tap: ',#action', choice: ',#action,#alt' }
      const hud = '#scores,#exit,#mute,#clock,#team,#cue' + controls[game.control]
      await helpers.fit(page, game.id, hud)
      const inputs = { ...helpers, action, steer, pick, hud, finish }
      await play(page, touch, game, inputs)
      // Snore War settles the entire side at the horn.
      if (game.id !== 'snore') await checkScore(page, touch, game)
      if (game.id === 'mirror') {
        await page.locator('#again').waitFor({ timeout: 20_000 })
        await helpers.fit(page, 'results-' + game.id, '#result,#totals,#again,#home')
        assert.equal(await page.textContent('#totals .mine b'), '1 pts')
        assert.equal(await page.textContent('#again'), 'Replay')
        await pick('#again')
        await helpers.play(page, game.id)
        assert.deepEqual(await page.locator('#scores b').allTextContents(), ['0', '0', '0', '0'])
      }
      if (replay) await replay(page, touch, game, inputs)
      else await pick('#exit')
      await page.locator('#practiceGuide').waitFor()
      assert.equal(await page.getAttribute(filter, 'aria-pressed'), 'true')
      assert.equal(await page.textContent('[data-practice-round][aria-pressed=true]'), game.title)
    }
  }
}
