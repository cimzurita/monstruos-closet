// Jugadores, partidas guardadas, ranking, amigos en línea y visor de repeticiones.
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
// cada nombre se vuelve un correo interno (nunca se manda nada a esa dirección)
const DOMINIO = 'jugadores.cimzurita.github.io';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let J = null;                            // opciones del juego: {juego, verRepeticion, alCambiar, boton, botonAmigos, botonBuzon, nombre, modo, sala, unirse}
// los juegos que comparten jugadores y amigos; «ruta» es su carpeta en GitHub Pages
const JUEGOS = { monstruos: { nombre: 'Monstruos del Clóset', ruta: 'monstruos-closet' }, tercia: { nombre: 'Tercia', ruta: 'tercia' } };
let ses = leer(SES);
let refreshing = null;
let cuentaRota = '';                     // la sesión no corresponde a ningún jugador y no se pudo reparar

function leer(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
function escribir(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- red ---------- */
function mensaje(status, data) {
  const code = data && (data.error_code || data.code);
  const txt = String(data && (data.msg || data.message || data.error_description) || '');
  if (code === '23505') return 'Ese nombre ya lo usa otra persona. Prueba con otro.';
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered/i.test(txt)) return 'Ese nombre ya tiene cuenta. Si es tuyo, usa «Entrar».';
  if (code === 'invalid_credentials' || /invalid login/i.test(txt)) return 'El nombre o la contraseña no coinciden.';
  if (code === 'weak_password' || /password/i.test(txt) && /least|short|weak/i.test(txt)) return 'La contraseña es muy corta: usa al menos 6 letras o números.';
  if (code === 'email_not_confirmed') return 'Falta desactivar «Confirm email» en Supabase (Authentication → Sign In / Providers → Email).';
  if (code === 'anonymous_provider_disabled') return 'Falta activar los inicios de sesión anónimos en Supabase.';
  if (status === 429) return 'Demasiados intentos. Espera un momento y vuelve a probar.';
  if (status === 401 || status === 403) return 'La sesión ya no es válida. Vuelve a entrar.';
  return txt ? txt.slice(0, 160) : `Error ${status} del servidor.`;
}
async function pedir(path, o = {}) {
  if (!ON) throw new Error('Las cuentas no están configuradas.');
  const h = { apikey: CFG.key, 'Content-Type': 'application/json' };
  if (o.auth !== false && (o.auth === true || ses)) h.Authorization = 'Bearer ' + await token();
  if (o.prefer) h.Prefer = o.prefer;
  let r;
  try { r = await fetch(BASE + path, { method: o.method || 'GET', headers: h, keepalive: !!o.keepalive, body: o.body === undefined ? undefined : JSON.stringify(o.body) }); }
  catch (e) { throw new Error('Sin conexión con el servidor.'); }
  const txt = await r.text();
  let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
  if (!r.ok) { const e = new Error(mensaje(r.status, data)); e.status = r.status; e.code = data && (data.error_code || data.code); throw e; }
  return data;
}
function guardarSesion(d, extra) {
  if (!d || !d.access_token) throw new Error('El servidor no devolvió la sesión.');
  const u = d.user || {};
  if (!ses || ses.id !== u.id) cuentaRota = '';
  ses = Object.assign({}, ses && ses.id === u.id ? ses : {}, {
    access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600),
    id: u.id || (ses && ses.id), anonimo: u.is_anonymous !== undefined ? !!u.is_anonymous : ses ? ses.anonimo : true
  }, extra || {});
  escribir(SES, ses);
}
async function token() {
  const otro = leer(SES);                 // el otro juego pudo renovarla
  if (otro && ses && otro.id === ses.id && otro.expires_at > ses.expires_at) ses = otro;
  if (!ses) throw new Error('Primero entra con tu jugador.');
  if (Date.now() / 1000 < ses.expires_at - 60) return ses.access_token;
  if (!refreshing) refreshing = pedir('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: ses.refresh_token } })
    .then(d => { guardarSesion(d); return ses.access_token; })
    .catch(e => { if (e.status === 400 || e.status === 401) { ses = null; escribir(SES, null); avisar(); } throw e; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

/* ---------- cuenta: nombre y contraseña ---------- */
function limpiarNombre(n) {
  n = String(n || '').trim().replace(/\s+/g, ' ');
  if (n.length < 2 || n.length > 16 || /[<>]/.test(n)) throw new Error('El nombre debe tener de 2 a 16 letras.');
  return n;
}
async function correoDe(nombre) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nombre.toLowerCase()));
  return 'j' + [...new Uint8Array(b)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('') + '@' + DOMINIO;
}
function revisarClave(c) { if (String(c || '').length < 6) throw new Error('La contraseña debe tener al menos 6 letras o números.'); return String(c); }
function cuenta() { return ses && ses.id && ses.nombre ? { id: ses.id, nombre: ses.nombre, conClave: !ses.anonimo } : null; }
function avisar() {
  pintarBoton();
  if (!cuenta()) resumen = null;
  pintarBotonAmigos(); programarLatido(); presencia();
  if (J && J.alCambiar) J.alCambiar(cuenta());
}
async function nombreDisponible(nombre) { return await pedir('/rest/v1/rpc/nombre_disponible', { method: 'POST', auth: false, body: { p_nombre: nombre } }); }
async function cargarNombre() {
  const r = await pedir('/rest/v1/jugadores?select=nombre&id=eq.' + ses.id);
  ses.nombre = r && r[0] ? r[0].nombre : null; escribir(SES, ses);
}
// las partidas de este celular que eran del jugador anterior pasan al nuevo
function pasarPartidas(viejo) {
  if (!viejo) return;
  const a = locales();
  a.forEach(x => { if (!x.subida) { const j = x.datos.jugadores[x.asiento || 0]; if (j && j.usuario === viejo) j.usuario = null; } });
  guardarLocales(a);
}
async function crearCuenta(nombre, clave) {
  nombre = limpiarNombre(nombre); clave = revisarClave(clave);
  const correo = await correoDe(nombre);
  if (ses && ses.anonimo && ses.nombre && ses.nombre.toLowerCase() === nombre.toLowerCase()) return protegerCuenta(clave);
  if (await nombreDisponible(nombre) === false) throw new Error('Ese nombre ya tiene jugador. Si es tuyo, usa «Entrar».');
  const viejo = ses && ses.id;
  const d = await pedir('/auth/v1/signup', { method: 'POST', auth: false, body: { email: correo, password: clave, data: { nombre } } });
  if (!d || !d.access_token) throw new Error('Falta desactivar «Confirm email» en Supabase (Authentication → Sign In / Providers → Email).');
  ses = null; guardarSesion(d, { nombre: null });
  try { await pedir('/rest/v1/jugadores', { method: 'POST', body: { id: ses.id, nombre }, prefer: 'return=minimal' }); }
  catch (e) { if (e.code !== '23505') throw e; await cargarNombre(); if (!ses.nombre) throw e; }
  ses.nombre = nombre; escribir(SES, ses);
  pasarPartidas(viejo); avisar(); subirPendientes();
  return cuenta();
}
// un jugador anónimo (de antes) se queda con su nombre, su id y sus partidas, y gana contraseña
async function protegerCuenta(clave) {
  clave = revisarClave(clave);
  if (!ses || !ses.nombre) throw new Error('Primero crea tu jugador.');
  // primero el correo interno y luego la contraseña: Supabase no acepta contraseña en un anónimo sin correo
  const d = await pedir('/auth/v1/user', { method: 'PUT', body: { email: await correoDe(ses.nombre) } });
  if (d && !d.email) throw new Error('Falta desactivar «Confirm email» en Supabase (Authentication → Sign In / Providers → Email).');
  await pedir('/auth/v1/user', { method: 'PUT', body: { password: clave } });
  ses.anonimo = false; escribir(SES, ses);
  try { guardarSesion(await pedir('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: ses.refresh_token } })); } catch (e) {}
  avisar();
  return cuenta();
}
async function entrar(nombre, clave) {
  nombre = limpiarNombre(nombre);
  if (!clave) throw new Error('Escribe tu contraseña.');
  const viejo = ses && ses.id;
  const d = await pedir('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: await correoDe(nombre), password: String(clave) } });
  ses = null; guardarSesion(d, { nombre: null });
  await cargarNombre();
  if (!ses.nombre) { ses.nombre = nombre; await pedir('/rest/v1/jugadores', { method: 'POST', body: { id: ses.id, nombre }, prefer: 'return=minimal' }).catch(() => {}); escribir(SES, ses); }
  if (viejo !== ses.id) pasarPartidas(viejo);
  avisar(); subirPendientes();
  return cuenta();
}
async function salir() {
  await latir(false);
  try { if (ses) await pedir('/auth/v1/logout', { method: 'POST' }); } catch (e) {}
  amigos = []; buzon = [];
  ses = null; escribir(SES, null); avisar();
}
async function cambiarNombre(nombre) {
  nombre = limpiarNombre(nombre);
  await pedir('/rest/v1/jugadores?id=eq.' + ses.id, { method: 'PATCH', body: { nombre }, prefer: 'return=minimal' });
  ses.nombre = nombre; escribir(SES, ses); avisar();
}
// La sesión debe tener su fila en «jugadores»: sin ella el servidor no la reconoce (amigos, partidas, buzón).
// Pasa con sesiones de antes cuyo jugador se creó en otro celular o se borró. Si falta, se vuelve a crear.
async function asegurarJugador() {
  if (!ON || !ses || !ses.id || !ses.nombre) return;
  const r = await pedir('/rest/v1/jugadores?select=nombre&id=eq.' + ses.id);
  if (r && r[0]) { if (r[0].nombre !== ses.nombre) { ses.nombre = r[0].nombre; escribir(SES, ses); avisar(); } return; }
  try { await pedir('/rest/v1/jugadores', { method: 'POST', body: { id: ses.id, nombre: ses.nombre }, prefer: 'return=minimal' }); }
  catch (e) {
    if (e.code === '23505') throw new Error(`Esta sesión no es la del jugador «${ses.nombre}». Cierra sesión y entra con tu nombre y contraseña.`);
    throw e;
  }
}
// al abrir: confirma la sesión, el nombre, si ya tiene contraseña y que su jugador exista
async function revisarCuenta() {
  if (!ON || !ses) return;
  try {
    const u = await pedir('/auth/v1/user');
    ses.anonimo = !!u.is_anonymous;
    if (!ses.nombre) await cargarNombre();
    escribir(SES, ses);
    try { await asegurarJugador(); } catch (e) { cuentaRota = e.message; }
    avisar();
  } catch (e) {}
}

/* ---------- partidas ---------- */
// cada partida local: {subida, id, asiento (el mío), datos}. Todos los que jugaron la guardan
// (el anfitrión la manda a sus invitados) y la sube el primero que tenga cuenta.
const claveLocal = () => J.juego + '-partidas';
function locales() { const a = leer(claveLocal()); return Array.isArray(a) ? a : []; }
function guardarLocales(a) {
  // primero se quitan las ya subidas; nunca una pendiente si hay subidas que quitar
  while (a.length > MAX_LOCAL) { const k = a.findIndex(x => x.subida); a.splice(k >= 0 ? k : 0, 1); }
  try { localStorage.setItem(claveLocal(), JSON.stringify(a)); }
  catch (e) { a.splice(0, Math.ceil(a.length / 3)); try { localStorage.setItem(claveLocal(), JSON.stringify(a)); } catch (e2) {} }
}
function guardar(p, asiento) {
  if (!p || typeof p.clave !== 'string' || !Array.isArray(p.jugadores) || !p.repeticion || typeof p.repeticion !== 'object') return;
  asiento = Number.isInteger(asiento) && asiento >= 0 && asiento < p.jugadores.length ? asiento : 0;
  const a = locales();
  if (a.some(x => x.datos.clave === p.clave)) return;
  a.push({ subida: false, id: null, asiento, datos: p });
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
      const k = x.asiento || 0, d = JSON.parse(JSON.stringify(x.datos));
      const mio = d.jugadores[k];
      if (!mio || (mio.usuario && mio.usuario !== c.id) || mio.tipo === 'compu') { x.subida = true; x.ajena = true; guardarLocales(a); continue; }
      mio.usuario = c.id;
      const vistos = new Set();
      d.jugadores.forEach(j => { if (j.usuario && vistos.has(j.usuario)) j.usuario = null; else if (j.usuario) vistos.add(j.usuario); });
      let id = null, ok = true;
      try { const r = await pedir('/rest/v1/partidas?select=id', { method: 'POST', body: Object.assign({ juego: J.juego }, d), prefer: 'return=representation' }); id = r && r[0] && r[0].id; }
      catch (e) {
        if (e.status === 409 || e.code === '23505') {
          // ya la subió otro de la mesa: solo se aparta mi asiento
          try { await pedir('/rest/v1/rpc/reclamar_asiento', { method: 'POST', body: { p_juego: J.juego, p_clave: d.clave, p_asiento: k } }); } catch (e2) { ok = false; }
        } else if (e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) { x.subida = true; x.error = e.message; guardarLocales(a); continue; }
        else ok = false;
      }
      if (!ok) break;
      const b = locales(), y = b.find(y => y.datos.clave === x.datos.clave);
      if (y) { y.subida = true; y.id = id; guardarLocales(b); }
    }
  } finally { subiendo = false; }
}
async function misPartidas() {
  const c = cuenta(), loc = locales().slice().reverse().map(x => Object.assign({ origen: 'local', subida: x.subida, asiento: x.asiento || 0 }, x.datos));
  let rem = [], err = '';
  if (ON && c) {
    try { rem = await pedir('/rest/v1/rpc/mis_partidas', { method: 'POST', body: { p_juego: J.juego, p_limite: 60 } }) || []; }
    catch (e) { err = e.message; }
  }
  const vistas = new Set(loc.map(p => p.clave));
  const todas = loc.concat(rem.filter(r => !vistas.has(r.clave)).map(r => Object.assign({ origen: 'nube' }, r)));
  todas.sort((a, b) => String(b.jugada).localeCompare(String(a.jugada)));
  return { lista: todas.slice(0, 60), err };
}
async function repeticionDe(p) {
  if (p.origen === 'local') { const x = locales().find(x => x.datos.clave === p.clave); return x && x.datos.repeticion; }
  const r = await pedir('/rest/v1/partidas?select=repeticion&id=eq.' + p.id);
  return r && r[0] && r[0].repeticion;
}
// mi asiento: el de mi usuario; en las de este celular, el que se guardó
function miAsiento(p) {
  const c = cuenta();
  if (c) { const k = p.jugadores.findIndex(j => j.usuario === c.id); if (k >= 0) return k; }
  return p.origen === 'local' ? p.asiento || 0 : -1;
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
.jlink{background:none;border:0;color:var(--acc);font:inherit;font-weight:800;text-decoration:underline;padding:0;cursor:pointer}
.jvisor{position:fixed;left:0;right:0;bottom:0;z-index:15;background:#000c;backdrop-filter:blur(6px);border-top:1px solid #ffffff26;padding:8px max(10px,2vw) calc(8px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:6px}
.jvisor[hidden]{display:none}
.jvisor .cap{font-size:14px;line-height:1.3;color:var(--ink);min-height:2.6em;text-align:center;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.jvisor .ctl{display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap}
.jvisor .btn{min-height:42px;padding:0 12px}
.jvisor input[type=range]{flex:1;min-width:120px;max-width:520px;accent-color:var(--acc)}
.jvisor .pos{font-variant-numeric:tabular-nums;color:var(--mute);font-size:13px;min-width:74px;text-align:center}
.jdot{flex:none;width:12px;height:12px;border-radius:50%;background:#ffffff33}
.jdot.on{background:var(--good);box-shadow:0 0 0 3px #5fd39a40}
.jbadge{display:inline-block;font-size:12px;font-weight:800;line-height:1.5;padding:0 7px;border-radius:99px;background:var(--bad,#ff6b5b);color:#fff;margin-left:4px;vertical-align:middle}
.jbadge.on{background:var(--good);color:#06200f}
/* centrados arriba; el mismo selector con [popover] gana a los estilos del navegador para popover */
.javisos,.javisos[popover]{position:fixed;inset:max(10px,env(safe-area-inset-top)) 0 auto 0;margin:0 auto;transform:none;z-index:30;display:flex;flex-direction:column;gap:8px;width:min(94vw,460px);max-width:none;height:auto;border:0;padding:0;background:none;overflow:visible;color:inherit}
.javisos:empty{display:none}
dialog h2[autofocus]:focus{outline:none}
.javiso{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:14px;background:#221c2b;border:2px solid var(--acc);box-shadow:0 8px 24px #000a;color:var(--ink)}
.javiso .row{margin:0;gap:6px;justify-content:flex-end}
#jAmigosForm{margin-bottom:10px}
.jlist .btn.danger{background:var(--bad,#ff6b5b);border-color:var(--bad,#ff6b5b);color:#fff}
body.jrep{padding-bottom:120px}
body.jrep .reacts,body.jrep .status .rx{display:none!important}
`;
function montar() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const div = document.createElement('div');
  div.innerHTML = `
<dialog id="jCuenta"><h2 id="jCuentaT">Tu jugador</h2><div id="jCuentaBody"></div><p class="err" id="jCuentaErr" role="alert"></p><div class="row" id="jCuentaRow"></div></dialog>
<dialog id="jPartidas"><h2>Mis partidas</h2><p class="hint" id="jPartidasNota" style="text-align:left;margin:0 0 8px"></p><ul class="jlist" id="jPartidasList"></ul><p class="err" id="jPartidasErr" role="alert"></p><div class="row"><button class="btn pri" data-jx="cerrar">Cerrar</button></div></dialog>
<dialog id="jAmigos"><h2 tabindex="-1" autofocus>Amigos</h2>
  <div class="opts" id="jAmigosForm"><div><b>Agregar amigo</b><div style="display:flex;gap:8px;margin-top:6px"><input class="txt" id="jAmigoNombre" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Nombre de su jugador" aria-label="Nombre del jugador de tu amigo"><button class="btn pri" data-ja="agregar">Agregar</button></div><small id="jAmigoNota" aria-live="polite"></small></div></div>
  <ul class="jlist" id="jAmigosList"></ul><p class="err" id="jAmigosErr" role="alert"></p>
  <p class="hint" style="text-align:left;margin:8px 0 0">Tus amigos son los mismos en Monstruos del Clóset y en Tercia. Si están en una sala, puedes unirte desde aquí.</p>
  <div class="row"><button class="btn pri" data-jx="cerrar">Cerrar</button></div></dialog>
<dialog id="jBuzon"><h2 tabindex="-1" autofocus>Buzón</h2>
  <ul class="jlist" id="jBuzonList"></ul><p class="err" id="jBuzonErr" role="alert"></p>
  <p class="hint" style="text-align:left;margin:8px 0 0">Solicitudes de amistad, respuestas e invitaciones a salas, de Monstruos del Clóset y de Tercia. Las invitaciones valen 10 minutos.</p>
  <div class="row"><button class="btn" data-ja="ir-amigos">👥 Amigos</button><button class="btn pri" data-jx="cerrar">Cerrar</button></div></dialog>
<div class="javisos" id="jAvisos" popover="manual" aria-live="polite"></div>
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
  $('jAmigos').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'jAmigoNombre') { e.preventDefault(); $('jAmigos').querySelector('[data-ja=agregar]').click(); }
  });
  $('jAmigos').addEventListener('close', () => { clearInterval(amigosT); amigosT = null; });
  // cualquier ventana (también las del juego) que se abra o cierre: los avisos siguen a la vista
  document.addEventListener('close', e => { if (e.target.tagName === 'DIALOG' && e.target.contains($('jAvisos'))) setTimeout(colocarAvisos, 0); }, true);
  new MutationObserver(() => { if ($('jAvisos').children.length) colocarAvisos(); })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  $('jCuenta').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !/jNombre|jClave/.test(e.target.id)) return;
    e.preventDefault(); const b = $('jCuentaRow').querySelector('.btn.pri[data-ja]'); if (b) b.click();
  });
}
function pintarBoton() {
  const b = J && J.boton && $(J.boton);
  if (!b) return;
  const c = cuenta();
  b.textContent = c ? `👤 ${c.nombre}` : '👤 Entrar o crear jugador';
}
let modoCuenta = 'entrar';
const campoNombre = v => `<div><b>Nombre</b><input class="txt" id="jNombre" maxlength="16" autocomplete="username" autocapitalize="words" placeholder="Tu nombre en el juego" value="${esc(v || '')}"></div>`;
const campoClave = (nueva) => `<div><b>Contraseña</b><input class="txt" id="jClave" type="password" minlength="6" autocomplete="${nueva ? 'new-password' : 'current-password'}" placeholder="${nueva ? 'Al menos 6 letras o números' : 'Tu contraseña'}"></div>`;
function pintarCuenta() {
  const c = cuenta(), body = $('jCuentaBody'), row = $('jCuentaRow');
  $('jCuentaErr').textContent = '';
  if (!ON) {
    $('jCuentaT').textContent = 'Tu jugador';
    body.innerHTML = `<p>Las cuentas todavía no están configuradas en este juego.</p><p class="hint" style="text-align:left">Tus partidas se guardan en este celular y puedes ver sus repeticiones desde «Partidas».</p>`;
    row.innerHTML = `<button class="btn pri" data-jx="cerrar">Cerrar</button>`;
    return;
  }
  const pend = locales().filter(x => !x.subida).length, nota = pend ? ` Hay ${pend} ${pend === 1 ? 'partida' : 'partidas'} por subir.` : '';
  if (c && c.conClave && modoCuenta !== 'entrar-otra') {
    $('jCuentaT').textContent = c.nombre;
    body.innerHTML = `<p style="margin-top:0">Entraste como <b>${esc(c.nombre)}</b>. Con tu nombre y contraseña entras desde cualquier celular, en Monstruos del Clóset y en Tercia.${nota}</p>`
      + (cuentaRota ? `<p class="err">${esc(cuentaRota)}</p>` : '');
    row.innerHTML = `<button class="btn" data-ja="salir">Cerrar sesión</button><button class="btn pri" data-jx="cerrar">Listo</button>`;
    return;
  }
  if (c && !c.conClave && modoCuenta !== 'entrar-otra') {
    // jugador creado antes, sin contraseña
    $('jCuentaT').textContent = c.nombre;
    body.innerHTML = `<div class="opts"><p style="margin:0">Tu jugador <b>${esc(c.nombre)}</b> solo existe en este celular. Ponle una contraseña para no perderlo y entrar desde otros.</p>${campoClave(true)}</div>
      <p class="hint" style="text-align:left;margin:8px 0 0">¿Ya tienes otro jugador con contraseña? <button class="jlink" data-ja="modo" data-m="entrar-otra">Entra con él</button>.</p>`;
    row.innerHTML = `<button class="btn" data-jx="cerrar">Ahora no</button><button class="btn pri" data-ja="proteger">Guardar contraseña</button>`;
    return;
  }
  const crear = modoCuenta === 'crear';
  $('jCuentaT').textContent = crear ? 'Crear jugador' : 'Entrar';
  body.innerHTML = `<div class="opts">${campoNombre(crear ? (J.nombre && J.nombre()) || '' : '')}${campoClave(crear)}</div>
    <p class="hint" style="text-align:left;margin:8px 0 0">${crear
      ? '¿Ya tienes jugador? <button class="jlink" data-ja="modo" data-m="entrar">Entra</button>.'
      : '¿Primera vez? <button class="jlink" data-ja="modo" data-m="crear">Crea tu jugador</button>. Sirve para Monstruos del Clóset y Tercia.'}</p>`;
  row.innerHTML = `<button class="btn" data-jx="cerrar">Cerrar</button><button class="btn pri" data-ja="${crear ? 'crear' : 'entrar'}">${crear ? 'Crear jugador' : 'Entrar'}</button>`;
}
async function accion(a) {
  const q = a.dataset.ja;
  if (['agregar', 'aceptar', 'rechazar', 'quitar', 'quitar-pregunta', 'quitar-no', 'unirme', 'invitar', 'borrar-aviso'].includes(q)) return accionAmigos(q, a);
  if (q === 'ir-amigos') { $('jBuzon').close(); abrirAmigos(); return; }
  if (q === 'modo') { modoCuenta = a.dataset.m; pintarCuenta(); const f = $('jNombre') || $('jClave'); if (f) f.focus(); return; }
  if (['crear', 'entrar', 'proteger', 'salir'].includes(q)) {
    a.disabled = true; $('jCuentaErr').textContent = '';
    try {
      const n = $('jNombre') && $('jNombre').value, k = $('jClave') && $('jClave').value;
      if (q === 'crear') await crearCuenta(n, k);
      else if (q === 'entrar') await entrar(n, k);
      else if (q === 'proteger') await protegerCuenta(k);
      else { await salir(); modoCuenta = 'entrar'; pintarCuenta(); return; }
      modoCuenta = 'entrar';
      $('jCuenta').close();
    } catch (e) { $('jCuentaErr').textContent = e.message; }
    finally { a.disabled = false; }
  } else if (q === 'ver') {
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
  } else if (q === 'cuenta') { $('jPartidas').close(); $('jRanking').close(); $('jAmigos').close(); $('jBuzon').close(); abrir('cuenta'); }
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
    : c ? 'Las de este celular y las de la nube en las que jugaste.'
    : 'Partidas de este celular. <button class="jlink" data-ja="cuenta">Entra con tu jugador</button> para subirlas y entrar al ranking.';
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
  body.innerHTML = '<p class="hint">Cargando…</p>';
  try {
    const r = await pedir('/rest/v1/rpc/ranking', { method: 'POST', body: { p_juego: J.juego } });
    const unete = c ? '' : '<p class="hint" style="text-align:left;margin:8px 0 0"><button class="jlink" data-ja="cuenta">Entra con tu jugador</button> para aparecer aquí.</p>';
    if (!r || !r.length) { body.innerHTML = '<p>Todavía no hay partidas en el ranking. ¡Juega una!</p>' + unete; return; }
    body.innerHTML = `<table class="jtab"><thead><tr><th>#</th><th>Jugador</th><th class="n">Ganadas</th><th class="n">Jugadas</th><th class="n">En línea</th></tr></thead><tbody>${
      r.map((x, i) => `<tr class="${c && x.jugador === c.id ? 'yo' : ''}"><td>${i + 1}</td><td>${esc(x.nombre)}</td><td class="n">${x.victorias}</td><td class="n">${x.partidas}</td><td class="n">${x.victorias_en_linea}</td></tr>`).join('')}</tbody></table>
      <p class="hint" style="text-align:left;margin:8px 0 0">«En línea» son las partidas ganadas en salas con amigos. Cuentan las partidas de quienes jugaron con su jugador.</p>${unete}`;
  } catch (e) { body.innerHTML = ''; $('jRankingErr').textContent = e.message; }
}
function abrir(que) {
  if (que === 'cuenta') { modoCuenta = 'entrar'; pintarCuenta(); $('jCuenta').showModal(); }
  else if (que === 'partidas') { $('jPartidas').showModal(); subirPendientes().finally(pintarPartidas); }
  else if (que === 'ranking') { $('jRanking').showModal(); subirPendientes().finally(pintarRanking); }
  else if (que === 'amigos') abrirAmigos();
  else if (que === 'buzon') abrirBuzon();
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

/* ---------- amigos y quién está en línea ---------- */
// Mientras el juego está a la vista, cada 45 s se avisa al servidor que sigo aquí y en qué sala estoy.
// Un amigo se ve «en línea» hasta 90 s después de su último latido. Los amigos sirven en los dos juegos.
const LATIDO = 45000;
let latidoT = null, latiendo = false, otraVez = false, presT = null, resumen = null;
let amigosT = null, amigos = [], quitarId = null;
function urlJuego(juego, sala) {
  const u = new URL('../' + JUEGOS[juego].ruta + '/', location.href);
  if (sala) u.searchParams.set('sala', sala);
  return u.href;
}
function salaActual() { try { const s = J && J.sala && J.sala(); return typeof s === 'string' && /^[A-Z]{4}$/.test(s) ? s : null; } catch (e) { return null; } }
async function latir(activo) {
  if (!ON || !cuenta() || !J) return;
  const fuera = activo === false;
  if (!fuera && latiendo) { otraVez = true; return; }
  if (!fuera) latiendo = true;
  try {
    const r = await pedir('/rest/v1/rpc/latido', { method: 'POST', keepalive: fuera, body: { p_juego: J.juego, p_sala: fuera ? null : salaActual(), p_activo: !fuera } });
    if (r && !fuera) {
      resumen = r; pintarBotonAmigos();
      (Array.isArray(r.nuevos) ? r.nuevos : (r.invitaciones || []).map(x => Object.assign({ tipo: 'invitacion' }, x))).forEach(avisoNuevo);
      if ($('jBuzon').open && Array.isArray(r.nuevos) && r.nuevos.length) pintarBuzon(true);
    }
  } catch (e) {}
  finally { if (!fuera) { latiendo = false; if (otraVez) { otraVez = false; latir(); } } }
}
function programarLatido() {
  clearInterval(latidoT); latidoT = null;
  if (ON && cuenta() && !document.hidden) latidoT = setInterval(() => latir(), LATIDO);
}
// el juego la llama cuando entra o sale de una sala
function presencia() { clearTimeout(presT); presT = setTimeout(() => latir(), 400); }
function pintarBotonAmigos() {
  const b = J && J.botonAmigos && $(J.botonAmigos);
  const r = cuenta() && resumen, n = r ? r.en_linea | 0 : 0, s = r ? r.solicitudes | 0 : 0;
  if (b) b.innerHTML = '👥 Amigos' + (n ? ` <span class="jbadge on">${n} en línea</span>` : '') + (s ? ` <span class="jbadge">${s} ${s === 1 ? 'solicitud' : 'solicitudes'}</span>` : '');
  const z = J && J.botonBuzon && $(J.botonBuzon), u = r ? r.buzon | 0 : 0;
  if (z) z.innerHTML = '📬 Buzón' + (u ? ` <span class="jbadge">${u}</span>` : '');
}
// avisos emergentes: encima de todo (popover). Con una ventana abierta, lo de afuera no se puede tocar,
// así que la caja de avisos se mueve dentro de esa ventana y regresa al cerrarla.
function colocarAvisos() {
  const caja = $('jAvisos'), abiertas = [...document.querySelectorAll('dialog[open]')];
  const donde = abiertas.length ? abiertas[abiertas.length - 1] : document.body;
  if (caja.parentNode !== donde) donde.append(caja);
  if (caja.showPopover && caja.children.length) { try { if (caja.matches(':popover-open')) caja.hidePopover(); caja.showPopover(); } catch (e) {} }
}
function emergente(html, botones, ms) {
  const caja = $('jAvisos'), d = document.createElement('div');
  d.className = 'javiso'; d.setAttribute('role', 'alert');
  d.innerHTML = `<span>${html}</span><span class="row"></span>`;
  const quitar = () => { d.remove(); if (!caja.children.length && caja.hidePopover && caja.matches(':popover-open')) caja.hidePopover(); };
  botones.forEach(([txt, pri, fn]) => {
    const b = document.createElement('button');
    b.className = 'btn' + (pri ? ' pri' : ''); b.textContent = txt;
    b.onclick = () => { quitar(); if (fn) fn(); };
    d.lastElementChild.append(b);
  });
  caja.append(d);
  colocarAvisos();
  setTimeout(quitar, ms || 90000);
  if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
}
function avisoNuevo(x) {
  if (!x || !x.tipo) return;
  if (x.tipo === 'invitacion') {
    if (!JUEGOS[x.juego] || !/^[A-Z]{4}$/.test(x.sala || '') || salaActual() === x.sala) return;
    emergente(`🎲 <b>${esc(x.de)}</b> te invita a su sala de ${esc(JUEGOS[x.juego].nombre)}.`,
      [['Ahora no'], ['Unirme', true, () => unirseA(x.juego, x.sala)]]);
  } else if (x.tipo === 'solicitud') {
    const id = validUid(x.de_id);
    emergente(`👋 <b>${esc(x.de)}</b> quiere ser tu amigo.`,
      [['Ver buzón', false, () => abrir('buzon')], ['Aceptar', true, () => responderDesdeAviso(id, x.de)]], 120000);
  } else if (x.tipo === 'aceptada') {
    emergente(`🤝 <b>${esc(x.de)}</b> aceptó tu solicitud. Ya son amigos.`, [['Listo', true]], 20000);
  }
}
async function responderDesdeAviso(id, nombre) {
  if (!id) return;
  try {
    await pedir('/rest/v1/rpc/responder_amistad', { method: 'POST', body: { p_jugador: id, p_aceptar: true } });
    emergente(`🤝 Ya eres amigo de <b>${esc(nombre)}</b>.`, [['Listo', true]], 8000);
    latir();
    if ($('jAmigos').open) pintarAmigos();
    if ($('jBuzon').open) pintarBuzon();
  } catch (e) { emergente(esc(e.message), [['Cerrar', true]], 15000); }
}

/* ---------- buzón ---------- */
let buzon = [];
async function pintarBuzon(recargar) {
  const c = cuenta(), list = $('jBuzonList');
  if (!ON || !c) {
    list.innerHTML = `<li><div>${!ON ? 'El buzón necesita las cuentas, que todavía no están configuradas en este juego.'
      : 'Para recibir solicitudes e invitaciones, <button class="jlink" data-ja="cuenta">entra con tu jugador</button>.'}</div></li>`;
    return;
  }
  if (recargar !== false) {
    if (!buzon.length) list.innerHTML = '<li><div><small>Cargando…</small></div></li>';
    try { buzon = await pedir('/rest/v1/rpc/buzon', { method: 'POST', body: {} }) || []; $('jBuzonErr').textContent = ''; }
    catch (e) { $('jBuzonErr').textContent = e.message; }
  }
  if (!buzon.length) { list.innerHTML = '<li><div><small>No tienes avisos. Aquí llegan las solicitudes de amistad, las respuestas y las invitaciones a salas.</small></div></li>'; return; }
  const mia = salaActual();
  list.innerHTML = buzon.map(x => {
    const n = esc(x.nombre), id = esc(x.de), cuando = hace(x.creada), nuevo = x.leido ? '' : ' on';
    if (x.tipo === 'solicitud') return `<li><span class="jdot${nuevo}"></span><div><b>${n}</b><small>Quiere ser tu amigo · ${cuando}</small></div>
      <button class="btn" data-ja="rechazar" data-id="${id}">Rechazar</button><button class="btn pri" data-ja="aceptar" data-id="${id}">Aceptar</button></li>`;
    const borrar = `<button class="btn" data-ja="borrar-aviso" data-k="${+x.id}" aria-label="Borrar aviso">✕</button>`;
    if (x.tipo === 'aceptada') return `<li><span class="jdot${nuevo}"></span><div><b>${n}</b><small>Aceptó tu solicitud · ${cuando}</small></div>${borrar}</li>`;
    const vigente = Date.now() - new Date(x.creada) < 10 * 60000 && JUEGOS[x.juego] && x.sala !== mia;
    return `<li><span class="jdot${nuevo}"></span><div><b>${n}</b><small>Te invitó a su sala de ${esc(JUEGOS[x.juego] ? JUEGOS[x.juego].nombre : 'juego')} (${esc(x.sala)}) · ${cuando}</small></div>
      ${vigente ? `<button class="btn pri" data-ja="unirme" data-j="${esc(x.juego)}" data-s="${esc(x.sala)}">Unirme</button>` : ''}${borrar}</li>`;
  }).join('');
}
async function abrirBuzon() {
  $('jBuzonErr').textContent = '';
  $('jBuzon').showModal();
  await pintarBuzon();
  if (ON && cuenta() && buzon.some(x => !x.leido)) {
    try { await pedir('/rest/v1/rpc/marcar_leidos', { method: 'POST', body: {} }); if (resumen) { resumen.buzon = 0; pintarBotonAmigos(); } } catch (e) {}
  }
}
function unirseA(juego, sala) {
  if (!JUEGOS[juego] || !/^[A-Z]{4}$/.test(sala || '')) return;
  if ($('jAmigos').open) $('jAmigos').close();
  if ($('jBuzon').open) $('jBuzon').close();
  if (juego === J.juego && J.unirse) { J.unirse(sala); return; }
  if (salaActual() && !confirm(`Saldrás de tu sala para abrir ${JUEGOS[juego].nombre}. ¿Continuar?`)) return;
  location.href = urlJuego(juego, sala);
}
function hace(s) {
  const m = Math.round((Date.now() - new Date(s)) / 60000);
  if (!(m >= 0)) return '';
  if (m < 2) return 'hace un momento';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ayer' : d < 30 ? `hace ${d} días` : 'hace más de un mes';
}
async function pintarAmigos(recargar) {
  const c = cuenta(), list = $('jAmigosList');
  $('jAmigosForm').hidden = !(ON && c);
  if (!ON || !c) {
    list.innerHTML = `<li><div>${!ON ? 'Los amigos necesitan las cuentas, que todavía no están configuradas en este juego.'
      : 'Para agregar amigos y ver quién está en línea, <button class="jlink" data-ja="cuenta">entra con tu jugador</button>.'}</div></li>`;
    return;
  }
  if (recargar !== false) {
    if (!amigos.length) list.innerHTML = '<li><div><small>Cargando…</small></div></li>';
    try { amigos = await pedir('/rest/v1/rpc/mis_amigos', { method: 'POST', body: {} }) || []; $('jAmigosErr').textContent = ''; }
    catch (e) { $('jAmigosErr').textContent = e.message; }
  }
  if (!amigos.length) { list.innerHTML = '<li><div><small>Todavía no tienes amigos agregados. Escribe arriba el nombre del jugador de un amigo.</small></div></li>'; return; }
  const mia = salaActual();
  list.innerHTML = amigos.map(a => {
    const id = esc(a.jugador), n = esc(a.nombre);
    if (a.relacion === 'recibida') return `<li><span class="jdot"></span><div><b>${n}</b><small>Quiere ser tu amigo</small></div>
      <button class="btn" data-ja="rechazar" data-id="${id}">Rechazar</button><button class="btn pri" data-ja="aceptar" data-id="${id}">Aceptar</button></li>`;
    if (a.relacion === 'enviada') return `<li><span class="jdot"></span><div><b>${n}</b><small>Solicitud enviada</small></div>
      <button class="btn" data-ja="quitar" data-id="${id}">Cancelar</button></li>`;
    if (quitarId === a.jugador) return `<li><span class="jdot${a.en_linea ? ' on' : ''}"></span><div><b>¿Quitar a ${n}?</b><small>Dejarán de ver si el otro está en línea.</small></div>
      <button class="btn" data-ja="quitar-no">No</button><button class="btn danger" data-ja="quitar" data-id="${id}">Sí, quitar</button></li>`;
    const donde = a.en_linea ? `En ${esc(JUEGOS[a.juego] ? JUEGOS[a.juego].nombre : 'línea')}${a.sala ? ' · sala ' + esc(a.sala) : ''}`
      : a.visto ? `Desconectado · ${hace(a.visto)}` : 'Desconectado';
    const unir = a.en_linea && a.sala && a.sala !== mia && JUEGOS[a.juego] ? `<button class="btn pri" data-ja="unirme" data-j="${esc(a.juego)}" data-s="${esc(a.sala)}">Unirme</button>` : '';
    const inv = mia && a.en_linea && a.sala !== mia ? `<button class="btn" data-ja="invitar" data-id="${id}" data-n="${n}">Invitar</button>` : '';
    return `<li><span class="jdot${a.en_linea ? ' on' : ''}" title="${a.en_linea ? 'En línea' : 'Desconectado'}"></span><div><b>${n}</b><small>${donde}</small></div>
      ${unir}${inv}<button class="btn" data-ja="quitar-pregunta" data-id="${id}" aria-label="Quitar a ${n}">✕</button></li>`;
  }).join('');
}
const RESP_AMISTAD = {
  enviada: n => `Listo: ${n} verá tu solicitud la próxima vez que abra uno de los juegos.`,
  aceptada: n => `Ya son amigos: ${n} también te había mandado solicitud.`,
  ya_amigos: n => `${n} ya es tu amigo.`,
  pendiente: n => `Ya hay una solicitud pendiente con ${n}.`,
  no_existe: () => 'No hay ningún jugador con ese nombre. Revisa cómo lo escribió tu amigo.',
  tu_mismo: () => 'Ese nombre es el tuyo.',
  limite: () => 'Tienes muchas solicitudes sin respuesta. Espera a que te contesten.'
};
async function accionAmigos(q, a) {
  const id = validUid(a.dataset.id);
  $('jAmigosErr').textContent = '';
  if (q === 'quitar-pregunta') { quitarId = id; return pintarAmigos(false); }
  if (q === 'quitar-no') { quitarId = null; return pintarAmigos(false); }
  if (q === 'unirme') return unirseA(a.dataset.j, a.dataset.s);
  a.disabled = true;
  try {
    if (q === 'agregar') {
      const n = limpiarNombre($('jAmigoNombre').value);
      const pedirAmistad = () => pedir('/rest/v1/rpc/solicitar_amistad', { method: 'POST', body: { p_nombre: n } });
      let r = await pedirAmistad();
      // «no existe» también sale si mi propia sesión no tiene jugador: se repara y se intenta otra vez
      if (r === 'no_existe') { await asegurarJugador(); r = await pedirAmistad(); }
      $('jAmigoNota').textContent = (RESP_AMISTAD[r] || (() => 'Listo.'))(n);
      if (r === 'enviada' || r === 'aceptada') $('jAmigoNombre').value = '';
    } else if (q === 'aceptar' || q === 'rechazar') {
      await pedir('/rest/v1/rpc/responder_amistad', { method: 'POST', body: { p_jugador: id, p_aceptar: q === 'aceptar' } });
    } else if (q === 'borrar-aviso') {
      await pedir('/rest/v1/rpc/borrar_aviso', { method: 'POST', body: { p_id: +a.dataset.k } });
    } else if (q === 'quitar') {
      quitarId = null;
      await pedir('/rest/v1/rpc/quitar_amistad', { method: 'POST', body: { p_jugador: id } });
    } else if (q === 'invitar') {
      const mia = salaActual();
      if (!mia) throw new Error('Primero crea una sala o únete a una.');
      const ok = await pedir('/rest/v1/rpc/invitar', { method: 'POST', body: { p_jugador: id, p_juego: J.juego, p_sala: mia } });
      $('jAmigoNota').textContent = ok ? `Invitación enviada a ${a.dataset.n}. Le llegará en menos de un minuto.` : 'Espera unos segundos antes de volver a invitar.';
    }
    if ($('jAmigos').open) await pintarAmigos();
    if ($('jBuzon').open) await pintarBuzon();
    latir();
  } catch (e) { $('jAmigosErr').textContent = e.message; $('jBuzonErr').textContent = e.message; }
  finally { a.disabled = false; }
}
function abrirAmigos() {
  $('jAmigoNota').textContent = ''; $('jAmigosErr').textContent = cuentaRota; quitarId = null;
  $('jAmigos').showModal();
  pintarAmigos();
  clearInterval(amigosT);
  amigosT = setInterval(() => { if ($('jAmigos').open && !document.hidden) pintarAmigos(); }, 15000);
}

/* ---------- red para el juego en línea ---------- */
// Servidores STUN/TURN de Cloudflare (por medio de cloudflare/turn-worker.js). Sin ellos, o si no
// responden, PeerJS usa los suyos. Se piden antes de crear o unirse a una sala y se guardan un rato.
let ice = null;
async function prepararRed() {
  const url = window.JUEGOS_TURN_URL;
  if (!url || (ice && ice.hasta > Date.now())) return;
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) return;
    const d = await r.json();
    let s = d && d.iceServers;
    if (!s) return;
    if (!Array.isArray(s)) s = [s];
    // los navegadores tardan con el puerto 53: Cloudflare recomienda quitarlo
    s = s.map(x => Object.assign({}, x, { urls: (Array.isArray(x.urls) ? x.urls : [x.urls]).filter(u => typeof u === 'string' && !/:53(\?|$)/.test(u)) })).filter(x => x.urls.length);
    if (!s.length) return;
    const ttl = Number(d.ttl) > 0 ? Number(d.ttl) : 3600;
    ice = { servidores: s, hasta: Date.now() + ttl * 1000 / 2 };
  } catch (e) {}
}
function opcionesPeer() { return ice && ice.hasta > Date.now() ? { config: { iceServers: ice.servidores } } : {}; }

/* ---------- inicio ---------- */
function init(o) {
  J = o;
  montar();
  pintarBoton();
  revisarCuenta().then(subirPendientes);
  window.addEventListener('online', subirPendientes);
  // el otro juego pudo entrar, salir o cambiar el jugador
  window.addEventListener('storage', e => { if (e.key === SES) { ses = leer(SES); avisar(); } });
  // presencia: en línea mientras el juego está a la vista
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { programarLatido(); latir(false); } else { programarLatido(); latir(); }
  });
  window.addEventListener('pagehide', () => latir(false));
  pintarBotonAmigos(); programarLatido();
  // ?sala=ABCD: viene de la lista de amigos o de una invitación en el otro juego
  const q = new URLSearchParams(location.search), sala = (q.get('sala') || '').toUpperCase();
  if (q.has('sala')) {
    q.delete('sala');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    if (/^[A-Z]{4}$/.test(sala) && J.unirse) setTimeout(() => J.unirse(sala), 300);
  }
}
const validUid = x => typeof x === 'string' && UUID.test(x) ? x : null;

window.Juegos = { init, configurado: ON, cuenta, guardar, abrir, subirPendientes, validUid, prepararRed, opcionesPeer, cambiarNombre, presencia,
  visor: { abrir: abrirVisor, cerrar: cerrarVisor, get activo() { return visor.activo; } } };
})();
