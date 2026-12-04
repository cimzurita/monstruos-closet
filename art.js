// Monstruos del Clóset: dibujos propios de cada carta (SVG, viewBox 0 0 100 100).
(function (root) {
'use strict';
const COL = { 10: '#6741d9', 9: '#3b5bdb', 8: '#2f9e44', 7: '#e8590c', 6: '#8d5a3b', 5: '#9c36b5', 4: '#74808c', 3: '#e67700', 2: '#d6336c', 1: '#5c677d', 0: '#e0a100' };
const eye = (x, y, r, dx = 0.2, dy = 0.1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + r * dx}" cy="${y + r * dy}" r="${r * 0.5}" fill="#17131f"/>`;
const ART = {
  10: `<path d="M18 92 Q14 46 50 40 Q86 46 82 92 Z" fill="#2b1d4e"/>
    <path d="M30 40 L34 18 L43 30 L50 12 L57 30 L66 18 L70 40 Z" fill="#ffc93c" stroke="#a87b00" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="50" cy="24" r="3" fill="#e03131"/>
    <ellipse cx="39" cy="61" rx="7" ry="4.5" fill="#ffe066"/><ellipse cx="61" cy="61" rx="7" ry="4.5" fill="#ffe066"/>
    <path d="M38 76 Q50 82 62 74" stroke="#ffe066" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  9: `<path d="M50 14 l8 9 11-4 2 12 12 3-5 11 8 9-11 6 1 12-12-1-5 11-9-8-9 8-5-11-12 1 1-12-11-6 8-9-5-11 12-3 2-12 11 4z" fill="#3b5bdb"/>
    <rect x="26" y="44" width="48" height="14" rx="7" fill="#17131f"/>
    ${eye(39, 51, 5, 0.6, 0)}${eye(61, 51, 5, 0.6, 0)}
    <path d="M40 70 Q50 64 62 71" stroke="#17131f" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  8: `<path d="M14 40 L34 50 L30 60 Z M86 40 L66 50 L70 60 Z" fill="#2f9e44"/>
    <circle cx="50" cy="56" r="26" fill="#40c057"/>
    ${eye(41, 52, 6)}${eye(59, 52, 6)}
    <path d="M38 66 Q50 76 62 66" stroke="#17131f" stroke-width="3" fill="#fff" stroke-linejoin="round"/>
    <path d="M26 20 h30 l-6 -6 M74 30 h-30 l6 6" stroke="#ffd43b" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  7: `<path d="M30 18 h18 v34 q0 14 -14 14 h-12 q-8 0 -8 -8 q0 -8 8 -8 h8 z" fill="#ff922b" transform="rotate(-18 40 40)"/>
    <path d="M52 34 h18 v34 q0 14 -14 14 h-12 q-8 0 -8 -8 q0 -8 8 -8 h8 z" fill="#4dabf7" transform="rotate(22 60 58)"/>
    <path d="M30 26 h18 M30 34 h18" stroke="#fff" stroke-width="4" transform="rotate(-18 40 40)"/>
    <path d="M52 42 h18 M52 50 h18" stroke="#fff" stroke-width="4" transform="rotate(22 60 58)"/>
    ${eye(57, 60, 4.5)}${eye(68, 64, 4.5)}
    <path d="M12 86 q20 -10 38 0 q18 10 38 0" stroke="#ffd8a8" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  6: `<ellipse cx="50" cy="88" rx="38" ry="8" fill="#5c3b22"/>
    <ellipse cx="50" cy="62" rx="28" ry="26" fill="#8d5a3b"/>
    <ellipse cx="50" cy="66" rx="12" ry="9" fill="#ffc9c9"/><ellipse cx="50" cy="62" rx="7" ry="5" fill="#f783ac"/>
    <path d="M36 50 q4 -3 8 0 M56 50 q4 -3 8 0" stroke="#17131f" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M24 78 l-6 6 M28 80 l-4 8 M76 78 l6 6 M72 80 l4 8" stroke="#ffe8cc" stroke-width="3" stroke-linecap="round"/>
    <path d="M78 20 v40 M70 16 h16 v8 h-16 z" stroke="#adb5bd" stroke-width="4" fill="#adb5bd"/>`,
  5: `<circle cx="50" cy="62" r="25" fill="#94d82d"/>
    <path d="M20 44 h60 l-6 6 h-48 z" fill="#5f3dc4"/><path d="M32 44 L54 6 L68 44 Z" fill="#7048e8"/>
    <rect x="34" y="36" width="32" height="6" fill="#ffd43b"/>
    ${eye(41, 60, 5)}${eye(59, 60, 5)}
    <circle cx="64" cy="72" r="2.5" fill="#5c940d"/>
    <path d="M40 74 Q50 80 58 74" stroke="#17131f" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  4: `<path d="M24 90 V48 Q24 16 50 16 Q76 16 76 48 V90 l-9 -7 -9 7 -8 -7 -8 7 -9 -7 z" fill="#f8f9fa" stroke="#ced4da" stroke-width="2.5" stroke-linejoin="round"/>
    <ellipse cx="41" cy="46" rx="5" ry="8" fill="#17131f"/><ellipse cx="59" cy="46" rx="5" ry="8" fill="#17131f"/>
    <ellipse cx="50" cy="64" rx="5" ry="6" fill="#17131f"/>
    <path d="M14 30 q-6 10 0 20 M86 30 q6 10 0 20" stroke="#a5d8ff" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  3: `<path d="M26 40 L30 18 L44 32 Z M74 40 L70 18 L56 32 Z" fill="#e67700"/>
    <circle cx="50" cy="56" r="28" fill="#ffa94d"/>
    <path d="M34 44 l12 5 M66 44 l-12 5" stroke="#17131f" stroke-width="3.5" stroke-linecap="round"/>
    ${eye(41, 54, 5)}${eye(59, 54, 5, -0.2)}
    <path d="M50 66 q-10 -4 -22 4 q10 2 22 -1 q12 3 22 1 q-12 -8 -22 -4z" fill="#17131f"/>
    <circle cx="50" cy="64" r="3" fill="#e03131"/>`,
  2: `<path d="M22 86 q-6 -10 2 -12 M38 90 q0 -10 4 -12 M62 90 q0 -10 -4 -12 M78 86 q6 -10 -2 -12" stroke="#c2255c" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M18 70 Q14 22 50 20 Q86 22 82 70 Q66 80 50 78 Q34 80 18 70 Z" fill="#f06595"/>
    <circle cx="50" cy="48" r="19" fill="#fff"/><circle cx="54" cy="50" r="10" fill="#1c7ed6"/><circle cx="56" cy="51" r="5" fill="#17131f"/>
    <circle cx="52" cy="46" r="2.5" fill="#fff"/>`,
  1: `<circle cx="50" cy="80" r="13" fill="#a5d8ff" stroke="#74c0fc" stroke-width="2"/><path d="M40 92 h20 l4 6 h-28 z" fill="#5c3b22"/>
    <circle cx="46" cy="76" r="3" fill="#fff"/>
    <path d="M50 14 l5 7 8-3 1 8 8 1-3 8 7 5-7 5 3 8-8 1-1 8-8-3-5 7-5-7-8 3-1-8-8-1 3-8-7-5 7-5-3-8 8-1 1-8 8 3z" fill="#adb5bd"/>
    ${eye(44, 42, 4.5)}${eye(57, 42, 4.5)}
    <path d="M45 52 q5 3 10 0" stroke="#17131f" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  0: `<path d="M50 8 v8 M24 18 l6 6 M76 18 l-6 6 M14 40 h8 M86 40 h-8" stroke="#ffe066" stroke-width="4" stroke-linecap="round"/>
    <path d="M30 56 L38 26 H62 L70 56 Z" fill="#ffd43b" stroke="#f08c00" stroke-width="2" stroke-linejoin="round"/>
    <rect x="46" y="56" width="8" height="24" fill="#868e96"/><rect x="32" y="80" width="36" height="8" rx="4" fill="#495057"/>
    <circle cx="43" cy="42" r="3" fill="#17131f"/><circle cx="57" cy="42" r="3" fill="#17131f"/>
    <path d="M44 49 q6 4 12 0" stroke="#17131f" stroke-width="2.5" fill="none" stroke-linecap="round"/>`
};
const art = v => `<svg viewBox="0 0 100 100" aria-hidden="true">${ART[v] || ''}</svg>`;
const api = { COL, ART, art };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MCArt = api;
})(typeof window !== 'undefined' ? window : globalThis);
