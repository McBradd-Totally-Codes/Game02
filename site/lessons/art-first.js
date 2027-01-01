import { svg, c, at, move, fx, path, dot, box, arrow, pilot, star, check, label, caption } from './picture.js'

const group = (x, y, content, angle = 0) => at(x, y, content, 1, angle)
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')

function drone(x, y, lit = false) {
  return group(x, y, `
    ${lit ? '<ellipse rx="32" ry="22" fill="#ffc95422" stroke="#ffda54" stroke-width="4"/>' : ''}
    <rect x="-21" y="-7" width="42" height="14" rx="5" fill="#e8f6ff"/>
    <rect x="-16" y="-13" width="32" height="26" rx="12" fill="#c49fff"/>
    <rect x="-12" y="-9" width="24" height="18" rx="8" fill="#192147"/>
    <path d="M-5 -3v6M5 -3v6" stroke="#86fbff" stroke-width="3" stroke-linecap="round"/>
  `)
}

function solarPanel(x, y) {
  return group(x, y, `
    <rect x="-22" y="-15" width="44" height="30" rx="3" fill="#5ae8ff"/>
    <path d="M-19 -12h38v24h-38Z" fill="#2758be"/>
    <path d="M-7 -12v24M7 -12v24M-19 0h38" stroke="#5ae8ff" stroke-width="2"/>
  `)
}

function basket(x, y, faded = false) {
  return group(x, y, `
    <g opacity="${faded ? .35 : 1}">
      <path d="M-30 0l6 20h48l6-20" fill="#ae335c"/>
      <ellipse rx="30" ry="14" fill="#50edba" stroke="#ff6281" stroke-width="5"/>
      <ellipse rx="15" ry="7" fill="#ffda54" stroke="#152148" stroke-width="3"/>
    </g>
  `)
}

function gem(x, y) {
  return group(x, y, `
    <path d="M0 -11L10 0 0 11 -10 0Z" fill="#c686ff"/>
    <path d="M0 -11L0 0 -10 0Z" fill="#f3d6ff"/>
    <path d="M0 0L10 0 0 11Z" fill="#8252ec"/>
  `)
}

function puck(x, y, color) {
  return group(x, y, `
    <rect x="-19" y="-13" width="38" height="32" rx="14" fill="#101a36"/>
    <circle r="18" fill="${color}" stroke="#e6f4ff" stroke-width="3"/>
    <circle r="10" fill="#172546"/>
    <path d="M-3 -4h6v8h-6Z" fill="${color}"/>
  `)
}

function rocket(x, y, turn = 0) {
  return group(x, y, `
    <path d="M-6 0L-21 -19 -5 -14 4 0 -5 14 -21 19Z" fill="#ff5b82"/>
    <path d="M-17 -9Q11 -15 25 0Q11 15 -17 9Z" fill="#f0f9ff"/>
    <circle cx="5" r="7" fill="#163365" stroke="#58dbff" stroke-width="3"/>
    <path d="M-18 -8v16" stroke="#ad92ff" stroke-width="6"/>
  `, turn)
}

function threat(x, y) {
  return group(x, y, `
    ${repeat(8, i => group(0, 0, '<path d="M-8 -18L0 -33 8 -18Z" fill="#ff915c"/>', i * 45))}
    <circle r="22" fill="#d92b62"/>
    <rect x="-18" y="-12" width="36" height="24" rx="10" fill="#231d46"/>
    <path d="M-12 -5l8 6M12 -5L4 1" stroke="#ffda54" stroke-width="5"/>
  `)
}

function parcel(x, y) {
  return group(x, y, `
    <rect x="-13" y="-11" width="26" height="23" rx="3" fill="#ff6187"/>
    <path d="M0 -11v23M-13 -4h26M0 -11Q-17 -12 -9 -19Q-3 -22 0 -11Q3 -22 9 -19Q17 -12 0 -11" fill="none" stroke="#ffda54" stroke-width="4"/>
  `)
}

function halo(x, y) {
  return group(x, y, `
    <ellipse rx="23" ry="9" fill="#ffe16422" stroke="#ffdb54" stroke-width="6"/>
    <path d="M-16 -6Q-7 -10 4 -9" stroke="#fff8bb" fill="none" stroke-width="3"/>
  `)
}

function planet(x, y) {
  return group(x, y, `
    <circle r="9" fill="#9c87fc"/>
    <path d="M-8 4Q-19 8 -6 6L7 0Q19 -8 8 -4" fill="none" stroke="#b9d7ff" stroke-width="2"/>
  `, -15)
}

export const art = {
  cache: svg(`
    ${[71, 245].map((cx, stage) => repeat(8, i => {
      const angle = i * Math.PI / 4
      const x = cx + Math.round(46 * Math.sin(angle))
      const y = 79 - Math.round(40 * Math.cos(angle))
      const lit = [0, 2, 5].includes(i)
      const color = lit && !stage ? c.gold : '#5377a7'
      return group(x, y, `
        <ellipse rx="14" ry="9" fill="#253560" stroke="${color}" stroke-width="3"/>
        ${lit && !stage ? star(0, -6, 12) : ''}
        ${lit && stage ? '<ellipse rx="10" ry="6" fill="#151939"/>' : ''}
      `)
    })).join('')}
    ${arrow(140, 75, 173, 75)}
    ${move(pilot(264, 57, 33), -30, 29)}
    ${group(288, 84, '<path d="M0 -19V3" stroke="#ffb764" stroke-width="5"/><path d="M-8 1H8L6 12 0 17 -6 12Z" fill="#d6efff"/>', 35)}
    ${fx(star(302, 63, 11), 'pop', .8)}
  `),
  tracker: svg(`
    ${drone(37, 38, true)}${drone(37, 109)}
    <path d="M67 38Q108 34 139 69T245 108" stroke="#ffda54" stroke-width="4" stroke-dasharray="7 7" fill="none"/>
    <path d="M67 109Q108 113 139 74T245 38" stroke="#8a99cf" stroke-width="3" fill="none"/>
    ${move(drone(142, 73), -32, -24)}${drone(264, 38)}
    ${arrow(181, 92, 214, 105, c.gold)}
    <ellipse cx="264" cy="99" rx="44" ry="32" stroke="#ffda54" stroke-width="4" fill="#ffda5425"/>
    ${drone(254, 89)}
    ${move(pilot(286, 110, 32), -58, 0)}
  `),
  census: svg(`
    ${[[28, 38], [78, 32], [52, 75], [112, 76], [28, 110], [91, 111]].map(([x, y]) => fx(star(x, y, 16), 'pulse', x / 350)).join('')}
    ${planet(119, 30)}${planet(15, 75)}${planet(86, 66)}${planet(135, 109)}
    <path d="M156 19v106" stroke="#42547d" stroke-width="2"/>
    ${label(194, 72, '6 > 5', 25)}
    ${arrow(235, 72, 253, 72)}
    ${fx(caption(278, 99, 'Higher', 21, c.mint))}
    ${arrow(278, 66, 278, 32, c.mint)}
  `),
  decoder: svg(`
    ${repeat(25, i => {
      const lit = '0010001110111110010000100'[i] === '1'
      return `<rect x="${25 + i % 5 * 24}" y="${13 + Math.floor(i / 5) * 24}" width="21" height="21" rx="4" fill="${lit ? '#62f5ea' : '#354c79'}"/>`
    })}
    ${arrow(158, 72, 195, 72)}
    ${arrow(245, 69, 245, 29, c.mint)}
    ${fx(label(245, 104, 'Up', 25, c.mint))}
  `),

  drift: svg(`
    <path d="M17 73H201" stroke="#678bb4" stroke-width="3" stroke-dasharray="7 8"/>
    ${arrow(26, 73, 94, 73)}
    <ellipse cx="196" cy="87" rx="67" ry="40" fill="#115676" stroke="#ffe269" stroke-width="5"/>
    <ellipse cx="196" cy="87" rx="57" ry="31" fill="#1d395d" stroke="#54f6bd" stroke-width="5"/>
    ${move(pilot(196, 74, 54), -69, 0)}
    ${fx(label(195, 23, 'Brake', 20, c.gold))}
    ${box(270, 56, 29, 53, 5, c.ink, c.white, 3)}
    ${box(278, 50, 13, 6, 1, c.white)}
    ${repeat(4, i => fx(box(275, 95 - i * 11, 19, 9, 2, c.mint, 'none'), 'pop', .6 + .12 * i))}
  `),
  slingshot: svg(`
    <path d="M58 98Q145 -43 251 98" fill="none" stroke="#ffda54" stroke-width="3" stroke-dasharray="6 7"/>
    ${group(49, 102, `
      <rect x="-20" y="-14" width="49" height="28" rx="8" fill="#ff5b82"/>
      <path d="M-6 -6l7 6 -7 6M5 -6l7 6 -7 6" fill="none" stroke="#fff" stroke-width="4"/>
      <rect x="21" y="-17" width="10" height="34" rx="4" fill="#edf7ff"/>
    `, -45)}
    ${dot(49, 102, 8, c.gold)}
    ${move(parcel(152, 29), -74, 46)}
    ${basket(153, 103, true)}
    ${arrow(188, 106, 211, 106)}
    ${move(basket(251, 103), -17, 0)}
    ${arrow(226, 66, 244, 89)}
    ${fx(label(279, 51, '+2', 23, c.mint), 'pop', .8)}
  `),
  tether: svg(`
    <ellipse cx="139" cy="86" rx="55" ry="41" fill="#ffc55715" stroke="#ffdb54" stroke-width="5"/>
    <path d="M16 92Q75 81 139 86" stroke="#9b94d4" stroke-width="4" stroke-dasharray="8 8" fill="none"/>
    ${arrow(29, 86, 78, 86)}
    ${move(`
      <path d="M139 86Q201 81 244 39" stroke="#64defe" stroke-width="5" fill="none"/>
      ${solarPanel(139, 86)}
      ${dot(139, 86, 14, c.blue, c.white)}
      ${dot(139, 86, 9, c.ink)}
      <path d="M135 83v6M143 83v6" stroke="#86fbff" stroke-width="3"/>
      ${pilot(244, 39, 56)}
    `, -45, 10)}
    ${arrow(274, 49, 299, 27, c.cyan)}
    ${fx(check(197, 114), 'pop', .9)}
  `),
  boost: svg(`
    <path d="M15 98H197Q260 98 260 20" stroke="#334773" stroke-width="51" fill="none"/>
    <path d="M15 98H197Q260 98 260 20" stroke="#95b1dc" stroke-width="3" stroke-dasharray="9 8" fill="none"/>
    ${label(86, 35, 'Boost', 22, c.gold)}
    ${label(198, 35, 'Coast', 22, c.mint)}
    ${move(`
      <path d="M99 88L40 98 99 108Z" fill="#ff8844"/>
      <path d="M99 93L65 98 99 103Z" fill="#ffe260"/>
      ${rocket(117, 98)}
    `, -32, 0)}
    ${arrow(153, 98, 192, 98)}
    ${fx(rocket(252, 62, -63), 'bob')}
  `),

  bridge: svg(`
    <path d="M62 96H257" stroke="#216680" stroke-width="14"/>
    <path d="M62 96H257" stroke="#54f4be" stroke-width="5" stroke-dasharray="9 6"/>
    ${[62, 257].map((x, i) => `
      <ellipse cx="${x}" cy="96" rx="43" ry="29" fill="#196a72" stroke="#5ff7bc" stroke-width="4"/>
      ${move(pilot(x, 51, 54, i ? c.coral : c.cyan), i ? 26 : -26, -10)}
      ${label(x, 101, String(i + 1), 25)}
    `).join('')}
    ${dot(160, 96, 34, c.navy, c.mint, 4)}
    ${fx(box(141, 81, 16, 30, 4, c.mint, 'none'), 'pop', .6)}
    ${fx(box(163, 81, 16, 30, 4, c.mint, 'none'), 'pop', .8)}
    ${fx(check(160, 37), 'pop', 1)}
  `),
  rescue: svg(`
    ${pilot(51, 39, 51)}
    ${pilot(51, 107, 51, c.coral)}
    ${arrow(82, 39, 119, 58, c.cyan, 6)}
    ${arrow(82, 107, 119, 86, c.pink, 6)}
    ${fx(threat(152, 73), 'wiggle')}
    ${box(128, 14, 48, 21, 9, c.ink)}
    ${fx(dot(141, 24, 7, c.cyan, 'none'), 'pop', .2)}
    ${fx(dot(163, 24, 7, c.pink, 'none'), 'pop', .7)}
    ${arrow(195, 72, 221, 72, c.coral)}
    ${path('M232 37v72', 'none', c.mint, 6)}
    ${dot(270, 73, 30, c.white)}
    ${dot(270, 73, 23, c.mint, c.navy, 4)}
    ${path('M263 68v7M277 68v7M266 81h8', 'none', c.ink, 4)}
    ${fx(check(289, 105), 'pop', .9)}
  `),
  duet: svg(`
    ${[69, 249].map((x, i) => {
      const color = i ? c.coral : c.cyan
      return `
        ${pilot(x, 44, 49, color)}
        ${box(x - 45, 77, 90, 45, 12, c.navy, color, 3)}
        ${fx(label(x, 100, i ? 'Reply' : 'Call', 22, color), 'pulse', i * .8)}
        ${fx(check(x + 32, 62, 12), 'pop', i * .8)}
      `
    }).join('')}
    ${arrow(117, 99, 199, 99)}
    ${fx(group(156, 46, '<path d="M0 8V-18L16 -12" stroke="#ffe06d" stroke-width="6" fill="none"/><ellipse cx="-7" cy="10" rx="10" ry="7" fill="#ffe06d"/>'), 'bob')}
  `),
  forge: svg(`
    ${pilot(43, 51, 53)}
    ${pilot(278, 51, 53, c.coral)}
    ${caption(46, 110, 'Supply', 19, c.cyan)}
    ${caption(275, 110, 'Build', 19, c.coral)}
    ${arrow(80, 50, 232, 50)}
    ${move(solarPanel(194, 50), -86, 0)}
    ${box(108, 99, 103, 8, 2, c.gray)}
    ${solarPanel(113, 103)}
    ${solarPanel(206, 103)}
    ${box(139, 80, 41, 45, 8, c.white)}
    ${box(144, 85, 31, 31, 5, c.navy)}
    ${path('M154 96v8M165 96v8', 'none', c.mint, 4)}
    ${fx(check(233, 82), 'pop', .9)}
  `),

  crown: svg(`
    ${pilot(69, 83, 59, c.coral)}
    <g opacity=".5">${halo(69, 33)}</g>
    ${arrow(101, 33, 141, 33)}
    ${fx(`
      <ellipse cx="174" cy="85" rx="76" ry="47" stroke="#60eaff" stroke-width="4" fill="#61dbff15"/>
      <ellipse cx="174" cy="85" rx="48" ry="32" stroke="#60eaff" stroke-width="3" fill="none"/>
    `)}
    ${pilot(174, 83, 59)}
    ${move(halo(174, 33), -105, 0)}
    ${caption(278, 78, 'Pulse', 20, c.cyan)}
    ${fx(label(278, 105, '+1', 22, c.gold), 'pop', .9)}
  `),
  bank: svg(`
    ${gem(27, 83)}${gem(58, 64)}${gem(72, 105)}
    ${arrow(89, 83, 125, 83)}
    ${pilot(158, 77, 54)}
    ${box(119, 20, 78, 29, 10, c.navy, c.cyan)}
    ${repeat(3, i => gem(136 + 22 * i, 34))}
    ${arrow(185, 83, 214, 83)}
    <ellipse cx="264" cy="85" rx="43" ry="36" stroke="#58f4ba" stroke-width="5" fill="#106058"/>
    ${path('M241 95h46M245 74v12M283 74v12', 'none', c.mint, 5)}
    ${move(gem(264, 78), -66, -13)}
    ${fx(label(264, 29, '+3', 23, c.mint), 'pop', .9)}
  `),
  bluff: svg(`
    ${[42, 91, 140].map((x, i) => `
      ${pilot(x, 47, 41, [c.cyan, c.coral, c.purple][i])}
      ${box(x - 21, 75, 42, 47, 9, c.navy, c.gray)}
      ${group(x, 99, '<path d="M3 -17L-13 3H-2L-6 18 14 -4H3L9 -17Z" fill="#ffdb54"/>')}
    `).join('')}
    ${path('M174 18v109', 'none', c.gray, 2)}
    ${pilot(222, 47, 41, c.orange)}
    ${box(201, 75, 42, 47, 9, c.navy, c.mint, 4)}
    ${group(222, 99, '<path d="M-9 10Q-19 -6 12 -15Q17 12 -9 10Z" fill="#54f2ba"/><path d="M-10 13L6 -7" stroke="#14605a" stroke-width="3"/>')}
    ${fx(label(280, 99, '+2', 25, c.mint), 'pop', .8)}
  `),
  curl: svg(`
    <ellipse cx="224" cy="74" rx="78" ry="57" fill="#175770" stroke="#78ede4" stroke-width="4"/>
    <ellipse cx="224" cy="74" rx="43" ry="34" fill="#285181" stroke="#c8efff" stroke-width="3"/>
    ${dot(224, 74, 13, c.gold, c.white)}
    ${puck(258, 111, c.coral)}
    ${puck(58, 74, c.cyan)}
    ${arrow(85, 74, 186, 74)}
    ${move(`
      <circle cx="224" cy="74" r="25" fill="none" stroke="#65f7bd" stroke-width="5"/>
      <path d="M224 41v14M224 93v14M191 74h14M243 74h14" stroke="#65f7bd" stroke-width="4"/>
    `, -91, 0)}
    ${fx(caption(66, 27, 'Launch', 22, c.mint), 'pulse', .8)}
  `)
}
