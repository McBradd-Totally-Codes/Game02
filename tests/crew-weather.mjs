import assert from 'node:assert/strict'
import { pilotResult } from '../site/round-results.js'
import { spouts } from '../site/challenges/trials.js'
import { tunnels } from '../site/challenges/outposts.js'

export const weather = new Set([
  'faultline', 'knuckle', 'gimbal', 'vane',
  'inlay', 'caliper', 'whisker', 'spritz',
  'gondola', 'vapor', 'tiller', 'warren'
])

export function checkWeatherReset(s) {
  for (const p of s.players) {
    for (const key of ['fin', 'hop', 'planted', 'fellAt', 'trace', 'dishes', 'locked', 'warning',
      'preview', 'tray', 'caught', 'pump', 'cut']) {
      assert.ok(!Object.hasOwn(p, key), key + ' survived the board transition')
    }
  }
}

async function at(page, time) {
  const sample = await page.waitForFunction(time => {
    const s = getParty()
    if (s.phase !== 'play' || s.event.time >= time) return s
  }, time)
  const s = await sample.jsonValue()
  assert.equal(s.phase, 'play', s.id + ' missed ' + time)
  return s
}

// Real stick gestures on the phone, including the lift which sends neutral.
// A fresh contact begins on the left half, clear of the board and action buttons.
async function steer(page, phone, x, z, moveAt) {
  if (phone) {
    const session = await page.context().newCDPSession(page)
    const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const origin = { x: 90, y: 380 }
    await send('touchStart', origin)
    if (moveAt != null) await at(page, moveAt)
    await send('touchMove', { x: origin.x + 52 * x, y: origin.y + 52 * z })
    return async () => {
      await send('touchEnd')
      await session.detach()
    }
  }
  const keys = []
  if (x) keys.push(x > 0 ? 'ArrowRight' : 'ArrowLeft')
  if (z) keys.push(z > 0 ? 'ArrowDown' : 'ArrowUp')
  for (const key of keys) await page.keyboard.down(key)
  return async () => {
    for (const key of keys) await page.keyboard.up(key)
  }
}

function hidden(s, i) {
  if (i) assert.ok(!Object.hasOwn(s.event, 'private') && !Object.hasOwn(s, 'seed'))
  if (!['whisker', 'spritz'].includes(s.id)) return
  assert.notEqual(s.event.phase, 'reveal')
  for (const [seat, p] of s.players.entries()) {
    assert.deepEqual([p.claim, p.tick, p.choice, p.won], [-2, -1, -1, false])
    if (s.id === 'spritz' && i && i !== seat) assert.deepEqual(p.aim, { x: 0, z: 0 })
  }
}

async function whisker({ crew, everyone, press }) {
  // A warm-up press has no effect. One early edge warns, a second forfeits.
  await everyone((page, i) => press(page, i))
  await everyone(async page => {
    const { players, event } = await at(page, 5.25)
    assert.equal(event.phase, 'cold')
    assert.ok(players.every(p => !p.warning && !p.locked))
  })
  await everyone(async (page, i) => {
    if (i === 0 || i === 2) await press(page, i)
    if (i === 2) await press(page, i, true)
  })
  const cold = await at(crew[0], 6)
  assert.ok(cold.players[0].warning && !cold.players[0].locked)
  if (crew.length > 2) assert.ok(cold.players[2].warning && cold.players[2].locked)

  await everyone(page => page.evaluate(() => window.delayChannel()))
  await everyone(async (page, i) => {
    const start = await page.waitForFunction(() => {
      const { event } = getParty()
      if (event.token && event.phase === 'live') return { bend: event.bend }
    })
    if (i === 2) return
    const { bend } = await start.jsonValue()
    await page.waitForTimeout(i % 2 ? 270 : 410)
    await press(page, i, bend)
    if (i === 0) {
      const first = await page.waitForFunction(() => {
        const s = getParty()
        if (s.players[0].locked || s.event.phase === 'transit') return s.players
      })
      const [host, guest] = await first.jsonValue()
      assert.ok(host.locked && !guest.locked, 'The host should lock before the delayed guest arrives')
    }
  })
  await everyone(async (page, i) => {
    const sample = await page.waitForFunction(() => {
      const s = getParty()
      if (s.event.phase === 'transit' || s.event.phase === 'reveal') return s
    })
    const s = await sample.jsonValue()
    hidden(s, i)
    assert.ok(s.players.slice(0, s.humans).every(p => p.locked))
  })
  const packets = await everyone(page => page.evaluate(() => window.drainChannel()))
  assert.ok(packets.every((n, i) => i === 2 || n > 0))
  const reveal = await crew[0].waitForFunction(() => {
    const s = getParty()
    if (s.event.phase === 'reveal') return s.players.map(p => p.claim)
  })
  const claims = await reveal.jsonValue()
  console.log('Whisker, 350 ms each way', { claims, packets })
  assert.ok(claims[1] >= 0 && claims[1] < claims[0])
}

async function spritz({ crew, everyone, press }) {
  const scores = crew.map(() => 0)
  for (let wave = 0; wave < 5; wave++) {
    const time = 1 + wave * 2.6
    const faster = wave % 2 ? crew.length - 1 : 0
    await everyone(async (page, i) => {
      const s = await at(page, time + .1)
      assert.equal(s.event.wave, wave)
      // Only the designated sprayer aims at the crack. The rest submit
      // a real shot at the neighbouring spout so a miss cannot win a race.
      const { x, z } = spouts[(s.event.crack + Number(i !== faster)) % spouts.length]
      const release = await steer(page, i === crew.length - 1, x, z)
      await page.waitForTimeout(540)
      await release()
      await press(page, i)
      const locked = await at(page, time + 1.85)
      hidden(locked, i)
      assert.ok(locked.players.slice(0, crew.length).every(p => p.locked))
    })
    const { players, event } = await at(crew[0], time + 2.41)
    assert.equal(event.phase, 'reveal')
    const humans = players.slice(0, crew.length)
    humans.forEach((p, i) => {
      assert.ok(p.tick >= 0, 'Missing spray from pilot ' + i)
      assert.equal(p.claim, i === faster ? p.tick : -1)
    })
    const best = Math.min(...players.filter(p => p.claim >= 0).map(p => p.claim))
    humans.forEach((p, i) => {
      if (p.claim === best) scores[i]++
      assert.equal(p.score, scores[i])
    })
  }
  // In small rooms a bot may beat either human to a crack.
  if (crew.length >= 4) assert.deepEqual(scores, crew.map((_, i) => i === 0 ? 3 : i === crew.length - 1 ? 2 : 0))
}

async function vane({ crew, everyone }) {
  const arrows = [[0, -1], [1, 0], [0, 1], [-1, 0]]
  await everyone(async (page, i) => {
    const phone = i === crew.length - 1
    let release
    for (let wave = 0; wave < 4; wave++) {
      const start = wave * 3.5
      const s = await at(page, start + .26)
      assert.equal(s.event.wave, wave)
      assert.equal(s.players[i].fin, -1, 'A held fin cannot commit on the next gust')
      if (release) await release()
      const { event } = await at(page, start + 1.2)
      const wrong = (event.wind + 1) % 4
      const lift = await steer(page, phone, ...arrows[wrong])
      assert.equal((await at(page, start + 1.62)).players[i].fin, wrong)
      await lift()
      release = await steer(page, phone, ...arrows[event.wind])
      const after = await at(page, start + 2.65)
      assert.equal(after.event.phase, 'transit')
      assert.equal(after.players[i].fin, event.wind)
    }
    await release()
  })
}

async function inlay({ crew, everyone }) {
  // Draw along the first straight, lift the nozzle, then verify the
  // score stays provisional and the release stops the authoritative tool.
  await everyone(async (page, i) => {
    const release = await steer(page, i === crew.length - 1, 1, 0)
    await page.waitForTimeout(1450)
    await release()
    const p = (await at(page, 2.6)).players[i]
    assert.ok(p.next >= 7 && p.earned >= 14 && p.preview > 0)
    assert.equal(p.score, 0)
    const still = (await at(page, 3.2)).players[i]
    assert.deepEqual([still.x, still.z, still.trace], [p.x, p.z, p.trace])
  })
}

async function caliper({ crew, everyone, press }) {
  // The model differs from every initial dish. Take one step towards
  // its first dish, cycle, then check that Next didn't move the second.
  await everyone(async (page, i) => {
    const s = await at(page, .35)
    const [x, y] = s.players[i].dishes[0]
    const [u, v] = s.event.model[0]
    // Two separate keydowns can advance the first axis again if a
    // simulation step lands between them. Request exactly one stop.
    const dx = Math.sign(u - x), dy = dx ? 0 : Math.sign(v - y)
    const release = await steer(page, i === crew.length - 1, dx, -dy)
    await page.waitForTimeout(95)
    await release()
    await press(page, i)
    const p = (await at(page, 1.8)).players[i]
    assert.equal(p.dish, 1)
    assert.deepEqual(p.dishes[0], [x + dx, y + dy])
    assert.deepEqual(p.dishes.slice(1), s.players[i].dishes.slice(1))
    assert.ok(!p.score && p.preview > 0)
  })
}

async function gondola({ crew, everyone, press }) {
  // The first tray swings through the center at 2.7 s. Jump 0.7 s
  // ahead and stay there to bank exactly one unfinished crossing.
  await everyone(async (page, i) => {
    await at(page, i === crew.length - 1 ? 1.93 : 1.98)
    await press(page, i)
    const p = (await at(page, 3.1)).players[i]
    assert.equal(p.tray, 1)
    assert.ok(!p.fallen && !p.score)
  })
}

async function vapor({ crew, everyone }) {
  // The two moving shutters cancel their lateral travel for a pilot
  // boarding at 2.4 s. A late departure misses the first shutter.
  await everyone(async (page, i) => {
    const phone = i === crew.length - 1
    const late = i > 0 && !phone
    // Start the phone at neutral before the narrow two-shutter window.
    // Only the move needs to fall between response ticks 25 and 44.
    if (!phone) await at(page, late ? 1 : .55)
    const release = await steer(page, phone, 0, -1, .5)
    const { players, event } = await at(page, 3.05)
    const p = players[i]
    if (late) assert.equal(p.caught, 'water')
    else {
      const { rider, caught, caughtTick, z } = p
      assert.equal(p.rider, 0, JSON.stringify({ i, rider, caught, caughtTick, z, time: event.time }))
      assert.equal((await at(page, 6.3)).players[i].rider, 1)
      const hatch = (await at(page, 9.1)).players[i]
      assert.ok(hatch.finish && !hatch.caught && !hatch.score)
    }
    await release()
  })
}

async function faultline({ crew, approach, state }) {
  const { event: e } = await state(crew[0])
  // Sail on the bank opposite the nose. Other players stay on the rim.
  const tile = e.columnFirst ? { x: -2 * e.nose, z: 2 } : { x: -2, z: -2 * e.nose }
  await approach(0, () => tile, (_, d) => d < .48, .24)
  const { players } = await at(crew[0], 3.25)
  assert.ok(!players[0].out && players[1].out)
}

async function fold({ crew, state, press }) {
  const host = crew[0], phone = crew.at(-1)
  const { id, players, humans } = await state(host)
  const p = players[humans - 1]
  // Plant once on the host and leave it on the folding lip. The phone
  // steers radially onto the playable surface regardless of seat count.
  const release = await steer(phone, true, -p.x / 4.95, -p.z / 4.95)
  if (id === 'knuckle') {
    await at(host, .34)
    await press(host, 0)
    assert.ok((await at(host, .57)).players[0].planted)
  }
  await at(host, id === 'knuckle' ? .77 : 1.05)
  await release()
  const inside = (await at(host, 1.35)).players[humans - 1]
  assert.ok(!inside.out && Math.hypot(inside.x, inside.z) < 3.5)
  const after = await at(host, 2.55)
  assert.ok(after.players[0].out)
  // In smaller rooms a bot can knock the moving pilot off before the fold.
  if (humans === players.length) assert.equal(after.players[humans - 1].score, 5)
}

async function tiller({ crew, everyone, press }) {
  // Pump together and lean into all three bends. Coast on pulse five.
  await everyone(async (page, i) => {
    let held
    for (let wave = 0; wave < 10; wave++) {
      const { event, players } = await at(page, wave * 1.4 + .32)
      const t = event.teams[players[i].crew]
      if (t.finish) break
      assert.equal(t.wave, wave)
      const next = t.bends === 1 ? 'ArrowRight' : 'ArrowLeft'
      // The phone handles Pump while its partner takes the rudder.
      if (i !== crew.length - 1 && held !== next) {
        if (held) await page.keyboard.up(held)
        await page.keyboard.down(next)
        held = next
      }
      if (wave !== 4) await press(page, i)
    }
    if (held) await page.keyboard.up(held)
  })
  const s = await at(crew[0], 13.6)
  assert.ok(s.players.slice(0, crew.length).every(p => p.helped))
}

async function warren({ crew, approach, press }) {
  // Split the first crew. Cover center on the odd waves, then move
  // apart for the two outer roots. Each pilot must personally prune.
  await Promise.all([[1, 0, 1, 0, 0], [null, 2, 2, 1, 2]].map(async (lanes, i) => {
    for (const [wave, lane] of lanes.entries()) {
      if (lane == null) continue
      const start = [24, 204, 384, 504, 672][wave]
      await at(crew[0], start / 60)
      await approach(i, () => tunnels[lane], (_, d) => d < .17, .10)
      await crew[0].waitForFunction(({ i, lane }) => {
        const { event, players } = getParty()
        return !players[i].cooldown && event.tick >= event.teams[0].retract[lane]
      }, { i, lane })
      await press(crew[i], i)
    }
  }))
}

export async function checkWeather(s, everyone) {
  const { id, players, event } = s
  assert.equal(event.phase, 'reveal')
  if (id === 'warren') assert.deepEqual(event.teams[0].seats.map(i => players[i].score), [6, 6])
  if (id === 'tiller') assert.ok(event.teams[0].bends >= 1 && event.teams[0].score >= 1)
  if (['faultline', 'knuckle', 'gimbal', 'vane'].includes(id)) {
    assert.ok(event.done && event.cleared && players.some(p => p.score === 5))
    const wiped = players.every(p => p.out)
    for (const p of players) assert.equal(p.score, !p.out || wiped && p.fellAt === event.finishedAt ? 5 : 0)
  }
  for (const [i, p] of players.entries()) {
    if (id === 'whisker') {
      const rival = players[i ^ 1] ?? event.rival
      const won = p.claim >= 0 && (rival.claim < 0 || p.claim <= rival.claim)
      assert.equal(p.won, won)
      assert.equal(p.score, won ? 5 : 0)
      if (i < s.humans) assert.equal(p.choice, i === 2 ? -1 : event.bend)
    }
    if (id === 'vane' && i < s.humans) assert.ok(!p.out && p.score === 5)
    if (id === 'inlay') {
      assert.equal(p.earned, [...p.quality].reduce((sum, q) => sum + Number(q), 0))
      assert.equal(p.score, Math.max(0, p.earned - Math.floor(p.waste / 24)))
    }
    if (id === 'caliper') {
      const error = p.dishes.reduce((sum, [x, y], j) =>
        sum + Math.abs(x - event.model[j][0]) + Math.abs(y - event.model[j][1]), 0)
      assert.equal(p.score, p.preview ? 32 - error : 0)
    }
    if (id === 'gondola') {
      assert.equal(p.score, p.finish ? Math.floor(p.finish / 24) === event.first ? 6 : 5 : p.tray)
      if (i < s.humans) assert.equal(p.score, 1)
    }
    if (id === 'vapor') {
      assert.equal(p.score, p.finish ? 5 : 0)
      if (i < s.humans) assert.equal(p.score, !i || i === s.humans - 1 ? 5 : 0)
    }
  }
  await everyone(async (page, i) => {
    const recap = page.locator('#outcome .pilotRecap')
    assert.ok(await recap.isVisible(), id + ' recap for pilot ' + i)
    assert.equal(await recap.innerText(), 'You · ' + pilotResult(s, i) + ' · ' + players[i].score + ' pts')
  })
}

export async function playWeather(s, controls) {
  await controls.everyone(async (page, i) => {
    const current = await controls.state(page)
    assert.equal(current.id, s.id)
    assert.equal(current.event.roundId, s.event.roundId)
    hidden(current, i)
  })
  const play = { faultline, knuckle: fold, gimbal: fold, vane, inlay, caliper, whisker, spritz,
    gondola, vapor, tiller, warren }
  return play[s.id](controls)
}
