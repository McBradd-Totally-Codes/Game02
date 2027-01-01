import { games } from './catalog.js'
import { renderLesson, lessonPrompt } from './tutorials.js'

const $ = id => document.getElementById(id)

export function mountBrief(pilots, confirmReady) {
  const root = $('briefing')
  const crew = $('briefCrew')
  const stations = [...root.querySelectorAll('.briefPilot')].map(node => {
    const button = node.querySelector('button')
    button.addEventListener('click', () => confirmReady(Number(button.dataset.ready)))
    return { node, button, name: node.querySelector('.briefName'), keys: node.querySelector('.briefKeys') }
  })
  let lastDevice, lastReady, lastSecond, lessonKey

  function open(party, seat, shared) {
    const game = games[party.round]
    lastDevice = lastReady = lastSecond = null
    $('briefTitle').textContent = game.title
    $('briefSkip').textContent = party.humans === 1 ? 'Press Ready to start early' : 'Start early if everyone is ready'
    renderLesson($('briefLesson'), game, { party, seat, shared })
    root.classList.toggle('shared', shared)
    stations[1].node.hidden = !shared
    stations.forEach(({ node, button, name, keys }, i) => {
      if (node.hidden) return
      const index = shared ? i : seat
      node.className = 'briefPilot p' + index
      button.dataset.ready = index
      keys.id = 'briefKeys' + i
      button.setAttribute('aria-describedby', keys.id + ' briefSkip')
      button.setAttribute('aria-keyshortcuts', shared ? ['Space', 'Enter'][i] : 'Space Enter')
      name.textContent = shared ? 'P' + (i + 1) + ' · ' + pilots[i] : pilots[index]
      button.setAttribute('aria-label', name.textContent + ' ready')
    })

    // On a shared keyboard the two buttons double as the readiness display.
    $('briefWatch').hidden = shared || party.humans === 1
    crew.replaceChildren()
    if (!$('briefWatch').hidden) {
      for (let index = 0; index < party.humans; index++) {
        const pilot = document.createElement('li')
        pilot.dataset.seat = index
        pilot.className = 'p' + index
        pilot.textContent = index === seat ? 'You' : pilots[index]
        crew.append(pilot)
      }
    }
    root.hidden = false
    $('briefLesson').scrollTop = 0
    $('briefTitle').focus({ preventScroll: true })
  }

  function render(party, seat, shared, device) {
    // Network snapshots arrive many times per second. Keep the illustration,
    // scroll position and active pointer targets intact between updates.
    const key = [party.round, party.humans, seat, shared].join()
    if (lessonKey !== key) {
      open(party, seat, shared)
      lessonKey = key
    }
    const second = Math.ceil(party.remaining)
    if (second !== lastSecond) {
      $('briefSeconds').textContent = second + 's'
      $('briefDial').style.strokeDashoffset = 30 - second
      lastSecond = second
    }

    const ready = party.readySeats.slice(0, party.humans).join()
    if (ready === lastReady && device === lastDevice) return
    const prompts = lessonPrompt(games[party.round], device, { party, seat, shared })
    const lines = shared ? prompts.split('\n').map(line => line.replace(/^P[12] · /, '')) : [prompts]
    lines.forEach((line, i) => {
      const { keys, button } = stations[i]
      const index = Number(button.dataset.ready)
      const key = shared ? ['Space', 'Enter'][i] : { keyboard: 'Space', gamepad: 'A' }[device]
      keys.textContent = line
      button.disabled = party.readySeats[index]
      button.querySelector('small').textContent = button.disabled ? 'Waiting' : key || ''
    })
    if (ready !== lastReady && !$('briefWatch').hidden) {
      let count = 0
      Array.from(crew.children).forEach((pilot, index) => {
        const confirmed = party.readySeats[index]
        pilot.classList.toggle('confirmed', confirmed)
        pilot.setAttribute('aria-label', pilots[index] + (confirmed ? ' ready' : ' reading'))
        if (confirmed) count++
      })
      $('briefStatus').textContent = count + ' of ' + party.humans + ' ready'
    }
    lastReady = ready
    lastDevice = device
  }

  function hide() {
    root.hidden = true
    lessonKey = null
  }
  return { render, hide }
}
