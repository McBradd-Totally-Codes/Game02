import { games } from './catalog.js'
import { role } from './challenges/index.js'
import { actionLabel, bindings, jobActions, motionHint, prompt, sharedPrompt } from './input.js'
import { lessons as classic } from './lessons/classic.js'
import { lessons as first } from './lessons/first.js'
import { lessons as events } from './lessons/events.js'
import { lessons as expeditions } from './lessons/expeditions.js'
import { lessons as partners } from './lessons/partners.js'
import { lessons as objectives } from './lessons/objectives.js'
import { lessons as weather } from './lessons/weather.js'
import { lessons as docks } from './lessons/docks.js'
import { lessons as crater } from './lessons/crater.js'
import { lessons as fair } from './lessons/fair.js'
import { art as fairArt, silkArt } from './lessons/art-fair.js'
import { lessons as orchard } from './lessons/orchard.js'
import { art as orchardArt } from './lessons/art-orchard.js'
import { art as classicArt } from './lessons/art-classic.js'
import { art as firstArt } from './lessons/art-first.js'
import { art as eventsArt } from './lessons/art-events.js'
import { art as expeditionsArt } from './lessons/art-expeditions.js'
import { art as partnersArt } from './lessons/art-partners.js'
import { art as objectivesArt } from './lessons/art-objectives.js'
import { art as weatherArt } from './lessons/art-weather.js'
import { art as docksArt } from './lessons/art-docks.js'
import { art as craterArt } from './lessons/art-crater.js'

export const lessons = {
  ...classic, ...first, ...events, ...expeditions, ...partners, ...objectives, ...weather, ...docks, ...crater, ...orchard, ...fair
}
export const art = {
  ...classicArt, ...firstArt, ...eventsArt, ...expeditionsArt, ...partnersArt, ...objectivesArt, ...weatherArt, ...docksArt, ...craterArt, ...orchardArt, ...fairArt
}

export const practiceJobs = {
  snail: ['Driver', 'Sailor'], ember: ['Carrier', 'Escort'],
  lung: ['Inlet', 'Exhaust'], copper: ['Striker', 'Feeder + Guard'],
  ...Object.fromEntries(games.filter(game => game.jobs).map(game => [game.id, game.jobs]))
}

// The briefing describes the starting assignment. Read only public roles,
// never the answers, private course or bot plans in a host's event.
function assignment(game, party, seat, job) {
  if (!party) return practiceJobs[game.id]?.[job] || ''
  const player = party.players[seat]
  switch (game.id) {
    case 'tag': return party.it === seat ? 'Chaser' : 'Runner'
    case 'duet':
    case 'forge': return player.role
    case 'sentry': return party.event.sentry === seat ? 'Sentry' : 'Crew'
    case 'spark': return player.partner < 0 ? 'Rest' : player.sender ? 'Sender' : 'Receiver'
    case 'burrow': return player.drill ? 'Drill' : 'Cage'
    case 'snore': return party.event.sleeper === seat ? 'Sleeper' : 'Mice'
    case 'copper': {
      const team = party.event.teams[player.crew]
      if (seat === team.seats[0]) return 'Striker'
      if (team.owner === team.next) return 'Feeder + Guard'
      return seat === team.owner ? 'Feeder' : 'Guard'
    }
  }
  const key = role(party, seat)
  const names = { sail: 'Sailor', in: 'Inlet', out: 'Exhaust' }
  return names[key] ?? key.charAt(0).toUpperCase() + key.slice(1)
}

export function lessonFor(game, { party, seat = 0, job, shared = party?.local } = {}) {
  const { aim, steps, roles, roleAims } = lessons[game.id]
  function run(i) {
    const role = assignment(game, party, i, job ?? 0)
    return { seat: i, role, steps: roles?.[role] ?? steps }
  }
  const runs = shared ? [run(0), run(1)] : [run(seat)]
  if (shared && runs[0].role === runs[1].role) runs.pop()
  // Both cylinders lift together. Avoid making identical instructions
  // look like different tasks on the shared screen.
  if (runs.length === 2 && game.id === 'chorus') {
    runs[0].role = 'P1 · First pump / P2 · Second pump'
    runs.pop()
  }
  const first = runs[0]
  const assigned = party?.event || job != null
  const headline = assigned && runs.length === 1 ? roleAims?.[first.role] ?? aim : aim
  return { aim: headline, role: first.role, steps: first.steps, runs }
}

// Explain the tool a pilot will use, even when its button stays hidden
// until a teammate passes, a shot loads or the next turn arrives.
function tools(game, job) {
  if (game.id === 'clasp') return { ...game, primary: 'Lift / Set' }
  if (game.id === 'draft' && job === 'Operator') return { ...game, horizontal: true }
  if (game.id === 'spark') return { ...game, action: 'Pass when holding the spark' }
  if (!practiceJobs[game.id] || game.control === 'steer') return game
  if (game.id === 'snail') return { ...game, control: job === 'Driver' ? 'steer' : 'tap' }
  if (game.id === 'ember') return { ...game, control: job === 'Carrier' ? 'steer' : 'move' }
  if (game.id === 'copper') {
    if (job === 'Guard') return { ...game, action: 'Pass next play' }
    return { ...game, action: job === 'Striker' ? 'Shoot' : 'Pass' }
  }
  const action = jobActions(game)[Number(job === game.jobs[1] || job === 'Next')]
  if (action === 'Steer') return { ...game, control: 'steer', action: '' }
  return { ...game, action: action === 'Receive' ? 'Pass' : action }
}

function touchPrompt(game, event, seat) {
  if (game.control === 'choice' || game.control === 'steer') return prompt(game, 'touch', event, seat)
  if (game.control === 'echo') return 'Tap Sun or Moon'
  if (game.control === 'alternate') return 'Tap Right, then Left. Repeat'
  const sequence = { relay: 'Load, then Drop', putt: 'Aim, then Putt', choir: 'Listen, then Open', sipper: 'Rise or Hide' }
  const label = sequence[game.id] ?? actionLabel(game, event, seat)
  const move = game.control === 'move' ? motionHint(game, 'touch') + ' · ' : ''
  return move + 'Tap ' + label
}

export function lessonPrompt(game, device, { party, seat = 0, job = 0, shared = party?.local } = {}) {
  function hint(i) {
    const duty = assignment(game, party, i, job)
    // Pressing the other valve ends the team's scoring immediately.
    if (game.id === 'lung') {
      const alt = duty !== 'Inlet'
      if (shared) return sharedPrompt(game, i).split('\n')[Number(alt)]
      const name = alt ? game.secondary : game.primary
      return device === 'touch' ? 'Tap ' + name : name + ' · ' + bindings[device][alt ? 2 : 1]
    }
    const controls = tools(game, duty)
    // Practice needs both possible Snore War actions. Compass Choir and
    // Sun Sippers use both verbs over a full round.
    const event = game.id === 'snore' ? party?.event : ['choir', 'sipper'].includes(game.id) ? undefined : {}
    if (shared) {
      const keys = sharedPrompt(controls, i, event).replace('\n', ' / ')
      return game.id === 'spark' ? keys + ' when holding the spark' : keys
    }
    return device === 'touch' ? touchPrompt(controls, event, i) : prompt(controls, device, event, i)
  }
  return shared ? 'P1 · ' + hint(0) + '\nP2 · ' + hint(1) : hint(seat)
}

function element(tag, className, label) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (label) node.textContent = label
  return node
}

// Rebuild only on a new lesson or job. Changing devices updates the
// separate controls text without restarting the demonstration.
export function renderLesson(container, game, options) {
  const lesson = lessonFor(game, options)
  const root = element('div', 'lesson')
  root.dataset.lesson = game.id
  const drawing = element('div', 'lessonArt')
  drawing.setAttribute('aria-hidden', 'true')
  const pair = lesson.runs.length === 2
  drawing.innerHTML = game.id === 'silkrun' && !pair ? silkArt[lesson.role] : art[game.id]
  const runs = element('div', 'lessonRuns')
  if (pair) root.classList.add('lessonPair')
  for (const { seat, role, steps } of lesson.runs) {
    const run = element('div', 'lessonRun')
    if (role) {
      const rotating = ['tag', 'duet', 'forge', 'sentry', 'spark', 'burrow'].includes(game.id)
      const prefix = pair ? 'P' + (seat + 1) + ' · ' : rotating ? 'First turn · ' : ''
      run.append(element('div', 'lessonRole', prefix + role))
    }
    const list = element('ol', 'lessonSteps')
    list.setAttribute('role', 'list')
    for (const step of steps) list.append(element('li', '', step))
    run.append(list)
    runs.append(run)
  }
  root.append(element('div', 'lessonAim', lesson.aim), drawing, runs)
  container.classList.add('lessonHost')
  container.replaceChildren(root)
  return lesson
}
