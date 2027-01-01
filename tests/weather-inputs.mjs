import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { familyFor } from '../site/challenges/index.js'
import { bindings, motionHint, prompt } from '../site/input.js'
import { pilotResult, roundTitle } from '../site/round-results.js'
import { finish } from './challenges-inputs.mjs'

export const weatherFamilies = ['tremors', 'trials', 'outposts']

// Drive the ordinary browser controls. Keep the simulated controller on the
// page's poll cadence and use a second finger to act during a drag.
export async function controls(page, device, press) {
  const read = () => page.evaluate(() => getParty())
  async function until(test) {
    for (;;) {
      const s = await page.evaluate(async () => { await poll(); return getParty() })
      if (test(s)) return s
      if (s.phase !== 'play') assert.fail(s.id + ' ended before ' + test + ': ' + JSON.stringify(s.players[0]))
    }
  }
  const session = device === 'touch' && await page.context().newCDPSession(page)
  const drag = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const origin = { id: 1, x: 76, y: page.viewportSize().height / 2 }
  let stick, held = []

  // Invert the current fitted camera after each zoom or workspace change.
  // A point is an absolute floor position. A direction originates at the
  // pilot except on instruments measured from the center of the dial.
  async function point(x, z, relative = false) {
    const [px, py] = await page.evaluate(async ([x, z, relative]) => {
      const { groundPoint } = await import('./world.js')
      const canvas = document.querySelector('#stage')
      const a = groundPoint(canvas, 0, 0), b = groundPoint(canvas, innerWidth, innerHeight)
      const u = innerWidth / (b.x - a.x), v = innerHeight / (b.z - a.z)
      if (!relative) return [(x - a.x) * u, (z - a.z) * v]
      const { id, players: [p] } = getParty()
      const center = id === 'spritz' || id === 'caliper'
      const x0 = ((center ? 0 : p.x) - a.x) * u, y0 = ((center ? 0 : p.z) - a.z) * v
      const limit = (pos, delta, size) => !delta ? Infinity : ((delta < 0 ? 8 : size - 8) - pos) / delta
      const d = Math.min(limit(x0, x * u, innerWidth), limit(y0, z * v, innerHeight), 4)
      return [x0 + d * x * u, y0 + d * z * v]
    }, [x, z, relative])
    await page.mouse.move(px, py)
  }

  async function move(x, z) {
    assert.ok(Number.isFinite(x) && Number.isFinite(z))
    const length = Math.max(1, Math.hypot(x, z))
    x /= length
    z /= length
    if (device === 'mouse') return x || z ? point(x, z, true) : page.mouse.move(-5, -5)
    if (device === 'gamepad') {
      return page.evaluate(async ([x, z]) => {
        testPad.axes = [x, z, 0, 0]
        await poll()
      }, [x, z])
    }
    if (device === 'keyboard') {
      const keys = []
      if (Math.abs(x) > .4) keys.push(x < 0 ? 'a' : 'd')
      if (Math.abs(z) > .4) keys.push(z < 0 ? 'w' : 's')
      for (const key of held) if (!keys.includes(key)) await page.keyboard.up(key)
      for (const key of keys) if (!held.includes(key)) await page.keyboard.down(key)
      held = keys
    } else if (!x && !z) {
      if (stick) await drag('touchEnd')
      stick = null
    } else {
      if (!stick) await drag('touchStart', origin)
      stick = { id: 1, x: origin.x + x * 36, y: origin.y + z * 36 }
      await drag('touchMove', stick)
    }
  }

  async function act(alt = false) {
    if (device === 'gamepad') return press(page, Number(alt))
    if (device === 'keyboard') return page.keyboard.press(alt ? 'Enter' : 'Space')
    if (device === 'mouse' && alt) return page.mouse.click(620, 360, { button: 'right' })
    const box = await page.locator(alt ? '#alt' : '#action').boundingBox()
    assert.ok(box, 'Missing action button')
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    if (device === 'mouse') return page.mouse.click(x, y)
    if (!stick) return page.touchscreen.tap(x, y)
    const button = { id: 2, x, y }
    await drag('touchStart', stick, button)
    // Release only the action finger. An empty touchEnd lifts both fingers.
    await drag('touchEnd', button)
  }
  return { read, until, point, move, act, close: () => session && session.detach() }
}

async function checkResults(page, game, fit, miss, verify) {
  const score = await finish(page)
  const state = await page.evaluate(() => getParty())
  verify(state)
  assert.ok(state.practice && state.phase === 'final' && !state.fuel)
  const { players, event, winners } = state
  const best = Math.max(...players.map(p => p.score))
  assert.deepEqual(winners, players.flatMap((p, i) => best && p.score === best ? [i] : []))
  assert.equal(await page.textContent('#result'), roundTitle(state, ['Cat', 'Rabbit', 'Fox', 'Bear'], 0, false))
  assert.equal(await page.textContent('#outcome'), game.title + ' · Practice')
  for (const [i, p] of players.entries()) {
    const row = '#totals .p' + i
    const label = pilotResult(state, i)
    assert.ok(label && (await page.textContent(row)).includes(label), game.id + ' feedback ' + label)
    assert.equal(await page.textContent(row + ' b'), p.score + ' pts')
    if (event.teams) assert.equal(p.score, p.helped ? event.teams[p.crew].score : 0)
  }
  const total = players.reduce((sum, p) => sum + p.score, 0)
  assert.ok((await page.textContent('#next')).includes(total + '/' + state.targets[state.round]))
  assert.equal(await page.isVisible('#swapJobs'), false)
  await fit(page, (miss ? 'miss-' : 'success-') + game.id, '#result,#totals,#next,#outcome,#again,#home')
  return score
}

async function checkControls(page, device, game, fit, miss) {
  const buttons = []
  if (game.control !== 'choice') {
    buttons.push('#moveHint')
    assert.equal(await page.textContent('#moveHint'),
      game.control === 'steer' ? prompt(game, device) : motionHint(game, device))
  }
  for (const [selector, label, index] of [['#action', game.primary ?? game.action, 1], ['#alt', game.secondary, 2]]) {
    if (!label) continue
    buttons.push(selector)
    assert.equal(await page.textContent(selector + ' span'), label)
    assert.equal(await page.textContent(selector + ' small'), device === 'touch' ? 'Tap' : bindings[device][index])
  }
  await fit(page, (miss ? 'replay-' : 'play-') + game.id, '#scores,#exit,#mute,#clock,#team,#cue,' + buttons.join(','))
}

export async function weather(page, device, helpers, families, only) {
  const touch = device === 'touch'
  const pick = selector => touch ? page.tap(selector) : page.click(selector)
  const input = await controls(page, device, helpers.press)
  if (only) assert.ok(families.includes(familyFor(only)), 'Unknown game ' + only)
  await pick('#practice')
  assert.equal(await page.textContent('#practiceCount'), games.length + ' games')
  assert.equal(await page.locator('[data-practice-round]:visible').count(), games.length)
  for (const family of families) {
    if (only && familyFor(only) !== family) continue
    const play = (await import('./' + family + '-inputs.mjs'))[family]
    const filter = '[data-practice-filter="' + family + '"]'
    await pick(filter)
    const list = games.filter(g => familyFor(g.id) === family)
    assert.equal(list.length, 4)
    assert.deepEqual(await page.locator('[data-practice-round]:visible').allTextContents(), list.map(g => g.title))
    await helpers.fit(page, 'filter-' + family, filter + ',#practiceCount,#practiceStart')
    for (const game of list) {
      if (only && only !== game.id) continue
      // Choose a Knuckle opening where two bots clash on their way in.
      await page.evaluate(seed => { Math.random = () => seed }, game.id === 'knuckle' ? 477 / 1024 : 3 / 16)
      await helpers.practice(page, game.id, touch)
      const scores = []
      let round
      for (const miss of [false, true]) {
        if (miss) {
          assert.equal(await page.textContent('#again'), 'Replay')
          if (device === 'gamepad') await helpers.press(page, 0)
          else if (device === 'keyboard') await page.keyboard.press('Enter')
          else await pick('#again')
          await page.locator('#intro').waitFor()
          assert.equal(await page.textContent('#introHint'), prompt(game, device))
          await helpers.play(page, game.id)
        } else if (device === 'keyboard') await page.keyboard.press('Shift')
        else if (device === 'gamepad') await helpers.press(page, 4)
        await helpers.mode(page, device)
        const state = await input.read()
        assert.deepEqual(state.players.map(p => p.score), [0, 0, 0, 0])
        // Some tiles show provisional progress. Bots can move immediately.
        const zero = { gondola: '0/4', vapor: '0m', tiller: '0m' }[game.id] ?? '0'
        assert.equal(await page.textContent('#scores .mine b'), zero)
        assert.ok(state.event.roundId && state.event.roundId !== round, game.id + ' fresh attempt')
        round = state.event.roundId
        await helpers.prompt(page, '#cue', /\S/)
        await checkControls(page, device, game, helpers.fit, miss)
        const verify = await play({ ...input, page, game: game.id, device, miss })
        await input.move(0, 0)
        await helpers.mode(page, device)
        scores.push(await checkResults(page, game, helpers.fit, miss, verify))
      }
      assert.ok(scores[0] > scores[1], game.title + ' success vs miss ' + scores)
      console.log(device, page.viewportSize().width, game.title, 'success', scores[0], 'miss', scores[1])
      await pick('#home')
      await page.locator('#practiceGuide').waitFor()
      assert.equal(await page.getAttribute(filter, 'aria-pressed'), 'true')
      assert.equal(await page.textContent('[data-practice-round][aria-pressed=true]'), game.title)
    }
  }
  await input.close()
}
