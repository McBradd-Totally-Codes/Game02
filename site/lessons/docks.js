const lift = [
  'Watch pearls enter the band',
  'Lift once together each tide',
  'All lifts must overlap to score'
]

export const lessons = {
  chime: {
    aim: 'Raise the most buoys together',
    steps: ['Find the ring around a hollow', 'Cast there then tune the shell', 'An early tune breaks the shell'],
    roles: {
      Caster: ['Spot the ring around a hollow', 'Slide into the ring and Cast', 'Your partner can now tune it'],
      Tuner: ['Follow the moving hollow', 'Tune over the landed shell', 'An early tune breaks the shell'],
      Next: ['Watch for your turn to tune', 'Slide to the shell and Tune', 'Wait for it to land or it breaks']
    }
  },
  bore: {
    aim: 'Free your pod first by chipping away all 18 pieces',
    steps: ['Find separate coral rings', 'Move inside and Chip each seam', 'Avoid hitting the same seam'],
    roles: {
      'Left cutter': ['Find a coral ring on the left', 'Move inside and Chip the seam', 'Raised seams take three hits'],
      'Right cutter': ['Find a coral ring on the right', 'Move inside and Chip the seam', 'Raised seams take three hits'],
      Relief: ['Watch for a free cutter', 'Chip a seam nobody else is on', 'Avoid hitting the same seam']
    }
  },
  parcelwing: {
    aim: 'Deliver mail together for 1 point, or 2 for heavy mail',
    steps: ['Find the pod and landing ring', 'Send the pod and catch it', 'Stamp too early and it gets lost'],
    roles: {
      Sender: ['Track the drifting pod', 'Send it within 1.5 seconds', 'Wait too long and lose the mail'],
      Receiver: ['Slide into the landing ring', 'Catch the pod then Stamp', 'Stamp too early and lose it'],
      Next: ['Watch for your turn to catch', 'Meet the pod in the ring', 'Stamp after catching to score']
    }
  },
  rebound: {
    aim: 'Finish with fewer leaks than the other dock for 5 points',
    steps: ['Move close to a spark', 'Face up or down and Deflect', 'Three leaks sink your dock'],
    roles: {
      Rear: ['Guard the back of your dock', 'Deflect nearby sparks up or down', 'Three leaks sink your dock'],
      Forward: ['Meet sparks near the middle', 'Deflect nearby sparks up or down', 'Three leaks sink your dock'],
      Relief: ['Watch for a free paddle', 'Deflect a spark up or down', 'Three leaks sink your dock']
    }
  },
  wake: {
    aim: 'Catch the courier before the lock. Ties favor the courier',
    roleAims: {
      Courier: 'Reach the lock before or with the wake for 5 points',
      Pump: 'Catch the courier before the lock for 5 points'
    },
    steps: ['Watch the reeds and the wake', 'Steer through gaps or Vent', 'The wake wins if it catches up'],
    roles: {
      Courier: ['Spot the gap in the reeds', 'Steer through near the bank', 'Scraping reeds slows you down'],
      Pump: ['Find the low side of the wave', 'Aim there and Vent once a stroke', 'Each hit helps close the gap']
    }
  },
  glimmer: {
    aim: 'Catch every scout or keep one free to win 5 points',
    roleAims: {
      Trapper: 'Catch every scout for 5 points',
      Scout: 'Dodge the jaws. One scout escaping earns you 5'
    },
    steps: ['Watch the jaws at the crossing', 'Close the jaws or dodge them', 'One escape saves all scouts'],
    roles: {
      Trapper: ['Line up a jaw with a scout', 'Close 0.8 s before they cross', 'A log can fill a jaw instead'],
      Scout: ['Watch for the first bend', 'Steer early and dodge the jaws', 'One escape saves all scouts']
    }
  },
  reefway: {
    aim: 'Sweep every skiff or get one past three reefs for 5',
    roleAims: {
      Interceptor: 'Sweep every skiff before one escapes for 5 points',
      Skiff: 'Steer into a gap. If one skiff escapes, you earn 5'
    },
    steps: ['Spot the gaps and tow bar', 'Surge across or dodge the bar', 'One escape wins for the skiffs'],
    roles: {
      Interceptor: ['Line up the bar ahead of skiffs', 'Surge once per pass', 'One escape wins for the skiffs'],
      Skiff: ['Spot either gap in the reef', 'Steer into it within 2.5 s', 'Keep dodging the bar to escape']
    }
  },
  sluice: {
    aim: 'Score four goals or block the fourth for 5 points',
    roleAims: {
      Keeper: 'Hold the launchers to three goals or fewer for 5',
      Launcher: 'Help your crew score four goals for 5 points'
    },
    steps: ['Watch the pearl chutes', 'Fire or block the shots', 'Four goals win for launchers'],
    roles: {
      Keeper: ['Follow the pearl shadows', 'Stretch early once per volley', 'Move to block the next shot'],
      Launcher: ['Look for a loaded chute', 'Aim apart and Fire at the goal', 'Crossing shots can clash']
    }
  },
  seedling: {
    aim: 'Get yourself and the gardener home in 13.5 seconds',
    steps: ['Look for gaps in the roots', 'Weave through and dodge beetles', 'If caught, crawl toward help'],
    roles: {
      Gardener: ['Look for gaps in the roots', 'Carry the seed past the beetles', 'If caught, crawl toward help'],
      Guide: ['Spot a pilot caught in rings', 'Get close and Free them in 2.4 s', 'Get home with the gardener']
    }
  },
  relayreef: {
    aim: 'Deliver the gauge to the pump for 5 points per helper',
    steps: ['Meet at the rock tips', 'Pass the gauge across each gap', 'Dodge the rush to prevent theft'],
    roles: {
      Carrier: ['Find a pilot on the next rock', 'Aim at them and Pass the gauge', 'If it gets stolen, nobody scores'],
      Receiver: ['Meet at the rock tips', 'Hold still or pick up a miss', 'Pass ahead or reach the pump']
    }
  },
  mothrun: {
    aim: 'Catch the moth between two pilots for 5 points per helper',
    steps: ['Spot the gold escape fan', 'Block it and close in together', 'Reach it with a pilot opposite'],
    roles: {
      Left: ['Look left of the hulls', 'Circle left and reach the moth', 'Trap it between you and a friend'],
      Right: ['Look right of the hulls', 'Circle right and reach the moth', 'Trap it between you and a friend'],
      Center: ['Spot the gold escape fan', 'Cut through the middle to block', 'Help your crew trap the moth']
    }
  },
  chorus: {
    aim: 'Catch pearls together. Ribbed ones count twice',
    steps: lift,
    roles: { First: lift, Second: lift, Pump: lift }
  }
}
