// One set of fine line drawings on a 120 x 120 grid. The line stays the same thickness at every size.
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const box = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}Z`;
const LINES = {
  strength: box(24, 34, 14, 52, 5) + box(82, 34, 14, 52, 5) + 'M24 44H19Q14 44 14 49V71Q14 76 19 76H24M96 44H101Q106 44 106 49V71Q106 76 101 76H96M38 55H82M38 65H82M14 60H7M106 60H113',
  swim: 'M10 52C10 38 24 34 37 36C49 38 54 45 52 56C50 69 39 76 28 74C15 72 10 64 10 52ZM110 52C110 38 96 34 83 36C71 38 66 45 68 56C70 69 81 76 92 74C105 72 110 64 110 52ZM52 50Q60 45 68 50M14 40C26 16 94 16 106 40M16 98q11-10 22 0t22 0t22 0t22 0',
  run: 'M13 40C21 48 34 47 42 34L52 30C60 47 74 57 93 62C106 65 112 72 112 84V88Q112 95 104 95H20Q11 95 11 87C9 70 10 54 13 40ZM11 82H112M53 49L62 41M60 57L69 48M68 63L76 54M43 82C52 70 62 69 76 73',
  bike: ring(27, 78, 21) + ring(93, 78, 21) + 'M27 78L46 46H80L93 78M43 37L58 78L80 46M58 78H27M80 46L76 30H87Q92 30 92 35M35 37H51',
  stairs: 'M10 106V86H34V66H58V46H82V26H110V106ZM18 68V52L70 10M44 48V31',
  alcohol: 'M36 40L43 108H79L86 40ZM38.500 62H83.500M65 92L77 14H92M52 40A16 16 0 1 0 37.600 55.900M46 40A10 10 0 1 0 37 50',
  junk: 'M60 40C46 26 17 33 17 64C17 92 41 112 60 103C79 112 103 92 103 64C103 33 74 26 60 40ZM60 40C60 30 57 22 51 15M63 30C65 13 81 7 96 10C94 26 80 34 63 30Z',
};
const TURN = { strength: ' transform="rotate(-24 60 60)"' };
export const art = k => `<svg class="art" viewBox="0 0 120 120" aria-hidden="true"><g${TURN[k] || ''}><path d="${LINES[k]}" vector-effect="non-scaling-stroke"/></g></svg>`;
