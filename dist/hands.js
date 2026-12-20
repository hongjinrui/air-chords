// Schematic palm drawings used in the viewfinder, calibration and lessons.
// Hand is shown palm-forward, as the user sees it in the mirrored preview.
export function hand(pose = 5, flip = false, accent = 'currentColor') {
  const fingers = Array.isArray(pose)
    ? pose
    : pose === 6
      ? [1, 0, 0, 0, 1]
      : [pose === 5, pose >= 1, pose >= 2, pose >= 3, pose >= 4];
  const [thumb, ...long] = fingers;
  const tips = [
    [33, 19],
    [48, 8],
    [64, 13],
    [80, 27],
  ];
  let digits = '',
    bones = '';
  for (let i = 0; i < 4; i++) {
    const bx = 37 + i * 13,
      by = 58 + [0, -4, -2, 3][i],
      tx = long[i] ? tips[i][0] : bx - 1,
      ty = long[i] ? tips[i][1] : by + 13;
    const mid = long[i] ? [(tx + bx) / 2, (ty + by) / 2] : [bx, by - 8];
    const d = `M${bx} ${by + 2}L${mid.join(' ')} ${tx} ${ty}`;
    digits += `<path d="${d}" stroke-width="14" stroke="${accent}"/><path d="${d}" stroke-width="11" stroke="#222426"/>`;
    bones += `<path d="M57 98L${bx} ${by} ${mid.join(' ')} ${tx} ${ty}"/>`;
    for (const [x, y, r] of [
      [bx, by, 2],
      [...mid, 1.8],
      [tx, ty, 3],
    ])
      bones += `<circle cx="${x}" cy="${y}" r="${r}" fill="${accent}"/>`;
  }
  const td = thumb ? 'M34 81L21 69 9 54' : 'M32 80L44 69 61 67';
  return `<g transform="${flip ? 'translate(100 0) scale(-1 1)' : ''}" color="${accent}" stroke-linecap="round" stroke-linejoin="round" fill="none">
  <path d="M40 105L35 92Q26 84 30 59L80 57Q86 82 74 93L73 105" fill="#222426" stroke="currentColor" stroke-width="1.6"/>
  ${digits}<path d="${td}" stroke="currentColor" stroke-width="16"/><path d="${td}" stroke="#222426" stroke-width="13"/>
  <g stroke="currentColor" stroke-width="1.2" opacity=".84">${bones}<path d="M57 98L34 81M37 58 50 54 63 56 76 61${td}"/><circle cx="57" cy="98" r="3" fill="currentColor"/><circle cx="${thumb ? 9 : 61}" cy="${thumb ? 54 : 67}" r="3" fill="currentColor"/></g></g>`;
}
export const handIcon = (pose, flip = false, accent = 'currentColor') =>
  `<svg viewBox="0 0 100 111" aria-hidden="true">${hand(pose, flip, accent)}</svg>`;
export function poster(swap = false, pose = 1) {
  const side = swap ? 228 : 42,
    play = swap ? 42 : 228;
  return `<svg viewBox="0 0 360 148" aria-hidden="true">
  <defs><radialGradient id="spot"><stop stop-color="#ffbc681a"/><stop offset="1" stop-color="#ffbc6800"/></radialGradient></defs>
  <ellipse fill="url(#spot)" cx="${side + 45}" cy="72" rx="102" ry="85"/>
  <g stroke="#77797a" fill="none" stroke-width="1.5" stroke-linecap="round"><path d="M14 28V14H28m304 0h14v14M14 120v14h14m304 0h14v-14" opacity=".72"/><path d="M180 20V128" stroke-dasharray="3 6" opacity=".4"/></g>
  <g transform="translate(${side} 19) scale(.86)">${hand(pose, !swap, '#ffc06c')}</g>
  <g transform="translate(${play} 16) scale(.86)">${hand(5, swap, '#84dfc3')}</g>
  <path d="M${swap ? 28 : 324} 41v42m-5-5 5 5 5-5" stroke="#84dfc3" fill="none" stroke-width="2"/>
  <g font-size="12" text-anchor="middle" font-weight="500"><text x="${side + 43}" y="131" fill="#ffd192">${swap ? '右' : '左'}手选音</text><text x="${play + 43}" y="131" fill="#9de2ca">${swap ? '左' : '右'}手扫弦</text></g>
 </svg>`;
}
