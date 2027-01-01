// Keep simulations independent of the browser and the Three.js renderers.
import * as brain from './brain.js'
import * as flight from './flight.js'
import * as crew from './crew.js'
import * as clash from './clash.js'
import * as survival from './survival.js'
import * as sport from './sport.js'
import * as puzzle from './puzzle.js'
import * as rescue from './rescue.js'
import * as tactics from './tactics.js'
import * as racing from './racing.js'
import * as partners from './partners.js'
import * as showdown from './showdown.js'
import * as instinct from './instinct.js'
import * as fieldwork from './fieldwork.js'
import * as finals from './finals.js'
import * as squads from './squads.js'
import * as tremors from './tremors.js'
import * as trials from './trials.js'
import * as outposts from './outposts.js'

const families = {
  brain, flight, crew, clash, survival, sport, puzzle, rescue, tactics, racing,
  partners, showdown, instinct, fieldwork, finals, squads, tremors, trials, outposts
}
const byId = new Map()
export const challengeGames = []
for (const [name, family] of Object.entries(families)) {
  for (const game of family.games) {
    byId.set(game.id, name)
    challengeGames.push(game)
  }
}

export const familyFor = id => byId.get(id)

export function setupChallenge(s, random) {
  s.event = {}
  families[familyFor(s.id)].setup(s, random)
}

export function stepChallenge(s, inputs, dt, random) {
  families[familyFor(s.id)].step(s, inputs, dt, random)
}

export function challengeCue(s, seat, shared) {
  if (!s.event) return ''
  return families[familyFor(s.id)]?.cue?.(s, seat, shared) ?? ''
}
