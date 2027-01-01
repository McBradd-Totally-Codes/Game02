import { svg, c, path, dot, box, at, move, fx, arrow, pilot, label, check, cross } from './picture.js'

const { ink, navy, gray, cyan, gold, white, coral, mint, orange, purple } = c
const jade = '#177a77', rose = '#fa4771', copper = '#aa5739'
const each = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const line = (d, color, w = 4) => path(d, 'none', color, w)
const oval = (x, y, rx, ry, fill, stroke, w = 3) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const score = (x, y, value) => fx(label(x, y, '+' + value, 25, mint), 'pop')
const gleam = (x, y, r) => at(x, y, path('M-10 0Q-1-1 0-14Q2-1 10 0Q1 1 0 14Q-1 1-10 0Z', white, 'none'), r / 14)

const hull = path('M0-31Q37 3 15 29H-15Q-37 3 0-31Z', gold, ink) +
  path('M-2-21Q-32-15-33 9L-3 5ZM2-21Q32-15 33 9L3 5Z', coral, ink) +
  pilot(0, 7, 38)

function cog(x, y, color, angle) {
  return at(x, y, each(12, i => at(0, 0, box(-4, -34, 8, 13, 1, color, 'none'), 1, i * 30)) +
    dot(0, 0, 26, ink, color, 6) +
    each(6, i => at(0, 0, line('M0-22V-8', color, 5), 1, i * 60 + 15)) +
    dot(0, 0, 10, orange) + dot(0, 0, 4, white, 'none'), 1, angle)
}

const pool = (x, y, w) => box(x, y, w, 16, 8, jade, gold, 3) + line('M' + (x + 6) + ' ' + (y + 4) + 'h' + (w - 12), cyan)
const collar = (x, y) => oval(x, y, 23, 8, 'none', copper, 9) + oval(x, y - 3, 23, 8, 'none', gold, 4)
const spool = box(-9, -14, 18, 28, 4, white) + line('M-9-5L8-8M-9 2L8-1M-9 9L8 6', gray, 2) +
  box(-14, -17, 28, 7, 3, gold) + box(-14, 10, 28, 7, 3, gold)
const vial = box(-6, -15, 12, 12, 3, white) + dot(0, 3, 12, rose) + line('M-6 3L-3-2', white, 3)
const flower = each(6, i => at(0, 0,
  oval(0, -18, 12, 16, rose, ink, 2) + line('M0-27V-14', gold, 4), 1, i * 60)) +
  dot(0, 0, 15, '#8c3059', ink) + each(3, i => at(0, 0, dot(0, -6, 4, gold, 'none'), 1, i * 120))
const glider = path('M-12 6Q-38 2-53-27Q-24-31 0-13Q24-31 53-27Q38 2 12 6Z', cyan, ink) +
  oval(0, -5, 21, 19, jade, ink) + dot(-9, -17, 8, white) + dot(9, -17, 8, white) +
  dot(-9, -15, 3, ink) + dot(9, -15, 3, ink) + line('M-5-4Q0 2 5-4', white, 3) +
  oval(0, 17, 22, 10, ink, gold, 5)
const seed = (x, y, fins) => at(x, y,
  each(fins, i => at(0, 0, path('M0 0Q-12-19 0-25Q12-19 0 0Z', fins === 1 ? gold : c.pink, ink), 1, fins === 1 ? 20 : i ? 40 : -40)) +
  dot(0, 0, 10, copper) + dot(-3, -3, 3, white, 'none'))

function crate(x, y, width) {
  const edge = width / 2
  return at(x, y,
    each(2, i => at((i ? 1 : -1) * (edge - 12), 14,
      line('M-4 0L6 4-5 9 4 14', gold, 4) + box(-9, 13, 18, 6, 3, purple))) +
    box(-edge, -17, width, 34, 5, copper) +
    line(`M${6 - edge}-11L${edge - 6} 11M${6 - edge} 11L${edge - 6}-11`, orange, 5) +
    line(`M${5 - edge}-14v28M${edge - 5}-14v28`, purple, 5))
}

const shutter = (x, y) => at(x, y, dot(0, 0, 40, navy, gold, 5) + line('M-21-26Q-6-37 8-32', white, 3))
const pad = (x, y) => at(x, y, line('M0-9V-32', gray, 5) +
  box(-33, -10, 66, 21, 7, rose) + box(-31, 3, 62, 7, 3, white, 'none'))
const crowned = x => pilot(x, 102, 58) + box(x - 13, 73, 26, 7, 3, gold)

export const art = {
  branchline: svg(
    line('M58 147V100Q58 42 129 42H250', gold, 67),
    line('M58 147V100Q58 42 129 42H250', jade, 58),
    line('M58 147V100Q58 42 129 42H250', cyan, 42),
    at(73, 75, hull, .92, 34), arrow(114, 42, 161, 42, white, 6),
    move(at(227, 42, hull, .9, 90), -34, 0),
    each(3, i => dot(136 + i * 30, 107, 12, [gold, mint, navy][i], white, 2)),
    fx(label(252, 107, 'Puff', 24, cyan))
  ),
  husk: svg(
    line('M43 9V135', gold, 7),
    move(pilot(81, 58, 52) + box(33, 82, 83, 15, 5, copper, gold), 0, 27),
    arrow(133, 110, 133, 27, mint, 6),
    cog(235, 101, gold, 15), move(cog(235, 42, cyan, 0), 0, -7),
    fx(line('M174 59L187 72 174 85M296 59L283 72 296 85', mint, 7), 'pop')
  ),
  windstitch: svg(
    line('M154 145V68Q157 28 263 25', gold, 41),
    line('M154 145V68Q157 28 263 25', jade, 34),
    line('M154 74Q144 36 65 25', gold, 41),
    line('M154 74Q144 36 65 25', '#8ab647', 34),
    arrow(153, 112, 199, 112, mint, 6),
    at(165, 70, fx(pilot(0, 0, 57), 'bob'), 1, 18),
    move(line('M287 54H245M293 86H249', white) + arrow(279, 70, 213, 70, white, 5), 17, 0),
    label(73, 108, 'Lean', 23, mint)
  ),
  barkecho: svg(
    pool(23, 104, 274), pool(186, 10, 96),
    line('M66 103V79Q66 51 98 51Q130 51 130 79V101', coral, 12),
    arrow(130, 77, 130, 97, white),
    each(4, i => fx(dot(66, 95 - i * 11, 4, white, 'none'), 'bob', i * .12)),
    line('M160 102V59', gray, 12), label(160, 35, '?', 27),
    line('M233 103V26', jade, 22),
    each(4, i => fx(dot(233, 94 - 18 * i, 5, cyan, white, 2), 'bob', i * .12)),
    move(pilot(233, 48, 43), 0, 37),
    line('M268 64L280 52 292 64M268 81L280 69 292 81', mint, 5)
  ),

  hatrack: svg(
    oval(160, 117, 130, 21, jade, mint),
    oval(178, 116, 41, 14, ink, gold, 4),
    arrow(60, 94, 122, 94, white, 6),
    move(line('M178 72V29', gray, 7) + dot(178, 28, 6, gold) + collar(178, 61) + pilot(178, 90, 55), -83, 0),
    move(collar(178, 44), 0, -27), arrow(229, 17, 229, 55, gold), score(264, 85, 1)
  ),
  sunspool: svg(
    oval(162, 88, 143, 46, jade, ink),
    path('M60 20L174 112Q233 130 274 90L92 10Z', '#dd9f4088', 'none'),
    oval(208, 86, 76, 35, '#eeb749', white, 4),
    at(72, 34, fx(each(4, i => at(0, 0, box(-6, -30, 12, 25, 3, i % 2 ? gold : white), 1, i * 90)) + dot(0, 0, 10, cyan), 'wiggle')),
    arrow(55, 91, 128, 91, white), move(pilot(183, 85, 51) + at(218, 80, spool), -63, 2),
    move(oval(258, 106, 26, 17, '#563779', purple) + line('M251 100L265 112M251 112L265 100', white), 19, -9),
    fx(gleam(240, 66, 13), 'pop'), score(253, 25, 1)
  ),
  nectar: svg(
    at(49, 75, flower), label(49, 25, 'Fill', 21),
    arrow(93, 74, 117, 74), pilot(150, 72, 51),
    fx(at(249, 50, glider), 'bob'), oval(249, 100, 35, 9, 'none', mint),
    move(at(235, 76, vial), -60, 0),
    score(247, 125, 3)
  ),
  draft: svg(
    arrow(105, 25, 47, 25, cyan), arrow(215, 25, 273, 25, cyan),
    move(pilot(160, 22, 38) + box(106, 38, 108, 18, 5, ink, gold) +
      at(160, 48, fx(each(6, i => at(0, 0, oval(0, -9, 4, 7, i % 2 ? rose : white, 'none'), 1, 60 * i)) + dot(0, 0, 5, gold), 'wiggle')), -12, 0),
    arrow(94, 107, 123, 66, mint), arrow(170, 112, 169, 70, mint),
    move(seed(136, 86, 1), -16, 36),
    seed(218, 113, 2), arrow(256, 113, 235, 113, mint),
    move(pilot(279, 109, 46, coral), 15, -9), score(50, 77, 1), score(267, 62, 2)
  ),

  porters: svg(
    path('M49 10H271L304 135H16Z', jade, orange),
    each(3, i => box(66 + 71 * i, 12, 44, 9, 3, mint)),
    each(2, i => at(i ? 255 : 64, 100,
      line('M-11-6L0 2 11-6M-11 8L0 16 11 8', white, 5))),
    move(crate(72, 47, 44) + crate(119, 47, 44) + crate(249, 47, 68), 0, -14),
    arrow(178, 74, 178, 27, mint, 5), move(pilot(178, 95, 49), -30, 21)
  ),
  irisrain: svg(
    box(15, 15, 290, 111, 27, '#635995', purple, 3),
    arrow(22, 72, 55, 72, white), arrow(155, 72, 184, 72, white),
    move(shutter(104, 72) + shutter(237, 72), -31, -6),
    pilot(76, 72, 46), cross(73, 112),
    move(pilot(237, 72, 49), -11, 34), fx(check(277, 104), 'pop')
  ),
  fanfold: svg(
    pilot(42, 54, 43, coral), box(17, 72, 53, 20, 5, copper, gold),
    arrow(70, 46, 97, 46, coral),
    each(4, i => box(78 + i * 18, 93, 17, 20, 3, jade, mint, 2)),
    path('M149 94L167 121 158 127 139 113Z', rose, ink),
    path('M206 94L191 121 200 127 218 113Z', rose, ink),
    each(5, i => box(207 + i * 18, 93 - Math.max(0, 2 - i) * 5, 17, 22, 3,
      i < 2 ? gold : jade, mint, 2)),
    arrow(106, 128, 137, 128, coral),
    line('M250 75Q184-26 110 71', white, 4), arrow(128, 51, 108, 72, white),
    move(pilot(184, 34, 46) + line('M170 53H179M190 53H199', gold, 6), 45, 19)
  ),
  softstop: svg(
    line('M19 9V130', gold, 4), each(8, i => line('M20 ' + (14 + i * 16) + 'h12', white, 3)),
    // The striped travel estimate ends at y=64, the right pad's resting edge.
    crowned(79), box(48, 45, 62, 19, 1, ink, 'none'),
    each(5, i => at(49 + 12 * i, 45, path('M0 0H6L11 19H5Z', gold, 'none'))),
    pad(79, 34), box(42, 1, 74, 22, 6, navy, 'none'), label(79, 12, 'Brake', 21, gold),
    arrow(132, 28, 132, 62, gold),
    line('M160 14V130', gray, 2),
    crowned(220), move(pad(220, 53), 0, -20), line('M192 69H250', mint, 3), fx(check(277, 75, 17), 'pop')
  )
}
