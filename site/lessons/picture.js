export const c = {
  ink: '#111839', navy: '#23366a', blue: '#558bff', cyan: '#47e6ff', mint: '#72f4b1',
  gold: '#ffcf42', orange: '#ff9136', coral: '#ff8369', pink: '#ff8dc6', purple: '#b69bff',
  white: '#fff9e3', gray: '#a6badd'
}

// Source-authored diagrams only. No network state, player names or live answers.
export const svg = (...parts) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 144" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${parts.join('')}</svg>`

const paint = (fill, stroke, width) => `fill="${fill}" stroke="${stroke}" stroke-width="${width}"`
export const path = (d, fill = 'none', stroke = c.white, width = 3) =>
  `<path d="${d}" ${paint(fill, stroke, width)}/>`
export const dot = (x, y, r, fill = c.gold, stroke = c.ink, width = 2.5) =>
  `<circle cx="${x}" cy="${y}" r="${r}" ${paint(fill, stroke, width)}/>`
export const box = (x, y, w, h, r = 6, fill = c.blue, stroke = c.ink, width = 2.5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${paint(fill, stroke, width)}/>`
export const at = (x, y, content, scale = 1, angle = 0) =>
  `<g transform="translate(${x} ${y})${angle ? ` rotate(${angle})` : ''}${scale === 1 ? '' : ` scale(${scale})`}">${content}</g>`
export const label = (x, y, text, size = 18, color = c.white) => {
  const safe = String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return `<text x="${x}" y="${y}" dy=".34em" text-anchor="middle" font-size="${size}" fill="${color}">${safe}</text>`
}
// Secondary captions repeat the adjacent instructions. Preserve the illustration
// and critical quantities when a short screen has room only for a thumbnail.
export const caption = (...args) => `<g class="lessonCaption">${label(...args)}</g>`

// Animate a wrapper so applying motion never replaces a prop's local transform.
const motion = (content, kind, delay, vars = '') =>
  `<g class="lessonMotion lesson-${kind}" style="--beat:${delay}s;${vars}">${content}</g>`
export const move = (content, dx = 0, dy = -5, delay = 0) =>
  motion(content, 'move', delay, `--from-x:${dx}px;--from-y:${dy}px`)
export const fx = (content, kind = 'pulse', delay = 0) => motion(content, kind, delay)

export function arrow(x1, y1, x2, y2, color = c.gold, width = 4) {
  const dx = x2 - x1, dy = y2 - y1, length = Math.hypot(dx, dy)
  const head = Math.min(length * .55, width * 2.8)
  const d = `M0 0H${length - head} M${length - head} ${-head * .6}L${length} 0l${-head} ${head * .6}Z`
  return at(x1, y1, path(d, color, c.ink, width + 3) + path(d, color, color, width),
    1, Math.atan2(dy, dx) * 180 / Math.PI)
}

export const star = (x, y, r = 13, color = c.gold) => at(x, y,
  path('M-2-13Q0-17 2-13L6-6 14-5Q17-4 15-1L9 5 10 13Q10 16 7 15L0 11-7 15Q-10 16-10 13L-9 5-15-1Q-17-4-14-5L-6-6Z', color, c.ink, 2.5)
  + path('M-7-2L-3-3 0-8', 'none', c.white, 2.6), r / 16)
export const check = (x, y, r = 14) => at(x, y,
  dot(0, 0, 14, c.mint) + path('M-7 0L-2 5 7-5', 'none', c.ink, 4.5), r / 14)
export const cross = (x, y, r = 14) => at(x, y,
  dot(0, 0, 14, c.coral) + path('M-5-5L5 5M-5 5L5-5', 'none', c.ink, 4.5), r / 14)

// Like the 3D pilots, keep ears outside the helmet and match each pilot's trim.
export function pilot(x, y, size = 44, color = c.cyan) {
  const rabbit = color === c.coral
  const fur = rabbit ? '#ffe4d7' : '#ffb56a'
  const ears = rabbit
    ? path('M-16-13Q-24-31-13-28Q-8-27-7-16M16-13Q24-31 13-28Q8-27 7-16', fur, c.ink)
    : path('M-21-8L-19-24Q-18-28-15-25L-4-16M21-8L19-24Q18-28 15-25L4-16', fur, c.ink)
  return at(x, y,
    path('M-16 10L-23 15M16 10L23 6M-6 18L-10 23M6 18L12 22', 'none', c.ink, 12)
    + path('M-16 10L-23 15M16 10L23 6M-6 18L-10 23M6 18L12 22', 'none', color, 7)
    + box(-13, 4, 26, 18, 7, c.white, c.ink, 3)
    + box(-6, 12, 12, 6, 3, color, c.ink, 1.8)
    + ears + box(-23, -20, 46, 35, 17, color, c.ink, 3)
    + box(-18, -15, 36, 26, 13, fur, c.ink, 3)
    + path('M-10 6Q0-3 10 6Q0 12-10 6Z', c.white, 'none')
    + path('M-7-6v4M7-6v4M-3 2Q0 6 3 2', 'none', c.ink, 3.5)
    + path('M-14-14l5-3', 'none', c.white, 2.8), size / 58)
}
