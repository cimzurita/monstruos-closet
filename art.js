// Monstruos del Clóset: dibujos propios de cada carta (SVG, viewBox 0 0 100 100).
// Estilo: tinta temblorosa, colores apagados, espirales, costuras y ojos huecos.
(function (root) {
'use strict';
const COL = { 10: '#5b4a7a', 9: '#3f5573', 8: '#5d7348', 7: '#a8552e', 6: '#7a5a3c', 5: '#6d4a6e', 4: '#7d848c', 3: '#b07a2a', 2: '#8f3a4a', 1: '#62666f', 0: '#c29a2e' };
const INK = '#1b1612';
const f = n => Math.round(n * 10) / 10;
// espiral desde el centro hacia afuera
function spiral(cx, cy, r, turns = 2.5, dir = 1, a0 = 0) {
  let d = '';
  for (let k = 0; k <= 48; k++) {
    const t = k / 48, a = a0 + dir * t * turns * Math.PI * 2, rr = r * t;
    d += (k ? ' L' : 'M') + f(cx + Math.cos(a) * rr) + ' ' + f(cy + Math.sin(a) * rr);
  }
  return d;
}
// contorno peludo o de picos
function fur(cx, cy, rx, ry, n, s) {
  let d = '';
  for (let k = 0; k < n * 2; k++) {
    const a = k * Math.PI / n - Math.PI / 2, j = 1 + 0.06 * Math.sin(k * 2.7);
    const m = (k % 2 ? 1 - s : 1) * j;
    d += (k ? ' L' : 'M') + f(cx + Math.cos(a) * rx * m) + ' ' + f(cy + Math.sin(a) * ry * m);
  }
  return d + ' Z';
}
// ojo hueco con un puntito de luz
const hole = (x, y, rx, ry = rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/><circle cx="${f(x + rx * .3)}" cy="${f(y - ry * .3)}" r="${f(Math.max(.9, rx * .28))}" fill="#f4ecd6" stroke="none"/>`;
// ojo claro con pupila diminuta
const pale = (x, y, rx, ry, fill = '#efe6c8') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/><circle cx="${x}" cy="${y}" r="1.3" fill="${INK}" stroke="none"/>`;
// costuras sobre una línea
const stitches = (pts, len = 3, extra = 'stroke-width="1.6"') => pts.map(([x, y]) => `<path d="M${x} ${y - len} V${y + len}" fill="none" ${extra}/>`).join('');
const crown = (fill = '#c29a2e') => `<path d="M-13 8 L-15 -8 L-8 0 L-3 -12 L2 -1 L8 -10 L9 2 L14 -5 L13 8 Z" fill="${fill}"/><circle cx="-3" cy="-12" r="1.6" fill="#8f3a4a"/>`;
const sock = (fill, stripe, face) => `<path d="M0 0 H11 V17 Q11 22 16 22 H22 Q27 22 27 27 Q27 32 22 32 H6 Q0 32 0 24 Z" fill="${fill}"/>
  <path d="M0.5 5 H10.5 M0.5 10.5 H10.5" stroke="${stripe}" stroke-width="3" fill="none"/>
  ${face ? `<circle cx="6" cy="22" r="2.2" fill="${INK}"/><circle cx="6.6" cy="21.4" r=".7" fill="#efe6c8" stroke="none"/><path d="M12 27 h8" fill="none" stroke-width="1.6"/>${stitches([[13.5, 27], [16.5, 27], [19.5, 27]], 1.6, 'stroke-width="1.1"')}` : ''}`;

const ART = {
  // 10 · Rey Sombra: figura larga y flaca con corona chueca
  10: `<circle cx="74" cy="22" r="11" fill="#e8ddb5"/><path d="${spiral(74, 22, 6, 1.6)}" fill="none" stroke-width="1.2" opacity=".5"/>
    <path d="M44 56 C34 60 24 56 15 44 M15 44 l-5 -3 M15 44 l-6 2 M15 44 l-2 -6" fill="none"/>
    <path d="M56 56 C66 60 76 56 85 44 M85 44 l5 -3 M85 44 l6 2 M85 44 l2 -6" fill="none"/>
    <path d="M42 50 C40 66 34 80 26 96 L34 91 L41 97 L50 91 L59 97 L66 91 L74 96 C66 80 60 66 58 50 Z" fill="#2a2333"/>
    <path d="M36 38 C34 24 42 20 50 20 C58 20 66 24 64 38 C63 50 56 56 50 56 C44 56 37 50 36 38 Z" fill="#2a2333"/>
    <g transform="translate(50 15) rotate(-9)">${crown()}</g>
    ${pale(43, 36, 4.5, 5.5)}${pale(57, 36, 4.5, 5.5)}
    <path d="M40 46 Q50 53 60 46" fill="none" stroke="#efe6c8" stroke-width="1.8"/>
    ${stitches([[43, 48], [47, 49.6], [51, 50], [55, 49.4], [58, 47.8]], 2, 'stroke="#efe6c8" stroke-width="1.2"')}`,
  // 9 · Coco Usurpador: costal peludo que se roba la corona
  9: `<path d="${fur(50, 58, 36, 34, 22, .18)}" fill="#3f4a5c"/>
    <path d="M33 40 Q50 30 67 40 Q72 56 62 70 Q50 76 38 70 Q28 56 33 40 Z" fill="#b9a77f"/>
    <path d="M50 33 V74" fill="none" stroke-dasharray="3 3" stroke-width="1.4"/>
    ${hole(41, 49, 5.5, 6)}
    <circle cx="60" cy="49" r="5" fill="#6b3a3a"/><circle cx="58.5" cy="48" r="1" fill="${INK}"/><circle cx="61.5" cy="50" r="1" fill="${INK}"/>
    <path d="M38 62 L41 67 L44 62 L47 67 L50 62 L53 67 L56 62 L59 67 L62 62" fill="#efe6c8"/>
    <g transform="translate(76 22) rotate(24) scale(.8)">${crown()}</g>
    <path d="M70 34 Q76 30 74 26" fill="none"/>
    <path d="M24 86 l-4 6 M30 90 l-2 6 M70 90 l2 6 M76 86 l4 6" fill="none"/>`,
  // 8 · Duende Cambiazo: orejas largas, nariz ganchuda y dos cartas que cambian de mano
  8: `<path d="M34 46 L8 34 L30 56 Z M66 46 L92 34 L70 56 Z" fill="#7d8c5a"/>
    <path d="M32 44 Q30 70 50 80 Q70 70 68 44 Q60 34 50 34 Q40 34 32 44 Z" fill="#7d8c5a"/>
    <path d="M30 40 Q36 32 50 32 Q60 32 70 40 Q60 26 58 10 Q66 8 70 4 Q54 2 48 14 Q44 26 30 40 Z" fill="#4a3b52"/>
    <path d="M40 22 l6 2 M43 18 l4 4" fill="none" stroke-width="1.4"/>
    <ellipse cx="41" cy="50" rx="6" ry="4.5" fill="#e6d28a"/><path d="M41 46 V54" stroke-width="2.4" fill="none"/>
    <ellipse cx="59" cy="50" rx="6" ry="4.5" fill="#e6d28a"/><path d="M59 46 V54" stroke-width="2.4" fill="none"/>
    <path d="M50 52 Q58 60 54 66 Q50 64 48 60" fill="#6c7a4c"/>
    <path d="M40 70 Q50 74 60 68" fill="none"/><path d="M52 71 l1.5 4 l2 -4.6" fill="#efe6c8"/>
    <g transform="translate(14 74) rotate(-14)"><rect width="12" height="16" rx="2" fill="#e6dcc0"/><path d="${spiral(6, 8, 4, 1.4)}" fill="none" stroke-width="1"/></g>
    <g transform="translate(76 72) rotate(12)"><rect width="12" height="16" rx="2" fill="#e6dcc0"/><path d="${spiral(6, 8, 4, 1.4, -1)}" fill="none" stroke-width="1"/></g>
    <path d="M30 86 Q50 96 72 88 M68 85 l4 3 l-4 3" fill="none" stroke-width="1.8"/>`,
  // 7 · Remolino de Calcetines: espiral con calcetines a rayas volando
  7: `<path d="${spiral(50, 52, 30, 2.6)}" fill="none" stroke-width="2.6"/>
    <path d="${spiral(50, 52, 22, 2.2, 1, 2)}" fill="none" stroke-width="1.2" opacity=".55"/>
    <g transform="translate(16 10) rotate(-20)">${sock('#d8cfb5', '#a8552e', true)}</g>
    <g transform="translate(66 46) rotate(40) scale(.85)">${sock('#a8552e', '#2a2333')}</g>
    <g transform="translate(22 66) rotate(-70) scale(.8)">${sock('#7d848c', '#d8cfb5')}</g>
    <path d="M78 22 q6 -2 8 4 M84 34 q5 0 6 5 M10 56 q-4 4 -2 9" fill="none" stroke-width="1.6"/>`,
  // 6 · Topo del Sótano: sale del hoyo con un anteojo de espiral
  6: `<path d="M8 92 Q20 70 50 70 Q80 70 92 92 Z" fill="#6a5038"/>
    <ellipse cx="50" cy="80" rx="22" ry="7" fill="${INK}"/>
    <path d="M30 80 Q28 40 50 30 Q72 40 70 80 Z" fill="#4b4038"/>
    <circle cx="42" cy="50" r="8" fill="#c9c0a6"/><path d="${spiral(42, 50, 6.5, 2.3)}" fill="none" stroke-width="1.2"/>
    <path d="M50 50 h4 M34 47 l-6 -3" fill="none" stroke-width="1.8"/>
    <path d="M58 48 q4 -3 7 0" fill="none"/>
    <ellipse cx="51" cy="62" rx="7" ry="5" fill="#b98a7a"/><circle cx="49" cy="61" r="1" fill="${INK}"/><circle cx="53" cy="61" r="1" fill="${INK}"/>
    <path d="M46 69 Q51 72 56 69" fill="none"/>
    <path d="M24 78 q-4 -8 4 -12 q8 2 8 10 Z" fill="#c7b48d"/><path d="M24 78 l-4 4 M28 79 l-2 5 M32 79 l0 5" fill="none" stroke-width="1.6"/>
    <path d="M76 78 q4 -8 -4 -12 q-8 2 -8 10 Z" fill="#c7b48d"/><path d="M76 78 l4 4 M72 79 l2 5 M68 79 l0 5" fill="none" stroke-width="1.6"/>`,
  // 5 · Bruja del Clóset: sombrero doblado, nariz larga y un hechizo en espiral
  5: `<path d="M38 42 Q34 66 50 82 Q66 66 62 42 Z" fill="#8a9a7a"/>
    <path d="M38 44 Q30 60 32 74 M62 44 Q70 60 68 74 M41 44 Q36 58 38 70 M59 44 Q64 58 62 70" fill="none" stroke-width="1.5"/>
    <ellipse cx="50" cy="41" rx="31" ry="5.5" fill="#2f2838"/>
    <path d="M31 40 L45 12 Q48 4 56 8 Q62 10 66 4 Q66 14 58 16 L69 40 Z" fill="#2f2838"/>
    <path d="M36 34 L64 34" stroke="#6d4a6e" stroke-width="3.4" fill="none"/>
    ${hole(43, 51, 3.4, 2.4)}${hole(57, 51, 3.4, 2.4)}
    <path d="M50 52 L62 64 L52 62" fill="#7b8a6b"/>
    <path d="M43 70 Q50 73 57 69" fill="none"/><path d="M47 71 l1 3.4 l1.6 -3.2" fill="#efe6c8"/>
    <path d="M18 92 Q14 80 22 74 M22 74 l-2 -5 M22 74 l3 -4 M22 74 l5 -2" fill="none"/>
    <path d="${spiral(24, 62, 8, 1.8, -1)}" fill="none" stroke="#6d4a6e" stroke-width="2"/>
    <path d="M14 52 l2 2 M32 52 l-1 3 M86 70 l-3 2 M84 58 l3 1" fill="none" stroke-width="1.6"/>`,
  // 4 · Fantasma Sábana: sábana rota con un parche cosido
  4: `<path d="M26 92 C24 60 26 20 50 16 C74 20 76 60 74 92 L67 85 L62 94 L56 86 L50 95 L44 86 L38 94 L33 85 Z" fill="#e8e2d0"/>
    <path d="M36 60 Q38 76 34 86 M62 58 Q60 74 66 84" fill="none" stroke-width="1.4" opacity=".6"/>
    <rect x="58" y="62" width="11" height="10" fill="#b9b2a0" transform="rotate(8 63 67)"/>
    <path d="M38 40 Q42 32 47 40 Q46 50 42 50 Q37 48 38 40 Z" fill="${INK}"/><circle cx="44" cy="40" r="1.2" fill="#f4ecd6" stroke="none"/>
    <path d="M53 40 Q58 32 62 40 Q63 48 58 50 Q53 50 53 40 Z" fill="${INK}"/><circle cx="59" cy="40" r="1.2" fill="#f4ecd6" stroke="none"/>
    <ellipse cx="50" cy="58" rx="4" ry="6" fill="${INK}"/>
    <path d="M18 40 q-4 6 0 12 M82 40 q4 6 0 12" fill="none" stroke-width="1.6" opacity=".7"/>`,
  // 3 · Bigotes Peleonero: gato flaco con bigote enroscado y la pata vendada
  3: `<path d="M24 34 L28 8 L42 26 Q50 24 58 26 L72 8 L76 34 Q82 56 70 70 Q50 82 30 70 Q18 56 24 34 Z" fill="#6b5a4a"/>
    <path d="M66 16 l3 4 l-4 2" fill="#2a2333"/>
    <ellipse cx="39" cy="44" rx="7" ry="5" fill="#d8b84a"/><path d="M39 40 V48" stroke-width="2.6" fill="none"/>
    <ellipse cx="61" cy="44" rx="7" ry="5" fill="#d8b84a"/><path d="M61 40 V48" stroke-width="2.6" fill="none"/>
    <path d="M30 36 l18 6 M70 36 l-18 6" fill="none" stroke-width="2.4"/>
    <path d="M64 52 L68 38" fill="none" stroke-width="1.4"/>${stitches([[65, 47], [67, 41.5]], 1.6, 'stroke-width="1.1"')}
    <path d="M47 54 L53 54 L50 58 Z" fill="#8f3a4a"/>
    <path d="M50 58 Q44 62 36 60 ${spiral(30, 58, 6, 1.5, 1, 0).replace(/^M/, 'L')}" fill="none" stroke-width="2.6"/>
    <path d="M50 58 Q56 62 64 60 ${spiral(70, 58, 6, 1.5, -1, Math.PI).replace(/^M/, 'L')}" fill="none" stroke-width="2.6"/>
    <path d="M42 68 L45 64 L48 68 L52 64 L55 68 L58 64" fill="none"/>
    <path d="M78 88 Q76 72 84 66 Q92 66 92 74 Q92 82 84 84 Z" fill="#6b5a4a"/>
    <path d="M80 76 l10 -2 M80 80 l11 -1" fill="none" stroke="#e6dcc0" stroke-width="2.4"/>`,
  // 2 · Ojo Curioso: un ojo enorme sobre patas de alambre
  2: `<path d="M38 74 L30 92 l-5 1 M50 76 L50 94 l-4 1 M62 74 L70 92 l5 1" fill="none"/>
    <path d="${fur(50, 50, 32, 28, 9, .12)}" fill="#8f3a4a"/>
    <path d="M26 38 l-6 -8 M34 30 l-3 -9 M44 26 l-1 -10 M56 26 l1 -10 M66 30 l3 -9 M74 38 l6 -8" fill="none"/>
    <circle cx="50" cy="50" r="19" fill="#efe6c8"/>
    <path d="M32 46 q5 2 7 -1 M33 56 q5 -1 7 2 M68 44 q-5 2 -7 0 M68 57 q-4 -2 -7 1" fill="none" stroke="#8f3a4a" stroke-width="1.3"/>
    <circle cx="50" cy="50" r="10" fill="#5d7348"/>
    <path d="${spiral(50, 50, 9, 2.4)}" fill="none" stroke-width="1.2"/>
    <circle cx="50" cy="50" r="3.6" fill="${INK}"/><circle cx="52" cy="48" r="1.2" fill="#f4ecd6" stroke="none"/>`,
  // 1 · Pelusa Adivina: bola de pelusa con su bola de cristal
  1: `<path d="${fur(50, 44, 30, 26, 26, .2)}" fill="#8b8a8e"/>
    <path d="${fur(50, 44, 22, 19, 18, .14)}" fill="#a5a4a6" stroke-width="1.2"/>
    ${hole(42, 40, 4, 4.6)}${hole(58, 40, 4, 4.6)}
    <path d="M47 51 Q50 49 53 51" fill="none"/>
    <path d="M26 64 Q22 70 30 74 M74 64 Q78 70 70 74" fill="none"/>
    <circle cx="50" cy="74" r="13" fill="#9fb2b8"/>
    <path d="${spiral(50, 74, 10, 2.2)}" fill="none" stroke-width="1.2" opacity=".7"/>
    <path d="M44 68 q2 -3 6 -3" fill="none" stroke="#f4ecd6" stroke-width="1.6"/>
    <path d="M36 92 L40 85 H60 L64 92 Z" fill="#6a5038"/>
    <path d="M16 20 l3 3 l3 -3 l-3 -3 Z M82 18 l2.4 2.4 l2.4 -2.4 l-2.4 -2.4 Z M86 46 l2 2 l2 -2 l-2 -2 Z" fill="#e8ddb5" stroke-width="1.2"/>`,
  // 0 · La Lamparita: lámpara chueca y asustada
  0: `<circle cx="48" cy="58" r="30" fill="#f2dc8a" opacity=".3" stroke="none"/>
    <path d="M30 92 Q50 84 70 92 Z" fill="#4a3b52"/>
    <path d="M38 92 l-6 5 M62 92 l6 5" fill="none"/>
    <path d="M50 88 Q56 74 46 64 Q40 56 48 50" fill="none" stroke-width="4"/>
    <path d="M50 88 Q56 74 46 64 Q40 56 48 50" fill="none" stroke="#c29a2e" stroke-width="1.6"/>
    <ellipse cx="50" cy="52" rx="7" ry="5" fill="#f2dc8a"/>
    <path d="M22 46 L34 14 L68 10 L80 42 Q52 50 22 46 Z" fill="#c29a2e" transform="rotate(-8 50 30)"/>
    <path d="M34 16 L30 30 M62 12 L66 26" fill="none" stroke-width="1.3" stroke-dasharray="2 2" transform="rotate(-8 50 30)"/>
    ${hole(42, 30, 3.6, 4.4)}${hole(58, 28, 3.6, 4.4)}
    <path d="M37 22 l7 2 M63 19 l-7 3" fill="none" stroke-width="1.8"/>
    <path d="M44 40 q3 -3 6 0 q3 3 6 0" fill="none"/>`
};
// Volumen (2.5D): sobre cada figura rellena va una copia con un degradado de luz (brillo arriba, sombra abajo).
// El degradado se define una sola vez en la página (no con display:none, que lo apaga en Chrome).
function luces() {
  if (typeof document === 'undefined' || document.getElementById('mcLuces')) return;
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  d.id = 'mcLuces'; d.setAttribute('aria-hidden', 'true'); d.setAttribute('width', '0'); d.setAttribute('height', '0');
  d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML = `<defs><linearGradient id="mcLuz" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".58" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs>`;
  (document.body || document.documentElement).prepend(d);
}
const vol = s => { luces(); return s + `<g pointer-events="none" stroke="none">${s.replace(/fill="(?!none)[^"]*"/g, 'fill="url(#mcLuz)"').replace(/stroke(-width)?="[^"]*"/g, '')}</g>`; };
const art = v => `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><filter id="mcInk" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="2.2"/></filter></defs><g filter="url(#mcInk)" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">${typeof document === 'undefined' ? ART[v] || '' : vol(ART[v] || '')}</g></svg>`;
const api = { COL, ART, art, INK };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MCArt = api;
})(typeof window !== 'undefined' ? window : globalThis);
