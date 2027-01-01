export const lessons = {
  crater: {
    aim: 'Score by cracking the shell or hitting the exposed arm',
    steps: [
      'Find the striped vent ring',
      'Fire together before halfway',
      'Or save your shot for the arm'
    ]
  },
  spark: {
    aim: 'Pass or catch for a point. Partners change each beat',
    steps: [
      'Follow the line to your partner',
      'Both move close before passing',
      'Holder gets one try to Pass'
    ],
    roles: {
      Sender: [
        'Follow the line to your partner',
        'Move close and wait for Pass',
        'Pass once for a point each'
      ],
      Receiver: [
        'Find the pilot with the spark',
        'Move close and wait for Catch',
        'Stay close to score together'
      ],
      Rest: [
        'Sit out this beat',
        'Watch for your next partner',
        'Get close for the next handoff'
      ]
    }
  },
  keel: {
    aim: 'Keep the ferry level at each bell to score',
    steps: [
      'Watch the ore slide across',
      'Steer to the opposite side',
      'Hold level until the bell rings'
    ]
  },
  lasso: {
    aim: 'Trap the fish inside a net with at least three corners',
    steps: [
      'Spread out inside the reef ring',
      'Stake a buoy on your side',
      'Only corners score at the horn'
    ]
  },
  fault: {
    aim: 'Probe the faulty battery for two points before the reveal',
    steps: [
      'Step on a side pad to scan',
      'Probe where the lit rails cross',
      'Scan early for a bonus point'
    ]
  },
  auction: {
    aim: 'Win the most points with two tickets across four lots',
    steps: [
      'Check the lot’s point value',
      'Bid one ticket or Pass to save',
      'Bidders split the points'
    ]
  },
  spore: {
    aim: 'Score the most points by sharing or taking the crop',
    steps: [
      'Check who shares your plot',
      'All choose Seed for two each',
      'One Pick wins 3, two spoil it'
    ]
  },
  burrow: {
    aim: 'Check your job each wave. Escape or catch a drill',
    steps: [
      'Steer to a hill each wave',
      'Drills can dodge after diving',
      'Cages catch drills on their hill'
    ],
    roles: {
      Drill: [
        'Steer to a hill before diving',
        'Steer once more to sneak away',
        'Escape the cages for a point'
      ],
      Cage: [
        'Watch where the drills dive',
        'Steer to a hill before the snap',
        'Catch a drill there for a point'
      ]
    }
  },
  freight: {
    aim: 'Finish all four trips in the fastest total time',
    steps: [
      'Pick a route in the first second',
      'Take the Lift for a quick ride',
      'Ramp wins if most take the Lift'
    ]
  },
  sling: {
    aim: 'Pass the most rivals by riding their wakes',
    steps: [
      'Steer into a wake behind a rival',
      'Use Burst when fully charged',
      'Stay ahead for 0.3 seconds'
    ]
  },
  quarry: {
    aim: 'Score for climbing stairs and helping rivals climb yours',
    steps: [
      'Move up to a seam in the rock',
      'Cut once or follow a rival',
      'Climb the open stair to score'
    ]
  },
  hitch: {
    aim: 'Ride past the most posts without overheating',
    steps: [
      'Watch heat rise at each post',
      'Uncouple before you overheat',
      'Ride to the bell for a shot at 8'
    ]
  }
}
