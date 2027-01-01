import { svg, c, path, dot, box, at, move, fx, arrow, pilot, star, check, label, caption } from './picture.js'

const { ink, blue, cyan, mint, gold, orange, coral, pink, purple, white, gray } = c
const ring = (x, y, r, color = mint) => dot(x, y, r, 'none', color, 3)
const water = path('M10 32h27m-15 8h32M259 89h28m-17 8h40M12 117h25m-13 8h28', 'none', '#265478')
const pearl = (x, y, ribbed = false) => at(x, y,
  dot(0, 0, 13, white, pink, 3) + dot(-4, -5, 3, white, 'none') +
  (ribbed ? path('M-4 -11Q-9 0 -4 11M4 -11Q9 0 4 11', 'none', orange, 3) : ''))
const skiff = (x, y, color) => at(x, y,
  path('M-23 -19H10L33 0 10 19H-23Z', blue, white) +
  path('M-21 -13H9L25 0 9 13H-21Z', ink, color) + pilot(0, -6, 37, color))
const shell = dot(0, -20, 6, ink, gold, 3) +
  path('M-20 13L-12 -15H12L20 13Z', orange, gold, 4) +
  path('M-11 4L-7 -9H5', 'none', white) + box(-23, 10, 46, 8, 4, gold)
const mail = box(-23, -15, 46, 30, 5, white, orange, 3) +
  path('M-21 -12L0 3 21 -12M-21 12L-7 0M21 12L7 0', 'none', orange, 2)
const seam = (x, y) => at(x, y,
  dot(0, 0, 21, '#6e3157', orange, 3) +
  path('M0 10V-10M-14 1V-7M14 1V-7M-14 0L0 10 14 0', 'none', coral, 8) +
  path('M-14 -8h1M0 -11h1M14 -8h1', 'none', pink, 5))
const hammer = at(0, 0, box(-4, -9, 8, 31, 3, orange) + box(-17, -16, 34, 14, 4, gray) +
  path('M-12 -12H10', 'none', white), 1, 45)
const reed = (x, y) => at(x, y,
  path('M-12 10L-15 -14 -4 1 0 -22 8 0 18 -13 12 10Z', mint, '#176b68') +
  path('M-12 11H12', 'none', '#2f9680', 7))
const rock = (x, y) => at(x, y,
  path('M-31 13L-24 -11 -5 -19 17 -14 32 13 9 22 -18 20Z', '#48658d', ink) +
  path('M-25 1L-22 -10 -5 -18 16 -12 22 3 0 7Z', '#7ea3c8', 'none') +
  path('M-15 -6L-5 -11 6 -9', 'none', white))
const coralBank = (y, height) => at(176, y,
  box(-10, -height / 2, 20, height, 8, coral) +
  path("M0 0L-16 -7M0 0L16 -7M0 0L-16 7M0 0L16 7", "none", coral, 9) +
  path("M-16 -7h1M16 -7h1M-16 7h1M16 7h1", "none", pink, 5))
const gate = (x, y, width, color) => box(x, y, width, 16, 4, color) +
  path(`M${x + 6} ${y + 5}h${width - 12}`, 'none', white, 2)
const jaw = (x, y) => at(x, y,
  box(-30, -27, 60, 54, 7, 'none', gold, 5) +
  path('M-30 -14L-17 -6 -30 1 -17 9 -30 16M30 -14L17 -6 30 1 17 9 30 16', orange, gold))
const piston = (x, color) => move(
  box(x - 9, 86, 18, 44, 3, gray) + box(x - 23, 80, 46, 13, 5, color) +
  arrow(x, 122, x, 98, white), 0, 10)

export const art = {
  chime: svg(
    box(16, 58, 288, 41, 12, '#b27146'),
    ...[68, 160, 252].map(x => dot(x, 78, 19, blue, gold, 4)),
    pilot(160, 25, 40), pilot(160, 119, 40, pink),
    caption(83, 25, 'Cast'), caption(239, 119, 'Tune'),
    arrow(115, 28, 137, 55, cyan), arrow(206, 116, 182, 90, pink),
    fx(ring(160, 78, 32), 'pulse', .4), move(at(160, 74, shell), 0, -9),
    path('M194 62l10 -7M199 74h13M126 62l-10 -7M121 74h-13', 'none', gold, 4),
    fx(check(246, 27), 'pop', .5)
  ),
  bore: svg(
    water, path('M72 99Q160 -18 248 99', 'none', '#995431', 13),
    path('M72 99Q160 -18 248 99', 'none', gold, 4),
    seam(72, 99), seam(126, 48), seam(194, 48), seam(248, 99),
    pilot(42, 70, 47), pilot(278, 70, 47, pink),
    move(at(63, 71, hammer, 1, 112), -8, -7), move(at(257, 71, hammer, 1, -202), 8, -7),
    fx(star(72, 79, 11), 'pop'), fx(star(248, 79, 11), 'pop'),
    box(130, 78, 60, 35, 17, gold), box(140, 84, 40, 21, 10, ink),
    dot(151, 94, 5, cyan), dot(169, 94, 5, cyan),
    arrow(160, 114, 160, 136, mint), label(160, 16, '3 hits')
  ),
  parcelwing: svg(
    water, box(18, 89, 71, 28, 12, blue), pilot(52, 73, 49),
    ring(265, 85, 40), pilot(265, 85, 48, pink),
    path('M78 60Q158 -26 242 60', 'none', cyan, 4),
    arrow(218, 39, 241, 59, cyan),
    move(at(158, 27, mail, 1, 7), -12, 6),
    at(241, 99, mail, .79), fx(check(241, 99, 12), 'pop', .5),
    caption(53, 130, 'Send'), caption(263, 133, 'Stamp')
  ),
  rebound: svg(
    box(17, 18, 286, 107, 12, '#194669'),
    gate(18, 18, 16, cyan), gate(286, 18, 16, coral),
    path('M30 71H292', 'none', blue, 3),
    pilot(62, 92, 46), pilot(252, 91, 44, coral),
    at(91, 83, box(-6, -24, 12, 48, 5, mint), 1, 34),
    arrow(215, 99, 115, 99, coral), arrow(116, 74, 273, 34, gold),
    fx(star(108, 83, 16), 'pulse'), move(dot(188, 56, 11, gold, white), -23, 6),
    fx(path('M278 19L297 31 283 37 301 48', 'none', coral, 6), 'blink'),
    caption(151, 29, 'Deflect')
  ),
  wake: svg(
    box(12, 10, 296, 124, 14, '#164a79'),
    path('M16 16H301M16 128H301', 'none', mint, 7),
    ...[65, 89, 113].map(y => reed(189, y)),
    ...[35, 59, 83].map(y => reed(95, y)),
    path('M14 112Q45 55 73 112Q103 139 132 112L117 132H14Z', cyan, white),
    fx(path('M18 70Q40 28 63 70M37 79Q51 51 63 79', 'none', cyan, 5), 'bob'),
    pilot(35, 103, 41, coral), arrow(57, 105, 105, 105, white),
    path('M103 103Q132 103 152 48', 'none', mint, 4),
    skiff(157, 39, cyan), move(arrow(209, 39, 252, 39), -11, 0),
    gate(265, 13, 17, gold), box(265, 28, 17, 99, 4, orange),
    caption(233, 91, 'Lock'), caption(43, 30, 'Vent')
  ),
  glimmer: svg(
    water, path('M20 84Q75 5 145 72T296 61', 'none', '#284e92', 37),
    path('M23 84Q75 5 145 72T296 61', 'none', cyan, 3),
    skiff(61, 44, mint), arrow(95, 40, 129, 58),
    path('M154 78L211 78', 'none', gold, 8),
    jaw(150, 78), jaw(221, 78),
    move(pilot(150, 78, 32, mint), -7, -6),
    at(221, 78, box(-16, -8, 32, 16, 7, orange) + dot(12, 0, 6, gold), 1, -24),
    pilot(186, 121, 37, coral), caption(234, 22, 'Close early'),
    fx(arrow(151, 18, 151, 40, gold), 'bob'),
    move(arrow(284, 78, 255, 78, gold), 8, 0)
  ),
  reefway: svg(
    water, coralBank(14, 18), coralBank(68, 33), coralBank(130, 18),
    skiff(107, 37, cyan), arrow(143, 37, 218, 37, mint),
    skiff(72, 99, pink), arrow(106, 99, 155, 99, white),
    pilot(270, 99, 45, coral), caption(266, 56, 'Surge'),
    move(path('M211 77V119M211 98H245', 'none', gold, 8), 10, 0),
    arrow(200, 98, 166, 98, gold), fx(star(163, 98, 10), 'pop')
  ),
  sluice: svg(
    box(14, 12, 292, 120, 12, '#18476d'),
    path('M287 13V131', 'none', white, 5),
    pilot(262, 74, 47, coral),
    path('M250 72L220 33V107Z', '#12695f', mint, 3),
    ...[40, 101].map(y => pilot(39, y, 38, cyan) +
      at(64, y, box(-9, -14, 30, 28, 6, gray) + box(11, -16, 11, 32, 4, gold), 1, y === 40 ? -4 : 4)),
    arrow(90, 37, 277, 25), arrow(90, 103, 279, 118),
    move(pearl(206, 30), -19, 1), move(pearl(195, 111), -19, -1),
    caption(147, 73, 'Split shots')
  ),
  seedling: svg(
    path('M106 10V63M106 114V135M211 10V27M211 82V135', 'none', '#9e4864', 14),
    path('M106 14V62M106 115V133M211 12V25M211 83V131', 'none', coral, 6),
    path('M95 26L117 34 95 43 117 52M200 92L222 101 200 110 222 119', 'none', pink, 5),
    pilot(115, 88, 42, cyan), pilot(149, 88, 42, pink),
    path('M130 96Q142 85 166 98T133 105Q122 97 146 94T167 107', 'none', coral, 6),
    arrow(45, 55, 87, 84), caption(150, 23, 'Free'),
    path('M38 10V27M38 81V135', 'none', coral, 8),
    fx(arrow(150, 37, 150, 60, mint), 'bob'),
    path('M153 61Q166 53 199 53', 'none', mint, 4),
    arrow(200, 53, 239, 53, mint),
    ring(270, 53, 27), dot(270, 62, 10, orange),
    path('M270 55V34M270 45Q250 45 252 30Q270 28 270 45Q270 31 289 30Q286 45 270 45Z', mint, mint),
    fx(check(270, 104), 'pop')
  ),
  relayreef: svg(
    water, rock(48, 97), rock(157, 97), rock(269, 97),
    pilot(54, 72, 49), pilot(150, 72, 49, pink),
    path('M73 59Q101 2 132 59', 'none', mint, 4),
    arrow(117, 38, 132, 57, mint),
    move(dot(103, 28, 17, white, gold, 4) + path('M103 28L111 17', 'none', coral, 4) +
      dot(103, 28, 4, ink), -12, 8),
    caption(42, 25, 'Pass'), arrow(180, 78, 237, 78, gold),
    box(251, 48, 37, 48, 8, orange), box(244, 41, 51, 12, 5, white),
    ring(270, 77, 13), fx(check(270, 22), 'pop', .4)
  ),
  mothrun: svg(
    water, ...[74, 246].map(x => dot(x, 79, 32, '#136872', cyan, 3) +
      at(x, 79, path('M-21 -12H9L22 0 9 12H-21Z', blue, white), 1, -80)),
    path('M160 75L118 49Q160 6 202 49Z', '#834b38', gold),
    path('M28 111Q15 18 104 27M292 111Q305 18 216 27', 'none', mint, 4),
    arrow(103, 27, 124, 44, mint), arrow(217, 27, 196, 44, mint),
    move(pilot(124, 67, 43), -10, -6), move(pilot(197, 67, 43, pink), 10, -6),
    fx(at(160, 70,
      path('M0 0Q-22 -26 -21 -5Q-22 20 0 7Q22 20 21 -5Q22 -26 0 0Z', purple, pink) +
      path('M-4 -7L-11 -17M4 -7L11 -17', 'none', gold) +
      box(-6, -10, 12, 25, 6, gold)), 'wiggle'),
    caption(160, 120, 'Pinch')
  ),
  chorus: svg(
    box(14, 8, 292, 68, 8, '#144f75'), box(108, 9, 104, 66, 4, '#18665e', gold, 3),
    pearl(54, 43), pearl(128, 32, true), pearl(160, 51), pearl(192, 32, true),
    fx(label(260, 43, '+5', 24, gold), 'pop', .5),
    ...[cyan, pink, purple, orange].map((color, i) => piston(55 + 70 * i, color)),
    box(17, 127, 286, 10, 4, gray), fx(path('M27 78H293', 'none', mint, 4), 'pulse')
  )
}
