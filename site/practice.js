import { games } from './catalog.js'
import { familyFor } from './challenges/index.js'
import { bindings, jobActions, jobBindings, motionHint, prompt } from './input.js'
import { lessonPrompt, practiceJobs, renderLesson } from './tutorials.js'

export { practiceJobs }

const groups = {
  all: ['All', 'M2 2h9v9H2zM13 2h9v9h-9zM2 13h9v9H2zM13 13h9v9h-9z'],
  brain: ['Brain', 'M3 5h6a3.2 3.2 0 1 1 6 0h6v6a3.2 3.2 0 1 0 0 6v5H3v-6a3.2 3.2 0 1 0 0-6Z'],
  flight: ['Flight', 'M1 9 23 1l-8 22-4-10 8-8-10 7Z'],
  crew: ['Crew', 'M12 2a4 4 0 1 0 .01 0M4 6a3 3 0 1 0 .01 0M20 6a3 3 0 1 0 .01 0M6 22v-4a6 6 0 0 1 12 0v4ZM0 20v-3q0-4 6-4-2 2-2 7Zm24 0v-3q0-4-6-4 2 2 2 7Z'],
  clash: ['Clash', 'M2 1l5 1 11 12 2-2 2 2-3 3 4 4-2 2-4-4-3 3-2-2 2-2L3 6ZM22 1l-1 5-5 5-3-4 4-5ZM8 13l3 3-1 2 2 2-2 2-3-3-4 4-2-2 4-4-3-3 2-2 2 2Z'],
  survival: ['Survival', 'M12 1 2 5v6c0 6 6 10 10 12 4-2 10-6 10-12V5ZM11 17l-5-5 2-2 3 3 5-6 2 2Z'],
  sport: ['Sport', 'M5 2h14v2h4v3a7 7 0 0 1-6 7l-3 2v3h4v3H6v-3h4v-3l-3-2a7 7 0 0 1-6-7V4h4Zm0 4H3q0 4 3 5Zm14 0-1 5q3-1 3-5Z'],
  puzzle: ['Puzzle', 'M1 12 12 1l11 11-11 11ZM6 12l6 6 6-6-6-6ZM9 12l3-3 3 3-3 3Z'],
  rescue: ['Rescue', 'M12 1a11 11 0 1 0 .01 0M12 7a5 5 0 1 1-.01 0M4 7l3-3 3 3-3 3ZM14 17l3-3 3 3-3 3ZM17 4l3 3-3 3-3-3ZM7 14l3 3-3 3-3-3Z'],
  tactics: ['Tactics', 'M2 3h8l4 5-4 5H2l4-5ZM10 11h8l4 5-4 5h-8l4-5Z'],
  racing: ['Racing', 'M2 2h2v21H2ZM5 2h6v5H5ZM11 7h6v5h-6ZM17 2h6v5h-6ZM5 12h6v5H5ZM17 12h6v5h-6Z'],
  partners: ['Partners', 'M7 2a4 4 0 1 0 .01 0M17 2a4 4 0 1 0 .01 0M1 21v-4a7 7 0 0 1 14 0v4ZM17 21v-4q0-4-3-6 9-2 9 6v4Z'],
  showdown: ['Showdown', 'M1 4h7l5 7-4 5H1l5-6ZM23 20h-7l-5-7 4-5h8l-5 6Z'],
  instinct: ['Instinct', 'M12 2Q5 2 5 9Q5 12 9 16H15Q19 12 19 9Q19 2 12 2M9 18H15V20H9ZM10 21H14L12 23Z'],
  fieldwork: ['Fieldwork', 'M12 1a11 11 0 1 0 .01 0M12 4a8 8 0 1 1-.01 0M18 6l-4 8-8 4 4-8Z'],
  finals: ['Finals', 'M2 2h3v20H2ZM6 3h16l-5 5 5 5H6Z'],
  squads: ['Squads', 'M2 3h5v6h10V3h5v9l-10 10L2 12ZM8 12l4 4 4-4Z'],
  tremors: ['Tremors', 'M1 11h5l3-10 5 16 2-6h7v3h-5l-4 10L9 9l-1 5H1Z'],
  trials: ['Trials', 'M12 1a11 11 0 1 0 .01 0M12 4a8 8 0 1 1-.01 0M12 7a5 5 0 1 0 .01 0M12 10a2 2 0 1 1-.01 0'],
  outposts: ['Outposts', 'M3 6h3v3h4V6h4v3h4V6h3v6l-2 2v8h-5v-5a2 2 0 0 0-4 0v5H5v-8l-2-2ZM11 1l9 2-9 2Z'],
  shipyard: ['Shipyard', 'M5 1h3v12H5zM16 1h3v12h-3zM1 6h22v4H1zM1 15h22l-4 6H5z'],
  pursuit: ['Pursuit', 'M1 3h6l8 9-8 9H1l8-9ZM10 3h6l8 9-8 9h-6l8-9Z'],
  lifelines: ['Lifelines', 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z'],
  rimworks: ['Rimworks', 'M1 21 8 8h8l7 13ZM10 10l-2 6 4-2 4 2-2-6ZM6 2l4 4H7L3 2ZM11 1h2v5h-2ZM15 6l3-4h3l-4 4Z'],
  prospectors: ['Prospectors', 'M7 2h10l6 7L12 22 1 9ZM5 8h4l2-4H8ZM13 4l2 4h4l-3-4ZM5 10l6 8-2-8ZM15 10l-2 8 6-8Z'],
  hollows: ['Hollows', 'M1 21V11L7 3h10l6 8v10h-5v-9l-3-4-2 6-3-5-4 5v7Z'],
  runways: ['Runways', 'M2 22 9 2h2L6 22ZM13 2h2l7 20h-4ZM11 5h2v3h-2ZM11 11h2v4h-2ZM11 18h2v4h-2Z'],
  forage: ['Forage', 'M12 9C6 10 4 6 4 2Q11 2 12 7Q13 2 20 2Q20 9 13 9V11C24 6 21 22 14 22H10C3 22 0 6 11 11V9Z'],
  squalls: ['Squalls', 'M2 6H12a2 2 0 1 0-2-2H7a5 5 0 1 1 5 5H2ZM2 11H18a2 2 0 1 1-2 2H2ZM2 15H11a4 4 0 1 1-4 4h2a2 2 0 1 0 2-2H2Z'],
  loomhouse: ['Loomhouse', 'M4 2H7V6H17V2H20V22H17V18H7V22H4ZM7 8V10H17V8ZM7 13V16H17V13ZM10 2H14V5H10ZM10 19H14V22H10Z'],
  fairground: ['Fairground', 'M12 1 23 11H1ZM3 12H7V21H3ZM17 12H21V21H17ZM10 12H14V17H10ZM1 20H23V23H1Z'],
  masque: ['Masque', 'M1 4Q6 7 12 5Q18 7 23 4V10Q22 20 12 21Q2 20 1 10ZM4 9Q5 15 10 12Q9 9 4 9ZM20 9Q15 9 14 12Q19 15 20 9Z'],
  classic: ['Classics', 'M12 1l3.5 7 7.5 1-5.5 5.5 1.5 8L12 19l-7 3.5 1.5-8L1 9l7.5-1Z']
}

const family = game => familyFor(game.id) || 'classic'
const badge = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path fill-rule="${['rescue', 'fieldwork', 'squads', 'rimworks', 'prospectors', 'loomhouse', 'masque'].includes(key) ? 'evenodd' : 'nonzero'}" d="${groups[key][1]}"/></svg>${groups[key][0]}`

const rules = {
  stars: 'Run over gold stars for a point each. Dash through a cluster or bump a rival away from the next star.',
  laser: 'Jump just before the beam reaches you. Each clean pass scores one point. A hit briefly stops you.',
  bumper: 'Dash into a rival to knock them off the shrinking platform. Each knockout scores one point. Fall on your own and lose a point, down to zero.',
  fishing: 'Swim close to a fish and tap to catch it for one point. Watch where it reappears across the pool.',
  signals: 'Tap on green for one point per step. Tapping on red briefly freezes you. Stop as the light changes.',
  balloon: 'Alternate buttons to pump up your balloon. Each correct pump scores one point. Follow the glowing button.',
  tag: 'Chase a rival when you’re it. Tag them up close for one point and they become the chaser. If nobody tags, the role passes on its own.',
  runner: 'Jump as the hurdle approaches your feet. Each clear jump earns one point. Wait for the next hurdle if you miss.',
  dance: 'Tap once per beat for one point. Alternate buttons and watch for the glow. If you miss, try the same button on the next beat.',
  motor: 'Your cart moves on its own. Steer through each highlighted gate for one point. Aim for the next gate as soon as you score.',
  draw: 'Your pencil moves on its own. Steer through each highlighted point in order. Score one per point and keep tracing after the star closes.',
  shelter: 'Get inside either shield circle before each solar flash. Score one point for every flash you survive. Dash to reach cover in time.',
  relay: 'Tap near a fuel cell in the center to pick it up. Tap again at any outer dock to deliver it for one point. Return to the center for more.',
  echo: 'Memorize the Sun and Moon symbols. When they disappear, enter them in order, including repeats. Each correct symbol scores one point. A mistake skips that symbol.',
  meteors: 'Stay outside the red circles when the meteors land. Each wave you dodge earns one point. Dash into open space before impact.',
  precision: 'Tap as the needle crosses the bullseye for two points. The outer band earns one point. A miss scores zero and locks you out briefly.',
  turf: 'Walk over pads to paint them. Use Pulse to claim nearby pads at once. Every two seconds, score one point for each pad you own.'
}

export function ruleFor(game) {
  return game.rule || rules[game.id]
}

function jobPreview(game, device) {
  const actions = game.id === 'draft' ? ['Sideways', 'Free'] : jobActions(game)
  const keys = jobBindings(game, motionHint(game, device), bindings[device][1])
  const helmet = `<svg aria-hidden="true" viewBox="0 0 24 24">
    <path fill="currentColor" d="M2 13a10 10 0 0 1 20 0v5l-5 4H7l-5-4Z"/>
    <rect fill="var(--ink)" x="6" y="8" width="16" height="10" rx="5"/>
    <path fill="none" stroke="white" stroke-width="2" stroke-linecap="round" d="M12 12v2m5-2v2"/>
  </svg>`
  const position = i => game.id === 'chorus' ? ' pump' : i ? '' : ' first'
  return `<span class="jobPair">${game.jobs.map((job, i) =>
    `<span>${helmet}${job}${position(i)} · ${actions[i]}</span>`).join(' ')}</span>
    ${keys} · Swap jobs after play`
}

export function mountPractice({ start, back }) {
  const guide = document.getElementById('practiceGuide')
  guide.innerHTML = `
    <div class="practicePanel">
      <div class="practiceHead">
        <button class="paper" id="practiceBack">Back</button>
        <h2>Practice</h2>
        <span id="practiceCount" role="status"></span>
      </div>
      <div class="practiceFilters" role="group" aria-label="Filter games">
        ${Object.keys(groups).map(key => `
          <button data-practice-filter="${key}">${badge(key)}</button>
        `).join('')}
      </div>
      <div class="practiceList" role="group" aria-label="Choose a minigame">
        ${games.map((game, index) => `
          <button data-practice-round="${index}" data-goal="${game.goal}" aria-label="${game.title}" aria-pressed="false">${game.title}</button>
        `).join('')}
      </div>
      <section class="practiceDetails" aria-live="polite" aria-labelledby="practiceTitle">
        <div class="practiceHeading">
          <h2 id="practiceTitle"></h2>
          <span id="practiceRole"></span>
          <div class="practiceMeta"><span id="practiceFamily"></span>Solo with 3 bots</div>
        </div>
        <div class="practiceInfo" tabindex="-1">
          <div id="practiceLesson"></div>
          <div id="practiceReference" hidden>
            <p id="practiceRules"></p>
            <p id="practiceControls"></p>
          </div>
        </div>
        <p id="practicePrompt"></p>
      </section>
      <div class="practiceActions">
        <button class="gold" id="practiceStart">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3Q5 1 7 2L22 11Q24 12 22 13L7 22Q5 23 5 21Z"/></svg>
          Play <small>14 sec</small>
        </button>
        <button class="paper" id="practiceMore" aria-controls="practiceReference" aria-expanded="false">Rules</button>
      </div>
    </div>`

  const buttons = [...guide.querySelectorAll('[data-practice-round]')]
  const list = guide.querySelector('.practiceList')
  const strip = guide.querySelector('.practiceFilters')
  const filters = [...guide.querySelectorAll('[data-practice-filter]')]
  const count = guide.querySelector('#practiceCount')
  const category = guide.querySelector('#practiceFamily')
  const title = guide.querySelector('#practiceTitle')
  const role = guide.querySelector('#practiceRole')
  const info = guide.querySelector('.practiceInfo')
  const lesson = guide.querySelector('#practiceLesson')
  const quickKeys = guide.querySelector('#practicePrompt')
  const reference = guide.querySelector('#practiceReference')
  const more = guide.querySelector('#practiceMore')
  const description = guide.querySelector('#practiceRules')
  const hints = guide.querySelector('#practiceControls')
  let selected = 0
  let device = 'keyboard'
  const navigating = () => device === 'keyboard' || device === 'gamepad'

  function revealFilter(button) {
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  // Keep the selected filter and game in view when a phone rotates.
  new ResizeObserver(() => {
    const active = strip.querySelector(':focus') || strip.querySelector('[aria-pressed=true]')
    if (active) revealFilter(active)
  }).observe(strip)
  new ResizeObserver(() => {
    if (!guide.hidden) buttons[selected].scrollIntoView({ block: 'nearest' })
  }).observe(list)

  function setDevice(next) {
    device = bindings[next] ? next : 'keyboard'
    const game = games[selected], jobs = practiceJobs[game.id]
    quickKeys.textContent = lessonPrompt(game, device)
    if (game.jobs) {
      hints.innerHTML = jobPreview(game, device)
      return
    }
    const first = game.id === 'snail' || game.id === 'ember' ? { ...game, control: 'steer' } : game
    hints.textContent = (jobs ? jobs[0] + ' first · Swap jobs after play. ' : '') + prompt(first, device)
  }

  function showRules(open) {
    lesson.hidden = quickKeys.hidden = open
    reference.hidden = !open
    more.textContent = open ? 'Guide' : 'Rules'
    more.setAttribute('aria-expanded', open)
    info.scrollTop = 0
  }

  function select(round) {
    buttons[selected].setAttribute('aria-pressed', 'false')
    selected = round
    buttons[selected].setAttribute('aria-pressed', 'true')
    const game = games[selected]
    category.innerHTML = badge(family(game))
    title.textContent = game.title
    description.textContent = ruleFor(game)
    showRules(false)
    role.textContent = renderLesson(lesson, game, { job: 0 }).role
    setDevice(device)
    buttons[selected].scrollIntoView({ block: 'nearest' })
  }

  function filter(key, round = selected) {
    for (const button of filters) {
      button.setAttribute('aria-pressed', button.dataset.practiceFilter === key)
    }
    buttons.forEach((button, index) => {
      button.hidden = key !== 'all' && key !== family(games[index])
    })
    const visible = buttons.filter(button => !button.hidden).length
    list.classList.toggle('shortList', visible <= 4)
    count.textContent = visible + ' games'
    revealFilter(filters.find(button => button.dataset.practiceFilter === key))
    select(buttons[round].hidden ? buttons.findIndex(button => !button.hidden) : round)
  }

  filters.forEach(button => {
    button.onfocus = () => revealFilter(button)
    button.onclick = () => {
      filter(button.dataset.practiceFilter)
      if (navigating()) buttons[selected].focus()
    }
  })
  buttons.forEach((button, index) => {
    button.onfocus = () => {
      if (navigating() && selected !== index) select(index)
    }
    button.onclick = () => {
      if (selected !== index) select(index)
      if (navigating()) guide.querySelector('#practiceStart').focus()
    }
  })
  guide.querySelector('#practiceBack').onclick = back
  guide.querySelector('#practiceStart').onclick = () => start(selected)
  more.onclick = () => showRules(reference.hidden)

  return {
    open(round, input = device) {
      device = input
      if (!count.textContent || round === undefined || buttons[round].hidden) filter('all', round)
      else select(round)
      buttons[selected].focus()
    },
    setDevice
  }
}
