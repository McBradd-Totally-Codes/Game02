export const lessons = {
  branchline: {
    aim: 'Race to the summit first for 6 points',
    steps: [
      'Puff to launch and on straights',
      'Steer briefly, then straighten',
      'Coast before you run out of air'
    ]
  },
  husk: {
    aim: 'Gear up three times and reach the bell first for 6 points',
    steps: [
      'Tap once to launch',
      'Tap as the gear teeth mesh',
      'An early tap locks the lever'
    ]
  },
  windstitch: {
    aim: 'Cross three ribs first for 6 points',
    steps: [
      'Lean left or right to pick a rib',
      'Steer up to walk along it',
      'Stop and lean into gusts'
    ]
  },
  barkecho: {
    aim: 'Be first to ride three rising sap lines for 6 points',
    steps: [
      'Steer to a tube at each pool',
      'Flick and release for center',
      'Tap Ride. Bubbles reveal loops'
    ]
  },
  hatrack: {
    aim: 'Stack the most rings on your mast',
    steps: [
      'Find a falling ring’s shadow',
      'Line up your mast for the catch',
      'Turn earlier as the stack grows'
    ]
  },
  sunspool: {
    aim: 'Spin the most silk by staying in the sun',
    steps: [
      'Move up off the starting strip',
      'Stay inside the bright oval',
      'Dodge shadows to keep spinning'
    ]
  },
  nectar: {
    aim: 'Deliver the most nectar. Ribbed flowers give 3',
    steps: [
      'Tap Fill beside a flower',
      'Cut ahead of the glider',
      'Touch its collar to deliver'
    ]
  },
  draft: {
    aim: 'Collect the most seed fins for a point each',
    steps: [
      'Look for seeds with extra fins',
      'Sweep the fan or race it on foot',
      'Gatherers win ties at the mouth'
    ],
    roles: {
      Operator: [
        'Steer sideways to start the fan',
        'Aim the mouth at clusters',
        'Pull seeds in before rivals do'
      ],
      Gatherer: [
        'Move up off the starting strip',
        'Cut across the wind to seeds',
        'Avoid the mouth or get trapped'
      ]
    }
  },
  porters: {
    aim: 'Be last on deck or stay aboard until the horn for 5',
    steps: [
      'Steer up against the belt',
      'Watch the windows for gaps',
      'Slip through to avoid a shove'
    ]
  },
  irisrain: {
    aim: 'Survive four closures or be last standing for 5 points',
    steps: [
      'Aim where the gap will stop',
      'Center your helmet as it shuts',
      'You can share a gap'
    ]
  },
  fanfold: {
    aim: 'Drop all with a seam fall or keep one runner up for 5',
    roleAims: {
      Operator: 'Drop all runners, at least one through the seam, for 5',
      Runner: 'Reach the bridge. If one runner lasts, you earn 5'
    },
    steps: [
      'Steer the seam or Hop across',
      'Steer away as Hop recharges',
      'A reversal cancels a queued Hop'
    ],
    roles: {
      Operator: [
        'Hold left or right to charge',
        'Keep steering to sweep the seam',
        'Reverse to catch the runners'
      ],
      Runner: [
        'Leave the strip within 2.5 s',
        'Hop across. Watch for reversals',
        'Steer away as Hop recharges'
      ]
    }
  },
  softstop: {
    aim: 'Leave the smallest safe gap above your helmet for 5 points',
    steps: [
      'Stripes show extra travel',
      'Tap Brake once. Allow for speed',
      'Touch your helmet and score 0'
    ]
  }
}
