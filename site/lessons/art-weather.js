import { svg, c, path, dot, box, at, fx, move, arrow, pilot, check, cross, label, caption } from './picture.js'

const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const line = (d, color, width) => path(d, 'none', color, width)
const ring = (x, y, radius, color) => dot(x, y, radius, 'none', color, 4)

function float(x, y, state) {
  const broken = state === 'broken'
  const safe = state === 'safe'
  return at(x, y,
    box(-39, 0, 78, 27, 7, c.blue) +
    path('M-40 0L-30 -15H30L40 0L30 12H-30Z', safe ? c.mint : broken ? c.coral : c.gray, c.ink) +
    box(-29, 3, 58, 6, 3, c.ink, c.ink, 1) +
    line('M-27 6H' + (broken ? -21 : 27), broken ? c.coral : safe ? c.mint : c.cyan, 4) +
    (broken ? line('M-8 -10L8 2M8 -10L-8 2', c.ink, 5) : ''),
    1, broken ? -11 : 0)
}

const spring = x => at(x, 0,
  line('M0 0L-6 3L6 6L-6 9L6 12L0 15', c.gold, 3) +
  box(-7, 14, 14, 6, 2, c.ink, c.orange, 2))

function windGauge() {
  return at(80, 72,
    dot(0, 0, 47, '#215369', c.gold, 5) +
    repeat(12, i => at(0, 0, line('M0 -40V-35', c.white, 3), 1, i * 30)) +
    repeat(7, i => at(-26, (i - 3) * 8,
      line('M0 0Q16 -5 37 0', i % 2 ? c.mint : '#b1e84a', 4) +
      path('M34 -3Q48 -5 48 0Q48 5 34 3Z', c.gold, c.orange, 1),
      1 - Math.abs(i - 3) * .09, (i - 3) * 3)) +
    arrow(-15, 0, 32, 0, c.white, 5) +
    fx(ring(0, 0, 54, c.mint), 'pulse'))
}

const river = 'M41 25H236A23 23 0 0 1 236 71H84A23 23 0 0 0 84 117H279'
const copper = 'M41 25H236A23 23 0 0 1 236 71H148'
function mark(i) {
  const bend = 23 * Math.PI
  let d = (542 + 2 * bend) * (i + 1) / 60
  const color = i < 31 ? c.white : c.cyan
  const bead = (x, y) => dot(x.toFixed(1), y.toFixed(1), 2.7, color, c.ink, 1)
  if (d < 195) return bead(41 + d, 25)
  d -= 195
  if (d < bend) {
    return bead(236 + 23 * Math.sin(d / 23), 48 - 23 * Math.cos(d / 23))
  }
  d -= bend
  if (d < 152) return bead(236 - d, 71)
  d -= 152
  if (d < bend) {
    return bead(84 - 23 * Math.sin(d / 23), 94 - 23 * Math.cos(d / 23))
  }
  return bead(84 + d - bend, 117)
}

function tree(x, survey) {
  const colors = [c.gold, c.pink, c.cyan, '#b1e84a']
  return at(x, 72,
    box(-59, -59, 118, 118, 10, survey ? '#384d84' : '#155365') +
    line('M0 -49V50M-38 -24H38M-38 24H38', '#b2703e', 7) +
    box(-21, 46, 42, 8, 3, c.orange) +
    colors.map((color, i) => {
      const left = i % 2 === 0
      const active = i === 1
      const dish = path('M-11 -4Q0 16 11 -4Z', color, c.ink, 2) +
        line('M0 2L4 -9', c.white, 2) + dot(4, -9, 3, color, c.ink, 1)
      return at(left ? -28 : 28, i < 2 ? -23 : 23,
        repeat(25, j => dot((j % 5 - 2) * 9, (Math.floor(j / 5) - 2) * 9, 1.6, c.gray, c.gray, 0)) +
        (active ? ring(9, -9, 15, c.mint) : '') +
        (active && !survey
          ? arrow(-12, 7, 1, -2, c.white, 3) + move(at(9, -9, dish), -18, 9)
          : at(active ? 9 : left ? -9 : 0, active ? -9 : 0, dish)))
    }).join(''))
}

const receiver = box(-31, -15, 62, 46, 13, c.orange) +
  box(-23, -9, 46, 22, 8, c.ink) +
  dot(-10, 2, 4, c.mint, c.mint, 0) + dot(10, 2, 4, c.mint, c.mint, 0) +
  line('M-6 20Q0 26 6 20', c.white, 3)

const tray = (x, y, safe) => at(x, y,
  box(-48, 0, 96, 17, 4, c.blue, safe ? c.mint : c.coral, 4) +
  line('M-27 7H27', c.white, 3), 1, safe ? 0 : 24)

const pump = box(-20, 0, 40, 18, 4, c.orange) +
  line('M-17 5H17M-17 12H17', c.gold, 3) + box(-23, -4, 46, 8, 4, c.mint)

function root(x, direction) {
  return at(x, 63, '<g transform="scale(' + direction + ' 1)">' +
    box(-21, -17, 102, 34, 13, c.blue, c.cyan) +
    line('M-13 0H66', c.coral, 9) +
    repeat(4, i => path('M' + (i * 16) + ' 0l8 -10l6 10Z', c.orange, c.orange, 1)) +
    dot(62, 0, 15, '#b61d47') +
    dot(57, -3, 3, c.gold) + dot(67, -3, 3, c.gold) +
    line('M54 5L59 2L64 6L69 2', c.white, 2) +
    ring(86, 0, 20, c.mint) +
    move(at(94, 9, line('M-21 -17L9 12M-21 6L9 -12', c.white, 5) +
      dot(-5, -4, 4, c.gold)), 9, 9) +
    '</g>')
}

export const art = {
  faultline: svg(
    move(float(53, 105, 'broken'), 0, -24), float(137, 83, 'broken'),
    float(223, 83, 'safe'), float(266, 39, 'safe'),
    move(pilot(130, 45, 48), -22, 4),
    arrow(158, 44, 200, 60, c.mint),
    fx(check(223, 51, 13), 'pop'),
    arrow(52, 40, 52, 65, c.coral)
  ),
  knuckle: svg(
    path('M21 104Q158 87 299 104L283 132H37Z', '#91444d', c.orange, 4),
    line('M31 111Q160 97 288 111', c.gold, 3),
    move(at(116, 77, pilot(0, -23, 50) + spring(-9) + spring(9), 1, 12), -23, -10),
    arrow(47, 63, 78, 63),
    move(at(176, 76, pilot(0, -23, 50, c.coral) + spring(-9) + spring(9), 1, 24), -11, 2),
    fx(at(145, 57, path('M-15 -6L-5 -5L-7 -18L3 -8L14 -15L9 -3L20 1L8 5L12 16L1 9L-6 17L-7 6L-18 8Z', c.gold, c.white, 2)), 'pop'),
    arrow(217, 63, 263, 44, c.coral),
    caption(141, 17, 'Plant', 18, c.mint)
  ),
  gimbal: svg(
    path('M27 76Q123 84 294 116Q156 155 27 76Z', '#246594', c.cyan, 4),
    at(218, 101, path('M-40 0A40 10 0 1 0 40 0A40 10 0 1 0 -40 0', c.navy, c.coral, 4), 1, 12),
    cross(218, 96, 13),
    move(at(218, 45, path('M-20 5L-17 -12L0 -21L18 -12L22 4L5 20L-12 16Z', c.cyan, c.white) +
      path('M-17 -12L0 -21L18 -12L3 0Z', c.white, c.white, 1)), 16, -16),
    arrow(218, 69, 218, 81, c.coral),
    move(pilot(102, 61, 52), 33, 7),
    arrow(76, 58, 34, 47, c.mint)
  ),
  vane: svg(
    windGauge(),
    arrow(144, 72, 176, 72, c.mint),
    dot(235, 72, 39, c.ink, c.cyan, 5),
    arrow(210, 72, 260, 72, c.white, 7),
    fx(check(274, 104), 'pop')
  ),
  inlay: svg(
    box(17, 8, 286, 128, 14, '#237665', c.gold),
    line(river, c.ink, 22), line(river, '#247ab0', 17),
    line(copper, c.orange, 10), line(copper, c.gold, 5),
    repeat(60, mark),
    move(at(148, 71, dot(0, 0, 13, c.ink, c.gold, 4) + dot(0, 0, 5, c.white) +
      box(-8, -26, 16, 15, 4, c.orange)), 24, 0),
    arrow(120, 51, 87, 51, c.white)
  ),
  caliper: svg(
    tree(77, true), tree(243, false),
    arrow(142, 72, 178, 72, c.mint),
    fx(check(288, 20, 12), 'pop')
  ),
  whisker: svg(
    at(105, 97, fx(line('M0 -15C-44 -20 -31 -85 11 -75C52 -65 33 -19 4 -29C-14 -37 -4 -56 10 -49', c.gold, 7), 'wiggle') + receiver),
    at(221, 97, fx(repeat(5, i => at(0, -12,
      line('M0 0V-54', c.pink, 5) + dot(0, -54, 7, c.pink, c.white, 2), 1, (i - 2) * 30)), 'wiggle') + receiver),
    label(37, 94, 'Curl', 22, c.gold),
    label(284, 94, 'Fan', 22, c.pink),
    line('M160 20V124', c.blue, 3)
  ),
  spritz: svg(
    dot(160, 72, 60, '#185485', c.blue, 4),
    repeat(6, i => {
      const angle = [-45, -90, -135, 180, 90, 0][i] * Math.PI / 180
      const x = 160 + 44 * Math.cos(angle)
      const y = 72 + 44 * Math.sin(angle)
      return dot(x, y, 12, c.blue, c.ink, 3) + dot(x, y, 6, c.cyan)
    }),
    at(204, 72, dot(0, 0, 19, c.coral, c.gold, 4) +
      path('M-6 -12H5L-1 -2H10L-7 12L-3 3H-11Z', c.white, c.white, 1) +
      fx(ring(0, 0, 23, c.white))),
    box(152, 64, 29, 16, 4, c.orange), dot(160, 72, 10, c.ink, c.gold),
    move(dot(190, 72, 5, c.cyan, c.white), -10, 0),
    arrow(235, 72, 256, 72, c.mint),
    dot(283, 72, 18, c.cyan, c.white, 4),
    line('M274 76L292 68', c.ink, 5)
  ),
  gondola: svg(
    tray(69, 104, false), tray(239, 102, true),
    line('M92 89Q135 7 198 60', c.gold, 4),
    arrow(197, 59, 225, 83, c.gold),
    move(pilot(155, 30, 42), -28, 17),
    cross(65, 66),
    at(239, 95, path('M-21 0A21 8 0 1 0 21 0A21 8 0 1 0 -21 0', c.ink, c.mint, 3) +
      dot(-7, 0, 4, c.white) + dot(7, 0, 4, c.white)),
    check(277, 68)
  ),
  vapor: svg(
    path('M16 92L295 23V65L16 134Z', '#235671', c.blue),
    path('M19 105L32 73L41 94L59 64L70 86L85 74L92 113L16 134Z', c.cyan, c.white),
    arrow(41, 50, 88, 40, c.cyan),
    at(153, 82, box(-38, -24, 76, 48, 3, '#237ebf') +
      box(-31, -14, 62, 28, 4, c.gold, c.orange) +
      arrow(-17, 0, 17, 0, c.ink, 4), 1, -14),
    move(pilot(149, 47, 48), -18, 4),
    arrow(182, 36, 231, 23, c.mint),
    at(270, 38, box(-26, -21, 52, 46, 7, c.mint) +
      box(-18, -14, 36, 35, 4, c.ink) + check(0, 1, 12))
  ),
  tiller: svg(
    path('M83 144Q82 86 13 72V0H201Q282 35 282 144Z', '#127bb4', 'none'),
    line('M83 144Q82 86 13 72', c.mint, 5),
    arrow(112, 63, 64, 34, c.gold),
    at(178, 95, path('M-82 -9Q0 -33 82 -9L65 18H-65Z', c.orange, c.gold) +
      repeat(2, i => at(i ? 35 : -35, -10,
        pump + move(at(0, -24, pilot(0, 0, 48, i ? c.coral : c.cyan), 1, -13), 0, -8) +
        arrow(28, -42, 28, -10, c.mint))), 1, -6),
    fx(line('M89 102L72 96M85 113L63 113M257 89L275 78M263 101L294 96', c.cyan, 5), 'blink')
  ),
  warren: svg(
    box(13, 23, 294, 106, 25, '#205954', '#419b78', 4),
    root(27, 1), root(293, -1),
    pilot(105, 107, 43), pilot(215, 107, 43, c.coral),
    dot(160, 75, 17, '#daf348'),
    dot(153, 74, 3, c.ink), dot(167, 74, 3, c.ink),
    line('M155 81Q160 85 165 81', c.ink, 2),
    fx(path('M160 62Q130 58 136 36Q157 35 160 59Q163 29 187 32Q186 55 160 62Z', c.mint, c.ink), 'wiggle'),
    check(160, 108, 12)
  )
}
