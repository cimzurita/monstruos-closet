// Jugadores, partidas guardadas, ranking y visor de repeticiones.
// El mismo archivo sirve a Monstruos del Clóset y a Tercia: cópialo igual en los dos repositorios.
// Usa Supabase por su API REST (sin librería). Sin supabase-config.js las partidas se guardan
// solo en este celular y las repeticiones funcionan igual.
(function () {
'use strict';
const CFG = window.JUEGOS_SUPABASE || {};
const ON = !!(CFG.url && CFG.key);
const BASE = ON ? String(CFG.url).replace(/\/+$/, '') : '';
const SES = 'juegos-sesion';            // compartida por los dos juegos (mismo sitio en GitHub Pages)
const MAX_LOCAL = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let J = null;                            // opciones del juego: {juego, titulo, verRepeticion, alCambiar, boton}
let ses = leer(SES);
let refreshing = null;

function leer(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
function escribir(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- red ---------- */
function mensaje(status, data) {
  const code = data && (data.error_code || data.code);
  if (code === '23505') return 'Ese nombre ya lo usa otra persona. Prueba con otro.';
  if (code === 'anonymous_provider_disabled' || /anonymous/i.test(String(data && (data.msg || data.message) || '')))
    return 'Falta activar los inicios de sesión anónimos en Supabase (Authentication → Sign In / Providers).';
  if (status === 429) return 'Demasiados intentos. Espera un momento y vuelve a probar.';
  if (status === 401 || status === 403) return 'La sesión ya no es válida.';
  const t = data && (data.message || data.msg || data.error_description || data.error);
  return t ? String(t).slice(0, 160) : `Error ${status} del servidor.`;
}
async function pedir(path, o = {}) {
  if (!ON) throw new Error('Las cuentas no están configuradas.');
  const h = { apikey: CFG.key, 'Content-Type': 'application/json' };
  if (o.auth !== false) h.Authorization = 'Bearer ' + await token();
  if (o.prefer) h.Prefer = o.prefer;
  let r;
  try { r = await fetch(BASE + path, { method: o.method || 'GET', headers: h, body: o.body === undefined ? undefined : JSON.stringify(o.body) }); }
  catch (e) { throw new Error('Sin conexión con el servidor.'); }
  const txt = await r.text();
  let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
  if (!r.ok) { const e = new Error(mensaje(r.status, data)); e.status = r.status; e.code = data && (data.code || data.error_code); throw e; }
  return data;
}
function guardarSesion(d, nombre) {
  if (!d || !d.access_token) throw new Error('El servidor no devolvió la sesión.');
  ses = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600),
    id: d.user && d.user.id || (ses && ses.id), nombre: nombre !== undefined ? nombre : ses && ses.nombre || null };
  escribir(SES, ses);
}
async function token() {
  const otro = leer(SES);                 // el otro juego pudo renovarla
  if (otro && ses && otro.id === ses.id && otro.expires_at > ses.expires_at) ses = otro;
  if (!ses) throw new Error('Primero crea tu jugador.');
  if (Date.now() / 1000 < ses.expires_at - 60) return ses.access_token;
  if (!refreshing) refreshing = pedir('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: ses.refresh_token } })
    .then(d => { guardarSesion(d); return ses.access_token; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

/* ---------- cuenta ---------- */
function cuenta() { return ses && ses.id && ses.nombre ? { id: ses.id, nombre: ses.nombre } : null; }
function avisar() { pintarBoton(); if (J && J.alCambiar) J.alCambiar(cuenta()); }
async function registrar(nombre) {
  nombre = String(nombre || '').trim().replace(/\s+/g, ' ');
  if (nombre.length < 2 || nombre.length > 16 || /[<>]/.test(nombre)) throw new Error('El nombre debe tener de 2 a 16 letras.');
  if (!ses) guardarSesion(await pedir('/auth/v1/signup', { method: 'POST', auth: false, body: { data: {} } }), null);
  if (ses.nombre) {
    await pedir('/rest/v1/jugadores?id=eq.' + ses.id, { method: 'PATCH', body: { nombre }, prefer: 'return=minimal' });
  } else {
    try { await pedir('/rest/v1/jugadores', { method: 'POST', body: { id: ses.id, nombre }, prefer: 'return=minimal' }); }
    catch (e) {
      if (e.code !== '23505') throw e;
      // la fila ya existía (se creó en otro intento) o el nombre es de otra persona
      const mia = await pedir('/rest/v1/jugadores?select=nombre&id=eq.' + ses.id);
      if (!mia || !mia.length) throw e;
      await pedir('/rest/v1/jugadores?id=eq.' + ses.id, { method: 'PATCH', body: { nombre }, prefer: 'return=minimal' });
    }
  }
  ses.nombre = nombre; escribir(SES, ses);
  avisar();
  subirPendientes();
  return cuenta();
}
// si la sesión existe pero el nombre no se guardó aquí (otro juego lo creó), se consulta
async function revisarCuenta() {
  if (!ON || !ses || ses.nombre) return;
  try { const r = await pedir('/rest/v1/jugadores?select=nombre&id=eq.' + ses.id); if (r && r[0]) { ses.nombre = r[0].nombre; escribir(SES, ses); avisar(); } } catch (e) {}
}

/* ---------- partidas ---------- */
const claveLocal = () => J.juego + '-partidas';
function locales() { const a = leer(claveLocal()); return Array.isArray(a) ? a : []; }
function guardarLocales(a) {
  // primero se quitan las ya subidas; nunca una pendiente si hay subidas que quitar
  while (a.length > MAX_LOCAL) { const k = a.findIndex(x => x.subida); a.splice(k >= 0 ? k : 0, 1); }
  try { localStorage.setItem(claveLocal(), JSON.stringify(a)); }
  catch (e) { a.splice(0, Math.ceil(a.length / 3)); try { localStorage.setItem(claveLocal(), JSON.stringify(a)); } catch (e2) {} }
}
function guardar(p) {
  const a = locales();
  if (a.some(x => x.datos.clave === p.clave)) return;
  a.push({ subida: false, id: null, datos: p });
  guardarLocales(a);
  subirPendientes();
}
let subiendo = false;
async function subirPendientes() {
  const c = cuenta();
  if (!ON || !c || subiendo) return;
  subiendo = true;
  try {
    for (;;) {
      const a = locales(), x = a.find(x => !x.subida);
      if (!x) break;
      const d = JSON.parse(JSON.stringify(x.datos));
      // las partidas de este celular hechas antes de crear el jugador también son tuyas
      if (!d.jugadores[0].usuario) d.jugadores[0].usuario = c.id;
      if (d.jugadores[0].usuario !== c.id) { x.subida = true; x.ajena = true; guardarLocales(a); continue; }
      const vistos = new Set();
      d.jugadores.forEach(j => { if (j.usuario && vistos.has(j.usuario)) j.usuario = null; else if (j.usuario) vistos.add(j.usuario); });
      let id = null;
      try { const r = await pedir('/rest/v1/partidas?select=id', { method: 'POST', body: Object.assign({ juego: J.juego }, d), prefer: 'return=representation' }); id = r && r[0] && r[0].id; }
      catch (e) { if (e.status !== 409 && e.code !== '23505') { if (e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) { x.subida = true; x.error = e.message; guardarLocales(a); continue; } break; } }
      const b = locales(), y = b.find(y => y.datos.clave === x.datos.clave);
      if (y) { y.subida = true; y.id = id; guardarLocales(b); }
    }
  } finally { subiendo = false; }
}
async function misPartidas() {
  const c = cuenta(), loc = locales().slice().reverse().map(x => Object.assign({ origen: 'local', subida: x.subida }, x.datos));
  let rem = [], err = '';
  if (ON && c) {
    try { rem = await pedir('/rest/v1/rpc/mis_partidas', { method: 'POST', body: { p_juego: J.juego, p_limite: 60 } }) || []; }
    catch (e) { err = e.message; }
  }
  const vistas = new Set(loc.map(p => p.clave));
  const todas = loc.concat(rem.filter(r => !(r.registro === c.id && vistas.has(r.clave))).map(r => Object.assign({ origen: 'nube' }, r)));
  todas.sort((a, b) => String(b.jugada).localeCompare(String(a.jugada)));
  return { lista: todas.slice(0, 60), err };
}
async function repeticionDe(p) {
  if (p.origen === 'local') { const x = locales().find(x => x.datos.clave === p.clave); return x && x.datos.repeticion; }
  const r = await pedir('/rest/v1/partidas?select=repeticion&id=eq.' + p.id);
  return r && r[0] && r[0].repeticion;
}
// asiento propio en una partida: el del usuario; sin cuenta, las locales son del asiento 0
function miAsiento(p) {
  const c = cuenta();
  if (c) { const k = p.jugadores.findIndex(j => j.usuario === c.id); if (k >= 0) return k; }
  return p.origen === 'local' ? 0 : -1;
}

/* ---------- ventanas ---------- */
const CSS = `
.jlist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;max-height:min(58vh,520px);overflow:auto}
.jlist li{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:#ffffff10}
.jlist li>div{flex:1;min-width:0}
.jlist b{display:block}
.jlist small{display:block;color:var(--mute);overflow:hidden;text-overflow:ellipsis}
.jlist .won{color:var(--good);font-weight:800}
.jlist .btn{min-height:38px;padding:0 12px;font-size:14px;flex:none}
.jtab{width:100%;border-collapse:collapse;font-size:15px}
.jtab th,.jtab td{padding:7px 6px;text-align:left;border-bottom:1px solid #ffffff1a}
.jtab td.n,.jtab th.n{text-align:right;font-variant-numeric:tabular-nums}
.jtab tr.yo td{color:var(--acc);font-weight:800}
.jvisor{position:fixed;left:0;right:0;bottom:0;z-index:15;background:#000c;backdrop-filter:blur(6px);border-top:1px solid #ffffff26;padding:8px max(10px,2vw) calc(8px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:6px}
.jvisor[hidden]{display:none}
.jvisor .cap{font-size:14px;line-height:1.3;color:var(--ink);min-height:2.6em;text-align:center;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.jvisor .ctl{display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap}
.jvisor .btn{min-height:42px;padding:0 12px}
.jvisor input[type=range]{flex:1;min-width:120px;max-width:520px;accent-color:var(--acc)}
.jvisor .pos{font-variant-numeric:tabular-nums;color:var(--mute);font-size:13px;min-width:74px;text-align:center}
body.jrep{padding-bottom:120px}
body.jrep .reacts,body.jrep .status .rx{display:none!important}
`;
function montar() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const div = document.createElement('div');
  div.innerHTML = `
<dialog id="jCuenta"><h2>Tu jugador</h2><div id="jCuentaBody"></div><p class="err" id="jCuentaErr" role="alert"></p><div class="row" id="jCuentaRow"></div></dialog>
<dialog id="jPartidas"><h2>Mis partidas</h2><p class="hint" id="jPartidasNota" style="text-align:left;margin:0 0 8px"></p><ul class="jlist" id="jPartidasList"></ul><p class="err" id="jPartidasErr" role="alert"></p><div class="row"><button class="btn pri" data-jx="cerrar">Cerrar</button></div></dialog>
<dialog id="jRanking"><h2>Ranking</h2><div id="jRankingBody"></div><p class="err" id="jRankingErr" role="alert"></p><div class="row"><button class="btn pri" data-jx="cerrar">Cerrar</button></div></dialog>
<div class="jvisor" id="jVisor" hidden role="region" aria-label="Repetición">
  <div class="cap" id="jVisorCap" aria-live="polite"></div>
  <div class="ctl">
    <button class="btn" data-jv="salir">✕ Salir</button>
    <button class="btn" data-jv="inicio" aria-label="Al inicio">⏮</button>
    <button class="btn" data-jv="ant" aria-label="Anterior">◀ Anterior</button>
    <button class="btn pri" data-jv="auto" aria-label="Reproducir">▶</button>
    <button class="btn" data-jv="sig" aria-label="Siguiente">Siguiente ▶</button>
    <button class="btn" data-jv="fin" aria-label="Al final">⏭</button>
  </div>
  <div class="ctl"><input type="range" id="jVisorPos" min="0" max="0" value="0" aria-label="Jugada"><span class="pos" id="jVisorNum"></span></div>
</div>`;
  while (div.firstElementChild) document.body.append(div.firstElementChild);
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-jx]');
    if (x) { const d = x.closest('dialog'); if (x.dataset.jx === 'cerrar' && d) d.close(); }
    const a = e.target.closest('[data-ja]');
    if (a) accion(a);
    const v = e.target.closest('[data-jv]');
    if (v) visorBoton(v.dataset.jv);
  });
  $('jVisorPos').addEventListener('input', e => ir(+e.target.value));
  document.addEventListener('keydown', e => {
    if (!visor.activo || document.querySelector('dialog[open]') || /input|textarea/i.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); ir(visor.k + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(visor.k - 1); }
  });
  $('jCuenta').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'jNombre') { e.preventDefault(); const b = $('jCuenta').querySelector('[data-ja=registrar]'); if (b) b.click(); } });
}
function pintarBoton() {
  const b = J && J.boton && $(J.boton);
  if (!b) return;
  const c = cuenta();
  b.textContent = c ? `👤 ${c.nombre}` : '👤 Crear mi jugador';
}
function pintarCuenta() {
  const c = cuenta(), body = $('jCuentaBody'), row = $('jCuentaRow');
  $('jCuentaErr').textContent = '';
  if (!ON) {
    body.innerHTML = `<p>Las cuentas todavía no están configuradas en este juego.</p><p class="hint" style="text-align:left">Tus partidas se guardan en este celular y puedes ver sus repeticiones desde «Partidas».</p>`;
    row.innerHTML = `<button class="btn pri" data-jx="cerrar">Cerrar</button>`;
    return;
  }
  const pend = locales().filter(x => !x.subida).length;
  body.innerHTML = `<div class="opts">
    <div><b>${c ? 'Tu nombre' : 'Elige tu nombre'}</b><input class="txt" id="jNombre" maxlength="16" autocomplete="nickname" placeholder="Así te verán en el ranking" value="${esc(c ? c.nombre : (J.nombre && J.nombre()) || '')}"></div>
    <small class="hint" style="text-align:left">${c
      ? `Tu jugador sirve para Monstruos del Clóset y Tercia en este celular.${pend ? ` Hay ${pend} ${pend === 1 ? 'partida' : 'partidas'} por subir.` : ''}`
      : 'No pide correo ni contraseña: tu jugador queda guardado en este celular y sirve para Monstruos del Clóset y Tercia. Si borras los datos del navegador, se pierde.'}</small>
  </div>`;
  row.innerHTML = `<button class="btn" data-jx="cerrar">Cerrar</button><button class="btn pri" data-ja="registrar">${c ? 'Guardar nombre' : 'Crear jugador'}</button>`;
}
async function accion(a) {
  if (a.dataset.ja === 'registrar') {
    a.disabled = true; $('jCuentaErr').textContent = '';
    try { await registrar($('jNombre').value); pintarCuenta(); $('jCuentaErr').textContent = ''; $('jCuenta').close(); }
    catch (e) { $('jCuentaErr').textContent = e.message; }
    finally { a.disabled = false; }
  } else if (a.dataset.ja === 'ver') {
    const p = listaActual[+a.dataset.k];
    if (!p) return;
    a.disabled = true;
    try {
      const rep = await repeticionDe(p);
      if (!rep) throw new Error('Esta partida no tiene repetición.');
      $('jPartidas').close();
      J.verRepeticion(rep, { asiento: Math.max(0, miAsiento(p)), partida: p });
    } catch (e) { $('jPartidasErr').textContent = e.message; }
    finally { a.disabled = false; }
  } else if (a.dataset.ja === 'cuenta') { $('jPartidas').close(); $('jRanking').close(); abrir('cuenta'); }
}
let listaActual = [];
function fecha(s) {
  const d = new Date(s);
  return isNaN(d) ? '' : d.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
async function pintarPartidas() {
  const list = $('jPartidasList');
  $('jPartidasErr').textContent = '';
  list.innerHTML = '<li><div><small>Cargando…</small></div></li>';
  const { lista, err } = await misPartidas();
  listaActual = lista;
  const c = cuenta();
  $('jPartidasNota').innerHTML = !ON ? 'Partidas guardadas en este celular.'
    : c ? 'Las tuyas, incluidas las que registró el anfitrión en línea.'
    : 'Partidas de este celular. <button class="btn" data-ja="cuenta" style="min-height:34px;font-size:14px">Crea tu jugador</button> para subirlas y entrar al ranking.';
  if (err) $('jPartidasErr').textContent = 'No se pudieron traer las de la nube: ' + err;
  if (!lista.length) { list.innerHTML = '<li><div><small>Todavía no hay partidas terminadas.</small></div></li>'; return; }
  list.innerHTML = lista.map((p, k) => {
    const yo = miAsiento(p), w = p.jugadores[p.ganador] || {};
    const res = yo === p.ganador ? '<span class="won">Ganaste</span>' : `Ganó ${esc(w.nombre || '¿?')}`;
    const rivales = p.jugadores.filter((_, i) => i !== yo).map(j => esc(j.nombre) + (j.tipo === 'compu' ? ' 🤖' : '')).join(', ');
    const extra = p.origen === 'local' && ON && c && !p.subida ? ' · sin subir' : '';
    return `<li><div><b>${res}</b><small>${fecha(p.jugada)} · ${p.en_linea ? 'En línea' : 'Contra la computadora'}${p.modo ? ' · ' + esc(J.modo ? J.modo(p.modo) : p.modo) : ''}${extra}</small><small>Con ${rivales}</small></div>
      <button class="btn" data-ja="ver" data-k="${k}">Ver repetición</button></li>`;
  }).join('');
}
async function pintarRanking() {
  const body = $('jRankingBody'), c = cuenta();
  $('jRankingErr').textContent = '';
  if (!ON) { body.innerHTML = '<p>El ranking necesita las cuentas, que todavía no están configuradas en este juego.</p>'; return; }
  if (!c) { body.innerHTML = '<p>Para ver el ranking y aparecer en él, crea tu jugador.</p><div class="row" style="justify-content:flex-start"><button class="btn pri" data-ja="cuenta">Crear mi jugador</button></div>'; return; }
  body.innerHTML = '<p class="hint">Cargando…</p>';
  try {
    const r = await pedir(`/rest/v1/ranking?select=jugador,nombre,victorias,partidas,victorias_en_linea&juego=eq.${J.juego}&order=victorias.desc,partidas.asc&limit=50`);
    if (!r || !r.length) { body.innerHTML = '<p>Todavía no hay partidas en el ranking. ¡Juega una!</p>'; return; }
    body.innerHTML = `<table class="jtab"><thead><tr><th>#</th><th>Jugador</th><th class="n">Ganadas</th><th class="n">Jugadas</th><th class="n">En línea</th></tr></thead><tbody>${
      r.map((x, i) => `<tr class="${x.jugador === c.id ? 'yo' : ''}"><td>${i + 1}</td><td>${esc(x.nombre)}</td><td class="n">${x.victorias}</td><td class="n">${x.partidas}</td><td class="n">${x.victorias_en_linea}</td></tr>`).join('')}</tbody></table>
      <p class="hint" style="text-align:left;margin:8px 0 0">«En línea» son las partidas ganadas en salas con amigos.</p>`;
  } catch (e) { body.innerHTML = ''; $('jRankingErr').textContent = e.message; }
}
function abrir(que) {
  if (que === 'cuenta') { pintarCuenta(); $('jCuenta').showModal(); }
  else if (que === 'partidas') { $('jPartidas').showModal(); pintarPartidas(); subirPendientes(); }
  else if (que === 'ranking') { $('jRanking').showModal(); pintarRanking(); }
}

/* ---------- visor de repeticiones ---------- */
// el juego da cuántos pasos hay y cómo mostrar cada uno; aquí van los botones
const visor = { activo: false, k: 0, n: 0, o: null, t: null };
function ir(k, adelante) {
  if (!visor.activo) return;
  k = Math.max(0, Math.min(visor.n - 1, k));
  const fw = adelante !== undefined ? adelante : k === visor.k + 1;
  visor.k = k;
  $('jVisorCap').textContent = visor.o.mostrar(k, fw) || '';
  $('jVisorPos').value = String(k);
  $('jVisorNum').textContent = `${k} de ${visor.n - 1}`;
  if (k >= visor.n - 1) pausar();
}
function pausar() { clearInterval(visor.t); visor.t = null; const b = document.querySelector('[data-jv=auto]'); if (b) { b.textContent = '▶'; b.setAttribute('aria-label', 'Reproducir'); } }
function visorBoton(q) {
  if (q === 'salir') return cerrarVisor();
  if (q !== 'auto') pausar();
  if (q === 'inicio') ir(0, false);
  else if (q === 'ant') ir(visor.k - 1, false);
  else if (q === 'sig') ir(visor.k + 1, true);
  else if (q === 'fin') ir(visor.n - 1, false);
  else if (q === 'auto') {
    if (visor.t) return pausar();
    if (visor.k >= visor.n - 1) ir(0, false);
    const b = document.querySelector('[data-jv=auto]'); b.textContent = '⏸'; b.setAttribute('aria-label', 'Pausa');
    visor.t = setInterval(() => ir(visor.k + 1, true), visor.o.ritmo || 1400);
  }
}
function abrirVisor(o) {
  if (visor.activo) cerrarVisor(true);
  Object.assign(visor, { activo: true, k: -1, n: Math.max(1, o.pasos), o });
  $('jVisorPos').max = String(visor.n - 1);
  $('jVisor').hidden = false; document.body.classList.add('jrep');
  ir(o.inicio || 0, false);
}
function cerrarVisor(sinAviso) {
  if (!visor.activo) return;
  pausar();
  const o = visor.o;
  visor.activo = false; visor.o = null;
  $('jVisor').hidden = true; document.body.classList.remove('jrep');
  if (!sinAviso && o && o.cerrar) o.cerrar();
}

/* ---------- inicio ---------- */
function init(o) {
  J = o;
  montar();
  pintarBoton();
  revisarCuenta().then(subirPendientes);
  window.addEventListener('online', subirPendientes);
  // el otro juego pudo crear o cambiar el jugador
  window.addEventListener('storage', e => { if (e.key === SES) { ses = leer(SES); avisar(); } });
}
const validUid = x => typeof x === 'string' && UUID.test(x) ? x : null;

window.Juegos = { init, configurado: ON, cuenta, guardar, abrir, subirPendientes, validUid,
  visor: { abrir: abrirVisor, cerrar: cerrarVisor, get activo() { return visor.activo; } } };
})();
