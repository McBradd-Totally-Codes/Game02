import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { games } from '../site/catalog.js'
import { hasJobs, role } from '../site/challenges/index.js'
import { createPractice, replayPractice } from '../site/game.js'
import { bindings, motionHint } from '../site/input.js'
import { art, lessonFor, lessonPrompt, lessons, practiceJobs } from '../site/tutorials.js'

// A new game enters Practice and every voyage together. Keep copy, art
// and interactive jobs tied to the catalog even as the roster grows.
const ids = games.map(game => game.id).sort()
assert.ok(ids.every(id => id?.trim()))
assert.equal(new Set(ids).size, games.length)
assert.deepEqual(Object.keys(lessons).sort(), ids)
assert.deepEqual(Object.keys(art).sort(), ids)
assert.equal(new Set(Object.values(art)).size, games.length, 'Each game needs a distinct illustration')
assert.deepEqual(Object.keys(practiceJobs).sort(), ids.filter(hasJobs))

const folder = new URL('../site/lessons/', import.meta.url)
const assigned = []
for (const name of await readdir(folder)) {
  if (!name.startsWith('art-') || !name.endsWith('.js')) continue
  const { art } = await import(new URL(name, folder))
  const { lessons } = await import(new URL(name.slice(4), folder))
  assert.deepEqual(Object.keys(art).sort(), Object.keys(lessons).sort(), name)
  assigned.push(...Object.keys(lessons))
}
assert.deepEqual(assigned.sort(), ids, 'Assign each ID to exactly one lesson group')

function copy(text, limit, context) {
  assert.equal(typeof text, 'string', context)
  assert.ok(text.trim() && text === text.trim() && text.length <= limit, context + ' · ' + text)
  assert.doesNotMatch(text, /[<>\n\r]|\b(?:undefined|null|NaN)\b/, context)
}

function instructions(lines, context) {
  assert.equal(lines.length, 3, context)
  assert.equal(new Set(lines).size, 3, context)
  for (const line of lines) copy(line, 32, context)
}

function expectedRole(party, seat) {
  const { id, players, event } = party
  if (id === 'tag') return seat === party.it ? 'Chaser' : 'Runner'
  if (id === 'duet' || id === 'forge') return players[seat].role
  if (id === 'sentry') return seat === event.sentry ? 'Sentry' : 'Crew'
  if (id === 'spark') return players[seat].partner < 0 ? 'Rest' : players[seat].sender ? 'Sender' : 'Receiver'
  if (id === 'burrow') return players[seat].drill ? 'Drill' : 'Cage'
  if (id === 'snore') return seat === event.sleeper ? 'Sleeper' : 'Mice'
  if (id === 'copper') {
    const team = event.teams[players[seat].crew]
    if (team.seats.length === 3) return ['Striker', 'Feeder', 'Guard'][team.seats.indexOf(seat)]
  }
  const key = role(party, seat).toLowerCase()
  if (!key) return ''
  const aliases = { sail: 'Sailor', in: 'Inlet', out: 'Exhaust', feeder: 'Feeder + Guard' }
  return aliases[key] || key[0].toUpperCase() + key.slice(1)
}

let seats = 0, jobs = 0
for (const game of games) {
  const { id } = game
  const { aim, steps, roles = {}, roleAims } = lessons[id]
  copy(aim, 60, id)
  assert.equal(lessonFor(game).aim, aim, id + ' unassigned preview')
  if (roleAims) {
    assert.deepEqual(Object.keys(roleAims).sort(), Object.keys(roles).sort(), id)
    for (const [job, headline] of Object.entries(roleAims)) {
      copy(headline, 60, id + ' ' + job)
      assert.notEqual(headline, aim, id + ' ' + job)
    }
  }
  instructions(steps, id)
  for (const [role, lines] of Object.entries(roles)) {
    assert.ok(role.trim(), id)
    instructions(lines, id + ' ' + role)
  }
  assert.match(art[id], /^<svg\b[^>]*viewBox="0 0 320 144"[^>]*>[\s\S]+<\/svg>$/, id)
  assert.match(art[id], /lessonMotion/, id)
  assert.doesNotMatch(art[id], /<(script|foreignObject|image)\b|\s(on\w+|href|id)=|\b(undefined|null|NaN)\b/i, id)

  for (let n = 1; n <= 8; n++) {
    const party = createPractice(id, n)
    // Guests receive public data only.
    if (party.event) delete party.event.private
    const before = JSON.stringify(party)
    for (let seat = 0; seat < n; seat++) {
      const options = { party, seat, shared: false }
      const lesson = lessonFor(game, options)
      const role = expectedRole(party, seat)
      assert.equal(lesson.role, role, id)
      assert.equal(lesson.aim, roleAims?.[role] ?? aim, id)
      assert.deepEqual(lesson.steps, role ? roles[role] : steps, id + ' ' + role)
      for (const device of Object.keys(bindings)) {
        const hint = lessonPrompt(game, device, options)
        copy(hint, 100, id)
        if (id === 'copper' && role === 'Guard') {
          const next = device === 'touch' ? 'Tap Pass next play' : bindings[device][1] + ' to pass next play'
          assert.equal(hint, motionHint(game, device) + ' · ' + next)
        }
        if (device !== 'touch') continue
        assert.doesNotMatch(hint, /button|Space|Enter|click|arrows/, id)
        if (id === 'sipper') assert.equal(hint, 'Drag sideways on the left · Tap Rise or Hide')
        if (id === 'lung') assert.equal(hint, role === 'Inlet' ? 'Tap In' : 'Tap Out')
        if (id === 'snore') assert.ok(hint.endsWith(role === 'Sleeper' ? 'Tap Throw' : 'Tap Wind'))
        if (id === 'spark') assert.match(hint, /Pass when holding the spark/)
        if (id === 'copper' && role !== 'Guard') {
          assert.ok(hint.endsWith(role === 'Striker' ? 'Tap Shoot' : 'Tap Pass'))
        }
      }
      seats++
    }
    if (n === 2) {
      const pair = { party, shared: true }
      const { runs, aim: sharedAim } = lessonFor(game, pair)
      const sharedRole = expectedRole(party, 0)
      const sameRole = sharedRole === expectedRole(party, 1)
      assert.equal(sharedAim, sameRole ? roleAims?.[sharedRole] ?? aim : aim, id)
      if (id === 'chorus') {
        assert.equal(runs.length, 1)
        assert.match(runs[0].role, /P1.*First.*P2.*Second/)
        assert.deepEqual(runs[0].steps, steps)
      } else {
        assert.deepEqual(runs.map(run => run.role), [...new Set([0, 1].map(i => expectedRole(party, i)))], id)
        for (const run of runs) assert.deepEqual(run.steps, run.role ? roles[run.role] : steps, id)
      }
      const hint = lessonPrompt(game, 'keyboard', pair)
      assert.match(hint, /^P1 · .+\nP2 · .+$/, id)
      if (id === 'bellows') assert.equal(hint, 'P1 · A/D\nP2 · Left/Right')
      if (id === 'sipper') assert.equal(hint, 'P1 · A/D / Rise/Hide · Space\nP2 · Left/Right / Rise/Hide · Enter')
      if (id === 'lung') assert.equal(hint, 'P1 · In · Space\nP2 · Out · Shift')
      assert.equal(hint, lessonPrompt(game, 'touch', pair))
    }
    assert.equal(JSON.stringify(party), before, id + ' mutated the round')
  }

  if (!hasJobs(id)) continue
  const first = createPractice(id)
  const swapped = replayPractice(first, true)
  for (const [job, party] of [first, swapped].entries()) {
    const preview = lessonFor(game, { job })
    const expected = practiceJobs[id][job]
    assert.equal(preview.role, expected, id)
    assert.equal(preview.aim, roleAims?.[expected] ?? aim, id)
    assert.deepEqual(preview.steps, roles[expected], id)
    assert.deepEqual(lessonFor(game, { party }), preview, id)
    assert.deepEqual(lessonFor(game, { party: replayPractice(party) }), preview, id)
    for (const device of Object.keys(bindings)) {
      assert.equal(lessonPrompt(game, device, { party }), lessonPrompt(game, device, { job }), id)
    }
    jobs++
  }
}

console.log(games.length + ' illustrated lessons · ' + seats + ' starting seats · ' + jobs + ' solo jobs')
