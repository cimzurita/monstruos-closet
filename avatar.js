// Avatar de cuerpo completo, compartido por Monstruos del Clóset, Tercia y Tuercas (el mismo archivo en los tres).
// Se dibuja en SVG por capas a partir de una «receta» corta que se guarda en la cuenta (jugadores.avatar).
// Lo libre se elige desde el principio; los premios se ganan con los logros y algunos crecen de nivel.
(function () {
'use strict';
const PIEL = ['#ffe3cc', '#f8d0b0', '#efbf96', '#e0a77c', '#c98d61', '#ad7249', '#8c5735', '#6d4127', '#4f2d1a', '#382013', '#9edbb6', '#aab8ff'];
const OJOS = ['#5b3a1e', '#8b5a2b', '#3f7f3a', '#77b255', '#2f6fb3', '#86c3ef', '#808a94', '#9b59b6', '#d4a017', '#c0392b', '#1abc9c', '#1d1d1d'];
const PELO = ['#1b1b1b', '#3b2416', '#6b3e23', '#a0662f', '#d9a94f', '#f2d27a', '#ece6d6', '#9a9a9a', '#c0392b', '#e67e22', '#8e44ad', '#2e86de', '#27ae60', '#ff6fae'];
const ROPA = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c', '#3498db', '#9b59b6', '#ff6fae', '#f4f1ea', '#7f8c8d', '#2c3e50', '#151515'];
const MAQ = ['#c0392b', '#e84393', '#8e44ad', '#2980b9', '#16a085', '#d35400', '#6d4c41', '#151515'];
const METAL = { oro: ['#fff3b0', '#f5c542', '#b8860b'], plata: ['#ffffff', '#c9d1d9', '#7d8894'], diamante: ['#e8fbff', '#8fe3ff', '#3d8bff'] };

/* ---------- catálogo ---------- */
// slot: dónde va. f: formas (para las prendas, todas tienen su versión de pantalón y de falda, etc.).
// c: se puede elegir color. t: trofeo (b, p, o, x) para lo que se gana; sin t es libre.
const FORMAS = {
  torso: [['playera', 'Playera'], ['blusa', 'Blusa'], ['corta', 'Top corto'], ['larga', 'Manga larga']],
  piernas: [['pantalon', 'Pantalón'], ['falda', 'Falda'], ['short', 'Short'], ['faldacorta', 'Falda corta']],
  abrigo: [['chamarra', 'Chamarra'], ['torera', 'Torera']],
  traje: [['traje', 'Traje'], ['vestido', 'Vestido']],
  calz: [['tenis', 'Tenis'], ['botas', 'Botas'], ['zapatos', 'Zapatos']]
};
const ITEMS = {
  // ropa libre
  liso: { slot: 'torso', n: 'Lisa', c: 1 }, rayas: { slot: 'torso', n: 'De rayas', c: 1 },
  pliso: { slot: 'piernas', n: 'Lisa', c: 1 }, mezclilla: { slot: 'piernas', n: 'Mezclilla' },
  cliso: { slot: 'calc', n: 'Lisos', c: 1 },
  zliso: { slot: 'calz', n: 'Lisos', c: 1 },
  lentes: { slot: 'cara', n: 'Lentes redondos', c: 1 }, lentesc: { slot: 'cara', n: 'Lentes cuadrados', c: 1 },
  // premios generales
  gane: { slot: 'torso', n: '«¡Gané!»', t: 'b', niv: ['Letras blancas', 'Letras doradas', 'Dorado que brilla'] },
  deportiva: { slot: 'abrigo', n: 'Deportiva', t: 'p', c: 1 },
  capaoro: { slot: 'capa', n: 'Capa dorada', t: 'o' },
  llamitas: { slot: 'calz', n: 'Con llamitas', t: 'b' },
  rayos: { slot: 'aura', n: 'Aura de rayos', t: 'o' },
  pulsera: { slot: 'muneca', n: 'Pulsera de la amistad', t: 'b' },
  gorra100: { slot: 'cabeza', n: 'Gorra «100»', t: 'p', c: 1 },
  pin: { slot: 'pecho', n: 'Pin de los dos juegos', t: 'b' },
  bufanda: { slot: 'cuello', n: 'Bufanda tejida', t: 'b', c: 1 },
  pijama: { slot: 'torso', n: 'Pijama', t: 'b' }, ppijama: { slot: 'piernas', n: 'Pijama', t: 'b' }, gorrodormir: { slot: 'cabeza', n: 'Gorro de dormir', t: 'b' },
  guantesoro: { slot: 'manos', n: 'Guantes dorados', t: 'o' },
  gala: { slot: 'traje', n: 'De gala con insignias', t: 'o' },
  audifonos: { slot: 'oidos', n: 'Audífonos de fiesta', t: 'p', c: 1 },
  banda: { slot: 'frente', n: 'Banda en la frente', t: 'p', c: 1 },
  marcoplata: { slot: 'marco', n: 'Marco plateado', t: 'b' }, marcooro: { slot: 'marco', n: 'Marco dorado', t: 'p' }, marcodiamante: { slot: 'marco', n: 'Marco de diamante', t: 'o' },
  medalla: { slot: 'pecho', n: 'Medalla de podio', t: 'p' },
  trofeo: { slot: 'objeto', n: 'Trofeo de campeón', t: 'o' },
  // Monstruos del Clóset
  corona: { slot: 'cabeza', n: 'Corona del Rey Sombra', t: 'b', niv: ['Sencilla', 'Con gemas', 'De sombra, que brilla'] },
  lamparita: { slot: 'flotante', n: 'Lamparita flotante', t: 'p', niv: ['Luz tenue', 'Luz cálida', 'Luz que late'] },
  copa: { slot: 'cabeza', n: 'Sombrero de copa del Coco', t: 'b' },
  pelusa: { slot: 'mascota', n: 'Pelusa mascota', t: 'o' },
  sombrerobruja: { slot: 'cabeza', n: 'Sombrero de bruja', t: 'o' }, capagalaxia: { slot: 'capa', n: 'Capa de galaxia', t: 'o' },
  runas: { slot: 'aura', n: 'Aura de runas', t: 'o' }, carta5: { slot: 'flotante', n: 'El 5 flotante', t: 'o' },
  curita: { slot: 'mejilla', n: 'Curita', t: 'b' },
  cartas11: { slot: 'aura', n: 'Las 11 cartas', t: 'o' },
  fantasma: { slot: 'traje', n: 'Fantasma Sábana', t: 'p' },
  monoculo: { slot: 'cara', n: 'Monóculo de adivina', t: 'b' },
  aguila: { slot: 'cara', n: 'Lentes de águila', t: 'o' },
  calcetines: { slot: 'calc', n: 'Calcetines dispares', t: 'p' },
  varita: { slot: 'objeto', n: 'Varita', t: 'p' },
  duende: { slot: 'cabeza', n: 'Gorro de duende', t: 'p' },
  botas: { slot: 'calz', n: 'Botas de combate', t: 'b' },
  galabrillo: { slot: 'traje', n: 'Gala brillante', t: 'o' },
  coronasombra: { slot: 'cabeza', n: 'Corona del Soberano', t: 'x' }, tunicasombra: { slot: 'capa', n: 'Túnica de sombra', t: 'x' }, humo: { slot: 'aura', n: 'Aura de humo oscuro', t: 'x' },
  // Tercia
  siete: { slot: 'torso', n: 'Con el 7', t: 'b', niv: ['Un 7', 'Tres 7', '7 de oro'] },
  chile: { slot: 'cuello', n: 'Collar con chile', t: 'p' },
  elefante: { slot: 'cabeza', n: 'Orejas de elefante', t: 'p' },
  espejo: { slot: 'cara', n: 'Lentes de espejo', t: 'p' },
  antifaz: { slot: 'cara', n: 'Antifaz de ladrón', t: 'p' }, guantesn: { slot: 'manos', n: 'Guantes de ladrón', t: 'p' },
  relampago: { slot: 'calz', n: 'Con estela de rayo', t: 'o' },
  reloj: { slot: 'muneca', n: 'Reloj', t: 'p', c: 1 },
  numeros12: { slot: 'aura', n: 'Los 12 números', t: 'o' },
  panuelo: { slot: 'cuello', n: 'Pañuelo', t: 'b', c: 1 },
  baraja: { slot: 'traje', n: 'De baraja', t: 'x' }, corona3: { slot: 'cabeza', n: 'Corona de tres cartas', t: 'x' }, abanico: { slot: 'aura', n: 'Abanico de cartas', t: 'x' },
  // Tuercas
  tuerca: { slot: 'torso', n: 'Con tuerca', t: 'b', niv: ['Una tuerca', 'Tres tuercas', 'Tuerca de oro'] },
  llave: { slot: 'objeto', n: 'Llave inglesa dorada', t: 'o' },
  aceitera: { slot: 'flotante', n: 'Aceitera flotante', t: 'b' },
  iman: { slot: 'cuello', n: 'Collar de imán', t: 'b' },
  engrane: { slot: 'pecho', n: 'Pin de engrane', t: 'b' },
  chispas: { slot: 'aura', n: 'Aura de chispas', t: 'p' },
  pararrayos: { slot: 'cabeza', n: 'Antena pararrayos', t: 'b' },
  cromo: { slot: 'traje', n: 'Cromado', t: 'o' },
  guantesobra: { slot: 'manos', n: 'Guantes de taller', t: 'p' },
  visor: { slot: 'cara', n: 'Visor comodín', t: 'p' },
  cohete: { slot: 'calz', n: 'Botas cohete', t: 'o' },
  gafassoldar: { slot: 'cara', n: 'Gafas de soldador', t: 'p' },
  armadura: { slot: 'traje', n: 'Armadura robot', t: 'x' }, cascorobot: { slot: 'cabeza', n: 'Casco robot', t: 'x' }, engranaje: { slot: 'aura', n: 'Engranes que giran', t: 'x' },
  // Jefes y contagio
  cubrebocas: { slot: 'boca', n: 'Cubrebocas', t: 'p' },
  coronajefe: { slot: 'cabeza', n: 'Corona de jefe', t: 'o' }
};
const SLOTS = [['cabeza', 'Cabeza'], ['frente', 'Frente'], ['cara', 'Lentes y antifaces'], ['oidos', 'Audífonos'], ['mejilla', 'Mejilla'], ['boca', 'Cubrebocas'], ['cuello', 'Cuello'], ['pecho', 'Pecho'],
  ['torso', 'Parte de arriba'], ['abrigo', 'Chamarra'], ['capa', 'Capa'], ['traje', 'Traje completo'], ['manos', 'Guantes'], ['muneca', 'Muñeca'], ['piernas', 'Parte de abajo'],
  ['calc', 'Calcetines'], ['calz', 'Calzado'], ['objeto', 'En la mano'], ['flotante', 'Flotando'], ['mascota', 'Mascota'], ['aura', 'Aura'], ['marco', 'Marco']];
const TITULOS = { soberano: 'Soberano del Clóset', maestro: 'Maestro de las Tercias', mecanico: 'Maestro Mecánico', paciente: 'Paciente cero' };
// títulos con nombre: «nemesis:M4ff» = Némesis de M4ff (se gana con 10 victorias contra esa leyenda)
const TITULO_NEMESIS = /^nemesis:[^<>&"]{2,16}$/;
// marca que se ve en la cabeza: l = leyenda, j = jefe de temporada, c = contagiado (la pone el servidor)
const MARCAS = { l: ['👑', 'Leyenda'], j: ['🏆', 'Jefe de temporada'], c: ['🦠', 'Contagiado'] };
// Qué da cada logro (por su nombre; «g» son los generales). El platino de cada juego da además un título.
const PREMIOS = {
  g: { 'Primera victoria': ['gane'], 'Diez victorias': ['deportiva'], 'Cincuenta victorias': ['capaoro'], 'En racha': ['llamitas'], 'Imparable': ['rayos'],
    'Con amigos': ['pulsera'], 'Cien partidas': ['gorra100'], 'De todo': ['pin'], 'Buena compañía': ['bufanda'], 'Nocturno': ['pijama', 'ppijama', 'gorrodormir'],
    'Remontada': ['guantesoro'], 'Veterano': ['gala'], 'Sala llena': ['audifonos'], 'Revancha cobrada': ['banda'], 'División Plata': ['marcoplata'],
    'División Oro': ['marcooro'], 'División Diamante': ['marcodiamante'], 'Podio': ['medalla'], 'Campeón de temporada': ['trofeo'],
    'Contagiado': ['cubrebocas'], 'Paciente cero': ['coronajefe'], 'Defensa del trono': ['coronajefe'] },
  monstruos: { 'Larga vida al Rey': ['corona'], 'Luz en la oscuridad': ['lamparita'], 'Usurpador': ['copa'], 'Pequeño pero bravo': ['pelusa'],
    'As bajo la manga': ['sombrerobruja', 'capagalaxia', 'runas', 'carta5'], 'Tan cerca': ['curita'], 'Coleccionista': ['cartas11'], 'Intocable': ['fantasma'],
    'Adivina': ['monoculo'], 'Ojo de águila': ['aguila'], 'Calcetín afortunado': ['calcetines'], 'Hechizo directo': ['varita'], 'Cambiazo maestro': ['duende'],
    'Último en pie': ['botas'], 'Partida perfecta': ['galabrillo'], 'Platino': ['coronasombra', 'tunicasombra', 'humo'] },
  tercia: { 'Siete de la suerte': ['siete'], 'Enlazadas': ['chile'], 'Memoria de elefante': ['elefante'], 'Mírate al espejo': ['espejo'],
    'Ladrón de cartas': ['antifaz', 'guantesn'], 'Relámpago': ['relampago'], 'Sin fallar': ['reloj'], 'Coleccionista': ['numeros12'], 'Tan cerca': ['panuelo'],
    'Platino': ['baraja', 'corona3', 'abanico'] },
  tuercas: { 'Chatarrero': ['tuerca'], 'Desarmador': ['llave'], 'Acorazado': ['aceitera'], 'Atracción fatal': ['iman'], 'Trueque': ['engrane'],
    'Corto circuito': ['chispas'], 'Tormenta perfecta': ['pararrayos'], 'Recién pulido': ['cromo'], 'Fortaleza': ['guantesobra'], 'Pieza comodín': ['visor'],
    'Ensamblado exprés': ['cohete'], 'Golpe final': ['gafassoldar'], 'Platino': ['armadura', 'cascorobot', 'engranaje'] }
};
const TITULO_PLATINO = { monstruos: 'soberano', tercia: 'maestro', tuercas: 'mecanico' };
// Premios que crecen: nivel 1, 2 y 3 al llegar a cada número. f: de dónde sale el número (juego.hazaña o total de todos los juegos)
const CRECE = {
  gane: { f: 'victorias', u: [1, 25, 100], txt: 'partidas ganadas' },
  corona: { f: 'monstruos.c10', u: [1, 10, 50], txt: 'rondas ganadas con el Rey Sombra' },
  lamparita: { f: 'monstruos.c0', u: [1, 5, 25], txt: 'rondas ganadas con La Lamparita' },
  siete: { f: 'tercia.siete', u: [1, 5, 20], txt: 'partidas ganadas con la tercia de 7' },
  tuerca: { f: 'tuercas.tumba', u: [1, 25, 100], txt: 'piezas tumbadas' }
};

// Opciones libres del cuerpo y la cara (el editor se arma con esto)
const PELOS = [['corto', 'Corto'], ['rapado', 'Rapado'], ['picos', 'De picos'], ['rizado', 'Rizado'], ['afro', 'Afro'], ['chongo', 'Chongo'], ['coleta', 'Coleta'],
  ['largo', 'Largo'], ['ondulado', 'Ondulado'], ['bob', 'Con fleco'], ['trenzas', 'Trenzas'], ['calvo', 'Sin pelo']];
const CAMPOS = [
  { g: 'Cuerpo', k: 'cu', n: 'Cuerpo', o: [['a', 'Cuerpo 1'], ['b', 'Cuerpo 2']] },
  { g: 'Cuerpo', k: 'al', n: 'Altura', r: [-2, 2] },
  { g: 'Cuerpo', k: 'co', n: 'Complexión', r: [-1, 1] },
  { g: 'Cuerpo', k: 'pi', n: 'Piel', col: PIEL },
  { g: 'Cara', k: 'ca', n: 'Forma de la cara', o: [['redonda', 'Redonda'], ['ovalada', 'Ovalada'], ['cuadrada', 'Cuadrada'], ['corazon', 'Corazón']] },
  { g: 'Cara', k: 'or', n: 'Orejas', o: [['redondas', 'Redondas'], ['grandes', 'Grandes'], ['puntiagudas', 'Puntiagudas']] },
  { g: 'Cara', k: 'na', n: 'Nariz', o: [['boton', 'Botón'], ['triangulo', 'Triángulo'], ['recta', 'Recta'], ['ancha', 'Ancha']] },
  { g: 'Cara', k: 'nal', n: 'Altura de la nariz', r: [-2, 2] },
  { g: 'Cara', k: 'nan', n: 'Tamaño de la nariz', r: [-1, 1] },
  { g: 'Cara', k: 'bo', n: 'Boca', o: [['sonrisa', 'Sonrisa'], ['abierta', 'Risa'], ['lado', 'De lado'], ['seria', 'Seria'], ['lengua', 'Lengua']] },
  { g: 'Cara', k: 'pec', n: 'Pecas', b: 1 }, { g: 'Cara', k: 'lun', n: 'Lunar', b: 1 }, { g: 'Cara', k: 'cic', n: 'Cicatriz', b: 1 },
  { g: 'Cara', k: 'oje', n: 'Ojeras', b: 1 }, { g: 'Cara', k: 'rub', n: 'Rubor', b: 1 },
  { g: 'Ojos', k: 'oj', n: 'Forma de los ojos', o: [['redondos', 'Redondos'], ['grandes', 'Grandes'], ['almendra', 'Almendrados'], ['rasgados', 'Rasgados'], ['felices', 'Felices']] },
  { g: 'Ojos', k: 'oi', n: 'Color del ojo izquierdo', col: OJOS },
  { g: 'Ojos', k: 'od', n: 'Color del ojo derecho', col: OJOS },
  { g: 'Ojos', k: 'pes', n: 'Pestañas', b: 1 },
  { g: 'Ojos', k: 'ce', n: 'Cejas', o: [['arqueadas', 'Arqueadas'], ['rectas', 'Rectas'], ['gruesas', 'Gruesas'], ['finas', 'Finas'], ['enojadas', 'Enojadas']] },
  { g: 'Pelo', k: 'pe', n: 'Peinado', o: PELOS },
  { g: 'Pelo', k: 'pc', n: 'Color', col: PELO },
  { g: 'Pelo', k: 'me', n: 'Mechas', col: PELO, nada: 'Sin mechas' },
  { g: 'Pelo', k: 'vf', n: 'Barba y bigote', o: [['', 'Nada'], ['bigote', 'Bigote'], ['candado', 'Candado'], ['barba', 'Barba'], ['patillas', 'Patillas']] },
  { g: 'Maquillaje', k: 'som', n: 'Sombra de ojos', col: MAQ, nada: 'Sin sombra' },
  { g: 'Maquillaje', k: 'del', n: 'Delineado', b: 1 },
  { g: 'Maquillaje', k: 'lab', n: 'Labial', col: MAQ, nada: 'Sin labial' },
  { g: 'Maquillaje', k: 'pin', n: 'Pintura de cara', o: [['', 'Nada'], ['bigotes', 'Bigotes de gato'], ['estrellas', 'Estrellas'], ['corazon', 'Corazón'], ['rayas', 'Rayas de guerra']] },
  { g: 'Aretes', k: 'ari', n: 'Aretes en la oreja izquierda', r: [0, 3] },
  { g: 'Aretes', k: 'ard', n: 'Aretes en la oreja derecha', r: [0, 3] },
  { g: 'Aretes', k: 'art', n: 'Tipo de arete', o: [['aro', 'Aro'], ['punto', 'Punto'], ['perla', 'Perla'], ['gota', 'Gota']] },
  { g: 'Aretes', k: 'arc', n: 'Metal', o: [['oro', 'Dorado'], ['plata', 'Plateado']] },
  { g: 'Aretes', k: 'pna', n: 'Piercing en la nariz', b: 1 }, { g: 'Aretes', k: 'pce', n: 'Piercing en la ceja', b: 1 },
  { g: 'Aretes', k: 'pla', n: 'Piercing en el labio', b: 1 }, { g: 'Aretes', k: 'pom', n: 'Piercing en el ombligo (con top corto)', b: 1 },
  { g: 'Aretes', k: 'tb', n: 'Tatuaje en el brazo', o: [['', 'Nada'], ['corazon', 'Corazón'], ['estrella', 'Estrella'], ['ancla', 'Ancla'], ['luna', 'Luna']] },
  { g: 'Aretes', k: 'tc', n: 'Tatuaje en el cuello', o: [['', 'Nada'], ['estrella', 'Estrella'], ['rayo', 'Rayo'], ['flor', 'Flor']] }
];
const BASE = { v: 1, cu: 'a', al: 0, co: 0, pi: 2, ca: 'redonda', or: 'redondas', na: 'boton', nal: 0, nan: 0, bo: 'sonrisa', pec: 0, lun: 0, cic: 0, oje: 0, rub: 0,
  oj: 'redondos', oi: 1, od: 1, pes: 0, ce: 'arqueadas', pe: 'corto', pc: 1, me: -1, vf: '', som: -1, del: 0, lab: -1, pin: '',
  ari: 0, ard: 0, art: 'aro', arc: 'oro', pna: 0, pce: 0, pla: 0, pom: 0, tb: '', tc: '',
  ro: { torso: { id: 'liso', f: 'playera', c: 5 }, piernas: { id: 'mezclilla', f: 'pantalon' }, calc: { id: 'cliso', c: 8 }, calz: { id: 'zliso', f: 'tenis', c: 8 } }, ti: '' };

/* ---------- utilidades ---------- */
const clamp = (x, lo, hi, d) => Number.isInteger(x) && x >= lo && x <= hi ? x : d;
const pick = (x, ops, d) => ops.some(o => o[0] === x) ? x : d;
let serie = 0;
function sombra(hex, k) {   // k < 0 oscurece, k > 0 aclara
  const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(x => x.toString(16).padStart(2, '0')).join('');
}
// la receta que llega de otro lado se limpia: solo valores conocidos
function normalizar(r) {
  r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
  const o = { v: 1 };
  for (const c of CAMPOS) {
    const x = r[c.k], d = BASE[c.k];
    if (c.o) o[c.k] = pick(x, c.o, d);
    else if (c.r) o[c.k] = clamp(x, c.r[0], c.r[1], d);
    else if (c.col) o[c.k] = clamp(x, c.nada ? -1 : 0, c.col.length - 1, d);
    else o[c.k] = x === 1 ? 1 : 0;
  }
  o.ro = {};
  const ro = r.ro && typeof r.ro === 'object' ? r.ro : BASE.ro;
  for (const [s] of SLOTS) {
    const e = ro[s];
    if (!e || typeof e !== 'object' || !ITEMS[e.id] || ITEMS[e.id].slot !== s) continue;
    const it = ITEMS[e.id], q = { id: e.id };
    if (FORMAS[s]) q.f = pick(e.f, FORMAS[s], FORMAS[s][0][0]);
    if (it.c) q.c = clamp(e.c, 0, ROPA.length - 1, 5);
    o.ro[s] = q;
  }
  o.nv = {};
  for (const k in CRECE) if (r.nv && Number.isInteger(r.nv[k]) && r.nv[k] >= 1 && r.nv[k] <= 3) o.nv[k] = r.nv[k];
  o.ti = typeof r.ti === 'string' && (TITULOS[r.ti] || /^campeon:\d{4}-T[1-4]$/.test(r.ti) || TITULO_NEMESIS.test(r.ti)) ? r.ti : '';
  if (MARCAS[r.mk]) o.mk = r.mk;
  return o;
}
// quita lo que no se ha ganado. premios: {id: nivel} (lo libre siempre está); titulos: [ids]
function soloGanado(r, premios, titulos) {
  r = normalizar(r);
  if (!premios) return r;
  for (const s in r.ro) { const it = ITEMS[r.ro[s].id]; if (it.t && !(premios[r.ro[s].id] > 0)) delete r.ro[s]; }
  for (const k in r.nv) r.nv[k] = Math.min(r.nv[k], premios[k] | 0) || 1;
  if (r.ti && !(titulos || []).includes(r.ti)) r.ti = '';
  return r;
}
// avatar fijo para cada computadora, según su nombre
function deNombre(nombre) {
  let h = 2166136261;
  for (const ch of String(nombre || '')) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const a = k => { h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; return h % k; };
  const o = JSON.parse(JSON.stringify(BASE));
  o.cu = a(2) ? 'a' : 'b'; o.pi = a(10); o.pe = PELOS[a(11)][0]; o.pc = a(PELO.length); o.oj = ['redondos', 'grandes', 'almendra', 'felices'][a(4)];
  o.oi = o.od = a(OJOS.length); o.ca = ['redonda', 'ovalada', 'cuadrada', 'corazon'][a(4)]; o.bo = ['sonrisa', 'abierta', 'lado'][a(3)];
  o.ce = ['arqueadas', 'rectas', 'gruesas'][a(3)]; o.pec = a(4) === 0 ? 1 : 0; o.al = a(5) - 2;
  o.ro.torso = { id: a(2) ? 'liso' : 'rayas', f: o.cu === 'b' && a(2) ? 'blusa' : 'playera', c: a(ROPA.length) };
  o.ro.piernas = { id: a(2) ? 'mezclilla' : 'pliso', f: o.cu === 'b' && a(2) ? 'falda' : 'pantalon', c: a(ROPA.length) };
  return normalizar(o);
}

/* ---------- dibujo ---------- */
// regresa el SVG. o: {cabeza: solo la cabeza (mesa, listas), borde: color del aro, triste: cara de fuera de la ronda, tam, titulo}
function dibujar(receta, o = {}) {
  const r = normalizar(receta), id = 'av' + (++serie), P = PIEL[r.pi], Ps = sombra(P, -.18), pc = PELO[r.pc], ro = r.ro;
  const has = s => ro[s] && ro[s].id, item = s => ro[s] || {};
  const rc = s => ROPA[clamp(item(s).c, 0, ROPA.length - 1, 5)];
  const B = r.cu === 'b', anim = !o.quieto;
  const defs = [];
  const grad = (nom, cs, dir) => { const g = id + nom; defs.push(`<linearGradient id="${g}" x1="0" y1="0" x2="${dir ? 1 : 0}" y2="${dir ? 0 : 1}">${cs.map((c, k) => `<stop offset="${k / (cs.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`); return `url(#${g})`; };
  const oro = grad('oro', METAL.oro), plata = grad('plata', METAL.plata), diam = grad('dia', METAL.diamante);
  const L = [];   // capas en orden
  const lvl = Object.assign({}, r.nv, o.niveles);
  const nivel = k => clamp(lvl[k], 1, 3, 1);
  // medidas: el cuerpo se estira con la altura y la complexión; la cabeza no cambia
  const sy = 1 + r.al * .045, sx = 1 + r.co * .08, hom = B ? 30 : 36, cin = B ? 22 : 30;
  const T = (s) => `<g transform="translate(100 128) scale(${sx} ${sy}) translate(-100 -128)">${s}</g>`;
  const torsoD = B ? `M${100 - hom} 136 Q${100 - hom + 2} 125 ${100 - 14} 124 L${114} 124 Q${100 + hom - 2} 125 ${100 + hom} 136 Q126 166 ${100 + cin - 2} 176 Q132 196 134 214 L66 214 Q68 196 ${100 - cin + 2} 176 Q74 166 ${100 - hom} 136 Z`
    : `M${100 - hom} 136 Q${100 - hom + 2} 126 82 124 L118 124 Q${100 + hom - 2} 126 ${100 + hom} 136 L${100 + cin + 2} 214 L${100 - cin - 2} 214 Z`;
  const shL = 100 - hom + 4, shR = 100 + hom - 4, legX = B ? 10 : 12;
  const brazo = (lado, sw, col, hasta) => { const x0 = lado < 0 ? shL : shR, x1 = x0 + lado * 9, y1 = hasta || 210, k = (y1 - 134) / 76; return `<path d="M${x0} 134 L${x0 + lado * 9 * k} ${134 + 76 * k}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`; };
  const mano = lado => { const x = (lado < 0 ? shL : shR) + lado * 9; return [x, 214]; };
  const pierna = (lado, sw, col, y0, y1) => `<path d="M${100 + lado * legX} ${y0} L${100 + lado * legX} ${y1}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
  const traje = has('traje') ? item('traje') : null;

  /* aura y marco de fondo */
  if (has('aura')) L.push(aura(ro.aura.id));
  /* capa por detrás */
  if (has('capa') && !o.cabeza) L.push(T(capa(ro.capa.id)));
  /* pelo de atrás */
  L.push(peloAtras());
  /* cuerpo */
  if (!o.cabeza) {
    let c = '';
    c += brazo(-1, 15, P) + brazo(1, 15, P);
    c += pierna(-1, B ? 18 : 20, P, 210, 312) + pierna(1, B ? 18 : 20, P, 210, 312);
    c += `<path d="${torsoD}" fill="${P}"/>`;
    if (r.pom) c += `<circle cx="100" cy="202" r="2.2" fill="${METAL[r.arc][1]}"/>`;
    if (r.tb) c += tatuaje(r.tb, shR + 5, 176, .9);
    // calcetines
    const cl = item('calc');
    if (cl.id === 'calcetines') c += pierna(-1, B ? 19 : 21, '#ff6fae', 284, 312) + pierna(1, B ? 19 : 21, '#3fd0c9', 284, 312)
      + `<path d="M${100 - legX - 9} 292 h18 M${100 - legX - 9} 300 h18" stroke="#ffe066" stroke-width="3"/><path d="M${100 + legX - 9} 292 h18 M${100 + legX - 9} 300 h18" stroke="#9b59b6" stroke-width="3"/>`;
    else if (cl.id) c += pierna(-1, B ? 19 : 21, rc('calc'), 288, 312) + pierna(1, B ? 19 : 21, rc('calc'), 288, 312);
    // ropa
    if (traje) c += trajeCompleto(traje);
    else {
      if (has('piernas')) c += piernas(item('piernas'));
      if (has('torso')) c += torso(item('torso'));
      if (has('abrigo')) c += abrigo(item('abrigo'));
    }
    if (has('manos')) { for (const l of [-1, 1]) { const [x, y] = mano(l); c += guante(ro.manos.id, x, y); } }
    else for (const l of [-1, 1]) { const [x, y] = mano(l); c += `<circle cx="${x}" cy="${y}" r="8" fill="${P}"/>`; }
    if (has('muneca')) { const [x, y] = mano(1); c += muneca(ro.muneca.id, x, y - 9); }
    if (has('pecho')) c += pecho(ro.pecho.id);
    if (has('calz')) c += calzado(item('calz'));
    else c += `<ellipse cx="${100 - legX}" cy="318" rx="11" ry="6" fill="${P}"/><ellipse cx="${100 + legX}" cy="318" rx="11" ry="6" fill="${P}"/>`;
    L.push(T(c));
    if (has('objeto')) { const [x, y] = mano(-1); L.push(T(objeto(ro.objeto.id, x, y))); }
  }
  /* cuello y cabeza */
  L.push(`<rect x="91" y="104" width="18" height="${o.cabeza ? 30 : 26}" rx="7" fill="${Ps}"/>`);
  if (r.tc) L.push(tatuaje(r.tc, 104, 118, .6));
  if (has('cuello')) L.push(cuello(ro.cuello.id));
  L.push(orejas());
  L.push(`<path d="${cara()}" fill="${P}"/>`);
  L.push(detallesCara());
  L.push(ojos());
  L.push(nariz());
  L.push(boca());
  L.push(vello());
  if (has('boca')) L.push(cubrebocas());
  L.push(peloFrente());
  if (has('frente')) L.push(frente(ro.frente.id));
  if (has('mejilla')) L.push(`<g transform="rotate(-20 122 96)"><rect x="112" y="91" width="20" height="9" rx="4" fill="#f7d7b0" stroke="#d9b48a"/><rect x="119" y="91" width="6" height="9" fill="#efc79a"/><circle cx="114.5" cy="95.5" r=".8" fill="#c9a074"/><circle cx="129.5" cy="95.5" r=".8" fill="#c9a074"/></g>`);
  if (has('cara')) L.push(lentes(item('cara')));
  if (has('oidos')) L.push(audifonos());
  L.push(aretes());
  if (has('cabeza')) L.push(sombrero(ro.cabeza.id));
  if (has('flotante')) L.push(flotante(ro.flotante.id));
  if (has('mascota') && !o.cabeza) L.push(T(mascota()));
  if (has('marco')) L.push(marco(ro.marco.id));

  const vb = o.cabeza ? '38 8 124 124' : '0 0 200 340';
  let s = `<svg class="avatar${anim ? ' av-anim' : ''}" viewBox="${vb}" role="img" aria-label="Avatar"${o.tam ? ` width="${o.tam}" height="${o.cabeza ? o.tam : Math.round(o.tam * 1.7)}"` : ''}><defs>${defs.join('')}<clipPath id="${id}c"><circle cx="100" cy="70" r="61"/></clipPath></defs>`;
  if (o.cabeza) s += `<circle cx="100" cy="70" r="61" fill="${o.fondo || sombra(o.borde || '#5b6b8a', -.35)}"/><g clip-path="url(#${id}c)">${L.join('')}</g>`
    + (has('marco') ? '' : `<circle cx="100" cy="70" r="59" fill="none" stroke="${o.borde || '#ffffff55'}" stroke-width="5"/>`);
  else s += L.join('');
  if (o.triste) s += `<circle cx="100" cy="70" r="61" fill="#0008"/>`;
  if (r.mk && !o.sinMarca) {
    const [x, y, k] = o.cabeza ? [139, 33, 23] : [172, 26, 22];
    s += `<g aria-label="${MARCAS[r.mk][1]}"><circle cx="${x}" cy="${y}" r="${k}" fill="#151515d0" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y + k * .38}" text-anchor="middle" font-size="${k * 1.15}">${MARCAS[r.mk][0]}</text></g>`;
  }
  return s + '</svg>';

  /* ---- partes ---- */
  function cara() {
    if (r.ca === 'ovalada') return 'M100 26 C126 26 136 46 136 72 C136 98 122 116 100 116 C78 116 64 98 64 72 C64 46 74 26 100 26Z';
    if (r.ca === 'cuadrada') return 'M70 34 Q100 24 130 34 Q140 40 139 70 Q138 104 120 112 Q100 120 80 112 Q62 104 61 70 Q60 40 70 34Z';
    if (r.ca === 'corazon') return 'M100 28 C130 28 140 46 138 68 C136 92 118 108 100 118 C82 108 64 92 62 68 C60 46 70 28 100 28Z';
    return 'M100 30 C128 30 139 50 139 72 C139 98 122 114 100 114 C78 114 61 98 61 72 C61 50 72 30 100 30Z';
  }
  function orejas() {
    if (r.or === 'puntiagudas') return `<path d="M64 70 L48 52 L60 86Z" fill="${P}"/><path d="M136 70 L152 52 L140 86Z" fill="${P}"/>`;
    const k = r.or === 'grandes' ? 12 : 9;
    return `<ellipse cx="62" cy="76" rx="${k}" ry="${k + 2}" fill="${P}"/><ellipse cx="138" cy="76" rx="${k}" ry="${k + 2}" fill="${P}"/><ellipse cx="62" cy="76" rx="${k * .45}" ry="${k * .6}" fill="${Ps}"/><ellipse cx="138" cy="76" rx="${k * .45}" ry="${k * .6}" fill="${Ps}"/>`;
  }
  function detallesCara() {
    let s = '';
    if (r.rub) s += `<ellipse cx="78" cy="94" rx="8" ry="5" fill="#ff6f8e" opacity=".35"/><ellipse cx="122" cy="94" rx="8" ry="5" fill="#ff6f8e" opacity=".35"/>`;
    if (r.oje) s += `<path d="M77 88 Q84 92 91 88 M109 88 Q116 92 123 88" stroke="#6b4a7a" stroke-width="2.4" opacity=".45" fill="none" stroke-linecap="round"/>`;
    if (r.pec) for (const [x, y] of [[74, 90], [79, 93], [84, 90], [116, 90], [121, 93], [126, 90], [77, 96], [123, 96]]) s += `<circle cx="${x}" cy="${y}" r="1.2" fill="${sombra(P, -.35)}"/>`;
    if (r.lun) s += `<circle cx="117" cy="104" r="1.7" fill="#3a2214"/>`;
    if (r.cic) s += `<path d="M120 62 L128 80 M121 68 L126 66 M123 73 L128 71" stroke="${sombra(P, -.3)}" stroke-width="1.6" stroke-linecap="round"/>`;
    if (r.pin === 'bigotes') s += `<path d="M70 94 L84 96 M70 100 L84 99 M130 94 L116 96 M130 100 L116 99" stroke="#151515" stroke-width="1.6" stroke-linecap="round"/><path d="M97 92 L103 92 L100 96Z" fill="#151515"/>`;
    if (r.pin === 'estrellas') s += estrella(76, 96, 5, '#f5c542') + estrella(126, 64, 3.5, '#8fe3ff');
    if (r.pin === 'corazon') s += `<path d="M122 92 c0-3 4-4 5-1 c1-3 5-2 5 1 c0 3-5 6-5 6 s-5-3-5-6z" fill="#e84393"/>`;
    if (r.pin === 'rayas') s += `<path d="M70 86 L84 90 M70 92 L84 95 M130 86 L116 90 M130 92 L116 95" stroke="#c0392b" stroke-width="3" stroke-linecap="round"/>`;
    if (r.som >= 0) s += `<ellipse cx="84" cy="76" rx="10" ry="6" fill="${MAQ[r.som]}" opacity=".55"/><ellipse cx="116" cy="76" rx="10" ry="6" fill="${MAQ[r.som]}" opacity=".55"/>`;
    return s;
  }
  function ojos() {
    let s = '';
    for (const [x, c, l] of [[84, OJOS[r.oi], -1], [116, OJOS[r.od], 1]]) {
      if (o.triste) { s += `<path d="M${x - 6} ${80} L${x + 6} ${84} M${x - 6} 84 L${x + 6} 80" stroke="#1d1d1d" stroke-width="2.4" stroke-linecap="round"/>`; continue; }
      if (r.oj === 'felices') { s += `<path d="M${x - 7} 82 Q${x} 74 ${x + 7} 82" stroke="#1d1d1d" stroke-width="2.8" fill="none" stroke-linecap="round"/>`; continue; }
      const rx = r.oj === 'grandes' ? 8.5 : r.oj === 'rasgados' ? 7.5 : 7, ry = r.oj === 'grandes' ? 9.5 : r.oj === 'rasgados' ? 4.6 : r.oj === 'almendra' ? 5.6 : 7.6;
      const rot = r.oj === 'rasgados' ? l * -10 : r.oj === 'almendra' ? l * -6 : 0;
      s += `<g transform="rotate(${rot} ${x} 80)"><ellipse cx="${x}" cy="80" rx="${rx}" ry="${ry}" fill="#fff"/>`
        + `<circle cx="${x + l * .6}" cy="81" r="${Math.min(rx, ry) * .72}" fill="${c}"/><circle cx="${x + l * .6}" cy="81" r="${Math.min(rx, ry) * .34}" fill="#111"/>`
        + `<circle cx="${x + l * .6 + 1.6}" cy="78.6" r="${Math.min(rx, ry) * .2}" fill="#fff"/>`;
      if (r.del) s += `<path d="M${x - rx} ${80 - ry * .3} Q${x} ${80 - ry - 2} ${x + rx} ${80 - ry * .3} L${x + l * (rx + 5)} ${80 - ry - 2}" stroke="#151515" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
      s += '</g>';
      if (r.pes) s += `<path d="M${x + l * (rx - 1)} ${80 - ry + 1} l${l * 4} -4 M${x + l * (rx - 4)} ${80 - ry} l${l * 3} -4.5" stroke="#151515" stroke-width="1.6" stroke-linecap="round"/>`;
    }
    // cejas
    const cejas = { arqueadas: ['M76 66 Q84 60 92 65', 3], rectas: ['M76 65 L92 64', 3], gruesas: ['M75 66 Q84 60 93 65', 5.5], finas: ['M77 66 Q84 62 91 65', 1.8], enojadas: ['M76 62 L92 67', 3.6] }[r.ce];
    s += `<path d="${cejas[0]}" stroke="${pc}" stroke-width="${cejas[1]}" fill="none" stroke-linecap="round"/><path d="${cejas[0]}" transform="translate(200 0) scale(-1 1)" stroke="${pc}" stroke-width="${cejas[1]}" fill="none" stroke-linecap="round"/>`;
    if (r.pce) s += `<circle cx="123" cy="60" r="1.6" fill="${METAL[r.arc][1]}"/><circle cx="128" cy="62" r="1.6" fill="${METAL[r.arc][1]}"/>`;
    return s;
  }
  function nariz() {
    const y = 93 + r.nal * 2.6, k = 1 + r.nan * .22, c = sombra(P, -.22);
    let s = `<g transform="translate(100 ${y}) scale(${k}) translate(-100 -93)">`;
    if (r.na === 'triangulo') s += `<path d="M100 84 L94 97 L106 97Z" fill="${c}"/>`;
    else if (r.na === 'recta') s += `<path d="M100 82 L100 95 Q100 98 96 97" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    else if (r.na === 'ancha') s += `<ellipse cx="100" cy="94" rx="7.5" ry="4.5" fill="${c}"/><circle cx="96" cy="95" r="1.3" fill="${sombra(P, -.45)}"/><circle cx="104" cy="95" r="1.3" fill="${sombra(P, -.45)}"/>`;
    else s += `<ellipse cx="100" cy="93" rx="4.6" ry="3.4" fill="${c}"/>`;
    if (r.pna) s += `<circle cx="105.5" cy="96" r="2.2" fill="none" stroke="${METAL[r.arc][1]}" stroke-width="1.4"/>`;
    return s + '</g>';
  }
  function cubrebocas() {
    return `<path d="M76 98 L62 88 M124 98 L138 88 M77 110 L63 104 M123 110 L137 104" stroke="#dfeaf5" stroke-width="2" fill="none"/><path d="M75 95 Q100 88 125 95 L123 112 Q100 124 77 112Z" fill="#eef6ff" stroke="#9fc3e6" stroke-width="1.6"/><path d="M79 101 Q100 96 121 101 M79 107 Q100 104 121 107" stroke="#bcd7f0" stroke-width="1.4" fill="none"/>`;
  }
  function boca() {
    const lab = r.lab >= 0 ? MAQ[r.lab] : null, st = lab || '#5a2b25';
    let s;
    if (o.triste) s = `<path d="M90 107 Q100 101 110 107" stroke="#5a2b25" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    else if (r.bo === 'abierta') s = `<path d="M88 102 Q100 102 112 102 Q110 114 100 114 Q90 114 88 102Z" fill="#5a2b25" stroke="${lab || '#5a2b25'}" stroke-width="2"/><path d="M91 103 H109 V106 H91Z" fill="#fff"/><path d="M94 111 Q100 108 106 111" fill="#e8636f"/>`;
    else if (r.bo === 'lado') s = `<path d="M90 106 Q102 108 111 101" stroke="${st}" stroke-width="${lab ? 3.6 : 2.6}" fill="none" stroke-linecap="round"/>`;
    else if (r.bo === 'seria') s = `<path d="M91 105 H109" stroke="${st}" stroke-width="${lab ? 3.6 : 2.6}" stroke-linecap="round"/>`;
    else if (r.bo === 'lengua') s = `<path d="M89 103 Q100 111 111 103" stroke="${st}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M100 106 Q100 114 105 113 Q108 110 106 106Z" fill="#e8636f"/>`;
    else s = `<path d="M89 103 Q100 112 111 103" stroke="${st}" stroke-width="${lab ? 3.8 : 2.6}" fill="none" stroke-linecap="round"/>`;
    if (r.pla) s += `<circle cx="93" cy="109" r="2.2" fill="none" stroke="${METAL[r.arc][1]}" stroke-width="1.4"/>`;
    return s;
  }
  function vello() {
    if (r.vf === 'bigote') return `<path d="M88 100 Q94 95 100 99 Q106 95 112 100 Q106 103 100 101 Q94 103 88 100Z" fill="${pc}"/>`;
    if (r.vf === 'candado') return `<path d="M89 100 Q100 96 111 100 Q106 102 100 101 Q94 102 89 100Z M94 110 Q100 124 106 110 Q100 114 94 110Z" fill="${pc}"/>`;
    if (r.vf === 'barba') return `<path d="M62 78 Q64 112 100 120 Q136 112 138 78 Q134 100 120 104 Q110 98 100 99 Q90 98 80 104 Q66 100 62 78Z" fill="${pc}"/><path d="M89 100 Q100 96 111 100 Q100 103 89 100Z" fill="${pc}"/>`;
    if (r.vf === 'patillas') return `<path d="M62 64 L62 90 Q66 92 68 88 L68 62Z M138 64 L138 90 Q134 92 132 88 L132 62Z" fill="${pc}"/>`;
    return '';
  }
  function mech(d) { return r.me >= 0 ? `<path d="${d}" stroke="${PELO[r.me]}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".9"/>` : ''; }
  function peloAtras() {
    const f = (d) => `<path d="${d}" fill="${pc}"/>`;
    switch (r.pe) {
      case 'afro': return `<circle cx="100" cy="62" r="56" fill="${pc}"/>`;
      case 'chongo': return `<circle cx="100" cy="22" r="15" fill="${pc}"/><circle cx="100" cy="22" r="15" fill="none" stroke="${sombra(pc, -.25)}" stroke-width="2"/>`;
      case 'coleta': return f('M128 44 Q172 58 156 136 Q150 104 132 72Z') + mech('M140 60 Q160 80 154 120');
      case 'largo': return f('M58 70 Q56 26 100 24 Q144 26 142 70 L146 150 Q122 160 100 156 Q78 160 54 150Z');
      case 'ondulado': return f('M58 70 Q56 26 100 24 Q144 26 142 70 L148 140 Q138 152 128 140 Q118 154 108 142 Q100 156 92 142 Q82 154 72 140 Q62 152 52 140Z');
      case 'bob': return f('M56 72 Q54 26 100 24 Q146 26 144 72 L146 114 Q132 120 122 112 L78 112 Q68 120 54 114Z');
      case 'trenzas': { let s = ''; for (const x of [58, 142]) for (let k = 0; k < 6; k++) s += `<ellipse cx="${x}" cy="${88 + k * 12}" rx="${7 - k * .5}" ry="7" fill="${pc}" stroke="${sombra(pc, -.25)}" stroke-width="1.2"/>`; return s + `<circle cx="58" cy="160" r="3" fill="${ROPA[0]}"/><circle cx="142" cy="160" r="3" fill="${ROPA[0]}"/>`; }
      default: return '';
    }
  }
  function peloFrente() {
    const f = (d) => `<path d="${d}" fill="${pc}"/>`;
    switch (r.pe) {
      case 'corto': return f('M60 72 Q56 28 100 25 Q144 28 140 72 Q134 48 114 44 Q98 54 76 46 Q64 54 60 72Z') + mech('M80 34 Q96 30 112 34');
      case 'rapado': return `<path d="M62 64 Q64 30 100 28 Q136 30 138 64 Q122 42 100 41 Q78 42 62 64Z" fill="${pc}" opacity=".8"/>`;
      case 'picos': return f('M60 68 L56 40 L72 46 L72 20 L88 38 L100 12 L112 38 L128 20 L128 46 L144 40 L140 68 Q130 46 100 46 Q70 46 60 68Z') + mech('M88 38 L100 14 L112 38');
      case 'rizado': { let s = ''; for (const [x, y, k] of [[64, 54, 13], [74, 38, 14], [90, 29, 14], [108, 28, 14], [124, 36, 14], [136, 52, 12], [60, 70, 9], [140, 68, 9]]) s += `<circle cx="${x}" cy="${y}" r="${k}" fill="${pc}"/>`; return s + mech('M78 34 Q90 26 104 30'); }
      case 'afro': { let s = ''; for (const [x, y, k] of [[70, 44, 14], [86, 34, 14], [104, 32, 14], [122, 38, 14], [134, 52, 10]]) s += `<circle cx="${x}" cy="${y}" r="${k}" fill="${pc}"/>`; return s; }
      case 'chongo': case 'coleta': return f('M60 72 Q58 28 100 26 Q142 28 140 72 Q132 42 100 40 Q68 42 60 72Z') + mech('M78 36 Q100 28 122 36');
      case 'largo': case 'ondulado': return f('M60 76 Q56 26 100 24 Q144 26 140 76 Q130 40 98 42 Q80 44 70 58 Q64 66 60 76Z') + mech('M72 52 Q86 38 104 38');
      case 'bob': return f('M58 64 Q58 24 100 23 Q142 24 142 64 Q134 52 100 52 Q66 52 58 64Z') + mech('M70 50 L84 34');
      case 'trenzas': return f('M60 72 Q58 28 100 26 Q142 28 140 72 Q132 42 104 40 L100 46 L96 40 Q68 42 60 72Z');
      default: return '';
    }
  }
  function aretes() {
    let s = '';
    const m = METAL[r.arc], col = r.art === 'perla' ? '#fffaf0' : m[1];
    for (const [x, n, l] of [[62, r.ari, -1], [138, r.ard, 1]]) for (let k = 0; k < n; k++) {
      const y = 88 - k * 7, xx = x + l * (k ? 7 : 3);
      if (r.art === 'aro' && k === 0) s += `<circle cx="${xx}" cy="${y + 5}" r="5" fill="none" stroke="${col}" stroke-width="2"/>`;
      else if (r.art === 'gota' && k === 0) s += `<path d="M${xx} ${y} L${xx - 3} ${y + 8} Q${xx} ${y + 12} ${xx + 3} ${y + 8}Z" fill="${r.arc === 'oro' ? '#e84393' : '#3d8bff'}" stroke="${col}"/>`;
      else s += `<circle cx="${xx}" cy="${y}" r="${r.art === 'perla' ? 2.6 : 2}" fill="${col}"/>`;
    }
    return s;
  }
  function tatuaje(t, x, y, k) {
    const c = '#2d4f7a';
    const d = { corazon: `<path d="M${x} ${y} c0-3 4-4 5-1 c1-3 5-2 5 1 c0 3-5 6-5 6 s-5-3-5-6z" fill="${c}"/>`, estrella: estrella(x + 4, y + 2, 5 * k, c),
      ancla: `<path d="M${x + 4} ${y - 4} v12 M${x} ${y} h8 M${x - 1} ${y + 5} q5 6 10 0" stroke="${c}" stroke-width="1.6" fill="none"/>`,
      luna: `<path d="M${x + 6} ${y - 4} a6 6 0 1 0 0 12 a4.5 4.5 0 1 1 0-12z" fill="${c}"/>`,
      rayo: `<path d="M${x} ${y - 4} l-3 6 h4 l-3 6 l7-8 h-4 l3-4z" fill="${c}"/>`,
      flor: `<g fill="${c}">${[0, 72, 144, 216, 288].map(a => `<circle cx="${x + 3 * Math.cos(a * Math.PI / 180)}" cy="${y + 3 * Math.sin(a * Math.PI / 180)}" r="2.2"/>`).join('')}</g>` }[t];
    return d || '';
  }
  function estrella(x, y, k, c, extra = '') {
    const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? k * .45 : k; p.push((x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1)); }
    return `<path d="M${p.join(' L')}Z" fill="${c}"${extra}/>`;
  }
  /* ropa */
  function patron(it, base) {
    // devuelve [relleno, adorno encima]
    const id = it.id;
    if (id === 'rayas') { const p = idp('ray'); defs.push(`<pattern id="${p}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${base}"/><rect width="10" height="4" fill="${sombra(base, .45)}"/></pattern>`); return `url(#${p})`; }
    if (id === 'mezclilla') { const p = idp('mez'); defs.push(`<pattern id="${p}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#3d6ea8"/><path d="M0 6 L6 0" stroke="#5a8bc4" stroke-width="1.2"/></pattern>`); return `url(#${p})`; }
    if (id === 'pijama' || id === 'ppijama') { const p = idp('pij'); defs.push(`<pattern id="${p}" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#9fb8ff"/><circle cx="4" cy="4" r="1.6" fill="#fff"/><path d="M12 9 a3 3 0 1 0 0 6 a2.2 2.2 0 1 1 0-6z" fill="#ffe066"/></pattern>`); return `url(#${p})`; }
    return base;
  }
  function idp(n) { return id + n + defs.length; }
  function torso(it) {
    const f = it.f, base = it.c != null ? ROPA[it.c] : it.id === 'siete' ? (nivel('siete') === 3 ? '#151515' : '#f4f1ea') : it.id === 'gane' ? '#2c3e50' : it.id === 'tuerca' ? '#5d6d7e' : ROPA[5];
    const fill = patron(it, base);
    let s = '';
    const corta = f === 'corta', fin = corta ? 186 : 214;
    const cuerpo = corta ? `<clipPath id="${id}tc"><rect x="40" y="110" width="120" height="${fin - 110}"/></clipPath><g clip-path="url(#${id}tc)"><path d="${torsoD}" fill="${fill}"/></g>` : `<path d="${torsoD}" fill="${fill}" stroke="#0002" stroke-width="1"/>`;
    const manga = f === 'larga' ? 210 : f === 'corta' ? 0 : 160;
    if (manga) s += brazo(-1, f === 'blusa' ? 21 : 19, fill, manga) + brazo(1, f === 'blusa' ? 21 : 19, fill, manga);
    s += cuerpo;
    if (f === 'blusa') s += `<path d="M90 124 L100 140 L110 124" fill="${P}"/><path d="M${100 - cin - 6} 210 Q100 222 ${100 + cin + 6} 210" stroke="${sombra(base, .3)}" stroke-width="4" fill="none"/>`;
    else s += `<path d="M88 124 Q100 134 112 124" fill="${P}" stroke="${sombra(base, -.2)}" stroke-width="2"/>`;
    // dibujos al frente
    if (it.id === 'gane') { const n = nivel('gane'), c = n > 1 ? oro : '#fff'; s += `<text x="100" y="${corta ? 162 : 168}" text-anchor="middle" font-family="Fredoka,Arial Rounded MT Bold,sans-serif" font-weight="700" font-size="15" fill="${c}"${n === 3 ? ' class="av-brilla"' : ''}>¡GANÉ!</text>`; if (n === 3) s += estrella(80, 150, 4, '#fff8c4', ' class="av-chispa"') + estrella(122, 178, 3, '#fff8c4', ' class="av-chispa d2"'); }
    if (it.id === 'siete') { const n = nivel('siete'), c = n === 3 ? oro : '#e74c3c'; s += n === 2 ? [86, 100, 114].map(x => `<text x="${x}" y="172" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="17" fill="${c}">7</text>`).join('') : `<text x="100" y="178" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="${n === 3 ? 34 : 28}" fill="${c}"${n === 3 ? ' class="av-brilla"' : ''}>7</text>`; }
    if (it.id === 'tuerca') { const n = nivel('tuerca'), y = corta ? 160 : 170; s += n === 2 ? [86, 100, 114].map((x, k) => hex(x, y + (k === 1 ? -6 : 4), 8, '#d5dbe1', '#5d6d7e')).join('') : hex(100, y, n === 3 ? 16 : 13, n === 3 ? oro : '#d5dbe1', '#5d6d7e', n === 3 ? ' class="av-brilla"' : ''); }
    return s;
  }
  // tuerca: hexágono con su agujero
  function hex(x, y, k, c, hoyo, extra = '') {
    const p = [...Array(6)].map((_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return (x + k * Math.cos(a)).toFixed(1) + ' ' + (y + k * Math.sin(a)).toFixed(1); });
    return `<path d="M${p.join(' L')}Z" fill="${c}" stroke="#0004" stroke-width="1.2"${extra}/><circle cx="${x}" cy="${y}" r="${k * .42}" fill="${hoyo}"/>`;
  }
  // engrane: dientes alrededor de un círculo
  function engraneD(x, y, k, dientes, c, extra = '') {
    let d = '';
    for (let i = 0; i < dientes; i++) { const a = i * 2 * Math.PI / dientes, w = Math.PI / dientes * .5, r2 = k * 1.22;
      d += `M${(x + k * Math.cos(a - w)).toFixed(1)} ${(y + k * Math.sin(a - w)).toFixed(1)} L${(x + r2 * Math.cos(a - w * .7)).toFixed(1)} ${(y + r2 * Math.sin(a - w * .7)).toFixed(1)} L${(x + r2 * Math.cos(a + w * .7)).toFixed(1)} ${(y + r2 * Math.sin(a + w * .7)).toFixed(1)} L${(x + k * Math.cos(a + w)).toFixed(1)} ${(y + k * Math.sin(a + w)).toFixed(1)}Z `; }
    return `<g${extra}><path d="${d}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${k}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${k * .4}" fill="#0005"/></g>`;
  }
  function piernas(it) {
    const base = it.c != null ? ROPA[it.c] : ROPA[10], fill = patron(it, base), f = it.f, w = B ? 22 : 24;
    if (f === 'pantalon') return `<path d="M${100 - cin - 3} 204 L${100 + cin + 3} 204 L${100 + cin + 1} 226 L${100 - cin - 1} 226Z" fill="${fill}"/>` + pierna(-1, w, fill, 214, 306) + pierna(1, w, fill, 214, 306) + `<path d="M100 214 V236" stroke="#0003" stroke-width="1.5"/>`;
    if (f === 'short') return `<path d="M${100 - cin - 3} 204 L${100 + cin + 3} 204 L${100 + cin + 1} 226 L${100 - cin - 1} 226Z" fill="${fill}"/>` + pierna(-1, w, fill, 214, 244) + pierna(1, w, fill, 214, 244);
    const largo = f === 'falda' ? 272 : 244, ab = f === 'falda' ? 46 : 40;
    return `<path d="M${100 - cin - 3} 204 L${100 + cin + 3} 204 L${100 + ab} ${largo} Q100 ${largo + 8} ${100 - ab} ${largo}Z" fill="${fill}"/><path d="M${100 - cin - 3} 208 H${100 + cin + 3}" stroke="${sombra(it.id === 'mezclilla' ? '#3d6ea8' : base, -.25)}" stroke-width="3"/>`;
  }
  function abrigo(it) {
    const c = ROPA[clamp(it.c, 0, 11, 6)], d = sombra(c, -.25), corto = it.f === 'torera', fin = corto ? 172 : 216;
    const cl = `<clipPath id="${id}ab"><rect x="30" y="110" width="140" height="${fin - 110}"/></clipPath>`;
    return brazo(-1, 21, c) + brazo(1, 21, c)
      + `${cl}<g clip-path="url(#${id}ab)"><path d="${torsoD}" fill="${c}"/><path d="M100 126 L92 ${fin} H108Z" fill="#0003"/></g>`
      + `<path d="M96 124 L96 ${fin} M104 124 L104 ${fin}" stroke="${d}" stroke-width="2"/>`
      + `<path d="M${shL - 6} 182 L${shL - 9} 196 M${shR + 6} 182 L${shR + 9} 196" stroke="#fff" stroke-width="4"/>`
      + `<path d="M${shL - 4} 148 L${shL - 7} 160 M${shR + 4} 148 L${shR + 7} 160" stroke="#fff" stroke-width="4"/>`;
  }
  function trajeCompleto(it) {
    const f = it.f, id_ = it.id;
    if (id_ === 'fantasma') return `<path d="M60 120 Q100 96 140 120 L156 300 Q146 314 136 302 Q126 316 116 302 Q106 316 96 302 Q86 316 76 302 Q66 316 56 302Z" fill="#f6f6ff" opacity=".88" class="av-flota"/><ellipse cx="86" cy="170" rx="5" ry="7" fill="#1d1d2b"/><ellipse cx="114" cy="170" rx="5" ry="7" fill="#1d1d2b"/>`;
    const cols = { gala: ['#1e3a6e', '#f5c542'], galabrillo: ['#151515', '#ffffff'], baraja: ['#f4f1ea', '#c0392b'], cromo: ['#c9d1d9', '#3d8bff'], armadura: ['#5d6d7e', '#ffc93c'] }[id_] || ['#333', '#fff'];
    const [c, a] = cols, fill = id_ === 'cromo' ? grad('cro', ['#ffffff', '#c9d1d9', '#7d8894', '#e8edf2'], 1) : id_ === 'armadura' ? grad('arm', ['#95a5a6', '#5d6d7e', '#34495e']) : id_ === 'baraja' ? (() => { const p = idp('bar'); defs.push(`<pattern id="${p}" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#f4f1ea"/><text x="4" y="10" font-size="9" font-family="Fredoka,sans-serif" font-weight="700" fill="#c0392b">7</text><text x="13" y="20" font-size="9" font-family="Fredoka,sans-serif" font-weight="700" fill="#2c3e50">3</text></pattern>`); return `url(#${p})`; })() : c;
    let s = brazo(-1, 20, fill) + brazo(1, 20, fill);
    if (f === 'vestido') s += `<path d="${torsoD}" fill="${fill}"/><path d="M${100 - cin - 3} 196 L${100 + cin + 3} 196 L150 312 Q100 324 50 312Z" fill="${fill}"/>`;
    else s += `<path d="M${100 - cin - 3} 204 L${100 + cin + 3} 204 L${100 + cin + 1} 226 L${100 - cin - 1} 226Z" fill="${fill}"/>` + pierna(-1, B ? 22 : 24, fill, 214, 306) + pierna(1, B ? 22 : 24, fill, 214, 306)
      + `<path d="${torsoD}" fill="${fill}"/><path d="M92 124 L100 160 L108 124Z" fill="#fff"/><path d="M93 128 L100 132 L107 128 L107 136 L100 132 L93 136Z" fill="${id_ === 'galabrillo' ? '#c0392b' : a}"/>`;
    if (id_ === 'gala') s += `<g>${[0, 1, 2].map(k => `<rect x="${74 + k * 8}" y="146" width="6" height="4" fill="${['#c0392b', '#f5c542', '#2ecc71'][k]}"/><circle cx="${77 + k * 8}" cy="156" r="3.4" fill="${oro}"/>`).join('')}<path d="M${shL - 2} 130 h14 M${shR - 12} 130 h14" stroke="${oro}" stroke-width="4"/></g>`;
    if (id_ === 'galabrillo') s += [[80, 150], [120, 170], [90, 190], [116, 140], [72, 260], [128, 250], [100, 290]].map(([x, y], k) => estrella(x, y, f === 'vestido' || y < 214 ? 3 : 0, '#fff', ` class="av-chispa d${k % 3}"`)).join('');
    if (id_ === 'baraja') s += `<rect x="66" y="128" width="68" height="86" fill="none" stroke="${oro}" stroke-width="2" class="av-brilla"/>`;
    if (id_ === 'cromo') s += `<path d="M76 140 L86 200 M116 136 L122 168" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8" class="av-brilla"/>` + [[78, 132], [122, 132], [78, 206], [122, 206]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#7d8894"/>`).join('') + estrella(124, 150, 4, '#fff', ' class="av-chispa"');
    if (id_ === 'armadura') s += `<rect x="80" y="140" width="40" height="34" rx="5" fill="#2c3e50" stroke="${oro}" stroke-width="2"/>${['#e74c3c', '#2ecc71', '#3d8bff'].map((col, k) => `<circle cx="${90 + k * 10}" cy="152" r="3.4" fill="${col}" class="av-brilla d${k}"/>`).join('')}<path d="M86 164 h28 M86 168 h20" stroke="#8fe3ff" stroke-width="2"/>` + [[74, 130], [126, 130], [74, 210], [126, 210]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${oro}"/>`).join('') + `<path d="M${shL - 4} 128 h20 M${shR - 16} 128 h20" stroke="${oro}" stroke-width="5" stroke-linecap="round"/>`;
    return s;
  }
  function calzado(it) {
    const id_ = it.id, f = it.f || 'tenis';
    let s = '';
    for (const l of [-1, 1]) {
      const x = 100 + l * legX;
      if (id_ === 'botas' || f === 'botas') {
        const c = id_ === 'botas' ? '#3b3b2e' : ROPA[clamp(it.c, 0, 11, 11)];
        s += `<path d="M${x - 11} 286 H${x + 11} V316 H${x + l * 16} Q${x + l * 18} 326 ${x + l * 10} 326 H${x - l * 12} Q${x - l * 13} 320 ${x - 11 * l} 316Z" fill="${c}"/><rect x="${x - 13}" y="322" width="26" height="5" rx="2" fill="#151515"/>`;
        if (id_ === 'botas') s += `<path d="M${x - 7} 292 h14 M${x - 7} 299 h14 M${x - 7} 306 h14" stroke="#c9b26a" stroke-width="2"/>`;
        continue;
      }
      if (id_ === 'cohete') { s += `<path d="M${x - 9} 326 q4 12 9 16 q5 -4 9 -16Z" fill="#ff8a1c" class="av-late"/><path d="M${x - 5} 326 q3 7 5 9 q2 -2 5 -9Z" fill="#ffe066"/><path d="M${x - 11} 292 H${x + 11} V318 Q${x + l * 16} 318 ${x + l * 15} 326 H${x - l * 13} V318 Q${x - 11 * l} 318 ${x - 11 * l} 316Z" fill="${plata}" stroke="#7d8894" stroke-width="1.2"/><rect x="${x - 11}" y="298" width="22" height="5" fill="#e74c3c"/>`; continue; }
      const c = id_ === 'llamitas' ? '#151515' : id_ === 'relampago' ? '#1e3a6e' : ROPA[clamp(it.c, 0, 11, 8)];
      s += `<path d="M${x - 12} 312 Q${x - 12} 306 ${x - 4} 306 L${x + 6} 308 Q${x + l * 18} 312 ${x + l * 17} 322 H${x - l * 13} Q${x - l * 14} 316 ${x - 12 * l} 312Z" fill="${c}"/>`;
      s += f === 'zapatos' ? '' : `<rect x="${x - (l < 0 ? 17 : 14)}" y="320" width="31" height="5" rx="2.5" fill="#fff"/>`;
      if (id_ === 'llamitas') s += `<path d="M${x - 8} 318 q3 -9 6 -3 q2 -8 5 -1 q3 -7 6 2" stroke="#ff8a1c" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M${x - 6} 318 q3-5 5-1 q2-5 4 0" stroke="#ffe066" stroke-width="1.6" fill="none"/>`;
      if (id_ === 'relampago') s += `<path d="M${x - 4} 309 l-3 6 h4 l-3 6 l8-8 h-4 l3-4z" fill="#ffe066"/><path d="M${x - l * 14} 316 h${-l * 22} M${x - l * 14} 320 h${-l * 30}" stroke="#ffe066" stroke-width="2" stroke-linecap="round" class="av-estela"/>`;
    }
    return s;
  }
  function guante(gid, x, y) {
    const c = gid === 'guantesoro' ? oro : gid === 'guantesobra' ? '#d68910' : '#1d1d1d';
    let s = `<circle cx="${x}" cy="${y}" r="9.5" fill="${c}"/><rect x="${x - 8}" y="${y - 16}" width="16" height="7" rx="3" fill="${gid === 'guantesobra' ? '#7e5109' : c}"/>`;
    if (gid === 'guantesobra') s += `<path d="M${x - 5} ${y - 2} h10 M${x - 5} ${y + 3} h10" stroke="#7e5109" stroke-width="1.6"/>`;
    if (gid === 'guantesoro') s += estrella(x + 3, y - 3, 2.6, '#fff', ' class="av-chispa"');
    return s;
  }
  function muneca(mid, x, y) {
    if (mid === 'reloj') return `<rect x="${x - 8}" y="${y - 3}" width="16" height="6" rx="2" fill="${ROPA[clamp(item('muneca').c, 0, 11, 11)]}"/><circle cx="${x}" cy="${y}" r="4.5" fill="#fff" stroke="#888"/><path d="M${x} ${y} v-3 M${x} ${y} h2" stroke="#333" stroke-width="1"/>`;
    return `<rect x="${x - 8}" y="${y - 2.5}" width="16" height="5" rx="2.5" fill="#ff6fae"/>${[-5, -1, 3].map((k, i) => `<circle cx="${x + k + 1}" cy="${y}" r="1.8" fill="${['#ffe066', '#3fd0c9', '#9b59b6'][i]}"/>`).join('')}`;
  }
  function pecho(pid) {
    if (pid === 'engrane') return engraneD(100 + hom - 14, 146, 6, 8, plata) + `<circle cx="${100 + hom - 14}" cy="146" r="2" fill="#ffc93c"/>`;
    if (pid === 'medalla') return `<path d="M92 124 L100 152 L108 124" stroke="#3498db" stroke-width="5" fill="none"/><circle cx="100" cy="158" r="9" fill="${oro}" stroke="#b8860b"/>${estrella(100, 158, 5, '#fff3b0')}`;
    return `<circle cx="${100 + hom - 14}" cy="146" r="7" fill="#fff" stroke="#999"/><path d="M${100 + hom - 18} 146 a4 4 0 0 1 8 0" fill="#ffd166"/><path d="M${100 + hom - 18} 146 a4 4 0 0 0 8 0" fill="#5fd39a"/>`;
  }
  function cuello(cid) {
    if (cid === 'bufanda') { const c = ROPA[clamp(item('cuello').c, 0, 11, 0)]; return `<path d="M76 116 Q100 132 124 116 L126 128 Q100 144 74 128Z" fill="${c}"/><path d="M110 128 L116 168 L104 168 L102 132Z" fill="${c}"/><path d="M104 160 h12 M104 164 h12" stroke="${sombra(c, .4)}" stroke-width="2"/><path d="M80 120 l2 8 M88 124 l1 8 M96 126 l0 8 M104 126 l0 8 M112 124 l-1 8 M120 120 l-2 8" stroke="${sombra(c, -.2)}" stroke-width="1.5"/>`; }
    if (cid === 'iman') return `<path d="M84 118 Q100 134 116 118" stroke="#555" stroke-width="2" fill="none"/><path d="M92 132 v10 a8 8 0 0 0 16 0 v-10 h-5 v10 a3 3 0 0 1 -6 0 v-10Z" fill="#e74c3c" stroke="#922b21" stroke-width="1"/><rect x="92" y="130" width="5" height="5" fill="#d5dbe1"/><rect x="103" y="130" width="5" height="5" fill="#d5dbe1"/>`;
    if (cid === 'chile') return `<path d="M84 118 Q100 136 116 118" stroke="${oro}" stroke-width="2.4" fill="none" stroke-dasharray="3 2"/><path d="M100 130 q-4 4 -2 12 q2 4 5 0 q3 -6 -3 -12z" fill="#e3342f"/><path d="M100 130 q1 -3 4 -3" stroke="#2ecc71" stroke-width="2" fill="none"/>`;
    const c = ROPA[clamp(item('cuello').c, 0, 11, 0)];
    return `<path d="M80 116 Q100 130 120 116 L100 142Z" fill="${c}"/><circle cx="90" cy="122" r="1.4" fill="#fff"/><circle cx="108" cy="124" r="1.4" fill="#fff"/><circle cx="100" cy="132" r="1.4" fill="#fff"/>`;
  }
  function lentes(it) {
    const c = it.c != null ? ROPA[it.c] : '#151515';
    if (it.id === 'lentesc') return `<rect x="72" y="72" width="22" height="16" rx="3" fill="#ffffff22" stroke="${c}" stroke-width="2.8"/><rect x="106" y="72" width="22" height="16" rx="3" fill="#ffffff22" stroke="${c}" stroke-width="2.8"/><path d="M94 78 H106 M72 76 L62 72 M128 76 L138 72" stroke="${c}" stroke-width="2.6"/>`;
    if (it.id === 'visor') return `<rect x="64" y="70" width="72" height="20" rx="10" fill="#9b59b6aa" stroke="#5b2a86" stroke-width="2.6"/><path d="M70 80 H130" stroke="#e0c3ff" stroke-width="2" class="av-brilla"/><path d="M64 78 L56 74 M136 78 L144 74" stroke="#5b2a86" stroke-width="3"/>`;
    if (it.id === 'gafassoldar') return `<path d="M60 74 Q100 66 140 74" stroke="#3b2416" stroke-width="5" fill="none"/><circle cx="84" cy="80" r="11" fill="#1e5631" stroke="#b8860b" stroke-width="3.4"/><circle cx="116" cy="80" r="11" fill="#1e5631" stroke="#b8860b" stroke-width="3.4"/><path d="M95 80 H105" stroke="#b8860b" stroke-width="3"/><path d="M78 76 l5 -3 M110 76 l5 -3" stroke="#a9dfbf" stroke-width="2" stroke-linecap="round"/>`;
    if (it.id === 'monoculo') return `<circle cx="116" cy="80" r="11" fill="#bfe6ff33" stroke="${oro}" stroke-width="3"/><path d="M126 86 Q134 110 122 130" stroke="${oro}" stroke-width="1.4" fill="none"/>`;
    if (it.id === 'antifaz') return `<path d="M64 74 Q82 64 100 76 Q118 64 136 74 Q138 90 118 90 Q106 90 100 82 Q94 90 82 90 Q62 90 64 74Z" fill="#151515"/><ellipse cx="84" cy="79" rx="7" ry="5" fill="${P}"/><ellipse cx="116" cy="79" rx="7" ry="5" fill="${P}"/><path d="M64 76 L52 70 M136 76 L148 70" stroke="#151515" stroke-width="3"/>`;
    if (it.id === 'espejo') { const g = grad('esp', ['#e0f7ff', '#7fb8e8', '#e8d1ff', '#ffffff'], 1); return `<path d="M70 72 H96 Q96 90 84 90 Q70 90 70 72Z M104 72 H130 Q130 90 116 90 Q104 90 104 72Z" fill="${g}" stroke="#c9d1d9" stroke-width="2"/><path d="M96 75 H104 M70 74 L60 70 M130 74 L140 70" stroke="#c9d1d9" stroke-width="2.4"/><path d="M76 76 l6 -3 M110 76 l6 -3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`; }
    if (it.id === 'aguila') return `<path d="M66 72 Q84 64 98 76 L98 82 Q84 92 70 84Z M134 72 Q116 64 102 76 L102 82 Q116 92 130 84Z" fill="#ffb40066" stroke="${oro}" stroke-width="2.6"/><path d="M98 77 H102" stroke="${oro}" stroke-width="3"/><circle cx="84" cy="80" r="3" fill="#fff6" class="av-brilla"/><circle cx="116" cy="80" r="3" fill="#fff6" class="av-brilla"/>${estrella(132, 66, 4, '#fff8c4', ' class="av-chispa"')}`;
    return `<circle cx="84" cy="80" r="11" fill="#ffffff22" stroke="${c}" stroke-width="2.8"/><circle cx="116" cy="80" r="11" fill="#ffffff22" stroke="${c}" stroke-width="2.8"/><path d="M95 79 Q100 75 105 79 M73 78 L62 73 M127 78 L138 73" stroke="${c}" stroke-width="2.6" fill="none"/>`;
  }
  function audifonos() {
    const c = ROPA[clamp(item('oidos').c, 0, 11, 7)];
    return `<path d="M60 76 Q56 18 100 18 Q144 18 140 76" stroke="#222" stroke-width="7" fill="none"/><rect x="50" y="64" width="16" height="26" rx="7" fill="${c}"/><rect x="134" y="64" width="16" height="26" rx="7" fill="${c}"/><circle cx="58" cy="77" r="3" fill="#fff" class="av-brilla"/><circle cx="142" cy="77" r="3" fill="#fff" class="av-brilla d2"/>`;
  }
  function frente() {
    const c = ROPA[clamp(item('frente').c, 0, 11, 0)];
    return `<path d="M61 56 Q100 44 139 56 L139 64 Q100 52 61 64Z" fill="${c}"/><path d="M139 58 Q152 60 156 72 Q148 66 140 64 M139 60 Q150 70 148 82 Q144 70 138 64" fill="${c}"/>`;
  }
  function sombrero(sid) {
    switch (sid) {
      case 'corona': {
        const n = nivel('corona'), m = n === 3 ? grad('cs', ['#4b2a6e', '#151515', '#4b2a6e']) : oro, gem = n === 1 ? '' : [[86, 30], [100, 24], [114, 30]].map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${k === 1 ? 4.2 : 3.2}" fill="${['#e74c3c', '#3d8bff', '#2ecc71'][k]}"${n === 3 ? ' class="av-brilla"' : ''}/>`).join('');
        return `<g${n === 3 ? ' class="av-flota"' : ''}><path d="M70 40 L72 14 L86 28 L100 8 L114 28 L128 14 L130 40Z" fill="${m}" stroke="${n === 3 ? '#9b59b6' : '#b8860b'}" stroke-width="2"/><rect x="69" y="36" width="62" height="8" rx="3" fill="${m}" stroke="${n === 3 ? '#9b59b6' : '#b8860b'}" stroke-width="1.6"/>${gem}${n === 3 ? estrella(132, 12, 4.5, '#e0c3ff', ' class="av-chispa"') + estrella(66, 20, 3.5, '#e0c3ff', ' class="av-chispa d2"') : ''}</g>`;
      }
      case 'coronajefe': return `<g><path d="M68 40 L70 12 L84 26 L100 6 L116 26 L130 12 L132 40Z" fill="${oro}" stroke="#8e1b1b" stroke-width="2"/><rect x="67" y="36" width="66" height="9" rx="3" fill="#c0392b" stroke="#8e1b1b" stroke-width="1.6"/><circle cx="100" cy="24" r="5" fill="#c0392b" stroke="#fff3b0" stroke-width="1.5" class="av-brilla"/><circle cx="84" cy="31" r="3" fill="#fff"/><circle cx="116" cy="31" r="3" fill="#fff"/></g>`;
      case 'coronasombra': return `<g class="av-flota"><path d="M66 42 L68 8 L84 26 L92 2 L100 22 L108 2 L116 26 L132 8 L134 42Z" fill="${grad('sob', ['#2a0f3b', '#000000'])}" stroke="#c0392b" stroke-width="2"/><rect x="65" y="38" width="70" height="9" rx="3" fill="#151515" stroke="#c0392b" stroke-width="2"/>${[[80, 34], [100, 32], [120, 34]].map(([x, y]) => `<path d="M${x} ${y - 5} L${x + 4} ${y} L${x} ${y + 5} L${x - 4} ${y}Z" fill="#ff2a2a" class="av-brilla"/>`).join('')}<path d="M70 44 Q60 30 64 16 M130 44 Q140 30 136 16" stroke="#7b1fa2" stroke-width="3" opacity=".6" fill="none" class="av-humo"/></g>`;
      case 'copa': return `<rect x="72" y="0" width="56" height="34" rx="3" fill="#2b1d14"/><rect x="60" y="32" width="80" height="8" rx="4" fill="#2b1d14"/><rect x="72" y="24" width="56" height="7" fill="#8b5a2b"/><circle cx="118" cy="27" r="4" fill="#d9a94f"/>`;
      case 'sombrerobruja': return `<path d="M100 -18 Q110 0 128 36 L72 36 Q86 4 100 -18Z" fill="${grad('bru', ['#5b2a86', '#1d0f33'])}"/><path d="M48 40 Q100 22 152 40 Q100 52 48 40Z" fill="#2a1446"/><rect x="74" y="28" width="52" height="7" fill="#9b59b6"/><rect x="95" y="27" width="10" height="9" rx="1" fill="none" stroke="${oro}" stroke-width="2"/>${[[92, 6, 3], [108, 16, 3.6], [100, -6, 2.6]].map(([x, y, k], i) => estrella(x, y, k, '#fff3b0', ` class="av-chispa d${i}"`)).join('')}`;
      case 'gorra100': { const c = ROPA[clamp(item('cabeza').c, 0, 11, 0)]; return `<path d="M62 50 Q62 18 100 18 Q138 18 138 50Z" fill="${c}"/><path d="M62 50 Q100 44 158 52 Q150 60 120 56 L62 54Z" fill="${sombra(c, -.25)}"/><text x="100" y="42" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="14" fill="#fff">100</text>`; }
      case 'gorrodormir': return `<path d="M62 48 Q70 10 112 14 Q150 22 156 70 Q140 40 132 40 L138 48Z" fill="#9fb8ff"/><rect x="60" y="42" width="80" height="10" rx="5" fill="#fff"/><circle cx="156" cy="72" r="8" fill="#fff"/>`;
      case 'duende': return `<path d="M64 48 Q76 6 120 8 Q150 12 160 36 Q140 26 130 32 L136 48Z" fill="#27ae60"/><rect x="62" y="42" width="78" height="10" rx="5" fill="#c0392b"/><circle cx="160" cy="38" r="6" fill="${oro}" stroke="#b8860b"/><path d="M157 40 h6" stroke="#b8860b"/>`;
      case 'elefante': return `<path d="M64 46 Q100 26 136 46" stroke="#9a9aa8" stroke-width="5" fill="none"/><ellipse cx="54" cy="60" rx="20" ry="26" fill="#a9a9b8" transform="rotate(-15 54 60)"/><ellipse cx="146" cy="60" rx="20" ry="26" fill="#a9a9b8" transform="rotate(15 146 60)"/><ellipse cx="54" cy="60" rx="12" ry="17" fill="#f2b8c6" transform="rotate(-15 54 60)"/><ellipse cx="146" cy="60" rx="12" ry="17" fill="#f2b8c6" transform="rotate(15 146 60)"/>`;
      case 'corona3': return `<g class="av-flota">${[[-18, -14], [0, -20], [18, -14]].map(([dx, a], k) => `<g transform="translate(${100 + dx} 34) rotate(${dx * .9})"><rect x="-9" y="-28" width="18" height="26" rx="3" fill="#fbf7ee" stroke="${oro}" stroke-width="2"/><text x="0" y="-10" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="13" fill="${['#e74c3c', '#2e86de', '#27ae60'][k]}">7</text></g>`).join('')}<rect x="72" y="32" width="56" height="7" rx="3" fill="${oro}"/></g>`;
      case 'pararrayos': return `<path d="M62 50 Q100 30 138 50" stroke="#566573" stroke-width="5" fill="none"/><path d="M100 36 V4" stroke="#7d8894" stroke-width="3"/><circle cx="100" cy="4" r="5" fill="#d5dbe1" stroke="#7d8894"/><path d="M110 4 l-5 9 h5 l-5 9 l11 -12 h-5 l4 -6z" fill="#ffe066" class="av-brilla"/>`;
      case 'cascorobot': return `<g><path d="M56 72 Q54 14 100 12 Q146 14 144 72 L136 72 Q134 26 100 24 Q66 26 64 72Z" fill="${grad('cas', ['#d5dbe1', '#7d8894'])}" stroke="#34495e" stroke-width="2"/><rect x="50" y="62" width="12" height="22" rx="4" fill="#34495e"/><rect x="138" y="62" width="12" height="22" rx="4" fill="#34495e"/><circle cx="56" cy="73" r="3" fill="#ffc93c" class="av-brilla"/><circle cx="144" cy="73" r="3" fill="#ffc93c" class="av-brilla d2"/><path d="M100 12 V-8" stroke="#34495e" stroke-width="3"/><circle cx="100" cy="-10" r="6" fill="#e74c3c" class="av-brilla"/>${[76, 100, 124].map(x => `<circle cx="${x}" cy="22" r="2" fill="#34495e"/>`).join('')}</g>`;
      default: return '';
    }
  }
  function flotante(fid) {
    if (fid === 'aceitera') return `<g class="av-flota"><g transform="translate(148 40) rotate(-18) scale(1.3)"><path d="M-12 -4 L12 -4 L14 14 L-14 14Z" fill="#c0392b" stroke="#7b241c" stroke-width="1.4"/><rect x="-5" y="-10" width="10" height="6" rx="1" fill="#7d8894"/><path d="M12 0 L30 -12" stroke="#7d8894" stroke-width="3.4" stroke-linecap="round"/><path d="M-12 2 Q-22 4 -18 12" stroke="#7b241c" stroke-width="2.4" fill="none"/></g><path d="M178 34 q-3 5 0 7 q3 -2 0 -7z" fill="#d4a017" class="av-late"/></g>`;
    if (fid === 'carta5') return `<g class="av-flota d2"><g transform="translate(150 40) rotate(12)"><rect x="-13" y="-18" width="26" height="36" rx="4" fill="#fbf1dc" stroke="#9b59b6" stroke-width="2.4"/><text x="0" y="8" text-anchor="middle" font-family="Creepster,Fredoka,sans-serif" font-size="22" fill="#5b2a86">5</text></g>${estrella(166, 22, 3, '#e0c3ff', ' class="av-chispa"')}</g>`;
    const n = nivel('lamparita');
    return `<g class="av-flota">${n >= 2 ? `<circle cx="152" cy="36" r="${n === 3 ? 26 : 20}" fill="#ffe36688"${n === 3 ? ' class="av-late"' : ''}/>` : `<circle cx="152" cy="36" r="14" fill="#ffe36644"/>`}<path d="M144 30 a8 8 0 1 1 16 0 q0 6 -4 9 v5 h-8 v-5 q-4 -3 -4 -9z" fill="#fff3b0" stroke="#d4a017" stroke-width="1.6"/><rect x="148" y="44" width="8" height="4" rx="1" fill="#888"/></g>`;
  }
  function objeto(oid, x, y) {
    if (oid === 'llave') return `<g transform="translate(${x} ${y}) rotate(-30)"><rect x="-3.5" y="-46" width="7" height="44" rx="3" fill="${oro}" stroke="#b8860b" stroke-width="1.2"/><path d="M-10 -46 a10 10 0 1 1 20 0 l-5 0 l0 -6 l-10 0 l0 6Z" fill="${oro}" stroke="#b8860b" stroke-width="1.2"/></g>${estrella(x - 20, y - 46, 3, '#fff8c4', ' class="av-chispa"')}`;
    if (oid === 'varita') return `<path d="M${x} ${y} L${x - 20} ${y - 34}" stroke="#3b2416" stroke-width="3.4" stroke-linecap="round"/>${estrella(x - 21, y - 36, 7, oro)}${estrella(x - 32, y - 44, 2.6, '#fff3b0', ' class="av-chispa"')}${estrella(x - 12, y - 48, 2, '#fff3b0', ' class="av-chispa d2"')}`;
    return `<g transform="translate(${x - 4} ${y - 30})"><path d="M-14 0 H14 Q14 18 0 22 Q-14 18 -14 0Z" fill="${oro}" stroke="#b8860b" stroke-width="1.5"/><path d="M-14 4 Q-24 4 -22 12 Q-20 18 -10 16 M14 4 Q24 4 22 12 Q20 18 10 16" stroke="${oro}" stroke-width="3" fill="none"/><rect x="-3" y="22" width="6" height="8" fill="#b8860b"/><rect x="-10" y="30" width="20" height="6" rx="1" fill="#6b3e23"/>${estrella(0, 9, 5, '#fff8c4')}</g>${estrella(x + 14, y - 40, 3, '#fff8c4', ' class="av-chispa"')}`;
  }
  function mascota() {
    return `<g class="av-brinca"><circle cx="160" cy="300" r="17" fill="#c9c3d6"/>${[0, 40, 80, 120, 160, 200, 240, 280, 320].map(a => `<circle cx="${160 + 16 * Math.cos(a * Math.PI / 180)}" cy="${300 + 16 * Math.sin(a * Math.PI / 180)}" r="5" fill="#c9c3d6"/>`).join('')}<circle cx="154" cy="297" r="3.4" fill="#fff"/><circle cx="166" cy="297" r="3.4" fill="#fff"/><circle cx="155" cy="298" r="1.8" fill="#111"/><circle cx="167" cy="298" r="1.8" fill="#111"/><path d="M155 306 Q160 310 165 306" stroke="#111" stroke-width="1.6" fill="none"/></g><circle cx="160" cy="300" r="24" fill="none" stroke="${oro}" stroke-width="1.5" opacity=".6" class="av-late"/>`;
  }
  function capa(cid) {
    if (cid === 'capaoro') return `<path d="M${shL - 4} 132 Q100 120 ${shR + 4} 132 L150 300 Q126 312 100 306 Q74 312 50 300Z" fill="${grad('capa', ['#ffe680', '#e0a800', '#a87400'])}" class="av-onda"/><path d="M60 290 Q100 300 140 290" stroke="#fff3b0" stroke-width="2" fill="none" opacity=".7"/>`;
    if (cid === 'capagalaxia') {
      const g = idp('gal');
      defs.push(`<radialGradient id="${g}" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#7b3fe4"/><stop offset=".55" stop-color="#2a1260"/><stop offset="1" stop-color="#0a0520"/></radialGradient>`);
      return `<path d="M${shL - 6} 130 Q100 118 ${shR + 6} 130 L156 308 Q128 320 100 312 Q72 320 44 308Z" fill="url(#${g})" class="av-onda"/>${[[70, 200, 2], [120, 230, 2.6], [90, 270, 1.8], [136, 280, 2.2], [62, 160, 1.6], [110, 170, 1.4]].map(([x, y, k], i) => estrella(x, y, k * 1.6, '#fff', ` class="av-chispa d${i % 3}"`)).join('')}<path d="M${shL - 6} 130 Q100 118 ${shR + 6} 130" stroke="${oro}" stroke-width="3" fill="none"/>`;
    }
    return `<path d="M${shL - 6} 128 Q100 112 ${shR + 6} 128 L160 318 Q130 330 100 322 Q70 330 40 318Z" fill="${grad('tun', ['#2a0f3b', '#000000'])}" class="av-onda"/><path d="M48 312 Q60 296 72 314 Q86 296 100 316 Q114 296 128 314 Q140 296 152 312" stroke="#7b1fa2" stroke-width="3" fill="none" opacity=".7" class="av-humo"/>`;
  }
  function aura(aid) {
    const cx = 100, cy = o.cabeza ? 70 : 150;
    if (aid === 'rayos') return `<g class="av-gira lento" style="transform-origin:${cx}px ${cy}px">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M${cx} ${cy - 120} l-7 26 h9 l-7 24 l16-30 h-9 l6-20z" fill="#ffe066" opacity=".75" transform="rotate(${a} ${cx} ${cy})"/>`).join('')}</g><circle cx="${cx}" cy="${cy}" r="96" fill="#ffe06622" class="av-late"/>`;
    if (aid === 'runas') return `<circle cx="${cx}" cy="${cy}" r="104" fill="#9b59b633" class="av-late"/><g class="av-gira" style="transform-origin:${cx}px ${cy}px"><circle cx="${cx}" cy="${cy}" r="92" fill="none" stroke="#c39bff" stroke-width="2" stroke-dasharray="6 5"/>${'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ'.split('').map((ch, k) => { const a = k * 30 * Math.PI / 180; return `<text x="${cx + 80 * Math.cos(a)}" y="${cy + 80 * Math.sin(a) + 5}" text-anchor="middle" font-size="14" fill="#e0c3ff">${ch}</text>`; }).join('')}</g><g class="av-gira reversa" style="transform-origin:${cx}px ${cy}px"><circle cx="${cx}" cy="${cy}" r="64" fill="none" stroke="#e0c3ff88" stroke-width="1.5"/></g>`;
    if (aid === 'chispas') return `<circle cx="${cx}" cy="${cy}" r="98" fill="#8fe3ff22" class="av-late"/>${[0, 60, 120, 180, 240, 300].map((a, k) => `<path d="M${cx} ${cy - 112} l-6 12 h7 l-6 13 l14 -17 h-7 l5 -8z" fill="#8fe3ff" transform="rotate(${a + 30} ${cx} ${cy})" class="av-brilla d${k % 3}"/>`).join('')}`;
    if (aid === 'engranaje') return `<g class="av-gira lento" style="transform-origin:${cx - 48}px ${cy - 40}px">${engraneD(cx - 48, cy - 40, 30, 12, '#7d889488')}</g><g class="av-gira reversa" style="transform-origin:${cx + 52}px ${cy + 30}px">${engraneD(cx + 52, cy + 30, 24, 10, '#ffc93c77')}</g><g class="av-gira" style="transform-origin:${cx + 40}px ${cy - 70}px">${engraneD(cx + 40, cy - 70, 14, 8, '#c9d1d999')}</g>`;
    if (aid === 'humo') return `<circle cx="${cx}" cy="${cy}" r="108" fill="${grad('hum', ['#3b0a4a88', '#00000000'])}"/>${[[-50, 40], [50, 20], [-30, -60], [40, -50], [0, 80]].map(([dx, dy], k) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="${26 + k * 3}" fill="#2a0f3b66" class="av-humo d${k % 3}"/>`).join('')}`;
    if (aid === 'cartas11' || aid === 'numeros12' || aid === 'abanico') {
      const n = aid === 'cartas11' ? 11 : aid === 'numeros12' ? 12 : 7, rr = aid === 'abanico' ? 0 : 88;
      if (aid === 'abanico') return `<g class="av-late">${[...Array(n)].map((_, k) => `<g transform="rotate(${-63 + k * 21} ${cx} ${cy})"><rect x="${cx - 14}" y="${cy - (o.cabeza ? 66 : 128)}" width="28" height="40" rx="4" fill="#fbf7ee" stroke="${oro}" stroke-width="2"/><text x="${cx}" y="${cy - (o.cabeza ? 40 : 102)}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="16" fill="${['#e74c3c', '#e67e22', '#f1c40f', '#27ae60', '#2e86de', '#8e44ad', '#ff6fae'][k]}">7</text></g>`).join('')}</g>`;
      return `<g class="av-gira lento" style="transform-origin:${cx}px ${cy}px">${[...Array(n)].map((_, k) => { const a = k * 2 * Math.PI / n, x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a); return aid === 'cartas11'
        ? `<g transform="translate(${x} ${y})"><rect x="-9" y="-13" width="18" height="26" rx="3" fill="#fbf1dc" stroke="#6b3e23" stroke-width="1.4"/><text x="0" y="5" text-anchor="middle" font-family="Creepster,Fredoka,sans-serif" font-size="13" fill="#3b2416">${k}</text></g>`
        : `<circle cx="${x}" cy="${y}" r="11" fill="hsl(${k * 30} 70% 55%)"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="12" fill="#fff">${k + 1}</text>`; }).join('')}</g>`;
    }
    return '';
  }
  function marco(mid) {
    const g = mid === 'marcodiamante' ? diam : mid === 'marcooro' ? oro : plata;
    const extra = mid === 'marcodiamante' ? [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b], k) => estrella(o.cabeza ? 44 + a * 112 : 8 + a * 184, o.cabeza ? 14 + b * 112 : 8 + b * 324, 6, '#fff', ` class="av-chispa d${k % 3}"`)).join('') : '';
    return (o.cabeza ? `<circle cx="100" cy="70" r="58" fill="none" stroke="${g}" stroke-width="7"/>` : `<rect x="4" y="4" width="192" height="332" rx="22" fill="none" stroke="${g}" stroke-width="7"/>`) + extra;
  }
}

// estilos de las animaciones (una sola vez); quien pide menos movimiento las ve quietas
function estilos() {
  if (document.getElementById('avatar-css')) return;
  const st = document.createElement('style'); st.id = 'avatar-css';
  st.textContent = `.avatar{display:block;overflow:hidden}.av-chispa,.av-late,.av-onda,.av-flota,.av-brinca,.av-humo{transform-box:fill-box}
.av-anim .av-gira{animation:avGira 14s linear infinite;transform-box:view-box}.av-anim .av-gira.lento{animation-duration:26s}.av-anim .av-gira.reversa{animation-direction:reverse}
.av-anim .av-flota{animation:avFlota 3s ease-in-out infinite}.av-anim .av-brinca{animation:avFlota 1.6s ease-in-out infinite}
.av-anim .av-brilla{animation:avBrilla 2.2s ease-in-out infinite}.av-anim .av-chispa{transform-origin:center;animation:avChispa 1.8s ease-in-out infinite}
.av-anim .av-late{transform-origin:center;animation:avLate 2.6s ease-in-out infinite}.av-anim .av-humo{animation:avHumo 4s ease-in-out infinite}
.av-anim .av-onda{transform-origin:50% 0;animation:avOnda 3.4s ease-in-out infinite}.av-anim .av-estela{animation:avBrilla .8s linear infinite}
.av-anim .d1{animation-delay:-.6s}.av-anim .d2{animation-delay:-1.2s}
@keyframes avGira{to{transform:rotate(360deg)}}@keyframes avFlota{50%{transform:translateY(-4px)}}@keyframes avBrilla{50%{opacity:.45}}
@keyframes avChispa{0%,100%{transform:scale(.4);opacity:.3}50%{transform:scale(1.15);opacity:1}}@keyframes avLate{50%{transform:scale(1.06);opacity:.7}}
@keyframes avHumo{50%{transform:translateY(-6px);opacity:.5}}@keyframes avOnda{50%{transform:skewX(2.5deg) scaleX(1.02)}}
@media (prefers-reduced-motion:reduce){.avatar *{animation:none!important}}`;
  document.head.appendChild(st);
}
if (typeof document !== 'undefined') estilos();

// premios del jugador a partir de sus logros. L: {g: [...], monstruos: [...], tercia: [...]} con [icono, nombre, desc, valor, meta, ...];
// num(f): el número para los premios que crecen. Regresa {premios: {id: nivel}, titulos: [...], de: {id: [juego, logro]}}
function premiosDe(L, num, campeonatos, extra) {
  const premios = {}, titulos = [], de = {};
  for (const k in PREMIOS) for (const n in PREMIOS[k]) for (const id of PREMIOS[k][n]) de[id] = [k, n];
  for (const k in L) for (const x of L[k] || []) {
    const n = String(x[1]).startsWith('Platino') ? 'Platino' : x[1], ids = PREMIOS[k] && PREMIOS[k][n];
    if (!ids || !(x[3] >= x[4])) continue;
    for (const id of ids) premios[id] = 1;
    if (n === 'Platino' && TITULO_PLATINO[k]) titulos.push(TITULO_PLATINO[k]);
  }
  for (const id in CRECE) if (premios[id]) { const v = num(CRECE[id].f) | 0; premios[id] = CRECE[id].u.filter(u => v >= u).length || 1; }
  for (const t of campeonatos || []) titulos.push('campeon:' + t);
  for (const t of extra || []) if (TITULOS[t] || TITULO_NEMESIS.test(t)) titulos.push(t);
  return { premios, titulos, de };
}
function titulo(t, nombreT) {
  if (TITULOS[t]) return TITULOS[t];
  if (TITULO_NEMESIS.test(t || '')) return 'Némesis de ' + t.slice(8);
  const m = /^campeon:(.+)$/.exec(t || ''); return m ? 'Campeón ' + (nombreT ? nombreT(m[1]) : m[1]) : '';
}

window.Avatar = { dibujar, normalizar, soloGanado, deNombre, premiosDe, titulo, MARCAS, BASE, CAMPOS, ITEMS, SLOTS, FORMAS, TITULOS, PREMIOS, CRECE, PIEL, OJOS, PELO, ROPA, MAQ };
})();
