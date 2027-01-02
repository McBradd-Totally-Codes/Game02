import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { games } from '../site/catalog.js'
import { createParty, stepParty } from '../site/game.js'
import { join } from './private-votes.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const [url = 'http://localhost:8000/', widthFilter, gameFilter] = process.argv.slice(2)
const layouts = [
  [320, 568, 'touch'], [480, 275, 'touch'], [568, 320, 'touch', true],
  [768, 1024, 'gamepad'], [1024, 768, 'mouse', true], [1366, 768, 'keyboard']
]

// Exercise actual assignment and guest serialization without waiting through a voyage per game.
// Run travel, pinning only the shuffle and the next game. Do not fabricate event roles.
async function fixtures() {
  const room = await join(8)
  const random = Math.random
  const inputs = Array(8).fill({ action: true, choice: 1, x: 0, z: 0 })
  const cases = []
  try {
    Math.random = () => 1 / 16
    for (const [round, game] of games.entries()) {
      if (gameFilter && game.id !== gameFilter) continue
      for (const humans of [1, 2, 8]) {
        const party = createParty(humans === 1, [], 'orbit', humans)
        party.round = party.lineup[0] = round
        party.id = game.id
        party.local = humans === 2
        for (let tick = 0; tick < 1800 && party.phase === 'board'; tick++) stepParty(party, inputs, 1 / 60)
        assert.equal(party.phase, 'brief', game.id)
        assert.equal(party.remaining, 30)
        const seat = humans === 8 ? 7 : 0
        cases.push({ party: seat ? room.sync(party)[seat - 1] : party, seat, shared: party.local })
      }
    }
  } finally {
    Math.random = random
    room.close()
  }
  assert.equal(cases.length, 3 * (gameFilter ? 1 : games.length))
  return cases
}

function installPad() {
  const pad = { connected: true, index: 0, id: 'Test controller', mapping: 'standard',
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
  window.pressPad = async index => {
    for (const pressed of [true, false]) {
      pad.buttons[index].pressed = pressed
      await new Promise(requestAnimationFrame)
    }
  }
}

async function practiceNavigation(page, device) {
  await page.locator('#practice').evaluate(button => button.click())
  for (const method of ['keyboard', 'gamepad']) {
    const key = (code, button) => method === 'keyboard' ? page.keyboard.press(code) :
      page.evaluate(index => pressPad(index), button)
    await key('Enter', 0)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'practiceStart')
    await key('ArrowRight', 15)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'practiceMore')
    await key('Enter', 0)
    assert.ok(await page.locator('#practiceReference').isVisible())
    await key('Enter', 0)
    assert.ok(await page.locator('#practiceLesson').isVisible())
    await key('ArrowLeft', 14)
    await key('ArrowLeft', 14)
    assert.ok(await page.locator('[data-practice-round]:focus').isVisible())
  }
  if (device === 'touch') await page.locator('#practiceTitle').tap()
  if (device === 'mouse') await page.mouse.move(30, 35)
  if (device === 'keyboard') await page.keyboard.press('Shift')
  assert.equal(await page.locator('body').getAttribute('data-input'), device)
}

async function inspect({ cases, device, reduced }) {
  const { games } = await import('./catalog.js')
  const { ruleFor } = await import('./practice.js')
  const { mountBrief } = await import('./briefing.js')
  const { lessonFor, lessonPrompt } = await import('./tutorials.js')
  const $ = id => document.getElementById(id)
  const pilots = ['Cat', 'Rabbit', 'Fox', 'Bear', 'Frog', 'Panda', 'Wolf', 'Koala']
  const issues = []
  const check = (ok, message) => { if (!ok) issues.push(label + ' ' + message) }
  let label
  await document.fonts.ready

  // A clipped flex child can have a perfectly valid parent bounding box.
  // Check the actual line fragments against each clipping ancestor, allowing
  // vertical scrolling only inside the two dedicated reading areas.
  function fit(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let item = walk.nextNode(); item; item = walk.nextNode()) {
      const node = item.parentElement
      if (!item.textContent.trim() || node.closest('svg') || !node.getClientRects().length) continue
      check(parseFloat(getComputedStyle(node).fontSize) >= 11, 'small text ' + item.textContent)
      range.selectNodeContents(item)
      for (const rect of range.getClientRects()) {
        if (!rect.width) continue
        let top = 0, bottom = innerHeight, left = 0, right = innerWidth
        for (let el = node; el; el = el.parentElement) {
          const css = getComputedStyle(el)
          const box = el.getBoundingClientRect()
          if (css.overflowX !== 'visible') {
            left = Math.max(left, box.left)
            right = Math.min(right, box.right)
          }
          if (css.overflowY !== 'visible') {
            top = Math.max(top, box.top)
            bottom = Math.min(bottom, box.bottom)
            if (el.matches('#briefLesson,.practiceInfo') && /auto|scroll/.test(css.overflowY)) {
              bottom += el.scrollHeight - el.clientHeight
              break
            }
          }
        }
        check(rect.left >= left - 2 && rect.right <= right + 2 && rect.top >= top - 2 && rect.bottom <= bottom + 2,
          'clipped ' + item.textContent.trim())
      }
    }
  }

  function target(button) {
    const { x, y, width, height } = button.getBoundingClientRect()
    check(width >= 44 && height >= 44 && x >= 0 && y >= 0 && x + width <= innerWidth && y + height <= innerHeight &&
      button.contains(document.elementFromPoint(x + width / 2, y + height / 2)), 'unreachable ' + button.id)
  }

  function separate(...nodes) {
    const boxes = nodes.filter(node => node.offsetWidth).map(node => node.getBoundingClientRect())
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1)) {
        check(Math.min(a.right, b.right) - Math.max(a.left, b.left) <= 1 ||
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) <= 1, 'overlapping panels')
      }
    })
  }

  function lesson(container, game, options) {
    const expected = lessonFor(game, options)
    const title = $(options?.party ? 'briefTitle' : 'practiceTitle')
    check(title.offsetWidth && title.textContent === game.title, 'title')
    const aim = container.querySelector('.lessonAim')
    check(aim.offsetWidth && aim.textContent === expected.aim, 'objective')
    const runs = container.querySelectorAll('.lessonRun')
    check(runs.length === expected.runs.length, 'pilot count')
    expected.runs.forEach(({ role, steps }, i) => {
      const job = [runs[i].querySelector('.lessonRole'), !options?.party && practiceRole].find(el => el?.offsetWidth)
      if (role) check(job?.offsetWidth && job.textContent.includes(role), 'missing ' + role)
      const lines = [...runs[i].querySelectorAll('.lessonSteps li')]
      check(lines.length === 3 && lines.every((line, j) => line.offsetHeight && line.textContent === steps[j]), 'steps')
    })
    const svg = container.querySelector('.lessonArt svg')
    const box = svg?.getBoundingClientRect()
    check(box?.width >= 132 && box.height >= 59 && svg.getBBox().width > 0, 'empty or tiny illustration')
    for (const text of svg.querySelectorAll('text')) {
      const { width, height } = text.getBoundingClientRect()
      if (width) check(height >= 11, 'small illustration label ' + text.textContent)
    }
    const panel = container.closest('#briefLesson,.practiceInfo')
    check(panel.scrollHeight <= panel.clientHeight + 1, 'lesson needs scrolling')
    const moving = svg?.getAnimations({ subtree: true }).some(a => a.playState === 'running')
    check(moving === !reduced, 'motion preference')
    return svg
  }

  const guide = $('practiceGuide')
  const more = $('practiceMore')
  const start = $('practiceStart')
  for (const { party } of cases.filter(c => c.party.solo)) {
    const game = games[party.round]
    label = game.id + ' Practice'
    guide.querySelector('[data-practice-round="' + party.round + '"]').click()
    lesson($('practiceLesson'), game, { job: 0 })
    const prompt = $('practicePrompt')
    check(prompt.offsetHeight && prompt.textContent === lessonPrompt(game, device), 'device controls')
    check(!start.disabled && /Play/.test(start.textContent), 'Play')
    fit(guide.querySelector('.practiceDetails'))
    fit(guide.querySelector('.practiceActions'))
    separate($('practiceTitle'), $('practicePrompt'), guide.querySelector('.practiceInfo'), start, more)
    target(start)
    target(more)
    more.click()
    check($('practiceRules').offsetHeight && $('practiceRules').textContent === ruleFor(game), 'full rules')
    check($('practiceControls').offsetHeight && $('practiceControls').textContent.trim(), 'full controls')
    fit(guide.querySelector('.practiceDetails'))
    target(start)
    target(more)
    more.click()
    check($('practiceLesson').offsetHeight && !$('practiceReference').offsetHeight, 'return from rules')
  }

  // Mount the shipped briefing on the page with the same visible HUD as changePhase.
  guide.hidden = true
  for (const id of ['intro', 'board', 'path', 'clock', 'controls']) $(id).hidden = true
  $('party').hidden = false
  $('party').classList.add('briefing', 'circuitGame')
  $('mute').click()
  const brief = $('briefing')
  const clicked = []
  const ui = mountBrief(pilots, i => clicked.push(i))
  for (const options of cases) {
    const { party, seat, shared } = options
    const game = games[party.round]
    label = game.id + ' ' + (shared ? 'shared' : seat ? 'guest' : 'solo')
    $('party').classList.toggle('largeCrew', party.humans > 4)
    $('party').dataset.game = game.id
    const mode = shared ? 'keyboard' : device
    ui.render(party, seat, shared, mode)
    const svg = lesson($('briefLesson'), game, options)
    separate($('briefTitle'), $('briefTimer'), $('exit'), $('mute'), $('briefLesson'), $('briefStations'), $('briefWatch'))
    check($('mute').getAttribute('aria-pressed') === 'true', 'mute changed')
    check($('briefSeconds').textContent === '30s', 'timer')
    const keys = lessonPrompt(game, mode, options).split('\n')
    const stations = [...brief.querySelectorAll('.briefPilot:not([hidden])')]
    check(stations.length === (shared ? 2 : 1), 'station count')
    for (const [i, station] of stations.entries()) {
      const button = station.querySelector('button')
      const hint = station.querySelector('.briefKeys')
      check(button.getAttribute('aria-label')?.includes(pilots[shared ? i : seat]), 'ready label ' + i)
      check(button.querySelector('small').textContent === (shared ? ['Space', 'Enter'][i] :
        { keyboard: 'Space', gamepad: 'A' }[device] || ''), 'ready shortcut ' + i)
      check(hint.offsetHeight && hint.textContent === keys[i].replace(/^P[12] · /, ''), 'controls ' + i)
      check(!button.disabled && /Ready/.test(button.textContent), 'Ready ' + i)
      target(button)
      button.click()
      check(clicked.pop() === (shared ? i : seat), 'confirmation assigned to wrong seat')
    }
    fit(brief)
    if (seat || shared) {
      party.readySeats[seat] = true
      party.remaining = 9.9
      ui.render(party, seat, shared, mode)
      check($('briefSeconds').textContent === '10s' && $('ready').disabled, 'waiting state')
      if (shared) check(!$('ready2').disabled, 'second pilot can still confirm')
      if (seat) {
        check($('briefStatus').offsetHeight && /1 of 8/.test($('briefStatus').textContent), 'online status')
        check($('briefCrew').children.length === 8 && $('briefCrew').children[seat].classList.contains('confirmed'),
          'crew status')
      }
      check(svg === brief.querySelector('.lessonArt svg'), 'demo reset on timer update')
      fit(brief)
    }
    ui.hide()
  }
  return issues
}

const cases = await fixtures()
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })
try {
  const selected = layouts.filter(([width]) => !widthFilter || widthFilter === 'all' || Number(widthFilter) === width)
  assert.ok(selected.length, 'Unknown layout')
  for (const [width, height, device, reduced = false] of selected) {
    const touch = device === 'touch' || width === 768
    const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch,
      reducedMotion: reduced ? 'reduce' : 'no-preference' })
    const issues = []
    page.on('pageerror', error => issues.push(String(error)))
    page.on('console', msg => { if (msg.type() === 'error') issues.push(msg.text()) })
    page.on('requestfailed', req => issues.push(req.url() + ' ' + req.failure().errorText))
    await page.addInitScript(installPad)
    await page.goto(url)
    assert.deepEqual(await page.evaluate(async () => (await import('./catalog.js')).games.map(g => [g.id, g.title])),
      games.map(g => [g.id, g.title]), 'Served catalog differs from this checkout')
    await practiceNavigation(page, device)
    issues.push(...await page.evaluate(inspect, { cases, device, reduced }))
    await page.context().close()
    const label = width + '×' + height + ' ' + device + (reduced ? ' reduced motion' : '')
    assert.deepEqual(issues.slice(0, 20), [], label + ' ' + issues.length + ' issues')
    console.log(label, cases.length / 3, 'Practice guides, solo, shared and online briefings passed')
  }
} finally {
  await browser.close()
}
