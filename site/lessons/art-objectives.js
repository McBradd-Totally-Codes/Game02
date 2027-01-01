import { svg, c, path, dot, box, at, move, fx, arrow, pilot, star, check, label, caption } from './picture.js'

const { ink, blue, cyan, mint, gold, orange, coral, pink, purple, white } = c

function fork(x, color) {
  return at(x, 30, fx(
    path('M-9 -17V-5Q-9 5 0 5T9 -5V-17M0 5V20', 'none', color, 6) +
    path('M-16 -13Q-22 -6 -16 1M16 -13Q22 -6 16 1', 'none', white, 2), 'wiggle'))
}

function bud(x, color) {
  return at(x, 99,
    path('M0 12Q-25 10 -23 -6Q-4 -6 0 12Q4 -6 23 -6Q25 10 0 12Z', mint, ink) +
    path('M0 8Q-25 -6 0 -23Q25 -6 0 8Z', color, ink) +
    path('M-4 -12L-7 -6', 'none', white))
}

const drop = (x, y) => at(x, y,
  path('M0 -14C-6 -5 -11 1 -11 6A11 11 0 0 0 11 6Q11 0 0 -14Z', cyan, ink) +
  dot(-4, 5, 3, white, 'none'))

function caseIcon(x, y, color, shape) {
  return at(x, y,
    box(-12, -24, 24, 14, 4, 'none', color, 4) +
    box(-28, -16, 56, 39, 7, color) +
    path('M-19 -14V21M19 -14V21', 'none', ink, 2) + shape)
}

const heart = path('M0 15C-29 -5 -10 -16 0 -6C10 -16 29 -5 0 15Z', pink, ink)
const crown = path('M-13 12L-16 -9L-7 -2L0 -12L7 -2L16 -9L13 12Z', gold, ink)
const moon = path('M8 -10A14 14 0 1 0 13 7Q-6 9 8 -10Z', white, ink)
const fan = path('M-16 10L-19 -7M-8 10L-10 -12M0 10V-15M8 10L10 -12M16 10L19 -7', 'none', gold, 6)
const spiral = path('M1 2C-5 9 -11 -5 -1 -8C13 -12 17 10 2 14C-17 19 -23 -9 -5 -15', 'none', mint, 5)

function shell(x, color, emblem) {
  return at(x, 101, dot(0, 0, 31, color) + dot(0, 0, 24, ink, color) + emblem)
}

function leaf(x) {
  return at(x, 112,
    path('M-31 0Q-4 -23 31 -6Q9 19 -31 0Z', mint, ink) +
    path('M-30 0L23 -5M-9 -2L0 -9M5 -3L13 3', 'none', ink, 2))
}

function valve(x, cue, color) {
  return at(x, 74, box(-31, -15, 62, 30, 6, blue) +
    dot(0, 0, 28, ink, color, 5) + label(0, 0, cue, 20, color) +
    path('M-10 -34L-14 -42M0 -36V-46M10 -34L14 -42', 'none', color))
}

const comet = dot(0, 0, 11, orange) + dot(-3, -3, 4, gold, 'none')

export const art = {
  choir: svg(
    path('M37 38L61 117H191Z', cyan, cyan, 2).replace('<path', '<path opacity=".4"'),
    path('M283 38L259 117H129Z', gold, gold, 2).replace('<path', '<path opacity=".4"'),
    fork(37, cyan), fork(283, gold),
    bud(94, cyan), bud(226, gold),
    fx(dot(160, 95, 32, 'none', white, 3)),
    bud(160, pink), check(185, 112, 12),
    fx(path('M151 58V40L168 36V54', 'none', white) +
      dot(147, 58, 5, white, 'none') + dot(164, 54, 5, white, 'none'), 'bob')
  ),

  dewdrop: svg(
    path('M26 57A17 17 0 0 1 40 29A26 26 0 0 1 88 35A15 15 0 0 1 90 65H35Z', white, blue),
    move(drop(41, 84), 0, -14), move(drop(72, 96), 0, -14, .2),
    arrow(91, 84, 123, 84),
    box(137, 56, 46, 66, 14, blue, cyan, 4),
    box(148, 43, 24, 16, 4, gold), drop(160, 89),
    label(160, 23, '5 s', 20, gold),
    arrow(194, 84, 228, 84),
    path('M236 62L267 35L298 62V115H236Z', mint, ink),
    box(255, 79, 24, 36, 4, ink), check(292, 102, 15),
    move(drop(267, 65), -36, 16, .4)
  ),

  hem: svg(
    path('M21 81Q55 29 92 63T161 84T225 49T299 77', 'none', purple, 27),
    path('M21 81Q55 29 92 63T161 84T225 49T299 77', 'none', pink, 15),
    path('M21 81Q55 29 92 63T161 84T225 49T299 77', 'none', white, 3),
    ...[[28,72,-45],[43,58,-30],[60,52,0],[78,54,23],[94,65,39],[111,78,35],[128,87,15],[145,89,-9]].map(
      ([x,y,angle]) => at(x,y,path('M0 -10V10','none',gold,5),1,angle)),
    move(path('M164 27L171 68L161 84L155 67Z', white, ink) + dot(163, 43, 5, ink), 0, -13),
    arrow(86, 27, 44, 27, mint), arrow(236, 117, 278, 117, mint),
    caption(108, 22, 'In'), caption(207, 117, 'Out')
  ),

  luggage: svg(
    caseIcon(160, 29, blue, moon), caseIcon(160, 110, purple, crown),
    caseIcon(46, 72, orange, star(0, 3, 15)),
    caseIcon(274, 72, mint, heart),
    dot(160, 70, 21, ink, pink, 3), at(160, 70, heart),
    fx(arrow(187, 71, 237, 71)), check(298, 97, 12)
  ),

  lodestone: svg(
    path('M22 102A122 36 0 1 0 266 102A122 36 0 1 0 22 102Z', blue, cyan, 4),
    dot(86, 112, 12, purple, 'none'), dot(169, 124, 7, purple, 'none'),
    path('M93 81L102 70L113 88L124 70L135 88L146 70L157 88L168 70L179 88L190 76', 'none', gold, 5),
    pilot(72, 78, 50), pilot(211, 78, 50, coral),
    move(arrow(69, 32, 119, 55, mint), -10, -4),
    move(arrow(217, 44, 278, 27, coral), -22, 4),
    caption(31, 21, 'In', 18, mint), check(114, 108, 12),
    move(at(288, 99, pilot(0, 0, 43, coral), 1, 40), -20, -18)
  ),

  crackle: svg(
    box(42, 48, 111, 77, 12, blue), box(52, 60, 52, 53, 7, ink),
    ...[70,81,92,103].map(y => path('M61 '+y+'H94','none',cyan,4)),
    dot(128, 84, 14, orange), path('M128 84L135 76M55 48L33 14','none',white,4),
    fx(path('M100 7L74 37H92L83 58L119 24H101L112 7Z', gold, ink), 'pop'),
    arrow(166, 80, 211, 80),
    box(219, 60, 85, 44, 22, mint), label(261, 82, 'Claim', 19, ink),
    move(path('M252 136L243 114Q241 105 250 110L255 115V92Q261 82 266 92V108Q288 103 282 126L278 136Z', white, ink), 0, 7, .35)
  ),

  molt: svg(
    shell(56, blue, spiral),
    shell(160, gold, fan),
    shell(264, pink, dot(0, 0, 13, white, pink, 4)),
    box(124, 8, 72, 52, 12, ink, mint, 4),
    at(160, 34, fan),
    ...[124,196].map(x => box(x-7, 23, 14, 23, 4, mint)),
    fx(arrow(160, 61, 160, 74, mint)), check(192, 116, 13),
    move(pilot(206, 77, 38), 21, -9)
  ),

  springtail: svg(
    leaf(41), leaf(119), leaf(280),
    path('M40 96Q77 22 117 96M119 96Q193 -12 280 96','none',gold,4),
    arrow(105, 77, 117, 96), arrow(265, 78, 280, 96),
    caption(75, 29, 'Float'), caption(239, 22, 'Kick'),
    move(at(187, 43,
      path('M-6 -5Q-34 -28 -29 -8Q-26 4 -6 1Z',cyan,ink) +
      dot(-7, 6, 13, coral) + dot(10, 3, 12, mint) + dot(14, 2, 3, ink) +
      box(-19, 0, 19, 15, 2, white) + path('M-18 1L-9 8L-1 1','none',ink,2)), -35, 25)
  ),

  snail: svg(
    path('M15 113H122Q152 113 175 85L201 54', 'none', mint, 24),
    path('M15 113H122Q152 113 175 85L201 54', 'none', ink, 15),
    path('M27 108Q45 84 89 89L123 92Q154 92 152 61L145 41M152 66L164 43', 'none', mint, 9),
    dot(145, 41, 8, white), dot(164, 43, 8, white),
    dot(147, 41, 3, ink), dot(166, 43, 3, ink),
    dot(81, 79, 28, orange), at(81, 79, spiral),
    path('M73 52V9L112 49Z', cyan, ink),
    path('M73 52V9L38 49Z', pink, ink),
    move(arrow(168, 78, 196, 47, gold), -6, 6),
    caption(251, 49, 'Trim', 20),
    box(201, 68, 105, 18, 9, blue),
    box(228, 69, 34, 16, 4, mint, 'none'),
    move(dot(245, 77, 10, white), -33, 0), check(245, 112, 14)
  ),

  ember: svg(
    box(24, 105, 56, 19, 6, blue),
    path('M32 105Q13 84 35 68L39 83L58 53Q57 78 71 82L74 72Q86 87 71 105Z', coral, ink),
    path('M44 105L53 84L63 105Z', gold, 'none'),
    pilot(124, 100, 50), arrow(99, 69, 137, 69, mint),
    ...[112,138].map(x => fx(path('M'+x+' 54q-14 -7 -6 -19l4 5 6 -19q17 25 -4 33Z', gold, orange),'wiggle')),
    pilot(179, 100, 47, purple),
    path('M200 49Q230 75 200 119L211 119Q244 72 211 49Z', cyan, white),
    ...[[253,58],[282,88],[250,111]].map(([x,y]) => move(at(x,y,
      path('M-11 0L0 -12L11 0L0 12Z',white,blue) +
      path('M12 0H29','none',cyan,4)), 14, 0)),
    fx(path('M223 77L234 67M225 87L239 90M220 98L230 107','none',gold,4)),
    caption(222, 24, 'Shield', 19, cyan)
  ),

  lung: svg(
    valve(47, 'In', mint), valve(273, 'Out', white),
    arrow(81, 74, 109, 74, mint), arrow(212, 74, 239, 74, white),
    fx(dot(160, 74, 46, blue, cyan, 4) +
      path('M127 69Q132 48 150 43','none',white,6) +
      dot(170, 91, 14, cyan, 'none') + dot(185, 72, 6, white, 'none')),
    fx(dot(47, 74, 33, 'none', mint, 3)),
    fx(dot(273, 74, 33, 'none', mint, 3), 'pulse', .8),
    check(189, 111, 13)
  ),

  copper: svg(
    box(14, 17, 292, 110, 18, blue),
    ...[72,106].map(y => path('M25 '+y+'H294','none',ink,2)),
    box(266, 20, 36, 104, 6, ink, mint, 3),
    ...[39,61,83,105].map(y => path('M269 '+y+'H299','none',blue,2)),
    pilot(42, 68, 50), pilot(149, 68, 51, mint), pilot(242, 104, 44, coral),
    arrow(73, 72, 116, 72), arrow(181, 70, 258, 37),
    move(at(101, 72, comet), -27, 0), move(at(283, 38, comet), -92, 35, .55),
    caption(91, 42, 'Pass', 19, ink), caption(191, 33, 'Shoot', 19, ink),
    fx(star(297, 14, 11))
  )
}
