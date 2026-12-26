// Original block-print drawings. a = main ink, b = carved lines.
const svg = (box, body, a, b) => `<svg class="art" viewBox="${box}" aria-hidden="true" style="--a:var(--${a});--b:var(--${b})">${body}</svg>`;
const mirror = s => s + `<g transform="matrix(-1 0 0 1 200 0)">${s}</g>`;
const line = (d, w = 4) => `<path d="${d}" fill="none" stroke="var(--b)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ink = (d, w = 9) => `<path d="${d}" fill="none" stroke="var(--a)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = d => `<path d="${d}" fill="var(--a)"/>`;
const dot = (x, y, r = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--b)"/>`;

const daisy = (x, y, r) => `<g transform="translate(${x} ${y})">${Array.from({ length: 10 }, (_, i) => `<g transform="rotate(${i * 36})"><path d="M0 -8C-13 -${r * .55} -9 -${r} 0 -${r}C9 -${r} 13 -${r * .55} 0 -8Z" fill="var(--a)"/><path d="M0 -${r * .42}V-${r * .74}" stroke="var(--b)" stroke-width="2.4" stroke-linecap="round"/></g>`).join('')}<circle r="9" fill="var(--b)"/><circle r="4" fill="var(--a)"/></g>`;

const crab = mirror(ink('M62 88C44 86 34 92 24 106M62 98C46 100 38 108 32 122M68 107C56 112 50 120 48 134', 8) + ink('M66 74C50 72 42 64 40 52', 11)
  + fill('M42 58C20 56 10 38 20 12C24 22 30 26 38 27C40 18 46 10 56 6C68 26 64 52 42 58Z') + line('M38 28C39 34 38 38 35 42', 3) + line('M26 36C28 42 32 46 37 48', 3) + ink('M88 56V40', 6) + `<circle cx="88" cy="36" r="7" fill="var(--a)"/>` + dot(88, 35, 3))
  + fill('M100 52C138 52 152 70 146 90C140 112 120 120 100 120C80 120 60 112 54 90C48 70 62 52 100 52Z')
  + line('M66 74C76 62 90 61 100 61C110 61 124 62 134 74') + line('M84 104C94 110 106 110 116 104') + [[78, 82], [92, 76], [108, 76], [122, 82], [86, 92], [100, 88], [114, 92]].map(([x, y]) => dot(x, y)).join('');

const fish = fill('M14 74C40 34 104 24 146 66L186 38C180 62 180 86 188 110L146 84C104 124 44 114 14 74Z') + fill('M74 42C84 22 104 16 122 20C114 30 114 38 118 48Z') + fill('M84 108C90 122 102 128 116 126C110 118 110 112 112 104Z')
  + line('M52 48C62 64 62 86 52 102') + dot(36, 68, 6) + `<circle cx="36" cy="68" r="2.6" fill="var(--a)"/>`
  + [[72, 58], [72, 76], [72, 94], [90, 50], [90, 67], [90, 85], [90, 102], [108, 58], [108, 76], [108, 94], [125, 67], [125, 84]].map(([x, y]) => line(`M${x} ${y - 7}C${x + 9} ${y - 5} ${x + 9} ${y + 5} ${x} ${y + 7}`, 3)).join('') + line('M156 68L174 56M158 76H176M156 82L174 94', 3);

const goose = fill('M14 60C20 50 32 48 40 54C58 68 78 66 96 66C124 64 150 74 188 92C160 100 122 108 92 98C66 92 52 82 36 70C30 66 26 64 14 60Z')
  + fill('M84 72C82 44 96 18 130 4C130 14 134 20 142 24C134 28 134 34 138 40C128 44 128 52 130 58C122 62 118 70 118 78Z') + fill('M92 90C90 108 98 126 118 136C118 126 122 120 130 116C124 112 124 104 128 96Z')
  + line('M97 66C98 48 106 32 120 20M107 68C108 54 114 44 124 36M114 72C116 64 119 58 124 53', 3) + line('M146 84L170 91M138 92L160 95', 3) + dot(30, 56, 2.6) + line('M102 98C102 108 106 118 112 124', 3);

const bike = daisy(48, 92, 42) + daisy(152, 92, 42) + ink('M48 92L78 48H132L152 92M78 48L98 92L132 48M98 92H48', 6) + ink('M72 36H88M78 48L76 36M132 48L128 30C136 26 142 26 146 30', 6) + `<circle cx="98" cy="92" r="9" fill="var(--a)"/>` + dot(98, 92, 3.5);

const frog = fill('M10 138V120H62V102H114V84H166V66H194V138Z') + line('M20 129H184M72 111H184M124 93H184M174 75H184', 3)
  + ink('M62 64C44 60 40 76 56 80C44 86 36 90 26 104M26 104L14 102M26 104L20 112', 9) + ink('M98 58C108 66 118 66 130 72M130 72L142 68M130 72L140 78', 8)
  + fill('M52 66C54 46 76 30 104 20C112 8 124 10 126 20C140 22 146 32 142 42C134 54 116 54 106 62C90 76 60 86 52 66Z') + dot(118, 19, 4.5) + `<circle cx="119" cy="19" r="2" fill="var(--a)"/>` + line('M138 40C130 42 124 41 118 37', 3) + line('M66 66C74 54 86 46 98 42', 3) + dot(80, 68, 2.6) + dot(92, 60, 2.6);

const lemon = `<circle cx="70" cy="70" r="60" fill="var(--a)"/><circle cx="70" cy="70" r="50" fill="var(--b)"/>` + Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 70 70)" d="M70 64L55 31C62 24 78 24 85 31Z" fill="var(--a)" stroke="var(--a)" stroke-width="4" stroke-linejoin="round"/>`).join('') + Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 70 70)" d="M70 46V36" stroke="var(--b)" stroke-width="3" stroke-linecap="round"/>`).join('');

const pear = fill('M70 26C84 26 88 42 92 56C98 72 116 80 114 104C112 126 92 134 70 134C48 134 28 126 26 104C24 80 42 72 48 56C52 42 56 26 70 26Z') + ink('M70 28C70 18 72 12 78 6', 6) + fill('M76 22C84 8 104 6 118 12C110 26 92 32 76 22Z') + line('M84 20C92 16 100 14 108 14', 2.5) + line('M70 52V120M70 74C60 72 54 78 50 86M70 74C80 72 86 78 90 86M70 94C58 92 50 98 46 106M70 94C82 92 90 98 94 106', 4);

export const art = {
  strength: (a = 'orange', b = 'white') => svg('0 0 200 140', crab, a, b), swim: (a = 'mid', b = 'white') => svg('0 10 200 130', fish, a, b),
  run: (a = 'salmon', b = 'white') => svg('0 0 200 140', goose, a, b), bike: (a = 'violet', b = 'white') => svg('0 10 200 130', bike, a, b),
  stairs: (a = 'dark', b = 'white') => svg('0 0 200 140', frog, a, b), alcohol: (a = 'orange', b = 'white') => svg('0 0 140 140', lemon, a, b), junk: (a = 'salmon', b = 'white') => svg('0 0 140 140', pear, a, b),
};
// A round badge with scalloped edges.
export const badge = colour => { const n = 14, r = 80, k = 2 * r * Math.sin(Math.PI / n) / 2; let d = ''; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, p = `${(100 + r * Math.sin(t)).toFixed(1)} ${(100 - r * Math.cos(t)).toFixed(1)}`; d += i ? `A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${p}` : `M${p}`; } return `<svg class="scallop" viewBox="0 0 200 200" aria-hidden="true"><path d="${d}Z" fill="var(--${colour})"/></svg>`; };
