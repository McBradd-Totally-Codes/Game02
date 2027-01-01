import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
const url = process.argv[2] || 'http://localhost:8000/'

// Keep the real input handlers, host queue and simulations. Start at the
// briefing or countdown and deliver guest packets relative to a 60 Hz tick.
async function pilot() {
  const page = await browser.newPage()
  const module = body => route => route.fulfill({ contentType: 'text/javascript', body })
  await page.route('**/world.js', module('export function drawWorld() {} export function groundPoint() {}'))
  await page.route('**/game.js', module(`
    export * from './game.js?simulation'
    import { createParty as voyage, createPractice, stepParty } from './game.js?simulation'
    import { games } from './catalog.js'
    export function createParty(solo) {
      if (!Array.isArray(window.game)) return createPractice(window.game, solo ? 1 : 2)
      const s = voyage(false)
      s.lineup = window.game.map(id => games.findIndex(game => game.id === id))
      s.round = s.lineup[0]
      s.id = window.game[0]
      const moves = [{ action: true, choice: 0 }, { action: true, choice: 1 }]
      for (let i = 0; i < 3600 && s.phase === 'board'; i++) stepParty(s, moves, 1/60)
      if (s.phase !== 'brief') throw Error('Board did not reach briefing')
      return s
    }
  `))
  await page.route('**/net.js', module(`
    export function openRoom({ code, onCode, onRoster, onMessage }) {
      window.receive = packet => onMessage(packet, 1)
      window.fromSeat = (packet, seat) => onMessage(packet, seat)
      window.packets = []
      if (!code) onCode('TEST')
      onRoster(2, Number(!!code))
      return { lock: () => true, close() {}, send: data => packets.push(structuredClone(data)) }
    }
  `))
  await page.addInitScript(() => {
    window.pad = { connected: true, mapping: 'standard', index: 0, axes: [0, 0], buttons: [] }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
    let now = 0
    performance.now = () => now
    window.requestAnimationFrame = callback => { window.frame = callback }
    window.advance = ticks => {
      while (ticks > 0) {
        const batch = Math.min(90, ticks)
        now += batch * 1000 / 60
        frame(now)
        ticks -= batch
      }
    }
  })
  await page.goto(url)
  await page.evaluate(async () => { window.state = (await import('./main.js')).getParty })
  return page
}

try {
  const host = await pilot(), guest = await pilot()
  const advance = ticks => host.evaluate(ticks => advance(ticks), ticks)
  const sync = async () => guest.evaluate(s => {
    receive({ type: 'sync', state: s })
    advance(1)
  }, await host.evaluate(() => state()))
  const deliver = async () => host.evaluate(batch => batch.forEach(receive), await guest.evaluate(() => packets.splice(0)))
  async function start(id) {
    const initial = await host.evaluate(id => {
      window.game = id
      document.querySelector('#host').click()
      document.querySelector('#start').click()
      return state()
    }, id)
    await guest.evaluate(s => {
      document.querySelector('#join').click()
      document.querySelector('#roomCode').value = 'TEST'
      document.querySelector('#joinForm').requestSubmit()
      receive({ type: 'start', state: s })
    }, initial)
    if (Array.isArray(id)) {
      assert.equal(initial.phase, 'brief')
      assert.equal(initial.remaining, 30)
      assert.deepEqual(initial.readySeats, [false, false, true, true])
      return initial
    }
    await advance(181)
    await sync()
  }

  // Keep the mixed timing cases below on their original Practice clock.
  // A voyage starts with a real host/guest confirmation before that clock.
  const receiveReady = packet => host.evaluate(packet => receive(packet), packet)
  async function confirmation(s) {
    await guest.keyboard.press('Space')
    await guest.keyboard.press('Enter')
    const sent = await guest.evaluate(() => {
      const notices = packets.filter(p => p.type === 'briefReady')
      for (const packet of notices) packets.splice(packets.indexOf(packet), 1)
      return notices
    })
    assert.deepEqual(sent, [{ type: 'briefReady', voyageId: s.voyageId, leg: s.leg, id: s.id }])
    assert.equal(await guest.evaluate(() => state().readySeats[1]), false, 'Wait for host acknowledgement')
    return sent[0]
  }

  for (const [id, length] of [
    ['census', 210], ['bluff', 168], ['conduit', 168], ['orbitals', 140], ['mirror', 168], ['gobble', 69]
  ]) {
    await start(id)
    await advance(length - 2)
    await sync()
    await guest.keyboard.press('Enter')
    for (let i = 0; i < 5; i++) await host.keyboard.press('Space')
    await advance(2)
    await deliver()
    await advance(6)
    const locked = () => host.evaluate(() => {
      const s = state()
      return s.players.slice(0, 2).map((p, i) => s.id === 'bluff' ? s.event.locked[i] : p.choice !== -1)
    })
    assert.deepEqual(await locked(), [false, false], id + ' should discard queued and delayed votes')
    await sync()
    await guest.keyboard.press('Enter')
    await deliver()
    await host.keyboard.press('Space')
    await advance(2)
    assert.deepEqual(await locked(), [true, true], id + ' should accept both new votes')
  }

  // Send a guest tap just before the boundary, but deliver it just after.
  // Even when a jump or dash is available again, it must require a fresh tap.
  for (const [id, field, length] of [
    ['tempest', 'heat', 280], ['keeper', 'shot', 97], ['lifeline', 'wave', 210], ['maze', 'wave', 280]
  ]) {
    await start(id)
    await advance(length - 2)
    await sync()
    assert.equal(await guest.evaluate(key => state().event[key], field), 0, id)
    await guest.keyboard.press('Space')
    const reset = id === 'tempest' || id === 'maze'
    if (reset) {
      for (let i = 0; i < 5; i++) await host.keyboard.press('Space')
    }
    await advance(3)
    assert.equal(await host.evaluate(key => state().event[key], field), 1, id)
    await deliver()
    await advance(19)
    assert.equal(await host.evaluate(() => state().players[1].cooldown), 0, id + ' delayed tap')
    if (reset) assert.equal(await host.evaluate(() => state().players[0].cooldown), 0, id + ' queued tap')
    await sync()
    await guest.keyboard.press('Space')
    await deliver()
    await advance(2)
    assert.ok(await host.evaluate(() => state().players[1].cooldown > 0), id + ' fresh tap')
  }

  await start('forge')
  const part = await host.evaluate(() => state().players[0].part ? 'Enter' : 'Space')
  await guest.keyboard.press(part)
  await host.keyboard.press(part)
  await advance(2)
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().players[1].ready), true, 'A tap before delivery cannot build')
  await sync()
  await guest.keyboard.press(part)
  await advance(105)
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().players[1].ready), true, 'A late build cannot supply')

  await start('bridge')
  await guest.keyboard.down('d')
  await guest.keyboard.press('Space')
  await advance(122)
  await deliver()
  await advance(1)
  const moving = await host.evaluate(() => state().players[1])
  assert.ok(moving.vx > 0 && !moving.cooldown && !moving.hit, JSON.stringify(moving))
  await guest.keyboard.up('d')
  await deliver()
  await advance(1)
  assert.equal(await host.evaluate(() => state().players[1].vx), 0)

  // A release can be lost during travel. Neither the last held direction
  // nor a delayed movement packet should let an idle skater collect a bead.
  const latch = await start(['latch', 'suds'])
  const oldReady = await confirmation(latch)
  await host.keyboard.press('Space')
  await receiveReady(oldReady)
  assert.equal(await host.evaluate(() => state().phase), 'ready')
  await advance(181)
  await sync()
  await guest.keyboard.down('a')
  const oldMove = await guest.evaluate(() => packets.shift())
  await host.evaluate(packet => receive(packet), oldMove)
  await advance(12)
  assert.ok(await host.evaluate(() => state().players[1].x < 0), 'Fresh steering reaches the host')
  await guest.keyboard.up('a')
  await advance(840)
  await host.evaluate(() => {
    for (let i = 0; i < 100 && state().phase !== 'brief'; i++) advance(60)
  })
  const suds = await host.evaluate(() => state())
  assert.equal(suds.phase, 'brief')
  assert.equal(suds.id, 'suds')
  await receiveReady(oldReady)
  assert.deepEqual(await host.evaluate(() => state().readySeats), [false, false, true, true])
  await sync()
  const freshReady = await confirmation(suds)
  await host.keyboard.press('Enter')
  await receiveReady(freshReady)
  await advance(181)
  assert.equal(await host.evaluate(() => state().phase), 'play')
  await advance(90)
  const beads = () => host.evaluate(() => state().players[1].beads)
  assert.equal(await beads(), 0, 'A lost release cannot keep moving a guest')
  await host.evaluate(packet => receive(packet), oldMove)
  await advance(90)
  assert.equal(await beads(), 0, 'Steering from the previous game cannot play this one')
  await deliver()
  await sync()

  await start('echo')
  await advance(85)
  const code = await host.evaluate(() => state().code)
  for (const symbol of code) await host.keyboard.press(symbol ? 'Enter' : 'Space')
  await advance(5)
  assert.equal(await host.evaluate(() => state().players[0].score), code.length)

  // Send during an open pick, but deliver after both reveal and reset.
  const disabled = page => page.evaluate(() => ['action', 'alt'].map(id => document.getElementById(id).disabled))
  for (const [id, reveal, length] of [['flutes', 108, 132], ['kernels', 90, 120]]) {
    await start(id)
    await guest.keyboard.press('Enter')
    await advance(reveal + 1)
    assert.deepEqual(await disabled(host), [true, true], id + ' reveal')
    await advance(length - reveal)
    await deliver()
    await advance(2)
    const picks = () => host.evaluate(() => {
      const s = state()
      return s.players.slice(0, 2).map(p => s.id === 'flutes' ? p.stroke - 1 : p.choice)
    })
    assert.deepEqual(await picks(), [-1, -1], id + ' delayed pick')
    await sync()
    for (const key of ['Space', 'Enter']) {
      await host.keyboard.press(key)
      await guest.keyboard.press(key)
      await deliver()
      await advance(2)
      await sync()
      const expected = id === 'flutes' && key === 'Enter' ? 1 : 0
      assert.deepEqual(await picks(), [expected, expected], id + ' revision')
      for (const page of [host, guest]) {
        assert.deepEqual(await disabled(page), [id === 'kernels', id === 'kernels'], id + ' choice lock')
      }
    }
  }

  await start('circus')
  assert.equal((await disabled(guest))[0], true, 'Wait for your hat')
  await advance(120)
  await sync()
  assert.equal((await disabled(guest))[0], false)
  await guest.keyboard.press('Space')
  await advance(174)
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().event.teams[0].hit), '', 'Old tap cannot spend your next hat')
  await sync()
  await guest.keyboard.press('Space')
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().event.teams[0].hit), 'early')

  for (const [id, intro, length] of [['customs', 60, 60], ['shutter', 90, 144]]) {
    await start(id)
    assert.equal((await disabled(guest))[0], true, id + ' intro')
    await advance(intro + 2)
    await sync()
    if (id === 'customs') await guest.keyboard.down('d')
    await guest.keyboard.press('Space')
    await advance(length)
    await deliver()
    await advance(2)
    const spent = () => host.evaluate(() => {
      const s = state(), p = s.players[1]
      return s.id === 'customs' ? p.sent !== -1 : !!p.photo
    })
    assert.equal(await spent(), false, id + ' delayed tap')
    await sync()
    await guest.keyboard.press('Space')
    await deliver()
    await advance(2)
    assert.equal(await spent(), true, id + ' fresh tap')
    if (id === 'customs') await guest.keyboard.up('d')
  }

  for (const id of ['latch', 'snore']) {
    await start(id)
    await guest.keyboard.press('Space')
    await guest.keyboard.press('Space')
    await host.evaluate(packet => receive(packet), await guest.evaluate(() => packets.shift()))
    if (id === 'snore') {
      await guest.keyboard.down('d')
      await host.evaluate(packet => receive(packet), await guest.evaluate(() => packets.pop()))
    }
    await advance(102)
    await sync()
    assert.equal((await disabled(guest))[0], false, id + ' recovered')
    await deliver()
    await advance(20)
    const attempts = () => host.evaluate(() => state().players[1].turn)
    assert.equal(await attempts(), 1, id + ' delayed double tap after recovery')
    await sync()
    if (id === 'snore') {
      await guest.keyboard.up('d')
      const action = await guest.evaluate(() => document.querySelector('#action span').textContent)
      assert.equal(action, await guest.evaluate(() => state().event.sleeper === 1 ? 'Throw' : 'Wind'))
    }
    await guest.keyboard.press('Space')
    await deliver()
    await advance(2)
    assert.equal(await attempts(), 2, id + ' fresh tap after recovery')
  }

  await start('nap')
  const tally = () => host.evaluate(() => state().players.slice(0, 2).map(p => p.taps))
  assert.equal((await disabled(host))[0], true, 'Wait through the breaths')
  await advance(290)
  await sync()
  const silent = page => page.evaluate(() =>
    ['clock', 'scores', 'path', 'team'].every(id => !document.getElementById(id).checkVisibility()) &&
    !document.getElementById('clock').textContent && !document.getElementById('team').textContent)
  for (const page of [host, guest]) assert.ok(await silent(page))
  await host.keyboard.press('Space')
  await host.keyboard.press('Space')
  await advance(4)
  assert.deepEqual(await tally(), [1, 0], 'Queued presses cannot mark both intervals')
  await guest.keyboard.press('Space')
  await guest.keyboard.press('Space')
  await host.evaluate(packet => receive(packet), await guest.evaluate(() => packets.shift()))
  await advance(280)
  await deliver()
  await advance(2)
  assert.deepEqual(await tally(), [1, 1], 'A duplicate mark cannot end the second interval')
  await sync()
  for (const page of [host, guest]) {
    assert.ok(await silent(page))
    await page.keyboard.press('Space')
  }
  await deliver()
  await advance(2)
  await sync()
  assert.deepEqual(await tally(), [2, 2])
  for (const page of [host, guest]) {
    assert.ok(await silent(page))
    assert.equal((await disabled(page))[0], true, 'Both marks spent')
  }
  await advance(210)
  assert.equal(await host.evaluate(() => state().event.phase), 'reveal')
  assert.equal(await silent(host), false)
  assert.ok(await host.evaluate(() => state().players.slice(0, 2).every(p => p.score > 0)))

  for (const id of ['fault', 'auction', 'spore', 'freight']) {
    await start(id)
    const locked = () => host.evaluate(() => {
      const s = state()
      return s.id === 'freight' ? s.players.slice(0, 2).map(p => p.choice !== -1) : s.event.locked.slice(0, 2)
    })
    const key = id === 'fault' ? 'Space' : 'Enter'
    await guest.keyboard.press(key)
    await advance(212)
    await deliver()
    await advance(3)
    assert.deepEqual(await locked(), [false, false], id + ' stale pick')
    await sync()
    await host.keyboard.press('Space')
    await guest.keyboard.press(key)
    await deliver()
    await advance(3)
    await sync()
    assert.deepEqual(await locked(), [true, true], id + ' fresh picks')
    for (const page of [host, guest]) {
      const [action, alt] = await disabled(page)
      assert.ok(action && (id === 'fault' || alt), id + ' controls must lock')
    }
    if (id === 'auction') {
      await advance(210)
      await host.keyboard.press('Space')
      await advance(210)
      assert.deepEqual(await disabled(host), [true, false], 'Out of tickets, Pass remains available')
      await host.keyboard.press('Enter')
      await advance(2)
      assert.deepEqual(await locked(), [true, false])
    }
  }

  await start('lasso')
  await guest.keyboard.press('Space')
  await advance(208)
  for (let i = 0; i < 5; i++) await host.keyboard.press('Space')
  await advance(6)
  await deliver()
  await advance(2)
  const used = () => host.evaluate(() => state().players.slice(0, 2).map(p => p.used))
  assert.deepEqual(await used(), [false, false], 'A queued or delayed stake cannot spend the next buoy')
  await host.keyboard.press('Space')
  await advance(2)
  assert.deepEqual(await used(), [true, false])
  assert.equal((await disabled(host))[0], true)

  await start('spark')
  assert.equal((await disabled(guest))[0], true, 'Receiver cannot pass')
  await guest.keyboard.press('Space')
  await advance(121)
  await deliver()
  await sync()
  assert.equal((await disabled(guest))[0], false, 'New sender can pass')
  await guest.keyboard.press('Space')
  await deliver()
  await advance(2)
  assert.equal((await used())[1], true)

  await start('hitch')
  await guest.keyboard.press('Space')
  await advance(114)
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().players[1].riding), true, 'Late uncouple cannot collect an extra post')
  await sync()
  await guest.keyboard.press('Space')
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().players[1].score), 2)

  await start('sling')
  await guest.keyboard.press('Space')
  await guest.keyboard.press('Space')
  await host.evaluate(packet => receive(packet), await guest.evaluate(() => packets.shift()))
  await advance(61)
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().players[1].bursts), 1, 'A delayed double tap cannot retrigger after a stall')
  await sync()
  await guest.keyboard.press('Space')
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().players[1].bursts), 2)

  await start('quarry')
  await guest.keyboard.down('w')
  await guest.keyboard.down('d')
  await deliver()
  await advance(30)
  await guest.keyboard.up('w')
  await guest.keyboard.up('d')
  await deliver()
  await sync()
  await guest.keyboard.press('Space')
  await guest.keyboard.press('Space')
  await host.evaluate(packet => receive(packet), await guest.evaluate(() => packets.shift()))
  await advance(42)
  await deliver()
  await advance(2)
  assert.deepEqual(await host.evaluate(() => {
    const p = state().players[1]
    return [p.level, p.cut]
  }), [1, false], 'The previous stair cannot spend this cut')

  await start('burrow')
  await host.keyboard.down('d')
  await guest.keyboard.down('a')
  await advance(212)
  await deliver()
  await advance(15)
  const steered = () => host.evaluate(() => state().players.slice(0, 2).map(p => p.moved))
  assert.deepEqual(await steered(), [false, false], 'Neither held nor delayed steering can move the new roles')
  await sync()
  await host.keyboard.up('d')
  await guest.keyboard.up('a')
  await guest.keyboard.down('a')
  await deliver()
  await advance(15)
  assert.deepEqual(await steered(), [false, true], 'Fresh steering works after reset')
  await guest.keyboard.up('a')
  await deliver()
  await advance(76)
  await sync()
  await guest.keyboard.down('d')
  await advance(15)
  await deliver()
  await advance(1)
  const nudged = () => host.evaluate(() => state().event.private.nudged[1])
  assert.equal(await nudged(), false, 'Delayed steering from the surface cannot spend the hidden nudge')
  await sync()
  await guest.keyboard.up('d')
  await deliver()
  await advance(2)
  await guest.keyboard.press('d')
  await deliver()
  await advance(2)
  assert.equal(await nudged(), true, 'A press and release received together after diving spend one nudge')
  await host.evaluate(() => { pad.axes[0] = 1 })
  await advance(15)
  assert.equal((await steered())[0], true, 'Switching to gamepad accepts the first deflection')
  await advance(85)
  await advance(15)
  assert.equal((await steered())[0], false, 'A held stick cannot steer the next role')
  await host.evaluate(() => { pad.axes[0] = 0 })
  await advance(2)
  await host.evaluate(() => { pad.axes[0] = -1 })
  await advance(15)
  assert.equal((await steered())[0], true, 'Returning to center rearms the stick')
  await host.evaluate(() => { pad.axes[0] = 0 })
  await advance(2)

  const team = () => host.evaluate(() => state().event.teams[0])
  await start('snail')
  await host.keyboard.press('a')
  await advance(2)
  assert.ok((await team()).moved && (await team()).lane === 0, 'A short flick reaches the center stripe')
  await host.keyboard.down('d')
  await guest.keyboard.press('Space')
  await advance(42)
  await deliver()
  await advance(2)
  assert.equal((await team()).trim, 'early', 'A blind tap in transit cannot become a good trim')
  await advance(67)
  assert.equal((await team()).moved, false, 'Held steering must not start the next bend')
  await host.keyboard.up('d')
  await host.keyboard.down('d')
  await advance(46)
  await sync()
  await guest.keyboard.press('Space')
  await advance(42)
  await deliver()
  await advance(2)
  assert.equal((await team()).trim, 'good', 'Read the sail band on the guest screen')
  assert.equal((await team()).moved, true)
  await host.keyboard.up('d')

  await start('lung')
  const inlet = (await team()).first === 'in'
  // Guest inputs reach the simulation 700 ms after the displayed frame.
  await advance(inlet ? 55 : 58)
  if (inlet) {
    await host.keyboard.press('Space')
    await advance(44)
  }
  await sync()
  await guest.keyboard.press('Enter')
  await guest.keyboard.press('Space')
  assert.equal(await guest.evaluate(() => packets.filter(p => p.alt || p.action).length), 1)
  await advance(42)
  await deliver()
  if (!inlet) await host.keyboard.press('Space')
  await advance(50)
  assert.equal((await team()).sealed, 1, 'Client valve times decide a valid exchange')

  await start('ember')
  await host.keyboard.press('a')
  await advance(2)
  assert.equal((await team()).lane, -1, 'A short carrier steer latches the side')
  await guest.keyboard.down('d')
  await guest.keyboard.press('Space')
  await advance(201)
  await deliver()
  await advance(2)
  assert.equal((await team()).plate, 0)
  assert.equal((await team()).locked, false, 'Late shield must not charge the next crossing')
  await sync()
  await guest.keyboard.up('d')
  await guest.keyboard.down('a')
  await guest.keyboard.press('Space')
  await guest.keyboard.up('a')
  await deliver()
  await advance(2)
  assert.equal((await team()).plate, -1, 'A release in the same tick preserves the shield side')
  assert.equal((await team()).locked, true)

  await start('ember')
  await guest.keyboard.down('a')
  await deliver()
  await advance(200)
  await guest.keyboard.up('a')
  await deliver()
  await advance(2)
  assert.equal((await team()).plate, 0, 'Release from the previous crossing cannot select a side')
  await sync()
  await guest.keyboard.press('a')
  await deliver()
  await advance(2)
  assert.equal((await team()).plate, -1, 'Fresh guest flick after a late release')

  await start('copper')
  await host.keyboard.down('a')
  await guest.keyboard.down('a')
  await guest.keyboard.press('Space')
  const pass = await guest.evaluate(() => packets.find(p => p.action))
  await deliver()
  await advance(129)
  assert.equal((await team()).puck, -1)
  await host.evaluate(packet => receive(packet), pass)
  await advance(2)
  assert.equal((await team()).guard, null, 'An old pass must not raise the shutter')
  await sync()
  await guest.keyboard.up('a')
  await guest.keyboard.down('a')
  await deliver()
  await advance(2)
  assert.equal((await team()).guard, -1, 'A same-tick release rearms the same side')
  await host.keyboard.up('a')
  await host.keyboard.down('d')
  await host.keyboard.press('Space')
  await host.keyboard.up('d')
  await guest.keyboard.up('a')
  await deliver()
  await advance(2)
  assert.equal((await team()).aim, 0)
  assert.ok((await team()).fired)

  await start('copper')
  await host.keyboard.press('d')
  await guest.keyboard.press('Space')
  await deliver()
  await advance(129)
  assert.equal((await team()).puck, 0, 'A flick between host ticks can receive in the center')
  await sync()
  await guest.keyboard.press('a')
  await deliver()
  await advance(2)
  assert.equal((await team()).guard, 0, 'A short guest flick can guard the center')

  await start('luggage')
  await advance(182)
  await sync()
  await guest.keyboard.down('w')
  await deliver()
  await advance(3)
  await guest.keyboard.press('Space')
  await advance(155)
  await deliver()
  await advance(2)
  const luggage = () => host.evaluate(() => state().players[1])
  assert.equal((await luggage()).locked, false)
  assert.equal((await luggage()).aim, -1, 'A held direction must not mark a new traveler')
  await sync()
  await guest.keyboard.up('w')
  await guest.keyboard.down('w')
  await guest.keyboard.press('Space')
  await guest.keyboard.up('w')
  await deliver()
  await advance(2)
  assert.equal(await host.evaluate(() => state().event.private.guesses[1][1]), 0)

  await start('springtail')
  await guest.keyboard.press('Enter')
  const jump = await guest.evaluate(() => packets.find(p => p.alt))
  await deliver()
  await advance(110)
  await host.evaluate(packet => receive(packet), jump)
  await advance(2)
  const queued = () => host.evaluate(() => state().players[1].queued)
  assert.equal(await queued(), -1, 'Duplicate launch cannot queue another jump')
  await sync()
  await guest.keyboard.press('Space')
  await guest.keyboard.press('Enter')
  await deliver()
  await advance(2)
  assert.equal(await queued(), 0, 'One fresh input may queue while airborne')

  await start('molt')
  await guest.keyboard.down('w')
  await deliver()
  await advance(40)
  await sync()
  assert.equal(await host.evaluate(() => state().players[1].near), 1)
  await guest.keyboard.press('Space')
  await advance(22)
  await deliver()
  await advance(1)
  assert.equal(await host.evaluate(() => state().players[1].anchor), -2, 'Early anchor stays early')
  await guest.keyboard.up('w')

  const initial = await start(['signals'])
  const expired = await confirmation(initial)
  await host.keyboard.press('Space')
  await advance(1799)
  assert.deepEqual(await host.evaluate(() => state().readySeats), [true, false, true, true])
  await advance(2)
  const countdown = await host.evaluate(() => state())
  assert.equal(countdown.phase, 'ready')
  assert.ok(countdown.remaining > 2.95 && countdown.remaining <= 3)
  await receiveReady(expired)
  assert.deepEqual(await host.evaluate(() => state()), countdown, 'Late confirmation cannot restart countdown')
  await advance(181)
  await receiveReady(expired)
  const started = await host.evaluate(() => state())
  assert.equal(started.phase, 'play')
  // Green lights invite both bots to act immediately. Neither human tapped.
  assert.deepEqual(started.players.map(p => p.score), [0, 0, 1, 1])

  const again = await start(['signals'])
  assert.notEqual(again.voyageId, initial.voyageId)
  const valid = await confirmation(again)
  for (const bad of [expired, { ...valid, leg: 1 }, { ...valid, id: 'echo' }, { ...valid, seat: 0 },
    { ...valid, action: true }, { ...valid, type: 'input' }, { ...valid, type: 'again' },
    { type: 'briefReady', leg: 0, id: 'signals' }]) await receiveReady(bad)
  await host.evaluate(packet => {
    for (const seat of [0, -1, 2, 7, 1.5, '1', null]) fromSeat(packet, seat)
  }, valid)
  assert.deepEqual(await host.evaluate(() => state()), again, 'A stale or malformed notice cannot claim a seat')
  await receiveReady(valid)
  await receiveReady(valid)
  await sync()
  for (const page of [host, guest]) {
    assert.deepEqual(await page.evaluate(() => state().readySeats), [false, true, true, true])
  }
  await advance(1798)
  await host.keyboard.press('Space')
  await receiveReady(valid)
  assert.equal(await host.evaluate(() => state().remaining), 3)
  await advance(179)
  assert.equal(await host.evaluate(() => state().phase), 'ready')
  await advance(2)
  assert.equal(await host.evaluate(() => state().phase), 'play')
  console.log('Missing, late, duplicate, forged, stale and last-second ready messages passed')

  // New local matches use the same press queue without the network.
  const local = async (id, solo = false) => {
    await host.evaluate(({ id, solo }) => {
      document.querySelector('#exit').click()
      document.querySelector('#practiceBack').click()
      window.game = id
      document.querySelector(solo ? '#solo' : '#local').click()
      advance(182)
    }, { id, solo })
  }
  await local('springtail')
  await host.keyboard.press('f')
  await host.keyboard.press('Enter')
  await advance(2)
  assert.deepEqual(await host.evaluate(() => state().players.slice(0, 2).map(p => p.queued)), [1, 0])
  await local('lung')
  const firstIn = (await team()).first === 'in'
  await advance(48)
  await host.keyboard.press(firstIn ? 'Space' : 'Shift')
  await advance(50)
  await host.keyboard.press(firstIn ? 'Shift' : 'Space')
  await advance(50)
  assert.equal((await team()).sealed, 1, 'Shared Space and Shift seal one change')
  for (const solo of [true, false]) {
    await local('crackle', solo)
    await host.evaluate(() => { for (let i = 0; i < 95 && !state().event.token; i++) advance(1) })
    await advance(8)
    await host.keyboard.press('Space')
    if (!solo) await host.keyboard.press('Enter')
    await advance(2)
    assert.deepEqual(await host.evaluate(() => state().players.slice(0, state().humans).map(p => p.claim)),
      solo ? [0] : [0, 0], 'Fresh claim clocks after starting a new game')
  }
  console.log('Late and queued taps, revisions, silent intervals, movement and releases passed')
} finally {
  await browser.close()
}
