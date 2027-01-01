export const lessons = {
  choir: {
    aim: 'Find the buried singer first for 5 points',
    steps: [
      'Listen at two different forks',
      'Open the bud where fans overlap',
      'A wrong bud costs you a second'
    ]
  },
  dewdrop: {
    aim: 'Bring the most drops home before time runs out',
    steps: [
      'Your timer starts as you leave',
      'Bottle drops once per cloud',
      'Get home in 5 seconds to score'
    ]
  },
  hem: {
    aim: 'Fit 45 of 60 stitches for 6 points',
    steps: [
      'Follow the band ahead',
      'Steer left to sew inward',
      'Steer right to sew outward'
    ]
  },
  luggage: {
    aim: 'Match all four travelers to their cases for 6 points',
    steps: [
      'Remember each shape and case',
      'Aim at the matching case',
      'Use Return, then release aim'
    ]
  },
  lodestone: {
    aim: 'Survive a snap and stay on the moon longest',
    steps: [
      'Move inward within 2 seconds',
      'Aim at a rival and use Link',
      'Steer inside before the snap'
    ]
  },
  crackle: {
    aim: 'Claim the bolt first in each of four trials',
    steps: [
      'Watch the radio for a bolt',
      'Claim as soon as it rises',
      'Go early and lose this trial'
    ]
  },
  molt: {
    aim: 'Survive the first storm and outlast your rivals',
    steps: [
      'Wait for the clasp to lock',
      'Move to the matching shell',
      'Anchor there or get knocked out'
    ]
  },
  springtail: {
    aim: 'Reach the mailbox first for 7 points',
    steps: [
      'Look ahead to the next leaf',
      'Float to near leaves, Kick far',
      'Kick for speed on wide leaves'
    ]
  },
  snail: {
    aim: 'Race to the finish with at least one trim on the stripe',
    steps: [
      'Spot the stripe on each bend',
      'Steer onto it and time a Trim',
      'Get both right for a boost'
    ],
    roles: {
      Driver: [
        'Spot the stripe on each bend',
        'Steer again on every bend',
        'Flick and release for center'
      ],
      Sailor: [
        'Watch the windsock fill',
        'Trim once when it lifts',
        'Trim on the stripe for a boost'
      ],
      Next: [
        'Watch for your turn to trim',
        'Trim as the windsock lifts',
        'Trim on the stripe for a boost'
      ]
    }
  },
  ember: {
    aim: 'Deliver both embers for 6 points or one for 4',
    steps: [
      'Spot the vent and hail',
      'Dodge the vent and Shield hail',
      'Each hit costs an ember'
    ],
    roles: {
      Carrier: [
        'Find the vent each crossing',
        'Steer away from it each time',
        'Each hit costs an ember'
      ],
      Escort: [
        'Find the hail each crossing',
        'Aim at it and Shield once',
        'A miss costs an ember'
      ],
      Next: [
        'Watch for hail on your turn',
        'Aim at it and Shield once',
        'A miss costs an ember'
      ]
    }
  },
  lung: {
    aim: 'Seal all five squeezes for 6 points',
    steps: [
      'Check which valve goes first',
      'Use In and Out as they light up',
      'One leak ends scoring'
    ],
    roles: {
      Inlet: [
        'Watch the In valve',
        'Use In once as it lights up',
        'One leak ends scoring'
      ],
      Exhaust: [
        'Watch the Out valve',
        'Use Out once as it lights up',
        'One leak ends scoring'
      ],
      Next: [
        'Watch the Out valve',
        'Use Out when it lights for you',
        'One leak ends scoring'
      ]
    }
  },
  copper: {
    aim: 'Score the first goal for 5 points',
    steps: [
      'Watch the pass lane',
      'Catch and Shoot past the guard',
      'No goal means 1 per catch'
    ],
    roles: {
      Striker: [
        'Steer to catch, flick for center',
        'Release or turn to aim',
        'Shoot up to one lane away'
      ],
      'Feeder + Guard': [
        'Pick a lane and Pass',
        'Steer to block the rival shot',
        'A save earns a share of points'
      ],
      Feeder: [
        'Find your striker’s lane',
        'Aim there and Pass',
        'Guard on the next play'
      ],
      Guard: [
        'Watch the rival striker',
        'Steer to block their shot',
        'Aim and Pass on the next play'
      ]
    }
  }
}
