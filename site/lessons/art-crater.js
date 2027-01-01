import { svg, c, path, dot, box, at, move, fx, arrow, pilot, label, check, cross, star } from './picture.js'

const { ink, navy, cyan, white, mint, orange, gold, coral, purple, gray } = c
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const line = (d, color, w = 4) => path(d, 'none', color, w)
const glint = (x, y, r = 13) => fx(star(x, y, r), 'pop')
const quarter = (x, y, color, angle) => at(x, y,
  dot(0, 0, 21, navy, color, 3) + arrow(0, 11, 0, -11, color, 5), 1, angle)

function wing() {
  return repeat(4, i => at(0, 0,
    path('M0 0L-35-21-23-43 21-36Z', i % 2 ? coral : cyan, ink) +
    line('M-24-24L-17-35 7-31', white, 2), 1, i * 90))
}

function skate(x, y, lean) {
  return at(x, y,
    pilot(lean * 10, -22, 52) +
    box(-45, 1, 90, 9, 4, cyan) +
    line('M-51 11L-43 18H43L51 11', white, 4) +
    line(lean < 0 ? 'M-42 18H-4' : 'M4 18H42', gold, 7), 1, lean * 13)
}

const bead = (x, y) => dot(x, y, 10, gray) + dot(x - 3, y - 3, 4, white, 'none')
const socket = (x, y) => dot(x, y, 14, ink, gold, 3)
const rock = (x, y, color, angle) => at(x, y,
  path('M-23 5L-19-14-4-21 13-17 23-4 18 15 0 21-17 16Z', color, ink) +
  path('M-18-11L-4-20 11-16 0-10Z', white, 'none') +
  dot(0, 0, 15, ink, 'none') + arrow(0, 8, 0, -8, white, 3), 1, angle)
const crystal = (x, y, color, size = 1, angle = 0) => at(x, y,
  path('M-16-12L0-29 16-12 11 21H-11Z', color, ink) +
  path('M0-23L-11-10-7 13-5-9Z', white, 'none'), size, angle)
const fork = (x, y) => crystal(x - 6, y, gold, .57, -21) + crystal(x + 6, y, gold, .57, 21)
const jewel = (x, y) => at(x, y, path('M0-13L10 0 0 13-10 0Z', cyan, ink) +
  path('M0-9L-6 0H0Z', white, 'none'))

const sail = (x, y, open) => at(x, y,
  line('M0-14V26', gray, 6) + pilot(0, 0, 39) + box(-26, 18, 52, 7, 3, cyan) +
  (open ? box(-42, -26, 84, 14, 5, orange) + repeat(6, i => line('M' + (i * 14 - 35) + '-23v8', gold)) +
    dot(0, -20, 12, gold, white, 3) : box(-11, -27, 22, 9, 3, orange)))
const plug = 'M-31-17H-12V-31H12V-17H31V32H-31Z'
const groove = (y, color) => line('M-29-7L29 ' + y, ink, 12) + line('M-29-7L29 ' + y, color, 6)
const bell = path('M-25 15Q-16 11-16-5A16 16 0 0 1 16-5Q16 11 25 15Z', gold, ink) +
  box(-12, -10, 24, 16, 8, ink) + line('M-5-4v3M5-4v3', cyan, 3) +
  dot(0, 17, 6, orange) + box(-25, 11, 50, 7, 3, gold)

export const art = {
  corkscrew: svg(
    dot(75, 72, 60, '#18556b', gold, 4),
    at(75, 72, fx(wing(), 'wiggle') + pilot(0, 0, 51)),
    path('M56 23Q124 6 127 78', 'none', white, 4), arrow(125, 59, 126, 84, white),
    quarter(171, 49, cyan, 0), arrow(198, 49, 220, 49),
    fx(quarter(250, 49, gold, 90)), arrow(250, 78, 250, 95),
    quarter(250, 118, gray, 180), fx(label(176, 103, '+1', 26, mint), 'pop')
  ),
  bellows: svg(
    box(21, 12, 278, 39, 13, coral, gray, 3),
    box(25, 16, 135, 31, 9, cyan, 'none'),
    line('M41 15V48M279 15V48', white),
    box(153, 7, 14, 49, 7, gold), dot(160, 31, 11),
    arrow(89, 32, 130, 32, white), arrow(231, 32, 190, 32, white),
    pilot(160, 98, 57), box(121, 120, 78, 12, 6, '#297280'),
    label(65, 78, 'Fill', 23, cyan), fx(arrow(100, 107, 29, 107, cyan, 6)),
    label(255, 78, 'Pump', 23, gold), fx(arrow(220, 107, 291, 107, gold, 6), 'pulse', .65)
  ),
  pumice: svg(
    line('M18 120H302', gray, 3),
    skate(76, 91, -1), arrow(59, 40, 20, 49, gold, 5),
    glint(33, 108), fx(label(86, 21, 'Flex', 22, mint), 'pop'),
    line('M111 59Q157-10 209 51', cyan), arrow(196, 39, 211, 53, cyan),
    move(skate(236, 85, 1), -20, -19), arrow(252, 34, 293, 43, gold, 5),
    glint(282, 106)
  ),
  dimple: svg(
    dot(72, 72, 60, '#217787', orange, 4), socket(81, 50), socket(104, 92),
    arrow(32, 50, 56, 50, white), arrow(48, 92, 72, 92, white),
    move(bead(81, 50), -35, 0), move(bead(104, 92), -35, 0),
    fx(arrow(128, 24, 100, 24, mint)), label(164, 23, 'Brake', 19, mint),
    arrow(143, 72, 177, 72),
    dot(247, 72, 57, '#217787', orange, 4),
    line('M236 24Q266 72 236 120', gray, 7),
    socket(221, 48), socket(273, 96), fx(check(292, 31), 'pop')
  ),

  // Example strip with a fault on notch two. Choices resolve in pilot order.
  scarline: svg(
    ...[0, 1].map(row => at(97, row ? 103 : 40,
      label(-18, 0, row ? '3' : '1', 25) +
      repeat(4, i => box(9 + i * 34, -21, 30, 42, 6, i === 1 ? coral : navy, gray, 2)) +
      line('M51-12L66 12M51 12L66-12', white, 5) +
      line(row ? 'M13 29H59' : 'M13 29H35', row ? coral : mint, 5) +
      move(at(row ? 59 : 24, -17, path('M-5-17H5V-5L0 3-5-5Z', gold, ink)), -11, -4) +
      fx(row ? cross(175, 0, 18) : check(175, 0, 18), 'pop'))),
    arrow(52, 39, 21, 39, mint), arrow(21, 102, 52, 102, coral)
  ),
  geode: svg(
    dot(88, 72, 58, navy, purple),
    rock(88, 24, gold, 0), rock(88, 120, mint, 180),
    rock(29, 72, cyan, -90), rock(147, 72, purple, 90),
    pilot(88, 72, 42), fx(dot(147, 72, 28, 'none', gold, 4)),
    label(201, 72, '?', 36, white),
    move(at(265, 36, pilot(0, -3, 42) + box(-28, 15, 56, 11, 4, purple)), 0, 12),
    arrow(303, 53, 303, 21, mint),
    path('M231 98L253 95 263 111 249 122 230 116ZM269 102L298 96 303 114 283 119Z', purple, ink),
    fx(cross(266, 109), 'pop')
  ),
  facet: svg(
    box(22, 14, 276, 68, 12, '#372f54', gray),
    ...[purple, cyan, gold].map((color, i) => at(69 + 91 * i, 48,
      crystal(0, 0, color, 1.12) + box(-29, -13, 58, 30, 8, ink) +
      label(0, 2, ['×2', '+2', '+5'][i], 24, color))),
    fx(dot(251, 48, 35, 'none', gold, 4)), arrow(117, 109, 194, 109),
    move(at(244, 94, line('M0 0V35', orange, 9) +
      box(-22, -9, 44, 18, 5, cyan) + box(-25, -10, 9, 20, 3, gray)), -65, 11),
    glint(275, 80), pilot(62, 113, 47)
  ),
  prismpress: svg(
    box(14, 17, 207, 111, 14, '#294467'),
    dot(123, 72, 50, '#156373', cyan, 4),
    move(box(91, 13, 64, 12, 5, orange), 0, -9),
    move(box(91, 119, 64, 12, 5, orange), 0, 9),
    jewel(38, 41), arrow(28, 83, 63, 83, white),
    move(fork(109, 64), -38, 0), move(jewel(141, 92), -38, 0),
    fork(247, 27), label(285, 28, '4', 23, gold),
    jewel(247, 70), label(285, 70, '1', 23, cyan),
    fx(label(265, 113, '+5', 27, mint), 'pop')
  ),

  sipper: svg(
    box(13, 75, 294, 57, 8, '#156373'), line('M16 75H304', white),
    line('M160 14V130', gray, 2),
    move(sail(85, 48, true), 0, 43), arrow(30, 106, 30, 43, mint),
    fx(label(91, 106, '+1', 25, mint), 'pop'),
    move(line('M185 33H226M199 48H232M188 61H217', coral, 5) + arrow(237, 47, 270, 47, coral), -20, 0),
    move(sail(232, 104, false), 0, -27), arrow(290, 40, 290, 102, mint)
  ),
  drumfoot: svg(
    box(17, 13, 286, 119, 58, '#eaa05e', gold, 4),
    '<circle cx="52" cy="82" r="22" fill="none" stroke="#512a42" stroke-width="5" stroke-dasharray="10 9"/>',
    repeat(4, i => fx(dot(84 + 13 * i, 82, 3 + i, '#7b4b54'), 'bob', .16 * i)),
    fx(dot(165, 82, 24, 'none', ink, 5)),
    path('M187 91L196 75 205 85 218 62 229 80 239 70 247 91Z', coral, ink),
    arrow(198, 49, 223, 49, coral), move(pilot(260, 43, 44), -10, 45),
    arrow(263, 103, 263, 73, mint)
  ),
  tessera: svg(
    at(58, 72, path(plug, '#249997', orange) + groove(-7, white)),
    cross(86, 112, 14),
    at(155, 72, path(plug, '#249997', orange) + groove(18, white)),
    fx(arrow(197, 92, 220, 92)),
    at(264, 72, line('M-51-7H-29M29 18H47', cyan, 8) +
      path(plug, ink, gold) + move(path(plug, '#249997', gold) + groove(18, white), -28, 0)),
    fx(check(267, 121), 'pop')
  ),
  capstan: svg(
    dot(85, 72, 63, '#249997'), dot(85, 72, 50, '#873951', gold, 20),
    repeat(4, i => at(85, 72, arrow(-12, -50, 12, -50, ink, 3), 1, 90 * i)),
    line('M85 72L127 45', white, 6), dot(85, 72, 14, orange),
    fx(pilot(127, 42, 41), 'bob'), label(185, 72, '×3', 26, gold),
    line('M259 14V128', gray), move(at(259, 41, bell), 0, 66),
    arrow(299, 117, 299, 31, mint), glint(228, 23)
  )
}
