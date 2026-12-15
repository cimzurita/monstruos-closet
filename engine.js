// Monstruos del Clóset: reglas y computadora. Sin pantalla: lo usan la página y las simulaciones.
(function (root) {
'use strict';

// 21 cartas: el id es la posición en esta lista; el valor es el número de la carta
const VALUES = [10, 9, 8, 7, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 0];
const COUNT = {}; VALUES.forEach(v => { COUNT[v] = (COUNT[v] || 0) + 1; });
const KING = 0; // id del Rey Sombra
const CARDS = {
  10: { name: 'Rey Sombra', text: 'Si queda a la vista por cualquier motivo, quien lo tenía queda fuera de la ronda.' },
  9: { name: 'Coco Usurpador', text: 'Quien tenga al Rey Sombra lo cambia por tu carta.' },
  8: { name: 'Duende Cambiazo', text: 'Cambia tu carta con la de otro jugador.' },
  7: { name: 'Remolino de Calcetines', text: 'Todos regresan su carta al mazo, se baraja y se reparte otra vez.' },
  6: { name: 'Topo del Sótano', text: 'Ve la carta escondida y, si quieres, cámbiala por la tuya.' },
  5: { name: 'Bruja del Clóset', text: 'Un jugador (tú también) tira su carta sin efecto y roba otra.' },
  4: { name: 'Fantasma Sábana', text: 'Nadie te puede afectar hasta tu siguiente turno.' },
  3: { name: 'Bigotes Peleonero', text: 'Duelo secreto con otro jugador: quien tenga la carta menor queda fuera.' },
  2: { name: 'Ojo Curioso', text: 'Ve la carta de arriba del mazo y regrésala arriba, en medio o al fondo.' },
  1: { name: 'Pelusa Adivina', text: 'Adivina la carta de otro jugador (no se vale decir 1). Si aciertas, queda fuera.' },
  0: { name: 'La Lamparita', text: 'Al final de la ronda gana si otro jugador tiene al Rey Sombra; si nadie lo tiene, pierde.' }
};
// a quién se dirige cada carta: otro jugador, cualquiera (también tú) o nadie
const AIM = { 1: 'other', 3: 'other', 8: 'other', 5: 'any' };
const val = id => VALUES[id];
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
// el azar de la partida (barajar y quién empieza) sale de una semilla: con ella y las jugadas
// se puede repetir la partida exacta. La computadora usa Math.random: sus jugadas quedan anotadas.
function rand(S) {
  let t = (S.rs = (S.rs + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const goalFor = (n, opt) => (opt > 0 ? opt : n <= 3 ? 3 : 2);
const cname = id => CARDS[val(id)].name;

function newGame(seats, opt = {}) {
  const seed = Number.isInteger(opt.seed) ? opt.seed >>> 0 : Math.floor(Math.random() * 4294967296);
  const S = {
    players: seats.map(s => ({ name: s.name, color: s.color, kind: s.kind, diff: s.diff || 'normal', pid: s.pid || null, tokens: 0, hand: [], played: [], out: false, shield: false, feats: {}, golpes: {}, perdio: false, fueUltimo: false })),
    goal: goalFor(seats.length, opt.goal), round: 0, first: 0, you: opt.online ? -1 : 0, rs: seed | 0,
    online: !!opt.online, secs: opt.secs || 0, gid: Math.random().toString(36).slice(2, 8), tick: 0, log: [], phase: 'idle'
  };
  S.first = Math.floor(rand(S) * seats.length);
  // repetición: asientos, opciones, semilla y cada jugada en orden
  S.rec = { v: 1, seed, opt: { goal: S.goal, online: S.online, secs: S.secs },
    seats: seats.map(s => ({ name: s.name, color: s.color, kind: s.kind, diff: s.diff || 'normal', uid: s.uid || null })), acts: [] };
  newRound(S);
  return S;
}
// «Juegas» o «Lucía juega»: sin conexión, el jugador 0 eres tú
function A(S, i, you, other) { return i === S.you ? you : `${S.players[i].name} ${other}`; }
function N(S, i) { return i === S.you ? 'tú' : S.players[i].name; }
const andJoin = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
function addLog(S, t) { S.log.unshift(t); S.log = S.log.slice(0, 40); }
function secret(S, i, title, text, cards, duel) { S.secret[i] = { seq: ++S.secretSeq, title, text, cards: cards || [] }; if (duel) S.secret[i].duel = duel; }

function newRound(S) {
  S.round++;
  const deck = shuffle(S, [...Array(21).keys()]);
  S.players.forEach(p => { p.hand = []; p.played = []; p.out = false; p.shield = false; p.reserva = null; p.ultima = null; p.remolino = null; });
  S.aside = deck.pop();
  S.asideUp = S.players.length === 2 ? [deck.pop(), deck.pop()] : [];
  S.players.forEach(p => p.hand.push(deck.pop()));
  S.deck = deck; // la carta de arriba es la última
  S.know = S.players.map(() => ({}));            // know[observador][id] = jugador que la tiene
  S.nothave = S.players.map(() => S.players.map(() => [])); // números que se sabe que no tiene
  S.secret = S.players.map(() => null); S.secretSeq = S.secretSeq || 0;
  S.pending = null; S.last = null; S.result = null; S.turn = S.first; S.log = [];
  addLog(S, `Empieza la ronda ${S.round}.`);
  startTurn(S);
}
const alive = S => S.players.map((p, i) => i).filter(i => !S.players[i].out);
function nextAlive(S, i) { const n = S.players.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (!S.players[j].out) return j; } return i; }

function startTurn(S) {
  S.tick++;
  if (alive(S).length <= 1) return endRound(S);
  if (!S.deck.length) return endRound(S);
  const p = S.players[S.turn];
  p.shield = false;
  S.nothave.forEach(o => { o[S.turn] = []; }); // roba: lo que se sabía que no tenía ya no vale
  p.hand.push(S.deck.pop());
  S.phase = 'play';
}
function legalTargets(S, i, v) {
  const others = alive(S).filter(j => j !== i && !S.players[j].shield);
  if (AIM[v] === 'any') return [...others, i];
  if (AIM[v] === 'other') return others;
  return [];
}
// las cartas que quedan a la vista dejan de ser un secreto
function public_(S, id) { S.know.forEach(k => { delete k[id]; }); }
function giveTo(S, id, j) { S.know.forEach(k => { if (k[id] != null) k[id] = j; }); }
function forgetHolder(S, j) { S.know.forEach(k => { for (const id in k) if (k[id] === j) delete k[id]; }); S.nothave.forEach(o => { o[j] = []; }); }

// hazañas para los logros: cuántas veces le pasó algo a cada jugador en la partida
function feat(S, j, k) { const f = S.players[j].feats || (S.players[j].feats = {}); f[k] = (f[k] || 0) + 1; }
// golpes para los logros con los jefes: a quién dejó fuera o le tumbó algo cada jugador ({asiento: veces})
function golpe(S, j, k) { if (j === k) return; const g = S.players[j].golpes || (S.players[j].golpes = {}); g[k] = (g[k] || 0) + 1; }
function eliminate(S, j, why) {
  const p = S.players[j];
  p.out = true; p.shield = false;
  for (const id of p.hand) { p.played.push(id); public_(S, id); }
  p.hand = [];
  addLog(S, `${A(S, j, 'Quedas fuera', 'queda fuera')}${why ? ' ' + why : ''}.`);
}
// juega una carta; devuelve false si la jugada no es válida
function play(S, i, move) {
  if (S.phase !== 'play' || S.turn !== i) return false;
  const p = S.players[i], c = move && move.card;
  if (!p.hand.includes(c)) return false;
  const v = val(c), targets = legalTargets(S, i, v);
  p.ultima = v;   // la última carta que jugó en la ronda (para «Intocable»)
  let t = move.target;
  if (AIM[v]) {
    if (targets.length && !targets.includes(t)) return false;
    if (!targets.length) t = null;
  } else t = null;
  if (v === 1 && t != null && !(Number.isInteger(move.guess) && move.guess >= 0 && move.guess <= 10 && move.guess !== 1)) return false;
  if (S.rec) S.rec.acts.push(['p', i, c, t, v === 1 && t != null ? move.guess : null]);

  p.hand.splice(p.hand.indexOf(c), 1);
  p.played.push(c); public_(S, c);
  S.last = { p: i, card: c, t, guess: v === 1 ? move.guess : null, note: '' };
  S.phase = 'done';
  const me = p.hand[0], nm = CARDS[v].name;
  const say = (you, other) => addLog(S, A(S, i, you, other));
  const noOne = () => say(`Juegas ${nm}, pero no hay a quién: todos tienen escudo.`, `juega ${nm}, pero no hay a quién: todos tienen escudo.`);

  switch (v) {
    case 10:
      say(`Tiras al ${nm}.`, `tira al ${nm}.`);
      eliminate(S, i, 'por dejar al Rey Sombra a la vista');
      break;
    case 9: {
      const h = alive(S).find(j => j !== i && S.players[j].hand[0] === KING);
      if (h == null) { say(`Juegas ${nm}: nadie más tiene al Rey Sombra.`, `juega ${nm}: nadie más tiene al Rey Sombra.`); break; }
      if (S.players[h].shield) { say(`Juegas ${nm}, pero quien tiene al Rey Sombra tiene escudo.`, `juega ${nm}, pero quien tiene al Rey Sombra tiene escudo.`); break; }
      const q = S.players[h], old = p.hand[0];
      p.hand[0] = KING; q.hand[0] = old;
      forgetHolder(S, i); forgetHolder(S, h);
      S.know.forEach(k => { k[KING] = i; });   // todos vieron a dónde fue el Rey Sombra
      S.know[i][old] = h;
      addLog(S, `${A(S, i, 'Juegas', 'juega')} ${nm}: ${A(S, h, 'tenías', 'tenía')} al Rey Sombra y ahora ${i === S.you ? 'lo tienes tú' : 'lo tiene ' + S.players[i].name}.`);
      secret(S, i, 'Te quedaste con el Rey Sombra', `Le diste tu ${cname(old)} a ${q.name}.`, [KING]);
      secret(S, h, `${p.name} te quitó el Rey Sombra`, `A cambio te dio su ${cname(old)}.`, [old]);
      S.last.t = h;
      feat(S, i, 'coco');
      break;
    }
    case 8: {
      if (t == null) { noOne(); break; }
      const q = S.players[t];
      [p.hand[0], q.hand[0]] = [q.hand[0], p.hand[0]];
      // quien sabía qué tenía cada uno ahora sabe que lo tiene el otro
      const a = p.hand[0], b = q.hand[0];
      if (a === KING) feat(S, i, 'cambiazo');
      giveTo(S, a, i); giveTo(S, b, t);
      S.know[i][b] = t; S.know[t][a] = i;
      S.nothave.forEach(o => { const x = o[i]; o[i] = o[t]; o[t] = x; });
      addLog(S, `${A(S, i, 'Juegas', 'juega')} ${nm} y ${i === S.you ? 'cambias' : 'cambia'} de carta ${t === S.you ? 'contigo' : 'con ' + S.players[t].name}.`);
      secret(S, i, 'Cambio de cartas', `Le diste tu ${cname(b)} a ${S.players[t].name} y te quedaste con su ${cname(a)}.`, [a]);
      secret(S, t, `${S.players[i].name} cambió de carta contigo`, `Le diste tu ${cname(a)} y ahora tienes su ${cname(b)}.`, [b]);
      break;
    }
    case 7: {
      const who = alive(S).filter(j => !S.players[j].shield);
      for (const j of who) { S.deck.push(S.players[j].hand.pop()); forgetHolder(S, j); }
      shuffle(S, S.deck);
      for (const j of who) { S.players[j].hand.push(S.deck.pop()); S.players[j].remolino = S.players[j].hand[0]; }
      const safe = alive(S).filter(j => S.players[j].shield);
      say(`Juegas ${nm}: todos regresan su carta y reciben otra.`, `juega ${nm}: todos regresan su carta y reciben otra.`);
      if (safe.length) addLog(S, safe.length === 1 && safe[0] === S.you ? 'Conservas tu carta por tener escudo.' : `${andJoin(safe.map(j => N(S, j)))} ${safe.length > 1 ? 'conservan su carta' : 'conserva su carta'} por tener escudo.`);
      for (const j of who) secret(S, j, 'Remolino de Calcetines', 'Tu carta nueva:', [S.players[j].hand[0]]);
      break;
    }
    case 6:
      say(`Juegas ${nm} y ${i === S.you ? 'miras' : 'mira'} la carta escondida.`, `juega ${nm} y mira la carta escondida.`);
      if (S.aside == null) { addLog(S, 'Ya no hay carta escondida.'); break; }
      S.pending = { type: 'aside', p: i, card: S.aside };
      S.phase = 'decide';
      break;
    case 5: {
      const j = t;
      const q = S.players[j], old = q.hand.pop();
      q.played.push(old); public_(S, old); forgetHolder(S, j);
      addLog(S, `${A(S, i, 'Juegas', 'juega')} ${nm}: ${j === i ? (i === S.you ? 'tiras tu propia carta' : 'tira su propia carta') : A(S, j, 'tiras', 'tira')}: ${cname(old)} (${val(old)}).`);
      if (old === KING) { if (j !== i) feat(S, i, 'bruja10'); golpe(S, i, j); eliminate(S, j, 'por dejar al Rey Sombra a la vista'); break; }
      let nw = null;
      if (S.deck.length) nw = S.deck.pop();
      else if (S.aside != null) { nw = S.aside; S.aside = null; if (j === i) p.reserva = nw; }   // tomó la escondida con su propia Bruja
      if (nw == null) { golpe(S, i, j); eliminate(S, j, 'porque ya no hay cartas para robar'); break; }
      q.hand.push(nw);
      secret(S, j, 'Robaste otra carta', j === i ? 'Tu carta nueva:' : `${S.players[i].name} te hizo tirar tu carta. Tu carta nueva:`, [nw]);
      break;
    }
    case 4:
      p.shield = true;
      say(`Juegas ${nm}: tienes escudo hasta tu siguiente turno.`, `juega ${nm}: tiene escudo hasta su siguiente turno.`);
      break;
    case 3: {
      if (t == null) { noOne(); break; }
      const q = S.players[t], mv = val(me), tv = val(q.hand[0]);
      addLog(S, t === S.you ? `${p.name} te reta a un duelo con ${nm}.` : `${A(S, i, 'Retas', 'reta')} a ${q.name} a un duelo con ${nm}.`);
      const res = mv === tv ? 'tie' : mv > tv ? 'win' : 'lose', inv = { tie: 'tie', win: 'lose', lose: 'win' };
      secret(S, i, `Duelo con ${q.name}`, `${q.name} tiene ${cname(q.hand[0])} (${tv}); tú, ${cname(me)} (${mv}).`, [q.hand[0]], { mine: me, theirs: q.hand[0], foe: q.name, res });
      secret(S, t, `Duelo con ${p.name}`, `${p.name} tiene ${cname(me)} (${mv}); tú, ${cname(q.hand[0])} (${tv}).`, [me], { mine: q.hand[0], theirs: me, foe: p.name, res: inv[res] });
      if (mv === tv) { addLog(S, 'Empate: nadie queda fuera.'); S.know[i][q.hand[0]] = t; S.know[t][me] = i; S.last.note = 'tie'; }
      else if (mv > tv) { golpe(S, i, t); eliminate(S, t, 'en el duelo'); S.last.note = 'win'; duelFeats(S, i, mv, t, tv); }
      else { golpe(S, t, i); eliminate(S, i, 'en el duelo'); S.last.note = 'lose'; duelFeats(S, t, tv, i, mv); }
      break;
    }
    case 2:
      say(`Juegas ${nm} y ${i === S.you ? 'miras' : 'mira'} la carta de arriba del mazo.`, `juega ${nm} y mira la carta de arriba del mazo.`);
      if (!S.deck.length) { addLog(S, 'El mazo está vacío.'); break; }
      S.pending = { type: 'top', p: i, card: S.deck[S.deck.length - 1] };
      S.phase = 'decide';
      break;
    case 1: {
      if (t == null) { noOne(); break; }
      const g = move.guess, q = S.players[t], hit = val(q.hand[0]) === g;
      addLog(S, `${A(S, i, 'Juegas', 'juega')} ${nm}: «¿${t === S.you ? 'tienes' : 'tiene ' + q.name} ${g === 0 ? 'La Lamparita' : 'el ' + g}?»`);
      if (hit) { S.last.note = 'hit'; feat(S, i, 'pelusa'); if (g === 10) feat(S, i, 'pelusa10'); golpe(S, i, t); eliminate(S, t, 'por la adivinanza'); }
      else { S.last.note = 'miss'; addLog(S, '¡No!'); S.nothave.forEach(o => { if (!o[t].includes(g)) o[t].push(g); }); }
      break;
    }
    case 0:
      say(`Juegas ${nm}. No pasa nada.`, `juega ${nm}. No pasa nada.`);
      break;
  }
  return true;
}
// respuesta a la carta 6 ({swap}) o a la 2 ({pos: 'top'|'middle'|'bottom'})
function decide(S, i, d) {
  if (S.phase !== 'decide' || !S.pending || S.pending.p !== i) return false;
  const pd = S.pending, p = S.players[i];
  if (S.rec) S.rec.acts.push(['d', i, pd.type === 'aside' ? (d && d.swap ? 1 : 0) : (d && ['middle', 'bottom'].includes(d.pos) ? d.pos : 'top')]);
  if (pd.type === 'aside') {
    if (d && d.swap) { [p.hand[0], S.aside] = [S.aside, p.hand[0]]; addLog(S, `${A(S, i, 'Cambias tu carta', 'cambia su carta')} por la escondida.`); }
    else addLog(S, `${A(S, i, 'Te quedas con tu carta', 'se queda con su carta')}.`);
  } else {
    const id = S.deck.pop(), pos = d && d.pos;
    if (pos === 'bottom') S.deck.unshift(id);
    else if (pos === 'middle') S.deck.splice(Math.floor(S.deck.length / 2), 0, id);
    else S.deck.push(id);
    addLog(S, `${A(S, i, 'Regresas', 'regresa')} la carta al mazo.`);
  }
  S.pending = null; S.phase = 'done';
  return true;
}
// duelo: ganar con el 1 o perder con el 9, se haya retado o no
function duelFeats(S, w, wv, l, lv) { if (wv === 1) feat(S, w, 'duelo1'); if (lv === 9) feat(S, l, 'duelo9'); }
function endTurn(S) {
  if (S.phase !== 'done') return false;
  if (S.rec) S.rec.acts.push(['e']);
  S.turn = nextAlive(S, S.turn);
  startTurn(S);
  return true;
}
function endRound(S) {
  const al = alive(S);
  let winners, why;
  if (al.length === 1) { winners = al; why = 'last'; }
  else {
    const hv = j => val(S.players[j].hand[0]);
    const z = al.find(j => hv(j) === 0), k = al.find(j => hv(j) === 10);
    if (z != null && k != null) { winners = [z]; why = 'lamp'; }
    else {
      const top = Math.max(...al.map(hv));
      winners = al.filter(j => hv(j) === top); why = 'high';
      if (winners.length > 1) {
        const best = j => Math.max(-1, ...S.players[j].played.map(val));
        const b = Math.max(...winners.map(best));
        winners = winners.filter(j => best(j) === b); why = 'tie';
      }
    }
  }
  winners.forEach(j => {
    const pl = S.players[j], h = pl.hand[0];
    pl.tokens++;
    if (h != null) { feat(S, j, 'c' + val(h)); if (h === pl.reserva) feat(S, j, 'reserva'); if (h === pl.remolino) feat(S, j, 'remolino'); }
    if (why === 'last') feat(S, j, 'ultimo');
    if (pl.ultima === 4) feat(S, j, 'intocable');
  });
  S.players.forEach((pl, j) => { if (!winners.includes(j)) pl.perdio = true; });
  // quien queda con menos lunas que alguien más va último (para «Remontada»)
  const lunas = S.players.map(pl => pl.tokens), menos = Math.min(...lunas);
  if (menos < Math.max(...lunas)) S.players.forEach(pl => { if (pl.tokens === menos) pl.fueUltimo = true; });
  S.result = { winners, why, round: S.round };
  S.first = winners[0];
  const champ = S.players.map((p, j) => j).filter(j => S.players[j].tokens >= S.goal);
  S.phase = champ.length ? 'over' : 'roundEnd';
  S.winner = champ.length ? champ.sort((a, b) => S.players[b].tokens - S.players[a].tokens)[0] : null;
  if (S.winner != null) { const w = S.players[S.winner]; if (!w.perdio) feat(S, S.winner, 'perfecta'); if (w.fueUltimo) feat(S, S.winner, 'remonta'); }
  S.tick++;
}
function nextRound(S) { if (S.phase !== 'roundEnd') return false; if (S.rec) S.rec.acts.push(['n']); newRound(S); return true; }

/* ---------- repeticiones ---------- */
function applyAct(S, a) {
  if (!Array.isArray(a)) return false;
  switch (a[0]) {
    case 'p': return play(S, a[1], { card: a[2], target: a[3], guess: a[4] });
    case 'd': return decide(S, a[1], typeof a[2] === 'string' ? { pos: a[2] } : { swap: !!a[2] });
    case 'e': return endTurn(S);
    case 'n': return nextRound(S);
  }
  return false;
}
function replayStart(rec) {
  if (!rec || !Array.isArray(rec.seats) || !Array.isArray(rec.acts)) throw new Error('Repetición sin datos');
  return newGame(rec.seats, Object.assign({}, rec.opt, { seed: rec.seed }));
}
// estado después de las primeras `upto` jugadas (todas si no se indica)
function replay(rec, upto) {
  const S = replayStart(rec), n = upto == null ? rec.acts.length : Math.min(upto, rec.acts.length);
  for (let k = 0; k < n; k++) if (!applyAct(S, rec.acts[k])) { S.broken = k; break; }
  return S;
}
// pasos que vale la pena mostrar: se omite el cambio de turno que solo pasa al siguiente jugador
function replaySteps(rec) {
  const S = replayStart(rec), stops = [0];
  for (let k = 0; k < rec.acts.length; k++) {
    const a = rec.acts[k];
    if (!applyAct(S, a)) break;
    if (!(a[0] === 'e' && S.phase === 'play')) stops.push(k + 1);
  }
  return stops;
}

/* ---------- computadora ---------- */
const FORGET = { facil: 0.35, normal: 0.1, dificil: 0 };
// cartas cuyo lugar no conoce el jugador i
function unseen(S, i) {
  const vis = new Set(S.players[i].hand);
  S.players.forEach(p => p.played.forEach(id => vis.add(id)));
  S.asideUp.forEach(id => vis.add(id));
  for (const id in S.know[i]) vis.add(+id);
  return [...Array(21).keys()].filter(id => !vis.has(id));
}
// probabilidad de cada número en la mano de t, según lo que sabe i
function dist(S, i, t) {
  for (const id in S.know[i]) if (S.know[i][id] === t && S.players[t].hand.includes(+id)) return { [val(+id)]: 1 };
  const no = S.nothave[i][t], pool = unseen(S, i).filter(id => !no.includes(val(id)));
  // la Perfecta deduce: quien ya jugó en esta ronda casi siempre se quedó con la carta más alta
  const bias = S.players[i].diff === 'dificil' && S.players[t].played.length ? 0.15 : 0;
  const w = id => 1 + bias * val(id), tot = pool.reduce((a, id) => a + w(id), 0);
  const d = {};
  pool.forEach(id => { d[val(id)] = (d[val(id)] || 0) + w(id) / tot; });
  return d;
}
const mean = d => Object.entries(d).reduce((a, [v, p]) => a + v * p, 0);
const pLess = (d, x) => Object.entries(d).reduce((a, [v, p]) => a + (+v < x ? p : 0), 0);
const pMore = (d, x) => Object.entries(d).reduce((a, [v, p]) => a + (+v > x ? p : 0), 0);
function botMove(S, i) {
  const me = S.players[i];
  if (FORGET[me.diff]) for (const id in S.know[i]) if (Math.random() < FORGET[me.diff]) delete S.know[i][id];
  const [a, b] = me.hand, un = unseen(S, i);
  const avgUnseen = un.length ? un.reduce((s, id) => s + val(id), 0) / un.length : 5;
  const late = 1 - S.deck.length / 19;
  // probabilidad de que otro jugador vivo tenga al Rey Sombra
  const kingElsewhere = me.hand.includes(KING) ? 0 : S.players.some(p => p.played.includes(KING)) ? 0
    : (() => { const al = alive(S).filter(j => j !== i); return Math.min(1, al.reduce((s, j) => s + (dist(S, i, j)[10] || 0), 0)); })();
  const keepScore = kv => (kv === 0 ? 10.5 * kingElsewhere : kv) * (0.5 + late);
  const opts = [];
  for (const [c, k] of [[a, b], [b, a]]) {
    const v = val(c), kv = val(k), base = keepScore(kv);
    if (v === 10) { opts.push({ card: c, score: -1000 }); continue; }
    const targets = legalTargets(S, i, v);
    const add = (score, extra) => opts.push(Object.assign({ card: c, score: base + score }, extra));
    if (v === 1 && targets.length) {
      for (const t of targets) {
        const d = dist(S, i, t); let g = 2, best = -1;
        for (const [x, p] of Object.entries(d)) if (+x !== 1 && p > best) { best = p; g = +x; }
        add(best * 8, { target: t, guess: g });
      }
    } else if (v === 3 && targets.length) {
      for (const t of targets) { const d = dist(S, i, t); add(pLess(d, kv) * 8 - pMore(d, kv) * 12, { target: t }); }
    } else if (v === 8 && targets.length) {
      for (const t of targets) { const d = dist(S, i, t); add((mean(d) - kv) * (0.5 + late) + (d[10] || 0) * 2 - (kv === 10 ? 50 : 0), { target: t }); }
    } else if (v === 5) {
      for (const t of targets) {
        if (t === i) add(kv === 10 ? -100 : (avgUnseen - kv) * 0.6, { target: t });
        else { const d = dist(S, i, t); add((d[10] || 0) * 12 + pMore(d, 5) * 1.5 + 0.5, { target: t }); }
      }
    } else if (AIM[v]) add(0, { target: null });
    else if (v === 9) add(kingElsewhere * (10 - kv) * (0.4 + late) - (kv === 0 ? 6 : 0), {});
    else if (v === 7) add((avgUnseen - kv) * 0.5, {});
    else if (v === 6) add(un.length ? un.reduce((s, id) => s + Math.max(val(id), kv) - kv, 0) / un.length * 0.6 : 0, {});
    else if (v === 4) add(1.5 + kv * 0.15, {});
    else if (v === 2) add(0.8, {});
    else add(0.3, {});
  }
  const noise = me.diff === 'dificil' ? 0.2 : me.diff === 'normal' ? 0.8 : 2;
  opts.forEach(o => { o.score += Math.random() * noise; });
  let ok = opts.filter(o => o.score > -500);
  if (!ok.length) ok = opts;
  if (me.diff === 'facil' && Math.random() < 0.3) return clean(pick(ok));
  return clean(ok.sort((x, y) => y.score - x.score)[0]);
}
function clean(o) { return { card: o.card, target: o.target == null ? null : o.target, guess: o.guess == null ? null : o.guess }; }
function botDecide(S, i) {
  const pd = S.pending, mine = val(S.players[i].hand[0]), seen = val(pd.card);
  if (pd.type === 'aside') return { swap: seen > mine && !(mine === 0 && seen !== 10) };
  // la carta de arriba la roba el siguiente: si es buena, al fondo
  return { pos: seen >= 5 ? 'bottom' : 'top' };
}
// jugada automática cuando a una persona se le acaba el tiempo
function autoMove(S, i) {
  const h = S.players[i].hand, c = val(h[0]) === 10 ? h[1] : val(h[1]) === 10 ? h[0] : (val(h[0]) <= val(h[1]) ? h[0] : h[1]);
  const ts = legalTargets(S, i, val(c));
  return { card: c, target: ts.length ? pick(ts) : null, guess: pick([0, 2, 3, 4, 5, 6, 7, 8, 9, 10]) };
}

/* ---------- lo que ve cada asiento ---------- */
// all: todas las cartas a la vista (repeticiones)
function view(S, seat, all) {
  const n = S.players.length, rot = j => (j == null ? null : (j - seat + n) % n), open = all || S.phase === 'roundEnd' || S.phase === 'over';
  const players = [];
  for (let k = 0; k < n; k++) {
    const q = (k + seat) % n, p = S.players[q];
    players.push({
      name: p.name, color: p.color, kind: p.kind === 'bot' ? 'bot' : 'human', diff: p.diff, me: q === seat, tokens: p.tokens, out: p.out, shield: p.shield,
      played: [...p.played], hand: q === seat || open ? [...p.hand] : p.hand.map(() => -1)
    });
  }
  const know = [], nothave = [];
  if (S.know[seat]) for (const id in S.know[seat]) { const h = S.know[seat][id]; if (h !== seat && S.players[h] && S.players[h].hand.includes(+id)) know.push({ p: rot(h), card: +id }); }
  if (S.nothave[seat]) S.nothave[seat].forEach((vs, h) => { if (vs.length && h !== seat && !S.players[h].out) nothave.push({ p: rot(h), values: [...vs] }); });
  const pd = S.pending;
  return {
    gid: S.gid, tick: S.tick, round: S.round, goal: S.goal, phase: S.phase, turn: rot(S.turn), online: S.online, secs: S.secs,
    players, deck: S.deck.length, aside: open ? S.aside : (S.aside == null ? null : -1), asideUp: [...S.asideUp], log: S.log.slice(0, 8),
    last: S.last ? { p: rot(S.last.p), card: S.last.card, t: rot(S.last.t), guess: S.last.guess, note: S.last.note } : null,
    pending: pd ? { p: rot(pd.p), type: pd.type, card: pd.p === seat || all ? pd.card : -1 } : null,
    secret: all ? null : S.secret[seat] || null, know, nothave,
    result: S.result ? { winners: S.result.winners.map(rot), why: S.result.why, round: S.result.round } : null,
    winner: rot(S.winner)
  };
}

const api = { VALUES, COUNT, CARDS, KING, AIM, val, newGame, newRound, nextRound, play, decide, endTurn, legalTargets, botMove, botDecide, autoMove, view, goalFor, replay, replaySteps };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.MC = api;
})(typeof window !== 'undefined' ? window : globalThis);
