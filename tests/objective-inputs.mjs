import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { familyFor } from '../site/challenges/index.js'
import { pilotResult, roundTitle } from '../site/round-results.js'
import { finish } from './challenges-inputs.mjs'
import { fieldwork } from './fieldwork-inputs.mjs'
import { finals } from './finals-inputs.mjs'
import { squads } from './squads-inputs.mjs'

const play = { fieldwork, finals, squads }
const names = ['Cat', 'Rabbit', 'Fox', 'Bear']
export const squadJobs = {
  snail: ['Driver', 'Sailor'], ember: ['Carrier', 'Escort'],
  lung: ['Inlet', 'Exhaust'], copper: ['Striker', 'Feeder + Guard']
}

// Use real key transitions, mouse hits and touch drags. The snapshot is
// read-only, and the test players never consult the host's hidden answers.
async function controls(page, device, press) {
  const read = () => page.evaluate(() => getParty())
  async function until(test) {
    for (;;) {
      const s = await page.evaluate(async () => { await poll(); return getParty() })
      if (test(s)) return s
      if (s.phase !== 'play') assert.fail(s.id + ' ended before ' + test + ': ' + JSON.stringify(s.players[0]))
    }
  }
  let held = []
  let stick
  const session = device === 'touch' && await page.context().newCDPSession(page)
  const drag = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const origin = { id: 1, x: 76, y: page.viewportSize().height / 2 }
  async function move(x, z) {
    if (device === 'gamepad') {
      // Let the normal navigator.getGamepads() poll see every release,
      // including two consecutive bends asking for the same direction.
      await page.evaluate(async ([x, z]) => {
        testPad.axes = [x, z, 0, 0]
        await poll()
      }, [x, z])
    } else if (device === 'keyboard') {
      const keys = []
      if (Math.abs(x) > .4) keys.push(x < 0 ? 'a' : 'd')
      if (Math.abs(z) > .4) keys.push(z < 0 ? 'w' : 's')
      for (const k of held) if (!keys.includes(k)) await page.keyboard.up(k)
      for (const k of keys) if (!held.includes(k)) await page.keyboard.down(k)
      held = keys
    } else if (device === 'touch') {
      if (!x && !z) {
        if (stick) await drag('touchEnd', [])
        stick = null
        return
      }
      if (!stick) await drag('touchStart', [origin])
      stick = { id: 1, x: origin.x + x * 36, y: origin.y + z * 36 }
      await drag('touchMove', [stick])
    } else {
      if (!x && !z) return page.mouse.move(-5, -5)
      // Invert the displayed camera's floor projection. Aim along the
      // requested ray as far as the viewport allows, away from HUD buttons.
      const [px, py] = await page.evaluate(async ([x, z]) => {
        const { groundPoint } = await import('./world.js')
        const canvas = document.querySelector('#stage')
        const a = groundPoint(canvas, 0, 0), b = groundPoint(canvas, innerWidth, innerHeight)
        const p = getParty().players[0]
        const u = innerWidth / (b.x - a.x), v = innerHeight / (b.z - a.z)
        const x0 = (p.x - a.x) * u, y0 = (p.z - a.z) * v
        const limit = (pos, delta, size) => !delta ? Infinity : ((delta < 0 ? 70 : size - 70) - pos) / delta
        const d = Math.min(limit(x0, x * u, innerWidth), limit(y0, z * v, innerHeight))
        return [x0 + d * x * u, y0 + d * z * v]
      }, [x, z])
      await page.mouse.move(px, py)
    }
  }

  async function act(alt = false) {
    if (device === 'gamepad') return press(page, Number(alt))
    if (device === 'keyboard') return page.keyboard.press(alt ? 'Enter' : 'Space')
    const box = await page.locator(alt ? '#alt' : '#action').boundingBox()
    assert.ok(box, 'Missing action button')
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    if (device === 'mouse') {
      if (alt) return page.mouse.click(620, 360, { button: 'right' })
      return page.mouse.click(x, y)
    }
    if (!stick) return page.touchscreen.tap(x, y)
    await drag('touchStart', [stick, { id: 2, x, y }])
    await drag('touchEnd', [])
    stick = null
  }
  return { read, until, move, act, close: () => session && session.detach() }
}

async function results(page, game, fit, miss, verify) {
  const score = await finish(page)
  const state = await page.evaluate(() => getParty())
  const { players, event, winners } = state
  verify(state)
  assert.ok(state.practice && state.phase === 'final' && !state.fuel)
  const best = Math.max(...players.map(p => p.score))
  assert.deepEqual(winners, players.flatMap((p, i) => best && p.score === best ? [i] : []))
  assert.equal(await page.textContent('#result'), roundTitle(state, names, 0, false))
  assert.equal(await page.textContent('#outcome'), game.title + ' · Practice')
  for (const [i, p] of players.entries()) {
    const row = '#totals .p' + i
    const label = pilotResult(state, i)
    assert.ok(label && (await page.textContent(row)).includes(label), game.id + ' feedback ' + label)
    assert.equal(await page.textContent(row + ' b'), p.score + ' pts')
    if (event.teams) assert.equal(p.score, p.helped ? event.teams[p.crew].score : 0)
  }
  const total = players.reduce((sum, p) => sum + p.score, 0)
  const next = await page.textContent('#next')
  assert.ok(next.includes(total + '/' + state.targets[state.round]))
  const jobs = squadJobs[game.id]
  assert.equal(await page.isVisible('#swapJobs'), Boolean(jobs))
  if (jobs) {
    assert.ok(next.startsWith(jobs[0] + ' · '))
    assert.equal(await page.textContent('#swapJobs'), 'Swap jobs')
    assert.equal(await page.getAttribute('#swapJobs', 'title'), 'Play as ' + jobs[1])
  }
  await fit(page, (miss ? 'miss-' : 'success-') + game.id,
    '#result,#totals,#next,#outcome,#again,#home' + (jobs ? ',#swapJobs' : ''))
  return score
}

export async function objectives(page, device, helpers, families) {
  const touch = device === 'touch'
  const pick = selector => touch ? page.tap(selector) : page.click(selector)
  const { fit, practice } = helpers
  const input = await controls(page, device, helpers.press)
  await pick('#practice')
  assert.equal(await page.textContent('#practiceCount'), games.length + ' games')
  assert.equal(await page.locator('[data-practice-round]:visible').count(), games.length)
  for (const family of families) {
    const filter = '[data-practice-filter="' + family + '"]'
    await pick(filter)
    const list = games.filter(g => familyFor(g.id) === family)
    assert.equal(list.length, 4)
    assert.deepEqual(await page.locator('[data-practice-round]:visible').allTextContents(), list.map(g => g.title))
    await fit(page, 'filter-' + family, filter + ',#practiceCount,#practiceStart')
    for (const game of list) {
      await practice(page, game.id, touch)
      const scores = []
      for (const miss of [false, true]) {
        if (miss) {
          assert.equal(await page.textContent('#again'), 'Replay')
          if (device === 'gamepad') await helpers.press(page, 0)
          else if (device === 'keyboard') await page.keyboard.press('Enter')
          else await pick('#again')
          if (squadJobs[game.id]) {
            await page.locator('#intro').waitFor()
            assert.ok((await page.textContent('#introHint')).startsWith(squadJobs[game.id][0] + ' · '))
          }
          await helpers.play(page, game.id)
        }
        assert.equal(await page.isVisible('#swapJobs'), false)
        assert.deepEqual(await page.locator('#scores b').allTextContents(), ['0', '0', '0', '0'])
        await helpers.prompt(page, '#cue', /\S/)
        const buttons = await page.locator('#action:visible,#alt:visible,#moveHint:visible').evaluateAll(
          nodes => nodes.map(node => '#' + node.id))
        assert.ok(buttons.length)
        await fit(page, (miss ? 'replay-' : 'play-') + game.id,
          '#scores,#exit,#mute,#clock,#team,#cue,' + buttons.join(','))
        const verify = await play[family]({ ...input, page, game: game.id, device, miss })
        await helpers.mode(page, device)
        scores.push(await results(page, game, fit, miss, verify))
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
