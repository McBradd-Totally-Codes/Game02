export const lessons = {
  cache: {
    aim: 'Dig up the most hidden glints',
    steps: [
      'Remember the three glowing pads',
      'Dig there once the lights fade',
      'Each glint earns a point'
    ]
  },
  tracker: {
    aim: 'Get inside the marked drone’s ring before it relights',
    steps: [
      'Spot the glowing drone',
      'Follow it as the lights go out',
      'Dash to catch up if it gets away'
    ]
  },
  census: {
    aim: 'Decide if the star count is lower or higher',
    steps: [
      'Count only the gold stars',
      'Compare with the number shown',
      'Choose Lower or Higher once'
    ]
  },
  decoder: {
    aim: 'Read the arrow’s direction as it appears',
    steps: [
      'Watch the tiles light up',
      'Choose Up or Down once',
      'Score 2 early or 1 once clear'
    ]
  },
  drift: {
    aim: 'Fill the most fuel pads',
    steps: [
      'Glide toward your lit pad',
      'Brake as you reach it',
      'Stay still until the pad fills'
    ]
  },
  slingshot: {
    aim: 'Land parcels in the moving basket',
    steps: [
      'Watch the aim line swing',
      'Launch ahead of the basket',
      'Center scores 2, edges score 1'
    ]
  },
  tether: {
    aim: 'Tow your satellite through the most rings',
    steps: [
      'Find your glowing ring',
      'Steer past it to pull the cable',
      'Each satellite crossing scores'
    ]
  },
  boost: {
    aim: 'Race the farthest without skidding',
    steps: [
      'Watch for Boost and Coast',
      'Boost repeatedly on straights',
      'Coast early to avoid a skid'
    ]
  },
  bridge: {
    aim: 'Light at least two switches together to score',
    steps: [
      'Find your numbered switch',
      'Stand inside and use Link',
      'Each linked pilot gets a point'
    ]
  },
  rescue: {
    aim: 'Stop each threat with two hits from different pilots',
    steps: [
      'Spot a threat nearing the pod',
      'Get close and blast it',
      'Both pilots score on the save'
    ]
  },
  duet: {
    aim: 'Hit both beats as a team to score a point each',
    steps: [
      'Call goes first, then Reply',
      'Pulse once as your beat lights',
      'Swap jobs after each beat pair'
    ],
    roles: {
      Call: [
        'Call leads the first beat',
        'Pulse once when Call lights up',
        'Swap jobs after each beat pair'
      ],
      Reply: [
        'Reply follows the Call beat',
        'Pulse once when Reply lights up',
        'Swap jobs after each beat pair'
      ]
    }
  },
  forge: {
    aim: 'Supply and build a matching part to score a point each',
    steps: [
      'Check your job each order',
      'Wait for your part to appear',
      'Match it in one try to score'
    ],
    roles: {
      Supply: [
        'Find your part on the display',
        'Send the shown Panel or Coil',
        'Swap jobs on the next order'
      ],
      Build: [
        'Wait for the part to arrive',
        'Match the Panel or Coil shown',
        'Swap jobs on the next order'
      ]
    }
  },
  crown: {
    aim: 'Hold a halo for one point every half second',
    steps: [
      'Chase a halo without a shield',
      'Pulse nearby to grab it',
      'Pulse again to shield it'
    ]
  },
  bank: {
    aim: 'Bring the most gems back to a bank',
    steps: [
      'Gather up to five loose gems',
      'Run into any outer bank',
      'Only banked gems score'
    ]
  },
  bluff: {
    aim: 'Join the smaller group for two points',
    steps: [
      'Predict the less popular choice',
      'Lock in Bolt or Leaf',
      'Tie gets 1. All agree? No points'
    ]
  },
  curl: {
    aim: 'Finish nearest the center inside the ring for 3 points',
    steps: [
      'Watch your sight slide',
      'Launch as it crosses the center',
      'Other pucks inside score 1'
    ]
  }
}
