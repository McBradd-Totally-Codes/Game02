// Team targets are ordered by the number of humans, from one to eight.
const stars = {
  id: 'stars', title: 'Star Scramble', goal: 'Dash to grab the most stars!',
  action: 'Dash', control: 'move', unit: 'stars', targets: [68, 46, 36, 30, 35, 40, 45, 50]
}
const laser = {
  id: 'laser', title: 'Laser Leap', goal: 'Jump over the spinning laser!',
  action: 'Jump', control: 'move', unit: 'passes', targets: [16, 11, 10, 9, 11, 13, 15, 17]
}
const bumper = {
  id: 'bumper', title: 'Bumper Bash', goal: 'Dash into rivals to knock them off!',
  action: 'Dash', control: 'move', unit: 'KOs', targets: [1, 1, 1, 1, 1, 1, 1, 1]
}

export const packs = [
  { name: 'Classic', games: [stars, laser, bumper] },
  { name: 'Splash', games: [
    {
      id: 'fishing', title: 'Reef Rush', goal: 'Get close to a fish and tap to catch it!',
      action: 'Catch', control: 'move', unit: 'fish', targets: [59, 44, 34, 28, 32, 36, 40, 44]
    },
    {
      id: 'signals', title: 'Signal Sprint', goal: 'Tap on green. Stop on red!',
      action: 'Run', control: 'tap', unit: 'steps', targets: [75, 50, 44, 40, 50, 60, 70, 80]
    },
    {
      id: 'balloon', title: 'Balloon Blast', goal: 'Alternate buttons to inflate your balloon!',
      action: 'Pump', control: 'alternate', unit: 'pumps', targets: [108, 72, 64, 60, 75, 90, 105, 120]
    }
  ] },
  { name: 'Disco', games: [
    {
      id: 'tag', title: 'Comet Tag', goal: 'If you’re it, chase a rival and tap to tag!',
      action: 'Tag', control: 'move', unit: 'tags', targets: [7, 4, 4, 3, 3, 3, 4, 4]
    },
    {
      id: 'runner', title: 'Hurdle Hop', goal: 'Jump over the approaching hurdles!',
      action: 'Jump', control: 'tap', unit: 'jumps', targets: [30, 20, 17, 16, 20, 24, 28, 32]
    },
    {
      id: 'dance', title: 'Moon Groove', goal: 'Alternate buttons as the beat lands!',
      action: 'Dance', control: 'alternate', unit: 'beats', targets: [54, 36, 30, 28, 35, 42, 49, 56]
    }
  ] },
  { name: 'Turbo', games: [
    {
      id: 'motor', title: 'Orbit Rally', goal: 'Steer through your next gate!',
      action: '', control: 'steer', unit: 'gates', targets: [63, 44, 31, 22, 27, 33, 42, 52]
    },
    {
      id: 'draw', title: 'Star Sketch', goal: 'Steer to each point to draw a star!',
      action: '', control: 'steer', unit: 'points', targets: [88, 60, 42, 32, 40, 48, 56, 64]
    },
    bumper
  ] }
]
