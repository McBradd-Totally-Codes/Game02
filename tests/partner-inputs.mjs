import assert from 'node:assert/strict'

// Follow the visible targets through the same pad axes and touch stick
// as the other Practice suites. On replay deliberately aim off course.
async function aim(page, touch, steer, miss = false) {
  await steer(page, touch, ({ id, event: e, players: [p] }) => {
    const team = e.teams?.[0]
    if (id === 'jelly' || id === 'eclipse') {
      if (miss) return { x: p.x, z: team.z + 2, ease: .5, arrived: p.z > team.z + 1.8 }
      const goal = id === 'jelly' ? team.pads[team.pad] : team.moths[0]
      return { ...goal, ease: .5, arrived: p.score > 0 }
    }
    if (id === 'latch') return { x: p.target, z: p.z, ease: .7, arrived: Math.abs(p.target - p.x) < .35 }
    if (id === 'suds') {
      if (miss) return { x: 0, z: 5.3, arrived: p.z > 5 }
      return { ...e.beads[0], arrived: p.beads > 0 }
    }
    if (id === 'snore') return { x: e.posts[2], z: p.z, arrived: p.post === 2 }
    if (id === 'customs') {
      const slot = miss ? e.critter ^ 2 : e.critter
      return { ...e.burrows[slot], arrived: p.aim === slot }
    }
    if (id === 'shutter') {
      const index = (e.subject + Number(miss)) % 3
      return { ...e.bugs[index], ease: .65, arrived: p.near === index && e.age > 1.5 && e.bugs[index].open }
    }
    assert.fail('Missing steering check for ' + id)
  })
}

async function markTime(page, { action, fit }, miss) {
  await page.waitForFunction(() => getParty().event.phase === 'play')
  for (let i = 0; i <= 2; i++) {
    const cue = ['Count 3 s', 'Count 5 s', 'Marked'][i]
    await page.waitForFunction(text => document.querySelector('#cue').textContent === text, cue)
    assert.equal(await page.locator('#clock:visible,#team:visible,#path:visible,#scores:visible').count(), 0)
    for (const id of ['clock', 'team']) assert.equal(await page.textContent('#' + id), '')
    assert.equal(await page.isDisabled('#action'), i === 2)
    assert.ok(await page.evaluate(() => getParty().players.every(p => !p.score && !p.lengths)))
    if (i === 2) break
    await fit(page, 'dark-' + i, '#cue,#action,#exit,#mute')
    if (!miss) await page.waitForFunction(age => getParty().event.age >= age, i ? 7.95 : 2.95)
    await action('keyboard')
  }
  if (miss) return
  await page.waitForFunction(() => getParty().event.phase === 'reveal')
  const p = await page.evaluate(() => getParty().players[0])
  assert.equal(p.score, 6, 'Nap counts ' + p.lengths)
  assert.equal(await page.textContent('#cue'), p.lengths.map(x => x.toFixed(1)).join(' / ') + ' s')
  await fit(page, 'revealed-nap', '#cue,#clock,#team,#scores')
}

async function shoot(page, touch, { action, steer }, miss) {
  await page.waitForFunction(() => getParty().event.phase === 'play')
  await aim(page, touch, steer, miss)
  assert.ok(await page.isVisible('#action.next:enabled'))
  await action('gamepad')
  await page.locator('#action:disabled').waitFor()
  const { id, players: [p], event: e } = await page.evaluate(() => getParty())
  if (id === 'customs') {
    assert.equal(p.sent, miss ? e.critter ^ 2 : e.critter)
    assert.equal(p.score, miss ? 0 : 1)
  } else {
    assert.equal(p.photo.bug, (e.subject + Number(miss)) % 3)
    assert.equal(p.photo.open, true)
    assert.equal(p.score, miss ? 0 : 2)
  }
}

export async function playPartner(page, touch, game, helpers) {
  const { id, control } = game
  const { action, prompt, steer } = helpers
  const paired = await page.evaluate(() => !!getParty().event.teams)
  if (paired) assert.ok(await page.isVisible('#scores > .hollow:first-child'))
  if (control === 'move' || control === 'steer') {
    await prompt(page, '#moveHint', touch ? /drag/i : /point/i)
    if (game.horizontal) await prompt(page, '#moveHint', touch ? /sideways/i : /left.*right/i)
  }
  if (game.action) assert.equal(await page.textContent('#action span'), id === 'snore' ? 'Wind' : game.action)
  if (touch && control === 'choice') {
    const a = await page.locator('#action').boundingBox()
    const b = await page.locator('#alt').boundingBox()
    assert.ok(a.x + a.width < b.x)
  }
  if (id === 'jelly' || id === 'eclipse' || id === 'suds') {
    await aim(page, touch, steer)
    await prompt(page, '#moveHint', touch ? /drag/i : /stick/i)
  } else if (id === 'flutes') {
    // The opening nest needs four. Revise the stroke while the pipe is open.
    await action('mouse')
    await page.waitForFunction(() => getParty().players[0].stroke === 1)
    await action('mouse', true)
    await page.waitForFunction(() => getParty().players[0].stroke === 2)
    await page.waitForFunction(() => getParty().event.phase === 'reveal')
    const team = await page.evaluate(() => getParty().event.teams[0])
    assert.equal(team.score, 2 - Math.abs(team.target - team.sum))
  } else if (id === 'circus') {
    await page.waitForFunction(() => getParty().event.time >= getParty().event.landing - .12)
    assert.ok(await page.isVisible('#action.next:enabled'))
    await action('keyboard')
    await page.waitForFunction(() => /perfect|good/.test(getParty().event.teams[0].hit))
  } else if (id === 'latch' || id === 'snore') {
    await aim(page, touch, steer)
    assert.ok(await page.isVisible('#action.next:enabled'))
    await action('gamepad')
    if (id === 'latch') await page.waitForFunction(() => getParty().players[0].grips === 1)
    else await page.waitForFunction(() => getParty().event.toys.some(t => t.seat === 0 && t.post === 2))
  } else if (id === 'gobble' || id === 'kernels') {
    await action('keyboard')
    await page.waitForFunction(() => getParty().players[0].choice === 0)
    assert.ok(await page.isDisabled('#action') && await page.isDisabled('#alt'))
    await action('keyboard', true)
    assert.equal(await page.evaluate(() => getParty().players[0].choice), 0)
    await page.waitForFunction(() => getParty().players[0].score === 1)
  } else if (id === 'nap') await markTime(page, helpers, false)
  else if (id === 'customs' || id === 'shutter') await shoot(page, touch, helpers, false)
  else assert.fail('Missing Practice check for ' + id)
  if (paired) {
    await page.waitForFunction(() => getParty().players[0].helped)
    assert.ok(!await page.isVisible('#scores > .hollow:first-child'))
  }
}

async function missPartner(page, touch, id, helpers) {
  const { action, steer } = helpers
  if (['jelly', 'eclipse', 'suds'].includes(id)) await aim(page, touch, steer, true)
  else if (id === 'flutes') {
    // The other pilot alone cannot reach four. A late press after launch
    // must not add a stroke or carry over into the next breath.
    await page.waitForFunction(() => getParty().event.phase === 'reveal')
    await helpers.prompt(page, '#cue', /miss/i)
    assert.ok(await page.isDisabled('#action') && await page.isDisabled('#alt'))
    await action('mouse', true)
    await page.waitForFunction(() => getParty().event.wave === 1)
    assert.equal(await page.evaluate(() => getParty().players[0].stroke), 0)
  } else if (id === 'circus' || id === 'latch') {
    await action('keyboard')
    await page.waitForFunction(() => getParty().players[0].stun > 0)
    await helpers.prompt(page, '#cue', id === 'circus' ? /early/i : /miss/i)
  } else if (id === 'gobble' || id === 'kernels') {
    // Spit an empty pile, or roast the seeded first bowl that burns.
    await action('gamepad', true)
    await page.waitForFunction(() => getParty().players[0].choice === 1)
    if (id === 'kernels') await page.locator('#cue').filter({ hasText: /burn/i }).waitFor()
    else await page.waitForFunction(() => getParty().event.wave === 1)
  } else if (id === 'snore') {
    assert.equal(await page.textContent('#action span'), 'Throw')
    await action('keyboard')
    await page.waitForFunction(() => getParty().event.pillow === 1)
    assert.equal(await page.evaluate(() => getParty().players[0].played), false)
  } else if (id === 'nap') await markTime(page, helpers, true)
  else if (id === 'customs' || id === 'shutter') await shoot(page, touch, helpers, true)
  else assert.fail('Missing replay check for ' + id)
}

async function results(page, { fit, finish }, game, miss) {
  const score = await finish(page)
  assert.equal(score === 0, miss, game.title + ' scored ' + score)
  const { players, winners, event: e } = await page.evaluate(() => getParty())
  if (e.teams) {
    const team = e.teams[0]
    assert.equal(players[0].helped, !miss)
    assert.match(await page.textContent('#next'), new RegExp('Team 1 .*' + team.score + ' pts'))
  }
  if (!miss && game.id === 'snore') console.log(page.viewportSize().width, game.title, 'scored', score)
  const best = Math.max(...players.map(p => p.score))
  assert.deepEqual(winners, players.flatMap((p, i) => best && p.score === best ? [i] : []))
  const title = await page.textContent('#result')
  for (const [i, p] of players.entries()) {
    const row = '#totals .p' + i
    assert.equal(await page.textContent(row + ' b'), p.score + ' pts')
    if (e.teams) {
      const team = e.teams[p.crew]
      assert.equal(p.score, p.helped ? team.score : 0)
      assert.ok((await page.textContent(row)).includes('Team ' + (p.crew + 1)))
    }
    if (game.id === 'snore') {
      const sleeper = i === e.sleeper
      assert.ok((await page.textContent(row)).includes(sleeper ? 'Sleeper' : 'Mice'))
      assert.equal(p.score, p.played ? 2 + Math.sign(e.meter) * (sleeper ? -1 : 1) : 0)
    }
  }
  if (!best) assert.equal(title, 'No score')
  else if (e.teams) {
    const teams = new Set(winners.map(i => players[i].crew))
    assert.equal(title, teams.size > 1 ? 'Teams tied!' : 'Team ' + (players[winners[0]].crew + 1) + ' wins!')
  } else if (game.id === 'snore') {
    assert.equal(title, e.meter > 0 ? 'Mice win!' : e.meter < 0 ? 'Sleeper wins!' : 'Sides tied!')
  } else {
    const [first] = winners
    const race = players[first].won && ['latch', 'gobble'].includes(game.id)
    if (winners.length > 1) {
      const bubbles = game.id === 'suds' && players[first].won
      assert.equal(title, race ? 'First place tie!' : bubbles ? 'Bubbles tied!' : 'Round tied!')
    } else {
      const pilot = ['You', 'Rabbit', 'Fox', 'Bear'][first]
      assert.ok(title.startsWith(pilot))
      assert.match(title, race ? /first!/i : /wins?!/i)
    }
  }
  await fit(page, (miss ? 'miss-' : 'results-') + game.id, '#result,#totals,#next,#again,#home')
}

export async function replayPartner(page, touch, game, helpers) {
  const { pick, fit, play, hud } = helpers
  await results(page, helpers, game, false)
  assert.equal(await page.textContent('#again'), 'Replay')
  // Switch from a mouse to the sleeper to check both role prompts.
  if (game.id === 'snore') await page.evaluate(() => { Math.random = () => 126 / 256 })
  const viewport = page.viewportSize()
  await pick('#again')
  const rotate = touch && viewport.width < viewport.height
  if (rotate) await page.setViewportSize({ width: viewport.height, height: viewport.width })
  await play(page, game.id)
  if (game.id === 'snore') await page.evaluate(() => { Math.random = () => 3 / 16 })
  assert.deepEqual(await page.locator('#scores b').allTextContents(), ['0', '0', '0', '0'])
  await fit(page, 'replay-' + game.id, hud)
  await missPartner(page, touch, game.id, helpers)
  await results(page, helpers, game, true)
  await pick('#home')
  if (rotate) await page.setViewportSize(viewport)
}
