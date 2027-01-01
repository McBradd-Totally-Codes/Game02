import assert from 'node:assert/strict'
import { games } from '../site/catalog.js'

// Exercise the visible controls on every connected client. The last seat
// uses a phone. All remaining seats use their own keyboard.
export async function onlineBrief(crew, leg, stagger = false) {
  const everyone = fn => Promise.all(crew.map(fn))
  const last = crew.length - 1
  const snapshots = await everyone(async page => {
    await page.waitForFunction(leg => {
      const s = getParty()
      return s?.phase === 'brief' && s.leg === leg && !document.querySelector('#briefing').hidden
    }, leg)
    return page.evaluate(() => {
      const $ = selector => document.querySelector(selector)
      const { id, round, voyageId, readySeats, humans, remaining, event, seed } = getParty()
      return {
        id, round, voyageId, readySeats, humans, remaining,
        private: seed != null || !!event?.private || !!event?.picks,
        title: $('#briefTitle').textContent,
        you: [...document.querySelectorAll('#briefCrew [data-seat]')].map(p => p.textContent).indexOf('You'),
        count: $('#briefCrew').childElementCount,
        enabled: !$('#ready').disabled && !!$('#ready').getClientRects().length
      }
    })
  })
  const first = snapshots[0]
  assert.ok(first.voyageId)
  for (const [i, view] of snapshots.entries()) {
    assert.equal(view.voyageId, first.voyageId)
    assert.equal(view.round, first.round)
    assert.equal(view.id, games[first.round].id)
    assert.equal(view.title, games[first.round].title)
    assert.equal(view.count, crew.length)
    assert.equal(view.humans, crew.length)
    assert.equal(view.you, i)
    assert.ok(view.enabled)
    assert.ok(view.remaining > 0 && view.remaining <= 30)
    assert.deepEqual(view.readySeats, Array.from({ length: Math.max(4, crew.length) }, (_, j) => j >= crew.length))
    if (i) assert.equal(view.private, false)
  }

  if (stagger) {
    await Promise.all(crew.slice(0, last).map(page => page.keyboard.press('Space')))
    // Duplicates from both the host and a guest must not cover the phone.
    await crew[0].keyboard.press('Space')
    await crew[1].keyboard.press('Space')
    await everyone(async (page, i) => {
      await page.waitForFunction(last => {
        const s = getParty()
        return s.phase === 'brief' && s.readySeats.every((v, seat) => v === (seat !== last)) &&
          document.querySelectorAll('#briefCrew .confirmed').length === last
      }, last, { timeout: 5000 })
      assert.equal(await page.isDisabled('#ready'), i !== last)
      assert.equal(await page.textContent('#briefStatus'), last + ' of ' + crew.length + ' ready')
    })
    await crew[last].tap('#ready')
  } else {
    await everyone((page, i) => i === last ? page.tap('#ready') : page.keyboard.press('Space'))
  }
  // A missing confirmation must fail here, before the fallback could fire.
  await everyone(page => page.waitForFunction(leg => {
    const s = getParty()
    return s.phase === 'ready' && s.leg === leg && !s.readySeats && document.querySelector('#briefing').hidden
  }, leg, { timeout: 5000 }))
}
