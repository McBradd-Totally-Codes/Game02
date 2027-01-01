import { games } from './catalog.js'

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

const controls = {
  keyboard: ['WASD or arrows', 'Space', 'Enter'],
  mouse: ['Point to steer', 'Left click', 'Right click'],
  touch: ['Drag on the left', 'Right button', 'Left button'],
  gamepad: ['Left stick or D-pad', 'A', 'B']
}

function prompt(game, device) {
  const [move, primary, alternate] = controls[device]
  if (game.control === 'echo') return 'Sun · ' + primary + ' / Moon · ' + alternate
  if (game.id === 'relay') return move + ' · ' + primary + ' to load or drop'
  if (game.control === 'alternate') return primary + ' → ' + alternate + ' → repeat'
  if (game.control === 'steer') return move
  const action = primary + ' to ' + game.action.toLowerCase()
  return game.control === 'tap' ? action : move + ' · ' + action
}

export function mountPractice({ start, back }) {
  const guide = document.getElementById('practiceGuide')
  guide.innerHTML = `
    <div class="practicePanel">
      <div class="practiceHead">
        <button class="paper" id="practiceBack">Back</button>
        <h2>Practice</h2>
        <span>Solo vs 3 bots</span>
      </div>
      <div class="practiceList" role="group" aria-label="Choose a minigame">
        ${games.map((game, index) => `
          <button data-practice-round="${index}" aria-pressed="false">${game.title}</button>
        `).join('')}
      </div>
      <div class="practiceDetails">
        <div aria-live="polite">
          <h2 id="practiceTitle"></h2>
          <p id="practiceRules"></p>
          <p id="practiceControls"></p>
        </div>
        <button class="gold" id="practiceStart">Play <small>14 sec</small></button>
      </div>
    </div>`

  const buttons = [...guide.querySelectorAll('[data-practice-round]')]
  const title = guide.querySelector('#practiceTitle')
  const description = guide.querySelector('#practiceRules')
  const hints = guide.querySelector('#practiceControls')
  let selected = 0
  let device = 'keyboard'

  function setDevice(next) {
    device = controls[next] ? next : 'keyboard'
    hints.textContent = prompt(games[selected], device)
  }

  function select(round) {
    buttons[selected].setAttribute('aria-pressed', 'false')
    selected = round
    buttons[selected].setAttribute('aria-pressed', 'true')
    const game = games[selected]
    title.textContent = game.title
    description.textContent = rules[game.id]
    setDevice(device)
  }

  buttons.forEach((button, index) => {
    button.onclick = () => {
      select(index)
      if (device === 'keyboard' || device === 'gamepad') guide.querySelector('#practiceStart').focus()
    }
  })
  guide.querySelector('#practiceBack').onclick = back
  guide.querySelector('#practiceStart').onclick = () => start(selected)

  return {
    open(round = selected, input = device) {
      device = input
      select(round)
      buttons[selected].focus()
    },
    setDevice
  }
}
