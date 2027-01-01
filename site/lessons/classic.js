export const lessons = {
  stars: {
    aim: 'Grab the most gold stars',
    steps: ['Spot a cluster of stars', 'Dash right through it', 'Earn a point for each star']
  },
  laser: {
    aim: 'Clear the spinning beam the most times',
    steps: ['Watch the beam sweep toward you', 'Jump just before it reaches you', 'A hit briefly stuns you']
  },
  bumper: {
    aim: 'Knock the most rivals off the shrinking platform',
    steps: ['Spot a rival near the edge', 'Dash into them to knock them off', 'Fall on your own and lose 1']
  },
  fishing: {
    aim: 'Catch the most fish',
    steps: ['Spot a fish swimming nearby', 'Swim close and catch it', 'It reappears across the pool']
  },
  signals: {
    aim: 'Take the most steps on green',
    steps: ['Watch the light turn green', 'Use Run over and over on green', 'Run on red and freeze briefly']
  },
  balloon: {
    aim: 'Inflate the biggest balloon',
    steps: ['Check which pump lights up', 'Switch pumps after each hit', 'Each correct pump scores one']
  },
  tag: {
    aim: 'Score the most tags when you’re it',
    steps: ['Find the pilot marked IT', 'Run away or chase if you’re it', 'Tag up close to pass IT on'],
    roles: {
      Chaser: ['You have the IT marker', 'Chase a rival and tag up close', 'Score one and pass IT on'],
      Runner: ['Spot the red ring around IT', 'Dodge until you become IT', 'Chase and tag up close to score']
    }
  },
  runner: {
    aim: 'Clear the most hurdles',
    steps: ['Watch for the Jump cue', 'Jump as the hurdle approaches', 'A hit briefly stuns you']
  },
  dance: {
    aim: 'Hit the most beats in time',
    steps: ['Watch the ring turn green', 'Alternate once per beat', 'Retry the same move if you miss']
  },
  motor: {
    aim: 'Steer through the most gates in order',
    steps: ['Your cart moves on its own', 'Aim for the highlighted gate', 'Keep turning to the next gate']
  },
  draw: {
    aim: 'Trace the star through as many points as you can',
    steps: ['Your pencil moves on its own', 'Steer to the highlighted point', 'Keep tracing past the last tip']
  },
  shelter: {
    aim: 'Survive the most solar flashes',
    steps: ['Find either shield circle', 'Dash inside before the flash', 'Stay inside for a point']
  },
  relay: {
    aim: 'Deliver the most fuel cells',
    steps: ['Find a cell in the center', 'Load it up close', 'Unload at any outer dock']
  },
  echo: {
    aim: 'Match the most suns and moons in order',
    steps: ['Remember the symbols in order', 'Repeat them once they vanish', 'A miss skips one symbol']
  },
  meteors: {
    aim: 'Dodge the most meteor waves',
    steps: ['Watch for red circles', 'Dash clear before impact', 'Stay outside for a point']
  },
  precision: {
    aim: 'Lock the needle as close to center as you can',
    steps: ['Watch the needle sweep across', 'Lock on the bullseye for two', 'The outer band scores one']
  },
  turf: {
    aim: 'Score one point per pad you own every two seconds',
    steps: ['Spot pads in rival colors', 'Walk over them to repaint', 'Pulse to claim nearby pads']
  }
}
