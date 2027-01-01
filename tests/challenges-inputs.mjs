import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { familyFor } from '../site/challenges/index.js'

// Follow the moving target with the standard pad or an actual touch drag.
// getParty returns a snapshot. Only controls can change the player's course.
async function steer(page, touch) {
  const session = touch && await page.context().newCDPSession(page)
  const drag = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  if (touch) await drag('touchStart', [{ x: 80, y: 320 }])
  try {
    const deadline = Date.now() + 8000
    while (Date.now() < deadline) {
      const { x, z, arrived } = await page.evaluate(async () => {
        await poll()
        const { id, event: e, players: [p] } = getParty()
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
        const dx = goal.x - p.x, dz = goal.z - p.z
        const distance = Math.hypot(dx, dz)
        const speed = Math.max(1.2, distance)
        const arrived = ['tracker', 'tether', 'bank'].includes(id) ? p.score > 0 : distance < (id === 'crown' ? 1.45 : .7)
        return { x: dx / speed, z: dz / speed, arrived }
      })
      if (arrived) return
      if (touch) await drag('touchMove', [{ x: 80 + x * 34, y: 320 + z * 34 }])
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

async function playChallenge(page, touch, game, { press, mode, prompt }) {
  const { id, control } = game
  const act = async (alternate = false) => {
    const device = touch ? 'touch' : control === 'move' || id === 'bluff' ? 'gamepad' :
      id === 'census' || id === 'slingshot' ? 'mouse' : 'keyboard'
    if (device === 'touch') await page.tap(alternate ? '#alt' : '#action')
    if (device === 'gamepad') await press(page, Number(alternate))
    if (device === 'mouse') await page.mouse.click(500, 340, { button: alternate ? 'right' : 'left' })
    if (device === 'keyboard') await page.keyboard.press(alternate ? 'Enter' : 'Space')
    await mode(page, device)
    if (control === 'choice' && !touch) {
      const keys = { mouse: ['Left click', 'Right click'], gamepad: ['A', 'B'], keyboard: ['Space', 'Enter'] }
      assert.equal(await page.textContent('#action small'), keys[device][0])
      assert.equal(await page.textContent('#alt small'), keys[device][1])
    }
  }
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

  await page.waitForFunction(() => {
    const score = getParty().players[0].score
    return score > 0 && document.querySelector('#scores b').textContent === String(score)
  })
  const score = Number(await page.locator('#scores b').first().textContent())
  if (id === 'decoder' || id === 'bluff') assert.equal(score, 2, game.title)
  console.log(touch ? 'Touch' : 'Desktop', game.title, 'scored', score)
}

export async function challenges(page, touch, helpers) {
  const pick = selector => touch ? page.tap(selector) : page.click(selector)
  await pick('#practice')
  for (const family of ['classic', 'all', 'brain', 'flight', 'crew', 'clash']) {
    const filter = '[data-practice-filter="' + family + '"]'
    await pick(filter)
    assert.equal(await page.getAttribute(filter, 'aria-pressed'), 'true')
    const list = games.filter(g => family === 'all' || (familyFor(g.id) || 'classic') === family)
    const count = family === 'all' ? 33 : family === 'classic' ? 17 : 4
    assert.equal(await page.textContent('#practiceCount'), count + ' games')
    assert.deepEqual(await page.locator('[data-practice-round]:visible').allTextContents(), list.map(g => g.title))
    if (count !== 4) continue
    // The halo starts on our side and the first three rivals vote Bolt.
    if (family === 'clash') await page.evaluate(() => { Math.random = () => 3 / 4 })
    for (const game of list) {
      await helpers.practice(page, game.id, touch)
      await helpers.prompt(page, '#cue', /\w/)
      const controls = { move: ',#moveHint,#action', steer: ',#moveHint', tap: ',#action', choice: ',#action,#alt' }
      await helpers.fit(page, game.id, '#scores,#exit,#mute,#clock,#team,#cue' + controls[game.control])
      await playChallenge(page, touch, game, helpers)
      await pick('#exit')
      await page.locator('#practiceGuide').waitFor()
      assert.equal(await page.getAttribute(filter, 'aria-pressed'), 'true')
      assert.equal(await page.textContent('[data-practice-round][aria-pressed=true]'), game.title)
    }
  }
}
