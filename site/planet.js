// Clockwise from the launch pad. A fork lists the longer energy path first.
// Warp destinations apply on landing, never to a pilot passing through.
export const finish = 0
export const drops = [2, 24]
export const nodes = [
  [   0,  5.7, .17, 'start' ],
  [-2.2,  5.0, .15, 'fork', [2,24] ],
  [-4.3,  6.0, .12, 'plain' ],
  [-6.5,  5.6, .14, 'energy' ],
  [-8.4,  4.2, .20, 'game' ],
  [-9.2,  2.1, .22, 'boost', [6], 8 ],
  [-8.3,   .0, .32, 'fork', [7,26] ],
  [-9.3, -2.5, .50, 'energy' ],
  [-8.1, -4.7, .73, 'game' ],
  [-5.9, -5.7, .82, 'energy' ],
  [-3.5, -5.3, .69, 'boost', [11], 13 ],
  [-2.2, -3.1, .40, 'switch' ],
  [  .0, -2.6, .32, 'fork', [13,28] ],
  [ 1.4, -4.6, .48, 'energy' ],
  [ 3.5, -5.8, .64, 'cache' ],
  [ 5.9, -5.5, .69, 'energy' ],
  [ 8.0, -4.4, .70, 'game' ],
  [ 9.3, -2.1, .57, 'boost', [18], 20 ],
  [ 8.9,   .4, .37, 'fork', [19,31] ],
  [ 9.3,  3.0, .36, 'energy' ],
  [ 7.5,  4.9, .35, 'game' ],
  [ 5.3,  5.9, .38, 'energy' ],
  [ 3.0,  5.6, .22, 'battle' ],
  [ 1.6,  3.7, .17, 'game', [0] ],
  [-3.7,  3.2, .15, 'plain' ],
  [-5.9,  1.9, .19, 'setback', [6], 2 ],
  [-6.4, -1.4, .36, 'setback', [27], 5 ],
  [-4.3, -2.1, .38, 'plain', [11] ],
  [ 2.3, -1.5, .26, 'setback', [29], 12 ],
  [ 4.6, -1.9, .32, 'game' ],
  [ 6.7, -1.1, .33, 'switch', [18] ],
  [ 6.8,  1.8, .20, 'setback', [32], 17 ],
  [ 4.3,  2.4, .18, 'theft', [23] ]
].map(([x,z,y,type,next,warp],i) => ({x,z,y,type,next:next||[i+1],warp}))
