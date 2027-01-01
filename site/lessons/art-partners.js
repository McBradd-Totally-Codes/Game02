import { svg, c, path, dot, box, at, move, fx, arrow, pilot, star, check, cross, label, caption } from './picture.js'

const sides = [-1, 1]
const parts = (...shapes) => shapes.join('')

function wings(color) {
  return sides.map(side => `<g transform="scale(${side} 1)">
    <path fill="${color}" d="M14 5Q16-24 37-19Q42-13 35-7Q42-5 32 2Q35 7 15 12Z"/>
    <path fill="none" stroke="#fff" stroke-width="3" d="M22 1L32-11M25 5L31 1"/>
  </g>`).join('')
}

function chick(boots, flying) {
  return `${flying ? wings('#a8eaff') : ''}
    <path fill="#ffb533" d="M-7-21Q-17-41 1-24Q8-41 7-21Z"/>
    <circle r="23" fill="#ffcf52"/>
    <ellipse cy="7" rx="18" ry="13" fill="#fff2bb"/>
    <path fill="#ff8a32" d="M-6 4L0 0L6 4L0 10Z"/>
    ${sides.map(side => `<ellipse cx="${side*9}" cy="-5" rx="3" ry="5" fill="#171b41"/>
      <circle cx="${side*9-1}" cy="-7" r="1.4" fill="#fff"/>
      <ellipse cx="${side*13}" cy="4" rx="4" ry="2" fill="#ff8469"/>`).join('')}
    ${Array.from({length:boots}, (_, i) => `<g transform="translate(${(i-(boots-1)/2)*13} 18)">
      <path fill="#ec4870" d="M-5 0H4V6Q10 7 6 13H-6Z"/>
      <path stroke="#fff" stroke-width="3" d="M-6 1H5"/>
    </g>`).join('')}`
}

function moth() {
  return `${sides.map(side => `<g transform="scale(${side} 1)">
    <path fill="#ffbf4a" d="M0 0Q27-38 31-17Q34 1 15 5Q30 11 16 20Q3 22 0 0"/>
    <path fill="#ff7581" d="M3 0Q24-26 26-12Q26 0 3 0M6 5Q21 11 15 15Q6 17 6 5"/>
    <circle cx="21" cy="-10" r="3" fill="#fff"/>
    <path fill="none" stroke="#fff" stroke-width="2" d="M2-8Q3-20 10-22"/>
  </g>`).join('')}
  <ellipse rx="5" ry="14" fill="#352856"/>
  <circle cy="-9" r="6" fill="#fff4c3"/>`
}

function popcorn(x, y) {
  return `<g transform="translate(${x} ${y})">
    <path fill="#ffca60" d="M-9 2Q-16-9-5-9Q4-20 9-8Q20-6 11 5Q9 17-1 10Q-13 15-9 2"/>
    <path fill="#fff7d2" d="M-7 0Q-14-9-4-8Q2-17 8-6Q18-6 8 3Q4 9-7 0"/>
  </g>`
}

function jelly() {
  return svg(
    // The tray sits halfway between the handles.

    '<ellipse cx="160" cy="105" rx="56" ry="21" fill="#ff8c3b" stroke="#ffe988" stroke-width="5"/>',
    '<ellipse cx="160" cy="105" rx="42" ry="13" fill="#ffdb4b"/>',
    move(path('M60 72L160 93L260 72', 'none', c.gray, 6), -30, 0),
    move(at(160, 80, parts(
      '<ellipse cy="12" rx="42" ry="13" fill="#83eaff" stroke="#fff" stroke-width="4"/>',
      path('M-29 6L-21-27H21L29 6Q15 21-29 6Z', c.pink, '#aa2869'),
      path('M-15-20L-20 2M-6-20L-8 5', 'none', '#ffb6db', 5),
      '<ellipse cy="-27" rx="21" ry="7" fill="#ffacd6"/>',
      dot(0,-35,7,c.coral), path('M0-40Q0-48 8-47','none',c.mint)
    )), -30, 0),
    ...sides.map(side => {
      const x = 160 + side*100
      return move(parts(pilot(x, 42, 46, side > 0 ? c.purple : c.cyan),
        box(x-19, 66, 38, 13, 6, c.white),
        arrow(x-16, 100, x+17, 100, c.mint)), -30, 0)
    }),
    fx(check(217, 118, 13), 'pop')
  )
}

function flute(x, y, n, color) {
  return at(x, y, parts(
    box(-11,-24,22,48,5,color),
    box(-14,-27,28,10,4,c.white),
    ...Array.from({length:n}, (_, i) => dot(0,-5+14*i,5,c.ink)),
    path('M-6 18H6','none',c.white)
  ), 1, 26)
}

function flutes() {
  return svg(
    flute(38, 49, 1, c.cyan), flute(104, 49, 2, c.purple),
    label(71, 49, '+', 22), label(38, 104, '1', 23), label(104, 104, '2', 23),
    arrow(132, 65, 168, 65),
    path('M180 91H264', 'none', c.gray, 4),
    ...[1,2,3].map(n => parts(dot(152+n*30,91,5,n===3 ? c.gold : c.white),
      label(152+n*30, 116, String(n), 19, n===3 ? c.gold : c.white))),
    path('M215 62Q244 75 273 62Q267 88 244 88Q221 88 215 62Z', '#ce783b', c.gold),
    path('M221 71L258 80M235 84L267 69', 'none', '#ffc277', 4),
    move(at(244, 43, chick(0, true), .8), -54, -13),
    fx(check(287, 37, 14), 'pop')
  )
}

function eclipse() {
  return svg(
    ...sides.map(side => {
      const x = 160+side*27
      const color = side>0 ? c.purple : c.cyan
      return parts(
        path(`M${160+side*96} 31L${x-43} 98H${x+43}Z`, color, 'none', 0),
        pilot(160+side*104, 28, 41, color),
        arrow(160+side*102, 58, 160+side*72, 82, c.white)
      )
    }),
    '<ellipse cx="160" cy="87" rx="53" ry="36" fill="#fff3b2" stroke="#fff" stroke-width="3"/>',
    fx(at(160, 85, moth(), 1.2), 'bob'),
    box(104, 125, 112, 11, 6, c.ink, c.gray),
    fx(box(106, 127, 81, 7, 3, c.gold, 'none'), 'pulse'),
    label(252, 119, '+1', 22, c.gold)
  )
}

function hat(x, n, color) {
  return at(x, 108, parts(
    path('M-18 0L18 0L-15 8L15 14L-15 20L15 25H-18','none',c.gray,4),
    box(-23,-16,46,22,4,color),
    box(-32,-21,64,10,5,c.white),
    '<ellipse cy="-20" rx="27" ry="5" fill="#35204c"/>',
    label(0,-4,String(n),18,c.ink)
  ))
}

function circus() {
  return svg(
    hat(77, 1, c.cyan), hat(244, 2, c.purple),
    path('M78 72Q134-22 203 32','none',c.gold,4), arrow(188,21,209,40),
    fx('<ellipse cx="244" cy="87" rx="28" ry="7" fill="none" stroke="#7dffd8" stroke-width="4"/>'),
    move(at(244, 53, parts(
      '<ellipse rx="35" ry="27" fill="none" stroke="#ffdb56" stroke-width="5"/>',
      path('M-12 4L-23-3M12 4L23-3','none',c.white,7),
      dot(0,3,16,c.white),
      dot(-6,0,2,c.ink), dot(6,0,2,c.ink), dot(0,5,4,c.coral),
      path('M-11-10L3-29L10-10Z',c.coral), dot(3,-29,4,c.gold),
      dot(-7,18,5,c.orange), dot(7,18,5,c.orange)
    )), -141, -4),
    fx(caption(160, 100, 'Bounce', 21, c.mint), 'pop')
  )
}

function latch() {
  return svg(
    box(73, 8, 174, 128, 16, '#284d84'),
    ...[0,1,2,3].map(i => path(`M80 ${28+i*29}H240`, 'none', '#1d3256', 5)),
    path('M105 128Q245 120 212 100Q183 75 106 71Q150 41 214 37', 'none', c.gray, 3),
    ...[[105,128],[212,100],[106,71]].map(([x,y]) => dot(x,y,9,c.gray)),
    fx(dot(214,37,18,c.gold,c.white,4)),
    dot(214,37,9,c.ink,c.orange),
    arrow(115,30,181,30, c.mint),
    move(pilot(214,70,48,c.cyan), -97, 0),
    fx(caption(276,38,'Latch',18,c.gold),'pop'),
    label(39,70,'+1',23,c.mint)
  )
}

function suds() {
  return svg(
    '<ellipse cx="160" cy="73" rx="145" ry="61" fill="#153862" stroke="#95bbef" stroke-width="4"/>',
    path('M31 67Q46 112 92 96Q132 86 127 27','none',c.pink,8),
    path('M186 119Q129 79 177 58','none',c.cyan,7),
    ...[0,1,2].map(i => dot(50+i*16,49-i*4,6,c.pink)),
    fx(cross(87,80,14),'pulse'),
    arrow(164,38,228,38,c.mint),
    fx(dot(248,51,15,c.gold,c.white,3)),
    dot(243,46,5,c.white,'none'),
    move(parts(
      dot(199,64,35,'#439cb5',c.cyan,4),
      pilot(199,65,50,c.white),
      path('M171 54Q174 42 186 37','none',c.white,5)
    ), -49, 16),
    fx(label(245,100,'+1',21,c.gold),'pop')
  )
}

function gobble() {
  return svg(
    path('M164 132L210 54H261L309 132Z','#84415b','#ae6175',4),
    '<ellipse cx="235" cy="54" rx="30" ry="10" fill="#321735" stroke="#ff7733" stroke-width="6"/>',
    ...sides.map(side => parts(dot(235+side*19,73,10,c.white),
      dot(235+side*16,73,5,c.ink),dot(235+side*32,84,6,c.coral))),
    box(191,89,88,42,6,c.ink,c.orange,4),
    ...Array.from({length:12}, (_,i) => box(197+i%6*13,94+Math.floor(i/6)*17,11,14,3,
      i<10 ? c.gold : c.white,'none')),
    label(235,24,'10 + 2 = 12',20,c.gold),
    path('M10 103H114','none','#945477',16),
    ...[23,49,75,101].map(x => dot(x,103,6,c.gray)),
    path('M12 77L22 50L48 53L56 74L43 94H24Z',c.purple),
    label(35,72,'3',20),
    move(parts(path('M77 69L91 46L117 57L124 80L102 95L82 88Z', c.orange,c.gold,4),
      label(101,71,'2',23)), -18,0),
    arrow(132,68,191,54),
    caption(155,104,'Bite',19,c.white),
    fx(check(294,60,13),'pop')
  )
}

function snore() {
  return svg(
    path('M24 114H295','none','#7259a6',17),
    at(46,69,parts(
      dot(-17,-13,13,c.gray), dot(17,-13,13,c.gray),
      dot(-17,-13,7,c.pink,'none'), dot(17,-13,7,c.pink,'none'),
      dot(0,3,23,c.gray), dot(-7,0,3,c.ink),dot(7,0,3,c.ink),
      dot(0,9,5,c.pink),
      path('M-27 6L-13 8M-25 16L-13 13M27 6L13 8M25 16L13 13','none',c.white,2)
    )),
    label(49,28,'Wind',18),
    arrow(79,78,121,81,c.mint),
    box(151,88,18,26,3,c.purple),
    ...sides.map(side => dot(160+side*19,60,13,c.coral)),
    dot(160,78,31,c.gold),dot(160,78,23,c.white),
    path('M160 60V78L171 86','none',c.ink,4),
    fx(path('M123 56L115 49M130 40L125 31','none',c.gold,4),'blink'),
    move(at(163,46,parts(
      path('M-31-17Q0-10 31-17Q25 0 31 17Q0 10-31 17Q-25 0-31-17Z',c.white,c.purple,4),
      path('M-18-7Q-5-2 6-6','none','#afa6f1',3)
    ),1,-13), 54,-19),
    arrow(226,38,201,52,c.cyan),
    pilot(264,73,54,c.purple),label(264,26,'Throw',18,c.cyan),
    fx(label(214,86,'−2',22,c.coral),'pop')
  )
}

function customs() {
  return svg(
    ...sides.flatMap(side => sides.map(row => {
      const x = 160+side*95, y = 72+row*34
      const match = row < 0 && side > 0
      return at(x,y,parts(
        '<ellipse rx="46" ry="28" fill="#166958" stroke="#56bf87" stroke-width="4"/>',
        match ? fx('<ellipse rx="46" ry="28" fill="none" stroke="#ffdb63" stroke-width="5"/>') :
          at(0,0,chick(side<0 ? 2 : 4,row<0),.72)
      ))
    })),
    arrow(178,63,210,45,c.gold),
    move(at(255,38,chick(4,true),.83), -95,34),
    fx(check(298,17,12),'pop'),
    caption(161,120,'Send',19,c.white)
  )
}

function nap() {
  return svg(
    box(12,36,104,74,31,c.purple,c.white,4),
    box(17,42,94,61,27,'#322762',c.ink),
    path('M31 73L28 51L47 60L63 51L66 73Z',c.orange,c.ink),
    dot(47,74,20,c.gold),
    path('M35 71Q40 78 44 71M50 71Q55 78 59 71','none',c.ink),
    dot(47,80,3,c.coral,'none'),
    path('M60 90Q56 60 72 65Q97 66 98 83Q90 101 60 90Z', '#9482fb',c.white),
    path('M71 71L81 75','none', '#d1c2ff',4),
    path('M133 79H296','none',c.gray,5),
    dot(133,79,7,c.gray),
    ...[0,1,2,3,4,5,6,7].map(i => dot(143+20*i,79,4,i<3?c.cyan:c.purple)),
    ...[193,293].map((x,i) => parts(
      fx(dot(x,79,15,c.gold,c.white,4),'pulse',i*.9),
      caption(x,113,'Mark',18)
    )),
    label(162,50,'3 s',22,c.cyan),
    label(242,50,'5 s',22,c.purple)
  )
}

function firefly(x,y,color,angle) {
  return at(x,y,parts(
    wings('#b5f4ff'),
    '<ellipse cy="10" rx="9" ry="18" fill="#ffdf61" stroke="#ff9130" stroke-width="3"/>',
    dot(0,-6,13,color),
    dot(-5,-7,3,c.ink), dot(5,-7,3,c.ink),
    path('M-3-18L-9-25M3-18L9-25','none',color,3)
  ), .82, angle)
}

function shutter() {
  return svg(
    path('M24 26Q151 125 291 121M96 98Q186 64 289 22','none',c.gray,3),
    firefly(99,56,c.purple,-33), firefly(150,103,c.pink,35),
    arrow(119,88,176,60,c.mint),
    move(parts(
      dot(223,65,51,'#18406b',c.cyan,5),
      path('M223 10V21M223 109V120M166 65H181M264 65H280','none',c.white,4),
      firefly(223,65,c.gold,29),
      fx(star(196,31,13)),fx(star(256,53,9))
    ),-104,23),
    fx(label(286,96,'+2',21,c.gold),'pop'),
    caption(51,112,'Snap',19,c.white)
  )
}

function kernels() {
  return svg(
    path('M19 55H88L77 99H31Z',c.cyan,c.white),
    path('M30 57L39 96M52 57V96M74 57L66 96','none',c.white,7),
    popcorn(33,47),popcorn(54,36),popcorn(77,48),
    label(53,119,'+1',23,c.mint),
    dot(159,61,48,'#2e3054',c.orange,5),
    ...[0,1,2,3,4,5].map(i => {
      const x=135+i%3*24, y=i<3 ? 46 : 74
      return i<4 ? parts(dot(x,y,10,c.gold,c.orange),dot(x-2,y-3,4,c.white,'none')) :
        parts(dot(x,y,10,c.ink,c.coral),path(`M${x-5} ${y-5}l10 10m0-10l-10 10`,'none',c.coral,3))
    }),
    label(159,124,'4/6',20,c.gold),
    path('M245 99Q219 75 247 51L254 67Q274 47 262 20Q305 64 281 99Z',c.coral,c.orange,3),
    path('M249 97Q242 81 266 63Q284 84 271 97Z',c.gold,'none'),
    move(popcorn(257,37),4,28),
    label(264,119,'+3 / 0',23,c.gold)
  )
}

export const art = {
  jelly: jelly(),
  flutes: flutes(),
  eclipse: eclipse(),
  circus: circus(),
  latch: latch(),
  suds: suds(),
  gobble: gobble(),
  snore: snore(),
  customs: customs(),
  nap: nap(),
  shutter: shutter(),
  kernels: kernels()
}
