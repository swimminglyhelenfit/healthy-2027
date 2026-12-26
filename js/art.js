// Original drawings on a 120 x 120 grid. Each part is a filled shape, or a thick line when it has a width (w).
// c: a = main colour, b = second colour, n = ink. Four styles draw from these parts.
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const box = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}Z`;

const OBJECTS = {
  strength: { turn: -24, a: 'orange', b: 'dark', parts: [{ d: box(34, 54, 52, 12, 3), c: 'n' }, { d: box(21, 32, 17, 56, 6), c: 'a' }, { d: box(82, 32, 17, 56, 6), c: 'a' }, { d: box(8, 42, 13, 36, 5), c: 'b' }, { d: box(99, 42, 13, 36, 5), c: 'b' }], lines: 'M27 40V72M88 40V72M48 57V63M56 57V63M64 57V63M72 57V63' },
  swim: { a: 'dark', b: 'orange', parts: [{ d: 'M13 48C24 14 96 14 107 48', w: 8, c: 'n' }, { d: 'M52 52H68', w: 8, c: 'n' }, { d: 'M8 54C8 38 24 34 38 36C52 38 57 46 55 58C53 72 40 80 28 78C14 76 8 68 8 54Z', c: 'a' }, { d: 'M112 54C112 38 96 34 82 36C68 38 63 46 65 58C67 72 80 80 92 78C106 76 112 68 112 54Z', c: 'a' }, { d: 'M17 55C17 46 27 43 36 45C45 47 48 51 46 58C44 66 37 70 29 69C20 67 17 63 17 55Z', c: 'b' }, { d: 'M103 55C103 46 93 43 84 45C75 47 72 51 74 58C76 66 83 70 91 69C100 67 103 63 103 55Z', c: 'b' }, { d: 'M14 100C22 90 30 90 38 100S54 110 62 100S78 90 86 100S102 110 108 100', w: 6, c: 'a' }], lines: 'M25 60L35 50M83 60L93 50' },
  run: { turn: -8, a: 'salmon', b: 'violet', parts: [{ d: 'M12 38C20 46 34 46 42 32L52 28C60 46 74 56 94 61C107 64 113 72 113 84H11C9 68 9 52 12 38Z', c: 'a' }, { d: 'M9 82H114C115 94 109 99 100 99H22C12 99 9 93 9 82Z', c: 'b' }, { d: 'M12 62C24 58 32 66 34 82H11Z', c: 'n' }], lines: 'M52 48L62 40M59 56L69 47M68 62L77 53M44 80C54 68 62 68 78 74M24 91H98' },
  bike: { a: 'dark', b: 'orange', parts: [{ d: ring(27, 78, 21), w: 7, c: 'a', open: 1 }, { d: ring(93, 78, 21), w: 7, c: 'a', open: 1 }, { d: 'M27 78L46 46H80L93 78M43 38L58 78L80 46M58 78H27M80 46L76 30', w: 7, c: 'b', open: 1 }, { d: 'M34 36H52M72 30H86C92 30 92 38 86 38', w: 7, c: 'n', open: 1 }, { d: ring(58, 78, 7), c: 'n' }], lines: '' },
  stairs: { a: 'violet', b: 'orange', parts: [{ d: 'M8 108V86H33V66H58V46H83V26H112V108Z', c: 'a' }, { d: 'M8 78H33V88H8ZM33 58H58V68H33ZM58 38H83V48H58ZM83 18H112V28H83Z', c: 'b' }, { d: 'M15 66V48L66 8M40 48V29', w: 6, c: 'n', open: 1 }], lines: 'M18 98H102M43 82H102M68 62H102' },
  alcohol: { a: 'rose', b: 'orange', parts: [{ d: 'M68 60L80 10H96', w: 7, c: 'n', open: 1 }, { d: 'M32 34H92L84 110H40Z', c: 'a' }, { d: 'M37 54H87L82 104H42Z', c: 'b' }, { d: ring(36, 32, 19), c: 'b' }, { d: ring(36, 32, 13), c: 'p' }], lines: 'M54 68L66 64L70 76L58 80ZM64 88L74 85L76 95L66 97Z', ink: 'M36 21V43M25 32H47M28 24L44 40M44 24L28 40' },
  junk: { a: 'salmon', b: 'mid', parts: [{ d: 'M60 40C60 28 56 20 50 13', w: 7, c: 'n', open: 1 }, { d: 'M60 38C44 24 15 32 15 64C15 93 40 114 60 104C80 114 105 93 105 64C105 32 76 24 60 38Z', c: 'a' }, { d: 'M63 29C65 11 82 5 98 9C96 25 80 34 63 29Z', c: 'b' }], lines: 'M27 62C27 52 32 45 40 43M72 25C79 21 85 17 91 13' },
};
const PEOPLE = {
  strength: [{ d: 'M8 18H112', w: 5, c: 'b' }, { d: 'M20 5V31M100 5V31', w: 10, c: 'b' }, { d: ring(60, 35, 10), c: 'n' }, { d: 'M60 58V80M60 56L41 45L38 20M60 56L79 45L82 20M60 80L42 92V110M60 80L78 92V110', w: 12, c: 'n' }],
  swim: [{ d: 'M8 88q13-13 26 0t26 0t26 0t26 0M8 106q13-13 26 0t26 0t26 0t26 0', w: 7, c: 'b' }, { d: ring(88, 54, 11), c: 'n' }, { d: 'M70 62L22 72M70 62L60 34L88 26', w: 12, c: 'n' }],
  run: [{ d: 'M12 112H108M6 34H30M2 50H22', w: 6, c: 'b' }, { d: ring(76, 17, 11), c: 'n' }, { d: 'M68 38L56 66M68 40L84 54L100 46M68 40L48 42L38 58M56 66L78 76L74 100M56 66L46 88L20 86', w: 12, c: 'n' }],
  bike: [{ d: ring(26, 88, 20) + ring(96, 88, 20) + 'M26 88L46 66H84L96 88M46 66L58 92L84 66M84 66L88 54H98', w: 5, c: 'b' }, { d: ring(80, 17, 11), c: 'n' }, { d: 'M68 36L42 54M68 38L76 54L92 54M42 54L68 66L60 92', w: 12, c: 'n' }],
  stairs: [{ d: 'M4 114V98H38V82H72V66H116V114Z', c: 'b' }, { d: ring(66, 13, 11), c: 'n' }, { d: 'M58 32L50 54M58 34L76 44L88 36M58 34L40 38L34 52M50 54L78 46L80 60M50 54L56 76', w: 12, c: 'n' }],
};
const SHAPES = {
  strength: ['orange', 'M8 24H50A10 10 0 0 0 70 24H112V96H70A10 10 0 0 0 50 96H8Z', 'M15 31H105V89H15Z', .68, 60, 60],
  swim: ['mid', 'M60 16C94 16 118 34 118 60S94 104 60 104S2 86 2 60S26 16 60 16Z', 'M60 23C89 23 111 38 111 60S89 97 60 97S9 82 9 60S31 23 60 23Z', .7, 60, 58],
  run: ['salmon', '', ring(60, 60, 42), .64, 60, 60],
  bike: ['violet', ring(60, 60, 54), ring(60, 60, 47), .72, 60, 53],
  stairs: ['rose', 'M60 5C65 5 68 8 71 13L115 94C120 104 115 111 105 111H15C5 111 0 104 5 94L49 13C52 8 55 5 60 5Z', 'M60 17L105 98C107 102 105 104 102 104H18C15 104 13 102 15 98Z', .52, 60, 72],
  alcohol: ['orange', 'M60 2L77 36L115 42L88 69L94 107L60 90L26 107L32 69L5 42L43 36Z', 'M60 17L72 42L100 46L80 66L84 94L60 81L36 94L40 66L20 46L48 42Z', .46, 61, 61],
  junk: ['salmon', box(10, 10, 100, 100, 10), box(17, 17, 86, 86, 6), .68, 60, 60],
};
export function burst(n, r1, r2, c = 60) { let d = ''; for (let i = 0; i < n * 2; i++) { const t = i / n * Math.PI, r = i % 2 ? r2 : r1; d += `${i ? 'L' : 'M'}${(c + r * Math.sin(t)).toFixed(1)} ${(c - r * Math.cos(t)).toFixed(1)}`; } return d + 'Z'; }
SHAPES.run[1] = burst(18, 58, 49);

const wrap = body => `<svg class="art" viewBox="0 0 120 120" aria-hidden="true">${body}</svg>`;
const path = (d, fill, stroke, w) => `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
const turned = (o, s) => (o.turn ? `<g transform="rotate(${o.turn} 60 60)">${s}</g>` : s);
const draw = (parts, col) => parts.map(p => (p.w ? path(p.d, 'none', col(p.c), p.w) : path(p.d, col(p.c)))).join('');
const specks = Array.from({ length: 34 }, (_, i) => { const t = i * 2.4, r = 7 * Math.sqrt(i + 1); return `<circle cx="${(60 + r * Math.cos(t)).toFixed(1)}" cy="${(62 + r * Math.sin(t) * .8).toFixed(1)}" r="${[.7, 1.2, .5, .9][i % 4]}"/>`; }).join('');

const cutout = k => {
  const o = OBJECTS[k], col = c => (c === 'p' ? '#fff' : `var(--${c === 'n' ? 'ink' : o[c]})`);
  const edge = o.parts.map(p => path(p.d, p.w ? 'none' : '#fff', '#fff', (p.w || 0) + 13)).join('');
  return wrap(`<g transform="translate(7 7) scale(.883)">${turned(o, `<g opacity=".22" transform="translate(2 4)" style="filter:brightness(0)">${edge}</g>${edge}${draw(o.parts, col)}${o.lines ? path(o.lines, 'none', '#fff', 2.8) : ''}${o.ink ? path(o.ink, 'none', 'var(--orange)', 2.8) : ''}`)}</g>`);
};
const line = k => {
  const o = OBJECTS[k];
  return wrap(`<g transform="translate(4 4) scale(.933)">${turned(o, o.parts.map(p => (p.w ? path(p.d, 'none', 'var(--ink)', p.w + 1) + path(p.d, 'none', '#fff', p.w - 4) : path(p.d, p.c === 'b' ? 'var(--k,var(--rose))' : '#fff', 'var(--ink)', 3.2))).join('') + path(o.lines + (o.ink || ''), 'none', 'var(--ink)', 2.4))}</g>`);
};
const stamp = k => {
  const o = OBJECTS[k], [c, outer, inner, s, x, y] = SHAPES[k];
  const paper = `var(--${c})`, col = q => (q === 'p' || q === 'b' ? paper : 'var(--ink)');
  const mark = o.parts.map(p => (p.w ? path(p.d, 'none', 'var(--ink)', p.w) : path(p.d, col(p.c), 'var(--ink)', 5))).join('') + path(o.lines, 'none', paper, 4) + (o.ink ? path(o.ink, 'none', 'var(--ink)', 3) : '');
  return wrap(`<g transform="rotate(-5 60 60) translate(3 3) scale(.95)">${path(outer, '#fff', '#fff', 5)}${path(outer, paper)}${path(inner, 'none', 'var(--ink)', 2)}<g transform="translate(${x} ${y}) scale(${s}) translate(-60 -60)">${turned(o, mark)}</g><g fill="#fff" opacity=".75">${specks}</g></g>`);
};
const people = k => {
  if (PEOPLE[k]) return wrap(`<g transform="translate(3 3) scale(.95)">${draw(PEOPLE[k], c => (c === 'n' ? 'var(--ink)' : 'var(--acc,var(--k,var(--orange)))'))}</g>`);
  const o = OBJECTS[k]; // the two habits have no person, so they become flat paper shapes
  return wrap(`<g transform="translate(4 4) scale(.933)">${draw(o.parts, c => (c === 'p' ? '#fff' : c === 'b' ? 'var(--acc,var(--k,var(--orange)))' : 'var(--ink)'))}</g>`);
};
export const STYLES = { cutout: ['Cut-outs', 'Colourful paper pieces with a snipped white edge', cutout], stamp: ['Stamps', 'Worn stickers and tickets, closest to your inspiration', stamp], line: ['Pen lines', 'Fine ink drawings with a touch of colour', line], people: ['Movers', 'Bold paper people doing each activity', people] };
export const KINDS = ['strength', 'swim', 'run', 'bike', 'stairs', 'alcohol', 'junk'];
export const art = (k, style) => (STYLES[style] || STYLES.cutout)[2](k);
// Round sticker with a zigzag edge and an inner ring, used behind the streak numbers.
export const sticker = c => `<svg class="burst" viewBox="0 0 120 120" aria-hidden="true">${path(burst(24, 58, 53), `var(--${c})`)}${path(ring(60, 60, 47), 'none', 'var(--ink)', 1.2)}<g fill="#fff" opacity=".6">${specks}</g></svg>`;
// A slightly uneven outline, so prints look hand cut.
export const torn = (seed, n = 12, amount = 1.1) => { let x = seed; const j = () => { x = (x * 16807) % 2147483647; return (x / 2147483647) * amount; }; const p = []; for (let i = 0; i < n; i++) p.push([i * 100 / n, j()]); for (let i = 0; i < n; i++) p.push([100 - j(), i * 100 / n]); for (let i = n; i > 0; i--) p.push([i * 100 / n, 100 - j()]); for (let i = n; i > 0; i--) p.push([j(), i * 100 / n]); return `polygon(${p.map(([a, b]) => `${a.toFixed(1)}% ${b.toFixed(1)}%`).join()})`; };
