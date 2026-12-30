import { createParty, stepParty } from './game.js'
import { drawWorld } from './world.js'
import { openRoom } from './net.js'
import { packs } from './catalog.js'

const $ = id => document.getElementById(id)
const canvas = $('stage')
const neutral = () => ({ x: 0, z: 0, action: false, alt: false, choice: -1 })
const axis = n => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0
const held = new Set()
let pack = 0
let games = packs[0].games
const pilots = ['Cat', 'Rabbit', 'Fox', 'Bear']
const routes = [...document.querySelectorAll('[data-choice]')]
let room, party, seat, local, remote, stick
let ready, peerReady, last, elapsed, sinceSync, phase
const tick = 1 / 60
const active = () => party && party.phase !== 'final'
export const getParty = () => structuredClone(party)

function pickMission(index) {
  pack = (index + packs.length) % packs.length
  $('packName').textContent = packs[pack].name + ' mission'
  $('pack').title = packs[pack].games.map(game => game.title).join(' · ')
}
$('previousPack').onclick = () => pickMission(pack - 1)
$('pack').onclick = () => pickMission(pack + 1)
pickMission(0)

let audio, muted = false, previous
function enableSound() {
  if (!window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}
for (const id of ['solo', 'host', 'join']) $(id).addEventListener('click', enableSound)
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
  show('tip', false)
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
      $('status').textContent = 'Share this room code'
      $('code').textContent = code
      show('tip', true)
    },
    onReady() {
      if (!seat) start()
    },
    onMessage(message) {
      if (seat && message.type === 'start') start(message.state)
      else if (seat && active() && message.type === 'sync') {
        party = message.state

        if (!active()) paint()
      } else if (!seat && active() && message.type === 'input') {
        remote.x = axis(message.x)
        remote.z = axis(message.z)
        remote.action ||= message.action === true
        remote.alt ||= message.alt === true
        if ([0, 1, 2].includes(message.choice)) remote.choice = message.choice
      } else if (party && !active() && message.type === 'again') {
        peerReady = true
        if (!seat && ready) start()
        else if (!ready) $('again').textContent = 'Accept rematch'
      }
    },
    onClose: menu
  })
}

$('solo').onclick = () => { seat = 0; start() }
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
  local = neutral()
  remote = neutral()
  ready = peerReady = false
  party = state ?? createParty(!room, party?.winners, pack)
  games = packs[party.pack].games
  routes.forEach((button, i) => { button.lastElementChild.textContent = games[i].title })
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
  $('scores').replaceChildren(...pilots.map((name, i) => {
    const score = document.createElement('div')
    score.className = 'p' + i
    score.classList.toggle('mine', seat === i)
    score.textContent = i === seat ? 'You' : name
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

$('again').onclick = () => {
  if (!room) return start()
  ready = true
  room.send({ type: 'again' })
  if (!seat && peerReady) return start()
  $('again').disabled = true
  $('again').textContent = 'Waiting for rival…'
}

function podium(final) {
  const { players, winners, round } = party
  const tied = winners.length > 1
  const won = winners.includes(seat)
  const message = final ? (won ? 'You’re VIP!' : pilots[winners[0]] + ' is VIP!') :
    (won ? 'You win!' : pilots[winners[0]] + ' wins!')
  $('result').textContent = tied ? (final ? 'Shared VIP!' : 'Round tied!') : message
  const ranking = [0, 1, 2, 3].sort((a, b) => players[b].points - players[a].points)
  $('totals').replaceChildren(...ranking.map(i => {
    const row = document.createElement('div')
    row.className = 'p' + i
    const bonus = players.filter(player => player.score < players[i].score).length
    row.textContent = pilots[i] + (i === seat ? ' · You' : '')
    const points = document.createElement('b')
    points.textContent = (final ? (winners.includes(i) ? '★ VIP   ' : '') : '+' + bonus + '   /   ') + players[i].points + ' pts'
    row.append(points)
    return row
  }))
  const total = party.lit.filter(Boolean).length
  $('beacons').textContent = (final ? 'Mission' : party.lit[round] ? 'Beacon lit!' : 'Beacon missed') + ' · ' + total + '/3 beacons'
  $('next').textContent = final ? 'VIPs wear their badge on the next mission!' : 'Back to the planet…'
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
  show('board', phase === 'board')
  show('controls', phase === 'ready' || phase === 'play')
  show('podium', scores)
  show('exit', !final)
  if (scores) podium(final)
  const {title, goal, action, control} = games[party.round]
  const alternating = control === 'alternate'
  const steering = control === 'move' || control === 'steer'
  show('moveHint', steering)
  show('steer', steering)
  show('alt', alternating)
  show('action', control !== 'steer')
  $('controls').dataset.control = control
  $('cue').textContent = ''
  $('title').textContent = title
  $('goal').textContent = goal
  $('action').firstElementChild.textContent = alternating ? 'Right' : action
  const steps = $('path').children
  const current = phase === 'board' ? -1 : final ? 3 : party.round
  for (let i = 0; i < steps.length; i++) {
    if (i < 3) steps[i].textContent = party.lit[i] ? '★' : party.done[i] ? '–' : i + 1
    steps[i].classList.toggle('here', i === current)
  }
}

function writeText(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value
}

function boardHUD() {
  const { board, lit, done, solo, leg } = party
  const { stage, captain, initiative, votes, target, steps, die } = board
  const choose = stage === 'choose'
  const roll = stage === 'roll'
  const waiting = votes[seat] !== -1
  show('vote', choose)
  show('roll', roll)
  const captainName = captain === seat ? 'You break' : pilots[captain] + ' breaks'
  const progress = lit.filter(Boolean).length + '/3 beacons'
  const rolls = 'Cat ' + initiative[0] + ' · Rabbit ' + initiative[1] + ' · ' + captainName + ' ties'
  writeText('task', choose ? (leg ? 'Choose a route' : 'Pick a drop zone') : games[target].title)
  writeText('brief', choose ? packs[party.pack].name + ' mission · ' + progress :
    'Team goal · ' + party.targets[target] + ' ' + games[target].unit)
  writeText('initiative', choose ? (solo ? 'Choose a game to light a beacon' : waiting ? 'Waiting for the other pilot…' : rolls) :
    roll ? Math.round(3 - steps) + (steps === 2 ? ' step' : ' steps') + ' to the island' : 'Rolled ' + die + '!')
  for (const [i, button] of routes.entries()) {
    button.disabled = done[i]
    button.setAttribute('aria-pressed', votes[seat] === i)
  }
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
  let cue = ''
  if (playing) {
    if (id === 'tag') cue = it === seat ? 'You’re it!' : pilots[it] + ' is it!'
    if (id === 'signals') cue = green ? 'Tap to run!' : 'Stop!'
    if (alternating) cue = (onBeat ? 'Tap ' : 'Next · ') + (player.next ? 'left' : 'right')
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
  const label = phase === 'ready' ? '14s' : left + 's'
  if ($('clock').textContent !== label) $('clock').textContent = label
  if (phase === 'board') boardHUD()
  if (phase === 'ready') writeText('count', String(left))
  if (phase === 'ready' || phase === 'play') {
    const total = party.players.reduce((sum, p) => sum + p.score, 0)
    const lit = party.lit[party.round]
    writeText('team', lit ? '★ Beacon lit!' : 'Team · ' + total + '/' + party.targets[party.round] + ' ' + games[party.round].unit)
  }
  const player = party.players[seat]
  sound(player)
  if (phase === 'ready' || phase === 'play') guide(player)
  for (let i = 0; i < 4; i++) {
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
    stepParty(party, [local, remote], tick)
    local.action = remote.action = false
    local.alt = remote.alt = false
    local.choice = remote.choice = -1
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

function input(action = false, choice = -1, alt = false) {
  if (!active()) return
  const down = (a,b) => Number(held.has(a) || held.has(b))
  const x = stick ? stick.x : down('ArrowRight','KeyD') - down('ArrowLeft','KeyA')
  const z = stick ? stick.z : down('ArrowDown','KeyS') - down('ArrowUp','KeyW')
  const scale = Math.max(1, Math.hypot(x, z))
  local.x = x / scale
  local.z = z / scale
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

for (const [i, button] of routes.entries()) button.onclick = () => input(false, i)
$('roll').onclick = () => input(true)

window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  if (event.code === 'Escape') return menu()
  if (party?.phase === 'play' && games[party.round].control === 'alternate' && event.code === 'Enter') {
    event.preventDefault()
    if (!event.repeat) input(false, -1, true)
    return
  }
  if (party?.phase === 'board' && party.board.stage === 'choose' && /^[123]$/.test(event.key)) {
    if (!event.repeat) input(false, Number(event.key) - 1)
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
