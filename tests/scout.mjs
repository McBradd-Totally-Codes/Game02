import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { games } from '../site/catalog.js'
import { prompt, sharedPrompt } from '../site/input.js'
import { ruleFor } from '../site/practice.js'

const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch({ args: process.platform === 'win32' ? ['--enable-gpu','--use-angle=d3d11'] : [] })
const url = process.argv[2] || 'http://localhost:8000/'
const errors = []

async function open(width, height, touch = false) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', request => errors.push(request.url()))
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }))
    const pad = { mapping: 'standard', index: 0, connected: true, axes: [0,0,0,0], buttons }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
    window.pressPad = async index => {
      for (const pressed of [true, false]) {
        buttons[index].pressed = pressed
        await new Promise(requestAnimationFrame)
      }
    }
  })
  await page.goto(url)
  await page.evaluate(async () => {
    window.read = (await import('./main.js')).getParty
    Math.random = () => 26 / 64
    await document.fonts.ready
  })
  return page
}

async function check(page, device, options = false) {
  await page.locator('#atlas[open]').waitFor()
  const s = await page.evaluate(() => read())
  const rounds = options ? s.lineup.slice(s.leg, s.leg + 2) : [s.round]
  const entries = page.locator('#chartGames > div')
  assert.equal(await entries.count(), rounds.length)
  for (const [i, id] of rounds.entries()) {
    const game = games[id], entry = entries.nth(i)
    const label = options ? ['Option A', 'Option B'][i] : 'Up next'
    assert.equal(await entry.locator('h3').innerText(), label + ' · ' + game.title)
    assert.equal(await entry.locator('p').textContent(), ruleFor(game))
    const keys = s.local ? [0,1].map(n => 'P' + (n+1) + ' · ' + sharedPrompt(game,n).replace('\n',' / ')).join('\n') : prompt(game,device)
    assert.equal(await entry.locator('span').innerText(), keys)
  }
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('#atlas,#chartGames *')].every(el =>
    el.getBoundingClientRect().height && el.scrollWidth <= el.clientWidth + 1)), 'Hidden or clipped map preview')
  assert.deepEqual(errors, [])
}

try {
  const desktop = await open(1280,720)
  const pad = button => desktop.evaluate(i => pressPad(i), button)
  await desktop.click('#solo')
  await pad(12)
  await check(desktop, 'gamepad')
  const before = await desktop.innerText('#spotInfo')
  await pad(15)
  assert.notEqual(await desktop.innerText('#spotInfo'), before)
  await pad(13)
  assert.ok(await desktop.locator('#atlas').evaluate(el => el.scrollTop > 0))
  await desktop.keyboard.press('ArrowUp')
  await check(desktop, 'keyboard')
  await desktop.mouse.move(500, 400)
  await check(desktop, 'mouse')
  await pad(1)
  assert.ok(await desktop.locator('#atlas').isHidden())
  await desktop.click('#exit')
  await desktop.click('#local')
  await desktop.keyboard.press('g')
  await check(desktop, 'keyboard')
  await desktop.close()

  const phone = await open(320,568,true)
  await phone.tap('#openRules')
  await phone.locator('#variants button').nth(1).tap()
  await phone.tap('#solo')
  await phone.tap('#chartButton')
  await check(phone, 'touch', true)
  await phone.tap('#atlas button')
  const choose = i => phone.tap('#pilot1 [data-choice="' + i + '"]')
  await choose(0)
  await phone.tap('#pilot1 .gear')
  await phone.tap('#roll')
  await phone.waitForFunction(() => read().board.stage === 'vote')
  await phone.tap('#chartButton')
  await phone.setViewportSize({ width: 480, height: 275 })
  await check(phone, 'touch', true)
  await phone.locator('#chartGames span').last().tap()
  assert.ok(await phone.locator('#atlas').evaluate(el => el.scrollTop > 0))
  await phone.tap('#atlas button')
  await choose(1)
  await phone.waitForFunction(() => read().board.stage === 'land')
  await phone.tap('#chartButton')
  await check(phone, 'touch')
  await phone.locator('#atlas').waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  console.log('Map preview passed with keyboard, mouse, gamepad, shared keys and touch before and after a Charted vote')
} finally {
  await browser.close()
}
