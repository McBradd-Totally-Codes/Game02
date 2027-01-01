import { createParty, createPractice, stepParty, jumpCue } from './game.js'
import { beatOpen } from './events.js'
import { drawWorld, groundPoint } from './world.js'
import { actionLabel, bindings, createControls, motionHint, padCode, prompt, sharedPrompt } from './input.js'
import { mountPractice } from './practice.js'
import { openRoom } from './net.js'
import { games } from './catalog.js'
import { challengeCue } from './challenges/index.js'
import { saveShot } from './challenges/rescue.js'
import { uncoupleNow } from './challenges/racing.js'
import { canWind, throwNow } from './challenges/showdown.js'
import { mountBoard, results, stakes } from './board-ui.js'
import { roundTitle, teamLabel } from './round-results.js'

const $ = id => document.getElementById(id)
const canvas = $('stage')
const compactPrompts = matchMedia('(max-width: 559px)')
const neutral = () => ({ x: 0, z: 0, action: false, alt: false, choice: -1 })
const axis = n => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0

const pilots = ['Cat', 'Rabbit', 'Fox', 'Bear', 'Frog', 'Panda', 'Wolf', 'Koala']
const circuit = mountBoard(pilots, index => press('alt', -1, index))
const stations = [...document.querySelectorAll('.station')]
let room, party, seat, inputs, pending, humans
let last, elapsed, sinceSync, phase
const rematch = new Set()
const shared = () => !!party && !room && humans === 2
const tick = 1 / 60
const active = () => party && party.phase !== 'final'
export const getParty = () => structuredClone(party)

// A tap belongs to the question, heat or shot that was on screen when pressed.
function challengeTurn(index) {
  if (party.phase !== 'play') return
  const e = party.event
  if (party.id === 'crater') return 'crater:' + e.wave + (e.cracked ? ':arm' : ':vent')
  if (party.id === 'burrow' && e.dived && party.players[index].drill) return 'burrow:' + e.wave + ':dive'
  if (party.id === 'sling') return 'sling:' + e.wave + ':' + party.players[index].bursts
  if (party.id === 'quarry') return 'quarry:' + party.players[index].level
  if (party.id === 'hitch') return 'hitch:' + e.post
  if (party.id === 'nap') return 'nap:' + e.wave + ':' + party.players[index].taps
  if (party.id === 'latch' || party.id === 'snore') return party.id + ':' + party.players[index].turn
  const turn = e?.wave ?? e?.round ?? e?.heat ?? e?.shot
  return turn == null ? party.id : party.id + ':' + turn
}

// A new drill or cage must start from neutral, even with a held stick or
// a delayed movement packet from the previous assignment.
const burrowWave = () => party.phase === 'play' && party.id === 'burrow' ? party.event.wave : null
function resetBurrow(previousWave) {
  if (burrowWave() == null || previousWave === burrowWave()) return
  controls.reset(true)
  for (const input of inputs) input.x = input.z = 0
}

const practice = mountPractice({
  start(round) {
    enableSound()
    seat = 0
    humans = 1
    start(createPractice(games[round].id))
  },
  back: () => menu()
})
const controls = createControls({
  state: () => party, shared, move, press, back, onDevice: hints,
  point(x, y) {
    const target = groundPoint(canvas, x, y)
    if (!target) return
    const player = party.players[seat]
    const dx = target.x - player.x, dz = games[party.round].horizontal ? 0 : target.z - player.z
    if (Math.hypot(dx, dz) < .12) return { x: 0, z: 0 }
    return { x: dx * 2, z: dz * 2 }
  }
})
hints()

let audio, muted = false, previous
function enableSound() {
  if (!window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}
for (const id of ['solo', 'local', 'host', 'join']) $(id).addEventListener('click', enableSound)
$('mute').onclick = () => {
  muted = !muted
  $('mute').setAttribute('aria-pressed', muted)
  $('mute').setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound')
  $('wave').setAttribute('d', muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14')
  if (!muted) enableSound()
}

function sweep(from, to, duration, type = 'sine') {
  if (muted || audio?.state !== 'running') return
  const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime
  osc.type = type
  osc.frequency.setValueAtTime(from, now)
  osc.frequency.exponentialRampToValueAtTime(to, now + duration)
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(.13, now + .008)
  gain.gain.exponentialRampToValueAtTime(.001, now + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(now + duration)
}

function sound(player) {
  if (previous && party.phase === 'board') {
    if (player.cores > previous.cores) sweep(460,1850,.45)
    else if (player.credits < previous.credits) sweep(420,170,.16,'triangle')
    else if (player.credits > previous.credits) sweep(780,1300,.16)
    else if (player.node !== previous.node) sweep(260,510,.09,'triangle')
  }
  if (previous && party.phase === 'play') {
    if (player.score > previous.score) sweep(740, 1800, .22)
    if (player.cooldown > previous.cooldown) {
      if (party.id === 'laser' || party.id === 'runner') sweep(230, 940, .33)
      else if (party.id === 'bumper' || party.id === 'stars') sweep(440, 58, .19, 'triangle')
    }
    if (player.out > previous.out) sweep(267, 33, .46, 'triangle')
  }
  previous = { node: player.node, credits: player.credits, cores: player.cores, score: player.score, cooldown: player.cooldown, out: player.out }
}

function show(id, visible) {
  $(id).hidden = !visible
}

function menu(error = '') {
  circuit.hide()
  controls.reset()
  room?.close()
  room = party = null
  document.activeElement.blur()
  show('menu', true)
  show('party', false)
  show('online', false)
  show('practiceGuide', false)
  show('choices', true)
  $('error').textContent = error
  show('error', !!error)
  hints()
  if (controls.device === 'gamepad') $('solo').focus()
}

function openPractice(round) {
  controls.reset()
  party = null
  show('party', false)
  show('menu', false)
  show('practiceGuide', true)
  practice.open(round, controls.device)
}

function back() {
  if (party?.practice) openPractice(party.round)
  else menu()
}

function online(joining) {
  show('choices', false)
  show('error', false)
  show('online', true)
  show('joinForm', joining)
  show('waiting', !joining)
  show('start', false)
  $('start').disabled = true
  $('roster').textContent = ''
  $('code').textContent = ''
  if (joining) {
    $('roomCode').value = ''
    $('connect').disabled = true
    $('roomCode').focus()
    if (controls.device === 'gamepad') padCode()
  }
  hints()
}

function connect(code = '') {
  document.activeElement.blur()
  online(false)
  seat = code ? 1 : 0
  $('status').textContent = code ? 'Joining ' + code + '…' : 'Opening room…'
  room = openRoom({
    code,
    onCode(code) {
      $('status').textContent = 'Invite up to 7 friends'
      $('code').textContent = code
      show('start', true)
    },
    onRoster(count, index) {
      seat = index
      humans = count
      $('roster').textContent = count + '/' + pilots.length + ' players · You’re ' + pilots[seat]
      if (seat) {
        $('status').textContent = 'Waiting for the host…'
        $('code').textContent = code
      } else {
        const ready = $('start').disabled && count >= 2
        $('start').disabled = count < 2
        if (ready && controls.device === 'gamepad') $('start').focus()
      }
    },
    onMessage(message, sender) {
      if (seat && message.type === 'start') start(message.state)
      else if (seat && active() && message.type === 'sync') {
        const wave = burrowWave()
        party = message.state
        resetBurrow(wave)
        if (!active()) paint()
      } else if (!seat && active() && message.type === 'input') {
        const remote = inputs[sender]
        if (!sender || !remote) return
        if (message.decision !== decision(sender)) return
        if (party.phase === 'board') {
          if (party.board.stage === 'roll') {
            if (message.action === true) press('action', -1, sender)
            else if (message.alt === true) press('alt', -1, sender)
          } else if ([0, 1].includes(message.choice)) press('choice', message.choice, sender)
          return
        }
        const current = message.turn === challengeTurn(sender)
        if (!current && party.id === 'burrow' && axis(message.x)) return
        steerX(sender, axis(message.x))
        remote.z = axis(message.z)
        // Within the same game, movement and releases survive a late tap.
        if (current) {
          if (message.action === true) press('action', -1, sender)
          else if (message.alt === true) press('alt', -1, sender)
        }
      } else if (party && !active()) {
        if (!seat && message.type === 'again') requestRematch(sender)
        if (seat && message.type === 'ready') rematchCount(message.count)
      }
    },
    onClose: menu
  })
}

$('solo').onclick = () => { seat = 0; humans = 1; start() }
$('local').onclick = () => { seat = 0; humans = 2; start() }
$('practice').onclick = () => openPractice()
$('start').onclick = () => { if (room.lock()) start() }
$('host').onclick = () => connect()
$('join').onclick = () => online(true)
for (const id of ['back', 'exit', 'home']) $(id).onclick = back
$('roomCode').oninput = ({ target }) => {
  target.value = target.value.replace(/[^a-z]/gi, '').toUpperCase()
  $('connect').disabled = target.value.length !== 4
}
$('joinForm').onsubmit = event => {
  event.preventDefault()
  connect($('roomCode').value)
}

function start(state) {
  canvas.dispatchEvent(new Event('voyagestart'))
  document.activeElement.blur()
  controls.reset()
  phase = null
  inputs = Array.from({ length: humans }, neutral)
  pending = inputs.map(() => [])
  rematch.clear()
  party = state ?? createParty(humans === 1, party?.winners, circuit.mode, humans)
  party.local = shared()
  $('pilot1').className = 'station p' + seat
  $('board').classList.toggle('shared', shared())
  show('pilot2', shared())
  elapsed = sinceSync = 0
  show('menu', false)
  show('practiceGuide', false)
  show('party', true)
  show('stick', false)
  resizeCanvas()
  if (!canvas.getContext('webgl2', { antialias: true, alpha: false })) {
    return menu('This game needs WebGL 2. Enable hardware acceleration or try another browser.')
  }
  $('again').disabled = false
  $('again').textContent = room ? 'Rematch' : party.practice ? 'Replay' : 'Play again'
  $('home').textContent = party.practice ? 'Practice' : 'Main menu'
  $('totals').setAttribute('aria-label', party.practice ? 'Practice scores' : 'Mission standings')
  $('party').classList.toggle('circuitGame', !party.practice)
  $('party').classList.toggle('largeCrew', party.players.length > 4)
  $('scores').replaceChildren(...party.players.map((_, i) => {
    const score = document.createElement('div')
    score.className = 'p' + i
    score.classList.toggle('mine', seat === i || shared() && i === 1)
    score.textContent = shared() && i < 2 ? 'P' + (i + 1) : i === seat ? 'You' : pilots[i]
    score.append(document.createElement('b'))
    return score
  }))
  try {
    paint()
  } catch (error) {
    console.error(error)
    return menu('Could not start 3D graphics. Reload or try another browser.')
  }
  last = performance.now()
  if (!seat) room?.send({ type: 'start', state: party })
}

function rematchCount(count) {
  $('again').textContent = ($('again').disabled ? 'Ready ' : 'Rematch ') + count + '/' + humans
}

function requestRematch(index) {
  rematch.add(index)
  if (rematch.size === humans) return start()
  rematchCount(rematch.size)
  room.send({ type: 'ready', count: rematch.size })
}

$('again').onclick = () => {
  if (party.practice) return start(createPractice(party.id))
  if (!room) return start()
  $('again').disabled = true
  if (seat) room.send({ type: 'again' })
  else requestRematch(0)
}

function podium(final) {
  const { players, round } = party
  $('result').textContent = roundTitle(party, pilots, seat, shared())
  show('finish', final)
  show('finishHint', final)
  if (final && ['keyboard','gamepad'].includes(controls.device)) $('again').focus()
  if (party.practice) {
    const ranking = players.map((_,i) => i).sort((a,b) => players[b].score-players[a].score)
    $('totals').replaceChildren(...ranking.map(i => {
      const row = document.createElement('div')
      row.className = 'p' + i + (seat === i ? ' mine' : '')
      const team = teamLabel(party, i)
      row.textContent = [pilots[i], seat === i && 'You', team].filter(Boolean).join(' · ')
      const score = document.createElement('b')
      score.textContent = players[i].score + ' pts'
      row.append(score)
      return row
    }))
    $('outcome').textContent = games[round].title + ' · Practice'
    $('next').textContent = teamScore()
    return
  }
  const fuel = 'Fuel ' + party.fuel + '/' + party.fuelGoal
  const outcome = party.launch ? 'Lap complete' : 'Reach the rocket'
  $('outcome').textContent = final ? (party.success ? 'Mission complete!' : 'Mission incomplete') + ' · ' + fuel :
    (party.lit[round] ? '+2 fuel' : 'Target missed') + ' · ' + fuel + ' · ' + outcome
  if (!final && party.event?.teams) {
    const teams = document.createElement('span')
    teams.className = 'roundTeams'
    for (const team of party.event.teams) {
      const label = document.createElement('span')
      label.classList.toggle('mine', team.seats.includes(seat))
      label.textContent = teamLabel(party, team.seats[0]) + ' · ' + team.score + (team.score === 1 ? ' pt' : ' pts')
      teams.append(label, ' ')
    }
    $('outcome').append(teams)
  }
  $('next').textContent = results(party, pilots, seat, final)
}

function hints(device = controls.device) {
  const joining = !$('online').hidden && !$('joinForm').hidden
  const tip = {
    touch: 'Tap to select',
    mouse: 'Click to select',
    keyboard: 'Arrows · Enter to select',
    gamepad: 'D-pad · A Select · B Back'
  }[device]
  writeText('inputHint', joining && device === 'gamepad' ? '↑ ↓ Letter · ← → Slot · A Join · B Back' :
    joining && device === 'keyboard' ? 'Type 4 letters · Enter to join' : tip)
  writeText('finishHint', device === 'keyboard' ? 'Arrows · Enter Select · Esc Back' : tip)
  if (!$('practiceGuide').hidden) practice.setDevice(device)
  if (!party) return
  const game = games[party.round]
  const [, primary, alt] = bindings[shared() ? 'keyboard' : device]
  const tap = device === 'touch'
  const alternating = game.control === 'alternate'
  const echo = game.control === 'echo'
  const action = actionLabel(game, party.event, seat)
  const secondary = echo ? 'Moon' : game.secondary
  if (shared()) {
    const p1 = sharedPrompt(game, 0, party.event)
    const p2 = sharedPrompt(game, 1, party.event)
    writeText('keys1', p1)
    writeText('keys2', p2)
    writeText('introHint', 'P1 ' + p1.replace('\n', ' / ') + '\nP2 ' + p2.replace('\n', ' / '))
  } else writeText('introHint', prompt(game, device, party.event, seat))
  writeText('moveHint', game.control === 'steer' ? prompt(game, device) : motionHint(game, device))
  $('action').firstElementChild.textContent = tap && alternating ? 'Right' : action
  $('alt').firstElementChild.textContent = secondary ?? (tap ? 'Left' : game.action)
  $('action').lastElementChild.textContent = tap ? 'Tap' : primary
  $('alt').lastElementChild.textContent = tap ? 'Tap' : alt
  $('roll').lastElementChild.textContent = shared() ? 'Space' : tap ? 'Tap' : device === 'mouse' ? 'Click' : primary
  if (phase === 'board') boardHUD()
}

function changePhase() {
  phase = party.phase
  if (phase !== 'play') controls.reset()
  previous = null
  if (phase === 'play') sweep(390, 830, .27, 'triangle')
  if (phase === 'break' || phase === 'final') sweep(850, 480, .54, 'triangle')
  const final = phase === 'final'
  const scores = phase === 'break' || final
  show('intro', phase === 'ready')
  show('path', !party.practice)
  show('clock', !final && (phase !== 'board' || !!room))
  show('board', phase === 'board')
  if (phase !== 'board') circuit.hide()
  if (phase === 'ready') {
    writeText('stakes', party.practice ? '' : stakes(party,pilots))
    const sides = party.circuit?.sides || []
    const split = new Set(sides).size > 1
    for (const [i,score] of [...$('scores').children].entries()) {
      score.dataset.side = split ? (sides[i] ? 'red' : 'blue') : ''
    }
  }
  show('controls', phase === 'ready' || phase === 'play')
  show('podium', scores)
  show('exit', !final)
  if (scores) podium(final)
  const {title, goal, control} = games[party.round]
  const dual = ['alternate', 'echo', 'choice'].includes(control)
  const steering = control === 'move' || control === 'steer'
  show('duo', shared())
  show('moveHint', steering && !shared())
  show('steer', steering && !shared())
  show('alt', dual && !shared())
  show('action', control !== 'steer' && !shared())
  $('controls').dataset.control = control
  $('cue').textContent = ''
  $('title').textContent = title
  $('goal').textContent = goal
  hints()
  writeText('turn', 'Turn ' + (party.leg + 1) + '/' + party.lineup.length)
  show('brief', phase === 'board')
}
function writeText(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value
}

function boardHUD() {
  circuit.draw(party, seat, controls.device)
}

function resizeCanvas() {
  const ratio = Math.min(devicePixelRatio, party?.phase === 'board' ? 2 : 1.5)
  const width = Math.round(canvas.clientWidth * ratio)
  const height = Math.round(canvas.clientHeight * ratio)
  if (!width || !height) return
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
}

// A miss can still cost a shot. Keep the action available until the attempt
// is spent, and separately highlight a good time or position to use it.
function attemptOpen(index, key) {
  const p = party.players[index], e = party.event
  switch (party.id) {
    case 'forge': return p.ready
    case 'crater': return !e.failed && !p.used
    case 'spark': return p.sender && !p.used
    case 'lasso': return !e.done && !p.used
    case 'fault':
    case 'auction':
    case 'spore': return e.phase === 'play' && !e.locked[index] && (party.id !== 'auction' || key === 'alt' || p.tickets > 0)
    case 'freight': return e.phase === 'play' && p.choice === -1
    case 'sling': return !p.burst && !p.stun
    case 'quarry': return !p.cut && p.level < e.ledges.length
    case 'hitch': return p.riding
    case 'flutes': return e.phase === 'play'
    case 'circus': {
      const team = e.teams[p.crew]
      return !e.done && team.owner === index && !team.hit
    }
    case 'latch': return !p.stun && p.grips < 10
    case 'gobble': return e.phase === 'play' && p.pile < 12 && p.choice === -1
    case 'snore': return e.sleeper === index ? !p.cooldown : canWind(e, p)
    case 'customs': return e.phase === 'play' && p.sent === -1
    case 'nap': return e.phase === 'play' && p.taps < 2
    case 'shutter': return e.phase === 'play' && !p.photo
    case 'kernels': return e.phase === 'play' && p.choice === -1
    default: return true
  }
}

function highlight(index) {
  const p = party.players[index], e = party.event
  if (!attemptOpen(index, 'action')) return false
  switch (party.id) {
    case 'crater': return p.ready && !saveShot(party, index)
    case 'spark': return p.ready
    case 'lasso': return p.ready && e.progress >= .4
    case 'fault': return e.row >= 0 && e.col >= 0 && p.near === e.row * 2 + e.col
    case 'sling': return p.charge === 1
    case 'quarry': return p.near >= 0 && e.ledges[p.level][p.near].owner === -1
    case 'hitch': return uncoupleNow(e)
    case 'circus': return Math.abs(e.time - e.landing) <= .38
    case 'latch': return p.near
    case 'snore': return e.sleeper !== index || throwNow(e, p)
    case 'customs': return p.aim !== -1
    case 'shutter': return p.near !== -1
    default: return false
  }
}

function guide(player) {
  const { id, green, it } = party
  const { control } = games[party.round]
  const playing = phase === 'play'
  const alternating = control === 'alternate'
  const echo = control === 'echo'
  const canAct = echo ? !party.showing && player.next < party.code.length :
    !player.cooldown && (!player.stun || id === 'gobble') && !player.out && !(id === 'putt' && player.shot)
  const ready = p => !p.cooldown && !p.stun && (id !== 'dance' || beatOpen(party, p))
  const activeSide = playing && alternating && ready(player)
  const secondSide = shared() && playing && alternating && ready(party.players[1])
  const partnerTurn = playing && (id === 'duet' || id === 'forge')
  const yourTurn = partnerTurn && player.ready
  const theirTurn = partnerTurn && shared() && party.players[1].ready
  $('action').disabled = !canAct && !alternating || !attemptOpen(seat, 'action')
  $('alt').disabled = (echo || control === 'choice') && (!canAct || !attemptOpen(seat, 'alt'))
  if (id === 'relay') {
    const label = player.carry ? 'Drop' : 'Load'
    if ($('action').firstElementChild.textContent !== label) $('action').firstElementChild.textContent = label
  }
  if (id === 'putt') {
    const shot = p => p.locked ? 'Putt' : 'Aim'
    if (shared()) {
      writeText('keys1', shot(player) + ' · Space')
      writeText('keys2', shot(party.players[1]) + ' · Enter')
    } else if ($('action').firstElementChild.textContent !== shot(player)) {
      $('action').firstElementChild.textContent = shot(player)
    }
  }
  const indicated = activeSide ? player.next : yourTurn ? (id === 'duet' ? 0 : player.part) : -1
  const timely = playing && highlight(seat)
  $('action').classList.toggle('next', indicated === 0 || timely)
  $('alt').classList.toggle('next', indicated === 1)
  if (shared()) {
    $('keys1').classList.toggle('next', yourTurn || timely)
    $('keys2').classList.toggle('next', theirTurn || playing && highlight(1))
  }
  if (shared() && alternating) {
    writeText('keys1', (activeSide ? 'Tap ' : 'Next ') + (player.next ? 'F' : 'Space'))
    writeText('keys2', (secondSide ? 'Tap ' : 'Next ') + (party.players[1].next ? 'Shift' : 'Enter'))
  }
  let cue = ''
  if (playing) {
    cue = challengeCue(party, seat, shared())
    if (id === 'tag') cue = it === seat && !shared() ? 'You’re it!' : pilots[it] + ' is it!'
    const [, primary, alt] = bindings[controls.device]
    if (id === 'signals') cue = green ? (shared() || controls.device === 'touch' ? 'Tap' : primary) + ' to run!' : 'Stop!'
    if (alternating && !shared()) cue = (activeSide ? 'Now · ' : 'Next · ') + (player.next ? alt : primary)
    if (alternating && shared()) {
      cue = activeSide && secondSide ? 'Both tap!' : activeSide ? 'P1 tap!' : secondSide ? 'P2 tap!' : 'Wait…'
    }
    if (echo) cue = party.showing ? 'Memorize!' : shared() ? 'Repeat!' :
      canAct ? 'Symbol ' + (player.next + 1) + '/' + party.code.length : 'Code sent!'
    if (id === 'relay' && !shared()) cue = player.carry ? 'Deliver to a dock' : 'Load a fuel cell'
    if ((id === 'runner' || id === 'laser' && !shared()) && jumpCue(party, player)) cue = 'Jump!'
  }
  if (shared() && compactPrompts.matches) cue = cue.replace(' · P2 ', '\nP2 ')
  writeText('cue', cue)
  const coast = id === 'boost' && !shared() && (player.warning || player.stun)
  $('cue').classList.toggle('stop', id === 'signals' && !green || !!coast)
  $('cue').classList.toggle('wait', alternating && !activeSide && !secondSide || partnerTurn && !yourTurn && !theirTurn)
  show('path', !party.practice && !cue)
}

function teamScore() {
  const total = party.players.reduce((sum, p) => sum + p.score, 0)
  const lit = party.lit[party.round]
  const team = party.event?.teams?.[party.players[seat].crew]
  const points = team ? teamLabel(party, seat) + ' · ' + team.score + ' pts   /   ' : ''
  if (lit && !party.practice) return points + '★ +2 fuel!'
  if (lit && total < party.targets[party.round]) return '★ Team target met'
  if (team) return points + (lit ? '★ ' : '') + 'Crew · ' + total + '/' + party.targets[party.round]
  const group = party.id === 'snore' ? 'Crew' : 'Team'
  return (lit ? '★ ' : '') + group + ' · ' + total + '/' + party.targets[party.round] + ' ' + games[party.round].unit
}

function paint() {
  if (phase !== party.phase) changePhase()
  // During the silent count even a hidden, ticking output can announce the time.
  const counting = phase === 'play' && party.id === 'nap' && party.event.phase === 'play'
  const left = Math.ceil(party.remaining)
  const moving = phase === 'board' && (['move','land'].includes(party.board.stage) || party.board.rolled && party.board.stage === 'roll')
  const label = moving ? 'Go!' : phase === 'ready' ? '14s' : left + 's'
  writeText('clock', counting ? '' : label)
  if (phase === 'board') boardHUD()
  if (phase === 'ready') writeText('count', String(left))
  if (phase === 'ready' || phase === 'play') {
    $('controls').classList.toggle('counting', counting)
    show('clock', !counting)
    show('scores', !counting)
    show('team', !counting)
    writeText('team', counting ? '' : teamScore())
  }
  const player = party.players[seat]
  if (!counting) sound(player)
  if (phase === 'ready' || phase === 'play') guide(player)
  for (let i = 0; !counting && i < party.players.length; i++) {
    const score = $('scores').children[i].firstElementChild
    score.parentElement.classList.toggle('hollow', party.players[i].helped === false)
    const value = String(party.players[i].score)
    if (score.textContent !== value) score.textContent = value
  }
  resizeCanvas()
  drawWorld(canvas, party, seat)
}

// Only the host advances physics. Keep a hidden host tab in sync too.
function update() {
  if (!active() || seat) return
  const now = performance.now()
  elapsed += Math.min(2, (now - last) / 1000)
  last = now
  while (elapsed >= tick && active()) {
    elapsed -= tick
    sinceSync += tick
    for (let i = 0; i < inputs.length; i++) {
      if (party.phase !== 'play' && !canRoll(i)) pending[i].length = 0
      if (pending[i].length) {
        const { key, value = true } = pending[i].shift()
        inputs[i][key] = value
      }
    }
    const wave = burrowWave()
    stepParty(party, inputs, tick)
    resetBurrow(wave)
    // Flush before a fresh tap for the next wave can join the old queue.
    for (let i = 0; i < pending.length; i++) {
      const queue = pending[i]
      if (queue.length && queue[0].turn !== challengeTurn(i)) queue.length = 0
    }
    for (const input of inputs) {
      input.action = input.alt = false
      input.choice = -1
      // A guest's release may arrive during the board, or never arrive.
      if (party.phase !== 'play' && party.phase !== 'ready') input.x = input.z = 0
    }
  }
  if (room && (sinceSync >= .04 || !active())) {
    sinceSync %= .04
    room.send({ type: 'sync', state: party })
  }
  if (!active()) paint()
}

function frame(now) {
  requestAnimationFrame(frame)
  controls.poll(now)
  if (active()) {
    update()
    paint()
  }
}
requestAnimationFrame(frame)
setInterval(() => { if (document.hidden && room) update() }, 100)
window.addEventListener('resize', () => { if (party) paint() })

// Once underground, steering becomes a single discrete nudge. Preserve
// a press and release that arrive together, just like a pair of taps.
function steerX(index, x) {
  if (!seat && party.id === 'burrow' && party.phase === 'play' && party.event.dived && party.players[index].drill) {
    const queue = pending[index]
    const direction = value => Math.abs(value) > .2 ? Math.sign(value) : 0
    if (queue.length < 5 && direction(x) !== direction(queue.at(-1)?.value ?? inputs[index].x)) {
      queue.push({ key: 'x', value: x, turn: challengeTurn(index) })
    }
  } else inputs[index].x = x
}

function move(x, z, index = seat) {
  if (!active()) return
  const local = inputs[index]
  if (games[party.round].horizontal) z = 0
  const scale = Math.max(1, Math.hypot(x, z))
  const nextX = Math.round(x / scale * 100) / 100
  const nextZ = Math.round(z / scale * 100) / 100
  if (local.x === nextX && local.z === nextZ && !pending[index].length) return
  steerX(index, nextX)
  local.z = nextZ
  if (seat) room.send({ type: 'input', decision: decision(index), turn: challengeTurn(index), ...local })
}

// A slow response to a stop must never select the next fork. Steering must
// also stay in its game, including titles without waves or turn counters.
function decision(index) {
  return party.phase === 'board' ? [party.leg,party.board.stage,party.board.arrived[index]].join('/') :
    party.leg + '/' + party.id
}

function canRoll(index) {
  return party.phase === 'board' && party.board.stage === 'roll' && !party.board.die[index]
}

function press(key, choice = -1, index = seat) {
  if (!active()) return
  if (party.phase === 'play' && games[party.round].control === 'steer') return
  // Check both when the guest presses and when the host receives the tap.
  if (party.phase === 'play' && !attemptOpen(index, key)) return
  const local = inputs[index]
  if (party.phase === 'board') {
    if (key === 'choice') {
      if (local.choice !== -1 || !['drop', 'fork', 'stop', 'vote'].includes(party.board.stage)) return
    } else if (!canRoll(index)) return
  }
  // Preserve the order of short taps arriving together between host ticks.
  if (!seat && (party.phase === 'play' || canRoll(index)) && key !== 'choice') {
    // A pack can contain three six-face Dials, followed by the roll.
    if (pending[index].length < (party.phase === 'play' ? 5 : 19)) pending[index].push({ key, turn: challengeTurn(index) })
    return
  }
  local[key] = key === 'choice' ? choice : true
  if (seat) {
    room.send({ type: 'input', decision: decision(index), turn: challengeTurn(index), ...local })
    local.action = local.alt = false
    local.choice = -1
  }
}

for (const [slot, station] of stations.entries()) {
  station.querySelectorAll('.routes button').forEach((button, i) => {
    button.onclick = () => press('choice', i, slot || seat)
  })
  station.querySelector('.gold').onclick = () => press('action', -1, slot || seat)
}
