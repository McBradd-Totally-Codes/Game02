import { extraGames } from './extras.js'
import { challengeGames } from './challenges/index.js'

// Team targets are ordered by the number of humans, from one to eight.
const stars = {
  id: 'stars', title: 'Star Scramble', goal: 'Dash to grab the most stars!',
  action: 'Dash', control: 'move', unit: 'stars', targets: [60, 46, 36, 30, 35, 40, 45, 50]
}
const laser = {
  id: 'laser', title: 'Laser Leap', goal: 'Jump over the spinning laser!',
  action: 'Jump', control: 'move', unit: 'passes', targets: [14, 12, 10, 9, 11, 13, 15, 17]
}
const bumper = {
  id: 'bumper', title: 'Bumper Bash', goal: 'Dash into rivals to knock them off!',
  action: 'Dash', control: 'move', unit: 'KOs', targets: [1, 1, 1, 1, 1, 1, 1, 1]
}

export const games = [
  stars, laser, bumper,
  {
    id: 'fishing', title: 'Reef Rush', goal: 'Get close to a fish and tap to catch it!',
    action: 'Catch', control: 'move', unit: 'fish', targets: [48, 40, 34, 28, 32, 36, 40, 44]
  },
  {
    id: 'signals', title: 'Signal Sprint', goal: 'Tap on green. Stop on red!',
    action: 'Run', control: 'tap', unit: 'steps', targets: [60, 52, 44, 40, 50, 60, 70, 80]
  },
  {
    id: 'balloon', title: 'Balloon Blast', goal: 'Alternate buttons to inflate your balloon!',
    action: 'Pump', control: 'alternate', unit: 'pumps', targets: [90, 80, 70, 60, 75, 90, 105, 120]
  },
  {
    id: 'tag', title: 'Comet Tag', goal: 'If you’re it, chase a rival and tap to tag!',
    action: 'Tag', control: 'move', unit: 'tags', targets: [7, 4, 4, 3, 3, 3, 4, 4]
  },
  {
    id: 'runner', title: 'Hurdle Hop', goal: 'Jump over the approaching hurdles!',
    action: 'Jump', control: 'tap', unit: 'jumps', targets: [27, 22, 19, 16, 20, 24, 28, 32]
  },
  {
    id: 'dance', title: 'Moon Groove', goal: 'Alternate buttons as the beat lands!',
    action: 'Dance', control: 'alternate', unit: 'beats', targets: [51, 43, 35, 28, 35, 42, 49, 56]
  },
  {
    id: 'motor', title: 'Orbit Rally', goal: 'Steer through your next gate!',
    action: '', control: 'steer', unit: 'gates', targets: [48, 40, 31, 22, 27, 33, 42, 52]
  },
  {
    id: 'draw', title: 'Star Sketch', goal: 'Steer to each point to draw a star!',
    action: '', control: 'steer', unit: 'points', targets: [67, 55, 42, 32, 40, 48, 56, 64]
  },
  ...extraGames,
  ...challengeGames
]
