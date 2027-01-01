import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { controlsFor, familyFor, role } from '../site/challenges/index.js'
import { bindings, jobActions, motionHint, pilotGame, prompt } from '../site/input.js'
import { pilotResult, roundDetail, roundTitle } from '../site/round-results.js'
import { finish } from './challenges-inputs.mjs'
import { controls } from './weather-inputs.mjs'

export const dockFamilies = ['shipyard', 'pursuit', 'lifelines']

async function ready(page, device, game, swapped, fit) {
  await page.locator('#intro').waitFor()
  const state = await page.evaluate(() => getParty())
  assert.ok(state.practice && state.humans === 1 && state.phase === 'ready')
  assert.equal(state.id, game.id)
  assert.equal(state.event.tick, 0)
  assert.equal(state.event.swapped, swapped)
  assert.ok(state.players.every(p => p.score === 0 && !p.helped && !p.points))
  const job = game.jobs[Number(swapped)]
  assert.equal(role(state, 0).toLowerCase(), job.toLowerCase())
  const pilot = pilotGame(game, state, 0)
  assert.deepEqual({ control: pilot.control, action: pilot.action }, controlsFor(state, 0))
  assert.equal(await page.textContent('#title'), game.title)
  const goal = await page.textContent('#goal')
  const objectives = {
    wake: [/lock/i, /vent/i], glimmer: [/catch/i, /free/i],
    reefway: [/sweep/i, /gap/i], sluice: [/under four/i, /fire/i]
  }[game.id]
  if (objectives) assert.match(goal, objectives[Number(swapped)])
  else assert.equal(goal, game.goal)
  assert.equal(await page.textContent('#introHint'), job + ' · ' + prompt(pilot, device, state.event, 0))
  assert.equal(await page.isVisible('#swapJobs'), false)
  await fit(page, 'intro-' + game.id + '-' + Number(swapped), '#title,#goal,#introHint,#count')
}

async function hud(page, device, game, state, fit, label) {
  const { control, action } = controlsFor(state, 0)
  const steering = control === 'steer' || control === 'move'
  const selectors = ['#scores', '#exit', '#mute', '#clock', '#team', '#cue']
  assert.ok((await page.textContent('#team')).toLowerCase().includes(role(state, 0).toLowerCase()))
  assert.equal(await page.isVisible('#moveHint'), steering)
  assert.equal(await page.isVisible('#steer'), steering)
  assert.equal(await page.isVisible('#action'), Boolean(action))
  assert.equal(await page.isVisible('#alt'), false)
  if (steering) {
    const pilot = pilotGame(game, state, 0)
    const hint = control === 'steer' ? prompt(pilot, device, state.event, 0) : motionHint(pilot, device)
    assert.equal(await page.textContent('#moveHint'), hint)
    selectors.push('#moveHint')
  }
  if (action) {
    assert.equal(await page.textContent('#action span'), action)
    assert.equal(await page.textContent('#action small'), device === 'touch' ? 'Tap' : bindings[device][1])
    assert.ok(await page.isEnabled('#action'))
    selectors.push('#action')
  }
  assert.match(await page.textContent('#cue'), /\S/)
  await fit(page, 'play-' + label, selectors.join(','))
}

async function results(page, game, swapped, fit, label, verify) {
  const score = await finish(page)
  const state = await page.evaluate(() => getParty())
  const { players, event, winners } = state
  assert.ok(state.practice && state.phase === 'final' && !state.fuel)
  assert.equal(event.tick, 840)
  assert.equal(event.swapped, swapped)
  assert.equal(players[0].helped, Boolean(verify), label + ' participation')
  if (verify) await verify(state)
  else assert.equal(score, 0, 'An idle pilot must not collect the crew reward')
  const best = Math.max(...players.map(p => p.score))
  assert.deepEqual(winners, players.flatMap((p, i) => best && p.score === best ? [i] : []))
  assert.equal(await page.textContent('#result'), roundTitle(state, ['Cat', 'Rabbit', 'Fox', 'Bear'], 0, false))
  const detail = roundDetail(state)
  assert.ok(detail, label + ' missing decisive outcome')
  assert.equal(await page.textContent('#outcome'), game.title + ' · Practice · ' + detail)
  for (const [i, p] of players.entries()) {
    assert.equal(p.points, 0, 'Practice must not award voyage points')
    if (!p.helped) assert.equal(p.score, 0)
    if (event.teams) assert.equal(p.score, p.helped ? event.teams[p.crew].score : 0)
    const row = '#totals .p' + i
    const feedback = pilotResult(state, i)
    assert.ok(feedback && (await page.textContent(row)).includes(feedback), label + ' feedback ' + feedback)
    assert.equal(await page.textContent(row + ' b'), p.score + ' pts')
  }
  const total = players.reduce((sum, p) => sum + p.score, 0)
  const next = await page.textContent('#next')
  assert.ok(next.includes(game.jobs[Number(swapped)]), next)
  assert.ok(next.includes(total + '/' + state.targets[state.round]), next)
  assert.equal(await page.textContent('#again'), 'Replay')
  assert.equal(await page.textContent('#swapJobs'), 'Swap jobs')
  assert.equal(await page.getAttribute('#swapJobs', 'title'), 'Play as ' + game.jobs[Number(!swapped)])
  assert.equal(await page.textContent('#home'), 'Practice')
  await fit(page, 'result-' + label, '#result,#totals,#next,#outcome,#again,#swapJobs,#home,#finishHint')
  return score
}

export async function docks(page, device, helpers, families, only) {
  if (only) assert.ok(families.includes(familyFor(only)), 'Unknown game ' + only)
  const pick = selector => device === 'touch' ? page.tap(selector) : page.click(selector)
  const input = await controls(page, device, helpers.press)
  const { fit, press } = helpers
  const rounds = new Set()
  // Check the actual moment of use. The trap can arm after the start,
  // and a receiver needs a Pass button only after catching the gauge.
  async function act() {
    const { state, enabled, label } = await page.evaluate(() => {
      const button = document.querySelector('#action')
      return { state: getParty(), enabled: !button.disabled && !!button.getClientRects().length,
        label: button.querySelector('span').textContent }
    })
    assert.ok(enabled, state.id + ' action unavailable at ' + state.event.tick)
    assert.equal(label, controlsFor(state, 0).action)
    await input.act()
    if (state.id === 'chorus') {
      await page.waitForFunction(() => document.querySelector('#cue').textContent === 'Lift sent', null, { timeout: 700 })
      assert.ok(await page.isDisabled('#action'))
    }
  }
  async function replay(swap) {
    const button = swap ? '#swapJobs' : '#again'
    if (device === 'keyboard' || device === 'gamepad') {
      if (swap) {
        if (device === 'keyboard') await page.keyboard.press('ArrowRight')
        else await press(page, 15)
      }
      await page.locator(button + ':focus').waitFor()
      if (device === 'keyboard') await page.keyboard.press('Enter')
      else await press(page, 0)
    } else await pick(button)
  }

  async function practice(game, driver, seed) {
    const id = game.id
    await page.evaluate(n => { Math.random = () => n }, seed)
    const selector = '[data-practice-round="' + games.indexOf(game) + '"]'
    await pick(selector)
    assert.equal(await page.textContent('#practiceTitle'), game.title)
    if (await page.isHidden('#practiceRules')) await pick('#practiceMore')
    assert.equal(await page.textContent('#practiceRules'), game.rule)
    const guide = await page.textContent('#practiceControls')
    for (const item of [...game.jobs, ...jobActions(game), 'Swap jobs']) assert.ok(guide.includes(item), guide)
    await fit(page, 'guide-' + id, selector + ',#practiceTitle,#practiceRules,#practiceControls,#practiceBack,#practiceStart')
    await pick('#practiceStart')
    if (await page.getAttribute('#mute', 'aria-pressed') === 'false') await pick('#mute')
    if (device === 'keyboard') await page.keyboard.press('Shift')
    if (device === 'gamepad') await press(page, 4)
    const scores = []
    // The second assignment must survive Replay. Leaving all controls
    // neutral also exposes a held axis or queued action from the last run.
    for (const attempt of ['first', 'second', 'idle']) {
      const swapped = attempt !== 'first'
      const label = id + '-' + attempt
      if (swapped) await replay(attempt === 'second')
      await helpers.mode(page, device)
      await ready(page, device, game, swapped, fit)
      await helpers.play(page, id)
      const state = await input.read()
      assert.ok(state.event.roundId && !rounds.has(state.event.roundId), label + ' fresh round')
      rounds.add(state.event.roundId)
      assert.equal(await page.getAttribute('#mute', 'aria-pressed'), 'true')
      await hud(page, device, game, state, fit, label)
      let verify
      if (attempt !== 'idle') {
        verify = await driver({ ...input, act, page, game: id, device, swapped })
        assert.equal(typeof verify, 'function', label + ' missing outcome check')
        await input.move(0, 0)
      }
      await helpers.mode(page, device)
      scores.push(await results(page, game, swapped, fit, label, verify))
    }
    await replay(true)
    await ready(page, device, game, false, fit)
    await pick('#exit')
    await page.locator('#practiceGuide').waitFor()
    assert.equal(await page.getAttribute(selector, 'aria-pressed'), 'true')
    console.log(device, page.viewportSize().width, game.title, 'first, second, idle', scores)
  }

  try {
    if (page.viewportSize().height <= 568) await page.emulateMedia({ reducedMotion: 'reduce' })
    await pick('#practice')
    assert.equal(await page.textContent('#practiceCount'), games.length + ' games')
    // Alternate filters so every family gets an early test, then return
    // to each filter after playing elsewhere.
    for (let index = 0; index < 4; index++) for (const family of families) {
      if (only && familyFor(only) !== family) continue
      const list = games.filter(g => familyFor(g.id) === family)
      assert.equal(list.length, 4)
      const game = list[index]
      if (only && only !== game.id) continue
      const driver = await import('./' + family + '-inputs.mjs')
      const filter = '[data-practice-filter="' + family + '"]'
      await pick(filter)
      assert.deepEqual(await page.locator('[data-practice-round]:visible').allTextContents(), list.map(g => g.title))
      await fit(page, 'filter-' + family, filter + ',#practiceCount,#practiceStart')
      const seed = driver.seeds?.[game.id] ?? 3 / 16
      try {
        await practice(game, driver[family], seed)
        assert.equal(await page.getAttribute(filter, 'aria-pressed'), 'true')
      } catch (cause) {
        throw new Error(game.id + ' seed ' + seed + ' on ' + device, { cause })
      }
    }
  } finally {
    await input.close()
  }
}
