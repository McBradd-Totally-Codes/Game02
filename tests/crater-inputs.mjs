import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { familyFor, role } from '../site/challenges/index.js'
import { bindings, jobActions, motionHint, pilotGame, prompt } from '../site/input.js'
import { pilotResult, roundDetail, roundTitle } from '../site/round-results.js'
import { lessonPrompt } from '../site/tutorials.js'
import { controls } from './weather-inputs.mjs'

export const craterFamilies = ['rimworks', 'prospectors', 'hollows']
const pulse = new Set(['scarline', 'geode', 'facet'])

async function ready(page, device, game, job, fit, label) {
  await page.locator('#intro').waitFor()
  const s = await page.evaluate(() => getParty())
  assert.equal(s.id, game.id)
  assert.ok(s.practice && s.humans === 1 && s.phase === 'ready')
  assert.equal(s.event.tick, 0)
  assert.ok(s.players.every(p => !p.score && !p.points && !p.locked && !p.out))
  assert.equal(role(s, 0), job)
  assert.equal(await page.textContent('#title'), game.title)
  const goal = await page.textContent('#goal')
  if (job) {
    assert.equal(s.event.swapped, job === 'Crew')
    assert.match(goal, job === 'Crew' ? /left/i : /right/i)
  } else assert.equal(goal, game.goal)
  const hint = prompt(pilotGame(game, s, 0), device, s.event, 0)
  assert.equal(await page.textContent('#introHint'), job ? job + ' · ' + hint : hint)
  await fit(page, 'intro-' + label, '#title,#goal,#introHint,#count')
  return { event: s.event, players: s.players }
}

// Sample the opening HUD together so a short first pulse isn't spent waiting
// on separate locator calls. A new attempt must have no previous lock or score.
async function opening(page, device, game, job, fit, label, rounds) {
  const { state, visible, hint, verb, key, enabled, team, cue, muted, tile } = await page.evaluate(() => {
    const el = id => document.getElementById(id)
    const action = el('action')
    return {
      state: getParty(), hint: el('moveHint').textContent, team: el('team').textContent,
      tile: document.querySelector('#scores .mine b').textContent,
      cue: el('cue').textContent, muted: el('mute').getAttribute('aria-pressed'),
      visible: ['moveHint', 'steer', 'action', 'alt', 'stick'].map(id => !!el(id).getClientRects().length),
      verb: action.querySelector('span').textContent, key: action.querySelector('small').textContent,
      enabled: !action.disabled
    }
  })
  const e = state.event
  assert.ok(e.roundId && !rounds.has(e.roundId), label + ' must have a fresh round')
  rounds.add(e.roundId)
  assert.equal(e.phase, 'live')
  if (pulse.has(game.id)) {
    assert.equal(e.wave, 0)
    assert.ok(e.tick < 144 && e.token != null)
    assert.match(team, /Pass 1\/4/)
    assert.doesNotMatch(cue, /locked|sent/i)
  }
  assert.ok(state.players.every(p => p.score === 0))
  const initial = { scarline: 'In', geode: 'In', drumfoot: 'In', tessera: '0/4', dimple: '0/4', capstan: '0%' }
  assert.equal(tile, initial[game.id] ?? '0', label + ' stale progress')
  assert.equal(muted, 'true')
  assert.match(cue, /\S/)
  if (job) assert.ok(team.includes(job), team)
  const pilot = pilotGame(game, state, 0)
  const steering = game.control !== 'tap'
  assert.deepEqual(visible, [steering, steering, !!game.action, false, false], label)
  const selectors = ['#scores', '#exit', '#mute', '#clock', '#team', '#cue']
  if (steering) {
    assert.equal(hint, game.control === 'steer' ? prompt(pilot, device, e, 0) : motionHint(pilot, device))
    selectors.push('#moveHint')
  }
  if (game.action) {
    assert.equal(verb, game.action)
    assert.equal(key, device === 'touch' ? 'Tap' : bindings[device][1])
    assert.equal(enabled, game.id !== 'pumice')
    selectors.push('#action')
  }
  await fit(page, 'play-' + label, selectors.join(','))
}

async function result(page, game, job, fit, label, verify) {
  // Let every wave and the full late-input window run in real time.
  await page.locator('#again').waitFor({ timeout: 25_000 })
  const s = await page.evaluate(() => getParty())
  assert.ok(s.practice && s.phase === 'final' && !s.fuel)
  assert.equal(s.id, game.id)
  assert.equal(s.event.tick, 840)
  assert.equal(role(s, 0), job)
  await verify(s)
  const best = Math.max(...s.players.map(p => p.score))
  assert.deepEqual(s.winners, s.players.flatMap((p, i) => best && p.score === best ? [i] : []))
  assert.equal(await page.textContent('#result'), roundTitle(s, ['Cat', 'Rabbit', 'Fox', 'Bear'], 0, false))
  const detail = roundDetail(s)
  assert.ok(detail, label + ' missing outcome')
  assert.equal(await page.textContent('#outcome'), game.title + ' · Practice · ' + detail)
  for (const [i, p] of s.players.entries()) {
    assert.equal(p.points, 0)
    const selector = '#totals .p' + i, feedback = pilotResult(s, i)
    assert.ok(feedback && (await page.textContent(selector)).includes(feedback), label + ' feedback ' + feedback)
    assert.equal(await page.textContent(selector + ' b'), p.score + ' pts')
  }
  const next = await page.textContent('#next')
  const total = s.players.reduce((sum, p) => sum + p.score, 0)
  assert.ok(next.includes(total + '/' + s.targets[s.round]), next)
  assert.equal(await page.textContent('#again'), 'Replay')
  assert.equal(await page.textContent('#home'), 'Practice')
  assert.equal(await page.isVisible('#swapJobs'), !!job)
  if (job) {
    assert.ok(next.includes(job), next)
    assert.equal(await page.textContent('#swapJobs'), 'Swap jobs')
    assert.equal(await page.getAttribute('#swapJobs', 'title'), 'Play as ' + game.jobs.find(j => j !== job))
  }
  await fit(page, 'result-' + label,
    '#result,#totals,#next,#outcome,#again,#home,#finishHint' + (job ? ',#swapJobs' : ''))
  return s.players[0].score
}

export async function crater(page, device, helpers, families, only) {
  if (only) assert.ok(families.includes(familyFor(only)), 'Unknown game ' + only)
  const { fit, mode, play, press } = helpers
  const pick = selector => device === 'touch' ? page.tap(selector) : page.click(selector)
  const rounds = new Set()
  // Expose only public observations to the drivers, including on the host.
  await page.evaluate(() => {
    const snapshot = window.getParty
    window.getParty = () => {
      const { seed, event, ...state } = snapshot()
      const { private: plans, ...publicEvent } = event
      return { ...state, event: publicEvent }
    }
  })
  const input = await controls(page, device, press)

  async function act() {
    const { state, enabled, verb } = await page.evaluate(() => {
      const button = document.querySelector('#action')
      return { state: getParty(), enabled: !button.disabled && !!button.getClientRects().length,
        verb: button.querySelector('span').textContent }
    })
    assert.ok(enabled, state.id + ' action unavailable at ' + state.event.tick)
    assert.equal(verb, pilotGame(games[state.round], state, 0).action)
    await input.act()
  }

  async function replay(swap) {
    const selector = swap ? '#swapJobs' : '#again'
    if (device === 'keyboard' || device === 'gamepad') {
      if (swap) {
        if (device === 'keyboard') await page.keyboard.press('ArrowRight')
        else await press(page, 15)
      }
      await page.locator(selector + ':focus').waitFor()
      if (device === 'keyboard') await page.keyboard.press('Enter')
      else await press(page, 0)
    } else await pick(selector)
  }

  async function practice(game, driver, seed) {
    const { id } = game
    const selector = '[data-practice-round="' + games.indexOf(game) + '"]'
    await pick(selector)
    assert.equal(await page.textContent('#practiceTitle'), game.title)
    assert.ok(await page.isVisible('#practiceLesson [data-lesson="' + id + '"]'))
    assert.equal(await page.textContent('#practicePrompt'), lessonPrompt(game, device === 'touch' ? 'touch' : 'mouse'))
    await pick('#practiceMore')
    assert.equal(await page.textContent('#practiceRules'), game.rule)
    const guide = await page.textContent('#practiceControls')
    if (game.jobs) {
      for (const text of [...game.jobs, ...jobActions(game), 'Swap jobs']) assert.ok(guide.includes(text), guide)
    } else assert.equal(guide, prompt(game, device === 'touch' ? 'touch' : 'mouse'))
    await fit(page, 'guide-' + id, selector + ',#practiceTitle,#practiceRules,#practiceControls,#practiceBack,#practiceStart')
    // Pair the same Practice course across Play, Replay and Swap jobs.
    await page.evaluate(n => { Math.random = () => n }, seed)
    await pick('#practiceStart')
    if (await page.getAttribute('#mute', 'aria-pressed') === 'false') await pick('#mute')
    if (device === 'keyboard') await page.keyboard.press('Shift')
    if (device === 'gamepad') await press(page, 4)
    for (const [index, job] of (game.jobs ?? ['']).entries()) {
      const swapped = index === 1
      const scores = []
      let start
      for (const miss of [false, true]) {
        const label = [id, job, miss ? 'miss' : 'success'].filter(Boolean).join('-')
        if (miss || swapped) await replay(!miss)
        await mode(page, device)
        const course = await ready(page, device, game, job, fit, label)
        if (miss) assert.deepEqual(course, start, label + ' replay changed the starting course')
        else start = course
        await play(page, id)
        await opening(page, device, game, job, fit, label, rounds)
        let verify
        try {
          verify = await driver({ ...input, act, page, game: id, device, miss, swapped })
          assert.equal(typeof verify, 'function', label + ' missing outcome check')
        } finally {
          await input.move(0, 0)
        }
        await mode(page, device)
        scores.push(await result(page, game, job, fit, label, verify))
      }
      assert.ok(scores[0] > scores[1], game.title + ' ' + job + ' success vs miss ' + scores)
      console.log(device, page.viewportSize().width, game.title, job, 'success', scores[0], 'miss', scores[1])
    }
    if (game.jobs) {
      await replay(true)
      await ready(page, device, game, game.jobs[0], fit, id + '-restored')
      await pick('#exit')
    } else await pick('#home')
    await page.locator('#practiceGuide').waitFor()
    assert.equal(await page.getAttribute(selector, 'aria-pressed'), 'true')
  }

  try {
    if (page.viewportSize().height <= 568) await page.emulateMedia({ reducedMotion: 'reduce' })
    await pick('#practice')
    assert.equal(await page.textContent('#practiceCount'), games.length + ' games')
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
