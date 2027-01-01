import { svg, c, path, dot, box, at, move, fx, arrow, pilot, star, check, label, caption } from './picture.js'

// The two light states share a housing so the cue always sits above the runner.
function signal(x, green) {
  return `<g transform="translate(${x} 12)">
    <path d="M0 70v43" stroke="#8198b8" stroke-width="7"/>
    <rect x="-21" width="42" height="77" rx="13" fill="#14294b" stroke="#91afda" stroke-width="3"/>
    <circle cy="21" r="13" fill="${green ? '#642649' : '#ff5166'}"/>
    <circle cy="56" r="13" fill="${green ? '#49ff93' : '#184950'}"/>
    <path d="${green ? 'M-6 56l4 4 8-9' : 'M-5 16l10 10m0-10-10 10'}" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/>
  </g>`
}

function fish(x, y, color) {
  return `<g transform="translate(${x} ${y})">
    <path d="M-16 0Q-25-14-36-12L-31 0-36 12Q-25 14-16 0M-9-10l4-13 14 9" fill="${color}"/>
    <ellipse rx="23" ry="15" fill="${color}"/>
    <path d="M-8-13Q-18 0-8 13M0-14Q-10 0 0 14" stroke="#fff" stroke-width="4" fill="none" opacity=".6"/>
    <circle cx="12" cy="-3" r="4" fill="#10213b"/>
    <circle cx="13" cy="-4" r="1.5" fill="white"/>
  </g>`
}

function battery(x, y) {
  return `<g transform="translate(${x} ${y})">
    <rect x="-7" y="-25" width="14" height="6" rx="2" fill="#fff"/>
    <rect x="-16" y="-20" width="32" height="41" rx="6" fill="#ffcf42" stroke="#fff" stroke-width="2"/>
    <path d="M3-14L-10 3H-2L-5 14 10-4H2Z" fill="#23375a"/>
  </g>`
}

function balloon(x, y, size) {
  return `<g transform="translate(${x} ${y}) scale(${size})">
    <path d="M0 29l-7 11H7Z" fill="#ff87c5"/>
    <ellipse rx="30" ry="35" fill="#f759a8" stroke="#ffbad5" stroke-width="2"/>
    <ellipse cx="-13" cy="-16" rx="6" ry="10" transform="rotate(30 -13 -16)" fill="white"/>
    <path d="M-9-2v6M9-2v6M-5 12q5 6 10 0" fill="none" stroke="#512454" stroke-width="4" stroke-linecap="round"/>
  </g>`
}

function meteor(x, y) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cy="37" rx="46" ry="22" fill="#9c163d" stroke="#ff6673" stroke-width="4"/>
    <path d="M-16 28l32 18m-32 0 32-18" stroke="white" stroke-width="6" stroke-linecap="round"/>
    <path d="M-17 0L-29-31-10-20-6-47 7-23 19-36 17 3Z" fill="#ff602e"/>
    <path d="M-14 0L-12-25 1-12 10-24 13 1Z" fill="#ffca42"/>
    <path d="M-18 2l6-15 17-6 13 12-1 15-10 10-17-2Z" fill="#793451" stroke="#ff805c" stroke-width="3"/>
    <circle cx="-6" cy="-3" r="6" fill="#be5474"/>
    <circle cx="7" cy="6" r="4" fill="#be5474"/>
  </g>`
}

function gate(x, y, color) {
  return `<g transform="translate(${x} ${y})" fill="${color}">
    <ellipse rx="21" ry="44" fill="none" stroke="${color}" stroke-width="4"/>
    <path d="M0-44h23v17H0ZM0 44h23V27H0Z"/>
    <rect x="-4" y="-45" width="8" height="22" rx="4"/>
    <rect x="-4" y="23" width="8" height="22" rx="4"/>
    <path d="M6-36h9v9H6ZM6 27h9v9H6Z" fill="#162242"/>
  </g>`
}

function clock(x, y) {
  return `<g transform="translate(${x} ${y})" fill="none" stroke="white" stroke-width="4">
    <circle r="21" fill="#203059"/>
    <path d="M0-13V0L11 7" stroke-linecap="round"/>
    <path d="M0-21A21 21 0 0 1 0 21" stroke="#58ffbd" stroke-width="6"/>
  </g>`
}

const outline = [[160,10],[174,53],[219,53],[183,79],[197,123],[160,96],[123,123],[137,79],[101,53],[146,53]]

function shield(x, y) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cy="18" rx="51" ry="30" fill="#016969" stroke="#58ffbd" stroke-width="4"/>
    <path d="M-50 18A50 54 0 0 1 50 18Q0 55-50 18Z" fill="#58ffbd" fill-opacity=".16" stroke="#58ffbd" stroke-width="3"/>
    <path d="M0-25L19-18 16 3 0 14-16 3-19-18Z" fill="#58ffbd"/>
    <path d="M-9-7l6 6 12-13" stroke="#124256" stroke-width="5" fill="none"/>
  </g>`
}

function symbol(x, y, sun) {
  const icon = sun
    ? '<circle r="10" fill="#ffd548"/><path d="M0-18v4M0 14v4M-18 0h4M14 0h4M-13-13l3 3M10 10l3 3M13-13l-3 3M-10 10l-3 3" fill="none" stroke="#ffd548" stroke-width="4" stroke-linecap="round"/>'
    : '<path d="M3-16A17 17 0 1 0 15 8Q-7 10 3-16Z" fill="#8aeaff"/><path d="M10-10v10m-5-5h10" stroke="white" stroke-width="3"/>'
  return `<g transform="translate(${x} ${y})"><circle r="23" fill="#17294d" stroke="#96b6e0" stroke-width="2"/>${icon}</g>`
}

const floor = path('M24 117H296', 'none', c.blue, 5)
const points = (x, y, value = 1) => fx(label(x, y, '+' + value, 24, c.mint), 'pop', .8)

function sequence(x, y) {
  return [0, 1, 2].map(i => {
    const cx = x + 69 * i
    return (i ? arrow(cx - 44, y, cx - 27, y, c.white, 3) : '') +
      fx(dot(cx, y, 19, i === 1 ? c.purple : c.cyan, c.white, 3) +
        (i === 1 ? dot(cx - 6, y, 4, c.ink) + dot(cx + 6, y, 4, c.ink) : dot(cx, y, 5, c.ink)),
        'pulse', i * .45)
  }).join('')
}

const jump = path('M78 98Q160-65 242 98', 'none', c.cyan, 4) +
  arrow(223, 66, 242, 98, c.cyan)
const hurdle = path('M129 118V91M191 118V91', 'none', c.gray, 7) +
  box(116, 82, 88, 15, 3, '#ff613c') +
  [132, 151, 170, 189].map(x => path(`M${x} 85l-5 9`, 'none', c.white, 6)).join('')

export const art = {
  stars: svg(
    floor,
    path('M29 74h45M42 86h30M20 98h51', 'none', c.cyan, 4),
    move(at(104, 86, pilot(0, 0, 57), 1, 17), -41, 0),
    arrow(137, 86, 167, 86),
    [189, 235, 281].map((x, i) => fx(star(x, 83, 20), 'pop', i * .35)).join(''),
    points(235, 33, 3)
  ),

  laser: svg(
    floor, jump,
    path('M24 74Q50 46 75 78', 'none', c.pink, 4),
    arrow(66, 66, 75, 78, c.pink),
    dot(45, 104, 14, c.purple, c.white),
    path('M59 104H278', 'none', c.pink, 15),
    path('M59 104H278', 'none', c.white, 5),
    arrow(235, 78, 266, 78, c.pink),
    move(pilot(160, 42, 59), -48, 41),
    points(248, 35)
  ),

  bumper: svg(
    box(12, 94, 201, 27, 10, c.blue),
    path('M18 96H209', 'none', c.cyan, 5),
    path('M29 52h52M16 65h63M37 78h41', 'none', c.cyan, 4),
    move(at(117, 62, pilot(0, 0, 59), 1, 16), -45, 0),
    arrow(151, 64, 197, 64),
    fx(path('M170 48l8-18 3 14 13-8-5 16Z', c.gold, 'none'), 'pop'),
    move(at(255, 94, pilot(0, 0, 54, c.coral), 1, 40), -67, -31),
    points(253, 32)
  ),

  fishing: svg(
    path('M15 111q13-10 26 0t26 0t26 0t26 0t26 0t26 0t26 0t26 0t26 0t26 0t26 0', 'none', c.cyan, 3),
    fish(264, 91, c.purple),
    move(pilot(114, 77, 57), -54, 0),
    dot(151, 73, 61, 'none', c.mint, 3),
    fish(176, 73, c.gold),
    fx(caption(154, 31, 'Catch!', 20), 'pop', .5),
    points(241, 38)
  ),

  signals: svg(
    floor, signal(43, true), signal(204, false),
    path('M160 20v108', 'none', c.blue, 2),
    move(at(116, 87, pilot(0, 0, 53), 1, 14), -37, 0),
    arrow(76, 38, 134, 38, c.mint),
    pilot(267, 87, 53),
    path('M259 24v20M275 24v20', 'none', c.coral, 8)
  ),

  balloon: svg(
    fx(balloon(59, 51, .58), 'pulse'),
    arrow(95, 51, 130, 51),
    fx(balloon(174, 47, .92), 'pulse', .45),
    arrow(215, 51, 244, 51),
    fx(balloon(281, 46, 1.1), 'pulse', .9),
    sequence(91, 116)
  ),

  tag: svg(
    floor,
    dot(81, 80, 46, 'none', c.orange, 4),
    label(81, 20, 'IT', 21, c.orange),
    move(pilot(87, 83, 55), -34, 0),
    arrow(121, 79, 157, 79),
    pilot(188, 83, 55, c.coral),
    fx(path('M149 51l8 10m3-18 3 13m10-18-2 13', 'none', c.gold, 4), 'pop'),
    arrow(220, 79, 238, 79, c.orange),
    fx(box(246, 56, 50, 39, 12, c.orange) + label(271, 76, 'IT', 22, c.ink), 'pop', .8)
  ),

  runner: svg(
    floor, jump, hurdle,
    arrow(271, 96, 218, 96, c.orange),
    move(pilot(160, 40, 56), -50, 45),
    points(247, 34)
  ),

  dance: svg(
    sequence(91, 116),
    fx(dot(160, 45, 35, 'none', c.mint, 5)),
    fx(at(160, 45, pilot(0, 0, 54), 1, -12), 'wiggle'),
    at(76, 44, path('M0 5V-18L21-23V0', 'none', c.pink, 5) +
      dot(-5, 7, 7, c.pink, 'none') + dot(16, 2, 7, c.pink, 'none'), 1, -13),
    at(231, 44, path('M0 5V-18L21-23V0', 'none', c.purple, 5) +
      dot(-5, 7, 7, c.purple, 'none') + dot(16, 2, 7, c.purple, 'none'), 1, 17)
  ),

  motor: svg(
    box(13, 30, 294, 84, 35, '#243458', c.blue, 3),
    path('M27 72H288', 'none', c.gray, 2),
    gate(270, 72, c.gray),
    fx(gate(183, 72, c.gold)),
    arrow(121, 72, 152, 72),
    move(at(77, 72,
      box(-34, -21, 68, 42, 13, c.cyan) +
      [-25, 23].map(x => [-19, 9].map(y => box(x - 8, y, 16, 10, 3, c.ink, c.gray)).join('')).join('') +
      pilot(-6, 0, 41) + path('M17-9l12 9-12 9Z', c.white, 'none')
    ), -30, 0),
    points(225, 19)
  ),

  draw: svg(
    path('M' + outline.join('L') + 'Z', 'none', c.gray, 3),
    path('M' + outline.slice(0, 5).join('L'), 'none', c.cyan, 6),
    outline.map(([x, y], i) => dot(x, y, 6, i < 5 ? c.cyan : c.white)).join(''),
    fx(dot(160, 96, 14, 'none', c.gold, 4)),
    arrow(192, 116, 175, 108, c.gold, 3),
    at(208, 89, box(-28, -8, 51, 16, 3, c.cyan) +
      path('M-28-8L-42 0-28 8Z', c.gold, c.ink, 2) +
      dot(-40, 0, 3, c.ink, 'none') + box(19, -8, 11, 16, 3, c.pink), 1, -12),
    points(65, 53)
  ),

  shelter: svg(
    shield(69, 81), shield(251, 81),
    fx(at(160, 28, dot(0, 0, 16, c.gold, c.orange) +
      Array.from({ length: 8 }, (_, i) => at(0, 0, path('M0-22v-6', 'none', c.gold, 4), 1, i * 45)).join(''))),
    move(pilot(160, 91, 49), 0, -9),
    arrow(129, 93, 89, 93, c.mint),
    arrow(192, 93, 224, 93, c.mint),
    check(251, 105, 14)
  ),

  relay: svg(
    battery(49, 83),
    label(49, 33, 'Load', 21),
    arrow(80, 86, 114, 86),
    move(pilot(149, 84, 56) + battery(178, 87), -29, 0),
    arrow(204, 86, 228, 86),
    label(265, 36, 'Drop', 21),
    dot(265, 82, 28, '#076057', c.mint, 4),
    path('M249 76l16 16 16-16', 'none', c.mint, 5),
    points(265, 126)
  ),

  echo: svg(
    [true, false, false].map((sun, i) => symbol(99 + i * 61, 33, sun)).join(''),
    arrow(160, 60, 160, 81, c.mint),
    [true, false, false].map((sun, i) =>
      fx(symbol(99 + i * 61, 108, sun) + check(116 + i * 61, 123, 11), 'pop', .3 + i * .35)
    ).join('')
  ),

  meteors: svg(
    meteor(65, 74), meteor(255, 74),
    arrow(91, 69, 125, 69, c.mint),
    move(pilot(160, 84, 56), -57, 0),
    check(160, 33, 16)
  ),

  precision: svg(
    box(21, 55, 278, 46, 9, c.blue, c.gray),
    box(127, 56, 66, 44, 2, c.mint, 'none'),
    box(148, 56, 24, 44, 2, c.gold, 'none'),
    [18, 13, 8, 4].map((r, i) => dot(160, 78, r, i % 2 ? c.white : c.coral, 'none')).join(''),
    arrow(57, 36, 126, 36),
    move(path('M160 44V112', 'none', c.white, 4) +
      path('M149 41H171L160 54Z', c.white, c.ink, 2), -94, 0),
    points(160, 21, 2),
    caption(160, 128, 'Lock!', 20)
  ),

  turf: svg(
    Array.from({ length: 25 }, (_, i) => {
      const x = i % 5 - 2
      const y = Math.floor(i / 5) - 2
      const painted = Math.hypot(x, y) <= 1.5
      const color = painted ? c.cyan : i < 5 ? c.pink : c.blue
      return box(83 + 26 * x, 61 + 26 * y, 22, 22, 5, color)
    }).join(''),
    fx(dot(94, 72, 44, 'none', c.white, 3)),
    pilot(94, 72, 41),
    arrow(170, 72, 202, 72),
    clock(245, 43),
    label(245, 84, '2s', 20),
    points(245, 115, 9)
  )
}
