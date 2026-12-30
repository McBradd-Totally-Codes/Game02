import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] || 'http://localhost:8000/'
const pack = Number(process.argv[3] || 0)
assert.ok([0, 1, 2, 3].includes(pack))
const browser = await chromium.launch()
const errors = []

async function player(options) {
  const page = await browser.newPage(options)
  page.on('pageerror', error => errors.push(error))
  page.on('requestfailed', request => {
    if (request.url().startsWith(url)) errors.push(request.url())
  })
  await page.goto(url)
  await page.evaluate(async () => {
    window.getParty = (await import('./main.js')).getParty
  })
  return page
}

async function phase(page, round, phase) {
  await page.waitForFunction(({ round, phase }) => {
    const party = getParty()
    return party?.round === round && party.phase === phase
  }, { round, phase })
}

async function result(page, seat) {
  await page.locator('#finish').waitFor()
  const party = await page.evaluate(() => getParty())
  assert.equal(party.phase, 'final')
  const points = party.players.map(player => player.points)
  const winners = points.flatMap((score, i) => score === Math.max(...points) ? [i] : [])
  assert.deepEqual(party.winners, winners)
  const pilot = ['Cat', 'Rabbit', 'Fox', 'Bear'][winners[0]]
  const expected = winners.length > 1 ? 'Shared VIP!' : winners[0] === seat ? 'You’re VIP!' : pilot + ' is VIP!'
  assert.equal((await page.textContent('#result')).trim(), expected)
  assert.deepEqual(party.done, [true, true, true])
  return party
}

try {
  const desktop = await player({ viewport: { width: 1024, height: 640 } })
  const phone = await player({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true
  })

  for (let i = 0; i < pack; i++) await desktop.click('#pack')
  await desktop.click('#host')
  await desktop.waitForFunction(() => /^[A-Z]{4}$/.test(document.querySelector('#code').textContent.trim()))
  const code = (await desktop.innerText('#code')).trim()
  await phone.tap('#join')
  await phone.fill('#roomCode', code)
  await phone.tap('#connect')
  await desktop.click('#start')
  const both = (round, stage) => Promise.all([phase(desktop, round, stage), phase(phone, round, stage)])
  async function land(round) {
    const choice = '[data-choice="' + round + '"]'
    await Promise.all([desktop.click(choice), phone.tap(choice)])
    for (let roll = 0; roll < 3; roll++) {
      const stage = await desktop.waitForFunction(() => {
        const party = getParty()
        return party.phase !== 'board' ? 'landed' : party.board.stage === 'roll' && 'roll'
      })
      if (await stage.jsonValue() === 'landed') break
      await desktop.click('#roll')
      await desktop.waitForFunction(() => getParty().board.stage !== 'roll')
    }
    await both(round, 'play')
    assert.equal(await desktop.evaluate(() => getParty().board.steps), 3)
  }
  if (pack === 0) {
    await land(1)
    assert.equal(await desktop.evaluate(() => getParty().players.length), 4)
    console.log('Two players and two bots landed on Laser Leap')

    const touch = await phone.context().newCDPSession(phone)
    const action = await phone.locator('#action').boundingBox()
    assert.ok(action)
    const button = { x: action.x + action.width / 2, y: action.y + action.height / 2 }
    for (let pass = 0; pass < 5; pass++) {
      const next = await desktop.waitForFunction(() => {
        const party = getParty()
        const { score, x, z } = party.players[1]
        if (score) return 'cleared'
        const gap = (Math.atan2(z, x) - party.beam + 2 * Math.PI) % (2 * Math.PI)
        return gap < 1.15 && gap > .45 && 'jump'
      })
      if (await next.jsonValue() === 'cleared') break
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [button] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await desktop.waitForFunction(() => getParty().players[1].cooldown > 0)
      await desktop.waitForFunction(() => getParty().players[1].cooldown === 0)
    }
    assert.ok(await phone.evaluate(() => getParty().players[1].score > 0))
    await both(1, 'break')
    console.log('Guest cleared the beam and scored in Laser Leap')

    await land(0)

    await desktop.keyboard.down('ArrowUp')
    await desktop.keyboard.press('Space')
    await phone.waitForFunction(() => getParty().players[0].cooldown > 0)
    await phone.waitForFunction(() => getParty().players[0].z < 1)
    await desktop.keyboard.up('ArrowUp')
    const bounds = await phone.locator('#steer').boundingBox()
    assert.ok(bounds)
    const x = bounds.x + bounds.width / 2
    const y = bounds.y + bounds.height * .6
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 65, y }] })
    await desktop.waitForFunction(() => getParty().players[1].vx > 1)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await desktop.waitForFunction(() => getParty().players.some(player => player.score > 0))
    console.log('Movement, dash, touch steering and star scores synchronized')

    await both(0, 'break')
    await land(2)
    await desktop.keyboard.down('ArrowDown')
    await desktop.keyboard.down('ArrowRight')
    await desktop.keyboard.press('Space')
    await phone.waitForFunction(() => getParty().players[0].out > 0)
    await desktop.keyboard.up('ArrowRight')
    await desktop.keyboard.up('ArrowDown')
    await phone.waitForFunction(() => getParty().players[0].out === 0)
    await phone.waitForFunction(() => getParty().radius < 5)
    console.log('Bumper Bash shrank the platform and respawned the host')
  } else {
    for (const round of [1, 0, 2]) {
      await land(round)
      assert.equal(await phone.evaluate(() => getParty().pack), pack)
      const id = await desktop.evaluate(() => getParty().id)
      if (id === 'signals') {
        await desktop.keyboard.press('Space')
        await phone.waitForFunction(() => getParty().players[0].score > 0)
      } else if (id === 'runner') {
        await desktop.waitForFunction(() => getParty().hurdle > -.8)
        await desktop.keyboard.press('Space')
        await phone.waitForFunction(() => getParty().players[0].cooldown > 0)
      } else if (id === 'balloon' || id === 'dance') {
        if (id === 'dance') await desktop.waitForFunction(() => getParty().beat > .8)
        await desktop.keyboard.press('Space')
        await phone.waitForFunction(() => getParty().players[0].score > 0)
        await desktop.waitForFunction(() => !getParty().players[0].cooldown)
        if (id === 'dance') await desktop.waitForFunction(() => getParty().beat > .8)
        await desktop.keyboard.press('Enter')
        await phone.waitForFunction(() => getParty().players[0].score > 1)
      } else if (id === 'motor' || id === 'draw') {
        await desktop.keyboard.down('ArrowLeft')
        await phone.waitForFunction(() => getParty().players[0].vx < -1)
        await desktop.keyboard.up('ArrowLeft')
      } else {
        await desktop.keyboard.down('ArrowUp')
        await desktop.keyboard.press('Space')
        await phone.waitForFunction(() => getParty().players[0].cooldown > 0)
        await desktop.keyboard.up('ArrowUp')
      }
      if (id === 'bumper') await phone.waitForFunction(() => getParty().radius < 5)
      else await desktop.waitForFunction(() => getParty().players.some(player => player.score > 0))
      console.log(id, 'played and synchronized')
      if (round !== 2) await both(round, 'break')
    }
  }

  const [host, guest] = await Promise.all([result(desktop, 0), result(phone, 1)])
  assert.deepEqual(guest, host)
  console.log('Both players saw the same VIP standings', host.players.map(player => player.points))
  await desktop.click('#again')
  await phone.tap('#again')
  await both(0, 'board')
  assert.ok(await phone.evaluate(() => getParty().players.every(player => !player.points)))
  assert.deepEqual(await phone.evaluate(() => getParty().players.map(p => p.badge)),
    host.players.map((_, i) => host.winners.includes(i)))
  await phone.tap('#exit')
  await desktop.locator('#error').waitFor()
  await phone.locator('#solo').waitFor()
  assert.deepEqual(errors, [])
  console.log('Rematch kept VIP badges, then guest left and host saw the disconnect')
} finally {
  await browser.close()
}
