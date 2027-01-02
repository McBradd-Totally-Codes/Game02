import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'
import { familyFor, role } from '../site/challenges/index.js'
import { bindings, jobActions, motionHint, pilotGame, prompt } from '../site/input.js'
import { pilotResult, roundDetail, roundTitle } from '../site/round-results.js'
import { lessonFor, lessonPrompt } from '../site/tutorials.js'
import { branchPoint, huskMesh } from '../site/challenges/runways.js'
import { blossomAt, fallingRings, gliderAt, sunAt } from '../site/challenges/forage.js'
import { fanSeam, irisPose, irisClear } from '../site/challenges/squalls.js'
import { controls } from './weather-inputs.mjs'

export const orchardFamilies = ['runways', 'forage', 'squalls']
// Pick courses with a clear split between the two sides of the fan
// and a crew that can be beaten with a short reversal.
const seeds = { draft: 3 / 1024, fanfold: 84 / 1024 }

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
    assert.equal(s.event.swapped, job !== 'Operator')
    assert.equal(s.event.solo, Number(job !== 'Operator'))
    const goals = game.id === 'draft' ? [/sweep/i, /gather/i] : [/sweep/i, /hop/i]
    assert.match(goal, goals[Number(s.event.swapped)])
  } else assert.equal(goal, game.goal)
  const hint = prompt(pilotGame(game, s, 0), device, s.event, 0)
  assert.equal(await page.textContent('#introHint'), job ? job + ' · ' + hint : hint)
  await fit(page, 'intro-' + label, '#title,#goal,#introHint,#count')
  return { event: s.event, players: s.players }
}

// Read the opening pose and its prompts on the same frame.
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
  assert.ok(state.players.every(p => p.score === 0))
  const initial = { branchline: '0%', husk: '0m', windstitch: '0/3', barkecho: '0/3',
    porters: 'In', irisrain: 'In', fanfold: '–', softstop: '–' }
  assert.equal(tile, initial[game.id] ?? '0', label + ' stale progress')
  assert.equal(muted, 'true')
  assert.match(cue, /\S/)
  if (job) assert.ok(team.includes(job), team)
  const pilot = pilotGame(game, state, 0)
  if (game.id === 'draft') assert.equal(!!pilot.horizontal, job === 'Operator')
  const action = job === 'Operator' ? '' : game.action
  assert.equal(pilot.action, action)
  const steering = game.control !== 'tap'
  assert.deepEqual(visible, [steering, steering, !!action, false, false], label)
  const selectors = ['#scores', '#exit', '#mute', '#clock', '#team', '#cue']
  if (steering) {
    assert.equal(hint, motionHint(pilot, device))
    selectors.push('#moveHint')
  }
  if (action) {
    assert.equal(verb, action)
    assert.equal(key, device === 'touch' ? 'Tap' : bindings[device][1])
    assert.ok(enabled)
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

export async function orchard(page, device, helpers, families, only) {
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
  async function selectDevice() {
    if (device === 'keyboard') await page.keyboard.press('Shift')
    if (device === 'gamepad') await press(page, 4)
    await mode(page, device)
  }
  // Side views can collapse the entire Z axis. Aim across the viewport
  // instead of trying to invert a depth scale of zero.
  const sideways = (x, z) => {
    if (!x) return input.move(0, 0)
    assert.equal(z, 0)
    const { width, height } = page.viewportSize()
    return page.mouse.move(x < 0 ? 12 : width - 12, height / 2)
  }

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

  async function practice(game, seed) {
    const { id } = game
    const selector = '[data-practice-round="' + games.indexOf(game) + '"]'
    await pick(selector)
    assert.equal(await page.textContent('#practiceTitle'), game.title)
    const lesson = lessonFor(game, { job: 0 })
    const art = '#practiceLesson [data-lesson="' + id + '"] .lessonArt svg'
    assert.ok(await page.isVisible(art))
    assert.equal(await page.getAttribute(art, 'viewBox'), '0 0 320 144')
    assert.equal(await page.textContent('#practiceLesson .lessonAim'), lesson.aim)
    assert.deepEqual(await page.locator('#practiceLesson li').allTextContents(), lesson.steps)
    if (lesson.role) assert.equal(await page.textContent('#practiceLesson .lessonRole'), lesson.role)
    await selectDevice()
    assert.equal(await page.textContent('#practicePrompt'), lessonPrompt(game, device))
    await fit(page, 'lesson-' + id, '#practiceTitle,#practiceLesson .lessonArt,#practicePrompt,#practiceMore,#practiceStart')
    await pick('#practiceMore')
    await selectDevice()
    assert.equal(await page.textContent('#practiceRules'), game.rule)
    const guide = await page.textContent('#practiceControls')
    if (game.jobs) {
      const tools = id === 'draft' ? ['Sideways', 'Free'] : jobActions(game)
      for (const text of [...game.jobs, ...tools, 'Swap jobs']) assert.ok(guide.includes(text), guide)
    } else assert.equal(guide, prompt(game, device))
    await fit(page, 'guide-' + id, selector + ',#practiceTitle,#practiceRules,#practiceControls,#practiceBack,#practiceStart')
    // Pair the same Practice course across Play, Replay and Swap jobs.
    await page.evaluate(n => { Math.random = () => n }, seed)
    await pick('#practiceStart')
    if (await page.getAttribute('#mute', 'aria-pressed') === 'false') await pick('#mute')
    await selectDevice()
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
          const horizontal = game.horizontal || id === 'draft' && !swapped
          const move = device === 'mouse' && horizontal ? sideways : input.move
          const point = device === 'mouse' ? input.point : undefined
          verify = await drive({ read: input.read, until: input.until, move, point, act, page, game: id, miss, swapped })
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
    await pick('#home')
    await page.locator('#practiceGuide').waitFor()
    if (game.jobs) {
      // Leaving a swapped assignment and starting a new Practice must
      // restore the Operator, even though Replay kept the other job.
      assert.equal(await page.textContent('#practiceLesson .lessonRole'), game.jobs[0])
      await pick('#practiceStart')
      await selectDevice()
      await ready(page, device, game, game.jobs[0], fit, id + '-restored')
      await pick('#exit')
      await page.locator('#practiceGuide').waitFor()
    }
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
      const filter = '[data-practice-filter="' + family + '"]'
      await pick(filter)
      assert.deepEqual(await page.locator('[data-practice-round]:visible').allTextContents(), list.map(g => g.title))
      await fit(page, 'filter-' + family, filter + ',#practiceCount,#practiceStart')
      const seed = seeds[game.id] ?? 3 / 16
      try {
        await practice(game, seed)
        assert.equal(await page.getAttribute(filter, 'aria-pressed'), 'true')
      } catch (cause) {
        throw new Error(game.id + ' seed ' + seed + ' on ' + device, { cause })
      }
    }
  } finally {
    await input.close()
  }
}

// All decisions use public snapshots and the same steering and action inputs
// as the live client. Keep the full timers and score only at the podium.
export async function drive({ game, miss, swapped, read, until, move, point, act, page }) {
  const wait = test => until(({ players: [p], event: e }) => test(p, e))
  const next = (s, ticks = 5) => wait((p, e) => e.decided || e.tick >= s.event.tick + ticks)
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const quiet = async () => {
    if (page) await page.locator('#action').waitFor({ state: 'hidden', timeout: 900 })
  }
  async function aim(p, target, dead = .2) {
    const d = distance(p, target)
    return d <= dead ? move(0, 0) : move((target.x - p.x) / d, (target.z - p.z) / d)
  }

  async function branchline() {
    await act()
    const launch = await wait(p => p.air === 2)
    if (miss) {
      await act()
      await wait(p => p.air === 1)
      await act()
      await wait(p => p.fold && !p.air)
      await quiet()
      await move(1, 0)
      await wait(p => p.rub)
      return
    }
    // Coast between puffs and bank against the coming curve.
    let s = launch, refilled = false
    for (;;) {
      const p = s.players[0]
      if (p.finish) break
      assert.ok(!p.fold && p.tick < 792, 'Could not clear the last bend')
      const { curve } = branchPoint(s.event, p.distance + 1)
      const bank = curve * p.speed * 25 - .83 * p.offset - 6 * p.vx
      await move(Math.abs(bank) > .3 ? Math.sign(bank) : 0, 0)
      if (p.air === 3) {
        refilled = true
        if (!curve || p.tick - p.strike >= 80) await act()
      }
      s = await next(s)
    }
    assert.ok(refilled)
  }

  async function husk() {
    await act()
    await wait(p => p.huskGear === 1)
    if (miss) {
      await act()
      await wait(p => p.cooldown && p.huskGear === 1 && !p.rpm)
      await quiet()
      return
    }
    for (let gear = 1; gear <= 3; gear++) {
      await wait((p, e) => p.huskGear === gear && huskMesh(e, p).ready)
      await act()
      const shifted = await wait(p => p.huskGear === gear + 1)
      assert.equal(shifted.players[0].miss, -99)
    }
    await quiet()
  }

  async function windstitch() {
    let s = await read()
    for (let fork = 0; fork < 3; fork++) {
      const side = s.event.short[fork] * (miss ? 1 : -1)
      await move(side, 0)
      await wait(p => p.side === side)
      await move(0, -1)
      s = await wait(p => p.distance > 1)
      if (miss) {
        await move(side, 0)
        await wait(p => p.stun && p.miss > 0)
        return
      }
      while (s.players[0].junction === fork) {
        const p = s.players[0]
        assert.ok(!p.stun && p.tick < 792)
        // Stop the forward walk to lean against a sideways drift.
        const drift = p.offset + 3 * p.vx
        if (Math.abs(drift) > .35) await move(-Math.sign(drift), 0)
        else await move(0, -1)
        s = await next(s, 4)
      }
      await move(0, 0)
    }
  }

  async function barkecho() {
    for (let fork = 0; fork < 3; fork++) {
      // Wait for the bubbles of a previous rider to show a rise or a loop.
      const known = e => e.marks[fork].findIndex(m => m && e.tick - m.start > 24 && m.rise !== miss)
      const s = await wait((p, e) => known(e) >= 0)
      const line = known(s.event)
      await move(line === 0 ? -1 : 1, 0)
      if (line === 1) {
        await wait(p => p.steered)
        await move(0, 0)
      }
      await wait(p => p.line === line)
      await act()
      await wait(p => p.ride && p.attempt === fork + 1)
      await quiet()
      await move(0, 0)
      const arrival = await wait(p => !p.ride)
      const p = arrival.players[0]
      assert.equal(p.junction, miss ? fork : fork + 1)
      assert.ok(!p.steered && p.line === -1)
      if (miss) return
    }
  }

  if (familyFor(game) === 'runways') {
    await ({ branchline, husk, windstitch, barkecho })[game]()
    return ({ players }) => {
      const p = players[0]
      const first = Math.min(...players.map(q => Math.floor((q.finish ?? Infinity) / 24)))
      assert.equal(!!p.finish, !miss)
      assert.equal(p.score, miss ? 0 : Math.floor(p.finish / 24) === first ? 6 : 5)
      if (game === 'windstitch' || game === 'barkecho') assert.equal(p.junction, miss ? 0 : 3)
      if (game === 'husk') assert.equal(p.huskGear, miss ? 1 : 4)
      if (miss) assert.ok(p.miss > 0)
    }
  }

  if (game === 'hatrack') {
    let s = await read()
    const first = fallingRings(s.event, s.players[0])[0]
    if (miss) {
      await move(-Math.sign(first.x), 0)
      await wait(p => p.miss === first.at)
    } else {
      while (s.players[0].tick < 640) {
        const p = s.players[0]
        const ring = fallingRings(s.event, p).find(r => r.at - 4 * p.stack > p.tick)
        if (!ring) await move(0, 0)
        else {
          const brake = 6 + 1.5 * p.stack
          await aim({ x: p.x + p.vx * brake, z: p.z + p.vz * brake }, ring, .28)
        }
        s = await next(s)
      }
      assert.ok(s.players[0].caught & 1)
    }
    return ({ players: [p] }) => {
      assert.equal(p.score, p.stack)
      assert.ok(miss ? !p.stack : p.stack >= 3)
    }
  }

  if (game === 'sunspool') {
    if (miss) {
      await move(1, 0)
      await wait(p => p.x >= 0)
    } else {
      let s = await read()
      while (s.players[0].light < 120 && s.event.tick < 760) {
        await aim(s.players[0], sunAt(s.event, s.event.tick + 9))
        s = await next(s)
      }
    }
    return ({ players: [p] }) => {
      assert.equal(p.awake, !miss)
      assert.equal(p.score, Math.floor(p.light / 6))
      assert.ok(miss ? !p.light : p.score >= 20)
    }
  }

  if (game === 'nectar') {
    let s = await read()
    const start = s.players[0]
    const flower = s.event.flowers.filter(f => f.value === 1)
      .sort((a, b) => distance(start, a) - distance(start, b))[0]
    while (distance(s.players[0], flower) > .54) {
      await aim(s.players[0], flower)
      s = await next(s, 3)
    }
    await move(0, 0)
    assert.equal(blossomAt(s.event, s.players[0]).slot, flower.slot)
    await act()
    s = await wait(p => p.bulb === 1 && p.attempt === 1)
    await quiet()
    if (!miss) {
      while (s.players[0].bulb) {
        await aim(s.players[0], gliderAt(s.event, s.event.tick + 9))
        s = await next(s)
      }
      assert.ok(s.players[0].strike > s.players[0].filled)
    }
    return ({ players: [p] }) => {
      assert.equal(p.bulb, miss ? 1 : 0)
      assert.equal(p.score, miss ? 0 : 1)
    }
  }

  if (game === 'draft') {
    if (!swapped) {
      await move(miss ? -1 : 1, 0)
      await wait((p, e) => Math.abs(e.angle) >= 1)
    } else if (miss) {
      // A four-unit mouse move from −3.9 stops within the dead zone of
      // +0.1, just short of center. Aim past center on the same strip.
      if (point) await point(1, (await read()).players[0].z)
      else await move(1, 0)
      await wait(p => p.x >= 0)
    } else {
      let s = await read()
      while (!s.players[0].score) {
        const p = s.players[0]
        const seed = s.event.seeds.filter(a => a.owner < 0)
          .sort((a, b) => distance(p, a) - distance(p, b))[0]
        assert.ok(seed && !p.captured)
        await aim(p, seed)
        s = await next(s, 4)
      }
    }
    return ({ players: [p], event: e }) => {
      const fins = e.seeds.filter(a => a.owner === 0).reduce((sum, a) => sum + a.value, 0)
      assert.equal(p.score, fins)
      if (swapped) assert.equal(p.awake, !miss)
      else assert.ok(e.on && Math.sign(e.angle) === (miss ? -1 : 1))
      if (!miss) assert.ok(fins > 0)
    }
  }

  if (game === 'porters') {
    if (miss) {
      await move(0, 1)
      await wait(p => p.out)
    } else {
      let s = await read()
      while (!s.event.decided && s.event.tick < 832) {
        const p = s.players[0], e = s.event
        assert.ok(!p.out, 'The belt carried the pilot over the edge at ' + p.out)
        const row = e.rows.find(r => (r.at - e.tick) * .076 + p.z + 5.33 > -1)
        // Aim through the moving gap and keep stepping against the belt.
        const x = row ? row.side * (row.gap + row.sway) : 0
        const dx = x - p.x
        await move(Math.abs(dx) > .25 ? Math.sign(dx) : 0, p.z > -1.4 ? -1 : 0)
        s = await next(s, 4)
      }
    }
    return ({ players: [p] }) => {
      assert.ok(p.active)
      assert.equal(!!p.out, miss)
      assert.equal(p.score, miss ? 0 : 5)
    }
  }

  if (game === 'irisrain') {
    let s = await read()
    for (let wave = 0; wave < 4 && !s.event.decided; wave++) {
      s = await wait((p, e) => e.wave === wave)
      const iris = s.event.iris
      const target = irisPose(iris, iris.close).holes[0]
      const aimAt = miss ? iris.holes[0] : target
      while (distance(s.players[0], aimAt) > .32 && s.event.tick < iris.close - 5) {
        await aim(s.players[0], aimAt)
        s = await next(s, 4)
      }
      await move(0, 0)
      s = await wait((p, e) => e.tick >= iris.close)
      const p = s.players[0]
      assert.equal(irisClear(p, target), !miss)
      assert.equal(!!p.out, miss)
      if (miss) break
    }
    return ({ players: [p] }) => {
      assert.equal(!!p.snag, miss)
      assert.equal(p.score, miss ? 0 : 5)
    }
  }

  if (game === 'fanfold') {
    if (!swapped) {
      let s = await read(), x = -1
      await move(x, 0)
      if (miss) await wait((p, e) => e.rack.charge >= 65)
      else while (!s.event.decided && s.event.tick < 834) {
        const seam = fanSeam(s.event)
        const ahead = s.players.slice(1).some(p => !p.out && (p.x - seam.x) * x > -.5)
        if (!seam.bend && !ahead) {
          x *= -1
          await move(x, 0)
        }
        s = await next(s)
      }
    } else if (miss) {
      // Hop in place. The apron still retracts under an inactive runner.
      await act()
      await wait(p => p.jump)
      await quiet()
      await wait(p => p.out)
    } else {
      await move(1, 0)
      await wait(p => !p.apron)
      await move(0, 0)
      let s = await read()
      while (!s.event.decided && s.event.tick < 830) {
        const seam = fanSeam(s.event), p = s.players[0]
        assert.ok(!p.out, 'Runner caught by the fold at ' + p.out)
        const ahead = (p.x - seam.x) * seam.dir
        // Use the landing to run clear while Hop recharges. Return to
        // the middle before the next sweep, leaving room on both sides.
        const x = seam.charge < 120 ? 0 : p.cooldown > 15 ? Math.sign(p.x - seam.x) :
          Math.abs(p.x) > .4 ? -Math.sign(p.x) : 0
        await move(x, 0)
        if (seam.half && !seam.bend && ahead >= 0 && ahead <= 4 && !p.cooldown && !p.arm) {
          await act()
          await quiet()
        }
        s = await next(s, 3)
      }
    }
    return ({ players: [p, ...others], event: e }) => {
      assert.equal(p.score, miss ? 0 : 5)
      if (!swapped) {
        if (miss) assert.ok(!p.active && !e.falls && e.rack.charge)
        else assert.ok(p.active && e.falls && others.every(q => q.out))
      } else if (miss) assert.ok(p.out && !p.active && p.apron)
      else assert.ok(p.active && !p.out && p.attempt > 0 && p.cross)
    }
  }

  assert.equal(game, 'softstop')
  // Compare braking distance with the visible gap. The cable coasts
  // for about twenty current-speed steps before the pad springs back.
  await wait(p => p.speed && p.gap < (miss ? 13 : 34) * p.speed)
  await act()
  await quiet()
  const { players: [p] } = await wait(p => p.mm != null)
  assert.ok(p.brake && p.brake <= 744 && p.coast > 0)
  assert.equal(!!p.hit, miss)
  assert.equal(p.score, 0)
  return ({ players }) => {
    const best = Math.min(...players.map(q => q.mm || Infinity))
    assert.equal(players[0].mm, Math.ceil(p.minGap / 1000))
    assert.equal(players[0].score, miss ? 0 : p.mm === best ? 5 : 3)
  }
}
