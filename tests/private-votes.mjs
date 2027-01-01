import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createPractice, stepParty } from '../site/game.js'
import { challengeCue } from '../site/challenges/index.js'
import { openRoom } from '../site/net.js'

// Exercise the real roster handshake and JSON broadcasts without a signaling server.
let peer
globalThis.window = {
  addEventListener() {}, removeEventListener() {},
  Peer: class extends EventEmitter {
    constructor() { super(); peer = this }
    destroy() {}
  }
}

for (const humans of [2, 8]) {
  const room = openRoom({ onCode() {}, onRoster() {}, onClose: assert.fail })
  try {
    await Promise.resolve()
    peer.emit('open')
    const guests = Array.from({ length: humans - 1 }, () => {
      const wire = Object.assign(new EventEmitter(), {
        open: true, close() {},
        send(data) { this.packet = JSON.parse(JSON.stringify(data)) }
      })
      peer.emit('connection', wire)
      wire.emit('open')
      wire.emit('data', 'accepted')
      return wire
    })
    assert.ok(room.lock())

    function check(state, type = 'sync') {
      const original = structuredClone(state)
      assert.ok(room.send({ type, state }))
      assert.deepEqual(state, original, 'The host keeps its authoritative state')
      guests.forEach(({ packet }, i) => {
        const seat = i + 1
        const guest = packet.state
        assert.equal(packet.type, type)
        assert.equal(challengeCue(guest, seat, false), challengeCue(state, seat, false))
        if (state.event.phase === 'reveal') return assert.deepEqual(guest, state)
        for (const key of ['answer', 'count', 'order', 'streak']) assert.ok(!Object.hasOwn(guest.event, key))
        for (const key of ['cells', 'items', 'threshold', 'points']) assert.deepEqual(guest.event[key], state.event[key])
        assert.deepEqual(guest.players[seat], state.players[seat])
        guest.players.forEach((p, index) => {
          if (index === seat) return
          assert.equal(p.choice, -1)
          assert.equal(p.value, 0)
          assert.equal(p.target, -1)
          assert.ok(!Object.hasOwn(p, 'lapses'))
        })
      })
    }

    for (const id of ['census', 'decoder']) {
      const state = createPractice(id, humans)
      check(state, 'start')
      const votes = state.players.map((_, i) => i % 2 ? { alt: true } : { action: true })
      for (let tick = 0; tick < 1020; tick++) {
        const { phase, wave } = state.event
        stepParty(state, votes, 1 / 60)
        if (tick === 180) assert.deepEqual(state.players.slice(0, humans).map(p => p.choice), votes.slice(0, humans).map((_, i) => i % 2))
        if (tick % 60 === 0 || phase !== state.event.phase || wave !== state.event.wave) check(state)
      }
      assert.equal(state.phase, 'final')
      check(state)
    }
  } finally {
    room.close()
  }
}
console.log('Nova Count and Signal Bloom ballot privacy, prompts and reveals passed with 2 and 8 humans')
