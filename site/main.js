import { createParty, createPractice, replayPractice, stepParty, jumpCue, readyPilot } from './game.js'
import { beatOpen } from './events.js'
import { drawWorld, groundPoint } from './world.js'
import { actionLabel, bindings, craterGame, craterTap, createControls, motionHint, newFork, orchardGame, fairGame,
  padCode, pilotGame, prompt, requiresNeutral, sharedPrompt } from './input.js'
import { mountPractice, practiceJobs } from './practice.js'
import { mountBrief } from './briefing.js'
import { openRoom } from './net.js'
import { games } from './catalog.js'
import { random } from './random.js'
import { challengeCue, hasJobs, jobIndex, role } from './challenges/index.js'
import { saveShot } from './challenges/rescue.js'
import { uncoupleNow } from './challenges/racing.js'
import { canWind, throwNow } from './challenges/showdown.js'
import { trimOpen, valveOpen } from './challenges/squads.js'
import { nextGap } from './challenges/finals.js'
import { createTiming, usesTiming } from './challenges/timing.js'
import { createPrediction, postmarkView, usesPrediction } from './challenges/predict.js'
import { pulses } from './challenges/motion.js'
import { mountBoard, results, stakes } from './board-ui.js'
import { jobLabel, pilotResult, roundDetail, roundTitle, teamLabel } from './round-results.js'

const $ = id => document.getElementById(id)
const canvas = $('stage')
const compactPrompts = matchMedia('(max-width: 559px)')
const neutral = () => ({ x: 0, z: 0, action: false, alt: false, choice: -1 })
const axis = n => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0

const pilots = ['Cat', 'Rabbit', 'Fox', 'Bear', 'Frog', 'Panda', 'Wolf', 'Koala']
const circuit = mountBoard(pilots, index => press('alt', -1, index))
const briefing = mountBrief(pilots, confirmReady)
const stations = [...document.querySelectorAll('.station')]
let room, party, seat, inputs, pending, humans
let last, elapsed, sinceSync, phase
let shownLeg, shownRound, sentReady
const sameGame = () => shownLeg === party.leg && shownRound === party.round
const rematch = new Set()
const shared = () => !!party && !room && humans === 2
const localSeats = () => shared() ? [0, 1] : [seat]
const timing = createTiming()
const prediction = createPrediction(timing)
let displayed, receivedAt
const pressedUntil = []

function resetTiming() {
  pressedUntil.length = 0
  timing.reset()
  prediction.reset()
  displayed = null
  receivedAt = undefined
}

function forward(index, packet) {
  if (!packet) return
  // Echo the local press on the pilot's tile. Only the host can confirm a hit.
  if (packet.action && requiresNeutral(games[party.round])) pressedUntil[index] = performance.now() + 180
  prediction.record(index, packet)
  if (seat) room.send(packet)
  else timing.receive(party, index, packet)
}
const tick = 1 / 60
const active = () => party && party.phase !== 'final'
export const getParty = () => structuredClone(party)

const squad = new Set(['snail', 'ember', 'lung', 'copper'])
const freshSteer = new Set(['luggage', 'snail', 'ember', 'copper'])
const singlePress = new Set(['luggage', 'crackle', 'molt', 'springtail', ...squad])
let submitted, presented, fin

// A tap belongs to the question, heat or shot that was on screen when pressed.
function challengeTurn(index) {
  if (party.phase !== 'play') return
  const e = party.event, p = party.players[index]
  if (squad.has(party.id)) {
    const team = e.teams[p.crew]
    return [party.id, team.wave, team.phase, role(party, index)].join(':')
  }
  if (party.id === 'choir') return 'choir:' + p.attempt
  if (party.id === 'dewdrop') return ['dewdrop', p.trip, p.diving, p.used.length].join(':')
  if (party.id === 'lodestone') return 'lodestone:' + p.turn
  if (party.id === 'springtail') return 'springtail:' + p.launch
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

// Clock the local cue after its first draw. Network receipt alone doesn't
// raise the fin. A pre-cue press stays a false start even if delivered late.
function recordPresentation() {
  if (usesTiming(party) && !document.hidden) {
    const now = performance.now()
    for (const i of localSeats()) forward(i, timing.present(party, i, inputs[i], now, receivedAt))
  }
  if (party.phase === 'play' && singlePress.has(party.id)) {
    for (const i of shared() ? [0, 1] : [seat]) {
      const team = party.event.teams?.[party.players[i].crew]
      presented[i] = { turn: challengeTurn(i), phase: party.event.phase, age: team?.age }
    }
  }
  const token = party.phase === 'play' && party.id === 'crackle' && party.event.phase === 'live' && party.event.token
  if (!token) fin = null
  else if (token !== fin?.token && !document.hidden) {
    fin = { token, at: performance.now() }
    crackleSound()
  }
}

function pressTiming(index, packet) {
  if (party.id === 'snail' || party.id === 'lung') {
    return { observedAge: packet ? packet.observedAge ?? null : presented[index].age }
  }
  if (party.id === 'molt') return { preview: packet ? packet.preview === true : presented[index].phase === 'preview' }
  if (party.id !== 'crackle') return
  if (packet) return { token: packet.token, response: packet.response }
  return fin && fin.token === party.event.token
    ? { token: fin.token, response: (performance.now() - fin.at) / 1000 }
    : { token: null, response: null }
}

// Starting a new role or returning to the center of the reef requires a
// fresh direction, even with a held stick or delayed movement packet.
const resetWave = () => party.phase === 'play' && (party.id === 'burrow' || party.id === 'molt') ? party.event.wave : null
function resetSteering(previousWave) {
  if (resetWave() == null || previousWave === resetWave()) return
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
  state: () => party, shared, move, press, back, confirmReady, onDevice: hints,
  point(x, y) {
    const target = groundPoint(canvas, x, y)
    if (!target) return
    // Bark Echo's three fixed tubes sit at −2.5, 0 and +2.5. Aim at the
    // nearest tube so reaching a side never sends the skiff back to center.
    if (party.id === 'barkecho') return { x: Math.abs(target.x) > 1.25 ? Math.sign(target.x) : 0, z: 0 }
    // The fitted view measures Spritz from the hub and Caliper from the
    // selected dish. Inlay and the two crossings follow the local preview.
    const player = displayed?.id === party.id ? displayed.players[seat] : party.players[seat]
    const dx = target.x - player.x, dz = pilotGame(games[party.round], party, seat).horizontal ? 0 : target.z - player.z
    // Loomhouse projects the cursor relative to the current shuttle.
    // Stay on the nearest slot, including a tie at the seam between slots.
    if (party.id === 'clasp' || party.id === 'pleat') {
      const pitch = party.id === 'clasp' ? 1.49 : 1.71
      const next = player.slot + Math.sign(dx)
      if (Math.abs(dx) <= pitch / 2 + 1e-8 || next < 0 || next >= player.stacks.length) return { x: 0, z: 0 }
      return { x: Math.sign(dx), z: 0 }
    }
    if (Math.hypot(dx, dz) < (squad.has(party.id) ? .8 : .12)) return { x: 0, z: 0 }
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

// Two brief bursts of radio static, triggered on the frame the fin appears.
let crackleBuffer
function crackleSound() {
  if (muted || audio?.state !== 'running') return
  if (!crackleBuffer) {
    const rate = audio.sampleRate, noise = { seed: 17 }
    crackleBuffer = audio.createBuffer(1, Math.ceil(rate * .13), rate)
    const samples = crackleBuffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate
      const age = t < .045 ? t : t - .045
      samples[i] = (random(noise) - .5) * .38 * Math.exp(-age * 60)
    }
  }
  const source = audio.createBufferSource()
  source.buffer = crackleBuffer
  source.connect(audio.destination)
  source.start()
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
  briefing.hide()
  controls.reset()
  resetTiming()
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
  resetTiming()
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
        if (message.state.voyageId !== party.voyageId) return
        const wave = resetWave()
        party = message.state
        receivedAt = performance.now()
        resetSteering(wave)
        if (!active()) paint()
      } else if (!seat && party?.phase === 'brief') {
        // The locked connection owns the seat. A confirmation has no
        // gameplay fields and cannot be carried into a later leg or rematch.
        if (message.type === 'briefReady' && Object.keys(message).length === 4 &&
          message.voyageId === party.voyageId && message.leg === party.leg && message.id === party.id &&
          Number.isInteger(sender) && sender > 0 && sender < party.humans) acceptReady(sender)
      } else if (!seat && active() && message.type === 'input') {
        const remote = inputs[sender]
        if (!sender || !remote) return
        if (usesTiming(party)) return timing.receive(party, sender, message)
        if (message.roundId != null) return
        if (message.decision !== decision(sender)) return
        if (party.phase === 'board') {
          if (party.board.stage === 'roll') {
            if (message.action === true) press('action', -1, sender)
            else if (message.alt === true) press('alt', -1, sender)
          } else if ([0, 1].includes(message.choice)) press('choice', message.choice, sender)
          return
        }
        const current = message.turn === challengeTurn(sender)
        const x = axis(message.x), z = games[party.round].horizontal ? 0 : axis(message.z)
        if (!current && (resetWave() != null || freshSteer.has(party.id)) && (x || z)) return
        steer(sender, x, z)
        // Within the same game, movement and releases survive a late tap.
        if (current) {
          if (message.action === true) press('action', -1, sender, message)
          else if (message.alt === true) press('alt', -1, sender, message)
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
  resetTiming()
  phase = null
  inputs = Array.from({ length: humans }, neutral)
  pending = inputs.map(() => [])
  submitted = []
  presented = []
  fin = null
  rematch.clear()
  party = state ?? createParty(humans === 1, party?.winners, circuit.mode, humans)
  if (room && !seat) party.voyageId = crypto.getRandomValues(new Uint32Array(4)).join('-')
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
  show('swapJobs', false)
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

function confirmReady(index = seat) {
  if (party?.phase !== 'brief' || phase !== 'brief' || !sameGame() || !localSeats().includes(index) || party.readySeats[index]) return
  if (!seat) return acceptReady(index)
  // Wait for the host's acknowledgement before displaying the checkmark.
  if (!sentReady) {
    const { voyageId, leg, id } = party
    sentReady = room.send({ type: 'briefReady', voyageId, leg, id })
  }
}

function acceptReady(index) {
  if (!readyPilot(party, index)) return
  if (party.phase === 'ready') {
    // Time before the last confirmation belongs to the briefing.
    elapsed = 0
    last = performance.now()
  }
  room?.send({ type: 'sync', state: party })
  sinceSync = 0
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

const soloJobs = () => party?.practice && party.humans === 1 && hasJobs(party.id)

$('swapJobs').onclick = () => {
  if (soloJobs() && party.phase === 'final') start(replayPractice(party, true))
}
// A flick on the static results backdrop can swallow the next tap in
// Chromium. Cancel only that drag and let buttons handle native clicks.
$('podium').addEventListener('touchmove', event => {
  if (event.cancelable && event.touches.length === 1 && !event.target.closest('button')) event.preventDefault()
}, { passive: false })
$('again').onclick = () => {
  if (party.practice) return start(replayPractice(party))
  if (!room) return start()
  $('again').disabled = true
  if (seat) room.send({ type: 'again' })
  else requestRematch(0)
}

function podium(final) {
  const { players, round } = party
  const detail = roundDetail(party)
  $('result').textContent = roundTitle(party, pilots, seat, shared())
  show('finish', final)
  show('finishHint', final)
  show('swapJobs', final && soloJobs())
  if (final && ['keyboard','gamepad'].includes(controls.device)) $('again').focus()
  if (party.practice) {
    const ranking = players.map((_,i) => i).sort((a,b) => players[b].score-players[a].score)
    $('totals').replaceChildren(...ranking.map(i => {
      const row = document.createElement('div')
      row.className = 'p' + i + (seat === i ? ' mine' : '')
      const team = teamLabel(party, i)
      row.textContent = [pilots[i], seat === i && 'You', team, pilotResult(party, i)].filter(Boolean).join(' · ')
      const score = document.createElement('b')
      score.textContent = players[i].score + ' pts'
      row.append(score)
      return row
    }))
    $('outcome').textContent = [games[round].title, 'Practice', detail].filter(Boolean).join(' · ')
    const jobs = soloJobs() && practiceJobs[party.id]
    if (jobs) $('swapJobs').title = 'Play as ' + jobs[1 - jobIndex(party)]
    $('next').textContent = (jobs ? jobs[jobIndex(party)] + ' · ' : '') + teamScore()
    return
  }
  const fuel = 'Fuel ' + party.fuel + '/' + party.fuelGoal
  const outcome = party.launch ? 'Lap complete' : 'Reach the rocket'
  $('outcome').textContent = final ? (party.success ? 'Mission complete!' : 'Mission incomplete') + ' · ' + fuel :
    (party.lit[round] ? '+2 fuel' : 'Target missed') + ' · ' + fuel + ' · ' + outcome
  if (detail) {
    const decision = document.createElement('span')
    decision.className = 'roundDecision'
    decision.textContent = detail
    $('outcome').append(decision)
  }
  if (pilotResult(party, seat)) {
    const recap = document.createElement('span')
    recap.className = 'pilotRecap'
    const unit = party.id === 'dewdrop' ? ' base cr' : ' pts'
    for (const i of shared() ? [0, 1] : [seat]) {
      const line = document.createElement('span')
      line.textContent = (shared() ? 'P' + (i + 1) : 'You') + ' · ' + pilotResult(party, i) + ' · ' + players[i].score + unit
      recap.append(line)
    }
    $('outcome').append(recap)
  }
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

let displayedPrompts
function pilotPrompts(view) {
  const game = games[view.round]
  return [pilotGame(game, view, seat), shared() && pilotGame(game, view, 1)]
}

function refreshPrompts(view = party) {
  if (pilotPrompts(view).some((game, i) => game && (game.control !== displayedPrompts[i].control ||
    game.action !== displayedPrompts[i].action || game.job !== displayedPrompts[i].job))) hints(controls.device, view)
}

// Switching devices during a private course must keep the visible pilot's
// verb and lock, even when the last host snapshot is several frames behind.
function promptView() {
  return party?.phase === 'play' && displayed?.phase === 'play' && displayed.id === party.id ? displayed : party
}

function hints(device = controls.device, view = promptView()) {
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
  if (party.phase === 'brief') return briefing.render(party, seat, shared(), device)
  displayedPrompts = pilotPrompts(view)
  const [game, second] = displayedPrompts
  const { control } = game
  const steering = control === 'move' || control === 'steer'
  show('moveHint', steering && !shared())
  show('steer', steering && !shared())
  show('alt', ['alternate', 'echo', 'choice'].includes(control) && !shared())
  show('action', control !== 'steer' && control !== 'watch' && !shared())
  $('controls').dataset.control = control
  const [, primary, alt] = bindings[shared() ? 'keyboard' : device]
  const tap = device === 'touch'
  const alternating = game.control === 'alternate'
  const echo = game.control === 'echo'
  const action = actionLabel(game, view.event, seat)
  const secondary = echo ? 'Moon' : game.secondary
  if (shared()) {
    const p1 = sharedPrompt(game, 0, view.event)
    const p2 = sharedPrompt(second, 1, view.event)
    writeText('keys1', p1)
    writeText('keys2', p2)
    const line = (i, keys) => 'P' + (i + 1) + (game.jobs && party.event ? ' ' + jobLabel(party, i) + ' · ' : ' ') +
      keys.replace('\n', ' / ')
    writeText('introHint', line(0, p1) + '\n' + line(1, p2))
  } else {
    const job = soloJobs() ? practiceJobs[party.id][jobIndex(party)] + ' · ' :
      game.jobs && party.event ? jobLabel(party, seat) + ' · ' : ''
    writeText('introHint', job + prompt(game, device, view.event, seat))
  }
  writeText('moveHint', game.control === 'steer' ? prompt(game, device, view.event, seat) : motionHint(game, device))
  $('action').firstElementChild.textContent = tap && alternating ? 'Right' : action
  $('alt').firstElementChild.textContent = secondary ?? (tap ? 'Left' : game.action)
  $('action').lastElementChild.textContent = tap ? 'Tap' : primary
  $('alt').lastElementChild.textContent = tap ? 'Tap' : alt
  $('roll').lastElementChild.textContent = shared() ? 'Space' : tap ? 'Tap' : device === 'mouse' ? 'Click' : primary
  if (phase === 'board' && party.phase === 'board') boardHUD()
}

function changePhase() {
  const wasBrief = phase === 'brief'
  const skippedCountdown = party.phase === 'play' && (phase !== 'ready' || !sameGame())
  phase = party.phase
  shownLeg = party.leg
  shownRound = party.round
  const reading = phase === 'brief'
  $('party').classList.toggle('briefing', reading)
  if (!reading) briefing.hide()
  sentReady = false
  if (phase !== 'play' || skippedCountdown) {
    $('keys1').classList.remove('cooling')
    $('keys2').classList.remove('cooling')
    // A held direction from the board or last job must not earn a badge.
    // Once centered, pilots can aim during the countdown and keep that aim.
    controls.reset(skippedCountdown || wasBrief || phase === 'ready' && requiresNeutral(games[party.round]))
    if (phase !== 'play') resetTiming()
  }
  previous = null
  if (phase === 'play') sweep(390, 830, .27, 'triangle')
  if (phase === 'break' || phase === 'final') sweep(850, 480, .54, 'triangle')
  const final = phase === 'final'
  const scores = phase === 'break' || final
  show('intro', phase === 'ready')
  show('path', !reading && !party.practice)
  show('clock', !reading && !final && (phase !== 'board' || !!room))
  show('board', phase === 'board')
  if (phase !== 'board') circuit.hide()
  if (phase === 'ready' || skippedCountdown) {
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
  const {title, goal} = games[party.round]
  $('party').classList.toggle('compactRound', requiresNeutral(games[party.round]) && phase !== 'board' && !reading)
  $('party').dataset.game = party.id
  show('duo', shared())
  $('cue').textContent = ''
  $('title').textContent = title
  $('goal').textContent = phase === 'ready' ? readyGoal(goal) : goal
  if (!reading) hints()
  if (!reading) writeText('turn', 'Turn ' + (party.leg + 1) + '/' + party.lineup.length)
  show('brief', phase === 'board')
}

function readyGoal(goal) {
  const solo = party.event?.solo
  if (solo == null || !games[party.round].jobs) return goal
  if (shared() && (solo === 0 || solo === 1)) return {
    silkrun: 'Reach the gate or snare the Courier!',
    draft: 'Sweep sideways or gather seeds before the fan!',
    fanfold: 'Sweep the fold or hop to safe slats!',
    bellows: 'Sweep left to fill, then right to pump!',
    wake: 'Reach the lock or catch the courier!',
    glimmer: 'Trap every scout or keep one free!',
    reefway: 'Sweep all skiffs or get one through!',
    sluice: 'Four goals beat the keeper!'
  }[party.id]
  if (solo === seat) return {
    silkrun: 'Burst past the Guards to the gate!',
    draft: 'Sweep sideways to collect seeds in the fan!',
    fanfold: 'Sweep a fold under every runner!',
    bellows: 'Push the divider right into the crew stop!',
    wake: 'Steer through the gaps to the lock!',
    glimmer: 'Close ahead of the scouts to catch them all!',
    reefway: 'Sweep every skiff before one escapes!',
    sluice: 'Keep the crew under four goals!'
  }[party.id]
  return {
    silkrun: 'Aim ahead and snare the Courier!',
    draft: 'Gather seeds and dodge the fan!',
    fanfold: 'Leave the apron and hop the fold!',
    bellows: 'Push the divider left into the operator stop!',
    wake: 'Vent on the low side to catch the courier!',
    glimmer: 'Keep one scout free to save your crew!',
    reefway: 'Steer into a gap to get one skiff through!',
    sluice: 'Aim, then fire when loaded. Land four!'
  }[party.id]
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
  if (submitted[index] && submitted[index] === challengeTurn(index)) return false
  if (squad.has(party.id)) {
    const t = e.teams[p.crew], duty = role(party, index)
    if (party.id === 'lung') return t.phase === 'seal' && duty !== 'next' && !t[duty]
    if (key !== 'action') return false
    if (duty === 'sail') return t.phase === 'trim' && !t.trim
    if (duty === 'escort') return t.phase === 'cross' && !t.locked
    if (duty === 'feeder') return t.phase === 'pass' && !t.passed
    return duty === 'striker' && t.phase === 'shoot' && t.puck != null && !t.fired
  }
  switch (party.id) {
    case 'choir': return key === 'action' && !p.found && !p.stun
    case 'dewdrop': return key === 'action' && !p.stun
    case 'luggage': return key === 'action' && e.phase === 'play' && !p.locked
    case 'lodestone': return key === 'action' && e.phase === 'play' && !p.out && !p.cooldown && p.partner === -1
    case 'crackle': return key === 'action' && p.claim === -2 && e.phase !== 'reveal'
    case 'molt': return key === 'action' && !p.out && p.anchor === -1 && ['preview', 'latched'].includes(e.phase)
    case 'springtail': return p.queued === -1 && p.finish < 0 && nextGap(e, p) !== undefined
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
    case 'choir': return newFork(p) || p.samples >= 2 && p.near >= 0
    case 'dewdrop': return p.near >= 0
    case 'luggage': return p.aim >= 0
    case 'lodestone': return p.target >= 0
    case 'molt': return e.phase === 'latched' && e.shells[p.near]?.emblem === e.emblem
    case 'crackle': return e.phase === 'live' && !claimExpired()
    case 'snail': return trimOpen(e.teams[p.crew])
    case 'ember': return e.teams[p.crew].plate === e.teams[p.crew].hail
    case 'lung': return valveOpen(e.teams[p.crew], role(party, index))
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

// A guest's second begins on their own screen. A host may still be receiving
// a valid claim after its own button has gone quiet.
function claimExpired() {
  return fin && fin.token === party.event.token && performance.now() - fin.at > 1000
}

// Draw prompts from the same local clock and pose as the playfield. Keep
// early presses available during the wait so they count on every device.
function timedGuide(view) {
  const { id, event: e, players } = view
  const docks = !!games[view.round].jobs
  const crater = craterGame(id)
  const orchard = orchardGame(id)
  const fair = fairGame(id)
  if (docks || crater || orchard || fair) refreshPrompts(view)
  const duel = id === 'whisker'
  const contest = duel || id === 'spritz'
  function available(i) {
    const p = players[i]
    if (e.done || p.out || e.phase === 'transit' || e.phase === 'reveal') return false
    if (crater) return craterTap(view, i)
    if (docks || orchard || fair) return !!displayedPrompts[shared() ? i : 0].action && !p.locked
    if (contest) return !p.locked
    if (id === 'knuckle') return !p.planted && e.time - p.hop * 1.2 < .84
    if (id === 'gondola') return !p.finish && !p.fallen && p.jump == null
    if (id === 'tiller') {
      const team = e.teams[p.crew]
      return !team.finish && p.pump <= team.wave * 84
    }
    if (id === 'warren') return !e.teams[p.crew].breach && !p.cooldown
    return true
  }
  function timely(i) {
    if (!available(i)) return false
    if (duel) return e.phase === 'live'
    const cue = challengeCue(view, i, false)
    if (id === 'pumice') return players[i].ready
    if (id === 'tessera') return players[i].arm >= 0
    if (id === 'sipper') return cue.startsWith('Hide!')
    if (id === 'canopy') return cue === 'Hop now'
    if (fair) return /^(Lift|Set|Feed|Flip|Leap|Strike|Pump|Burst|Snare|Fan)!/.test(cue)
    if (orchard) return /^(Gear up!|Fill\b)|· Ride$/.test(cue)
    if (docks) return /^(Cast!|Tune!|Chip!|Send!|Stamp!|Deflect!|Vent!|Fire!|Free P|Pass P)/.test(cue)
    return ['Plant', 'Jump!', 'Pump!', 'Prune!', 'Spray!'].includes(cue)
  }
  const pilot = players[seat]
  $('action').disabled = !available(seat)
  $('alt').disabled = !duel || !available(seat)
  $('action').classList.toggle('next', timely(seat) && (!duel || e.bend === 0))
  $('alt').classList.toggle('next', duel && timely(seat) && e.bend === 1)
  if (shared()) {
    for (const i of [0, 1]) {
      $('keys' + (i + 1)).classList.toggle('cooling', crater && !!displayedPrompts[i].action && !available(i))
    }
    $('keys1').classList.toggle('next', timely(0))
    $('keys2').classList.toggle('next', timely(1))
  }
  const team = e.teams?.[pilot.crew]
  const spectator = !shared() && (docks || crater || orchard || fair ? displayedPrompts[0].control === 'watch' :
    pilot.out || e.done || pilot.fallen || pilot.caught || pilot.finish || team?.finish || team?.breach)
  $('controls').classList.toggle('spectator', !!spectator)
  let cue
  if (e.phase === 'live' && (pulses[id] || id === 'prismpress' || id === 'sipper')) {
    const status = i => {
      const p = players[i]
      if (pulses[id] && p.locked) return id === 'geode' && shared() ? 'Sent' : 'Locked'
      if (id === 'prismpress' && p.locked && p.seal < 0) return 'Closing'
      if (id === 'sipper' && p.lift > 0 && p.lift < 11) return p.rising ? 'Rising' : 'Hiding'
      // A shared monitor must not disclose a pilot's queued cut or stone.
      return shared() && (id === 'geode' || id === 'scarline') && !p.out ?
        id === 'scarline' ? '← 1 · 3 →' : e.count === 4 ? '← ↑ → ↓' : '← ↑ →' :
        challengeCue(view, i, false)
    }
    cue = shared() ? 'P1 ' + status(0) + ' · P2 ' + status(1) : status(seat)
  } else if (id === 'chorus' && e.phase === 'live') {
    const lift = i => players[i].locked ? 'Lift sent' : 'Lift together'
    cue = shared() ? 'P1 ' + lift(0) + ' · P2 ' + lift(1) : lift(seat)
  } else cue = challengeCue(view, seat, shared())
  if (shared() && compactPrompts.matches) cue = cue.replace(' · P2 ', '\nP2 ')
  writeText('cue', cue)
  const stop = /Warning|Miss|Move in!/.test(cue) || docks && /Seed lost|Stolen|Cracked|Docked|Dodge!/.test(cue) ||
    crater && /Hit|Hide!|Dodge!|Ridge|Edge|Retry|Time up|Out$/.test(cue)
  $('cue').classList.toggle('stop', stop)
  $('cue').classList.toggle('wait', !stop && !!(spectator || ['cold', 'transit', 'warmup'].includes(e.phase) ||
    docks && /Wait|Cooling|Recharge|Aim next|Lift sent/.test(cue) ||
    crater && /Locked|Closing|Glide|Rising|Hiding|Turning/.test(cue)))
  show('path', !party.practice && !cue)
}

function guide(player) {
  const { id, green, it } = party
  if (id === 'choir' || squad.has(id)) refreshPrompts()
  const { control } = displayedPrompts[0]
  const playing = phase === 'play'
  const alternating = control === 'alternate'
  const echo = control === 'echo'
  const expired = id === 'crackle' && claimExpired()
  const canAct = echo ? !party.showing && player.next < party.code.length :
    !player.cooldown && (!player.stun || id === 'gobble' || id === 'springtail') &&
    !player.out && !(id === 'putt' && player.shot) && !expired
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
  const exhaust = timely && id === 'lung' && role(party, seat) === 'out'
  $('action').classList.toggle('next', indicated === 0 || timely && !exhaust)
  $('alt').classList.toggle('next', indicated === 1 || exhaust)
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
    if (expired) cue = cue.replaceAll('Claim!', 'Miss')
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
  $('cue').classList.toggle('stop', id === 'signals' && !green || !!coast || id === 'crackle' && cue === 'Miss')
  const spectator = !shared() && (id === 'lodestone' || id === 'molt') && !!player.out
  $('controls').classList.toggle('spectator', spectator)
  const waiting = control === 'watch' || id === 'crackle' && party.event.phase === 'cold' ||
    id === 'molt' && party.event.phase === 'preview' || spectator
  $('cue').classList.toggle('wait', waiting || alternating && !activeSide && !secondSide || partnerTurn && !yourTurn && !theirTurn)
  show('path', !party.practice && !cue)
}

function teamScore() {
  if (requiresNeutral(games[party.round])) {
    const target = party.targets[party.round], e = party.event
    const team = e.teams?.[party.players[seat].crew]
    if (party.phase === 'final' || party.phase === 'break') {
      const total = party.players.reduce((sum, p) => sum + p.score, 0)
      return 'Crew · ' + total + '/' + target + ' pts' + (total >= target ? ' ★' : '')
    }
    if (!games[party.round].jobs) {
      const goal = 'Crew goal · ' + target + ' ' + games[party.round].unit
      return pulses[party.id] && phase === 'play' ? 'Pass ' + (e.wave + 1) + '/4 · ' + goal : goal
    }
    const jobs = shared() ? 'P1 ' + jobLabel(party, 0) + ' · P2 ' + jobLabel(party, 1) :
      jobLabel(party, seat) + (team ? ' · ' + teamLabel(party, seat) : '')
    const progress = party.id === 'rebound' ? 'Leaks ' + e.teams.map(t => t.leaks).join('–') :
      party.id === 'bore' ? team.chips + '/18' :
      party.id === 'chorus' ? 'Tide ' + (e.wave + 1) + '/5' :
      party.id === 'sluice' ? e.goals + '/4 in' :
      party.id === 'wake' ? 'Gap ' + Math.max(0, e.gap).toFixed(1) : ''
    return jobs + ' · ' + (progress && phase === 'play' ? progress : 'Goal ' + target + ' pts')
  }
  if (usesTiming(party)) {
    const target = 'Team target · ' + party.targets[party.round] + ' pts'
    const team = party.event.teams?.[party.players[seat].crew]
    if (team) return teamLabel(party, seat) + ' · Goal ' + party.targets[party.round] + ' pts'
    if (['gondola', 'vapor', 'inlay', 'caliper'].includes(party.id)) return target
  }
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

// The pilot tiles show progress while a private course is underway.
// Points and fuel remain host-only awards at the end of the course.
function tileValue(s, p) {
  if (s.phase === 'play') {
    if (s.id === 'clasp') return p.cleared + '/2'
    if (s.id === 'tassel') return p.cleared + '/12'
    if (s.id === 'pleat') return p.cleared + '/16'
    if (s.id === 'batik') return p.cleared + '/8'
    if (s.id === 'guyline') return p.height
    if (s.id === 'drumskin') return p.count
    if (s.id === 'postmark') return p.cm == null ? '–' : p.cm + 'cm'
    if (s.id === 'skywhale') return p.pumps
    if (s.id === 'canopy') return p.out ? 'Out' : p.awake ? 'In' : '–'
    if (s.id === 'turncoat') return p.catches
    if (s.id === 'cameo') return p.band || '–'
    if (s.id === 'silkrun') return s.players[s.event.solo] === p ? p.bursts : p.attempt
    if (s.id === 'branchline') return Math.floor(100 * p.distance / s.event.length) + '%'
    if (s.id === 'husk') return Math.floor(p.y) + 'm'
    if (s.id === 'windstitch' || s.id === 'barkecho') return p.junction + '/3'
    if (s.id === 'hatrack') return p.stack
    if (s.id === 'softstop') return p.hit ? 'Hit' : p.mm == null ? '–' : p.mm + 'mm'
    if (s.id === 'porters' || s.id === 'irisrain') return p.out ? 'Out' : p.score || 'In'
    if (s.id === 'fanfold') return p.score || (p.out ? 'Out' : p.active ? 'In' : '–')
    if (s.id === 'corkscrew') return p.turns
    if (s.id === 'bellows') return p.strokes
    if (s.id === 'pumice') return Math.floor(p.distance * 10)
    if (s.id === 'dimple') return (p.face * 2 + p.balls.filter(b => b.seat >= 0).length) + '/4'
    if (s.id === 'prismpress') return p.preview
    if (s.id === 'sipper') return Math.floor(p.exposed / 6)
    if (s.id === 'tessera') return p.fitted + '/4'
    if (s.id === 'capstan') return Math.floor(p.wound * 100 / (6 * Math.PI)) + '%'
    if (s.id === 'scarline' || s.id === 'geode' || s.id === 'drumfoot') {
      return p.out ? 'Out' : p.score || 'In'
    }
    if (s.id === 'chime' || s.id === 'parcelwing') return s.event.teams[p.crew].total
    if (s.id === 'bore') return s.event.teams[p.crew].chips
    if (s.id === 'rebound') return s.event.teams[p.crew].leaks
    if (s.id === 'inlay' || s.id === 'caliper') return p.preview
    if (s.id === 'gondola') return Math.min(4, p.tray) + '/4'
    if (s.id === 'vapor') return Math.min(8, Math.floor(-p.z + 1e-8)) + 'm'
    if (s.id === 'tiller') return Math.floor(s.event.teams[p.crew].distance) + 'm'
    if (s.id === 'warren') {
      // Each set bit represents a different root, including in trios.
      let count = 0
      for (let cuts = s.event.teams[p.crew].cuts; cuts; cuts &= cuts - 1) count++
      return count
    }
  }
  return p.score
}

function paint() {
  // A background tab can miss every draw between two games in the same phase.
  if (phase !== party.phase || !sameGame()) changePhase()
  if (phase === 'brief') return briefing.render(party, seat, shared(), controls.device)
  const timed = usesTiming(party)
  // Keep rival aim, launch, feedback and landing out of the host HUD
  // and scene too. A shared keyboard has two local stations.
  const local = localSeats()
  const view = postmarkView(party, local)
  displayed = timed && !document.hidden ? prediction.view(view, local) : view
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
  if (timed) timedGuide(displayed)
  else if (phase === 'ready' || phase === 'play') guide(player)
  for (let i = 0; !counting && i < party.players.length; i++) {
    const score = $('scores').children[i].firstElementChild
    const p = displayed.players[i]
    const finished = timed && (p.finish || p.helped && displayed.event.teams?.[p.crew]?.finish)
    score.parentElement.classList.toggle('pressed', !!pressedUntil[i] && performance.now() < pressedUntil[i])
    const hollow = fairGame(party.id) ? !!(p.out || p.block) && !p.score :
      orchardGame(party.id) ? !!(p.hit || p.out || p.captured) && !p.score :
      craterGame(party.id) && party.id !== 'bellows' ? !!p.out :
      p.helped === false || !!(timed && (p.caught && !p.helped || p.fallen))
    score.parentElement.classList.toggle('hollow', hollow)
    score.parentElement.classList.toggle('qualified', !!(party.id !== 'tessera' && p.fitted || p.reunited || finished))
    const value = String(tileValue(displayed, p))
    if (score.textContent !== value) score.textContent = value
  }
  resizeCanvas()
  drawWorld(canvas, displayed, seat)
  recordPresentation()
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
    let samples = inputs
    for (let i = 0; i < inputs.length; i++) {
      if (party.phase !== 'play' && !canRoll(i)) pending[i].length = 0
      if (pending[i].length) {
        const { key, value = true, sample } = pending[i].shift()
        if (sample) {
          // A release arriving in the same tick must not alter the aim or
          // timing of this press. Resume the actual held axes next tick.
          if (samples === inputs) samples = inputs.slice()
          samples[i] = { ...inputs[i], ...sample, [key]: value }
        } else inputs[i][key] = value
      }
    }
    const wave = resetWave()
    stepParty(party, timing.drain(party) ?? samples, tick)
    if (timing.sync(party)) {
      // A long frame may cross the onset of a new cue. Time accumulated
      // before we could show or send it cannot spend its response window.
      if (party.event.phase === 'live' && usesPrediction(party.id)) {
        elapsed = 0
        last = performance.now()
      }
      if (room) {
        room.send({ type: 'sync', state: party })
        sinceSync = 0
      }
    }
    resetSteering(wave)
    // Flush before a fresh tap for the next wave can join the old queue.
    for (let i = 0; i < pending.length; i++) {
      const queue = pending[i]
      if (queue.length && queue[0].turn !== challengeTurn(i)) queue.length = 0
    }
    for (const input of inputs) {
      input.action = input.alt = false
      input.released = false
      input.flick = 0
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

// Keep both edges of a flick that fits between simulation ticks. A center
// catch needs the deflection, while a repeated side needs the release.
function steer(index, x, z) {
  const input = inputs[index]
  if (!seat && party.phase === 'play' && freshSteer.has(party.id)) {
    if (!x && !z && (input.x || input.z)) input.released = true
    if (squad.has(party.id) && Math.abs(x) >= .25 && (Math.abs(input.x) < .25 || x * input.x < 0)) {
      input.flick = Math.sign(x)
    }
  }
  input.z = z
  // Once underground, steering becomes a single discrete nudge.
  if (!seat && party.id === 'burrow' && party.phase === 'play' && party.event.dived && party.players[index].drill) {
    const queue = pending[index]
    const direction = value => Math.abs(value) > .2 ? Math.sign(value) : 0
    if (queue.length < 5 && direction(x) !== direction(queue.at(-1)?.value ?? inputs[index].x)) {
      queue.push({ key: 'x', value: x, turn: challengeTurn(index) })
    }
  } else inputs[index].x = x
}

// A guest can receive play while the board is still on screen. Keep
// first-frame input when the pilot actually saw this game's countdown.
function staleLocalInput() {
  return !sameGame() || phase === 'brief' ||
    party.phase === 'play' && phase !== 'ready' && phase !== 'play'
}

function move(x, z, index = seat) {
  if (!active() || staleLocalInput() || party.phase === 'brief') return
  const local = inputs[index]
  if (games[party.round].horizontal || party.id === 'draft' && party.event?.solo === index) z = 0
  const scale = Math.max(1, Math.hypot(x, z))
  const nextX = Math.round(x / scale * 100) / 100
  const nextZ = Math.round(z / scale * 100) / 100
  if (local.x === nextX && local.z === nextZ && !pending[index].length) return
  steer(index, nextX, nextZ)
  if (usesTiming(party)) return forward(index, timing.capture(index, local))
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

function press(key, choice = -1, index = seat, packet) {
  // Returning from a hidden tab can skip every countdown frame. Ignore
  // local gameplay taps until repaint, but keep serving connected pilots.
  if (!active() || staleLocalInput() && localSeats().includes(index)) return
  if (usesTiming(party) && key === 'action') {
    if (craterGame(party.id) && !craterTap(promptView(), index)) return
    if ((orchardGame(party.id) || fairGame(party.id)) && !pilotGame(games[party.round], promptView(), index).action) return
  }
  if (usesTiming(party)) return forward(index, timing.capture(index, inputs[index], key))
  if (party.phase !== 'board' && party.phase !== 'play') return
  if (party.phase === 'play' && games[party.round].control === 'steer') return
  // Check both when the guest presses and when the host receives the tap.
  if (party.phase === 'play' && !attemptOpen(index, key)) return
  const local = inputs[index]
  if (party.phase === 'board') {
    if (key === 'choice') {
      if (local.choice !== -1 || !['drop', 'fork', 'stop', 'vote'].includes(party.board.stage)) return
    } else if (!canRoll(index)) return
  }
  const turn = challengeTurn(index)
  if (turn && singlePress.has(party.id)) {
    if (!packet && presented[index]?.turn !== turn) return
    // The guest can still be waiting for the previous tap's acknowledgement.
    submitted[index] = turn
    if (index === seat && !shared()) {
      $('action').disabled = true
      $('alt').disabled = true
    }
  }
  const report = turn && pressTiming(index, packet)
  // Preserve the order of short taps arriving together between host ticks.
  if (!seat && (party.phase === 'play' || canRoll(index)) && key !== 'choice') {
    const aimed = turn && (freshSteer.has(party.id) || party.id === 'lodestone')
    const sample = aimed ? { x: local.x, z: local.z, released: local.released, flick: local.flick, ...report } : report
    // A pack can contain three six-face Dials, followed by the roll.
    if (pending[index].length < (party.phase === 'play' ? 5 : 19)) pending[index].push({ key, turn, sample })
    return
  }
  local[key] = key === 'choice' ? choice : true
  if (seat) {
    room.send({ type: 'input', decision: decision(index), turn, ...local, ...report })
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
