import { svg, c, path, dot, box, at, move, fx, arrow, pilot, check, cross, label, caption } from './picture.js'

function nut(x, y, value, color) {
  return at(x, y, path('M-25 -14L0 -27L25 -14V14L0 27L-25 14Z', color) +
    path('M-18 -10L0 -20L18 -10V10L0 20L-18 10Z', c.ink, c.ink) +
    label(0, 1, value, 21))
}

function ticket(x, y, color) {
  return at(x, y, path('M-16 -10H16V-4Q8 0 16 4V10H-16V4Q-8 0 -16 -4Z', color, c.ink) +
    path('M5 -8V-4M5 -1V2M5 5V8', 'none', c.ink, 2), 1, -12)
}

function hill(x) {
  return at(x, 104, path('M-43 0Q-26 -27 0 -27T43 0Q0 28 -43 0', '#f9934b', '#763e58', 5) +
    '<ellipse cy="-14" rx="23" ry="8" fill="#172149" stroke="#ffdc79" stroke-width="4"/>' +
    path('M-32 -3h3M-18 5h3M10 6h3M31 -2h3', 'none', c.gold, 4))
}

function buoy(x, y, color) {
  return at(x, y, '<ellipse rx="16" ry="8" fill="#113157" stroke="' + color + '" stroke-width="4"/>' +
    path('M-8 0L-6 -15H6L8 0Q0 5 -8 0', color, c.ink, 2) +
    path('M-6 -7H6', 'none', c.white, 4) + dot(0, -16, 6, color))
}

function battery(x, y, hit = false) {
  return at(x, y, dot(0, 0, 23, '#223f73', hit ? c.coral : c.gray, 4) +
    dot(0, 0, 15, hit ? c.coral : c.ink) +
    (hit ? path('M2 -12L-8 2H-1L-4 12L9 -3H2Z', c.white, c.white, 1) :
      path('M-9 0H9M0 -9V9', 'none', c.gray, 5)))
}

function skiff(x, y, color) {
  return at(x, y, path('M-43 -8L-19 -12L-9 -19H10L19 -12L42 -6Q29 12 0 12H-34Z', color, c.ink) +
    path('M-9 -12L-5 -22Q13 -23 18 -12Z', c.white, c.ink) +
    path('M-31 3H14L30 -4', 'none', c.white, 3) +
    path('M-43 -5L-62 0L-43 5Z', c.cyan, c.cyan, 2))
}

function shell(x, y, open) {
  return at(x, y, path('M-24 -10L-32 -37L-12 -18M24 -10L32 -37L12 -18', c.gold, c.ink) +
    box(-40, 1, 80, 13, 5, c.gray) + dot(0, 0, 28, c.orange) +
    box(-22, -10, 44, 22, 10, c.ink) +
    path('M-14 -4L-5 1M14 -4L5 1', 'none', c.coral, 5) +
    (open ? path('M-5 -26L6 -17L-1 -9L8 0L-4 16L4 26', 'none', c.gold, 4) : '') +
    dot(-18, 25, 9, c.blue) + dot(18, 25, 9, c.blue))
}

function sprout(x, y) {
  return at(x, y, path('M0 2V-22', 'none', c.mint, 5) +
    path('M0 -9Q-21 -7 -22 -25Q-1 -25 0 -9M0 -16Q2 -32 22 -31Q20 -15 0 -16', c.mint, c.ink, 2))
}

export const art = {
  crater: svg(
    label(78, 16, 'Vent ×2', 19, c.gold), label(240, 16, 'Arm', 19, c.cyan),
    shell(99, 76, false), shell(218, 76, true),
    dot(58, 83, 19, c.gold), path('M47 77H69M47 83H69M47 89H69', 'none', c.ink, 4),
    pilot(22, 45, 39), pilot(22, 117, 39, c.coral),
    arrow(34, 53, 48, 69), arrow(32, 109, 47, 96),
    arrow(138, 77, 179, 77, c.white),
    fx(dot(260, 83, 19, c.ink, c.cyan, 5)), dot(260, 83, 9, c.cyan),
    pilot(297, 116, 41, c.mint), arrow(287, 102, 274, 95, c.mint)
  ),
  spark: svg(
    path('M58 108Q160 130 262 108', 'none', c.blue, 7),
    arrow(24, 80, 61, 80, c.cyan), arrow(296, 80, 259, 80, c.coral),
    move(pilot(98, 79, 66), -32, 0), move(pilot(222, 79, 66, c.coral), 32, 0),
    arrow(153, 66, 193, 66), caption(160, 24, 'Pass', 21, c.gold),
    move(dot(149, 66, 14, c.gold, c.white, 3) +
      path('M152 55L142 68H148L145 77L157 63H150Z', c.ink, c.ink, 1), -15, 0, .5),
    label(98, 127, '+1', 20, c.mint), label(222, 127, '+1', 20, c.mint)
  ),
  keel: svg(
    path('M19 94H301L273 129H47Z', '#1669a0', c.cyan, 4),
    path('M34 110H286M55 129H265', 'none', '#4ea7ca', 4),
    box(19, 85, 282, 13, 5, c.gray), box(117, 98, 86, 24, 12, c.ink, c.mint),
    path('M141 102V118M179 102V118', 'none', c.mint, 3),
    move(dot(160, 110, 9, c.mint, c.white, 2), 19, 0),
    path('M70 84L81 74L92 84', c.mint, c.mint),
    move(pilot(64, 55, 57), 19, 0), pilot(132, 65, 39, c.coral),
    arrow(174, 32, 116, 32, c.mint),
    move(at(230, 85, path('M-38 0L-25 -22L-13 -17L3 -39L17 -30L20 -17L33 -20L38 0Z', c.orange, c.ink) +
      path('M-25 -22L-13 -17L-21 -6ZM3 -39L17 -30L1 -15ZM20 -17L33 -20L25 -7Z', c.gold, c.gold)), -26, 0),
    arrow(207, 34, 269, 34), caption(234, 16, 'Ore', 18, c.gold)
  ),
  lasso: svg(
    '<ellipse cx="160" cy="75" rx="140" ry="61" fill="#124d6d" stroke="#42c5c4" stroke-width="3" stroke-dasharray="8 6"/>',
    path('M55 66L160 27L266 66L160 125Z', '#166a78', c.mint, 5),
    buoy(55, 66, c.cyan), buoy(160, 27, c.pink), buoy(266, 66, c.gold),
    move(buoy(160, 125, c.coral), 0, -10),
    fx(at(160, 74, Array.from({ length: 12 }, (_, i) =>
      at(0, 0, path('M-5 -19L0 -32L5 -19Z', c.orange, c.orange), 1, i * 30)).join('') +
      dot(0, 0, 23, c.gold, c.orange) + dot(0, 6, 16, '#fff5b4', c.gold, 1) +
      dot(-10, -3, 7, c.white) + dot(10, -3, 7, c.white) +
      dot(-9, -3, 3, c.ink) + dot(9, -3, 3, c.ink) + dot(0, 5, 5, c.coral)), 'bob'),
    check(232, 111, 15), label(84, 110, '+2', 20, c.mint)
  ),
  fault: svg(
    path('M92 41H221M131 12V129', 'none', '#37517e', 7),
    path('M92 104H224', 'none', c.cyan, 7),
    path('M197 12V131', 'none', c.gold, 7),
    battery(131, 41), battery(197, 41), battery(131, 104),
    fx(dot(197, 104, 31, 'none', c.mint, 3)), battery(197, 104, true),
    caption(270, 37, 'Probe', 19, c.mint),
    arrow(259, 70, 225, 91, c.mint),
    move(pilot(270, 107, 54), 12, -8),
    dot(40, 73, 21, c.ink, c.cyan, 4), path('M29 73H51', 'none', c.cyan, 6),
    arrow(64, 79, 90, 100, c.cyan)
  ),
  auction: svg(
    nut(54, 35, '2', c.gray), nut(122, 35, '4', c.gray),
    fx(nut(192, 35, '5', c.gold)), nut(264, 35, '3', c.gray),
    caption(48, 84, '2 tickets', 18), ticket(29, 116, c.cyan), ticket(69, 116, c.cyan),
    arrow(117, 94, 168, 60), arrow(267, 94, 215, 60),
    move(ticket(122, 105, c.cyan), -14, 14), move(ticket(261, 105, c.coral), 14, 14),
    caption(192, 91, '2 bids', 18), label(192, 121, '+2 each', 18, c.mint)
  ),
  spore: svg(
    path('M160 13V132', 'none', c.blue, 3),
    label(79, 20, 'Both Seed', 18), label(239, 20, 'One Pick', 18),
    sprout(43, 80), sprout(115, 80), sprout(202, 80),
    move(at(274, 65, path('M-26 3Q-25 -26 0 -26T26 3Q0 15 -26 3', c.pink, c.ink) +
      dot(-11, -9, 5, c.white, c.white, 1) + dot(9, -14, 5, c.white, c.white, 1) +
      path('M-8 7V18H8V7', '#ffebbb', c.ink)), 0, 8),
    label(43, 109, '+2', 21, c.mint), label(115, 109, '+2', 21, c.mint),
    label(202, 109, '0', 21, c.gray), label(274, 109, '+3', 21, c.gold),
    path('M21 88H137M182 88H223M251 88H296', 'none', '#97634c', 6)
  ),
  burrow: svg(
    hill(55), hill(160), hill(265),
    path('M29 91V52H81V91M42 52V91M55 52V91M68 52V91', 'none', c.cyan, 4),
    path('M29 52Q55 41 81 52M29 91Q55 102 81 91', 'none', c.cyan, 5),
    move(at(55, 91, path('M-15 -1L0 -34L15 -1Z', c.orange, c.ink) +
      path('M-10 -10L11 -6M-7 -19L7 -16', 'none', c.white, 4)), 0, -7),
    cross(55, 25), arrow(93, 64, 131, 64, c.mint),
    move(pilot(160, 66, 47), -22, 0), check(160, 24),
    move(at(265, 88, path('M-14 -2L0 -33L14 -2Z', c.orange, c.ink) +
      path('M-9 -10L9 -6M-6 -19L6 -16', 'none', c.white, 4)), 0, 9),
    arrow(220, 34, 255, 52, c.gold), caption(251, 19, 'Dive', 18)
  ),
  freight: svg(
    label(85, 17, 'Lift 2.4s', 19, c.coral), label(229, 17, 'Ramp 1.8s', 19, c.mint),
    path('M31 32V127M139 32V127', 'none', c.gray, 5),
    box(29, 84, 112, 16, 4, c.orange), path('M37 93H133', 'none', c.ink, 4),
    pilot(52, 65, 37), pilot(85, 65, 37, c.coral), pilot(118, 65, 37, c.pink),
    label(85, 119, '3/2', 20, c.coral),
    path('M161 130L279 57H310V75H285L185 136Z', '#41907e', c.mint, 3),
    move(pilot(212, 77, 42, c.mint), -19, 12),
    arrow(231, 76, 270, 51, c.gold), check(291, 40, 13)
  ),
  sling: svg(
    path('M18 54H301M18 120H301', 'none', '#315586', 3),
    path('M40 93L184 69V117Z', '#184a6b', c.cyan, 2),
    skiff(209, 96, c.coral), skiff(94, 96, c.cyan),
    label(72, 36, '0.7s', 19, c.cyan), label(200, 18, 'Burst', 19, c.gold),
    arrow(107, 70, 134, 38, c.gold), arrow(144, 38, 204, 38, c.gold),
    move(skiff(264, 51, c.cyan), -110, 7), label(278, 113, '+1', 20, c.mint)
  ),
  quarry: svg(
    path('M12 118H109V98H140V78H171V58H202V38H308V141H12Z', '#963f48', '#bf6b42', 4),
    path('M109 118V98H140V78H171V58H202V38', 'none', c.mint, 7),
    path('M19 123H105M207 43H305', 'none', '#f2ac68', 5),
    path('M99 109L107 105L100 101L109 94', 'none', c.ink, 3),
    pilot(64, 90, 51, c.cyan), caption(57, 22, 'Cut', 19, c.cyan),
    arrow(83, 71, 105, 89), move(pilot(154, 55, 41, c.coral), -21, 17),
    arrow(176, 31, 205, 13, c.mint), label(257, 18, '+1', 19, c.mint),
    caption(212, 104, 'Follow', 19), label(63, 52, '+1', 18, c.mint)
  ),
  hitch: svg(
    caption(60, 19, 'Heat', 18), box(106, 8, 182, 21, 6, c.ink, c.gray),
    box(110, 12, 153, 13, 3, c.coral, c.coral, 1),
    path('M272 5V32', 'none', c.white, 4),
    path('M14 121H306M31 111V131M87 111V131M143 111V131M199 111V131M255 111V131', 'none', c.purple, 5),
    box(81, 94, 119, 17, 5, c.blue), dot(103, 112, 7, c.ink, c.gray), dot(181, 112, 7, c.ink, c.gray),
    path('M205 95L172 84L193 74L172 64L205 59', c.orange, c.gold, 3),
    path('M204 53H250Q286 53 302 78Q285 106 250 106H204Z', c.coral, c.ink),
    box(214, 53, 13, 53, 3, c.white), dot(257, 79, 16, c.cyan, c.ink, 5),
    pilot(151, 72, 43, c.coral), arrow(104, 84, 70, 58, c.mint),
    move(pilot(44, 64, 46), 22, 14), label(52, 101, '+4', 19, c.mint)
  )
}
