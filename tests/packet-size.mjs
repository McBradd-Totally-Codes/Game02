import { readyCrew } from './ready-crew.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { games } from '../site/catalog.js'
import { createParty, stepParty } from '../site/game.js'
import { createTiming } from '../site/challenges/timing.js'
import { crater, docks, join, orchard, fair } from './private-votes.mjs'

// Exercise the shipped PeerJS JSON serializer without a signaling server.
// Stop at the bytes handed to the RTCDataChannel buffer.
const window = {}
runInNewContext(readFileSync(new URL('../site/vendor/peerjs.min.js', import.meta.url), 'utf8'),
  { window, setTimeout() {}, TextEncoder, TextDecoder })
const peer = new window.Peer('offline')
const limit = window.peerjs.util.chunkedMTU
const peaks = Object.fromEntries(['hem', 'suds', ...docks, ...crater, ...orchard, ...fair].map(id => [id, 0]))
const codec = {
  encoder: new TextEncoder(), stringify: JSON.stringify,
  emitError(type, message) { assert.fail(message) },
  _bufferedSend(bytes) { this.bytes = bytes }
}
const decoder = new TextDecoder()
function transfer(message) {
  codec.bytes = null
  peer._serializers.json.prototype._send.call(codec, message)
  const size = codec.bytes.byteLength
  assert.ok(size < limit, 'Oversized PeerJS JSON message for ' + message.state?.id + ': ' + size)
  if (message.state) {
    const { id } = message.state
    peaks[id] = Math.max(peaks[id], size)
  }
  return JSON.parse(decoder.decode(codec.bytes))
}

function exercise(room, id) {
  const s = createParty(false, [], 'orbit', 8)
  s.voyageId = Array(4).fill(0xffffffff).join('-')
  s.seed = 7
  s.id = id
  s.round = games.findIndex(g => g.id === id)
  s.lineup = [s.round, ...s.lineup.filter(r => r !== s.round)]
  room.sync(s, 'start')
  const choices = s.players.map((_, i) => ({ choice: i % 2, action: true }))
  for (let t = 0; s.phase !== 'play'; t++) {
    assert.ok(t < 1500)
    stepParty(s, choices, 1 / 60)
    if (s.phase === 'brief') {
      room.sync(s)
      readyCrew(s)
      room.sync(s)
    }
  }
  assert.equal(s.id, id)
  const timing = createTiming()
  const timed = docks.includes(id) || crater.includes(id) || orchard.includes(id) || fair.includes(id)
  if (crater.includes(id) || orchard.includes(id) || fair.includes(id)) {
    // Late voyage snapshots can carry three items and accumulated stats.
    for (const pilot of s.players) Object.assign(pilot, {
      gear: ['magnet', 'guard', 'snare'], credits: 123, points: 456, miles: 372
    })
  }
  if (timed) {
    assert.ok(timing.sync(s, 0))
    room.sync(s)
  }
  let longest = 0
  for (let tick = 0; tick < 840; tick++) {
    // Keep all needles between their stops and all eight skaters moving.
    const moves = s.players.map((_, i) => {
      const angle = tick * .063 + i * .2
      const axis = n => Math.round(n * 100) / 100
      if (id === 'suds') return { x: axis(Math.sin(angle)), z: axis(Math.cos(angle)) }
      if (id === 'chorus') return { action: tick % 168 === s.event.shoal[2].tick }
      if (timed) return {
        x: axis(Math.sin(angle)), z: games[s.round].horizontal ? 0 : axis(Math.cos(angle)),
        action: tick % 24 === i * 2
      }
      const speed = (18 + i) / 100
      return { x: tick < 160 ? -.28 : Math.floor((tick - 160) / 36) % 2 ? -speed : speed }
    })
    stepParty(s, moves, 1 / 60)
    if (timed) timing.sync(s, (tick + 1) * 1000 / 60)
    // Sweep every tick, including reveal and standings. The room fixture
    // verifies that broadcasting never mutates the authoritative state.
    room.sync(s).forEach((guest, j) => {
      if (timed) {
        assert.equal(guest.event.tick, tick + 1)
        assert.equal(guest.event.roundId, s.event.roundId)
        assert.ok(!('private' in guest.event))
      }
      guest.players.forEach((p, i) => {
        const host = s.players[i]
        assert.equal(p.score, host.score)
        if (id === 'hem') {
          assert.deepEqual(p.seam, i === j + 1 ? host.seam : [])
          longest = Math.max(longest, p.seam.length)
        } else if (id === 'suds') {
          assert.equal(p.trail.length, host.trail.length)
          longest = Math.max(longest, p.trail.length)
          p.trail.forEach(([x, z, time], k) => {
            const [a, b, t] = host.trail[k]
            assert.equal(time, t)
            assert.ok(Math.hypot(x - a, z - b) < .0000071)
          })
        }
      })
    })
  }
  assert.equal(s.phase, 'break')
  if (id === 'hem' || id === 'suds') assert.equal(longest, id === 'hem' ? 60 : 17)
  if (id === 'chorus') assert.ok(s.players.every(p => p.score === 25))
  assert.ok(peaks[id] > 0)
}

const room = await join(8, transfer)
try {
  const cases = process.argv.includes('--fair') ? fair : Object.keys(peaks)
  for (const id of cases) exercise(room, id)
} finally {
  room.close()
}
console.log('Eight-player PeerJS payload peaks in bytes', Object.fromEntries(Object.entries(peaks).filter(([, size]) => size)), 'limit (exclusive)', limit)
