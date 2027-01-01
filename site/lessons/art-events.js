import { svg, c, path, dot, box, at, move, fx, arrow, pilot, star, check, label, caption } from './picture.js'

// The actual second Gate Run room, with a route from the center-left start.
const room = [
  '#########',
  '#...#...#',
  '#.###.#.#',
  '#.#...#.#',
  '#.......#',
  '###...###',
  '#.#.#.#.#',
  '#...#...#',
  '#########'
]

const walls = room.map((row, y) => [...row].map((cell, x) => cell === '#'
  ? `<rect x="${97 + 14*x}" y="${9 + 14*y}" width="14" height="14" rx="2" fill="#306b88"/>
     <path d="M${98 + 14*x} ${11 + 14*y}h12" stroke="#69b3ca" stroke-width="2"/>`
  : '').join('')).join('')

const bot = `<path d="M0 -19V-27" stroke="#ffce75" stroke-width="4"/>
  <circle cy="-28" r="5" fill="#fff392"/>
  <rect x="-23" y="-20" width="46" height="40" rx="16" fill="#ff8d25"/>
  <rect x="-18" y="-13" width="36" height="23" rx="11" fill="#142342"/>
  <path d="M-10 -5v5M10 -5v5M-4 3q4 5 8 0" stroke="#fff1c5" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M-17 15l-5 9h11M17 15l5 9H11" fill="#ffcf74"/>`

const spike = `<path d="M-27 -5L-15 -9 -19 -24 -6 -17 4 -29 10 -15 25 -17 18 -3 30 7 14 11 15 26 2 18 -10 27 -13 14 -28 15 -20 3Z" fill="#ff7292"/>
  <circle r="17" fill="#bc305c"/>
  <path d="M-13 -5L-3 -11 9 -3 5 11 -8 8Z" fill="#811e52"/>
  <path d="M-13 -5L-3 -11 9 -3 -5 0Z" fill="#ed5572"/>`

const ball = `<circle r="14" fill="#f9fbff"/>
  <path d="M0 -7L7 -2 4 6H-4L-7 -2Z M-6 -12L0 -14 6 -12 0 -9Z M-13 0L-9 1 -7 8 -10 10Z M13 0L9 1 7 8 10 10Z" fill="#1d3054"/>`

const beachBall = `<circle r="16" fill="#fff"/>
  <path d="M0 -16A16 16 0 0 1 14 8Q-4 4 0 -16" fill="#ff546e"/>
  <path d="M14 8A16 16 0 0 1 -14 8Q2 -4 14 8" fill="#ffd54b"/>
  <path d="M-14 8A16 16 0 0 1 0 -16Q5 1 -14 8" fill="#27cceb"/>
  <circle cx="-3" cy="-4" r="5" fill="#fff"/>`

const gem = `<circle r="13" fill="#5feaff" stroke="#2286cb" stroke-width="3"/>
  <path d="M-8 -3Q-6 -9 0 -9" fill="none" stroke="white" stroke-width="3" stroke-linecap="round"/>`
const diamond = `<path d="M0 -15L14 0 0 15 -14 0Z" fill="#ff5e9b"/>
  <path d="M0 -15V0H-14Z" fill="#ffbbd3"/>
  <path d="M0 15V0H14Z" fill="#c63279"/>`

function iceWall(x, width) {
  return `<g transform="translate(${x} 48)">
    <rect width="${width}" height="36" rx="6" fill="#348bc2"/>
    <rect width="${width}" height="29" rx="6" fill="#8de8ff"/>
    <path d="M5 5H${width-5}" stroke="#efffff" stroke-width="5" stroke-linecap="round"/>
    <path d="M14 8L25 20 19 29M${width-18} 4l-12 15 7 10" stroke="#419bcb" stroke-width="3" fill="none"/>
    <path d="M${width/2-17} 10l-10 14h16l10-14Z" fill="#c5f8ff"/>
  </g>`
}

function pipe(bend, color) {
  return `<path d="${bend}" fill="none" stroke="#13395a" stroke-width="24"/>
    <path d="${bend}" fill="none" stroke="${color}" stroke-width="18"/>
    <path d="${bend}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4"/>`
}

const elbow = pipe('M0 -32V-22Q0 0 22 0H32', '#ff9d28')
const ports = pipe('M0 -32V-56M-32 0H-56', '#64ddfa') + `
  <path d="M-10 -35H10M-35 -10V10" stroke="#fff" stroke-width="6"/>`

const goalNet = `<rect x="52" y="33" width="216" height="89" rx="4" fill="#1b5572"/>
  <path d="M72 33v89M94 33v89M116 33v89M138 33v89M160 33v89M182 33v89M204 33v89M226 33v89M248 33v89M52 55h216M52 77h216M52 99h216" stroke="#6c9eb1" stroke-width="2"/>
  <path d="M52 122V33H268V122" fill="none" stroke="#effaff" stroke-width="8" stroke-linejoin="round"/>`

const join = (...parts) => parts.join('')
const ring = (x, y, rx, ry, color, width = 4) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="${width}"/>`

const wind = (x, y) => at(x, y, path('M-10 4L0 -4 10 4', 'none', c.mint, 5))

function twins(x, cells) {
  return at(x, 69, join(
    box(-56, -56, 112, 112, 12, '#244370'),
    path('M-18 -49V49M18 -49V49M-49 -18H49M-49 18H49', 'none', '#537698', 2),
    ...cells.map(i => star((i % 3 - 1)*36, (Math.floor(i/3) - 1)*36, 15))
  ))
}

function stack(x, pieces, selected) {
  return at(x, 0, join(
    box(-25, 38, 50, 102, 10, '#23395e', selected ? c.mint : c.gray, 3),
    ...pieces.map((piece, i) => at(0, 55 + i*33, piece))
  ))
}

const power = join(
  box(86, 107, 148, 20, 8, '#263652'),
  box(89, 110, 93, 14, 5, c.cyan, 'none'),
  box(173, 109, 18, 16, 4, c.mint, 'none'),
  path('M182 102v30', 'none', c.white, 4)
)

export const art = {
  tempest: svg(
    '<ellipse cx="160" cy="97" rx="130" ry="39" fill="#3c2868"/>',
    ring(160, 97, 130, 39, '#a45598', 3),
    dot(94, 91, 17, c.orange),
    star(94, 91, 13),
    ring(94, 91, 71, 26, '#ff4665', 9),
    ring(94, 91, 71, 26, '#ffbe63', 3),
    fx(ring(165, 91, 20, 7, c.mint, 4)),
    arrow(126, 84, 126, 30, c.gold),
    move(pilot(165, 38, 54), 0, 28),
    arrow(198, 31, 198, 84, c.gold),
    fx(label(242, 59, '+1', 25, c.mint), 'pop')
  ),

  glacier: svg(
    box(20, 6, 280, 132, 14, '#226c9e', '#8eeeff'),
    iceWall(20, 113), iceWall(207, 93),
    wind(170, 37), wind(170, 20),
    path('M95 112H143Q170 112 170 87V55', 'none', c.gold, 5),
    arrow(170, 75, 170, 49),
    arrow(61, 112, 105, 112, c.gold),
    move(pilot(170, 103, 46), -69, 13),
    fx(check(210, 25, 15), 'pop')
  ),

  sentry: svg(
    box(22, 11, 276, 122, 13, '#37396b', '#a298f0'),
    box(83, 36, 44, 94, 4, '#a02c54', c.coral),
    path('M105 36V129', 'none', '#ffde91', 7),
    box(72, 10, 66, 23, 8, '#e9285a'),
    box(92, 23, 26, 16, 5, '#f97468'),
    move(pilot(105, 27, 37, c.coral), 42, 0),
    arrow(191, 29, 145, 29, c.coral),
    pilot(105, 91, 44, c.pink),
    fx(star(119, 68, 11, c.coral), 'pop'),
    arrow(134, 103, 199, 103, c.gold),
    box(208, 68, 69, 64, 10, '#096760', c.mint),
    path('M215 75h55', 'none', '#74ffe0', 5),
    move(pilot(243, 105, 47), -87, 0),
    fx(check(243, 48, 15), 'pop')
  ),

  lifeline: svg(
    arrow(47, 65, 98, 65, c.coral),
    move(at(126, 65, spike), -50, 0),
    fx(ring(197, 71, 45, 46, c.mint, 5)),
    at(197, 73, bot),
    move(pilot(148, 114, 43), -42, 0),
    arrow(197, 36, 197, 10, c.mint),
    fx(check(253, 38, 16), 'pop')
  ),

  keeper: svg(
    goalNet,
    ring(160, 117, 51, 12, c.mint, 5),
    arrow(80, 110, 121, 110, c.gold),
    move(pilot(160, 94, 50), -63, 0),
    fx(path('M122 70Q160 33 198 70', 'none', c.mint, 7)),
    arrow(114, 15, 143, 43, c.coral),
    arrow(175, 42, 221, 12, c.mint),
    move(at(160, 42, ball), -42, -25),
    fx(check(246, 87), 'pop')
  ),

  volley: svg(
    '<ellipse cx="160" cy="108" rx="130" ry="29" fill="#4d65bb"/>',
    ring(160, 113, 56, 18, c.gold, 5),
    arrow(66, 108, 108, 108),
    move(pilot(160, 101, 44), -64, 0),
    arrow(104, 16, 141, 55, c.coral),
    arrow(179, 55, 226, 12, c.mint),
    move(at(160, 59, beachBall), -48, -38),
    fx(label(238, 80, '+1', 25, c.mint), 'pop')
  ),

  discus: svg(
    dot(85, 73, 55, '#24365f', '#ef9b79', 5),
    ...Array.from({ length: 12 }, (_, i) =>
      at(85, 73, path('M0 -49v8', 'none', c.white), 1, i*30)),
    path('M64 26Q85 17 106 26', 'none', c.mint, 6),
    move(arrow(85, 82, 85, 33, c.white, 6), 13, 8),
    dot(85, 82, 7, c.gold),
    wind(163, 97), wind(163, 81), wind(163, 65),
    wind(275, 97), wind(275, 81), wind(275, 65),
    arrow(220, 117, 220, 47, c.mint, 6),
    move(at(220, 30, join(
      '<ellipse rx="29" ry="13" fill="#1f5770" stroke="white" stroke-width="4"/>',
      '<ellipse rx="25" ry="9" fill="#27cbea"/>',
      path('M-22 0h44', 'none', c.white, 3)
    )), 0, 77)
  ),

  putt: svg(
    '<ellipse cx="160" cy="65" rx="144" ry="47" fill="#20885e" stroke="#79d892" stroke-width="3"/>',
    '<ellipse cx="242" cy="58" rx="26" ry="14" fill="#16223e" stroke="#b4f7bd" stroke-width="4"/>',
    path('M242 57V11', 'none', c.white, 4),
    path('M244 11L279 21 244 32Z', c.coral, 'none'),
    path('M66 80L219 61', 'none', c.white, 3),
    arrow(120, 73, 205, 63, c.gold),
    move(dot(233, 60, 11, c.white), -167, 20),
    power,
    fx(label(59, 29, '+3', 24, c.gold), 'pop')
  ),

  conduit: svg(
    at(80, 79, join(ports, elbow)),
    fx(arrow(136, 78, 175, 78, c.gold)),
    label(156, 46, 'Left', 19),
    at(260, 79, join(ports, at(0, 0, elbow, 1, -90))),
    fx(check(276, 112), 'pop')
  ),

  orbitals: svg(
    stack(55, [gem, diamond, star(0, 0, 15)], true),
    stack(120, [diamond, gem, gem], false),
    move(at(55, 21, gem), 0, -6),
    arrow(20, 12, 20, 50, c.mint),
    arrow(153, 55, 177, 55),
    fx(at(200, 55, diamond), 'pop'),
    arrow(201, 76, 201, 99),
    fx(star(201, 118, 16), 'pop'),
    arrow(222, 111, 246, 88),
    fx(at(276, 69, join(
      ...Array.from({ length: 8 }, (_, i) =>
        at(0, 0, path('M0 -25v-8', 'none', c.gold, 5), 1, i*45)),
      label(0, 0, '+3', 27, c.mint)
    )), 'pop')
  ),

  mirror: svg(
    twins(80, [0, 1, 5, 6]),
    twins(240, [2, 1, 3, 8]),
    path('M160 12v120', 'none', '#6180b0', 3),
    fx(check(160, 67, 17), 'pop'),
    caption(160, 116, 'Match', 18, c.mint)
  ),

  maze: svg(
    box(97, 9, 126, 126, 6, '#102743'),
    walls,
    path('M146 72H118V30', 'none', c.mint, 5),
    arrow(118, 68, 118, 43, c.mint, 4),
    fx(star(118, 30, 13)),
    pilot(146, 72, 20),
    arrow(72, 72, 96, 72, c.gold),
    fx(check(257, 30, 16), 'pop')
  )
}
