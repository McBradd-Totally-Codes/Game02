import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { setImmediate as flush } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { games } from '../site/catalog.js'
import { lessonFor, lessonPrompt } from '../site/tutorials.js'
import { createParty, createPractice, readyPilot, stepParty } from '../site/game.js'
import { forecast, standings } from '../site/circuit.js'
import { actionWave, challengeCue, challengeGames, controlsFor, familyFor, role } from '../site/challenges/index.js'
import { spouts } from '../site/challenges/trials.js'
import { maskPostmark } from '../site/challenges/fairground.js'
import { openRoom } from '../site/net.js'

// Only replace the signaling service and transport. Each end runs openRoom,
// including the welcome, roster, lock and input handshakes.
const json = value => JSON.parse(JSON.stringify(value))
let host
globalThis.window = {
  addEventListener() {}, removeEventListener() {},
  Peer: class extends EventEmitter {
    constructor(address) {
      super()
      if (address) {
        this.address = address
        host = this
      }
      queueMicrotask(() => this.emit('open'))
    }
    connect(address, options) {
      assert.equal(address, host.address)
      assert.equal(options.serialization, 'json')
      const a = new EventEmitter(), b = new EventEmitter()
      for (const [wire, remote] of [[a, b], [b, a]]) {
        wire.close = () => { wire.open = false }
        wire.send = data => remote.emit('data', host.transfer(data))
      }
      host.emit('connection', b)
      queueMicrotask(() => {
        a.open = b.open = true
        a.emit('open')
        b.emit('open')
      })
      return a
    }
    destroy() {}
  }
}

export async function join(humans, transfer = json) {
  const roster = [], packets = [], inputs = []
  let code
  const rooms = []
  function connect(i) {
    rooms.push(openRoom({
      code,
      onCode(value) { code = value },
      onRoster(count, seat) { roster[i] = [count, seat] },
      onMessage(data, from) {
        if (i) packets[i] = data
        else inputs[from] = data
      },
      onClose(reason) { assert.match(reason, /host closed/) }
    }))
  }
  connect(0)
  await flush()
  host.transfer = transfer
  assert.equal(host.address, 'game02-party-v20-' + code)
  for (let i = 1; i < humans; i++) connect(i)
  await flush()
  assert.deepEqual(roster, rooms.map((_, i) => [humans, i]))
  assert.ok(rooms[0].lock())

  return {
    close() { rooms.forEach(room => room.close()) },
    submit(moves) {
      for (let seat = 1; seat < humans; seat++) {
        assert.ok(rooms[seat].send({ type: 'input', ...moves[seat] }))
        assert.deepEqual(inputs[seat], { type: 'input', ...moves[seat] })
      }
      return [moves[0], ...inputs.slice(1)]
    },
    sync(state, type = 'sync') {
      const original = structuredClone(state)
      packets.length = 0
      assert.ok(rooms[0].send({ type, state }))
      assert.deepEqual(state, original, 'Broadcast changed the host simulation')
      for (let seat = 1; seat < humans; seat++) {
        assert.equal(packets[seat].type, type)
        const guest = packets[seat].state
        assert.ok(!('seed' in guest))
        if (guest.circuit) assert.ok(!('secret' in guest.circuit))
        assert.ok(guest.players.every(p => !('lapses' in p)))
      }
      return packets.slice(1).map(packet => packet.state)
    }
  }
}

function board(room, humans) {
  for (const mode of ['orbit', 'pairs', 'chart', 'flash']) {
    const state = createParty(false, [], mode, humans)
    room.sync(state, 'start')
    const votes = Array.from({ length: humans }, (_, i) => ({ choice: i % 2 }))
    stepParty(state, room.submit(votes), 1 / 60)
    assert.equal(state.board.stage, 'roll')
    room.sync(state).forEach((guest, i) => {
      const seat = i + 1, node = state.players[seat].node
      assert.deepEqual(guest.board, state.board)
      assert.deepEqual(standings(guest), standings(state))
      assert.deepEqual(forecast(guest, node, 0, 6, seat), forecast(state, node, 0, 6, seat))
    })
  }
}

// The host has already dealt hidden answers (including Echo's code and
// Forge's part). Only public roles and readiness belong in a briefing.
function briefings(room, humans) {
  const only = (data, fields, id) => {
    for (const key of Object.keys(data)) assert.ok(fields.includes(key), id + ' exposed ' + key)
  }
  for (const [round, game] of games.entries()) {
    const state = createParty(false, [], 'orbit', humans)
    state.voyageId = '1-2-3-4'
    state.round = state.lineup[0] = round
    state.board.stage = 'land'
    state.remaining = 0
    stepParty(state, [], 1 / 60)
    assert.equal(state.phase, 'brief')
    assert.equal(state.id, game.id)
    assert.ok(readyPilot(state, humans - 1))
    room.sync(state).forEach((guest, i) => {
      const seat = i + 1
      only(guest, ['id', 'round', 'leg', 'phase', 'voyageId', 'remaining', 'readySeats',
        'humans', 'players', 'event', ...(game.id === 'tag' ? ['it'] : [])], game.id)
      for (const key of ['id', 'round', 'leg', 'phase', 'voyageId', 'remaining', 'readySeats', 'humans']) {
        assert.deepEqual(guest[key], state[key], game.id + ' ' + key)
      }
      only(guest.event, ['sentry', 'sleeper', 'solo', 'gardener', 'carrier', 'phase', 'teams'], game.id)
      for (const team of guest.event.teams ?? []) only(team,
        ['seats', 'owner', 'next', 'phase', 'wave', 'done'], game.id)
      for (const player of guest.players) only(player,
        ['role', 'partner', 'sender', 'drill', 'crew', 'flank', 'slot'], game.id)
      const local = { party: state, seat }, remote = { party: guest, seat }
      assert.deepEqual(lessonFor(game, remote), lessonFor(game, local), game.id + ' seat ' + seat)
      for (const device of ['touch', 'keyboard', 'mouse', 'gamepad']) {
        assert.equal(lessonPrompt(game, device, remote), lessonPrompt(game, device, local), game.id + ' ' + device)
      }
    })
    if (!crater.includes(game.id) && !fair.includes(game.id)) continue
    // The board has already drawn the hidden course. Finishing the lesson
    // early or timing out must reveal the same public countdown.
    const timeout = structuredClone(state)
    const deal = structuredClone(state.event)
    for (let seat = 0; seat < humans - 1; seat++) assert.ok(readyPilot(state, seat))
    stepParty(timeout, [], 30)
    assert.deepEqual(timeout, state)
    for (const dt of [0, 3 - 1 / 60, 1 / 60]) {
      if (dt) stepParty(state, [primary], dt)
      assert.equal(state.phase, dt === 1 / 60 ? 'play' : 'ready')
      assert.deepEqual(state.event, deal)
      room.sync(state).forEach((guest, i) => check(state, guest, i + 1))
    }
  }
}

const brain = ['census', 'decoder']
const puzzles = ['conduit', 'orbitals', 'mirror']
const tactics = ['fault', 'auction', 'spore', 'burrow']
const privateChoices = ['freight', 'gobble']
const revealsByWave = [...brain, ...puzzles, 'bluff', ...tactics, 'freight', 'flutes', 'kernels']
const otherRounds = ['jelly', 'eclipse', 'circus', 'latch', 'suds', 'gobble', 'snore', 'customs', 'shutter']
const objectives = ['choir', 'dewdrop', 'hem', 'luggage', 'lodestone', 'crackle',
  'molt', 'springtail', 'snail', 'ember', 'lung', 'copper']
const weather = ['faultline', 'knuckle', 'gimbal', 'vane', 'inlay', 'caliper',
  'whisker', 'spritz', 'gondola', 'vapor', 'tiller', 'warren']
export const docks = challengeGames.map(g => g.id).filter(id =>
  ['shipyard', 'pursuit', 'lifelines'].includes(familyFor(id)))
assert.equal(docks.length, 12)
export const crater = challengeGames.map(g => g.id).filter(id =>
  ['rimworks', 'prospectors', 'hollows'].includes(familyFor(id)))
assert.equal(crater.length, 12)
export const orchard = challengeGames.map(g => g.id).filter(id =>
  ['runways', 'forage', 'squalls'].includes(familyFor(id)))
assert.equal(orchard.length, 12)
export const fair = challengeGames.map(g => g.id).filter(id =>
  ['loomhouse', 'fairground', 'masque'].includes(familyFor(id)))
assert.equal(fair.length, 12)
const primary = { action: true }, alternate = { alt: true }

function check(state, guest, seat) {
  const { id, event } = state
  const e = guest.event
  assert.ok(!('private' in e) && !('picks' in e), id)
  if (docks.includes(id) || crater.includes(id) || orchard.includes(id) || fair.includes(id)) {
    assert.equal(role(guest, seat), role(state, seat), id)
    assert.deepEqual(controlsFor(guest, seat), controlsFor(state, seat), id)
    assert.equal(actionWave(guest, seat), actionWave(state, seat), id)
  }
  const cue = challengeCue(guest, seat, false)
  const lockedPuzzle = puzzles.includes(id) && event.phase === 'play' && state.players[seat].choice !== -1
  assert.equal(cue, lockedPuzzle ? 'Locked' : challengeCue(state, seat, false), id)
  const expected = json(state)
  delete expected.seed
  if (expected.circuit) delete expected.circuit.secret
  delete expected.event.private
  delete expected.event.picks
  for (const p of expected.players) delete p.lapses
  if (id === 'hem') {
    expected.players.forEach((p, i) => { if (i !== seat) p.seam = [] })
  }
  if (id === 'suds') {
    const coord = n => Math.round(n * 1e5) / 1e5 || 0
    for (const p of expected.players) p.trail = p.trail.map(([x, z, time]) => [coord(x), coord(z), time])
  }
  if (id === 'postmark' && e.phase !== 'reveal') {
    expected.players = expected.players.map((p, i) => i === seat ? p : maskPostmark(p))
  }
  if (id === 'spritz' && e.phase !== 'reveal') {
    expected.players.forEach((p, i) => { if (i !== seat) p.aim = { x: 0, z: 0 } })
  }
  if (['spritz', 'whisker'].includes(id) && e.phase !== 'reveal') {
    for (const p of [...guest.players, ...(e.rival ? [e.rival] : [])]) {
      assert.deepEqual([p.choice, p.claim, p.tick, p.won], [-1, -2, -1, false], id)
    }
  }
  if (id === 'copper') {
    for (const t of expected.event.teams) {
      if (t.phase === 'shoot' && t.seats[0] !== seat) Object.assign(t, { aim: t.puck, fired: false, shot: null })
    }
  }
  if (id === 'crackle' && e.phase === 'cold') assert.equal(e.token, null)
  if (event.phase === 'play') {
    if (id === 'choir' || id === 'luggage') {
      expected.players.forEach((p, i) => {
        if (seat !== i) Object.assign(p, id === 'choir' ? { fans: [] } : { aim: -1 })
      })
      if (id === 'choir') assert.equal(e.singer, -1)
      else assert.deepEqual(e.cases, [])
    } else if (id === 'nap') {
      assert.ok(state.players.every(p => !p.score && !('lengths' in p)))
      expected.remaining = 12
      expected.event.time = 2
      expected.event.age = 0
      expected.players.forEach((p, i) => { if (i !== seat) p.taps = 0 })
    } else if (brain.includes(id)) {
      for (const key of ['answer', 'count', 'order', 'streak']) delete expected.event[key]
      expected.players.forEach((p, i) => {
        if (i === seat) return
        Object.assign(p, { choice: -1, value: 0, target: -1 })
      })
    } else if (puzzles.includes(id) || privateChoices.includes(id)) {
      if (puzzles.includes(id)) {
        for (const key of ['answer', 'points', 'streak']) delete expected.event[key]
      }
      expected.players.forEach((p, i) => {
        if (privateChoices.includes(id) && seat === i) return
        if (p.choice !== -1) p.choice = -2
      })
    } else if (tactics.includes(id)) {
      assert.ok(e.shown.every(value => value === -1))
      assert.ok(e.awards.every(value => value === 0))
      if (id === 'fault') {
        assert.equal(e.fault, -1)
        expected.players.forEach((p, i) => {
          if (i === seat) return
          expected.event.locked[i] = false
          p.near = -1
        })
      }
    }
  }
  // Public scene geometry, locks, timers, scores and complete reveals must
  // reach every recipient even when some of their choices are concealed.
  assert.deepEqual(guest, expected, id + ' seat ' + seat)
}

// A rival can see the lock, but cannot distinguish a correct response
// from a miss until the judging window closes. Check the serialized copies
// for both the host and a guest competitor, including odd-seat duels.
function contest(room, humans, id) {
  const state = createPractice(id, humans)
  state.local = false
  stepParty(state, [], 3)
  while (!state.event.token && state.phase === 'play') stepParty(state, [], 1 / 60)
  assert.ok(state.event.token, id)
  for (let tick = 0; tick < 30; tick++) stepParty(state, [], 1 / 60)
  for (const actor of [0, humans - 1]) {
    const win = structuredClone(state), miss = structuredClone(state)
    for (const s of [win, miss]) {
      const { bend, crack, token, age, wave } = s.event
      const moves = Array.from({ length: humans }, () => ({}))
      const aim = spouts[crack] ?? {}
      const attempt = id === 'whisker' ? (bend === Number(s === miss) ? primary : alternate) :
        { action: true, history: s === win ? [[0, aim.x, aim.z]] : [] }
      moves[actor] = { ...attempt, token, response: age, wave, observedPhase: 'live' }
      stepParty(s, room.submit(moves), 1 / 60)
      assert.equal(s.players[actor].locked, true)
    }
    for (const phase of ['live', 'transit', 'reveal']) {
      const views = [win, miss].map(s => {
        while (s.event.phase !== phase && s.phase === 'play') stepParty(s, [], 1 / 60)
        assert.equal(s.event.phase, phase)
        const packets = room.sync(s)
        packets.forEach((g, i) => check(s, g, i + 1))
        return packets
      })
      views[0].forEach((g, i) => {
        const other = views[1][i]
        if (phase === 'reveal') {
          assert.equal(g.players[actor].claim, 30)
          assert.equal(other.players[actor].claim, -1)
        } else if (i + 1 !== actor) {
          assert.deepEqual(g, other, id + ' leaked a result during ' + phase)
        }
      })
    }
  }
}

// Until the verdict, even a full set of presses must look identical to
// a missed lift. The local cylinder is drawn from prediction alone.
function hiddenLift(room, humans) {
  const start = createPractice('chorus', humans)
  start.local = false
  stepParty(start, [], 3)
  const { shoal, token, wave } = start.event
  const center = shoal[2].tick
  for (let t = 0; t < center; t++) stepParty(start, [], 1 / 60)
  for (const actor of [0, humans - 1]) {
    const hit = structuredClone(start), miss = structuredClone(start)
    for (const state of [hit, miss]) {
      const moves = Array.from({ length: humans }, (_, seat) =>
        state === miss && seat === actor ? {} : { action: true, token, wave, response: center / 60 })
      stepParty(state, room.submit(moves), 1 / 60)
    }
    assert.equal(hit.event.private.presses[actor], center)
    assert.equal(miss.event.private.presses[actor], null)
    for (const tick of [center + 1, 114, 161, 162, 168]) {
      const [good, bad] = [hit, miss].map(state => {
        for (let t = state.event.tick; t < tick; t++) stepParty(state, [], 1 / 60)
        assert.equal(state.event.tick, tick)
        const guests = room.sync(state)
        guests.forEach((guest, i) => check(state, guest, i + 1))
        return guests
      })
      if (tick < 162) assert.deepEqual(good, bad, 'Lift leaked at tick ' + tick)
      else for (const [i, guest] of good.entries()) {
        assert.ok(guest.event.last.catch > 0)
        assert.equal(guest.event.last.presses[actor], center)
        assert.equal(bad[i].event.last.catch, 0)
        assert.equal(bad[i].event.last.presses[actor], null)
      }
    }
  }
}

// A commitment, even its existence, stays private through the last transit
// step. Compare the complete wire snapshots before and after settlement.
function hiddenPulse(room, humans, id) {
  const start = createPractice(id, humans)
  start.local = false
  stepParty(start, [], 3)
  for (let t = 0; t < 60; t++) stepParty(start, [], 1 / 60)
  for (const actor of id === 'geode' ? [0, humans - 1, null] : [0, humans - 1]) {
    const a = structuredClone(start), b = structuredClone(start), waiting = structuredClone(start)
    if (actor === null) b.event.private.hollow = (a.event.private.hollow + 1) % a.event.count
    for (const s of [a, b]) {
      const { wave, token } = s.event
      const orders = Array.from({ length: humans }, (_, i) => {
        const x = i === actor && s === b ? 1 : -1
        return { action: true, wave, token, history: [[0, x, 0], [60, x, 0]], response: 1 }
      })
      stepParty(s, room.submit(orders), 1 / 60)
    }
    if (actor !== null) {
      assert.notEqual(a.event.private.lanes[actor].lock.aim, b.event.private.lanes[actor].lock.aim)
    }
    for (const tick of [61, 144, 191, 192]) {
      const [first, second, idle] = [a, b, waiting].map(state => {
        for (let t = state.event.tick; t < tick; t++) stepParty(state, [], 1 / 60)
        assert.equal(state.event.tick, tick)
        const guests = room.sync(state)
        guests.forEach((guest, i) => check(state, guest, i + 1))
        return guests
      })
      if (tick === 192) assert.notDeepEqual(first, second, id + ' failed to reveal')
      else {
        assert.deepEqual(first, second, id + ' leaked a choice or core at tick ' + tick)
        assert.deepEqual(first, idle, id + ' leaked commitment status at tick ' + tick)
      }
    }
  }
}

function ownFans(room, humans) {
  const state = createPractice('choir', humans)
  state.local = false
  stepParty(state, [], 3)
  const moves = Array.from({ length: humans }, (_, i) => state.event.forks[i % 3])
  for (let i = 0; i < 70; i++) stepParty(state, moves, 1 / 60)
  stepParty(state, room.submit(moves.map(() => primary)), 1 / 60)
  assert.ok(state.players.slice(0, humans).every(p => p.fans.length === 1))
  room.sync(state).forEach((guest, i) => check(state, guest, i + 1))
}

function hiddenAim(room, humans, id) {
  const state = createPractice(id, humans)
  state.local = false
  stepParty(state, [], 3)
  const copper = id === 'copper'
  const seat = copper ? humans >= 4 ? 2 : 0 : humans > 2 ? 1 : 0
  const before = copper ? 130 : 190
  for (let i = 0; i < before; i++) {
    const orders = []
    if (copper && i < 126) {
      orders[seat] = { x: -1 }
      orders[seat + 1] = { x: -1, action: i === 40 }
    }
    stepParty(state, orders, 1 / 60)
  }
  const a = structuredClone(state), b = structuredClone(state)
  for (const action of [false, true]) {
    for (const s of [a, b]) {
      const orders = Array.from({ length: humans }, () => ({}))
      orders[seat] = { x: s === a ? 1 : -1, action }
      stepParty(s, room.submit(orders), 1 / 60)
    }
    const left = room.sync(a), right = room.sync(b)
    for (let i = 1; i < humans; i++) {
      check(a, left[i - 1], i)
      check(b, right[i - 1], i)
      if (i !== seat) assert.deepEqual(left[i - 1], right[i - 1], id + ' leaked aim to seat ' + i)
    }
  }
  if (copper) {
    const team = s => s.event.teams[s.players[seat].crew]
    assert.ok(team(a).fired && team(b).fired)
    assert.notEqual(team(a).aim, team(b).aim)
  } else {
    assert.notDeepEqual(a.event.private.guesses, b.event.private.guesses)
  }
}

// Compare actual wire payloads for two different secrets. A shift in a
// pilot's facing, a spent ticket or a bot walking to the solution early
// would give the game away even if the raw answers were omitted.
function compareSecrets(room, humans, id) {
  const a = createPractice(id, humans)
  a.local = false
  stepParty(a, [], 3)
  const b = structuredClone(a)
  if (id === 'fault') b.event.private.answer ^= 3
  const drilling = id === 'burrow'
  const end = drilling ? 178 : id === 'fault' ? 30 : 58
  for (let tick = 0; tick < end; tick++) {
    for (const state of [a, b]) {
      const moves = Array.from({ length: humans }, (_, i) => {
        if (drilling) {
          if (tick < 8) return { x: 1 }
          if (tick === 135 && state.players[i].drill) return { x: state === a ? -1 : 1 }
        } else if (id === 'fault') {
          return { x: -1, z: -1, action: tick === 14 && i === 0 && state === a }
        } else if (tick === 5) {
          return i || state === a ? primary : alternate
        }
        return {}
      })
      stepParty(state, room.submit(moves), 1 / 60)
    }
    if (tick % 10 === 0 || tick === end - 1) {
      assert.deepEqual(room.sync(a), room.sync(b), id + ' leaked a secret at tick ' + tick)
    }
  }
  if (privateChoices.includes(id)) assert.notEqual(a.players[0].choice, b.players[0].choice)
  else if (id === 'fault') assert.notEqual(a.event.locked[0], b.event.locked[0])
  else assert.notDeepEqual(a.event.private.picks, b.event.private.picks, id)
  for (const state of [a, b]) {
    // Magma Mouth resolves the pile and goes straight to the next rock.
    const wave = state.event.wave
    while (state.event.wave === wave && state.event.phase === 'play' && state.phase === 'play') stepParty(state, [], 1 / 60)
    if (id === 'gobble') assert.equal(state.event.wave, 1)
    else assert.equal(state.event.phase, 'reveal')
  }
  assert.notDeepEqual(room.sync(a), room.sync(b), id + ' failed to reveal')
}

// Every dark frame must look like lights-out apart from one's own marks.
// Stagger the guests' presses so restoring the wrong seat is observable.
function nap(room, humans) {
  const state = createPractice('nap', humans)
  state.local = false
  const broadcast = type => {
    const guests = room.sync(state, type)
    guests.forEach((guest, i) => check(state, guest, i + 1))
    return guests
  }
  broadcast('start')
  stepParty(state, [], 3)
  let dark
  for (let tick = 1; tick <= 840; tick++) {
    const moves = Array.from({ length: humans }, (_, i) =>
      tick === 300 + i || tick === 600 + i ? primary : {})
    const tap = moves.some(move => move.action)
    stepParty(state, tap ? room.submit(moves) : [], 1 / 60)
    if (!tap && tick % 30) continue
    const guests = broadcast()
    if (state.event.phase !== 'play') continue
    for (const [i, guest] of guests.entries()) guest.players[i + 1].taps = 0
    dark ??= guests
    assert.deepEqual(guests, dark, 'Nap Capsule leaked timing or a rival tap')
  }
  assert.ok(dark)
  assert.equal(state.phase, 'final')
  assert.equal(state.event.phase, 'reveal')
  assert.ok(state.players.slice(0, humans).every(p => p.score === 6 && p.lengths.length === 2))
}

function play(room, humans, id) {
  const state = createPractice(id, humans)
  state.local = false
  const votes = Array.from({ length: humans }, (_, i) => i % 2 ? alternate : primary)
  const broadcast = type => room.sync(state, type).forEach((guest, i) => check(state, guest, i + 1))
  broadcast('start')
  stepParty(state, [], 3)
  const reveals = new Set()
  for (let tick = 0; tick < 840; tick++) {
    const { phase, wave, reveal } = state.event
    const inputs = tick % 30 === 5 ? room.submit(votes) : []
    stepParty(state, inputs, 1 / 60)
    const e = state.event
    if (tick === 5 && [...brain, ...puzzles, ...privateChoices, 'kernels', 'flutes'].includes(id)) {
      const field = id === 'flutes' ? 'stroke' : 'choice'
      const base = id === 'flutes' ? 1 : 0
      assert.deepEqual(state.players.slice(0, humans).map(p => p[field]), votes.map((_, i) => base + i % 2))
    }
    if (id === 'kernels' && e.phase === 'play') assert.equal(e.draw, -1)
    if (tick % 30 === 5 || phase !== e.phase || wave !== e.wave || (id === 'bluff' && reveal !== e.reveal)) broadcast()
    if (e.phase === 'reveal' || id === 'bluff' && e.reveal) reveals.add(e.wave ?? e.round)
  }
  assert.equal(state.phase, 'final')
  if (revealsByWave.includes(id)) assert.ok(reveals.size >= 4, id)
  if (id === 'chorus') assert.equal(reveals.size, 5)
  if (id === 'gobble') assert.equal(state.event.phase, 'end')
  broadcast()
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (let humans = 2; humans <= 8; humans++) {
    const room = await join(humans)
    try {
      board(room, humans)
      briefings(room, humans)
      for (const id of [...revealsByWave, ...otherRounds, ...objectives, ...weather, ...docks, ...crater, ...orchard, ...fair]) play(room, humans, id)
      for (const id of ['whisker', 'spritz']) contest(room, humans, id)
      hiddenLift(room, humans)
      for (const id of ['scarline', 'geode', 'facet']) hiddenPulse(room, humans, id)
      ownFans(room, humans)
      for (const id of ['copper', 'luggage']) hiddenAim(room, humans, id)
      nap(room, humans)
      for (const id of [...tactics, ...privateChoices]) compareSecrets(room, humans, id)
    } finally {
      room.close()
    }
  }
  console.log('Joined rooms, board previews, private briefings, choices, prompts and reveals passed with 2–8 humans')
}
