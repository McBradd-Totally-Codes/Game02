import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { games } from '../site/catalog.js'
import { familyFor } from '../site/challenges/index.js'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const [layout, filter] = process.argv.slice(3)
const args = process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : []
const browser = await chromium.launch({ args })
const expedition = game => ['rescue', 'tactics', 'racing'].includes(familyFor(game.id))
const objectives = new Set(['choir', 'dewdrop', 'hem', 'luggage', 'lodestone', 'crackle', 'molt', 'springtail',
  'snail', 'ember', 'lung', 'copper'])
const timed = {
  faultline: ['steer'], knuckle: ['move', 'Plant'], gimbal: ['steer'], vane: ['steer'],
  inlay: ['steer'], caliper: ['move', 'Next'], whisker: ['choice', 'Curl', 'Fan'], spritz: ['move', 'Spray'],
  gondola: ['move', 'Jump'], vapor: ['steer'], tiller: ['move', 'Pump'], warren: ['move', 'Prune']
}
const docks = {
  chime: ['Cast', 'Tune'], bore: ['Chip', 'Chip'], parcelwing: ['Send', 'Stamp'], rebound: ['Deflect', 'Deflect'],
  wake: ['', 'Vent'], glimmer: ['Close', ''], reefway: ['Surge', ''], sluice: ['Stretch', 'Fire'],
  seedling: ['Free', 'Free'], relayreef: ['Pass', ''], mothrun: ['', ''], chorus: ['Lift', 'Lift']
}
const crater = {
  corkscrew: ['steer'], bellows: ['steer'], pumice: ['move', 'Flex'], dimple: ['steer'],
  scarline: ['move', 'Cut'], geode: ['move', 'Ride'], facet: ['move', 'Chip'], prismpress: ['tap', 'Seal'],
  sipper: ['move', 'Rise'], drumfoot: ['steer'], tessera: ['move', 'Seat'], capstan: ['steer']
}
const orchard = {
  branchline: ['move', 'Puff'], husk: ['tap', 'Gear up'], windstitch: ['steer'], barkecho: ['move', 'Ride'],
  hatrack: ['steer'], sunspool: ['steer'], nectar: ['move', 'Fill'], draft: ['steer'],
  porters: ['steer'], irisrain: ['steer'], fanfold: ['move', 'Hop'], softstop: ['tap', 'Brake']
}
const fair = {
  clasp: ['move', 'Lift'], tassel: ['move', 'Feed'], pleat: ['move', 'Flip'], batik: ['steer'],
  guyline: ['move', 'Leap'], drumskin: ['tap', 'Strike'], postmark: ['move', 'Send'], skywhale: ['tap', 'Pump'],
  canopy: ['move', 'Hop'], turncoat: ['steer'], cameo: ['move', 'Fan'], silkrun: ['move', 'Burst']
}
const sharedGames = ['snail', 'ember', 'lung', 'copper', ...Object.keys(timed), ...Object.keys(docks),
  ...Object.keys(crater), ...Object.keys(orchard), ...Object.keys(fair)]
const selected = id => !filter || filter === id || filter === 'timed' && id in timed ||
  filter === 'objectives' && objectives.has(id) || filter === 'docks' && id in docks ||
  filter === 'crater' && id in crater || filter === 'orchard' && id in orchard || filter === 'fair' && id in fair

function installPad() {
  window.testPad = {
    connected: true, index: 0, mapping: 'standard', id: 'Test controller',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
  }
  Object.defineProperty(navigator, 'getGamepads', {
    value: () => [window.testPad, null, null, null]
  })
}

async function openPractice(page) {
  await page.addInitScript(installPad)
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:02Z'))
  await page.goto(url)
  const ids = await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
    window.controlsFor = (await import('./challenges/index.js')).controlsFor
    window.role = (await import('./challenges/index.js')).role
    const { games } = await import('./catalog.js')
    await document.fonts.ready
    document.querySelector('#practice').click()
    return games.map(game => game.id)
  })
  assert.deepEqual(ids, games.map(game => game.id), 'Served catalog differs from this checkout')
  assert.equal(await page.locator('[data-practice-round]').count(), games.length)
}

async function startRound(page, index, seed = 3 / 16) {
  await page.evaluate(({ index, seed }) => {
    Math.random = () => seed
    document.querySelector('[data-practice-round="' + index + '"]').click()
    document.querySelector('#practiceStart').click()
  }, { index, seed })
  // The game caps elapsed time at two seconds per frame. Split the countdown.
  await page.clock.fastForward(1600)
  await page.clock.fastForward(1600)
}

async function switchInput(page, mode, index, step) {
  const { width, height } = page.viewportSize()
  // Move far enough from the previous mouse location to count as a new input.
  if (mode === 'mouse') await page.mouse.move(width * .54 + (index % 2) * 20 + step * 10, height * .57)
  if (mode === 'keyboard') await page.keyboard.press('ArrowRight')
  if (mode === 'touch') await page.touchscreen.tap(width * .29, height * .58)
  if (mode === 'gamepad') await page.evaluate(() => { testPad.axes[0] = .86 })
  await page.clock.fastForward(40)
  if (mode === 'gamepad') {
    await page.evaluate(() => { testPad.axes[0] = 0 })
    await page.clock.fastForward(32)
  }
}

// Check what is actually displayed, independently of the game's hint generator.
function checkPrompts({ game, mode, objective, shared = false }) {
  const issues = []
  const state = getParty()
  if (state?.phase !== 'play' || state.id !== game.id) issues.push('Expected active game, got ' + state?.id + ' ' + state?.phase)
  if (issues.length) return issues
  if (document.body.dataset.input !== mode) issues.push('Input stayed on ' + document.body.dataset.input)
  const { id } = game
  const e = state.event
  const p = state.players[0]
  const team = e?.teams?.[p.crew]
  const dock = !!game.jobs
  const crater = ['rimworks', 'prospectors', 'hollows'].includes(game.family)
  const orchard = ['runways', 'forage', 'squalls'].includes(game.family)
  const fair = ['loomhouse', 'fairground', 'masque'].includes(game.family)
  const timed = dock || crater || orchard || fair || ['tremors', 'trials', 'outposts'].includes(game.family)
  function prompts(i) {
    const player = state.players[i]
    if (fair) {
      if (e.phase !== 'live' || e.end || player.out || player.locked ||
          id === 'drumskin' && player.swung[Math.floor(player.tick / 99)] >= 0 ||
          id === 'silkrun' && (player.lunge || player.windup || player.stun)) {
        return { control: 'watch', action: '' }
      }
      if (player.cooldown || player.leap || player.stun || game.control === 'steer') {
        return { control: 'steer', action: '' }
      }
      const action = id === 'silkrun' && i !== e.solo ? 'Snare' :
        id === 'clasp' && player.hook.length ? 'Set' : game.action
      return { control: game.control, action }
    }
    if (!crater) return controlsFor(state, i)
    // The displayed pulse lock precedes public settlement. Use the
    // accepted host entry only for this local pilot's own test expectation.
    const locked = e.private?.lanes?.[i]?.lock
    if (e.phase !== 'live' || player.out || player.finish || locked ||
        id === 'bellows' && e.winner ||
        id === 'prismpress' && (player.seal >= 0 || player.tick >= 774) ||
        id === 'pumice' && player.tick >= 720 || id === 'corkscrew' && player.tick >= 744) {
      return { control: 'watch', action: '' }
    }
    return { control: game.control, action: id === 'sipper' && player.rising ? 'Hide' : game.action }
  }
  const job = (dock || crater || orchard || fair) && prompts(0)
  const horizontal = game.horizontal || id === 'draft' && e.solo === 0
  const control = job ? job.control : id === 'snail' || id === 'ember' || id === 'copper' && team.phase === 'pass'
    ? 'steer' : game.control
  const opening = id === 'choir' && p.samples >= 2 && (p.fork < 0 || p.fans.some(f => f.fork === p.fork))
  const [primary, secondary, direction] = {
    mouse: ['Left click', 'Right click', 'Point'],
    keyboard: ['Space', 'Enter', horizontal ? 'A/D' : 'WASD'],
    touch: ['Tap', 'Tap', 'Drag'],
    gamepad: ['A', 'B', 'Stick']
  }[mode]
  const boxes = new Map()

  function checkLayout(id, expected, el = document.getElementById(id)) {
    const rect = el.getBoundingClientRect()
    const visible = el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !!rect.width && !!rect.height
    if (visible !== expected) issues.push(id + (expected ? ' hidden' : ' unexpectedly visible'))
    if (!visible) return null
    if (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1 ||
        el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
      issues.push(id + ' clipped')
    }
    for (const [other, box] of boxes) {
      if (Math.min(rect.right, box.right) - Math.max(rect.left, box.left) > 1 &&
          Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) > 1) {
        issues.push(id + ' overlaps ' + other)
      }
    }
    boxes.set(id, rect)
    if (el.matches('button:enabled') &&
        !el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))) {
      issues.push(id + ' obstructed')
    }
    return el
  }

  function checkButton(id, expected, binding, label) {
    const button = checkLayout(id, expected)
    if (!button) return
    const key = button.querySelector('small')
    const name = button.querySelector('span')
    if (key.textContent !== binding || key.checkVisibility() !== (mode !== 'touch')) {
      issues.push(id + ' expected ' + binding + ', got ' + button.innerText)
    }
    if (!name.checkVisibility() || name.textContent !== label) {
      issues.push(id + ' expected label ' + label + ', got ' + name.textContent)
    }
  }

  if (objective || timed) {
    checkLayout('scores', true)
    const cue = checkLayout('cue', true)
    const message = cue?.innerText.trim() ?? ''
    if (!message) issues.push('Missing cue for ' + (team ?? e).phase)
    if (dock) {
      const jobs = checkLayout('team', true)?.innerText ?? ''
      for (const i of shared ? [0, 1] : [0]) {
        const name = role(state, i).toLowerCase()
        if (id === 'silkrun' && name !== (i === e.solo ? 'courier' : 'guard')) issues.push('Wrong Silk Run job')
        const prompt = shared ? 'p' + (i + 1) + ' ' + name : name
        if (!jobs.toLowerCase().includes(prompt)) issues.push('Missing ' + prompt + ' in ' + jobs)
      }
    }
    if (id === 'crackle') {
      const expected = p.wrench ? '+2' : p.claim === -1 || e.phase === 'reveal' ? 'Miss' :
        p.claim >= 0 ? 'Locked' : e.phase === 'cold' ? 'Wait' : 'Claim!'
      if (message !== expected) issues.push('Expected ' + expected + ', got ' + message)
    }
    if (id === 'luggage' && p.locked && e.phase === 'play' && !message.endsWith('Sealed')) {
      issues.push('Missing sealed receipt')
    }
    if (id === 'hem' && e.phase === 'reveal' && !message.includes(p.percent)) issues.push('Missing fit percentage')
    if (id === 'dewdrop' && p.stun && message !== 'Popped!') issues.push('Missing burst cue')
    if (p.out && ['lodestone', 'molt'].includes(id) && !p.score && message !== 'Out') issues.push('Missing out cue')
    if (shared) {
      // The transparent flex container spans the gap occupied by scores.
      // Measure the two visible instructions individually.
      for (const id of ['action', 'alt', 'moveHint']) checkLayout(id, false)
      const keys = [1, 2].map(n => document.getElementById('keys' + n))
      for (const key of keys) {
        checkLayout(key.id, true, key.parentElement)
        if (!key.checkVisibility() || key.scrollWidth > key.clientWidth + 1 || key.scrollHeight > key.clientHeight + 1) {
          issues.push(key.id + ' hidden or clipped')
        }
      }
      let expected = {
        snail: ['A/D', 'Trim · Enter'],
        ember: ['A/D', 'Left/Right\nShield · Enter'],
        lung: ['In · Space\nOut · F', 'In · Enter\nOut · Shift'],
        copper: team?.phase === 'pass' ? ['A/D', 'Left/Right\nPass · Enter'] : ['A/D\nShoot · Space', 'Left/Right']
      }[id]
      if (dock || crater || orchard || fair) {
        expected = [0, 1].map(i => {
          const { control, action } = prompts(i)
          const sideways = game.horizontal || id === 'draft' && e.solo === i
          const move = sideways ? ['A/D', 'Left/Right'][i] : ['WASD', 'Arrows'][i]
          if (control === 'watch') return 'Watch'
          if (control === 'steer') return move
          return (control === 'move' ? move + '\n' : '') + action + ' · ' + ['Space', 'Enter'][i]
        })
        if (!/^P1 .+\s(?:· )?P2 .+/.test(message)) issues.push('Missing separate job cues ' + message)
      } else if (timed) {
        const horizontal = ['gondola', 'tiller'].includes(id)
        const movement = horizontal ? ['A/D', 'Left/Right'] : ['WASD', 'Arrows']
        expected = control === 'steer' ? movement :
          id === 'whisker' ? ['Curl · Space\nFan · F', 'Curl · Enter\nFan · Shift'] :
          [movement[0] + '\n' + game.action + ' · Space', movement[1] + '\n' + game.action + ' · Enter']
      }
      if (expected && keys.some((key, i) => key.innerText !== expected[i])) {
        issues.push('Expected ' + expected.join(' | ') + ', got ' + keys.map(key => key.innerText).join(' | '))
      }
      if (['pass', 'shoot', 'seal', 'trim', 'cross'].includes(team?.phase) &&
          !/^P1 .+\s(?:· )?P2 .+/.test(message)) issues.push('Missing separate pilot cues ' + message)
      if (id === 'copper' && team.phase === 'shoot' && !message.includes('P2 Guard')) {
        issues.push('Missing guard cue ' + message)
      }
      return issues
    }
    const enabled = {
      knuckle: !p.planted && e.time - p.hop * 1.2 < .84,
      caliper: e.phase === 'live',
      whisker: !p.locked && ['warmup', 'cold', 'live'].includes(e.phase),
      spritz: !p.locked && ['cold', 'live'].includes(e.phase),
      gondola: !p.fallen && !p.finish && p.jump == null && e.phase === 'live',
      tiller: !team?.finish && p.pump <= team?.wave * 84,
      warren: !team?.breach && !p.cooldown,
      choir: !p.found && !p.stun,
      dewdrop: !p.stun,
      luggage: e.phase === 'play' && !p.locked,
      lodestone: e.phase === 'play' && !p.out && !p.cooldown && p.partner === -1,
      crackle: e.phase !== 'reveal' && p.claim === -2,
      molt: !p.out && p.anchor === -1 && ['preview', 'latched'].includes(e.phase),
      springtail: p.queued === -1 && p.finish < 0,
      lung: team?.phase === 'seal' && !team.in,
      copper: team?.phase === 'shoot' && team.puck != null && !team.fired
    }[id]
    if (dock && ['move', 'tap'].includes(control)) {
      const enabled = id !== 'chorus' || e.phase === 'live' && e.private.presses[0] == null
      if (document.getElementById('action').disabled === enabled) issues.push('Wrong tool availability for ' + id)
    }
    if (crater) {
      const allowed = ['move', 'tap'].includes(control) &&
        (id !== 'pumice' || p.tick >= 72 && p.air < 150 && p.used !== Math.floor(p.air / 30)) &&
        (id !== 'sipper' || !p.stun && (p.lift === 0 || p.lift === 11)) &&
        (id !== 'tessera' || !p.retry && !p.seating)
      if (document.getElementById('action').disabled === allowed) issues.push('Wrong tool availability for ' + id)
    }
    if ((orchard || fair) && document.getElementById('action').disabled === ['move', 'tap'].includes(control)) {
      issues.push('Wrong tool availability for ' + id)
    }
    if (!dock && !crater && !orchard && !fair && control !== 'steer') {
      for (const button of control === 'choice' ? ['action', 'alt'] : ['action']) {
        if (document.getElementById(button).disabled === enabled) {
          issues.push(button + ' should be ' + (enabled ? 'enabled' : 'disabled') + ' at ' + (team ?? e).phase)
        }
      }
    }
  }
  const dual = ['alternate', 'choice', 'echo'].includes(control)
  const alternatingTouch = mode === 'touch' && game.control === 'alternate'
  const alternate = game.control === 'echo' ? 'Moon' : game.secondary ?? game.action
  const dark = game.id === 'nap' && state.event.phase === 'play'
  if (!objective && !timed) checkLayout('scores', !dark)
  if (game.id === 'nap') {
    checkLayout('clock', !dark)
    checkLayout('team', !dark)
    checkLayout('path', false)
    if (dark) {
      if (document.getElementById('clock').textContent || document.getElementById('team').textContent) {
        issues.push('Counting HUD leaks time or totals')
      }
      const cue = checkLayout('cue', true)
      const taps = state.players[0].taps
      if (cue?.innerText !== ['Count 3 s', 'Count 5 s', 'Marked'][taps]) issues.push('Wrong local tap cue')
      if (document.getElementById('action').disabled !== (taps === 2)) issues.push('Wrong mark availability')
    }
  }
  if (game.id === 'snore') {
    const cue = checkLayout('cue', true)
    const role = state.event.sleeper === 0 ? /^(Watch|← Toy|Toy →|Aim|Throw!)$/ : /^(Wind!|Slide)$/
    if (!role.test(cue?.innerText)) issues.push('Unexpected role cue ' + cue?.innerText)
  }
  const action = job ? job.action : id === 'snore' ? (e.sleeper === 0 ? 'Throw' : 'Wind') :
    id === 'copper' ? 'Shoot' : opening ? 'Open' : game.primary ?? game.action
  checkButton('action', !['steer', 'watch'].includes(control), primary, alternatingTouch ? 'Right' : action)
  checkButton('alt', dual, secondary, alternatingTouch ? 'Left' : alternate)
  if (dual && boxes.has('action') && boxes.has('alt')) {
    const primaryLeft = boxes.get('action').left < boxes.get('alt').left
    if (primaryLeft !== (game.control === 'choice')) issues.push('Buttons reversed')
  }
  const move = checkLayout('moveHint', ['move', 'steer'].includes(control))
  if (move && (!move.innerText.includes(direction) || horizontal && !/left|sideways/.test(move.innerText))) {
    issues.push('Unexpected movement hint ' + move.innerText)
  }
  if (timed && mode === 'mouse' && move) {
    const hint = { vane: 'Point from center', inlay: 'Point along the river', caliper: 'Point to slide',
      spritz: 'Point to aim', corkscrew: 'Point at the arrow', dimple: 'Point to tilt',
      geode: 'Point at a stone', tessera: 'Point at a plug', capstan: 'Point along the strip' }[id]
    if (hint && move.innerText !== hint) issues.push('Expected ' + hint + ', got ' + move.innerText)
  }
  return issues
}

async function useAction(page, mode, alternate = false) {
  const button = Number(alternate)
  if (mode === 'keyboard') await page.keyboard.press(alternate ? 'Enter' : 'Space')
  if (mode === 'gamepad') await page.evaluate(i => { testPad.buttons[i].pressed = true }, button)
  if (mode === 'touch' || mode === 'mouse') {
    // Switch directly from key hints by hitting the button that is on screen.
    const { x, y, width, height } = await page.locator(alternate ? '#alt' : '#action').boundingBox()
    const target = [x + width / 2, y + height / 2]
    if (mode === 'touch') await page.touchscreen.tap(...target)
    else await page.mouse.click(...target)
  }
  await page.clock.fastForward(40)
  if (mode === 'gamepad') {
    await page.evaluate(i => { testPad.buttons[i].pressed = false }, button)
    await page.clock.fastForward(32)
  }
}

async function checkExpedition(page, game, mode) {
  const { id, control } = game
  // A keyboard tap can now fire while retaining pointer aim. Clear the
  // pointer with a steering press and release before testing a stationary cut.
  if (id === 'quarry') await page.keyboard.press('ArrowRight')
  async function availability(enabled, alternate = enabled) {
    assert.deepEqual(await page.evaluate(checkPrompts, { game, mode }), [], id + ' ' + mode)
    if (control !== 'steer') assert.equal(await page.isEnabled('#action'), enabled, id + ' primary')
    if (control === 'choice') assert.equal(await page.isEnabled('#alt'), alternate, id + ' alternate')
  }

  if (control === 'steer') {
    mode = 'keyboard'
    const before = await page.evaluate(() => getParty().players[0].x)
    await page.keyboard.down('ArrowRight')
    await page.clock.fastForward(180)
    await page.keyboard.up('ArrowRight')
    assert.ok(await page.evaluate(() => getParty().players[0].x) > before, id + ' should move right')
  } else {
    assert.ok(await page.isEnabled('#action'), id + ' first attempt')
    if (control === 'choice') assert.ok(await page.isEnabled('#alt'), id + ' first alternate')
    await useAction(page, mode)
    await availability(false)
  }

  // Just after the first 3.5s wave, a new attempt should be available.
  // Spark has swapped senders, an early Burst has recovered, a spent Cut
  // stays spent on this ledge and an uncoupled rider cannot jump off twice.
  await page.clock.fastForward(1600)
  await page.clock.fastForward(1600)
  await availability(!['spark', 'quarry', 'hitch'].includes(id))
  if (id === 'spark') {
    await page.clock.fastForward(600)
    await availability(true)
  }
  if (id === 'auction') {
    await useAction(page, mode)
    await availability(false)
    await page.clock.fastForward(1750)
    await page.clock.fastForward(1750)
    assert.equal(await page.evaluate(() => getParty().players[0].tickets), 0)
    await availability(false, true)
  }
}

async function checkNap(page, game, mode) {
  const check = async (phase, taps) => {
    const state = await page.evaluate(() => getParty())
    assert.equal(state.event.phase, phase)
    assert.equal(state.players[0].taps, taps)
    assert.deepEqual(await page.evaluate(checkPrompts, { game, mode }), [], 'nap ' + phase)
  }
  assert.equal(await page.evaluate(() => getParty().players[0].taps), 0)
  for (let taps = 1; taps <= 2; taps++) {
    await useAction(page, mode)
    await check('play', taps)
  }
  // Advance to the 13-second reveal without crossing the round end.
  const remaining = await page.evaluate(() => getParty().remaining)
  let ms = Math.round((remaining - .5) * 1000)
  while (ms > 0) {
    await page.clock.fastForward(Math.min(ms, 1600))
    ms -= 1600
  }
  await check('reveal', 2)
}

// Sample the HUD between physics ticks, including stages where no tap is due.
async function reach(page, time) {
  // A long frame can stop at a newly presented cue. Re-read the host
  // clock instead of charging that lost time against the response window.
  for (let i = 0; i < 24; i++) {
    const elapsed = await page.evaluate(() => 14 - getParty().remaining)
    const ms = Math.round((time - elapsed) * 1000)
    if (ms <= 0) return
    await page.clock.fastForward(Math.min(1600, ms))
  }
  assert.fail('Clock stalled before ' + time)
}

async function checkStages(page, game, mode, shared = false, actionMode = mode) {
  const { id } = game
  const check = async (stage, time) => {
    if (time != null) await reach(page, time)
    const state = await page.evaluate(() => getParty())
    const phase = state.event.teams?.[0].phase ?? state.event.phase
    if (stage) assert.equal(phase, stage, id + ' at ' + time)
    const issues = await page.evaluate(checkPrompts, { game, mode, objective: true, shared })
    assert.deepEqual(issues, [], id + ' ' + mode + ' ' + phase + ' at ' + time)
    return state
  }
  if (fair[id]) {
    const count = shared ? 2 : 1
    const pilots = state => state.players.slice(0, count)
    const initial = await check('live')
    if (id === 'silkrun' && !shared) assert.equal(initial.event.solo, 0)
    if (id === 'guyline' || game.control === 'steer') {
      mode = 'keyboard'
      const keys = ['d', 'ArrowRight'].slice(0, count)
      for (const key of keys) await page.keyboard.down(key)
      await page.clock.fastForward(120)
      for (const key of keys) await page.keyboard.up(key)
      const moved = pilots(await check('live'))
      if (id === 'guyline') assert.ok(moved.every(p => p.hand === 1))
      if (id === 'batik') assert.ok(moved.every(p => p.tiltX > 0))
      if (id === 'turncoat') assert.ok(moved.every(p => p.awake && p.inputX > 0))
      if (game.control === 'steer') return
    }
    if (shared) await page.keyboard.press('Enter')
    mode = shared ? 'keyboard' : actionMode
    await useAction(page, mode)
    const spent = await check('live')
    for (const [i, p] of pilots(spent).entries()) {
      const accepted = {
        clasp: p.hook?.length > 0, tassel: p.feeds === 1, pleat: p.flip > 0,
        guyline: !!p.leap, drumskin: p.swung?.[0] >= 0, postmark: p.locked && p.sent > 0,
        skywhale: p.pumps === 1, canopy: p.attempt === 1, cameo: p.attempt === 1,
        silkrun: p.attempt === 1 && (i === spent.event.solo ? p.bursts === 1 : p.windup > 0)
      }
      assert.ok(accepted[id], id + ' P' + (i + 1) + ' missed ' + mode + ' action')
    }
    if (id === 'clasp' || id === 'skywhale') {
      await page.clock.fastForward(160)
      if (shared) await page.keyboard.press('Enter')
      await useAction(page, mode)
      const repeated = pilots(await check('live'))
      assert.ok(repeated.every(p => id === 'clasp' ? !p.hook.length : p.pumps === 2))
    }
    if (id === 'tassel' || id === 'guyline' || id === 'drumskin') await check('live', 1.8)
    return
  }
  if (orchard[id]) {
    const count = shared ? 2 : 1
    const pilots = state => state.players.slice(0, count)
    const keys = async (pair, down) => {
      for (const key of pair.slice(0, count)) await page.keyboard[down ? 'down' : 'up'](key)
    }
    const press = async () => {
      if (shared) await page.keyboard.press('Enter')
      await useAction(page, mode)
      return pilots(await check('live'))
    }
    if (mode !== 'keyboard') {
      mode = 'keyboard'
      await switchInput(page, mode)
    }
    const initial = await check('live')
    const right = ['d', 'ArrowRight'], up = ['w', 'ArrowUp']
    if (id === 'husk') {
      // Gear up uses only the primary action. Shift alone must do nothing.
      await page.keyboard.press('Shift')
      await page.clock.fastForward(40)
      assert.ok(pilots(await check('live')).every(p => p.huskGear === 0))
      assert.ok((await press()).every(p => p.huskGear === 1))
      assert.ok((await press()).every(p => p.cooldown > 0))
      assert.ok(pilots(await check('live', 1.6)).every(p => !p.cooldown))
    }
    if (id === 'branchline') {
      for (const air of [2, 1, 0]) assert.ok((await press()).every(p => p.air === air))
      assert.ok(pilots(await check('live')).every(p => p.fold > 0))
      assert.ok(pilots(await check('live', 2.6)).every(p => p.fold === 0 && p.air > 0))
    }
    if (id === 'barkecho') {
      await keys(right, true)
      assert.ok(pilots(await check('live', 1)).every(p => p.line === 2))
      assert.ok((await press()).every(p => p.ride > 0 && p.attempt === 1))
      assert.ok(pilots(await check('live', 2.5)).every(p => !p.ride && p.line === -1))
      await keys(right, false)
      await check('live', 2.6)
      await keys(right, true)
      assert.ok(pilots(await check('live', 3)).every(p => p.line === 2))
      await keys(right, false)
    }
    if (id === 'windstitch') {
      await keys(right, true)
      await check('live', .8)
      await keys(right, false)
      await keys(up, true)
      const active = pilots(await check('live', 1.3))
      assert.ok(active.every(p => p.distance > 0 && p.side === 1))
      await keys(up, false)
      assert.deepEqual(pilots(await check('live', 1.7)).map(p => p.distance), active.map(p => p.distance))
    }
    if (id === 'hatrack' || id === 'sunspool') {
      await keys(up, true)
      const active = pilots(await check('live', 1.15))
      assert.ok(active.every((p, i) => p.z < initial.players[i].z))
      if (id === 'sunspool') assert.ok(active.every(p => p.awake))
      await keys(up, false)
      if (id === 'hatrack') assert.ok(pilots(await check('live', 1.65)).every(p => !p.vz))
    }
    if (id === 'nectar') {
      // Steer along each axis to a visible flower before testing the
      // change from Fill to movement-only while carrying nectar.
      const flowers = initial.event.flowers.filter(f => f.value !== 3)
      for (let i = 0; i < count; i++) {
        for (const axis of ['x', 'z']) {
          const p = (await check('live')).players[i]
          const delta = flowers[i][axis] - p[axis]
          if (Math.abs(delta) < .08) continue
          const pair = axis === 'x' ? delta > 0 ? right : ['a', 'ArrowLeft'] :
            delta < 0 ? up : ['s', 'ArrowDown']
          await page.keyboard.down(pair[i])
          await page.clock.fastForward(Math.round(1000 * Math.abs(delta) / (.088 * 60)))
          await page.keyboard.up(pair[i])
        }
      }
      assert.ok((await press()).every(p => p.bulb && p.attempt === 1))
    }
    if (id === 'draft') {
      await keys(up, true)
      const active = pilots(await check('live', 1.1))
      await keys(up, false)
      for (const [i, p] of active.entries()) {
        if (i === initial.event.solo) assert.equal(p.z, -4)
        else assert.ok(p.awake && p.z < initial.players[i].z)
      }
      await keys(right, true)
      assert.ok((await check('live', 1.5)).event.on)
      await keys(right, false)
    }
    if (id === 'porters' || id === 'irisrain') {
      await keys(up, true)
      assert.ok(pilots(await check('live', 1.2)).every(p => p.active))
      await keys(up, false)
      await check('live', 1.5)
    }
    if (id === 'fanfold') {
      await keys(right, true)
      await check('live', .9)
      const active = await press()
      assert.ok(active.every((p, i) => i === initial.event.solo ? !p.attempt : p.attempt === 1))
      await keys(right, false)
      await check('live', 1.3)
      await check('live', 2.6)
    }
    if (id === 'softstop') {
      if (shared) {
        await page.keyboard.press('Space')
        const first = await check('live', 1.6)
        assert.ok(first.players[0].brake && !first.players[1].brake)
        await check('live', 12.45)
        await page.keyboard.press('Enter')
        assert.equal((await check('live', 12.6)).players[1].brake, 0)
      } else {
        await check('live', 1.2)
        mode = actionMode
        const first = (await press())[0].brake
        assert.ok(first)
        await page.keyboard.press('Space')
        mode = 'keyboard'
        assert.equal((await check('live', 1.6)).players[0].brake, first)
      }
      await check('transit', 13.5)
    }
    return
  }
  if (crater[id]) {
    const count = shared ? 2 : 1
    const pilots = state => state.players.slice(0, count)
    const steer = async (keys, down) => {
      for (const key of keys.slice(0, count)) await page.keyboard[down ? 'down' : 'up'](key)
    }
    const press = async () => {
      if (shared) await page.keyboard.press('Enter')
      await useAction(page, mode)
    }
    if (id === 'prismpress') {
      if (shared) {
        await page.keyboard.press('Space')
        const sealed = await check('live', 1.6)
        assert.ok(sealed.players[0].seal > 0 && sealed.players[1].seal < 0)
        await check('live', 12.95)
        await page.keyboard.press('Enter')
        assert.ok((await check('live', 13.1)).players[1].seal < 0)
      } else {
        await check('live', 1.3)
        mode = actionMode
        await press()
        const sealed = (await check('live')).players[0].seal
        assert.ok(sealed > 0)
        // A committed seal removes the touch/mouse target. Exercise the
        // duplicate action through the keyboard instead of a hidden button.
        if (mode === 'touch' || mode === 'mouse') mode = 'keyboard'
        await press()
        assert.equal((await check('live')).players[0].seal, sealed)
      }
      await check('transit', 13.5)
      return
    }
    if (mode !== 'keyboard') {
      mode = 'keyboard'
      await switchInput(page, mode)
    }
    const initial = await check('live')
    const left = ['a', 'ArrowLeft'], right = ['d', 'ArrowRight']
    if (id === 'bellows') {
      await steer(left, true)
      assert.ok(pilots(await check('live', .8)).every(p => p.loaded))
      await steer(left, false)
      await steer(right, true)
      assert.ok(pilots(await check('live', 1)).every(p => p.strokes === 1))
      await steer(right, false)
      assert.ok(pilots(await check('live', 1.3)).every(p => p.handle === 0))
    }
    if (id === 'corkscrew') {
      const keys = [['w', 'ArrowUp'], right, ['s', 'ArrowDown'], left][initial.players[0].next]
      await steer(keys, true)
      assert.ok(pilots(await check('live', 1)).every(p => !p.turns))
      await steer(keys, false)
      await check('live', 1.15)
      await steer(keys, true)
      assert.ok(pilots(await check('live', 1.3)).every(p => p.turns === 1))
      await steer(keys, false)
      await check('live', 12.5)
    }
    if (id === 'pumice') {
      const keys = initial.players[0].side < 0 ? left : right
      await steer(keys, true)
      await check('live', 1.45)
      await press()
      assert.ok(pilots(await check('live')).every(p => p.strokes === 1))
      await steer(keys, false)
      await check('live', 1.9)
      await check('live', 12.1)
    }
    if (['scarline', 'geode', 'facet'].includes(id)) {
      await steer(left, true)
      await check('live', .9)
      await steer(left, false)
      if (shared) {
        await page.keyboard.press('Enter')
        await page.clock.fastForward(64)
        await check('live')
      }
      await useAction(page, mode)
      const locked = await check('live')
      assert.ok(locked.event.private.lanes.slice(0, count).every(lane => lane.lock))
      if (id === 'geode' && shared) {
        assert.doesNotMatch(await page.textContent('#cue'), /Ride |Locked/)
      }
      await check('transit', 2.55)
      const reveal = await check('reveal', 3.35)
      if (!reveal.event.decided) {
        const next = await check('live', 3.75)
        assert.equal(next.event.wave, 1)
        assert.ok(next.event.private.lanes.slice(0, count).every(lane => !lane.lock))
      }
    }
    if (id === 'sipper') {
      await press()
      assert.ok(pilots(await check('live')).every(p => p.rising))
      await check('live', 1.1)
      await press()
      assert.ok(pilots(await check('live')).every(p => !p.rising))
      await check('live', 1.5)
    }
    if (id === 'tessera') {
      await steer(right, true)
      await check('live', .9)
      await press()
      assert.ok(pilots(await check('live')).every(p => p.seating || p.retry))
      await check('live', 1.65)
      assert.ok(pilots(await check('live')).every(p => p.arm === -1))
      await steer(right, false)
      await check('live', 1.8)
      await steer(right, true)
      assert.ok(pilots(await check('live', 2)).every(p => p.arm === 0))
      await steer(right, false)
    }
    if (id === 'dimple' || id === 'capstan') {
      await steer(['s', 'ArrowDown'], true)
      const active = pilots(await check('live', 1))
      assert.ok(active.every(p => id === 'dimple' ? p.tiltZ > 0 : p.wound > 0))
      await steer(['s', 'ArrowDown'], false)
      const stopped = pilots(await check('live', 1.25))
      assert.ok(stopped.every(p => id === 'dimple' ? p.tiltZ === 0 : p.vx === 0 && p.vz === 0))
    }
    if (id === 'drumfoot') {
      // A stationary pilot drifts off the ramp. Keep the other pilot active.
      if (shared) {
        await page.keyboard.down('ArrowRight')
        await check('live', .9)
        await page.keyboard.up('ArrowRight')
      }
      const result = await check('live', 2.3)
      assert.ok(result.players[0].out)
      if (shared) assert.ok(!result.players[1].out)
    }
    return
  }
  if (docks[id]) {
    const initial = await check('live')
    const count = shared ? 2 : 1
    const roles = initial.players.slice(0, count).map((p, i) => {
      const e = initial.event
      if (game.family === 'pursuit') return Number(i !== e.solo)
      return i
    })
    const expected = roles.map((role, i) => {
      if (id === 'glimmer') return ''
      if (id === 'sluice' && role && !initial.event.loaded.includes(i)) return ''
      return docks[id][role]
    })
    const tools = await page.evaluate(n => {
      const state = getParty()
      return state.players.slice(0, n).map((p, i) => controlsFor(state, i).action)
    }, count)
    assert.deepEqual(tools, expected, id + ' initial tools')
    if (id === 'chorus') {
      if (shared) await page.keyboard.press('Enter')
      else mode = actionMode
      await useAction(page, mode)
      const first = await check('live')
      assert.ok(first.event.private.presses.slice(0, count).every(t => t != null))
      await check('transit', 2.1)
      const reveal = await check('reveal', 2.75)
      assert.deepEqual(reveal.event.last.presses.slice(0, count), first.event.private.presses.slice(0, count))
      const next = await check('live', 3.05)
      assert.equal(next.event.wave, 1)
      assert.ok(next.event.private.presses.slice(0, count).every(t => t == null))
      return
    }
    if (mode !== 'keyboard') {
      mode = 'keyboard'
      await switchInput(page, mode)
    }
    if (id === 'glimmer') {
      await check('live', 1.2)
      if (initial.event.solo < count) {
        await page.keyboard.press(initial.event.solo ? 'Enter' : 'Space')
        assert.equal((await check('live', 1.4)).event.wave, 1)
      }
      return
    }
    if (['chime', 'parcelwing', 'bore', 'rebound', 'sluice', 'reefway', 'wake'].includes(id)) {
      if (shared) await page.keyboard.press('Enter')
      await useAction(page, mode)
      const spent = await check('live')
      if (id === 'chime' || id === 'parcelwing') {
        const tide = spent.event.teams[0]
        assert.ok(tide.result || tide.cast != null || tide.sent != null)
        const next = await check('live', id === 'chime' ? 3.6 : 4.8)
        assert.equal(next.event.teams[0].wave, 1)
      }
      if (id === 'bore' || id === 'rebound') {
        assert.ok(spent.players.slice(0, count).every(p => p.cooldown > 0))
        const recharged = await check('live', 1.7)
        assert.ok(recharged.players.slice(0, count).every(p => !p.cooldown))
      }
      if (id === 'sluice' && initial.event.solo < count) assert.equal(spent.event.stretch, 0)
      if (id === 'wake') {
        assert.ok(spent.event.rivals.filter(i => i < count).every(i => spent.players[i].vent === 0))
        await check('live', 3)
      }
      return
    }
    if (id === 'relayreef' || id === 'seedling' || id === 'mothrun') {
      const keys = ['d', 'ArrowLeft'].slice(0, count)
      for (const key of keys) await page.keyboard.down(key)
      const moving = await check('live', .9)
      for (const key of keys) await page.keyboard.up(key)
      const stopped = await check('live', 1.2)
      assert.ok(moving.players.slice(0, count).every(p => p.travel > 0))
      assert.deepEqual((await check('live', 1.6)).players.slice(0, count).map(p => p.x),
        stopped.players.slice(0, count).map(p => p.x))
    }
    return
  }
  if (timed[id]) {
    if (mode !== 'keyboard') {
      mode = 'keyboard'
      await switchInput(page, mode)
    }
    const count = shared ? 2 : 1
    const pilots = state => state.players.slice(0, count)
    const press = async () => {
      if (shared) await page.keyboard.press('Enter')
      await useAction(page, mode)
    }
    if (id === 'whisker') {
      await press()
      assert.ok(pilots(await check('warmup')).every(p => !p.warning && !p.locked))
      await check('cold', 5.2)
      if (shared) {
        await page.keyboard.press('F')
        await page.keyboard.press('Shift')
      } else {
        mode = actionMode
        await useAction(page, mode, true)
      }
      assert.ok(pilots(await check('cold', 5.4)).every(p => p.warning && !p.locked))
      const onset = await page.evaluate(() => getParty().event.private.onset)
      const live = await check('live', onset + .15)
      if (shared) {
        await page.keyboard.press('Space')
        await page.keyboard.press('Shift')
      } else await useAction(page, mode, live.event.bend === 1)
      assert.ok(pilots(await check('live', onset + .4)).every(p => p.locked))
      const results = pilots(await check('reveal', onset + 2.45))
      assert.deepEqual(results.map(p => p.choice), shared ? [0, 1] : [live.event.bend])
    }
    if (id === 'spritz') {
      await check('live', 1.2)
      await press()
      assert.ok(pilots(await check('live')).every(p => p.locked))
      await check('transit', 2.7)
      await check('reveal', 3.45)
      assert.ok(pilots(await check('live', 3.8)).every(p => !p.locked))
    }
    if (id === 'vane') {
      // Match the last bend, then keep that direction held through the next
      // gust. The same direction only counts again after a release.
      const { event } = await check('live', 1.5)
      const keys = [
        ['w', 'ArrowUp'], ['d', 'ArrowRight'], ['s', 'ArrowDown'], ['a', 'ArrowLeft']
      ][event.wind].slice(0, count)
      for (const key of keys) await page.keyboard.down(key)
      assert.ok(pilots(await check('live', 1.8)).every(p => p.fin === event.wind))
      await check('transit', 2.6)
      await check('reveal', 3.35)
      assert.ok(pilots(await check('live', 3.75)).every(p => p.fin === -1))
      for (const key of keys) await page.keyboard.up(key)
      await check('live', 3.9)
      for (const key of keys) await page.keyboard.press(key)
      assert.ok(pilots(await check('live', 4.1)).every(p => p.fin === event.wind))
    }
    if (id === 'knuckle' || id === 'tiller') {
      await press()
      const first = pilots(await check())
      if (id === 'knuckle') assert.ok(first.every(p => p.planted))
      else assert.ok(first.every(p => p.pump > 0))
      await press()
      assert.deepEqual(pilots(await check()).map(p => p.pump ?? p.planted), first.map(p => p.pump ?? p.planted))
      await check(null, 1.5)
      await press()
      assert.ok(pilots(await check()).every(p => id === 'knuckle' ? p.planted : p.pump > 84))
    }
    if (id === 'warren' || id === 'gondola' || id === 'caliper') {
      await press()
      const active = pilots(await check('live'))
      if (id === 'warren') {
        assert.ok(active.every(p => p.cooldown > 0))
        assert.ok(pilots(await check('live', 1.6)).every(p => !p.cooldown))
      }
      if (id === 'gondola') {
        assert.ok(active.every(p => p.jump != null))
        await check('live', 1.4)
      }
      if (id === 'caliper') {
        assert.ok(active.every(p => p.dish === 1))
        await check('transit', 13.6)
      }
    }
    if (id === 'inlay' || id === 'vapor') {
      const keys = ['d', 'ArrowRight'].slice(0, count)
      const previous = pilots(await check('live'))
      for (const key of keys) await page.keyboard.down(key)
      const moved = pilots(await check('live', 1.2))
      for (const key of keys) await page.keyboard.up(key)
      assert.ok(moved.every((p, i) => p.x > previous[i].x))
      const released = pilots(await check('live', 1.6))
      assert.deepEqual(pilots(await check('live', 2)).map(p => p.x), released.map(p => p.x))
    }
    if (id === 'faultline' || id === 'gimbal') await check(null, 3.4)
    return
  }
  if (id === 'choir' || id === 'dewdrop') {
    if (mode !== 'keyboard') await switchInput(page, 'keyboard')
    mode = 'keyboard'
    const { event } = await page.evaluate(() => getParty())
    // Walk along a diagonal, then straighten out. Stop inside the interaction
    // radius and test each new action label before pressing the key.
    const walk = async (target, speed) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const p = (await check('play')).players[0]
        const dx = target.x - p.x, dz = target.z - p.z
        if (Math.hypot(dx, dz) < .55) return p
        const x = dx < 0 ? 'ArrowLeft' : 'ArrowRight'
        const z = dz < 0 ? 'ArrowUp' : 'ArrowDown'
        await page.keyboard.down(x)
        await page.keyboard.down(z)
        const diagonal = Math.min(Math.abs(dx), Math.abs(dz))
        await page.clock.fastForward(Math.round(1000 * Math.SQRT2 * diagonal / speed))
        await page.keyboard.up(Math.abs(dx) < Math.abs(dz) ? x : z)
        const straight = Math.abs(Math.abs(dx) - Math.abs(dz))
        await page.clock.fastForward(Math.round(1000 * straight / speed))
        await page.keyboard.up(Math.abs(dx) < Math.abs(dz) ? z : x)
      }
      return (await check('play')).players[0]
    }
    if (id === 'choir') {
      for (let i = 0; i < 3; i++) {
        assert.equal((await walk(event.forks[i], 3.6)).fork, i)
        await useAction(page, mode)
        assert.equal((await check('play')).players[0].samples, i + 1)
      }
    } else {
      assert.equal((await walk(event.clouds[0], 1.8)).near, 0)
      await useAction(page, mode)
      assert.equal((await check('play')).players[0].load, 1)
      await check('play', 5.6)
      await check('play', 6.2)
    }
  }
  if (id === 'luggage') {
    await check('play', 3.2)
    await useAction(page, mode)
    assert.ok((await check('play')).players[0].locked)
    await check('play', 5.8)
    await check('reveal', 13.6)
  }
  if (id === 'hem') {
    await check('play', 1.2)
    await check('reveal', 13.2)
  }
  if (id === 'lodestone') {
    // Mouse aiming persists after the last pointer move. Release steering
    // before testing the inactive pilot's elimination at the boot deadline.
    if (mode === 'mouse') {
      mode = 'keyboard'
      await switchInput(page, mode)
    }
    assert.ok((await check(null, 2.2)).players[0].out)
  }
  if (id === 'crackle') {
    await useAction(page, mode)
    assert.equal((await check('cold')).players[0].claim, -1)
    await check('live', 1.65)
    await check('reveal', 3.44)
    await check('cold', 3.65)
    await check('live', 5.2)
    await useAction(page, mode)
    assert.ok((await check('live')).players[0].claim >= 0)
  }
  if (id === 'molt') {
    await check('latched', 1)
    assert.ok((await check(null, 3.25)).players[0].out)
  }
  if (id === 'springtail') {
    await useAction(page, mode)
    assert.equal((await check('ready')).players[0].queued, 0)
    await check('play', 2)
    await useAction(page, mode)
    await check('play')
  }
  if (id === 'snail') {
    if (shared) {
      await check('trim', .8)
      await page.keyboard.press('Enter')
      assert.equal((await check('trim', 1)).event.teams[0].trim, 'good')
    }
    await check('trim', 2)
    await check('run', 12.4)
  }
  if (id === 'ember') {
    if (shared) {
      const t = (await check('cross')).event.teams[0]
      await page.keyboard.down(t.vent > 0 ? 'a' : 'd')
      await page.keyboard.down(t.hail > 0 ? 'ArrowRight' : 'ArrowLeft')
      await page.keyboard.press('Enter')
      await page.clock.fastForward(100)
      await page.keyboard.up(t.vent > 0 ? 'a' : 'd')
      await page.keyboard.up(t.hail > 0 ? 'ArrowRight' : 'ArrowLeft')
    }
    const result = await check('reveal', 3)
    if (shared) assert.equal(result.event.teams[0].embers, 2)
    await check('cross', 3.5)
    await check('done', 13.5)
  }
  if (id === 'lung') {
    const t = (await check('seal', 1)).event.teams[0]
    if (shared) {
      await page.keyboard.press(t.first === 'in' ? 'Space' : 'Shift')
      await check('seal', 1.6)
      await page.keyboard.press(t.first === 'in' ? 'Shift' : 'Space')
      const sealed = (await check('seal', 1.8)).event.teams[0]
      assert.deepEqual([sealed.in, sealed.out], ['good', 'good'])
    } else await useAction(page, mode)
    await check('reveal', 2.53)
    const next = (await check('seal', 2.8)).event.teams[0]
    if (shared) assert.equal(next.sealed, 1)
    await check('done', 13.3)
  }
  if (id === 'copper') {
    if (shared) {
      await page.keyboard.down('d')
      await page.keyboard.down('ArrowRight')
      await page.keyboard.press('Enter')
      await page.clock.fastForward(100)
      await page.keyboard.up('ArrowRight')
    }
    const shot = await check('shoot', 2.3)
    if (shared) {
      await page.keyboard.up('d')
      assert.equal(shot.event.teams[0].puck, 1)
      await page.keyboard.press('Space')
      assert.ok((await check('shoot', 2.45)).event.teams[0].fired)
    }
    await check('reveal', 4.35)
    await check('pass', 4.7)
    await check('done', 13.7)
  }
}

// Enter through Same device, choosing the first game with a repeatable shuffle.
// Both pilots use the normal board controls before the minigame begins.
async function checkShared(page, game, courier) {
  await page.evaluate(async ({ id, courier }) => {
    const { createParty, stepParty } = await import('./game.js')
    for (let i = 1; i <= 4096; i++) {
      Math.random = () => i / 4096
      const party = createParty(false)
      if (party.id !== id) continue
      if (courier != null) {
        // Travel consumes random draws. Match the 500 ms frames and both
        // local pilots' first choices before inspecting the actual briefing.
        for (let frame = 0; frame < 40 && party.phase === 'board'; frame++) {
          const stage = party.board.stage
          const input = stage === 'roll' ? { action: true } :
            ['drop', 'fork', 'stop'].includes(stage) ? { choice: 0 } : {}
          for (let tick = 0; tick < 30 && party.phase === 'board'; tick++) {
            stepParty(party, tick === 0 ? [input, input] : [{}, {}], 1 / 60)
          }
        }
        if (party.phase !== 'brief') continue
        if (party.event.solo !== courier) continue
      }
      document.querySelector('#local').click()
      return
    }
    throw Error('No first-round seed for ' + id)
  }, { id: game.id, courier })
  for (let i = 0; i < 40; i++) {
    const state = await page.evaluate(() => getParty())
    if (state.phase === 'play') break
    if (state.phase === 'brief') {
      assert.deepEqual(state.readySeats, [false, false, true, true])
      if (orchard[game.id] || fair[game.id]) {
        assert.equal(await page.textContent('#briefTitle'), game.title)
        assert.equal(await page.locator('#briefLesson .lessonArt svg').count(), 1)
        const bindings = await page.locator('#briefStations .briefKeys').allTextContents()
        const expected = [0, 1].map(i => {
          const solo = i === state.event.solo
          const horizontal = game.horizontal || game.id === 'draft' && solo
          const movement = horizontal ? ['A/D', 'Left/Right'][i] : ['WASD', 'Arrows'][i]
          const action = game.id === 'silkrun' && !solo ? 'Snare' :
            game.id === 'clasp' ? 'Lift / Set' : game.id === 'fanfold' && solo ? '' : game.action
          if (!action) return movement
          return (game.control === 'move' ? movement + ' / ' : '') + action + ' · ' + ['Space', 'Enter'][i]
        })
        assert.deepEqual(bindings, expected, game.id + ' briefing controls')
        if (game.id === 'silkrun') {
          assert.equal(state.event.solo, courier)
          const roles = [0, 1].map(i => 'P' + (i + 1) + ' · ' + (i === state.event.solo ? 'Courier' : 'Guard'))
          const labels = await page.locator('#briefLesson .lessonRole').allTextContents()
          assert.deepEqual(labels, state.event.solo > 1 ? ['Guard'] : roles)
        }
      }
      await page.keyboard.press('Space')
      assert.deepEqual(await page.evaluate(() => getParty().readySeats), [true, false, true, true])
      await page.keyboard.press('Enter')
      assert.equal(await page.evaluate(() => getParty().phase), 'ready')
      continue
    }
    const stage = state.board.stage
    if (state.phase === 'board' && ['drop', 'fork', 'stop', 'roll'].includes(stage)) {
      const keys = stage === 'roll' ? ['Space', 'Enter'] : ['a', '8']
      for (const key of keys) await page.keyboard.press(key)
    }
    await page.clock.fastForward(state.phase === 'ready' ? 1500 : 500)
  }
  assert.deepEqual(await page.evaluate(checkPrompts, { game, mode: 'keyboard', shared: true, objective: true }), [], game.id)
  await checkStages(page, game, 'keyboard', true)
  await page.keyboard.press('Escape')
}

async function run(name, width, height, touch, actionMode) {
  if (layout && name !== layout) return
  const modes = touch ? ['mouse', 'keyboard', 'touch', 'gamepad', 'keyboard'] : ['mouse', 'keyboard', 'gamepad', 'mouse']
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('requestfailed', request => errors.push(request.url() + ' ' + request.failure().errorText))
  let label = name + '-practice'
  try {
    await openPractice(page)
    const rounds = [...games.entries()].filter(([, game]) => selected(game.id))
    assert.equal(games.length, 141)
    assert.equal(new Set(games.map(game => game.id)).size, 141)
    assert.deepEqual(games.filter(game => ['loomhouse', 'fairground', 'masque'].includes(familyFor(game.id)))
      .map(game => game.id), Object.keys(fair))
    if (!filter) assert.equal(rounds.length, 141)
    // The default seed gives the local pilot a mouse. Replay with the sleeper.
    const snore = games.findIndex(game => game.id === 'snore')
    if (!filter || filter === 'snore') rounds.push([snore, games[snore], 1 / 16])
    for (const [round, [index, entry, seed]] of rounds.entries()) {
      const game = { ...entry, family: familyFor(entry.id) }
      if (timed[game.id] || crater[game.id] || orchard[game.id] || fair[game.id]) {
        const [control, action = '', alternate] = timed[game.id] ?? crater[game.id] ?? orchard[game.id] ?? fair[game.id]
        assert.deepEqual([game.control, game.action, game.secondary], [control, action, alternate], game.id)
      }
      label = name + '-' + game.id
      await startRound(page, index, seed)
      if (game.id === 'snore') {
        assert.equal(await page.evaluate(() => getParty().event.sleeper === 0), seed !== undefined)
      }
      if (game.id === 'nap') {
        assert.equal(await page.evaluate(() => getParty().event.phase), 'intro')
        await page.clock.fastForward(1600)
        await page.clock.fastForward(500)
      }
      for (const [step, mode] of modes.entries()) {
        label = name + '-' + game.id + '-' + mode
        await switchInput(page, mode, round, step)
        if (fair[game.id]) {
          const p = await page.evaluate(() => getParty().players[0])
          assert.ok(!p.hook?.length && !p.feeds && !(p.flip > 0) && !p.leap && !p.locked &&
            !p.swung?.some(tick => tick >= 0) && !p.pumps && !p.attempt, label + ' switched with an extra tap')
        }
        const issues = await page.evaluate(checkPrompts, { game, mode, objective: objectives.has(game.id) })
        assert.deepEqual([...issues, ...errors], [], label)
      }
      if (game.id === 'nap') {
        label = name + '-nap-marks'
        await checkNap(page, game, actionMode)
      }
      if (expedition(game)) {
        label = name + '-' + game.id + '-availability'
        await checkExpedition(page, game, actionMode)
      }
      if (objectives.has(game.id) || timed[game.id] || docks[game.id] || crater[game.id] || orchard[game.id] || fair[game.id]) {
        label = name + '-' + game.id + '-stages'
        await checkStages(page, game, modes.at(-1), false, actionMode)
      }
      await page.keyboard.press('Escape')
    }
    await page.keyboard.press('Escape')
    for (const id of sharedGames.filter(selected)) {
      label = name + '-' + id + '-shared'
      const game = { ...games.find(game => game.id === id), family: familyFor(id) }
      if (id === 'silkrun') {
        for (const courier of [0, 1, 2, 3]) await checkShared(page, game, courier)
      } else await checkShared(page, game)
    }
    assert.deepEqual(errors, [])
    console.log(name, rounds.length, 'Practice rounds,', rounds.length * modes.length, 'input checks passed')
  } catch (error) {
    const path = 'local/adaptive-input/' + label + '.png'
    await mkdir('local/adaptive-input', { recursive: true })
    console.error(label, errors, path)
    // A failed navigation can leave Chromium without a painted frame on first capture.
    try {
      await page.screenshot({ path })
    } catch (captureError) {
      console.error(captureError)
      if (!page.isClosed()) {
        await page.waitForTimeout(100)
        await page.screenshot({ path }).catch(console.error)
      }
    }
    throw error
  } finally {
    await page.context().close()
  }
}

try {
  await run('Phone', 360, 640, true, 'touch')
  await run('Tablet', 1024, 768, true, 'gamepad')
  await run('Desktop', 1366, 768, false, 'keyboard')
  await run('Compact', 320, 568, true, 'touch')
  await run('Landscape', 568, 320, true, 'mouse')
} finally {
  await browser.close()
}
