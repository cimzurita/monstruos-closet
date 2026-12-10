// Chat de voz para las salas en línea de Monstruos del Clóset y Tercia.
// El mismo archivo sirve a los dos juegos: cópialo igual en los dos repositorios.
// Al entrar a una sala el micrófono queda abierto (con botón para silenciarlo) y cada quien puede
// dejar de escuchar a otros. Cada celular manda su voz directo a los demás con PeerJS (malla);
// el anfitrión solo lleva la lista de quién está en la voz y la reparte.
(function () {
'use strict';
const V = {
  peer: null, yo: '', anfitrion: false, enviar: null, difundir: null, nombre: '',
  stream: null, pidiendo: null, sinMic: '', mute: false,
  lista: [],                 // [{id, nombre, mic, mute}] tal como la reparte el anfitrión
  roster: new Map(),         // solo el anfitrión
  llamadas: new Map(),       // id → {call, audio}
  callados: new Set(),       // nombres que no quiero escuchar (dura mientras la página esté abierta)
  bloqueado: false, activo: false
};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ID = x => typeof x === 'string' && x.length > 0 && x.length <= 80 ? x : null;

/* ---------- micrófono ---------- */
async function pedirMic() {
  if (V.stream) return V.stream;
  if (V.pidiendo) return V.pidiendo;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { V.sinMic = 'Este navegador no permite usar el micrófono.'; return null; }
  V.pidiendo = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false })
    .then(s => { V.stream = s; V.sinMic = ''; s.getAudioTracks().forEach(t => { t.enabled = !V.mute; }); return s; })
    .catch(e => { V.sinMic = e && e.name === 'NotAllowedError' ? 'No diste permiso al micrófono: solo escuchas.' : 'No se encontró micrófono: solo escuchas.'; return null; })
    .finally(() => { V.pidiendo = null; });
  return V.pidiendo;
}
function soltarMic() { if (V.stream) V.stream.getTracks().forEach(t => t.stop()); V.stream = null; }

/* ---------- entrar y salir ---------- */
// o: {peer, anfitrion, nombre, enviar(msg) (invitado: al anfitrión), difundir(msg) (anfitrión: a todos)}
async function conectar(o) {
  desconectar(true);
  Object.assign(V, { peer: o.peer, yo: o.peer.id, anfitrion: !!o.anfitrion, enviar: o.enviar || null, difundir: o.difundir || null, nombre: String(o.nombre || '').slice(0, 24), activo: true, lista: [] });
  V.roster = new Map();
  o.peer.on('call', alLlamar);
  montar(); pintar();
  await pedirMic();
  if (!V.activo || V.peer !== o.peer) return;
  // con micrófono nuevo hay que volver a llamar a todos
  cerrarLlamadas();
  anunciar();
}
function desconectar(seguir) {
  if (V.peer) try { V.peer.off('call', alLlamar); } catch (e) {}
  cerrarLlamadas();
  V.peer = null; V.activo = false; V.lista = []; V.roster = new Map();
  if (!seguir) soltarMic();
  pintar();
}
function cerrarLlamadas() {
  V.llamadas.forEach(x => { try { x.call.close(); } catch (e) {} if (x.audio) { x.audio.srcObject = null; x.audio.remove(); } });
  V.llamadas.clear();
}
function anunciar() {
  if (!V.activo) return;
  const m = { type: 'voz', nombre: V.nombre, mic: !!V.stream, mute: V.mute };
  if (V.anfitrion) deInvitado(V.yo, m);
  else if (V.enviar) try { V.enviar(m); } catch (e) {}
}

/* ---------- anfitrión: lleva la lista ---------- */
function deInvitado(id, m) {
  if (!V.activo || !V.anfitrion || !ID(id) || !m || typeof m !== 'object') return;
  V.roster.set(id, { id, nombre: String(m.nombre || 'Jugador').slice(0, 24), mic: m.mic === true, mute: m.mute === true });
  repartir();
}
function quitar(id) { if (V.anfitrion && V.roster.delete(id)) repartir(); }
function repartir() {
  if (!V.activo || !V.anfitrion) return;
  const lista = [...V.roster.values()];
  if (V.difundir) try { V.difundir({ type: 'voz-lista', lista }); } catch (e) {}
  aplicar(lista);
}

/* ---------- todos: llamar a quien falte ---------- */
function lista(m) {
  if (!V.activo || V.anfitrion || !m || !Array.isArray(m.lista)) return;
  aplicar(m.lista.slice(0, 8).filter(p => p && ID(p.id)).map(p => ({ id: p.id, nombre: String(p.nombre || 'Jugador').slice(0, 24), mic: p.mic === true, mute: p.mute === true })));
}
// entre dos, llama quien tiene micrófono; si los dos tienen, el de id menor
const debeLlamar = (yo, otro) => !!V.stream && (!otro.mic || V.yo < otro.id);
function aplicar(l) {
  V.lista = l;
  const ids = new Set(l.map(p => p.id));
  V.llamadas.forEach((x, id) => { if (!ids.has(id)) cerrar(id); });
  if (ids.has(V.yo)) l.forEach(p => { if (p.id !== V.yo && !V.llamadas.has(p.id) && debeLlamar(V.yo, p)) llamar(p.id); });
  pintar();
}
function llamar(id) {
  if (!V.peer || !V.stream || V.peer.destroyed) return;
  let call;
  try { call = V.peer.call(id, V.stream, { metadata: { voz: 1 } }); } catch (e) { return; }
  if (call) atender(call);
}
function alLlamar(call) {
  if (!V.activo || !(call.metadata && call.metadata.voz)) return;
  try { call.answer(V.stream || undefined); } catch (e) { return; }
  atender(call);
}
function atender(call) {
  const id = call.peer, viejo = V.llamadas.get(id);
  if (viejo && viejo.call !== call) { try { viejo.call.close(); } catch (e) {} if (viejo.audio) viejo.audio.remove(); }
  const x = { call, audio: null };
  V.llamadas.set(id, x);
  call.on('stream', s => {
    if (V.llamadas.get(id) !== x) return;
    if (!x.audio) { x.audio = document.createElement('audio'); x.audio.autoplay = true; x.audio.setAttribute('playsinline', ''); x.audio.hidden = true; document.body.append(x.audio); }
    x.audio.srcObject = s;
    x.audio.muted = V.callados.has(nombreDe(id));
    x.audio.play().then(() => { if (V.bloqueado) { V.bloqueado = false; pintar(); } }).catch(e => { if (e && e.name === 'NotAllowedError') { V.bloqueado = true; pintar(); } });
    pintar();
  });
  const fin = () => {
    if (V.llamadas.get(id) !== x) return;
    cerrar(id);
    // si se cayó pero sigue en la lista, se vuelve a llamar
    const p = V.lista.find(p => p.id === id);
    if (V.activo && p && debeLlamar(V.yo, p)) setTimeout(() => { if (V.activo && !V.llamadas.has(id) && V.lista.some(q => q.id === id)) llamar(id); }, 1500);
    pintar();
  };
  call.on('close', fin); call.on('error', fin);
}
function cerrar(id) {
  const x = V.llamadas.get(id);
  if (!x) return;
  V.llamadas.delete(id);
  try { x.call.close(); } catch (e) {}
  if (x.audio) { x.audio.srcObject = null; x.audio.remove(); }
}
const nombreDe = id => (V.lista.find(p => p.id === id) || {}).nombre || '';
const oyendo = id => { const x = V.llamadas.get(id); return !!(x && x.audio && x.audio.srcObject); };

/* ---------- controles ---------- */
async function alternarMute() {
  if (!V.stream) {             // sin micrófono: se vuelve a pedir
    V.mute = false; await pedirMic();
    if (V.stream && V.activo) { cerrarLlamadas(); anunciar(); }
    pintar(); return;
  }
  V.mute = !V.mute;
  V.stream.getAudioTracks().forEach(t => { t.enabled = !V.mute; });
  anunciar(); pintar();
}
function alternarCallar(nombre) {
  if (V.callados.has(nombre)) V.callados.delete(nombre); else V.callados.add(nombre);
  V.llamadas.forEach((x, id) => { if (x.audio) x.audio.muted = V.callados.has(nombreDe(id)); });
  pintar();
}
function desbloquear() {
  V.llamadas.forEach(x => { if (x.audio) x.audio.play().catch(() => {}); });
  V.bloqueado = false; pintar();
}

/* ---------- vista ---------- */
const CSS = `
.vz{position:fixed;right:max(8px,env(safe-area-inset-right));top:50%;transform:translateY(-50%);z-index:14;display:flex;flex-direction:column;gap:6px}
.vz[hidden],.vz [hidden]{display:none}
.vz button{width:42px;height:42px;border-radius:50%;border:2px solid #ffffff40;background:#000a;color:#fff;font-size:20px;display:grid;place-items:center;cursor:pointer;box-shadow:0 3px 0 #0006;position:relative}
.vz button.off{background:#b3261e;border-color:#ff8a80}
.vz button .n{position:absolute;right:-4px;top:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--acc,#ffcc33);color:#17131f;font:700 11px/18px sans-serif}
.vz .aviso{background:var(--acc,#ffcc33);color:#17131f;font-size:16px}
.vzp{position:fixed;right:max(58px,calc(env(safe-area-inset-right) + 58px));top:50%;transform:translateY(-50%);z-index:14;width:min(280px,calc(100vw - 80px));background:#17131ff2;color:#fff;border:1px solid #ffffff30;border-radius:14px;padding:10px 12px;box-shadow:0 8px 24px #0008}
.vzp[hidden]{display:none}
.vzp h3{margin:0 0 6px;font-size:16px}
.vzp ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.vzp li{display:flex;align-items:center;gap:8px;min-height:36px}
.vzp li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vzp li small{color:#ffffffa0}
.vzp li button{border:1px solid #ffffff40;background:#ffffff14;color:#fff;border-radius:10px;padding:6px 10px;font:inherit;font-size:13px;cursor:pointer}
.vzp li button.on{background:#b3261e;border-color:#ff8a80}
.vzp p{margin:8px 0 0;font-size:13px;color:#ffffffb0}
`;
function montar() {
  if ($('vzBar')) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const d = document.createElement('div');
  d.innerHTML = `<div class="vz" id="vzBar" hidden>
    <button id="vzMic" aria-label="Silenciar mi micrófono">🎙</button>
    <button id="vzGente" aria-label="Voz: quién está" aria-expanded="false">👥<b class="n" id="vzN"></b></button>
    <button id="vzOir" class="aviso" hidden aria-label="Activar el sonido de la voz">🔈</button>
  </div>
  <div class="vzp" id="vzPanel" hidden role="dialog" aria-label="Chat de voz"><h3>Chat de voz</h3><ul id="vzLista"></ul><p id="vzNota"></p></div>`;
  while (d.firstElementChild) document.body.append(d.firstElementChild);
  $('vzMic').onclick = alternarMute;
  $('vzOir').onclick = desbloquear;
  $('vzGente').onclick = () => { const p = $('vzPanel'); p.hidden = !p.hidden; $('vzGente').setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) desbloquear(); pintar(); };
  $('vzLista').addEventListener('click', e => {
    const b = e.target.closest('button[data-vz]');
    if (!b) return;
    if (b.dataset.vz === 'yo') alternarMute(); else alternarCallar(b.dataset.vz);
  });
  document.addEventListener('click', e => { const p = $('vzPanel'); if (p && !p.hidden && !e.composedPath().some(n => n.id === 'vzPanel' || n.id === 'vzBar')) { p.hidden = true; $('vzGente').setAttribute('aria-expanded', 'false'); } });
}
function pintar() {
  const bar = $('vzBar');
  if (!bar) return;
  bar.hidden = !V.activo || !!(document.body.classList.contains('jrep'));
  if (!V.activo) { $('vzPanel').hidden = true; return; }
  mudar();
  const mic = $('vzMic'), apagado = !V.stream || V.mute;
  mic.textContent = !V.stream ? '🚫' : V.mute ? '🔇' : '🎙';
  mic.classList.toggle('off', apagado);
  mic.setAttribute('aria-label', !V.stream ? 'Sin micrófono: tocar para volver a intentar' : V.mute ? 'Activar mi micrófono' : 'Silenciar mi micrófono');
  const otros = V.lista.filter(p => p.id !== V.yo);
  $('vzN').textContent = otros.length ? String(otros.length) : '';
  $('vzN').hidden = !otros.length;
  $('vzOir').hidden = !V.bloqueado;
  if ($('vzPanel').hidden) return;
  const fila = p => {
    if (p.id === V.yo) return `<li><span>Tú ${!V.stream ? '<small>· sin micrófono</small>' : ''}</span>${V.stream ? `<button data-vz="yo" class="${V.mute ? 'on' : ''}">${V.mute ? '🔇 Silenciado' : '🎙 Abierto'}</button>` : ''}</li>`;
    const callado = V.callados.has(p.nombre);
    const estado = !p.mic ? 'sin micrófono' : p.mute ? 'se silenció' : oyendo(p.id) ? '' : 'conectando…';
    return `<li><span>${esc(p.nombre)} ${estado ? `<small>· ${estado}</small>` : ''}</span>${p.mic ? `<button data-vz="${esc(p.nombre)}" class="${callado ? 'on' : ''}" aria-label="${callado ? 'Volver a escuchar a' : 'Dejar de escuchar a'} ${esc(p.nombre)}">${callado ? '🔇 No lo oyes' : '🔊 Lo oyes'}</button>` : ''}</li>`;
  };
  const yo = V.lista.find(p => p.id === V.yo) || { id: V.yo };
  $('vzLista').innerHTML = [yo, ...otros].map(fila).join('') + (otros.length ? '' : '<li><small>Nadie más está en la voz todavía.</small></li>');
  $('vzNota').textContent = V.sinMic || 'Tu micrófono está abierto mientras estés en la sala. «Lo oyes» solo cambia lo que escuchas tú.';
}
// el visor de repeticiones oculta la barra
// una ventana modal abierta (la sala, el final…) deja inerte lo de afuera: los botones se mudan dentro
function mudar() {
  const bar = $('vzBar'), panel = $('vzPanel');
  if (!bar) return;
  const abiertas = [...document.querySelectorAll('dialog[open]')].filter(d => { try { return d.matches(':modal'); } catch (e) { return true; } });
  const dest = abiertas.length ? abiertas[abiertas.length - 1] : document.body;
  if (bar.parentNode !== dest) { dest.append(bar); dest.append(panel); }
}
const vigilar = () => {
  new MutationObserver(() => { if (V.activo) pintar(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => { if (V.activo) mudar(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
};
if (document.body) vigilar(); else document.addEventListener('DOMContentLoaded', vigilar);

window.Voz = { conectar, desconectar, deInvitado, quitar, repartir, lista, get activo() { return V.activo; }, _estado: V };
})();
