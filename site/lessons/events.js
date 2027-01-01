export const lessons = {
  tempest: {
    aim: 'Score per ring and earn 2 extra for winning a heat alone',
    steps: [
      'Watch the rings approach',
      'Jump when your pad glows green',
      'One hit ends your heat'
    ]
  },
  glacier: {
    aim: 'Clear the most gaps on your climb to the summit',
    steps: [
      'Spot the gap in the ice',
      'Steer through the moving gap',
      'Clear 6 of 8 for 2 extra points'
    ]
  },
  sentry: {
    aim: 'Take turns scoring hits as Sentry and dodges as Crew',
    steps: [
      'Watch the beam and the cover',
      'Move to aim or dodge',
      'Standing still earns nothing'
    ],
    roles: {
      Sentry: [
        'Spot rivals outside cover',
        'Move the beam over them',
        'Score for each rival you hit'
      ],
      Crew: [
        'Watch the beam sweep sideways',
        'Move into cover or clear space',
        'Standing still earns nothing'
      ]
    }
  },
  lifeline: {
    aim: 'Save the most baby bots from falling rocks',
    steps: [
      'Spot a bot under a falling rock',
      'Guard with the bot in your ring',
      'Score when it arrives safely'
    ]
  },
  keeper: {
    aim: 'Make the most saves for 1 point each',
    steps: [
      'Slide into the landing ring',
      'Deflect when it turns green',
      'Too early and your guard fades'
    ]
  },
  volley: {
    aim: 'Keep the ball up for a bonus every third return',
    steps: [
      'Find the landing ring',
      'Stay inside as the ball lands',
      'Miss and your streak resets'
    ]
  },
  discus: {
    aim: 'Win with the longest single throw',
    steps: [
      'Watch the spinning dial',
      'Throw as it points straight up',
      'A tailwind adds distance'
    ]
  },
  putt: {
    aim: 'Sink the ball in as few strokes as possible',
    steps: [
      'Watch the moving aim line',
      'Lock aim as it crosses the cup',
      'Putt as the ring reaches the cup'
    ]
  },
  conduit: {
    aim: 'Connect the most pipes for 1 point each',
    steps: [
      'Find both open pipe ends',
      'Turn the bend Left or Right',
      'You get one quarter turn'
    ]
  },
  orbitals: {
    aim: 'Chain the most merges for 1 point each',
    steps: [
      'Check the falling gem’s shape',
      'Drop it on a matching shape',
      'Pairs make diamonds then stars'
    ]
  },
  mirror: {
    aim: 'Spot whether the stars are mirror images',
    steps: [
      'Compare stars across the line',
      'Pick Match for a mirror image',
      'Pick Odd if one star moved'
    ]
  },
  maze: {
    aim: 'Reach the star at the end of each maze',
    steps: [
      'Find the glowing star',
      'Dash down straight paths',
      'Reach it before the maze changes'
    ]
  }
}
