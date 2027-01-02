import { controlsFor, familyFor, role } from './challenges/index.js'

const $ = id => document.getElementById(id)
const direction = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
const gamepadButtons = [0, 1, 4, 5, 8, 9, 12, 13, 14, 15]

export const bindings = {
  keyboard: ['WASD or arrows', 'Space', 'Enter'],
  mouse: ['Point to move', 'Left click', 'Right click'],
  touch: ['Drag on the left', 'Right button', 'Left button'],
  gamepad: ['Stick or D‑pad', 'A', 'B']
}

const horizontal = {
  keyboard: 'A/D or left/right arrows',
  mouse: 'Point left or right',
  touch: 'Drag sideways on the left',
  gamepad: bindings.gamepad[0] + ' left/right'
}

const pointerHints = {
  corkscrew: 'Point at the arrow',
  dimple: 'Point to tilt',
  geode: 'Point at a stone',
  tessera: 'Point at a plug',
  capstan: 'Point along the strip',
  vane: 'Point from center',
  inlay: 'Point along the river',
  caliper: 'Point to slide',
  spritz: 'Point to aim',
  postmark: 'Point from sling to adjust'
}

export function motionHint(game, device) {
  if (game.horizontal) return horizontal[device]
  if (device === 'mouse') return pointerHints[game.id] || (game.control === 'steer' ? 'Point to steer' : 'Point to move')
  return bindings[device][0]
}

export const newFork = p => p.fork >= 0 && !p.fans.some(f => f.fork === p.fork)
export const craterGame = id => ['rimworks', 'prospectors', 'hollows'].includes(familyFor(id))
export const orchardGame = id => ['runways', 'forage', 'squalls'].includes(familyFor(id))
export const fairGame = id => ['loomhouse', 'fairground', 'masque'].includes(familyFor(id))
export const requiresNeutral = game => !!game.jobs || craterGame(game.id) || orchardGame(game.id) || fairGame(game.id)

// The wire still accepts valid earlier responses during transit. Apply
// these local limits only to the view actually displayed to this pilot.
function watching(s, p) {
  if (s.event.phase !== 'live' || p.finish != null || p.locked || p.out) return true
  if (s.id === 'prismpress') return p.seal >= 0 || p.tick >= 774
  if (s.id === 'corkscrew') return p.tick >= 744
  if (s.id === 'pumice') return p.tick >= 720
  return false
}

export function craterTap(s, i) {
  const p = s.players[i]
  if (watching(s, p)) return false
  switch (s.id) {
    // A premature strike can spend the current rebound.
    case 'pumice': return p.tick >= 72 && p.air < 150 && p.used !== Math.floor(p.air / 30)
    case 'sipper': return !p.stun && (p.lift === 0 || p.lift === 11)
    // Even the final recoil or drop step belongs to the previous plug.
    case 'tessera': return !p.retry && !p.seating
    case 'scarline':
    case 'geode':
    case 'facet':
    case 'prismpress': return true
    default: return false
  }
}

// Keep the catalog intact for Practice and the map. During a round each
// pilot sees only the controls for their current job or tool.
export function pilotGame(game, s, seat) {
  if (!s.event) return game
  if (craterGame(s.id) && watching(s, s.players[seat]) || (s.id === 'softstop' || s.id === 'postmark') && s.players[seat].locked) {
    return { ...game, control: 'watch', action: '', job: role(s, seat) }
  }
  if (s.id === 'choir') {
    const p = s.players[seat]
    if (p.samples >= 2 && !newFork(p)) return { ...game, action: 'Open' }
  }
  const controls = controlsFor(s, seat)
  if (controls) return { ...game, ...controls, job: role(s, seat) }
  return game
}

// The guide and Charted ballot precede job assignments. A pilot may
// change tools mid-round, so these describe only the two starting jobs.
export function jobActions(game) {
  return ({
    silkrun: ['Burst', 'Snare'],
    draft: ['Steer', 'Steer'], fanfold: ['Steer', 'Hop'],
    bellows: ['Push right', 'Push left'],
    chime: ['Cast', 'Tune'], parcelwing: ['Send', 'Stamp'],
    wake: ['Steer', 'Vent'], glimmer: ['Close', 'Steer'], reefway: ['Surge', 'Steer'],
    sluice: ['Stretch', 'Fire'], relayreef: ['Pass', 'Receive']
  })[game.id] ?? Array(2).fill(game.action || 'Steer')
}

export function jobBindings(game, move, primary) {
  if (game.control === 'steer') return move
  return game.control === 'tap' ? primary : move + ' · ' + primary
}

function preview(game, move, primary) {
  if (game.id === 'draft') return move + '\nOperator · Sideways / Gatherer · Free'
  const actions = jobActions(game)
  return jobBindings(game, move, primary) + '\n' +
    game.jobs.map((job, i) => job + ' · ' + actions[i]).join(' / ')
}

// The map previews both jobs. Once roles are assigned, show each pilot's job.
export function actionLabel(game, event, index) {
  if (game.id === 'clasp' && !event) return 'Lift / Set'
  if (game.id === 'snore' && event) return event.sleeper === index ? 'Throw' : 'Wind'
  if (game.control === 'echo') return 'Sun'
  return game.primary ?? (game.id === 'relay' ? 'Load' : game.action)
}

export function sharedPrompt(game, index, event) {
  const [move, primary, alternate] = index ? [game.horizontal ? 'Left/Right' : 'Arrows', 'Enter', 'Shift'] :
    [game.horizontal ? 'A/D' : 'WASD', 'Space', 'F']
  if (!event && game.jobs) return preview(game, move, primary)
  const first = !event && game.id === 'copper' ? 'Pass/Shoot' :
    !event && game.id === 'sipper' ? 'Rise/Hide' :
    !event && game.id === 'choir' ? 'Listen/Open' : actionLabel(game, event, index)
  const second = game.control === 'echo' ? 'Moon' : game.secondary
  if (game.control === 'watch') return 'Watch'
  if (requiresNeutral(game) && first) return (game.control === 'move' ? move + '\n' : '') + first + ' · ' + primary
  if (game.id === 'snore' || game.control === 'move' && [
    'choir', 'dewdrop', 'luggage', 'lodestone', 'molt', 'snail', 'ember', 'copper',
    'knuckle', 'caliper', 'spritz', 'gondola', 'tiller', 'warren'
  ].includes(game.id)) {
    return move + '\n' + first + ' · ' + primary
  }
  if (game.control === 'tap' && (game.id === 'crackle' || game.id === 'snail')) return first + ' · ' + primary
  if (second) return first + ' · ' + primary + '\n' + second + ' · ' + alternate
  if (game.control === 'alternate') return primary + ' / ' + alternate
  if (game.control === 'steer') return move
  return (game.control === 'move' ? move + ' + ' : '') + primary
}

export function prompt(game, device, event, index) {
  const [, primary, alternate] = bindings[device]
  const move = motionHint(game, device)
  if (!event && game.jobs) return preview(game, move, primary)
  if (!event && game.id === 'sipper') return move + ' · ' + primary + ' to rise or hide'
  if (game.control === 'watch') return game.jobs ? 'Watch the crew' : 'Watch for your turn'
  if (game.id === 'caliper') return move + ' · ' + primary + ' for next dish'
  if (game.id === 'copper' && !event) return move + ' · ' + primary + ' to pass or shoot'
  if (game.id === 'choir' && !event) return move + ' · ' + primary + ' to listen or open'
  if (game.id === 'putt') return primary + ' to aim, then again to putt'
  if (game.control === 'choice') return device === 'touch' ? 'Tap ' + game.primary + ' or ' + game.secondary :
    game.primary + ' · ' + primary + ' / ' + game.secondary + ' · ' + alternate
  if (game.control === 'echo') return 'Sun · ' + primary + ' / Moon · ' + alternate
  if (game.id === 'relay') return move + ' · ' + primary + ' to load or drop'
  if (game.control === 'alternate') return primary + ' → ' + alternate + ' → repeat'
  if (game.control === 'steer') return move
  const action = primary + ' to ' + actionLabel(game, event, index).toLowerCase()
  return game.control === 'tap' ? action : move + ' · ' + action
}

function scrollGuide(panel, key) {
  if (key !== 'up' && key !== 'down') return false
  const down = key === 'down'
  if (down ? panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1 : panel.scrollTop <= 0) return false
  panel.scrollBy(0, (down ? 1 : -1) * panel.clientHeight / 3)
  return true
}

// Group buttons by rendered row so the same navigation follows portrait and landscape grids.
function navigate(key) {
  const panel = document.querySelector('dialog[open]') || (!$('menu').hidden ? $('menu') : !$('practiceGuide').hidden ? $('practiceGuide') : $('finish'))
  const step = key === 'up' || key === 'left' ? -1 : 1
  if (panel === $('atlas') && key !== 'select') {
    if (key === 'up' || key === 'down') return panel.scrollBy(0, step * panel.clientHeight / 3)
    const spots = [...panel.querySelectorAll('[data-spot]')]
    const index = spots.indexOf(panel.querySelector('.selected'))
    const next = spots[(index + step + spots.length) % spots.length]
    next.focus({ preventScroll: true })
    next.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    $('spotInfo').scrollIntoView({ block: 'nearest' })
    return
  }
  const buttons = [...panel.querySelectorAll('button:enabled')].filter(b => b.getClientRects().length)
  if (!buttons.length) return
  const current = buttons.includes(document.activeElement) ? document.activeElement : buttons[0]
  if (key === 'select') return current.click()
  if (current.id === 'practiceMore' && scrollGuide(panel.querySelector('.practiceInfo'), key)) return
  if (current.id === 'practiceStart' && (key === 'up' || key === 'left')) {
    const selected = buttons.find(b => b.matches('[data-practice-round][aria-pressed=true]'))
    if (selected) return selected.focus()
  }
  if (panel === $('menu') && buttons.at(-1) === $('openRules')) buttons.unshift(buttons.pop())
  const rows = []
  for (const button of buttons) {
    const first = rows.at(-1)?.[0]
    if (!first || button.offsetParent !== first.offsetParent || button.offsetTop !== first.offsetTop) rows.push([])
    rows.at(-1).push(button)
  }
  const row = rows.findIndex(r => r.includes(current))
  const column = rows[row].indexOf(current)
  if (key === 'left' || key === 'right') {
    const index = (buttons.indexOf(current) + step + buttons.length) % buttons.length
    buttons[index].focus()
  } else {
    if (panel === $('boardRules') && (key === 'up' || row === rows.length - 1) && scrollGuide(panel, key)) return
    const target = rows[(row + step + rows.length) % rows.length]
    target[Math.min(column, target.length - 1)].focus()
  }
}

export function padCode(key) {
  const field = $('roomCode')
  const code = field.value.padEnd(4, 'A').split('')
  let slot = Math.min(3, field.selectionStart)
  if (key === 'left' || key === 'right') slot = (slot + (key === 'left' ? 3 : 1)) % 4
  if (key === 'up' || key === 'down') {
    const n = code[slot].charCodeAt(0) - 65
    code[slot] = String.fromCharCode(65 + (n + (key === 'up' ? 1 : 25)) % 26)
  }
  field.value = code.join('')
  field.dispatchEvent(new Event('input'))
  field.focus()
  field.setSelectionRange(slot, slot + 1)
  if (key === 'select') $('connect').click()
}

function readPad(pad) {
  const held = i => !!pad.buttons[i]?.pressed
  let x = Number(held(15)) - Number(held(14))
  let z = Number(held(13)) - Number(held(12))
  if (!x && !z) {
    const [a, b] = pad.axes
    const radius = Math.hypot(a, b)
    if (radius > .22) {
      const scale = Math.min(1, (radius - .22) / .78) / radius
      x = a * scale
      z = b * scale
    }
  }
  const dir = Math.max(Math.abs(x), Math.abs(z)) < .45 ? null :
    Math.abs(x) > Math.abs(z) ? (x < 0 ? 'left' : 'right') : (z < 0 ? 'up' : 'down')
  return { x, z, dir, buttons: gamepadButtons.filter(held) }
}

export function createControls({ state, shared, move, press: sendPress, confirmReady, back, onDevice, point }) {
  const held = new Set()
  const pads = new Map()
  let device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard'
  let fallback = device
  let stick, mouse, lastMouse, currentPad, suspended = false
  let getPads = navigator.getGamepads?.bind(navigator)
  const active = () => state() && state().phase !== 'final'
  const arena = () => active() && ['ready', 'play'].includes(state().phase)
  const steering = sample => !!sample.x || state()?.id !== 'burrow' && !!sample.z
  const picking = () => state().phase === 'board' && ['drop', 'fork', 'stop', 'vote'].includes(state().board.stage)
  document.body.dataset.input = device

  // Keep sampling held buttons during the countdown, but only forward
  // movement. The first action needs a fresh press after play starts.
  function press(key, choice, index) {
    if (state()?.phase === 'board' || state()?.phase === 'play') sendPress(key, choice, index)
  }

  function reset(requireNeutral = false) {
    held.clear()
    stick = mouse = null
    if (requireNeutral) {
      for (const sample of pads.values()) sample.waitForNeutral = steering(sample)
    }
    $('stick').hidden = true
    move(0, 0)
    if (shared()) move(0, 0, 1)
  }

  function use(next) {
    if (device === next) return
    // Keyboard and mouse can share an aim while the other fires.
    if (!held.size && !mouse || next !== 'mouse' && next !== 'keyboard') reset()
    device = next
    if (next !== 'gamepad') fallback = next
    document.body.dataset.input = device
    onDevice(device)
  }

  function keys() {
    const down = (arrow, letter) => Number(held.has(letter) || !shared() && held.has(arrow))
    move(down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA'),
      down('ArrowDown', 'KeyS') - down('ArrowUp', 'KeyW'))
    if (shared()) move(Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')),
      Number(held.has('ArrowDown')) - Number(held.has('ArrowUp')), 1)
  }

  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return
    const { code } = event
    if (!event.repeat) use('keyboard')
    const modal = document.querySelector('dialog[open]')
    if (modal) {
      if (direction[code]) {
        event.preventDefault()
        navigate(direction[code])
      }
      return
    }
    if (state()?.phase === 'board') {
      if (code === 'KeyG' && !event.repeat) return $('chartButton').click()
      if (['Equal','NumpadAdd'].includes(code)) return $('zoomIn').click()
      if (['Minus','NumpadSubtract'].includes(code)) return $('zoomOut').click()
      if (['Digit0','Numpad0','Home'].includes(code)) return $('follow').click()
      if (code === 'Enter' && event.target.closest('#boardCamera') && !shared() && event.target.matches(':focus-visible')) return
    }
    if (code === 'Escape') {
      if (!event.repeat) back()
      return
    }
    if (!active()) {
      if (event.target === $('roomCode')) return
      if (direction[code]) {
        event.preventDefault()
        navigate(direction[code])
      } else if (code === 'Enter' || code === 'Space') {
        if (event.repeat || event.target === document.body) {
          event.preventDefault()
          if (!event.repeat) navigate('select')
        }
      }
      return
    }
    if (code === 'KeyM' && !event.repeat) return $('mute').click()
    if (state().phase === 'brief') {
      if (code === 'Space' || code === 'Enter') {
        // Exit and Mute keep native keyboard activation. When either Ready
        // button has focus, the key still identifies the pilot.
        if (!event.repeat && (event.target === $('exit') || event.target === $('mute'))) return
        event.preventDefault()
        if (!event.repeat) confirmReady(shared() ? Number(code === 'Enter') : undefined)
      } else if (direction[code]) {
        event.preventDefault()
        scrollGuide($('briefLesson'), direction[code])
      }
      return
    }
    if (picking()) {
      const n = code === 'KeyA' ? 1 : code === 'KeyB' ? 2 : Number(event.key)
      if (!event.repeat && (n === 1 || n === 2)) press('choice', n - 1)
      if (shared() && !event.repeat && (n === 8 || n === 9)) press('choice', n - 8, 1)
      return
    }
    if (arena() && (direction[code] || /^Key[WASD]$/.test(code))) {
      event.preventDefault()
      if (!event.repeat) {
        mouse = null
        held.add(code)
        keys()
      }
      return
    }
    if (!['Space', 'Enter'].includes(code) && !(shared() && /^(KeyF|ShiftLeft|ShiftRight)$/.test(code))) return
    event.preventDefault()
    if (event.repeat) return
    if (code === 'Space') fire('action')
    else if (shared()) press(code === 'Enter' ? 'action' : 'alt', -1, code === 'KeyF' ? 0 : 1)
    else if (arena() || state().phase === 'board') press('alt')
  })
  window.addEventListener('keyup', event => { if (held.delete(event.code)) keys() })

  function pointMouse(event) {
    if (!arena() || shared() || held.size || event.target.closest('button')) return
    mouse = { x: event.clientX, y: event.clientY }
  }
  function aimMouse() {
    if (!mouse || !arena()) return
    const target = point(mouse.x, mouse.y)
    if (target) move(target.x, target.z)
  }
  function fire(key) {
    press(key)
    // Switching dishes changes the pointer origin. Wait for fresh motion
    // instead of sliding the new dish toward the old one's cursor.
    if (mouse && state()?.phase === 'play' && state().id === 'caliper' && key === 'action') {
      mouse = null
      move(0, 0)
    }
  }
  window.addEventListener('pointerdown', event => {
    const pointer = event.pointerType === 'mouse' ? 'mouse' : 'touch'
    if (pointer === 'mouse') lastMouse = { x: event.clientX, y: event.clientY }
    if (!active() || !shared()) use(pointer)
    if (!arena() || shared()) return
    const button = event.target.closest('button')
    if (button && button.id !== 'action' && button.id !== 'alt') return
    if (pointer === 'mouse' && !button && !held.size) {
      // A click can select and submit a direction before the next frame.
      pointMouse(event)
      aimMouse()
    }
    if (button || pointer === 'mouse' && [0, 2].includes(event.button)) {
      event.preventDefault()
      if (!button?.disabled) fire(button?.id === 'alt' || event.button === 2 ? 'alt' : 'action')
    } else if (event.target === $('steer') && !stick) {
      event.preventDefault()
      $('steer').setPointerCapture(event.pointerId)
      stick = { id: event.pointerId, x: event.clientX, y: event.clientY }
      $('stick').style.left = stick.x + 'px'
      $('stick').style.top = stick.y + 'px'
      $('stick').firstElementChild.style.transform = ''
      $('stick').hidden = false
    }
  }, true)
  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') {
      if (active() && shared() || held.size || stick) return
      if (device !== 'mouse' && lastMouse && Math.hypot(event.clientX - lastMouse.x, event.clientY - lastMouse.y) < 2) return
      lastMouse = { x: event.clientX, y: event.clientY }
      use('mouse')
      pointMouse(event)
      // These games read a flick and release even between two frames.
      if (state()?.id === 'vane' || state()?.id === 'barkecho') aimMouse()
    } else if (stick?.id === event.pointerId) {
      const dx = event.clientX - stick.x, dz = event.clientY - stick.y
      const distance = Math.hypot(dx, dz)
      const scale = distance > 5 ? Math.max(34, distance) : Infinity
      const x = dx / scale, z = dz / scale
      $('stick').firstElementChild.style.transform = 'translate(' + x * 34 + 'px,' + z * 34 + 'px)'
      move(x, z)
    }
  })
  $('steer').onlostpointercapture = event => { if (event.pointerId === stick?.id) reset() }
  document.documentElement.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && mouse) reset()
  })
  $('party').oncontextmenu = event => { if (arena()) event.preventDefault() }
  for (const id of ['action', 'alt']) {
    $(id).onclick = event => { if (!event.detail) press(id) }
  }

  function disconnect(index) {
    pads.delete(index)
    if (index !== currentPad) return
    currentPad = null
    if (device === 'gamepad') use(fallback)
  }
  window.addEventListener('gamepaddisconnected', event => disconnect(event.gamepad.index))
  let resumePads = false
  function pause() {
    resumePads = true
    reset()
  }
  window.addEventListener('blur', () => { suspended = true; pause() })
  window.addEventListener('focus', () => { suspended = false })
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

  function poll(now) {
    if (suspended || document.hidden) return
    const resuming = resumePads
    resumePads = false
    let list = []
    try {
      if (getPads) list = getPads()
    } catch {
      // A frame's Permissions Policy can block the Gamepad API.
      getPads = null
    }
    for (const index of pads.keys()) if (!list[index]?.connected) disconnect(index)
    for (const pad of list) {
      if (!pad?.connected || pad.mapping !== 'standard') continue
      const sample = readPad(pad)
      // Held buttons at focus return are a baseline, not fresh presses.
      // A stick moved off-screen must center before it can take over.
      if (resuming) {
        sample.waitForNeutral = steering(sample)
        pads.set(pad.index, sample)
        continue
      }
      const previous = pads.get(pad.index)
      sample.waitForNeutral = previous?.waitForNeutral && arena() && steering(sample)
      const pressed = i => sample.buttons.includes(i) && !previous?.buttons.includes(i)
      const changed = sample.dir && sample.dir !== previous?.dir
      const moved = Math.hypot(sample.x, sample.z) > .10 &&
        Math.hypot(sample.x - (previous?.x || 0), sample.z - (previous?.z || 0)) > .09
      sample.repeat = changed ? now + 410 : previous?.repeat
      pads.set(pad.index, sample)
      const modal = document.querySelector('dialog[open]')
      if (modal) {
        if (changed || sample.buttons.some(pressed)) {
          currentPad = pad.index
          use('gamepad')
        }
        if (pressed(1) || pressed(9)) modal.close()
        else if (pressed(0)) navigate('select')
        else if (sample.dir && (changed || now >= sample.repeat)) {
          if (!changed) sample.repeat = now + 160
          navigate(sample.dir)
        }
        continue
      }
      if (active() && shared()) {
        if (pressed(9)) return back()
        if (pressed(8)) $('mute').click()
        continue
      }
      // Ignore stale motion, including D-pad changes, even when the pilot
      // switches to another device. Face buttons are still independent.
      if (sample.waitForNeutral && !sample.buttons.some(i => i < 12 && pressed(i))) continue
      if (moved || changed || sample.buttons.some(pressed)) {
        currentPad = pad.index
        use('gamepad')
      }
      if (device !== 'gamepad' || pad.index !== currentPad) continue
      if (active()) {
        if (pressed(9)) return back()
        if (pressed(8)) $('mute').click()
        if (state().phase === 'brief') {
          if (pressed(0)) confirmReady()
          else if (sample.dir && (changed || now >= sample.repeat)) {
            if (!changed) sample.repeat = now + 160
            scrollGuide($('briefLesson'), sample.dir)
          }
          continue
        }
        if (arena()) {
          const wait = sample.waitForNeutral
          move(wait ? 0 : sample.x, wait ? 0 : sample.z)
        }
        if (state().phase === 'board' && pressed(12)) return $('chartButton').click()
        if (state().phase === 'board') {
          if (pressed(13)) return $('follow').click()
          if (pressed(4)) return $('zoomOut').click()
          if (pressed(5)) return $('zoomIn').click()
        }
        if (picking()) {
          if (pressed(0) || pressed(1)) press('choice', pressed(0) ? 0 : 1)
        } else if (pressed(0)) press('action')
        else if (pressed(1)) press('alt')
        continue
      }
      if (pressed(1)) return back()
      const key = pressed(0) ? 'select' : changed || now >= sample.repeat ? sample.dir : null
      if (key) {
        if (!changed) sample.repeat = now + 160
        if (!$('online').hidden && !$('joinForm').hidden) padCode(key)
        else navigate(key)
      }
    }
    if (state()?.id !== 'vane') aimMouse()
  }
  return { poll, reset, get device() { return device } }
}
