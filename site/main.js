import { createParty, stepParty } from './game.js'
import { drawWorld } from './world.js'
import { openRoom } from './net.js'
import { games } from './catalog.js'
import { nodes } from './planet.js'

const $ = id => document.getElementById(id)
const canvas = $('stage')
const neutral = () => ({ x: 0, z: 0, action: false, alt: false, choice: -1 })
const axis = n => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0
const held = new Set()

const pilots = ['Cat', 'Rabbit', 'Fox', 'Bear', 'Frog', 'Panda', 'Wolf', 'Koala']
const stations = [...document.querySelectorAll('.station')]
let room, party, seat, inputs, stick, humans
let last, elapsed, sinceSync, phase
const rematch = new Set()
const shared = () => !room && humans === 2
const tick = 1 / 60
const active = () => party && party.phase !== 'final'
export const getParty = () => structuredClone(party)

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
  room?.close()
  room = party = null
  document.activeElement.blur()
  show('menu', true)
  show('party', false)
  show('online', false)
  show('choices', true)
  $('error').textContent = error
  show('error', !!error)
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
  }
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
      } else $('start').disabled = count < 2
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
        remote.action ||= message.action === true
        remote.alt ||= message.alt === true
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
$('start').onclick = () => { if (room.lock()) start() }
$('host').onclick = () => connect()
$('join').onclick = () => online(true)
for (const id of ['back', 'exit', 'home']) $(id).onclick = () => menu()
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
  held.clear()
  stick = phase = null
  inputs = Array.from({ length: humans }, neutral)
  rematch.clear()
  party = state ?? createParty(humans === 1, party?.winners, 0, humans)
  party.local = shared()
  $('pilot1').className = 'station p' + seat
  $('board').classList.toggle('shared', shared())
  show('pilot2', shared())
  elapsed = sinceSync = 0
  show('menu', false)
  show('party', true)
  show('stick', false)
  resizeCanvas()
  if (!canvas.getContext('webgl2', { antialias: true, alpha: false })) {
    return menu('This game needs WebGL 2. Enable hardware acceleration or try another browser.')
  }
  $('again').disabled = false
  $('again').textContent = room ? 'Rematch' : 'Play again'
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
  if (!room) return start()
  $('again').disabled = true
  if (seat) room.send({ type: 'again' })
  else requestRematch(0)
}

function podium(final) {
  const { players, winners, round } = party
  const tied = winners.length > 1
  const won = !shared() && winners.includes(seat)
  const message = final ? (won ? 'You’re VIP!' : pilots[winners[0]] + ' is VIP!') :
    (won ? 'You win!' : pilots[winners[0]] + ' wins!')
  $('result').textContent = tied ? (final ? 'Shared VIP!' : 'Round tied!') : message
  const ranking = players.map((_, i) => i).sort((a, b) => players[b].points - players[a].points)
  $('totals').style.setProperty('--rows', Math.ceil(players.length / 2))
  $('totals').replaceChildren(...ranking.map(i => {
    const row = document.createElement('div')
    row.className = 'p' + i
    row.classList.toggle('mine', seat === i && !shared())
    const bonus = players.filter(player => player.score < players[i].score).length
    row.textContent = pilots[i] + (shared() && i < 2 ? ' · P' + (i + 1) : i === seat && !shared() ? ' · You' : '')
    const points = document.createElement('b')
    points.textContent = (final ? (winners.includes(i) ? '★ VIP   ' : '') : '+' + bonus + '   /   ') + players[i].points + ' pts'
    row.append(points)
    return row
  }))
  const fuel = 'Fuel ' + party.fuel + '/' + party.fuelGoal
  const outcome = party.launch ? 'Lap complete' : 'Reach the rocket'
  $('outcome').textContent = final ? (party.success ? 'Mission complete!' : 'Mission incomplete') + ' · ' + fuel :
    (party.lit[round] ? '+2 fuel' : 'Target missed') + ' · ' + fuel + ' · ' + outcome
  $('next').textContent = final ? (party.launch ? 'VIPs wear a badge on the next voyage!' : 'No pilot reached the rocket.') :
    players[seat].bonus && !shared() ? 'You earned +1 on your next roll!' :
    players.some(p => p.bonus) ? 'Round winners earn +1 on their next roll!' : 'Back to the board…'
  show('finish', final)
}

function changePhase() {
  phase = party.phase
  previous = null
  if (phase === 'play') sweep(390, 830, .27, 'triangle')
  if (phase === 'break' || phase === 'final') sweep(850, 480, .54, 'triangle')
  const final = phase === 'final'
  const scores = phase === 'break' || final
  show('intro', phase === 'ready')
  show('path', true)
  show('clock', phase !== 'board' || !!room)
  show('board', phase === 'board')
  show('controls', phase === 'ready' || phase === 'play')
  show('podium', scores)
  show('exit', !final)
  if (scores) podium(final)
  const {title, goal, action, control} = games[party.round]
  const alternating = control === 'alternate'
  const steering = control === 'move' || control === 'steer'
  show('duo', shared())
  show('moveHint', steering && !shared())
  show('steer', steering && !shared())
  show('alt', alternating && !shared())
  show('action', control !== 'steer' && !shared())
  if (shared()) {
    $('keys1').textContent = [steering && 'WASD', action && 'Space'].filter(Boolean).join(' · ')
    $('keys2').textContent = [steering && 'Arrows', action && 'Enter'].filter(Boolean).join(' · ')
  }
  $('controls').dataset.control = control
  $('cue').textContent = ''
  $('title').textContent = title
  $('goal').textContent = goal
  $('action').firstElementChild.textContent = alternating ? 'Right' : action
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
  writeText('task', title[board.stage])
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
  const { id, beat, green, it, remaining } = party
  const { control } = games[party.round]
  const playing = phase === 'play'
  const alternating = control === 'alternate'
  const onBeat = id !== 'dance' || ((beat < .24 || beat > .76) && player.lastBeat !== Math.round((14 - remaining) * 1.5))
  const canAct = !player.cooldown && !player.stun && !player.out
  const activeSide = playing && alternating && onBeat && canAct
  $('action').disabled = !canAct && !alternating
  $('action').classList.toggle('next', activeSide && player.next === 0)
  $('alt').classList.toggle('next', activeSide && player.next === 1)
  if (shared() && alternating) {
    writeText('keys1', player.next ? 'Tap F' : 'Tap Space')
    writeText('keys2', party.players[1].next ? 'Tap Shift' : 'Tap Enter')
  }
  let cue = ''
  if (playing) {
    if (id === 'tag') cue = it === seat && !shared() ? 'You’re it!' : pilots[it] + ' is it!'
    if (id === 'signals') cue = green ? 'Tap to run!' : 'Stop!'
    if (alternating) cue = shared() ? (id !== 'dance' || beat < .24 || beat > .76 ? 'Tap!' : 'Wait…') :
      (onBeat ? 'Tap ' : 'Next · ') + (player.next ? 'left' : 'right')
    if (id === 'runner' && party.hurdle >= -.8 && party.hurdle < 1.4) cue = 'Jump!'
  }
  writeText('cue', cue)
  $('cue').classList.toggle('stop', id === 'signals' && !green)
  $('cue').classList.toggle('wait', !onBeat)
  show('path', !cue)
}

function paint() {
  resizeCanvas()
  drawWorld(canvas, party, seat)
  if (phase !== party.phase) changePhase()
  const left = Math.ceil(party.remaining)
  const moving = phase === 'board' && (['move','land'].includes(party.board.stage) || party.board.rolled && party.board.stage === 'roll')
  const label = moving ? 'Go!' : phase === 'ready' ? '14s' : left + 's'
  if ($('clock').textContent !== label) $('clock').textContent = label
  if (phase === 'board') boardHUD()
  if (phase === 'ready') writeText('count', String(left))
  if (phase === 'ready' || phase === 'play') {
    const total = party.players.reduce((sum, p) => sum + p.score, 0)
    const lit = party.lit[party.round]
    writeText('team', lit ? '★ +2 fuel!' : 'Team · ' + total + '/' + party.targets[party.round] + ' ' + games[party.round].unit)
  }
  const player = party.players[seat]
  sound(player)
  if (phase === 'ready' || phase === 'play') guide(player)
  for (let i = 0; i < party.players.length; i++) {
    const score = $('scores').children[i].firstElementChild
    const value = String(party.players[i].score)
    if (score.textContent !== value) score.textContent = value
  }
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
    stepParty(party, inputs, tick)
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

function frame() {
  requestAnimationFrame(frame)
  if (active()) {
    update()
    paint()
  }
}
requestAnimationFrame(frame)
setInterval(() => { if (document.hidden && room) update() }, 100)
window.addEventListener('resize', () => { if (party) paint() })

function axes(input, arrows, letters, thumb) {
  const down = (a, b) => Number((arrows && held.has(a)) || (letters && held.has(b)))
  const x = thumb ? thumb.x : down('ArrowRight','KeyD') - down('ArrowLeft','KeyA')
  const z = thumb ? thumb.z : down('ArrowDown','KeyS') - down('ArrowUp','KeyW')
  const scale = Math.max(1, Math.hypot(x, z))
  input.x = x / scale
  input.z = z / scale
}

function input(action = false, choice = -1, alt = false, index = seat) {
  if (!active()) return
  const local = inputs[index]
  axes(inputs[seat], !shared(), true, stick)
  if (shared()) axes(inputs[1], true, false)
  local.action ||= action
  local.alt ||= alt
  if (choice !== -1) local.choice = choice
  if (seat) {
    room.send({ type: 'input', ...local })
    local.action = false
    local.alt = false
    local.choice = -1
  }
}

$('steer').onpointerdown = event => {
  if (stick || !active()) return
  event.preventDefault()
  $('steer').setPointerCapture(event.pointerId)
  stick = { id: event.pointerId, left: event.clientX, top: event.clientY, x: 0, z: 0 }
  $('stick').style.left = stick.left + 'px'
  $('stick').style.top = stick.top + 'px'
  $('stick').firstElementChild.style.transform = ''
  show('stick', true)
}

$('steer').onpointermove = event => {
  if (event.pointerId !== stick?.id) return
  const dx = event.clientX - stick.left, dz = event.clientY - stick.top
  const distance = Math.hypot(dx, dz)
  const scale = Math.max(34, distance)
  stick.x = distance > 5 ? dx / scale : 0
  stick.z = distance > 5 ? dz / scale : 0
  $('stick').firstElementChild.style.transform = 'translate(' + stick.x * 34 + 'px,' + stick.z * 34 + 'px)'
  input()
}

function resetStick() {
  stick = null
  show('stick', false)
  input()
}
$('steer').onlostpointercapture = resetStick
for (const button of [$('action'), $('alt')]) {
  const primary = button.id === 'action'
  const press = () => input(primary, -1, !primary)
  button.onpointerdown = event => {
    event.preventDefault()
    if (!button.disabled) press()
  }
  button.onclick = event => { if (!event.detail) press() }
}

for (const [slot, station] of stations.entries()) {
  const buttons = station.querySelectorAll('.routes button')
  buttons.forEach((button, i) => {
    button.onclick = () => input(false, i, false, slot || seat)
  })
  station.querySelector('.gold').onclick = () => input(true, -1, false, slot || seat)
}
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  if (event.code === 'Escape') return menu()
  if (party?.phase === 'board' && ['drop', 'fork'].includes(party.board.stage)) {
    const key = event.code === 'KeyA' ? 1 : event.code === 'KeyB' ? 2 : Number(event.key)
    if (!event.repeat && (key === 1 || key === 2)) input(false, key - 1)
    if (shared() && !event.repeat && (key === 8 || key === 9)) input(false, key - 8, false, 1)
    return
  }
  if (active() && shared() && ['KeyF', 'Enter', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
    event.preventDefault()
    const primary = event.code === 'Enter'
    if (!event.repeat) input(primary, -1, !primary, event.code === 'KeyF' ? 0 : 1)
    return
  }
  if (party?.phase === 'play' && games[party.round].control === 'alternate' && event.code === 'Enter') {
    event.preventDefault()
    if (!event.repeat) input(false, -1, true)
    return
  }

  if (!active() || !/^(Space|Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(event.code)) return
  event.preventDefault()
  if (event.repeat) return
  held.add(event.code)
  input(event.code === 'Space')
})
window.addEventListener('keyup', event => {
  if (held.delete(event.code)) input()
})
window.addEventListener('blur', () => {
  held.clear()
  resetStick()
})
