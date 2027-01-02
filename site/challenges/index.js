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
import * as shipyard from './shipyard.js'
import * as pursuit from './pursuit.js'
import * as lifelines from './lifelines.js'

import * as rimworks from './rimworks.js'
import * as prospectors from './prospectors.js'
import * as hollows from './hollows.js'
import * as runways from './runways.js'
import * as forage from './forage.js'
import * as squalls from './squalls.js'
import * as loomhouse from './loomhouse.js'
import * as fairground from './fairground.js'
import * as masque from './masque.js'

const families = {
  brain, flight, crew, clash, survival, sport, puzzle, rescue, tactics, racing,
  partners, showdown, instinct, fieldwork, finals, squads, tremors, trials, outposts,
  shipyard, pursuit, lifelines, rimworks, prospectors, hollows, runways, forage, squalls, loomhouse, fairground, masque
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

// Map previews have no event yet. Only override catalog controls once a
// job has been assigned, and always read the current owner after handoffs.
const activeFamily = s => s.event && families[familyFor(s.id)]
const soloJobs = { rimworks: 'bellows', forage: 'draft', squalls: 'fanfold', masque: 'silkrun' }
export const hasJobs = id => {
  const family = familyFor(id)
  return soloJobs[family] ? soloJobs[family] === id : !!families[family]?.swapJobs
}
export const role = (s, seat) => activeFamily(s)?.role?.(s, seat) ?? ''
export const controlsFor = (s, seat) => activeFamily(s)?.controlsFor?.(s, seat) ?? null
export const actionWave = (s, seat) => activeFamily(s)?.actionWave?.(s, seat) ?? null
export const swapJobs = s => activeFamily(s)?.swapJobs?.(s) ?? s

// The starting job in solo Practice can differ from the final pilot role.
export function jobIndex(s) {
  if (activeFamily(s) === squads) return s.event.teams[0].seats.indexOf(0)
  return Number(Boolean(s.event?.swapped))
}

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
