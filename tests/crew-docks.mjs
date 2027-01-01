import assert from 'node:assert/strict'
import { pilotResult, roundDetail } from '../site/round-results.js'
import { games as pursuitGames } from '../site/challenges/pursuit.js'
import { games as shipyard } from '../site/challenges/shipyard.js'
import { games as lifelines } from '../site/challenges/lifelines.js'

export const pursuit = new Set(pursuitGames.map(g => g.id))
export const docks = new Set([...shipyard, ...pursuitGames, ...lifelines].map(g => g.id))

export function checkDockReset(s, start, count) {
  assert.equal(s.pursuitStart, start)
  assert.equal(s.pursuitCount, count || undefined)
  for (const p of s.players) {
    for (const key of ['jobWave', 'strike', 'vent', 'stream', 'parked', 'aimed', 'rescueWave',
      'bound', 'bank', 'flank', 'slot', 'liftTick']) {
      assert.ok(!Object.hasOwn(p, key), key + ' carried over to the board')
    }
  }
}

async function at(page, tick) {
  const frame = await page.waitForFunction(tick => {
    const s = getParty()
    if (s.phase !== 'play' || s.event.tick >= tick) return s
  }, tick)
  const s = await frame.jsonValue()
  assert.equal(s.phase, 'play', s.id + ' missed tick ' + tick)
  return s
}

const arrow = x => x > 0 ? 'ArrowRight' : 'ArrowLeft'
async function hold(page, key, until) {
  await page.keyboard.down(key)
  try {
    await until()
  } finally {
    await page.keyboard.up(key)
  }
}

function hidden(s, seat) {
  if (seat) {
    assert.ok(!Object.hasOwn(s, 'seed'))
    assert.ok(!Object.hasOwn(s.event, 'private'))
  }
  if (s.id === 'chorus') {
    assert.ok(!Object.hasOwn(s.event, 'presses'))
    assert.ok(s.players.every(p => !Object.hasOwn(p, 'liftTick') && !p.locked))
    if (s.event.phase !== 'reveal') assert.equal(s.event.last?.wave ?? -1, s.event.wave - 1)
  }
}

// Both human partners center up. Cast as the moving middle hollow
// crosses their station. In a trio the next receiver owns tide two.
async function chime(s, { crew, approach, press }) {
  const host = crew[0]
  const teams = s.event.teams.filter(t => t.seats[0] < s.humans)
  await Promise.all(crew.map((_, i) =>
    approach(i, q => ({ x: 0, z: q.players[i].z }), (_, d) => d < .18, .12)))
  for (let wave = 0; wave <= s.players.length % 2; wave++) {
    await host.waitForFunction(wave => {
      const t = getParty().event.teams[0]
      return t.wave > wave || t.wave === wave && Math.abs(t.hollows[1]) < .2
    }, wave)
    await Promise.all(teams.map(async t => {
      const [i] = t.seats, j = t.seats[1 + wave % (t.seats.length - 1)]
      await press(crew[i], i)
      if (!crew[j]) return
      await crew[j].waitForFunction(({ i, wave }) => {
        const s = getParty(), t = s.event.teams[s.players[i].crew]
        return t.wave > wave || t.wave === wave && t.cast != null
      }, { i, wave })
      await press(crew[j], j)
    }))
    const after = await at(host, wave * 204 + 190)
    for (const t of after.event.teams) {
      if (t.owner >= s.humans) continue
      assert.equal(t.result, 'tuned')
      assert.equal(t.total, wave + 1)
    }
  }
}

async function bore(s, { crew, approach, press }) {
  const host = crew[0]
  await Promise.all(crew.map(async (_, i) => {
    const t = s.event.teams[s.players[i].crew]
    const seam = t.seams[[0, 3, 2][t.seats.indexOf(i)]]
    await approach(i, () => seam, (_, d) => d < .45, .24)
  }))
  // Hit two distinct seams and pass one charged feed to the relief pilot.
  for (const t of s.event.teams) {
    const [a, b, c] = t.seats
    if (!crew[b]) continue
    await Promise.all([a, b].map(i => press(crew[i], i)))
    if (c == null) continue
    await crew[c].waitForFunction(i => {
      const p = getParty().players[i]
      return p.jobWave > 0 && !p.cooldown
    }, c)
    await press(crew[c], c)
  }
  const after = await at(host, 200)
  for (const t of after.event.teams) {
    if (t.seats.at(-1) >= s.humans) continue
    assert.equal(t.chips, t.seats.length)
    for (const i of t.seats) assert.ok(after.players[i].helped)
    assert.equal(new Set(t.tools.map(tool => tool.seat)).size, 2)
  }
}

async function parcelwing(s, { crew, approach, press }) {
  const host = crew[0]
  const teams = s.event.teams.filter(t => t.seats[1] < s.humans)
  await Promise.all(teams.map(({ seats: [i] }) =>
    approach(i, q => ({ x: 0, z: q.players[i].z }), (_, d) => d < .2, .14)))
  for (let wave = 0; wave <= s.players.length % 2; wave++) {
    const start = wave * 276
    await at(host, start + 42)
    await Promise.all(teams.map(async ({ seats: [i] }, index) => {
      await press(crew[i], i)
      const { event } = await at(host, start + 60)
      const t = event.teams[index]
      assert.equal(t.wave, wave)
      assert.ok(t.sent != null)
      const j = t.owner
      await approach(j, q => ({ x: t.landing, z: q.players[j].z }), (_, d) => d < .43, .27)
      await at(crew[j], t.sent + t.flight + 8)
      await press(crew[j], j)
      const after = await at(host, start + 230)
      assert.equal(after.event.teams[index].result, 'stamped')
      assert.ok(after.players[j].helped)
    }))
  }
}

async function rebound(s, { crew, approach, press }) {
  const host = crew[0]
  const incoming = s.event.balls.find(b => b.target === 0)
  await approach(0, () => ({ x: -3.8, z: incoming.lane * 1.65 }), (_, d) => d < .28, .18)
  await at(host, incoming.end - 25)
  await press(host, 0)
  const { event, players } = await at(host, incoming.end + 10)
  assert.ok(players[0].helped && players[0].jobWave > 0)
  assert.equal(event.teams[0].leaks, 0)
  if (event.teams[0].seats.length > 2) assert.ok(event.teams[0].tools.some(tool => tool.seat === 2))
}

// Steer first, then commit with neutral input. The trapper and interceptor
// use a single attempt. The crew keep their eligibility after capture.
async function chase(s, { crew, everyone, press }) {
  const host = crew[0], solo = s.event.solo
  await everyone(async (page, i) => {
    const direction = s.id === 'wake' ? s.event.low : i % 2 ? 1 : -1
    await hold(page, arrow(direction), () => at(host, 52))
  })
  const { players } = await at(host, 83)
  for (const [i, p] of players.slice(0, s.humans).entries()) {
    if (s.id === 'wake' ? i === solo : i !== solo) assert.ok(p.helped)
    assert.equal(p.vx, 0)
  }
  if (s.id === 'wake') {
    await everyone((page, i) => i === solo ? undefined : press(page, i))
    const after = await at(host, 130)
    for (const i of s.event.rivals) if (crew[i]) assert.ok(after.players[i].hit && after.players[i].helped)
  } else if (crew[solo]) {
    const tick = s.id === 'glimmer' ? 113 : 167
    await at(host, tick)
    await press(crew[solo], solo)
    const { event } = await at(host, tick + 28)
    if (s.id === 'glimmer') assert.equal(event.charges, s.event.charges - 1)
    else assert.ok(event.cut)
  }
}

async function sluice(s, { crew, everyone, press }) {
  const host = crew[0], { rivals, solo } = s.event
  // Pre-aim every chute, including the seventh operator before their turn.
  await everyone((page, i) => hold(page, arrow(rivals.indexOf(i) % 2 ? 1 : -1), () => at(host, 35)))
  for (let wave = 0; wave < 4; wave++) {
    const start = wave * 192
    const { event } = await at(host, start + 56)
    const pair = [0, 1].map(k => rivals[(wave * 2 + k) % rivals.length])
    assert.deepEqual(event.loaded, pair)
    await Promise.all(pair.filter(i => crew[i]).map(i => press(crew[i], i)))
    await at(host, start + 105)
    if (crew[solo]) await press(crew[solo], solo)
    const after = await at(host, start + 148)
    if (crew[solo]) assert.equal(after.event.stretch, wave)
    for (const i of pair) if (crew[i]) assert.equal(after.players[i].fired, wave)
  }
}

async function seedling(s, { crew, everyone, press }) {
  // Leave the seed at the dock. No guide can claim an individual win.
  const host = crew[0]
  assert.equal(s.event.gardener, 0)
  await everyone(async (page, i) => {
    if (!i) return
    await hold(page, 'ArrowRight', () => at(host, 120))
    const { players } = await at(page, 150)
    if (players[i].target >= 0) await press(page, i)
  })
  const { players } = await at(host, 180)
  assert.equal(players[0].travel, 0)
  assert.ok(players.slice(1, s.humans).every(p => p.travel > 1 && !p.vx && !p.vz))
}

async function relayreef(s, { crew, everyone, press }) {
  const host = crew[0]
  // Meet at the tips, after each rush. Stay put for the entire flight.
  await everyone(async (page, i) => {
    if (i < 4) await hold(page, arrow(i ? -1 : 1), () => at(host, 165))
  })
  for (let i = 0; i < Math.min(3, s.humans); i++) {
    const tick = 175 + 128 * i
    const before = await at(host, tick)
    assert.equal(before.event.carrier, i)
    assert.equal(before.event.target, i + 1)
    await press(crew[i], i)
    const mid = await at(host, tick + 24)
    assert.equal(mid.event.flight.to, i + 1)
    assert.equal(mid.event.carrier, -1)
    const after = await at(host, tick + 60)
    assert.equal(after.event.carrier, i + 1)
    if (crew[i + 1]) await hold(crew[i + 1], 'ArrowRight', () => at(host, tick + 123))
  }
}

async function mothrun(s, { crew, everyone }) {
  const host = crew[0]
  await everyone((page, i) => {
    const flank = s.players[i].flank
    return hold(page, flank === 2 ? 'ArrowUp' : arrow(flank ? -1 : 1), () => at(host, 78))
  })
  const { players } = await at(host, 105)
  for (const p of players.slice(0, s.humans)) {
    assert.ok(p.travel > 1.5)
    assert.deepEqual([p.vx, p.vz], [0, 0])
  }
}

// Compare the settled response ticks, not the order the packets arrived.
// The 6-tick reveal is short. The same receipt remains public next tide.
function verdict(last, wave, shoal, humans, n) {
  assert.equal(last.wave, wave)
  assert.equal(last.presses.length, n)
  for (const [i, tick] of last.presses.entries()) {
    if (wave === 2 && i === humans - 1) assert.equal(tick, null)
    else assert.ok(Number.isInteger(tick) && tick >= 0 && tick < 114, JSON.stringify(last))
  }
  const first = Math.min(...last.presses), latest = Math.max(...last.presses)
  const overlap = !last.presses.includes(null) && latest - first < 36
  assert.equal(last.tick, overlap ? latest : null)
  const caught = shoal.reduce((sum, p) =>
    sum + (overlap && Math.abs(p.tick - latest) <= 5 ? p.value : 0), 0)
  assert.equal(last.catch, caught)
  if (wave === 1) assert.ok(last.presses[1] < last.presses[0] && overlap, JSON.stringify(last))
  if (wave === 2 || wave === 3) assert.ok(!overlap)
}

async function chorus(s, { crew, everyone, press, state }) {
  const host = crew[0]
  const receipts = await everyone(async (page, i) => {
    const results = [], tokens = new Set()
    let total = 0
    // Leave the first tide undelayed. The second cue and all its replies
    // travel 350 ms each way. The host lifts after the guests locally.
    for (let wave = 0; wave < 5; wave++) {
      const start = await at(page, wave * 168)
      const { event } = start
      hidden(start, i)
      assert.equal(event.wave, wave)
      assert.equal(event.phase, 'live')
      assert.ok(event.token && !tokens.has(event.token))
      tokens.add(event.token)
      const center = event.shoal[2].tick
      if (wave !== 2 || i !== s.humans - 1) {
        const aim = wave === 1 && i ? center - 20 : wave === 3 && !i ? 9 : center - 3
        // Wait against the local cue. The first tide may already be in
        // progress when the voyage harness finishes checking the board.
        await page.waitForTimeout(Math.max(0, aim - event.tick % 168) * 1000 / 60)
        await press(page, i)
        if (!i && wave === 1) {
          const early = await at(host, 168 + center + 7)
          const [local, guest] = early.event.private.presses
          assert.ok(local != null && guest == null, 'Host should commit before the delayed guest arrives')
        }
        await page.waitForFunction(() => document.querySelector('#action').disabled)
        const locked = await state(page)
        hidden(locked, i)
        assert.equal(locked.event.wave, wave)
        assert.equal(locked.event.phase, 'live', 'Local Lift must lock before host transit')
        await press(page, i)
      }
      if (wave === 0) await page.evaluate(() => window.delayChannel())
      if (wave === 1) {
        await at(page, 168 + 120)
        assert.ok(await page.evaluate(() => window.drainChannel()) > 0)
      }
      // Sample the end even on the final step, where play can already
      // have changed to the break screen on a slow frame.
      const verdictFrame = await page.waitForFunction(wave => {
        const s = getParty()
        if (s.event.last?.wave >= wave) return s
      }, wave)
      const done = await verdictFrame.jsonValue()
      hidden(done, i)
      const last = done.event.last
      verdict(last, wave, event.shoal, s.humans, s.players.length)
      results.push(last)
      total += last.catch
      assert.equal(done.event.total, total)
      for (const p of done.players) assert.equal(p.score, total)
    }
    assert.ok(total > 0, 'At least one synchronized shoal should score')
    return results
  })
  for (const guest of receipts.slice(1)) assert.deepEqual(guest, receipts[0])
  console.log('Pearl Chorus, tide two delayed 350 ms each way', receipts[0])
}

export async function playDocks(s, controls) {
  assert.ok(s.players.every(p => !p.score && !p.helped))
  await controls.everyone(async (page, i) => {
    const current = await controls.state(page)
    assert.equal(current.id, s.id)
    assert.equal(current.event.roundId, s.event.roundId)
    hidden(current, i)
  })
  const run = { chime, bore, parcelwing, rebound, wake: chase, glimmer: chase,
    reefway: chase, sluice, seedling, relayreef, mothrun, chorus }
  await run[s.id](s, controls)
}

export async function checkDocks(s, everyone) {
  const { id, players, event: e } = s
  assert.equal(e.tick, 840)
  assert.equal(e.phase, 'reveal')
  assert.ok(!Object.hasOwn(e, 'private'))
  if (pursuit.has(id)) {
    assert.deepEqual(e.rivals, players.flatMap((_, i) => i === e.solo ? [] : [i]))
    assert.ok(e.reason && e.decided > 0 && e.decided <= 840)
    assert.ok(['solo', 'crew', null].includes(e.winner))
    if (e.winner) assert.ok(players.some(p => p.score === 5))
    if (id === 'sluice') {
      assert.equal(e.shots.length, 8)
      assert.equal(e.goals + e.blocks + e.clashes * 2, 8)
      assert.deepEqual(new Set(e.shots.map(shot => shot.seat)), new Set(e.rivals))
      assert.equal(e.winner, e.goals >= 4 ? 'crew' : players[e.solo].helped ? 'solo' : null)
    }
  }
  if (id === 'relayreef') assert.ok(e.delivered && !e.stolen)
  if (id === 'seedling') assert.ok(!players[e.gardener].home)
  for (const [i, p] of players.entries()) {
    assert.ok([p.x, p.y, p.z, p.angle].every(Number.isFinite))
    if (!p.helped) assert.equal(p.score, 0)
    if (pursuit.has(id)) assert.equal(p.score, p.helped && e.winner === (i === e.solo ? 'solo' : 'crew') ? 5 : 0)
    if (id === 'seedling') assert.equal(p.score, p.home && players[e.gardener].home ? 5 : 0)
    if (id === 'relayreef') assert.equal(p.score, p.helped && e.delivered ? 5 : 0)
    if (id === 'chorus') assert.equal(p.score, e.total)
  }
  if (id === 'rebound') assert.equal(e.teams.length, 2)
  for (const [i, t] of (e.teams ?? []).entries()) {
    if (id === 'chime' || id === 'parcelwing') assert.equal(t.score, t.total)
    if (id === 'bore') assert.equal(t.score, t.finish ? Math.floor(t.finish / 24) === e.first ? 20 : 18 : Math.min(17, t.chips))
    if (id === 'rebound') {
      const leaks = e.teams[1 - i].leaks
      const eligible = t.seats.some(j => players[j].helped)
      assert.equal(t.score, !eligible || t.leaks > leaks ? 0 : t.leaks === leaks ? 2 : 5)
    }
    if (id === 'mothrun') {
      assert.equal(t.score, t.finish ? 5 : 0)
      if (t.finish) assert.ok(t.seats.filter(j => players[j].helped).length >= 2)
    }
  }
  await everyone(async (page, i) => {
    const recap = page.locator('#outcome .pilotRecap')
    assert.ok(await recap.isVisible(), id + ' recap for pilot ' + i)
    assert.equal(await recap.innerText(), 'You · ' + pilotResult(s, i) + ' · ' + players[i].score + ' pts')
    assert.equal(await page.innerText('#outcome .roundDecision'), roundDetail(s))
  })
}
