import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { games } from '../site/catalog.js'
import { familyFor, hasJobs, jobIndex, role } from '../site/challenges/index.js'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const docksOnly = process.argv[3] === 'docks'
const craterOnly = process.argv[3] === 'crater'
const fairOnly = process.argv[3] === 'fair'
const orchardOnly = process.argv[3] === 'orchard'
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })
const page = await browser.newPage({ hasTouch: true })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('requestfailed', request => errors.push(request.url()))
const read = () => page.evaluate(() => getParty())
const team = async () => (await read()).event.teams[0]

async function advance(ms) {
  // Keep each frame below the host's two-second catch-up limit.
  while (ms > 0) {
    const next = Math.min(1500, ms)
    await page.clock.fastForward(next)
    ms -= next
  }
}

async function pad(index) {
  for (const pressed of [true, false]) {
    await page.evaluate(([i, pressed]) => { testPad.buttons[i].pressed = pressed }, [index, pressed])
    await advance(32)
  }
}

async function preview(id, first, second) {
  const index = games.findIndex(g => g.id === id)
  await page.locator('[data-practice-round="' + index + '"]').evaluate(el => el.click())
  if (first) {
    if (await page.isHidden('#practiceRules')) await page.locator('#practiceMore').evaluate(el => el.click())
    const hint = await page.locator('#practiceControls').innerText()
    const initial = first + (id === 'chorus' ? ' pump' : ' first')
    assert.ok(hint.includes(initial) && hint.includes('Swap jobs'), hint)
    if (games[index].jobs) {
      const labels = await page.locator('#practiceControls .jobPair > span').allInnerTexts()
      assert.equal(labels.length, 2)
      const other = second + (id === 'chorus' ? ' pump' : '')
      assert.ok(labels[0].startsWith(initial + ' · ') && labels[1].startsWith(other + ' · '), hint)
      if (id === 'silkrun') {
        assert.deepEqual(labels, ['Courier first · Burst', 'Guard · Snare'])
        assert.equal(await page.textContent('#practiceLesson .lessonRole'), 'Courier')
        assert.equal(await page.locator('#practiceLesson .lessonSteps li').count(), 3)
        assert.equal(await page.locator('#practiceLesson .lessonArt svg').count(), 1)
      }
      if (id === 'bellows') assert.deepEqual(labels, ['Operator first · Push right', 'Crew · Push left'])
      if (id === 'draft') assert.deepEqual(labels, ['Operator first · Sideways', 'Gatherer · Free'])
      if (id === 'fanfold') assert.deepEqual(labels, ['Operator first · Steer', 'Runner · Hop'])
    }
    for (const selector of ['#practiceRules', '#practiceControls', '#practiceStart']) {
      assert.ok(await page.locator(selector).evaluate(el => el.scrollHeight <= el.clientHeight + 1 &&
        el.getBoundingClientRect().bottom <= innerHeight + 1), id + ' ' + selector + ' clipped')
    }
  }
}

async function finish(squad = true) {
  await advance(17500)
  // Pearl Chorus pauses catch-up at each newly presented tide.
  for (let i = 0; i < 5 && (await read()).phase !== 'final'; i++) await advance(1500)
  assert.equal((await read()).phase, 'final')
  assert.equal(await page.isVisible('#swapJobs'), squad)
  assert.equal(await page.textContent('#again'), 'Replay')
  assert.equal(await page.textContent('#home'), 'Practice')
  const issues = await page.evaluate(() => {
    const errors = []
    const rects = []
    for (const node of document.querySelectorAll('#result,#outcome,#totals,#next,#finish button:not([hidden]),#finishHint')) {
      const r = node.getBoundingClientRect()
      if (r.left < 0 || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth ||
          node.scrollWidth > node.clientWidth + 1) errors.push(node.id + ' clipped')
      if (node.matches('button') && (r.height < 44 || !node.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)))) {
        errors.push(node.id + ' unreachable')
      }
      if (rects.some(b => b.right > r.left && b.left < r.right && b.top < r.bottom && b.bottom > r.top)) {
        errors.push(node.id + ' overlaps')
      }
      rects.push(r)
    }
    return errors
  })
  assert.deepEqual(issues, [])
}

async function swap(device) {
  if (device === 'keyboard' || device === 'gamepad') {
    if (device === 'keyboard') await page.keyboard.press('ArrowRight')
    else await pad(15)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'swapJobs')
    if (device === 'keyboard') await page.keyboard.press('Enter')
    else await pad(0)
  } else if (device === 'touch') await page.tap('#swapJobs', { force: true })
  else await page.click('#swapJobs', { force: true })
  assert.equal(await page.getAttribute('body', 'data-input'), device)
}

async function fresh(id, other, job) {
  const s = await read()
  assert.ok(s.id === id && s.practice && s.humans === 1 && s.phase === 'ready')
  const game = games[s.round]
  if (game.jobs) {
    assert.equal(s.event.tick, 0)
    assert.equal(s.event.swapped, other)
    assert.equal(jobIndex(s), Number(other))
    assert.equal(role(s, 0).toLowerCase(), job.toLowerCase())
    assert.equal(role(s, 1).toLowerCase(), game.jobs[Number(!other)].toLowerCase())
    assert.equal(s.event.phase, 'live')
  } else assert.deepEqual(s.event.teams[0].seats, other ? [1, 0] : [0, 1])
  assert.ok(!s.event.teams || s.event.teams.every(t => !t.wave && !t.score))
  const orchard = id === 'draft' || id === 'fanfold'
  assert.ok(s.players.every(p => !p.score && (orchard || id === 'silkrun' ? !p.helped : p.helped === false)))
  if (id === 'silkrun') {
    assert.equal(s.event.solo, Number(other))
    assert.equal(s.event.outcome, '')
    assert.equal(s.event.end, 0)
    assert.ok(s.players.every((p, i) => !p.awake && !p.attempt && !p.cooldown && !p.windup &&
      !p.lunge && !p.burst && p.x === p.startX && p.z === p.startZ && p.bursts === (i === s.event.solo ? 2 : 0)))
    assert.equal(await page.textContent('#goal'), other ? 'Aim ahead and snare the Courier!' :
      'Burst past the Guards to the gate!')
    const hint = await page.textContent('#introHint')
    assert.match(hint, other ? /to snare$/ : /to burst$/)
    assert.equal(await page.textContent('#action span'), other ? 'Snare' : 'Burst')
    for (const i of [0, 1]) {
      const expected = i === s.event.solo ? 'Courier' : 'Guard'
      const lesson = await page.evaluate(async ({ state, seat }) => {
        const { lessonFor, lessonPrompt } = await import('./tutorials.js')
        const game = (await import('./catalog.js')).games[state.round]
        const options = { party: state, seat }
        const view = lessonFor(game, options)
        const prompts = ['keyboard', 'mouse', 'touch', 'gamepad'].map(device => lessonPrompt(game, device, options))
        return { role: view.role, steps: view.steps, prompts }
      }, { state: s, seat: i })
      assert.equal(lesson.role, expected)
      assert.equal(lesson.steps.length, 3)
      const action = expected === 'Courier' ? 'Burst' : 'Snare'
      assert.match(lesson.steps.join(' '), new RegExp(action, 'i'))
      const bindings = ['Space', 'Left click', 'Tap', 'A']
      lesson.prompts.forEach((prompt, index) => {
        assert.ok(prompt.includes(bindings[index]) && prompt.toLowerCase().endsWith(action.toLowerCase()), prompt)
      })
    }
  }
  if (orchard) {
    assert.equal(s.event.solo, Number(other))
    assert.equal(s.players[s.event.solo].z, id === 'draft' ? -4 : -3.3)
    assert.ok(s.players.every(p => !p.captured && !p.out && !p.attempt))
    const hint = await page.textContent('#introHint')
    if (id === 'draft' && other) assert.doesNotMatch(hint, /sideways|left or right|left\/right/i)
    if (id === 'fanfold') assert.equal(/hop/i.test(hint), other)
  }
  assert.equal(await page.isVisible('#swapJobs'), false)
  assert.ok((await page.textContent('#introHint')).startsWith(job + ' · '))
  const layout = page.viewportSize()
  const sizes = game.jobs ? [[320, 568], [568, 320], [480, 275]] : []
  for (const [width, height] of [...sizes, [layout.width, layout.height]]) {
    if (game.jobs) await page.setViewportSize({ width, height })
    assert.ok(await page.locator('#introHint').evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
      el.scrollHeight <= el.clientHeight + 1 &&
      el.getBoundingClientRect().bottom < document.querySelector('#scores').getBoundingClientRect().top),
    id + ' ' + job + ' ' + width + 'x' + height + ' intro clipped or overlaps scores')
  }
}

// Use each second job to credit the human player alongside a real bot.
async function contribute(id) {
  await advance(3770)
  if (id === 'snail') {
    assert.equal(await page.textContent('#action span'), 'Trim')
    assert.equal(await page.isVisible('#moveHint'), false)
    await page.tap('#action', { force: true })
    await advance(64)
    assert.equal((await team()).trim, 'good')
    await advance(1100)
  }
  if (id === 'ember') {
    assert.equal(await page.textContent('#action span'), 'Shield')
    for (let wave = 0; wave < 4; wave++) {
      const key = (await team()).hail < 0 ? 'a' : 'd'
      await page.keyboard.down(key)
      await advance(64)
      await page.keyboard.press('Space')
      await advance(64)
      await page.keyboard.up(key)
      const t = await team()
      assert.ok(t.locked && t.plate === t.hail)
      await advance(wave < 3 ? 3172 : 2080)
    }
  }
  if (id === 'lung') {
    if ((await team()).first === 'in') await advance(710)
    assert.equal(await page.textContent('#alt span'), 'Out')
    assert.ok(await page.locator('#alt.next').isVisible())
    await pad(1)
    assert.equal((await team()).out, 'good')
    await advance(1750)
  }
  if (id === 'copper') {
    assert.equal(await page.textContent('#action span'), 'Pass')
    const { width, height } = page.viewportSize()
    await page.mouse.click(width * .74, height / 2)
    await advance(1420)
    const t = await team()
    assert.equal(t.puck, 1)
    assert.equal(t.phase, 'shoot')
    assert.equal(await page.isVisible('#action'), false)
    assert.match(await page.textContent('#cue'), /Guard/)
    await page.mouse.move(width * .24, height / 2)
    await advance(80)
    assert.equal((await team()).guard, -1)
    await advance(2300)
    assert.ok(await page.isVisible('#action'))
    assert.equal(await page.textContent('#action span'), 'Pass')
  }
  assert.ok((await read()).players[0].helped, id + ' partner badge')
}

try {
  await page.addInitScript(() => {
    window.testPad = { connected: true, index: 0, mapping: 'standard', axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [testPad] })
  })
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:02Z'))
  await page.goto(url)
  await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
    Math.random = () => 3 / 16
    await document.fonts.ready
    document.querySelector('#practice').click()
  })
  const layouts = [
    ['touch', 320, 568], ['keyboard', 568, 320], ['gamepad', 1024, 768], ['mouse', 1366, 768]
  ]
  const crater = games.filter(game => ['rimworks', 'prospectors', 'hollows'].includes(familyFor(game.id)))
  assert.equal(crater.length, 12)
  const orchard = games.filter(game => ['runways', 'forage', 'squalls'].includes(familyFor(game.id)))
  assert.equal(orchard.length, 12)
  const jobs = orchard.filter(game => hasJobs(game.id))
  assert.deepEqual(jobs.map(game => game.id), ['draft', 'fanfold'])
  assert.deepEqual(jobs.map(game => game.jobs), [['Operator', 'Gatherer'], ['Operator', 'Runner']])
  assert.equal(games.length, 141)
  const fair = games.filter(game => ['loomhouse', 'fairground', 'masque'].includes(familyFor(game.id)))
  assert.equal(fair.length, 12)
  const silk = fair.find(game => game.id === 'silkrun')
  assert.deepEqual(fair.filter(game => hasJobs(game.id)).map(game => game.id), ['silkrun'])
  assert.deepEqual(silk.jobs, ['Courier', 'Guard'])
  const docks = games.filter(game => game.jobs && game.id !== 'bellows' && !orchard.includes(game) && !fair.includes(game))
  const bellows = crater.find(game => game.id === 'bellows')
  assert.deepEqual(crater.filter(game => hasJobs(game.id)).map(g => g.id), ['bellows'])
  assert.deepEqual(bellows.jobs, ['Operator', 'Crew'])
  assert.equal(docks.length, 12)
  const cases = [
    ['snail', 'Driver', 'Sailor', 'touch', 320, 568],
    ['ember', 'Carrier', 'Escort', 'keyboard', 480, 275],
    ['lung', 'Inlet', 'Exhaust', 'gamepad', 1024, 768],
    ['copper', 'Striker', 'Feeder + Guard', 'mouse', 1366, 768],
    ...docks.map((game, i) => [game.id, ...game.jobs, ...layouts[i % layouts.length]]),
    ['bellows', ...bellows.jobs, 'gamepad', 320, 568],
    ['draft', ...jobs[0].jobs, 'keyboard', 568, 320],
    ['fanfold', ...jobs[1].jobs, 'touch', 320, 568],
    ['silkrun', ...silk.jobs, 'gamepad', 320, 568]
  ].filter(([id]) => {
    if (fairOnly) return id === silk.id
    if (orchardOnly) return jobs.some(game => game.id === id)
    if (craterOnly) return id === 'bellows'
    return !docksOnly || docks.some(game => game.id === id)
  })
  for (const [width, height] of [[320, 568], [480, 275]]) {
    await page.setViewportSize({ width, height })
    for (const [id, first, second] of cases) await preview(id, first, second)
  }
  for (const [id, first, second, device, width, height] of cases) {
    await page.setViewportSize({ width, height })
    await preview(id, first, second)
    await page.locator('#practiceStart').evaluate(el => el.click())
    await fresh(id, false, first)
    await finish()
    await swap(device)
    await fresh(id, true, second)
    const dock = games.find(game => game.id === id).jobs
    if (id === 'silkrun') {
      await advance(3200)
      for (const device of ['mouse', 'touch', 'gamepad', 'keyboard']) {
        if (device === 'mouse') await page.mouse.move(170, 285)
        if (device === 'touch') await page.touchscreen.tap(80, 285)
        if (device === 'gamepad') await page.evaluate(() => { testPad.axes[0] = .86 })
        if (device === 'keyboard') await page.keyboard.press('ArrowRight')
        await advance(40)
        if (device === 'gamepad') {
          await page.evaluate(() => { testPad.axes[0] = 0 })
          await advance(32)
        }
        assert.equal(await page.getAttribute('body', 'data-input'), device)
        assert.equal(await page.textContent('#action span'), 'Snare')
        assert.equal(await page.textContent('#action small'), {
          mouse: 'Left click', touch: 'Tap', gamepad: 'A', keyboard: 'Space'
        }[device])
        assert.equal((await read()).players[0].attempt, 0)
      }
      await page.keyboard.press('Space')
      await advance(40)
      const guard = (await read()).players[0]
      assert.equal(guard.attempt, 1)
      assert.ok(guard.windup > 0 && guard.awake)
      assert.equal(await page.isVisible('#action'), false)
      assert.equal(await page.isVisible('#moveHint'), false)
    }
    if (!dock) await contribute(id)
    await finish()
    if (!dock) assert.ok((await read()).players[0].score > 0)
    await page.click('#again', { force: true })
    await fresh(id, true, second)
    await finish()
    await swap('touch')
    await fresh(id, false, first)
    await finish()
    await page.click('#home', { force: true })
    assert.equal(await page.textContent('#practiceTitle'), games.find(game => game.id === id).title)
    if (dock) {
      await page.locator('#practiceStart').evaluate(el => el.click())
      await fresh(id, false, first)
      await page.keyboard.press('Escape')
    }
    console.log(id, device, width + 'x' + height, 'swap, replay and swap back passed')
  }
  if (!docksOnly) {
    await page.setViewportSize({ width: 320, height: 568 })
    const singleJobs = [
      ...(orchardOnly || fairOnly ? [] : crater),
      ...(craterOnly || fairOnly ? [] : orchard),
      ...(craterOnly || orchardOnly ? [] : fair)
    ]
    for (const game of singleJobs.filter(g => !g.jobs)) {
      await preview(game.id)
      assert.doesNotMatch(await page.textContent('#practiceControls'), /Swap jobs/)
      if (game.id === 'sipper') assert.match(await page.textContent('#practiceControls'), /rise or hide/i)
      await page.locator('#practiceStart').evaluate(el => el.click())
      await finish(false)
      await page.click('#home', { force: true })
      assert.equal(await page.textContent('#practiceTitle'), game.title)
    }
  }
  if (!docksOnly && !craterOnly && !orchardOnly && !fairOnly) {
    await preview('flutes')
    await page.locator('#practiceStart').evaluate(el => el.click())
    await finish(false)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
