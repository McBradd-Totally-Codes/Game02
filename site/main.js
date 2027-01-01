import { createParty, createPractice, stepParty, jumpCue } from './game.js'
import { beatOpen } from './events.js'
import { drawWorld, groundPoint } from './world.js'
import { bindings, createControls, padCode, prompt } from './input.js'
import { mountPractice } from './practice.js'
import { openRoom } from './net.js'
import { games } from './catalog.js'
import { challengeCue } from './challenges/index.js'
import { nodes } from './planet.js'

const $ = id => document.getElementById(id)
const canvas = $('stage')
$('gameCount').textContent = games.length
const neutral = () => ({ x: 0, z: 0, action: false, alt: false, choice: -1 })
const axis = n => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0

const pilots = ['Cat', 'Rabbit', 'Fox', 'Bear', 'Frog', 'Panda', 'Wolf', 'Koala']
const stations = [...document.querySelectorAll('.station')]
let room, party, seat, inputs, pending, humans
let last, elapsed, sinceSync, phase
const rematch = new Set()
const shared = () => !!party && !room && humans === 2
const tick = 1 / 60
const active = () => party && party.phase !== 'final'
export const getParty = () => structuredClone(party)

// Only timed challenges have multiple independent questions in one minigame.
function challengeTurn() {
  if (party.phase !== 'play') return
  const turn = party.event?.wave ?? party.event?.round
  if (turn != null) return party.id + ':' + turn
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
    const dx = target.x - player.x, dz = target.z - player.z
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
  if (previous && party.phase === 'play') {
    if (player.score > previous.score) sweep(740, 1800, .22)
    if (player.cooldown > previous.cooldown) {
      if (party.id === 'laser' || party.id === 'runner') sweep(230, 940, .33)
      else if (party.id === 'bumper' || party.id === 'stars') sweep(440, 58, .19, 'triangle')
    }
    if (player.out > previous.out) sweep(267, 33, .46, 'triangle')
  }
  previous = { score: player.score, cooldown: player.cooldown, out: player.out }
}

function show(id, visible) {
  $(id).hidden = !visible
}

function menu(error = '') {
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
        party = message.state
        if (!active()) paint()
      } else if (!seat && active() && message.type === 'input') {
        const remote = inputs[sender]
        if (!sender || !remote) return
        remote.x = axis(message.x)
        remote.z = axis(message.z)
        // Movement and releases remain valid even if the associated tap arrived late.
        if (message.turn === challengeTurn()) {
          if (message.action === true) press('action', -1, sender)
          else if (message.alt === true) press('alt', -1, sender)
        }
        if ([0, 1].includes(message.choice)) remote.choice = message.choice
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
  document.activeElement.blur()
  controls.reset()
  phase = null
  inputs = Array.from({ length: humans }, neutral)
  pending = inputs.map(() => [])
  rematch.clear()
  party = state ?? createParty(humans === 1, party?.winners, 0, humans)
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
  const { players, winners, round } = party
  const vip = final && !party.practice
  const tied = winners.length > 1
  const won = !shared() && winners.includes(seat)
  const message = vip ? (won ? 'You’re VIP!' : pilots[winners[0]] + ' is VIP!') :
    (won ? 'You win!' : pilots[winners[0]] + ' wins!')
  $('result').textContent = tied ? (vip ? 'Shared VIP!' : 'Round tied!') : message
  const stat = party.practice ? 'score' : 'points'
  const ranking = players.map((_, i) => i).sort((a, b) => players[b][stat] - players[a][stat])
  $('totals').style.setProperty('--rows', Math.ceil(players.length / 2))
  $('totals').replaceChildren(...ranking.map(i => {
    const row = document.createElement('div')
    row.className = 'p' + i
    row.classList.toggle('mine', seat === i && !shared())
    const bonus = players.filter(player => player.score < players[i].score).length
    row.textContent = pilots[i] + (shared() && i < 2 ? ' · P' + (i + 1) : i === seat && !shared() ? ' · You' : '')
    const points = document.createElement('b')
    points.textContent = party.practice ? players[i].score + ' pts' :
      (final ? (winners.includes(i) ? '★ VIP   ' : '') : '+' + bonus + '   /   ') + players[i].points + ' pts'
    row.append(points)
    return row
  }))
  show('finish', final)
  show('finishHint', final)
  if (final && ['keyboard','gamepad'].includes(controls.device)) $('again').focus()
  if (party.practice) {
    $('outcome').textContent = games[round].title + ' · Practice'
    $('next').textContent = teamScore()
    return
  }
  const fuel = 'Fuel ' + party.fuel + '/' + party.fuelGoal
  const outcome = party.launch ? 'Lap complete' : 'Reach the rocket'
  $('outcome').textContent = final ? (party.success ? 'Mission complete!' : 'Mission incomplete') + ' · ' + fuel :
    (party.lit[round] ? '+2 fuel' : 'Target missed') + ' · ' + fuel + ' · ' + outcome
  $('next').textContent = final ? (party.launch ? 'VIPs wear a badge on the next voyage!' : 'No pilot reached the rocket.') :
    players[seat].bonus && !shared() ? 'You earned +1 on your next roll!' :
    players.some(p => p.bonus) ? 'Round winners earn +1 on their next roll!' : 'Back to the board…'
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
  const [move, primary, alt] = bindings[shared() ? 'keyboard' : device]
  const tap = device === 'touch'
  const motion = ['move', 'steer'].includes(game.control)
  const alternating = game.control === 'alternate'
  const echo = game.control === 'echo'
  const action = echo ? 'Sun' : game.primary ?? (game.id === 'relay' ? 'Load' : game.action)
  const secondary = echo ? 'Moon' : game.secondary
  if (shared()) {
    const pair = (direction, key, other) => secondary ? action + ' ' + key + '\n' + secondary + ' ' + other :
      [motion && direction, action && (alternating ? key + ' / ' + other : key)].filter(Boolean).join(' + ')
    const p1 = pair('WASD', 'Space', 'F'), p2 = pair('Arrows', 'Enter', 'Shift')
    writeText('keys1', p1)
    writeText('keys2', p2)
    writeText('introHint', 'P1 ' + p1.replace('\n', ' · ') + '\nP2 ' + p2.replace('\n', ' · '))
  } else writeText('introHint', prompt(game, device))
  writeText('moveHint', game.control === 'steer' ? prompt(game, device) : move)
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
  writeText('turn', 'Turn ' + (party.leg + 1) + '/' + games.length)
  show('brief', phase === 'board')
}
function writeText(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value
}

// Only forecast revealed tiles and stop at the next unresolved fork.
function forecast(node, branch, steps, seen) {
  let destination = nodes[node].next[branch]
  for (let i = 1; i < steps; i++) {
    if (!seen[destination]) return branch ? 'Risky' : 'Longer'
    const exits = nodes[destination].next
    if (exits.length > 1) return 'Another fork'
    destination = exits[0]
  }
  if (!seen[destination]) return branch ? 'Risky' : 'Longer'
  return {
    start: 'Lap +3 VIP', energy: '+1 fuel', game: 'VIP race', plain: 'Safe',
    boost: 'Boost', setback: 'Setback!', fork: 'Fork'
  }[nodes[destination].type]
}

function stationHUD(index, slot) {
  const player = party.players[index]
  const b = party.board
  const { stage } = b
  const drop = stage === 'drop'
  const atFork = stage === 'fork' && b.remaining[index] > 0 && nodes[player.node].next.length > 1
  const choose = drop || atFork
  const picked = drop ? b.votes[index] : b.choices[index]
  const die = b.die[index]
  const roll = stage === 'roll' && !die
  const station = stations[slot]
  const picker = station.querySelector('.routes')
  picker.hidden = !choose
  if (choose) {
    const labels = drop ? ['Palm Bay', 'Reef Cut'] : ['Fuel trail', 'Shortcut']
    for (const [i, button] of [...picker.children].entries()) {
      const detail = (slot ? 'AB'[i] + ' · ' : '') + (drop ? (i ? 'Risky' : 'More fuel') :
        forecast(player.node, i, b.remaining[index], b.seen))
      const label = button.lastElementChild
      if (label.firstChild?.data !== labels[i] || label.lastElementChild?.textContent !== detail) {
        const hint = document.createElement('small')
        hint.textContent = detail
        label.replaceChildren(labels[i], hint)
      }
      button.setAttribute('aria-pressed', picked === i)
      button.disabled = picked >= 0 && picked !== i
    }
  }
  show(slot ? 'roll2' : 'roll', roll)
  const prefix = shared() ? 'P' + (slot + 1) + ' ' : ''
  const name = prefix + pilots[index]
  const summary = drop ? 'Initiative ' + b.initiative[index] :
    atFork ? b.remaining[index] + ' left · Spot ' + player.node :
    'Spot ' + player.node + ' · ' + player.points + ' VIP' + (roll ? ' · Init ' + b.initiative[index] : '')
  const bonus = b.bonus[index] ? ' +1' : ''
  writeText('status' + (slot + 1), name + ' · ' + summary)
  const id = 'effect' + (slot + 1)
  show(id, !choose && !roll)
  if (roll) {
    const text = station.querySelector('.gold').firstChild
    const label = player.bonus ? 'Roll +1 ' : 'Roll '
    if (text.data !== label) text.data = label
  }
  if (!choose && !roll) {
    const effect = b.effects[index]
    const detail = stage === 'land' ? (effect || 'Landed') :
      stage === 'roll' ? (b.rolled ? 'Ready!' : 'Waiting…') : stage === 'fork' ? 'Waiting…' : b.remaining[index] + ' left'
    writeText(id, 'Rolled ' + die + bonus + ' · ' + detail)
  }
}

function boardHUD() {
  const { board, launch, fuel, fuelGoal } = party
  const title = {drop:'Pick a drop zone', roll:board.rolled ? 'Dice in!' : 'Roll to move', move:'On the move', fork:'Route choice', land:'Up next · ' + games[party.round].title}
  const pick = board.stage === 'drop' ? board.votes[seat] < 0 :
    board.stage === 'fork' && board.remaining[seat] && nodes[party.players[seat].node].next.length > 1 && board.choices[seat] < 0
  const verb = { touch: 'Tap', mouse: 'Click', keyboard: 'Keys', gamepad: 'Pad' }[controls.device]
  const waiting = !shared() && !pick && ['drop', 'fork'].includes(board.stage)
  const task = waiting ? 'Waiting for crew…' : pick && !shared() ?
    (board.stage === 'drop' ? 'Drop zone' : 'Route') + ' · ' + verb + ' A / B' : title[board.stage]
  writeText('task', task)
  if (shared() && $('turn').dataset.task !== title[board.stage]) $('turn').dataset.task = title[board.stage]
  writeText('brief', 'Fuel ' + fuel + '/' + fuelGoal + ' · ' + (launch ? 'Lap complete' : 'Reach the rocket'))
  stationHUD(seat, 0)
  if (shared()) stationHUD(1, 1)
}
function resizeCanvas() {
  const ratio = Math.min(devicePixelRatio, 1.5)
  const width = Math.round(canvas.clientWidth * ratio)
  const height = Math.round(canvas.clientHeight * ratio)
  if (!width || !height) return
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
}

function guide(player) {
  const { id, green, it } = party
  const { control } = games[party.round]
  const playing = phase === 'play'
  const alternating = control === 'alternate'
  const echo = control === 'echo'
  const canAct = echo ? !party.showing && player.next < party.code.length :
    !player.cooldown && !player.stun && !player.out
  const ready = p => !p.cooldown && !p.stun && (id !== 'dance' || beatOpen(party, p))
  const activeSide = playing && alternating && ready(player)
  const secondSide = shared() && playing && alternating && ready(party.players[1])
  const partnerTurn = playing && (id === 'duet' || id === 'forge')
  const yourTurn = partnerTurn && player.ready
  const theirTurn = partnerTurn && shared() && party.players[1].ready
  $('action').disabled = !canAct && !alternating
  $('alt').disabled = (echo || control === 'choice') && !canAct
  if (id === 'relay') {
    const label = player.carry ? 'Drop' : 'Load'
    if ($('action').firstElementChild.textContent !== label) $('action').firstElementChild.textContent = label
  }
  const indicated = activeSide ? player.next : yourTurn ? (id === 'duet' ? 0 : player.part) : -1
  $('action').classList.toggle('next', indicated === 0)
  $('alt').classList.toggle('next', indicated === 1)
  if (shared()) {
    $('keys1').classList.toggle('next', yourTurn)
    $('keys2').classList.toggle('next', theirTurn)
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
  writeText('cue', cue)
  const coast = id === 'boost' && !shared() && (player.warning || player.stun)
  $('cue').classList.toggle('stop', id === 'signals' && !green || !!coast)
  $('cue').classList.toggle('wait', alternating && !activeSide && !secondSide || partnerTurn && !yourTurn && !theirTurn)
  show('path', !party.practice && !cue)
}

function teamScore() {
  const total = party.players.reduce((sum, p) => sum + p.score, 0)
  const lit = party.lit[party.round]
  if (lit && !party.practice) return '★ +2 fuel!'
  if (lit && total < party.targets[party.round]) return '★ Team target met'
  return (lit ? '★ ' : '') + 'Team · ' + total + '/' + party.targets[party.round] + ' ' + games[party.round].unit
}

function paint() {
  if (phase !== party.phase) changePhase()
  const left = Math.ceil(party.remaining)
  const moving = phase === 'board' && (['move','land'].includes(party.board.stage) || party.board.rolled && party.board.stage === 'roll')
  const label = moving ? 'Go!' : phase === 'ready' ? '14s' : left + 's'
  if ($('clock').textContent !== label) $('clock').textContent = label
  if (phase === 'board') boardHUD()
  if (phase === 'ready') writeText('count', String(left))
  if (phase === 'ready' || phase === 'play') {
    writeText('team', teamScore())
  }
  const player = party.players[seat]
  sound(player)
  if (phase === 'ready' || phase === 'play') guide(player)
  for (let i = 0; i < party.players.length; i++) {
    const score = $('scores').children[i].firstElementChild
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
      if (party.phase !== 'play') pending[i].length = 0
      if (pending[i].length) inputs[i][pending[i].shift()] = true
    }
    const turn = challengeTurn()
    stepParty(party, inputs, tick)
    // The remaining taps in every queue were pressed before this tick.
    if (turn !== challengeTurn()) {
      for (const queue of pending) queue.length = 0
    }
    for (const input of inputs) {
      input.action = input.alt = false
      input.choice = -1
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

function move(x, z, index = seat) {
  if (!active()) return
  const local = inputs[index]
  const scale = Math.max(1, Math.hypot(x, z))
  const nextX = Math.round(x / scale * 100) / 100
  const nextZ = Math.round(z / scale * 100) / 100
  if (local.x === nextX && local.z === nextZ) return
  local.x = nextX
  local.z = nextZ
  if (seat) room.send({ type: 'input', ...local })
}

function press(key, choice = -1, index = seat) {
  if (!active()) return
  // An early Build tap must not count if the part arrives while it is in flight.
  if (party.phase === 'play' && party.id === 'forge' && !party.players[index].ready) return
  const local = inputs[index]
  // Preserve the order of short taps arriving together between host ticks.
  if (!seat && party.phase === 'play' && key !== 'choice') {
    if (pending[index].length < 5) pending[index].push(key)
    return
  }
  local[key] = key === 'choice' ? choice : true
  if (seat) {
    room.send({ type: 'input', ...local, turn: challengeTurn() })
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
