import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { games } from '../site/catalog.js'
import { createParty, stepParty } from '../site/game.js'
import { join } from './private-votes.mjs'

// Exercise the shipped PeerJS JSON serializer without a signaling server.
// Stop at the bytes handed to the RTCDataChannel buffer.
const window = {}
runInNewContext(readFileSync(new URL('../site/vendor/peerjs.min.js', import.meta.url), 'utf8'),
  { window, setTimeout() {}, TextEncoder, TextDecoder })
const peer = new window.Peer('offline')
const limit = window.peerjs.util.chunkedMTU
const peaks = { hem: 0, suds: 0 }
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
  assert.ok(size < limit, 'Oversized PeerJS JSON message')
  if (message.state) {
    const { id } = message.state
    peaks[id] = Math.max(peaks[id], size)
  }
  return JSON.parse(decoder.decode(codec.bytes))
}

function exercise(room, id) {
  const s = createParty(false, [], 'orbit', 8)
  s.seed = 7
  s.id = id
  s.round = games.findIndex(g => g.id === id)
  s.lineup = [s.round, ...s.lineup.filter(r => r !== s.round)]
  room.sync(s, 'start')
  const choices = s.players.map((_, i) => ({ choice: i % 2, action: true }))
  for (let t = 0; s.phase !== 'play'; t++) {
    assert.ok(t < 1500)
    stepParty(s, choices, 1 / 60)
  }
  assert.equal(s.id, id)
  let longest = 0
  for (let tick = 0; tick < 840; tick++) {
    // Keep all needles between their stops and all eight skaters moving.
    const moves = s.players.map((_, i) => {
      const angle = tick * .063 + i * .2
      const axis = n => Math.round(n * 100) / 100
      if (id === 'suds') return { x: axis(Math.sin(angle)), z: axis(Math.cos(angle)) }
      const speed = (18 + i) / 100
      return { x: tick < 160 ? -.28 : Math.floor((tick - 160) / 36) % 2 ? -speed : speed }
    })
    stepParty(s, moves, 1 / 60)
    // Sweep every tick, including reveal and standings. The room fixture
    // verifies that broadcasting never mutates the authoritative state.
    room.sync(s).forEach((guest, j) => {
      guest.players.forEach((p, i) => {
        const host = s.players[i]
        assert.equal(p.score, host.score)
        if (id === 'hem') {
          assert.deepEqual(p.seam, i === j + 1 ? host.seam : [])
          longest = Math.max(longest, p.seam.length)
        } else {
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
  assert.equal(longest, id === 'hem' ? 60 : 17)
}

const room = await join(8, transfer)
try {
  for (const id of Object.keys(peaks)) exercise(room, id)
} finally {
  room.close()
}
console.log('Eight-player PeerJS payload peaks in bytes', peaks, 'limit (exclusive)', limit)
