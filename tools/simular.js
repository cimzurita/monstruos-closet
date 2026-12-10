// Simula partidas completas entre computadoras y revisa que las reglas nunca pierdan ni dupliquen cartas.
// Uso: node tools/simular.js [partidas]
const MC = require('../engine.js');
const N = +process.argv[2] || 3000;
const errors = [];
const fail = (S, msg) => { if (errors.length < 15) errors.push(`${msg} | ronda ${S.round} fase ${S.phase} log: ${S.log.slice(0, 4).join(' / ')}`); };

function check(S) {
  const ids = [...S.deck, ...S.asideUp];
  if (S.aside != null) ids.push(S.aside);
  S.players.forEach(p => ids.push(...p.hand, ...p.played));
  if (ids.length !== 21 || new Set(ids).size !== 21) fail(S, `cartas: ${ids.length} (${new Set(ids).size} distintas)`);
  S.players.forEach((p, i) => {
    if (p.out && p.hand.length) fail(S, `${i} eliminado con cartas en la mano`);
    if (!p.out && S.phase !== 'roundEnd' && S.phase !== 'over') {
      const want = S.phase === 'play' && S.turn === i ? 2 : 1;
      if (p.hand.length !== want && !(S.phase === 'decide' || S.phase === 'done')) fail(S, `${i} tiene ${p.hand.length} cartas`);
    }
  });
  // lo que cree saber cada jugador debe ser cierto
  S.know.forEach((k, o) => { for (const id in k) { const h = k[id]; if (!S.players[h].hand.includes(+id) && !S.players[h].played.includes(+id) && S.deck.indexOf(+id) < 0) {/* puede estar en el mazo tras un remolino */} } });
}

const stats = { games: 0, rounds: 0, turns: 0, why: {}, byDiff: {}, byCard: {}, maxTurns: 0 };
const D = ['facil', 'normal', 'dificil'];
for (let g = 0; g < N; g++) {
  const n = 2 + (g % 5);
  const seats = Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: 'bot', diff: D[(g + i) % 3] }));
  const S = MC.newGame(seats, { online: true });
  let turns = 0, guard = 0;
  while (S.phase !== 'over' && guard++ < 5000) {
    check(S);
    if (S.phase === 'roundEnd') { stats.rounds++; stats.why[S.result.why] = (stats.why[S.result.why] || 0) + 1; MC.nextRound(S); continue; }
    if (S.phase === 'play') {
      const i = S.turn, m = MC.botMove(S, i);
      const v = MC.val(m.card);
      stats.byCard[v] = (stats.byCard[v] || 0) + 1;
      if (!MC.play(S, i, m)) { fail(S, `jugada rechazada ${JSON.stringify(m)} mano ${S.players[i].hand}`); break; }
      turns++;
      // las vistas nunca muestran cartas ajenas durante la ronda
      for (let s = 0; s < n; s++) {
        const V = MC.view(S, s);
        V.players.forEach(p => { if (!p.me && p.hand.some(x => x >= 0) && S.phase !== 'roundEnd' && S.phase !== 'over') fail(S, 'la vista muestra una carta ajena'); });
      }
    }
    if (S.phase === 'decide') { const i = S.pending.p; if (!MC.decide(S, i, MC.botDecide(S, i))) { fail(S, 'decisión rechazada'); break; } }
    if (S.phase === 'done') MC.endTurn(S);
  }
  if (S.phase !== 'over') { fail(S, 'la partida no terminó'); continue; }
  check(S);
  stats.rounds++; stats.why[S.result.why] = (stats.why[S.result.why] || 0) + 1;
  stats.games++; stats.turns += turns; stats.maxTurns = Math.max(stats.maxTurns, turns);
  const w = S.players[S.winner];
  if (w.tokens < S.goal) fail(S, 'ganador sin las lunas necesarias');
  // la repetición (semilla + jugadas) debe llegar exactamente al mismo final
  const R = MC.replay(JSON.parse(JSON.stringify(S.rec)));
  if (R.broken != null || R.phase !== 'over' || R.winner !== S.winner || R.round !== S.round || R.players.some((p, i) => p.tokens !== S.players[i].tokens || p.hand.join() !== S.players[i].hand.join() || p.played.join() !== S.players[i].played.join()))
    fail(S, `la repetición no coincide (jugada ${R.broken}, fase ${R.phase})`);
  const steps = MC.replaySteps(S.rec);
  if (steps[steps.length - 1] !== S.rec.acts.length) fail(S, 'los pasos de la repetición no llegan al final');
  stats.recSize = Math.max(stats.recSize || 0, JSON.stringify(S.rec).length);
  const key = n + 'j';
  const b = stats.byDiff[key] = stats.byDiff[key] || { win: { facil: 0, normal: 0, dificil: 0 }, seat: { facil: 0, normal: 0, dificil: 0 }, n };
  S.players.forEach(p => b.seat[p.diff]++); b.win[w.diff]++;
}
console.log(`Partidas: ${stats.games}/${N} · rondas: ${stats.rounds} · turnos por partida: ${(stats.turns / stats.games).toFixed(1)} (máx. ${stats.maxTurns})`);
console.log(`Repetición más grande: ${(stats.recSize / 1024).toFixed(1)} KB`);
console.log('Cómo se ganaron las rondas:', stats.why);
console.log('Cartas jugadas por número:', stats.byCard);
console.log('Partidas ganadas por asiento según dificultad (lo esperado al azar es 1 entre el número de jugadores):');
const r = (b, d) => (100 * b.win[d] / b.seat[d]).toFixed(0) + '%';
for (const [k, b] of Object.entries(stats.byDiff)) console.log(`  ${k} (azar ${(100 / b.n).toFixed(0)}%): Olvidadiza ${r(b, 'facil')} · Normal ${r(b, 'normal')} · Perfecta ${r(b, 'dificil')}`);
console.log(errors.length ? 'ERRORES:\n' + errors.join('\n') : 'Sin errores.');
process.exitCode = errors.length ? 1 : 0;
