import { c, svg, at, box, dot, path, pilot, arrow, check, caption, label, fx, move } from './picture.js'

// Every frame has a readable resting pose. Stagger the demonstrations
// without hiding a step when a pilot joins midway or disables animation.
const strip = (...frames) => svg(...frames.map(([title, scene], i) => at(i * 108, 0,
  box(1, 2, 102, 140, 11, c.navy, c.ink, 2)
  + fx(path('M11 113H93', 'none', c.gold, 2), 'blink', i * .8)
  + scene + caption(52, 128, title, 17)
)))
const result = content => fx(content, 'pop', 1.2)
const seam = d => path(d, 'none', c.white, 1.6)
const rib = (x, y) => at(x, y, box(-9, -6, 18, 12, 4, c.cyan)
  + path('M-4-4V4M0-4V4M4-4V4', 'none', c.ink, 1.8))
const bead = (x, y) => dot(x, y, 9, c.pink) + seam(`M${x-5} ${y-2}h10m-10 4h10`)
const spotted = (x, y) => dot(x, y, 9, c.gold) + dot(x, y, 3, c.ink, 'none')
const pin = (x, piece) => piece(x, 90) + dot(x, 90, 10, 'none', c.gold, 3)
const cap = (x, y) => at(x, y, spotted(0, 0), .75)
const rack = [14, 33, 52, 71, 90].map(x => box(x - 3, 46, 6, 58, 3, c.gray)).join('')
  + box(5, 99, 94, 8, 4, c.blue)
const hook = x => at(x, 24, pilot(0, 0, 26) + path('M0 14V24Q0 30 6 26', 'none', c.gray, 4))
// One possible rack. Both pins start covered. The left cap moves to the
// spare dot, leaving the middle pair free to land on the ribbed pin.
const spare = rack + bead(33, 90) + bead(33, 71) + cap(71, 91)
  + pin(90, bead) + cap(90, 72)
const clasp = strip(
  ['Uncap', spare + pin(14, rib) + hook(14) + rib(52, 90) + rib(52, 76)
    + move(cap(14, 54), 0, 18) + arrow(34, 53, 65, 53)],
  ['Match', spare + pin(14, rib) + cap(71, 76)
    + move(hook(14) + rib(14, 52) + rib(14, 66), 38, 0, .55)
    + arrow(42, 48, 42, 74)],
  ['Set', spare + cap(71, 76) + pin(14, rib)
    + move(rib(14, 62) + rib(14, 76), 0, -23, 1.1)
    + result(check(47, 48, 12)) + box(9, 13, 86, 11, 5, c.ink)
    + box(11, 15, 62, 7, 3, c.mint, 'none')]
)

const fringe = (x, y) => at(x, y, box(-9, -7, 18, 14, 3, c.pink)
  + path('M-7-5H0V0H7V5H0V0H-7Z', c.ink, 'none'))
const spindle = box(6, 87, 92, 16, 7, c.blue)
  + path('M12 87V51M28 87V51M44 87V51M60 87V51M76 87V51M92 87V51', 'none', c.gray, 3)
const tassel = strip(
  ['Order', fx(label(52, 23, '12', 26, c.gold))
    + [0, 1, 2].map(row => [0, 1, 2, 3].map(col => fringe(22 + col * 20, 51 + row * 19)).join('')).join('')],
  ['Turn', spindle + fringe(28, 79) + fringe(28, 64) + fringe(44, 79)
    + arrow(11, 29, 32, 29) + move(fringe(44, 64), 0, -35, .6)],
  ['Feed', spindle + result(label(52, 38, '+4', 27, c.mint))
    + move(seam('M23 75q8-23 21-15t21-8M37 84q20-13 36-5'), 0, 13, 1.2)]
)
const pocket = [16, 40, 64, 88].map(x => box(x - 11, 56, 22, 50, 5, c.blue)).join('')
  + box(80, 88, 16, 15, 3, c.gray) + spotted(88, 77)
const row = bead(16, 93) + bead(40, 93)
const pleat = strip(
  ['Enter', pocket + row + bead(64, 19) + spotted(64, 39)
    + fx(label(26, 28, '1 s', 23, c.gold))],
  ['Flip', pocket + row + move(spotted(64, 19), 0, 20, .6)
    + move(bead(64, 39), 0, -20, .6) + arrow(35, 18, 35, 38)],
  ['Clear', pocket + move(spotted(64, 93), 0, -61, 1.2)
    + result(label(47, 28, '+3', 27, c.mint))]
)

const sail = path('M52 39Q12 3 8 31L15 77Q10 106 52 88Q85 106 96 67L93 29Q82 8 52 39Z', c.blue, c.ink)
  + seam('M52 39V88M52 58L16 31M52 58L86 31M52 58L21 83M52 58L84 73')
const patches = [[16,31],[34,45],[68,45],[86,31],[21,83],[36,69],[67,68],[84,73]]
const wing = dry => sail + patches.map(([x,y], i) =>
  dry && i === 0 ? dot(x, y, 9, c.ink, c.white, 4) : dot(x, y, 6, c.gold, c.ink, 2)).join('')
const batik = strip(
  ['Dry seam', wing(true) + fx(arrow(48, 10, 31, 21, c.white))],
  ['Tilt', wing(true) + pilot(31, 13, 19) + arrow(66, 65, 34, 44)
    + move(dot(54, 55, 9, c.orange), 23, 12, .6)],
  ['Coat', wing(false) + move(dot(19, 34, 8, c.orange), 35, 21, 1.2)
    + result(check(78, 88, 12))]
)

const buckle = (x, y) => at(x, y, box(-11, -8, 22, 16, 5, c.gold)
  + box(-6, -3, 12, 6, 2, c.navy, 'none'))
const straps = path('M24 12V80M79 12V46', 'none', c.pink, 7)
  + buckle(24, 81) + buckle(79, 46)
const guyline = strip(
  ['Climb', straps + pilot(24, 95, 27) + move(arrow(54, 91, 54, 20), 0, 9)],
  ['Choose', straps + pilot(24, 95, 27) + fx(arrow(38, 74, 69, 53), 'pulse', .6)],
  ['Leap', straps + move(pilot(79, 62, 30), -55, 32, 1.2) + result(check(30, 39, 12))]
)

const kite = (x, y, scale = 1) => at(x, y,
  path('M0-22L19-5 0 20-19-5Z', c.cyan, c.ink) + seam('M0-22V20M-19-5H19')
  + path('M0 20q-8 5 0 10t0 9', 'none', c.coral, 3), scale)
const drum = box(10, 72, 48, 27, 9, c.coral) + box(7, 66, 55, 11, 5, c.gold)
const knot = (x, y) => dot(x, y, 9, c.gold) + seam(`M${x-6} ${y-3}l12 6m-12 0l12-6`)
const drumskin = strip(
  ['8 kites', fx(label(51, 25, '8', 26, c.gold))
    + [0, 1].map(y => [0, 1, 2, 3].map(x => at(20 + x * 21, 56 + y * 30,
      path('M-7-9L7-9 0 11Z', c.cyan, c.ink, 2) + seam('M0-9V10'))).join('')).join('')],
  ['Swing', drum + seam('M92 12L62 48') + move(knot(62, 48), 19, -25, .6)
    + arrow(83, 57, 66, 70)],
  ['Strike', drum + move(box(7, 49, 55, 11, 5, c.gold), 0, 17, 1.15)
    + move(kite(35, 26, .65), 19, 19, 1.35) + arrow(79, 85, 79, 32)]
)

const letter = (x, y) => at(x, y,
  box(-15, -11, 30, 22, 4, c.white) + path('M-13-8L0 2 13-8', 'none', c.ink, 2))
const seal = dot(78, 52, 14, c.coral) + dot(78, 52, 8, c.gold)
const postmark = strip(
  ['Seal', box(9, 22, 86, 65, 22, c.blue) + fx(seal) + letter(29, 52)
    + path('M45 52H63', 'none', c.white, 2)],
  ['Aim', pilot(48, 77, 30) + path('M21 37V83M76 37V83', 'none', c.gray, 6)
    + path('M21 37L39 60 76 37', 'none', c.gold, 3)
    + move(letter(39, 60), 14, 10, .6) + arrow(83, 15, 49, 15) + arrow(11, 70, 11, 34)],
  ['Send', box(9, 22, 86, 65, 22, c.blue) + seal
    + move(letter(42, 52), -16, -25, 1.2)
    + result(path('M42 67V77H78V67M54 72V77M66 72V77', 'none', c.gold, 3))]
)

const whale = (x, y, scale) => at(x, y,
  path('M-40-3Q-35-27-5-23Q15-23 27-4L39-19 43-7 36 0 44 8 36 13 25 5Q6 32-29 18Q-43 14-40-3Z', c.cyan, c.ink)
  + path('M-40 6Q-12 14 22 9Q-9 35-36 14Z', c.white, c.ink, 2)
  + dot(-26, -7, 3, c.ink, 'none') + seam('M-12-14L-5-9 1-14M8-5L12 0 17-5'), scale)
const bellows = (x, color, delay) => at(x, -20, box(-15, 67, 30, 10, 3, c.gray)
  + path('M-11 42H11L-11 49H11L-11 56H11L-11 63H11', 'none', color, 4)
  + move(box(-15, 34, 30, 10, 3, color), 0, -12, delay)
  + arrow(0, 83, 0, 98, color, 3))
const skywhale = strip(
  ['Tow', fx(whale(52, 31, .92), 'bob') + path('M39 50L26 83M65 49L78 83', 'none', c.gold, 4)
    + pilot(16, 89, 23) + pilot(36, 89, 23, c.coral)
    + pilot(68, 89, 23, c.mint) + pilot(88, 89, 23, c.purple)],
  ['Pump', bellows(25, c.cyan, .45) + bellows(79, c.coral, .8)
    + label(25, 96, '1', 20) + label(79, 96, '1', 20)],
  ['Pair total', move(whale(42, 32, .79), 22, 0, 1.2)
    + path('M26 44L12 67M56 47Q64 76 93 67', 'none', c.gold, 3)
    + arrow(76, 60, 29, 60) + result(label(52, 89, '1 + 1 = 2', 19, c.mint))]
)

const cloth = path('M8 60L22 40H82L96 60V86L82 104H22L8 86Z', c.blue, c.ink)
  + seam('M10 67Q52 82 94 67M12 82Q52 97 92 82M30 42L34 102M72 42L68 102')
const weight = (x, y) => at(x, y, path(`M0 ${9-y}V-10`, 'none', c.gray, 4)
  + path('M-9-11H9L17 8 10 15H-10L-17 8Z', c.gold, c.ink) + seam('M-10 5H10'))
const shadow = dot(34, 71, 16, c.navy, c.white, 2)
const canopy = strip(
  ['Move', cloth + shadow + fx(weight(34, 32), 'bob') + move(pilot(76, 74, 31), -23, 0)],
  ['Run', cloth + shadow + weight(34, 38) + arrow(45, 87, 67, 87)
    + move(pilot(80, 59, 28), -31, 14, .6)],
  ['Hop now', cloth + weight(34, 59) + path('M54 72Q65 52 77 72T96 72', 'none', c.white, 4)
    + move(pilot(76, 35, 30), 0, 28, 1.2) + arrow(86, 84, 96, 92, c.coral, 3)
    + pilot(60, 88, 25, c.coral)]
)

const rosette = (x, y) => at(x, y,
  path('M-5-10Q0-23 5-10Q20-15 12-2Q24 10 7 9Q0 24-7 9Q-24 10-12-2Q-20-15-5-10Z', c.pink, c.ink)
  + dot(0, 0, 6, c.gold))
const sleeve = (side, x = 52, y = 51, scale = 1) => at(x, y,
  path('M-4 23V5H-11L0-9 11 5H4V23Z', 'none', c.white, 2.5)
  + path(`M0-9H${side*34}`, 'none', c.gold, 4) + arrow(11 * side, -9, 34 * side, -9), scale)
const turncoat = strip(
  ['Either', sleeve(-1, 31, 35, .6) + sleeve(1, 73, 35, .6)
    + move(rosette(52, 84), 25, 0)],
  ['Example', sleeve(1) + move(pilot(78, 89, 26), -48, 0, .6) + rosette(80, 20)],
  ['Reversed', sleeve(-1) + move(pilot(26, 89, 26), 48, 0, 1.2) + rosette(24, 20)]
)

const dais = [43, 32, 21, 10].map((r, i) =>
  dot(52, 54, r, [c.blue, c.purple, c.pink, c.gold][i], c.white, 1.6)).join('')
const hoop = box(26, 96, 52, 12, 6, c.gold) + seam('M34 101H70')
const cameo = strip(
  ['Portrait', dais + hoop + pilot(52, 54, 36) + fx(label(81, 30, '5', 22, c.ink))],
  ['Face', dais + hoop + move(pilot(52, 54, 33), -22, -20, .6) + arrow(52, 70, 52, 92)],
  ['Fan', dais + hoop + pilot(52, 52, 30)
    + path('M59 62L93 85Q94 67 87 53Z', c.white, c.ink, 2)
    + move(pilot(88, 78, 24, c.coral), -16, -17, 1.2)
    + result(label(35, 78, '5', 22, c.ink))]
)

const gate = box(8, 9, 88, 15, 7, c.gold) + path('M14 17H91', 'none', c.ink, 2)
  + box(34, 39, 36, 9, 4, c.purple) + box(34, 65, 36, 9, 4, c.purple)
const courier = (x, y) => at(x, y,
  path('M-5 6Q-12 12 2 19T-4 30L5 28Q14 22 5 14L6 8Z', c.gold, c.ink, 2)
  + pilot(0, 0, 28))
const guard = (x, y) => pilot(x, y, 28, c.coral)
const snare = result(dot(22, 71, 18, 'none', c.coral, 4) + check(67, 92, 10))
const route = gate + courier(21, 79) + guard(84, 73) + move(arrow(20, 63, 20, 30), 0, 6)
const pursuit = gate + guard(79, 57) + arrow(66, 57, 33, 57, c.coral, 3) + courier(21, 80)
export const silkArt = {
  Courier: strip(
    ['Gate', route],
    ['Lunge', gate + courier(21, 79) + guard(81, 57)
      + move(arrow(69, 57, 27, 57, c.coral, 3), 10, 0, .6)],
    ['Burst', gate + guard(42, 56) + dot(42, 59, 15, 'none', c.gray, 3)
      + move(courier(20, 28), 0, 51, 1.2) + arrow(21, 97, 21, 64)]
  ),
  Guard: strip(
    ['Cover', gate + guard(19, 37) + guard(85, 38) + move(courier(21, 78), 0, 4)],
    ['Lead', pursuit + fx(dot(21, 57, 12, 'none', c.gold, 3), 'pulse', .6)],
    ['Snare', gate + courier(21, 71) + move(guard(47, 71), 34, -14, 1.2) + snare]
  )
}
const silkrun = strip(
  ['Gate', route],
  ['Burst', gate + move(courier(21, 31), 0, 48, .6) + arrow(21, 95, 21, 66)],
  ['Snare', gate + courier(21, 71) + move(guard(47, 71), 34, 0, 1.2) + snare]
)
export const art = {
  clasp, tassel, pleat, batik, guyline, drumskin, postmark, skywhale,
  canopy, turncoat, cameo, silkrun
}
