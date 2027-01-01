import assert from 'node:assert/strict'
import { games, role, seamIndex, deflectable, sparkAt } from '../site/challenges/shipyard.js'

const crew = s => s.event.teams[s.players[0].crew]
const pilot = s => s.players[0]
const distance = (p, q) => Math.hypot(q.x - p.x, q.z - p.z)

export async function shipyard({ page, game, device, swapped, read, until, point, move, act }) {
  const start = await read()
  const job = games.find(g => g.id === game).jobs[Number(swapped)]
  assert.equal(role(start, 0), job)
  assert.equal(crew(start).seats.indexOf(0), Number(swapped))
  assert.equal(pilot(start).helped, false)

  async function steer(s, target, horizontal = false) {
    const p = pilot(s)
    const dx = target.x - p.x
    const dz = horizontal ? 0 : target.z - p.z
    const length = Math.hypot(dx, dz)
    if (length < .16) return move(0, 0)
    if (device === 'mouse') return point(target.x, horizontal ? p.z : target.z)
    return move(dx / length, dz / length)
  }

  const next = s => until(q => q.event.tick >= s.event.tick + 3)

  async function tap(label) {
    assert.equal(await page.textContent('#action span'), label)
    await act()
  }

  async function tide() {
    const bell = game === 'chime'
    let s = start
    while (true) {
      const t = crew(s), p = pilot(s)
      assert.equal(t.wave, 0)
      assert.equal(t.result, '')
      const x = bell ? t.hollows[swapped ? t.shell ?? t.focus : 1] :
        swapped ? t.landing : t.pod
      const ready = bell
        ? p.moved && (swapped ? t.shell != null : t.age >= 38 && t.focus === 1)
        : swapped ? t.caught : t.age >= 36
      if (ready && Math.abs(x - p.x) < .47) break
      await steer(s, { x }, true)
      s = await next(s)
    }
    await move(0, 0)
    await tap(bell ? swapped ? 'Tune' : 'Cast' : swapped ? 'Stamp' : 'Send')
    const result = await until(q => crew(q).result !== '')
    const t = crew(result)
    assert.equal(t.wave, 0)
    assert.equal(t.result, bell ? 'tuned' : 'stamped')
    assert.equal(t.total, bell ? 1 : t.value)
    assert.ok(t.seats.every(i => result.players[i].helped))
    if (bell) {
      assert.ok(t.cast < t.tune)
      assert.equal(pilot(result).strike, swapped ? t.tune : t.cast)
    } else {
      assert.ok(t.sent <= 90 && t.caught && t.stamp >= t.sent + t.flight - 30)
      assert.equal(pilot(result).strike, swapped ? t.stamp : t.sent)
    }
  }

  async function cut() {
    let s = start
    // Work from our side inward and keep cutting through the tool recharge.
    for (let hits = 0; hits < 3;) {
      const t = crew(s), p = pilot(s)
      const live = t.seams.filter(q => q.hp)
      const target = swapped ? live.at(-1) : live[0]
      if (!target || t.release != null) {
        s = await until(q => crew(q).release == null)
        continue
      }
      if (!p.cooldown && distance(p, target) < .77 && seamIndex(t, p) === t.seams.indexOf(target)) {
        await tap('Chip')
        s = await until(q => pilot(q).strike > p.strike)
        assert.ok(pilot(s).helped)
        assert.ok(crew(s).chips > t.chips)
        assert.ok(pilot(s).cooldown > 0)
        hits++
      } else {
        await steer(s, target)
        s = await next(s)
      }
    }
  }

  async function defend() {
    let s = start
    let returns = 0
    // Keep guarding through the rally. One opening return can still
    // leave three easy leaks while the partner is recharging.
    while (s.event.ended == null && s.event.tick < 816) {
      const p = pilot(s), e = s.event
      const incoming = e.balls.filter(b => b.target === p.crew).sort((a, b) => a.end - b.end)
      const ball = incoming[0]
      const index = deflectable(s, 0)
      if (index >= 0 && p.moved && !p.cooldown && distance(p, e.balls[index]) < .84) {
        await tap('Deflect')
        s = await until(q => pilot(q).strike > p.strike)
        const returned = s.event.balls.find(b => b.start === pilot(s).strike && b.target !== p.crew)
        if (returned) {
          assert.ok(pilot(s).helped)
          assert.equal(returned.lane, pilot(s).lane)
          returns++
        }
      } else {
        // Meet the earliest incoming spark before it reaches the bot paddle.
        if (ball) {
          const intercept = Math.max(e.tick + 4, ball.end - (swapped ? 62 : 44))
          await steer(s, sparkAt(ball, intercept))
        } else await move(0, 0)
        s = await next(s)
      }
    }
    assert.ok(returns >= 2, 'Expected multiple spark returns, saw ' + returns)
  }

  try {
    if (game === 'bore') await cut()
    else if (game === 'rebound') await defend()
    else await tide()
  } finally {
    await move(0, 0)
  }

  return final => {
    const t = crew(final), p = pilot(final)
    assert.ok(p.helped)
    assert.equal(p.score, t.score)
    if (game === 'rebound') {
      const other = final.event.teams[1 - p.crew]
      assert.equal(p.score, t.leaks < other.leaks ? 5 : t.leaks === other.leaks ? 2 : 0)
      assert.equal(p.score, 5, 'Sustained returns should win this dock on the Practice seed')
    } else if (game === 'bore') {
      const points = t.finish == null ? t.chips : Math.floor(t.finish / 24) === final.event.first ? 20 : 18
      assert.equal(p.score, points)
      assert.ok(t.chips >= 3)
    } else {
      assert.equal(p.score, t.total)
      assert.ok(p.score >= 1 && p.score <= 4)
    }
  }
}
