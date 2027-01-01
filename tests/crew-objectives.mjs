import assert from 'node:assert/strict'
import { pilotResult } from '../site/round-results.js'

export const objectives = new Set([
  'choir', 'dewdrop', 'hem', 'luggage',
  'lodestone', 'crackle', 'molt', 'springtail',
  'snail', 'ember', 'lung', 'copper'
])

export function checkReset(s) {
  assert.ok(!Object.hasOwn(s, 'event'), 'Board must drop the previous course')
  for (const p of s.players) {
    for (const key of ['fans', 'load', 'seam', 'guesses', 'armed', 'claim', 'anchor', 'queued', 'helped', 'crew']) {
      assert.ok(!Object.hasOwn(p, key), key + ' carried over to the board')
    }
  }
}

export async function checkObjective(s, everyone) {
  const e = s.event
  for (const [i, p] of s.players.entries()) {
    if (s.id === 'choir') {
      assert.equal(p.score, p.found ? (p.band === e.first ? 5 : 4) : Math.min(p.samples, 2))
      if (p.found) assert.ok(p.fans.every(f => f.buds.includes(e.singer)))
    }
    if (s.id === 'dewdrop') assert.equal(p.load, 0)
    if (s.id === 'hem') {
      assert.equal(p.seam.length, 60)
      assert.equal(p.good, p.seam.filter((r, j) => Math.abs(r - e.profile[j]) <= e.tolerance + 1e-8).length)
      if (!i) assert.ok(p.fitted && p.score === 6, 'Host fitted ' + p.good + '/60')
      if (i === 1) assert.ok(!p.fitted && p.score <= 1)
    }
    if (s.id === 'luggage') {
      const right = p.guesses.filter((guess, wave) => e.cases[guess] === e.owners[wave]).length
      assert.equal(p.correct, right)
      assert.equal(p.reunited, right === 4)
      assert.equal(p.score, right === 4 ? 6 : right)
      if (i < s.humans) assert.equal(right, 4)
    }
    if (s.id === 'lodestone') assert.ok(!p.score || p.score === 5 && p.armed && p.links)
    if (s.id === 'molt' && i < s.humans) assert.equal(p.score, i < 2 ? 5 : 0)
    if (s.id === 'springtail') {
      assert.equal(p.score, p.finish < 0 ? p.leaf : Math.floor(p.finish / .4 + 1e-8) === e.first ? 7 : 6)
      if (i < s.humans) assert.equal(p.score, 7)
    }
  }
  await everyone(async (page, i) => {
    const recap = page.locator('#outcome .pilotRecap')
    assert.ok(await recap.isVisible(), s.id + ' recap for seat ' + i)
    const unit = s.id === 'dewdrop' ? ' base cr' : ' pts'
    assert.equal(await recap.innerText(), 'You · ' + pilotResult(s, i) + ' · ' + s.players[i].score + unit)
  })
}

// Each pilot acts through Chromium and sees their own replicated state.
// Use the host clock for scheduling, never to read a hidden answer.
async function at(page, time) {
  const frame = await page.waitForFunction(t => {
    const s = getParty()
    if (s.phase !== 'play' || s.event.time >= t) return s
  }, time)
  const s = await frame.jsonValue()
  assert.equal(s.phase, 'play', s.id + ' missed time ' + time)
  return s
}

const arrow = x => x < 0 ? 'ArrowLeft' : 'ArrowRight'

async function choir(s, { crew, approach, press, state, everyone }) {
  // Listen at two forks in opposite order and intersect only our own fans.
  await Promise.all([0, 1].map(async i => {
    const page = crew[i]
    for (const fork of [i, 1 - i]) {
      await approach(i, () => s.event.forks[fork])
      await press(page, i)
      await page.waitForFunction(({ i, fork }) => getParty().players[i].fans.some(f => f.fork === fork), { i, fork })
    }
  }))
  await everyone(async (page, i) => {
    const { players, event } = await state(page)
    assert.equal(event.singer, -1)
    if (i) for (const [j, p] of players.entries()) assert.equal(p.fans.length, i === j ? p.samples : 0)
    if (i >= 2) return
    const [a, b] = players[i].fans
    const overlap = a.buds.filter(n => b.buds.includes(n))
    assert.equal(overlap.length, 1)
    await approach(i, () => event.buds[overlap[0]])
    await press(page, i)
    await page.waitForFunction(i => getParty().players[i].found, i)
  })
}

async function dewdrop(s, { crew, approach, press, state }) {
  // Two bottles from the same cloud. Only one diver brings the load home.
  const cloud = s.event.clouds.find(c => c.value === 2)
  await Promise.all([0, 1].map(async i => {
    await approach(i, () => cloud, (_, d) => d < .43, .23)
    await press(crew[i], i)
    await crew[i].waitForFunction(i => getParty().players[i].load === 2, i)
  }))
  assert.ok((await state(crew[0])).players.slice(0, 2).every(p => !p.score && p.diving))
  await approach(0, () => ({ x: 0, z: 0 }))
  const { players: [home, lost] } = await at(crew[0], 6.5)
  assert.deepEqual([home.score, home.lost, lost.score, lost.lost], [2, 0, 0, 2])
}

async function hem({ crew: [host, guest] }) {
  // Follow the live radius with the arrow keys. Compare with a pinned needle.
  await at(host, 1)
  await guest.keyboard.down('ArrowLeft')
  let held
  try {
    for (;;) {
      const sample = await host.evaluate(() => new Promise(resolve => requestAnimationFrame(() => {
        const s = getParty()
        resolve(s.event.phase === 'play' ? s.event.target - s.players[0].needle : null)
      })))
      if (sample == null) break
      const key = Math.abs(sample) > .08 ? arrow(sample) : null
      if (key === held) continue
      if (held) await host.keyboard.up(held)
      if (key) await host.keyboard.down(key)
      held = key
    }
  } finally {
    if (held) await host.keyboard.up(held)
    await guest.keyboard.up('ArrowLeft')
  }
}

async function luggage({ everyone, state }) {
  await everyone(async (page, i) => {
    const { cases } = (await state(page)).event
    assert.equal(new Set(cases).size, 4)
    let held
    for (let wave = 0; wave < 4; wave++) {
      const { event, players } = await at(page, 3.2 + wave * 2.6)
      assert.equal(event.wave, wave)
      assert.equal(event.cases.length, 0)
      assert.equal(players[i].aim, -1, 'A held direction must not select the next case')
      if (held) await page.keyboard.up(held)
      const aim = cases.indexOf(event.owner)
      held = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][aim]
      await page.keyboard.down(held)
      const aiming = await at(page, 3.7 + wave * 2.6)
      for (const [j, p] of aiming.players.slice(0, aiming.humans).entries()) {
        assert.equal(p.aim, !i || j === i ? aim : -1)
      }
      await page.keyboard.press('Space')
      const locked = await at(page, 4.5 + wave * 2.6)
      assert.equal(locked.event.wave, wave)
      for (const p of locked.players.slice(0, locked.humans)) {
        assert.ok(p.locked && !p.score && !p.correct && !p.guesses)
        assert.equal(p.aim, -1)
      }
    }
    await page.keyboard.up(held)
  })
}

// PeerJS binds send at channel creation. Install before connecting but only
// delay packets during the first Crackle trial, draining in order afterward.
export function installLatency() {
  const send = RTCDataChannel.prototype.send
  let drain = 0, packets = 0
  RTCDataChannel.prototype.send = function (data) {
    if (!drain) return send.call(this, data)
    packets++
    setTimeout(() => send.call(this, data), Math.min(350, drain - Date.now()))
  }
  window.delayChannel = () => { drain = Infinity }
  window.drainChannel = async () => {
    drain = Date.now() + 350
    await new Promise(resolve => setTimeout(resolve, 400))
    drain = 0
    return packets
  }
}

async function crackle({ crew, everyone, press }) {
  await everyone(page => page.evaluate(() => window.delayChannel()))
  await everyone(async (page, i) => {
    await page.waitForFunction(() => getParty().event.token)
    // Wait through a rendered frame. Host responds later but the packet
    // from the faster guest will arrive after the local press.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
    if (!i) await page.waitForTimeout(530)
    await press(page, i)
  })
  const { players } = await at(crew[0], 2.95)
  const bands = players.slice(0, crew.length).map(p => p.claim)
  const packets = await everyone(page => page.evaluate(() => window.drainChannel()))
  console.log('First Crackle, 350 ms each way', { bands, packets })
  assert.ok(packets.every(n => n > 0))
  assert.ok(bands[0] >= 2 && bands.slice(1).every(n => n >= 0 && n < bands[0]))
  const best = Math.min(...players.map(p => p.claim).filter(c => c >= 0))
  const winners = players.flatMap((p, i) => p.claim === best ? [i] : [])
  await everyone(async page => {
    const { event, players } = await at(page, 3.8)
    assert.deepEqual(event.previous, winners)
    assert.deepEqual(players.map(p => p.score), players.map((_, i) => winners.includes(i) ? 2 : 0))
  })
}

async function molt({ crew, press }) {
  // One rival commits before the clasp. The pair wait through all four storms.
  if (crew.length > 2) await press(crew[2], 2)
  await Promise.all(crew.slice(0, 2).map(async (page, i) => {
    for (let wave = 0; wave < 4; wave++) {
      const start = 3.4 * wave
      const { event } = await at(page, start + 1)
      assert.equal(event.phase, 'latched')
      const shell = event.shells.findIndex(q => q.emblem === event.emblem)
      const key = ['ArrowLeft', 'ArrowUp', 'ArrowRight'][shell]
      await page.keyboard.down(key)
      const there = await at(page, start + 1.95)
      assert.equal(there.players[i].near, shell)
      await page.keyboard.up(key)
      await press(page, i)
      const locked = await at(page, start + 2.65)
      assert.equal(locked.players[i].anchor, shell)
    }
  }))
}

async function springtail({ everyone, press }) {
  await everyone(async (page, i) => {
    let time = .35
    for (let jump = 0; jump < 6; jump++) {
      const { event, players } = await at(page, time)
      const p = players[i]
      assert.equal(p.launch, jump)
      assert.equal(p.queued, -1)
      const kick = event.gaps[jump] !== 0
      await press(page, i, kick)
      const queued = await at(page, time + .55)
      assert.equal(queued.players[i].queued, Number(kick))
      time = (jump ? p.land : 1.8) + .25
    }
  })
}

async function lodestone({ crew: [host], approach }) {
  // Arm both pilots, then link across the middle. Other humans stay at spawn.
  await Promise.all([{ x: 0, z: 2.4 }, { x: 1.8, z: .65 }].map((point, i) =>
    approach(i, () => point, (_, d) => d < .25, .14)))
  // Turn diagonally toward Rabbit before linking. Facing straight north
  // can put a bot in the same cone when only two humans are playing.
  await host.keyboard.down('ArrowUp')
  await host.keyboard.down('ArrowRight')
  await host.waitForFunction(() => getParty().players[0].x > .43)
  await host.keyboard.up('ArrowRight')
  await host.keyboard.up('ArrowUp')
  const { players, humans } = await at(host, 2.05)
  assert.ok(players.slice(2, humans).every(p => p.out && !p.armed))
  assert.equal(players[0].target, 1)
  await host.keyboard.press('Space')
  const spring = await at(host, 2.5)
  assert.deepEqual(spring.players.slice(0, 2).map(p => p.partner), [1, 0])
  const snap = await at(host, spring.players[0].snap + .2)
  assert.ok(snap.players.slice(0, 2).every(p => p.links === 1 && p.cooldown > 0))
}

async function driveSnail(page, i, t, start, press) {
  if (i === t.owner) {
    await at(page, start + t.band + .22)
    await press(page, i)
  }
  if (i !== t.seats[0]) return
  const key = arrow(t.groove)
  await page.keyboard.down(key)
  // Flick and release for center. A held side cannot arm the next bend.
  await at(page, start + (t.groove ? 1.9 : .65))
  await page.keyboard.up(key)
}

async function shieldEmber(page, i, t, start) {
  if (i !== t.seats[0] && i !== t.owner) return
  const key = arrow(i === t.owner ? t.hail : -t.vent)
  await page.keyboard.down(key)
  await at(page, start + .8)
  if (i === t.owner) await page.keyboard.press('Space')
  await page.keyboard.up(key)
}

async function sealBubble(page, i, t, start, press) {
  if (i !== t.seats[0] && i !== t.owner) return
  const valve = i === t.owner ? 'out' : 'in'
  await at(page, start + (valve === t.first ? .75 : 1.47))
  await press(page, i, valve === 'out')
}

async function passPuck(page, i, t, start, press) {
  const striker = t.seats[0] === i
  if (striker || t.owner === i) {
    await page.keyboard.down('ArrowRight')
    await at(page, start + .8)
    if (!striker) await page.keyboard.press('Space')
    await at(page, start + 2.3)
    await page.keyboard.up('ArrowRight')
  }
  // Release to shoot up the center. Guard left to concede, then center to save.
  await at(page, start + 2.65)
  if (t.next === i) await page.keyboard.down('ArrowLeft')
  await at(page, start + 3)
  if (striker) await press(page, i)
  if (t.next === i && t.wave === 1) await page.keyboard.up('ArrowLeft')
  const { event } = await at(page, start + 3.65)
  for (const team of event.teams) {
    assert.equal(team.phase, 'shoot')
    if (i && team.seats[0] !== i) {
      assert.equal(team.aim, team.puck)
      assert.equal(team.fired, false)
      assert.equal(team.shot, null)
    }
  }
  const mine = event.teams.find(team => team.seats.includes(i))
  assert.equal(mine.puck, 1)
  assert.equal(mine.guard, t.wave === 1 ? 0 : -1)
  if (striker || i === 0) assert.ok(mine.fired && mine.aim === 0)
  await at(page, start + 4.35)
  if (t.next === i && t.wave !== 1) await page.keyboard.up('ArrowLeft')
}

async function squads(s, { crew, everyone, press }) {
  const [waves, duration, act] = {
    snail: [5, 1.8, driveSnail], ember: [4, 3.3, shieldEmber],
    lung: [5, 2.6, sealBubble], copper: [3, 4.5, passPuck]
  }[s.id]
  await everyone(async (page, i) => {
    const index = s.players[i].crew
    // A three-human lobby pairs the last human with a fallible bot.
    if (s.event.teams[index].seats.at(-1) >= crew.length) return
    for (let wave = 0; wave < waves; wave++) {
      const start = wave * duration
      const { event } = await at(page, start + .28)
      const t = event.teams[index]
      assert.equal(t.wave, wave, s.id + ' seat ' + i)
      assert.equal(t.owner, t.seats[1 + wave % (t.seats.length - 1)])
      assert.equal(t.next, t.seats[1 + (wave + 1) % (t.seats.length - 1)])
      if (i === t.seats[0] && s.id === 'snail') assert.ok(!t.moved && !t.trim, 'Fresh bend')
      if (i === t.seats[0] && s.id === 'ember') assert.ok(!t.locked && !t.lane, 'Fresh crossing')
      await act(page, i, t, start, press)
    }
  })
  const { event, players } = await at(crew[0], 13.7)
  for (const t of event.teams) {
    if (t.seats.at(-1) >= crew.length) continue
    assert.ok(t.seats.every(i => players[i].helped), s.id + ' helpers ' + t.seats)
    if (s.id === 'snail') assert.deepEqual([t.finish, t.score], [10.8, 7])
    if (s.id === 'ember') assert.deepEqual([t.embers, t.score], [2, 6])
    if (s.id === 'lung') assert.deepEqual([t.sealed, t.score], [5, 6])
    if (s.id === 'copper') {
      assert.equal(t.feeds, 3)
      if (crew.length >= 4) assert.deepEqual([t.goal, t.score], [0, 5])
    }
  }
}

export async function playObjective(s, controls) {
  const { everyone, state } = controls
  await everyone(async (page, i) => {
    const current = await state(page)
    assert.equal(current.id, s.id)
    if (i) assert.ok(!Object.hasOwn(current.event, 'private'), s.id + ' secret plan')
  })
  switch (s.id) {
    case 'choir': return choir(s, controls)
    case 'dewdrop': return dewdrop(s, controls)
    case 'hem': return hem(controls)
    case 'luggage': return luggage(controls)
    case 'lodestone': return lodestone(controls)
    case 'crackle': return crackle(controls)
    case 'molt': return molt(controls)
    case 'springtail': return springtail(controls)
    default: return squads(s, controls)
  }
}
