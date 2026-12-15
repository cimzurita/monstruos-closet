// Jugadores, partidas guardadas, ranking, amigos en línea y visor de repeticiones.
// El mismo archivo sirve a Monstruos del Clóset y a Tercia: cópialo igual en los dos repositorios.
// Usa Supabase por su API REST (sin librería). Sin supabase-config.js las partidas se guardan
// solo en este celular y las repeticiones funcionan igual.
(function () {
'use strict';
const CFG = window.JUEGOS_SUPABASE || {};
const ON = !!(CFG.url && CFG.key);
const BASE = ON ? String(CFG.url).replace(/\/+$/, '') : '';
const SES = 'juegos-sesion';            // compartida por los juegos (mismo sitio en GitHub Pages)
const MAX_LOCAL = 30;
// cada nombre se vuelve un correo interno (nunca se manda nada a esa dirección)
const DOMINIO = 'jugadores.cimzurita.github.io';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let J = null;                            // opciones del juego: {juego, verRepeticion, alCambiar, boton, botonAmigos, botonBuzon, nombre, modo, sala, unirse}
// los juegos que comparten jugadores y amigos; «ruta» es su carpeta en GitHub Pages
const JUEGOS = { monstruos: { nombre: 'Monstruos del Clóset', ruta: 'monstruos-closet' }, tercia: { nombre: 'Tercia', ruta: 'tercia' }, tuercas: { nombre: 'Tuercas', ruta: 'tuercas' } };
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
  pasarPartidas(viejo); avisar(); subirPendientes(); traerMiAvatar();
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
  avisar(); subirPendientes(); traerMiAvatar();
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
    avisar(); traerMiAvatar();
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
// Hazañas que no dependen de las reglas: se anotan al ganador cuando quien hospeda guarda la partida.
let ultimaMesa = null;
function hazanasGenerales(d) {
  const w = d.jugadores && d.jugadores[d.ganador];
  if (!w) return d;
  const h = w.hazanas = Object.assign({}, w.hazanas), suma = k => { h[k] = (h[k] || 0) + 1; };
  const hora = new Date().getHours();
  if (hora < 5) suma('noct');
  if (d.en_linea && d.jugadores.filter(x => x.tipo !== 'compu').length >= 4) suma('sala4');
  // revancha: la misma mesa que la partida anterior y ahora gana alguien que antes perdió
  const firma = J.juego + ':' + d.jugadores.map(x => x.usuario || x.nombre).sort().join('|'), quien = w.usuario || w.nombre;
  if (ultimaMesa && ultimaMesa.firma === firma && ultimaMesa.ganador !== quien) suma('revancha');
  ultimaMesa = { firma, ganador: quien };
  return d;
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
.jarbol{max-height:min(60vh,540px);overflow:auto}.jarbol ul{list-style:none;margin:0;padding:0 0 0 12px;border-left:2px solid #ffffff22}
.jarbol>ul{border:0;padding:0}.jarbol li{margin:6px 0}.jarbol .nodo{display:flex;align-items:center;gap:8px}.jarbol .nodo small{color:var(--mute)}
.jlist .won{color:var(--good);font-weight:800}
.jlist .btn{min-height:38px;padding:0 12px;font-size:14px;flex:none}
.jtab{width:100%;border-collapse:collapse;font-size:15px}
.jtab th,.jtab td{padding:7px 6px;text-align:left;border-bottom:1px solid #ffffff1a}
.jtab td.n,.jtab th.n{text-align:right;font-variant-numeric:tabular-nums}
.jtab tr.yo td{color:var(--acc);font-weight:800}
.jtab tr.prov td{opacity:.7}.jtab td small{color:var(--mute);font-weight:400}
#jRankingBody .seg{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px}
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
.jstats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0 4px}
.jtile{background:#ffffff10;border-radius:12px;padding:8px 6px;text-align:center}
.jtile b{display:block;font-size:22px;line-height:1.2;font-variant-numeric:tabular-nums}
.jtile b span{font-size:13px;color:var(--good)}
.jguia,.jguia[popover]{position:fixed;inset:auto;margin:0;z-index:40;box-sizing:border-box;padding:12px 14px;border-radius:14px;background:#221c2b;border:2px solid var(--acc);box-shadow:0 10px 30px #000c;color:var(--ink);overflow:visible;max-height:none}
.jguia>b{display:block;font-size:17px;margin:2px 0 4px}.jguia p b{color:var(--acc)}.jguia p{margin:0 0 8px;line-height:1.4;text-align:left}.jguia>small{color:var(--mute);font-size:12px}
.jguia .row{margin:0;gap:6px;justify-content:flex-end;flex-wrap:wrap}.jguia .btn{min-height:40px;padding:0 14px}
.jguia-foco{outline:3px solid var(--acc)!important;outline-offset:3px;border-radius:12px;position:relative;z-index:5}
.jtile b.largo{font-size:16px;line-height:1.65;white-space:nowrap}
.jtile small{color:var(--mute);font-size:12px}
.jsub{margin:12px 0 6px;font-weight:800;text-align:left}
.jsub small{font-weight:400;color:var(--mute)}
.jdots{display:flex;gap:5px;flex-wrap:wrap}
.jdots span{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;background:#ffffff1f;color:var(--mute)}
.jdots span.g{background:var(--good);color:#06200f}
.jlogros{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.jlogro{background:#ffffff14;border-radius:12px;padding:8px 4px;text-align:center;display:flex;flex-direction:column;gap:2px}
.jlogro span{font-size:24px}
.jlogro b{font-size:12px;line-height:1.2}
.jlogro small{font-size:11px;color:var(--mute)}
.jlogro.off{opacity:.45;filter:grayscale(1)}
.jlogro em{font-style:normal;font-size:11px;font-weight:800;margin-top:auto;padding-top:2px}
.jlogro.t-b:not(.off){box-shadow:inset 0 0 0 2px #cd7f3266}.jlogro.t-p:not(.off){box-shadow:inset 0 0 0 2px #c0c0c088}
.jlogro.t-o:not(.off){box-shadow:inset 0 0 0 2px #ffd70099}.jlogro.t-x:not(.off){box-shadow:inset 0 0 0 2px #9fe7ff;background:#9fe7ff22}
.jpuntos{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:#ffffff10;border-radius:14px;padding:10px 12px;margin:0 0 10px}
.jpuntos>div:first-child b{display:block;font-size:26px;line-height:1.1;font-variant-numeric:tabular-nums}
.jpuntos small{display:block;color:var(--mute);font-size:12px}
.jtrofeos{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:flex-end}
.jtrofeos span{font-size:18px;white-space:nowrap}.jtrofeos span b{font-size:16px}
.jtrofeos small{flex-basis:100%;text-align:right}
#jPerfilBody .seg{display:flex;gap:6px;flex-wrap:wrap}
@media(max-width:380px){.jstats,.jlogros{grid-template-columns:repeat(2,minmax(0,1fr))}}
.javiso{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:14px;background:#221c2b;border:2px solid var(--acc);box-shadow:0 8px 24px #000a;color:var(--ink)}
.javiso .row{margin:0;gap:6px;justify-content:flex-end}
#jAmigosForm{margin-bottom:10px}
.jlist .btn.danger{background:var(--bad,#ff6b5b);border-color:var(--bad,#ff6b5b);color:#fff}
body.jrep{padding-bottom:120px}
.jcab{flex:none;display:inline-block;vertical-align:middle;line-height:0}.jtab .jcab{margin-right:6px}
#jAvatar{width:min(96vw,620px);max-width:none}#jAvatar[open]{display:flex;flex-direction:column;max-height:96dvh;overflow:hidden}#jAvatar>h2{margin-bottom:4px}
.javtop{display:flex;gap:10px;align-items:flex-end;justify-content:center;background:radial-gradient(circle at 50% 60%,#ffffff1f,#0000 70%);border-radius:14px;padding:6px 0}
.javtop{flex:none}.javtop>svg{height:min(26dvh,250px);width:auto}.javtop>div{display:flex;flex-direction:column;align-items:center;gap:4px}
.jtitulo{display:block;font-size:12px;font-weight:800;color:var(--acc);text-align:center;max-width:120px}
#jAvatarTabs{flex:none;display:flex;gap:6px;overflow-x:auto;margin:8px 0 6px;padding-bottom:4px;scrollbar-width:thin}
#jAvatarTabs button{flex:none;min-height:38px;padding:0 13px;border-radius:99px;border:1px solid #ffffff33;background:#ffffff12;color:var(--ink);font:inherit;font-size:15px;font-weight:700;cursor:pointer}
#jAvatarTabs button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:#1a1405}
#jAvatarBody{flex:1 1 auto;min-height:110px;overflow:auto;display:flex;flex-direction:column;gap:10px;text-align:left}
.javg>b{display:block;font-size:14px;margin-bottom:4px}.javops{display:flex;flex-wrap:wrap;gap:6px}.javops.sub{margin-top:6px;padding-left:10px;border-left:2px solid #ffffff22}
.jchip{min-height:36px;padding:4px 11px;border-radius:99px;border:1px solid #ffffff33;background:#ffffff12;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
.jchip[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:#1a1405;font-weight:800}
.jchip.lock{opacity:.6;border-style:dashed;display:flex;flex-direction:column;align-items:flex-start;line-height:1.2;border-radius:12px}.jchip.lock small{font-size:11px;color:var(--mute)}
.jsw{width:32px;height:32px;border-radius:50%;border:2px solid #ffffff44;cursor:pointer;padding:0;color:var(--ink);background:#ffffff12;font-weight:800}
.jsw[aria-pressed=true]{outline:3px solid var(--acc);outline-offset:2px}
.javnota{color:var(--mute);font-size:12px;display:block;width:100%}
#jAvatar .row{flex:none}#jAvatarNota{flex:none;margin:6px 0 0;font-size:13px;color:var(--mute);text-align:left;min-height:1.3em}
.jptop{display:flex;gap:12px;align-items:center;margin:0 0 8px}.jptop>.javfig{flex:none;width:92px}.jptop>.javfig svg{width:92px;height:auto}
.jptop>div:last-child{flex:1;min-width:0;text-align:left}.jptop .hint{text-align:left;margin:0 0 6px}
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
<dialog id="jPerfil"><h2 tabindex="-1" autofocus id="jPerfilT">Perfil</h2><div id="jPerfilBody"></div><p class="err" id="jPerfilErr" role="alert"></p>
  <div class="row"><button class="btn pri" data-jx="cerrar">Cerrar</button></div></dialog>
<dialog id="jAvatar"><h2 tabindex="-1" autofocus>Mi avatar</h2><div class="javtop" id="jAvatarVista"></div>
  <div id="jAvatarTabs" role="group" aria-label="Qué cambiar"></div><div id="jAvatarBody"></div>
  <p id="jAvatarNota" aria-live="polite"></p><p class="err" id="jAvatarErr" role="alert"></p>
  <div class="row"><button class="btn" data-jav="azar">🎲 Al azar</button><button class="btn" data-jx="cerrar">Cancelar</button><button class="btn pri" data-jav="guardar">Guardar</button></div></dialog>
<div class="javisos" id="jAvisos" popover="manual" aria-live="polite"></div>
<dialog id="jArbol"><h2 tabindex="-1" autofocus>Árbol del contagio</h2><div class="jarbol" id="jArbolBody"></div><p class="err" id="jArbolErr" role="alert"></p>
  <div class="row"><button class="btn pri" data-jx="cerrar">Cerrar</button></div></dialog>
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
    const av = e.target.closest('[data-jav]');
    if (av) botonAvatar(av);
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
    row.innerHTML = `<button class="btn" data-ja="salir">Cerrar sesión</button><button class="btn" data-ja="avatar">🧍 Mi avatar</button><button class="btn" data-ja="perfil">📊 Mi perfil</button><button class="btn pri" data-jx="cerrar">Listo</button>`;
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
  if (q === 'avatar') { if ($('jCuenta').open) $('jCuenta').close(); return abrirAvatar(); }
  if (q === 'rank-vista') { rankVista = a.dataset.v; return pintarRanking(); }
  if (q === 'arbol') return abrirArbol();
  if (['perfil', 'perfil-juego', 'perfil-agregar', 'perfil-aceptar'].includes(q)) {
    if (q === 'perfil' && $('jCuenta').open) $('jCuenta').close();
    if (q === 'perfil' && $('jArbol').open) $('jArbol').close();
    return accionPerfil(q, a);
  }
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
  } else if (q === 'cuenta') { ['jPartidas', 'jRanking', 'jAmigos', 'jBuzon', 'jPerfil', 'jArbol'].forEach(d => { if ($(d).open) $(d).close(); }); abrir('cuenta'); }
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
// Temporadas del Elo: trimestres en hora del centro de México, como en el servidor («2026-T4»).
const MESES_T = ['ene–mar', 'abr–jun', 'jul–sep', 'oct–dic'];
function temporadaActual(d = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: 'numeric' }).formatToParts(d);
  const y = +f.find(x => x.type === 'year').value, m = +f.find(x => x.type === 'month').value;
  return { y, q: Math.ceil(m / 3) };
}
const claveT = t => `${t.y}-T${t.q}`;
const anteriorT = t => t.q > 1 ? { y: t.y, q: t.q - 1 } : { y: t.y - 1, q: 4 };
function nombreT(c) { const m = /^(\d{4})-T([1-4])$/.exec(c || ''); return m ? `${MESES_T[m[2] - 1]} ${m[1]}` : c; }
function diasRestantes() {
  const t = temporadaActual(), fin = Date.UTC(t.q === 4 ? t.y + 1 : t.y, t.q === 4 ? 0 : t.q * 3, 1, 6);   // 0 h en el centro de México
  return Math.max(1, Math.ceil((fin - Date.now()) / 86400000));
}
// Divisiones por Elo
function division(elo) {
  return elo >= 1250 ? ['🔷', 'Diamante'] : elo >= 1150 ? ['🟡', 'Oro'] : elo >= 1050 ? ['⚪', 'Plata'] : ['🟤', 'Bronce'];
}
const lugar = n => `${n}.º`;
let rankVista = 'temporada';
async function pintarRanking() {
  const body = $('jRankingBody'), c = cuenta();
  $('jRankingErr').textContent = '';
  if (!ON) { body.innerHTML = '<p>El ranking necesita las cuentas, que todavía no están configuradas en este juego.</p>'; return; }
  const t = temporadaActual(), ant = anteriorT(t);
  const vistas = [['temporada', 'Temporada'], ['anterior', nombreT(claveT(ant))], ['historico', 'Histórico'], ['victorias', 'Victorias']];
  let seg = `<div class="seg" role="group" aria-label="Qué ranking">${vistas.map(([k, n]) => `<button aria-pressed="${k === rankVista}" data-ja="rank-vista" data-v="${k}">${esc(n)}</button>`).join('')}</div>`;
  body.innerHTML = seg + '<p class="hint">Cargando…</p>';
  const unete = c ? '' : '<p class="hint" style="text-align:left;margin:8px 0 0"><button class="jlink" data-ja="cuenta">Entra con tu jugador</button> para aparecer aquí.</p>';
  const nombre = x => `${cabeza(x.jugador, x.nombre, 28)}<button class="jlink" data-ja="perfil" data-id="${esc(x.jugador)}">${esc(x.nombre)}</button>`;
  try {
    seg += await lineaOculto();
    if (rankVista === 'victorias') {
      const r = await pedir('/rest/v1/rpc/ranking', { method: 'POST', body: { p_juego: J.juego } });
      if (r && r.length) await avatares(r.map(x => x.jugador));
      if (!r || !r.length) { body.innerHTML = seg + '<p>Todavía no hay partidas en el ranking. ¡Juega una!</p>' + unete; return; }
      body.innerHTML = seg + `<table class="jtab"><thead><tr><th>#</th><th>Jugador</th><th class="n">Ganadas</th><th class="n">Jugadas</th><th class="n">En línea</th></tr></thead><tbody>${
        r.map((x, i) => `<tr class="${c && x.jugador === c.id ? 'yo' : ''}"><td>${i + 1}</td><td>${nombre(x)}</td><td class="n">${x.victorias}</td><td class="n">${x.partidas}</td><td class="n">${x.victorias_en_linea}</td></tr>`).join('')}</tbody></table>
        <p class="hint" style="text-align:left;margin:8px 0 0">Todas las partidas guardadas, también contra la computadora. «En línea» son las ganadas en salas con amigos. Toca un nombre para ver su perfil.</p>${unete}`;
      return;
    }
    const p_temporada = rankVista === 'historico' ? 'historico' : rankVista === 'anterior' ? claveT(ant) : null;
    const r = await pedir('/rest/v1/rpc/ranking_elo', { method: 'POST', body: { p_juego: J.juego, p_temporada } });
    if (r && r.length) await avatares(r.map(x => x.jugador));
    const titulo = rankVista === 'temporada' ? `Temporada ${nombreT(claveT(t))} · termina en ${diasRestantes()} ${diasRestantes() === 1 ? 'día' : 'días'}`
      : rankVista === 'anterior' ? `Temporada ${nombreT(claveT(ant))} · terminada` : 'Todas las temporadas juntas';
    const head = seg + `<p class="jsub">${esc(titulo)}</p>`;
    const nota = `<p class="hint" style="text-align:left;margin:8px 0 0">Cuentan las partidas en línea entre jugadores con cuenta. Todos empiezan cada temporada (enero, abril, julio y octubre) con 1000. Con 5 partidas en la temporada tienes puesto. Divisiones: 🟤 Bronce, ⚪ Plata desde 1050, 🟡 Oro desde 1150 y 🔷 Diamante desde 1250.</p>`;
    if (!r || !r.length) { body.innerHTML = head + `<p>${rankVista === 'temporada' ? 'Nadie ha jugado en línea esta temporada. ¡Arma una sala con tus amigos!' : 'No hubo partidas en línea.'}</p>` + nota + unete; return; }
    body.innerHTML = head + `<table class="jtab"><thead><tr><th>#</th><th>Jugador</th><th class="n">Elo</th><th class="n">Ganadas</th></tr></thead><tbody>${
      r.map(x => { const [i, d] = division(x.elo); return `<tr class="${c && x.jugador === c.id ? 'yo' : ''}${x.puesto ? '' : ' prov'}"><td>${x.puesto ? x.puesto : '–'}</td><td>${nombre(x)}${x.puesto ? '' : ' <small>provisional</small>'}</td>
        <td class="n"><span title="${d}">${i}</span> ${x.elo}</td><td class="n">${x.victorias} de ${x.partidas}</td></tr>`; }).join('')}</tbody></table>${nota}${unete}`;
  } catch (e) { body.innerHTML = seg; $('jRankingErr').textContent = e.message; }
}
// Jefe oculto de la semana: quién es solo se sabe cuando alguien le gana (o cuando termina la semana)
async function lineaOculto() {
  try {
    const x = await pedir('/rest/v1/rpc/jefe_oculto_info', { method: 'POST', auth: !!cuenta(), body: {} });
    const a = x && x.actual, b = x && x.anterior;
    if (!a && !b) return '';
    const n = s => `<b>${esc(s)}</b>`;
    const hoy = !a ? '' : a.descubierto ? `🕵️ Jefe oculto de la semana: ${n(a.nombre)} (lo descubrió ${esc(a.por)})`
      : '🕵️ Hay un jefe oculto esta semana y nadie lo ha descubierto: gana una partida en la que juegue para revelarlo.';
    const ayer = b && b.nombre ? ` La semana pasada era ${n(b.nombre)}${b.descubierto ? '' : ' y nadie lo descubrió'}.` : '';
    return `<p class="hint" style="text-align:left;margin:6px 0">${hoy}${ayer}</p>`;
  } catch (e) { return ''; }               // sin la función todavía (esquema viejo)
}
// Árbol del contagio: desde las leyendas, quién contagió a quién
async function abrirArbol() {
  const body = $('jArbolBody');
  $('jArbolErr').textContent = ''; body.innerHTML = '<p class="hint">Cargando…</p>';
  if (!$('jArbol').open) $('jArbol').showModal();
  try {
    const r = await pedir('/rest/v1/rpc/arbol_contagio', { method: 'POST', body: {} }) || [];
    if (!r.length) { body.innerHTML = '<p>Todavía no hay contagio.</p>'; return; }
    await avatares(r.map(x => x.jugador));
    const hijos = new Map();
    for (const x of r) { const k = x.por || ''; if (!hijos.has(k)) hijos.set(k, []); hijos.get(k).push(x); }
    const fecha = s => new Date(s).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    const rama = (k, d) => d > 40 || !hijos.has(k) ? '' : `<ul>${hijos.get(k).map(x => `<li><div class="nodo">${cabeza(x.jugador, x.nombre, 26)}<button class="jlink" data-ja="perfil" data-id="${esc(x.jugador)}">${esc(x.nombre)}</button>
      <small>${x.generacion ? `generación ${x.generacion} · ${fecha(x.cuando)}` : 'paciente cero'}</small></div>${rama(x.jugador, d + 1)}</li>`).join('')}</ul>`;
    body.innerHTML = rama('', 0) + `<p class="hint" style="text-align:left;margin:8px 0 0">Te contagias al ganar una partida (sin la computadora) en la que juega alguien contagiado. ${r.length - 1} ${r.length === 2 ? 'contagiado' : 'contagiados'} hasta ahora.</p>`;
  } catch (e) { body.innerHTML = ''; $('jArbolErr').textContent = e.message; }
}
function abrir(que, extra) {
  if (que === 'cuenta') { modoCuenta = 'entrar'; pintarCuenta(); $('jCuenta').showModal(); }
  else if (que === 'partidas') { $('jPartidas').showModal(); subirPendientes().finally(pintarPartidas); }
  else if (que === 'ranking') { $('jRanking').showModal(); subirPendientes().finally(pintarRanking); }
  else if (que === 'amigos') abrirAmigos();
  else if (que === 'buzon') abrirBuzon();
  else if (que === 'perfil') abrirPerfil(extra);
  else if (que === 'avatar') abrirAvatar();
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
// Un amigo se ve «en línea» hasta 90 s después de su último latido. Los amigos sirven en todos los juegos.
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
      if ('marca' in r && cuenta()) {
        const m = r.marca || '';
        if (m !== miMarca()) { escribir(MKK, { id: cuenta().id, m }); window.dispatchEvent(new CustomEvent('juegos-avatar')); }
      }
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
    try { amigos = await pedir('/rest/v1/rpc/mis_amigos', { method: 'POST', body: {} }) || []; $('jAmigosErr').textContent = cuentaRota; await avatares(amigos.map(a => a.jugador)); }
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
    return `<li><span class="jdot${a.en_linea ? ' on' : ''}" title="${a.en_linea ? 'En línea' : 'Desconectado'}"></span>${cabeza(a.jugador, a.nombre, 36)}<div><b><button class="jlink" data-ja="perfil" data-id="${id}">${n}</button></b><small>${donde}</small></div>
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

/* ---------- perfil y estadísticas ---------- */
// Logros: se calculan con las estadísticas de todos los juegos.
// [ícono, nombre, qué pide, valor, meta, puntos (como en Xbox), trofeo (b bronce, p plata, o oro, x platino, como en PlayStation)]
// Los logros solo cuentan partidas sin la computadora: salen de «logros» de cada juego (el servidor ya
// quitó esas partidas). Sin ese dato (esquema viejo) no se gana ninguno.
const deLogros = x => (x && x.logros) || { partidas: 0, victorias: 0, victorias_en_linea: 0, mejor_racha: 0, hazanas: {} };
function logros(p) {
  const g = Object.values(p.juegos || {}).filter(Boolean).map(deLogros), suma = k => g.reduce((s, x) => s + (x[k] | 0), 0);
  const max = k => g.reduce((s, x) => Math.max(s, x[k] | 0), 0);
  const haz = k => g.reduce((s, x) => s + ((x.hazanas && x.hazanas[k]) | 0), 0);
  // Elo: el mejor de cualquier temporada y cómo terminaron las temporadas pasadas
  const elos = Object.values(p.juegos || {}).filter(Boolean).map(x => x.elo).filter(Boolean), pasadas = elos.flatMap(x => x.pasadas || []);
  const mejorElo = elos.reduce((s, x) => Math.max(s, x.mejor | 0), 0);
  const podio = pasadas.filter(x => x.puesto && x.puesto <= 3 && x.clasificados >= 3).length;
  const campeon = pasadas.filter(x => x.puesto === 1 && x.clasificados >= 2).length;
  return [
    ['🏆', 'Primera victoria', 'Gana una partida', suma('victorias'), 1, 10, 'b'],
    ['🥇', 'Diez victorias', 'Gana 10 partidas', suma('victorias'), 10, 20, 'p'],
    ['👑', 'Cincuenta victorias', 'Gana 50 partidas', suma('victorias'), 50, 50, 'o'],
    ['🔥', 'En racha', 'Gana 3 seguidas', max('mejor_racha'), 3, 15, 'b'],
    ['⚡', 'Imparable', 'Gana 5 seguidas', max('mejor_racha'), 5, 40, 'o'],
    ['🌐', 'Con amigos', 'Gana una partida en línea', suma('victorias_en_linea'), 1, 15, 'b'],
    ['🎲', 'Cien partidas', 'Juega 100 partidas', suma('partidas'), 100, 30, 'p'],
    ['🃏', 'De todo', 'Juega al menos dos de los juegos', g.filter(x => x.partidas > 0).length, 2, 10, 'b'],
    ['🤝', 'Buena compañía', 'Ten 3 amigos', p.amigos | 0, 3, 15, 'b'],
    ['🌙', 'Nocturno', 'Gana una partida entre las 12 y las 5 de la mañana', haz('noct'), 1, 10, 'b'],
    ['🧱', 'Remontada', 'Gana una partida en la que llegaste a ir último', haz('remonta'), 1, 40, 'o'],
    ['🎖️', 'Veterano', 'Juega en 30 días distintos', p.dias_logros | 0, 30, 50, 'o'],
    ['👥', 'Sala llena', 'Gana una partida en línea con 4 personas o más', haz('sala4'), 1, 20, 'p'],
    ['🔁', 'Revancha cobrada', 'Gana la revancha contra quien te acaba de ganar', haz('revancha'), 1, 25, 'p'],
    ['⚪', 'División Plata', 'Llega a 1050 de Elo en una temporada', mejorElo, 1050, 15, 'b'],
    ['🟡', 'División Oro', 'Llega a 1150 de Elo en una temporada', mejorElo, 1150, 30, 'p'],
    ['🔷', 'División Diamante', 'Llega a 1250 de Elo en una temporada', mejorElo, 1250, 60, 'o'],
    ['🏅', 'Podio', 'Termina una temporada entre los 3 primeros (con 3 clasificados o más)', podio, 1, 30, 'p'],
    ['🏆', 'Campeón de temporada', 'Termina una temporada en primer lugar (con 2 clasificados o más)', campeon, 1, 60, 'o']
  ];
}
// Logros de un juego: salen de las hazañas que el juego anota en cada partida ({clave: veces}).
const LOGROS_JUEGO = {
  monstruos: h => {
    const cartas = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(v => h['c' + v] > 0).length;
    return [
      ['👑', 'Larga vida al Rey', 'Gana una ronda con el Rey Sombra (10)', h.c10 | 0, 1, 10, 'b'],
      ['💡', 'Luz en la oscuridad', 'Gana una ronda con La Lamparita (0)', h.c0 | 0, 1, 20, 'p'],
      ['🥥', 'Usurpador', 'Roba el Rey Sombra con el Coco Usurpador (9)', h.coco | 0, 1, 15, 'b'],
      ['🐭', 'Pequeño pero bravo', 'Gana un duelo con la Pelusa Adivina (1)', h.duelo1 | 0, 1, 40, 'o'],
      ['🎩', 'As bajo la manga', 'Sin cartas en el mazo, toma la escondida con tu Bruja del Clóset (5) y gana la ronda con ella', h.reserva | 0, 1, 50, 'o'],
      ['😿', 'Tan cerca', 'Pierde un duelo con el Coco Usurpador (9)', h.duelo9 | 0, 1, 15, 'b'],
      ['🗂️', 'Coleccionista', 'Gana una ronda con cada carta, del 0 al 10', cartas, 11, 60, 'o'],
      ['🛡️', 'Intocable', 'Gana una ronda justo después de jugar el Fantasma Sábana (4)', h.intocable | 0, 1, 20, 'p'],
      ['🔮', 'Adivina', 'Saca a alguien de la ronda con la Pelusa Adivina (1)', h.pelusa | 0, 1, 15, 'b'],
      ['🎯', 'Ojo de águila', 'Saca a alguien adivinando que tiene el Rey Sombra (10)', h.pelusa10 | 0, 1, 40, 'o'],
      ['🌀', 'Calcetín afortunado', 'Gana la ronda con la carta que te tocó en el Remolino de Calcetines (7)', h.remolino | 0, 1, 25, 'p'],
      ['🧙', 'Hechizo directo', 'Obliga a otro a tirar el Rey Sombra con la Bruja del Clóset (5)', h.bruja10 | 0, 1, 20, 'p'],
      ['🔄', 'Cambiazo maestro', 'Quítale el Rey Sombra a alguien con el Duende Cambiazo (8)', h.cambiazo | 0, 1, 20, 'p'],
      ['👻', 'Último en pie', 'Gana una ronda porque todos los demás quedaron fuera', h.ultimo | 0, 1, 15, 'b'],
      ['🌑', 'Partida perfecta', 'Gana una partida sin perder ninguna ronda', h.perfecta | 0, 1, 50, 'o']
    ];
  },
  tercia: h => {
    const numeros = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(v => h['t' + v] > 0).length;
    return [
      ['🎰', 'Siete de la suerte', 'Gana la partida con la tercia de 7', h.siete | 0, 1, 15, 'b'],
      ['🔗', 'Enlazadas', 'Gana en modo picante con dos tercias enlazadas', h.enlazadas | 0, 1, 20, 'p'],
      ['🧠', 'Memoria de elefante', 'Junta una tercia con tres cartas del centro', h.centro | 0, 1, 20, 'p'],
      ['🪞', 'Mírate al espejo', 'Junta una tercia con tres cartas de tu propia mano', h.espejo | 0, 1, 25, 'p'],
      ['🕵️', 'Ladrón de cartas', 'Junta una tercia con cartas de tres jugadores distintos', h.ladron | 0, 1, 25, 'p'],
      ['⚡', 'Relámpago', 'Gana la partida en tus primeros 3 turnos', h.relampago | 0, 1, 40, 'o'],
      ['🎯', 'Sin fallar', 'Junta tercias en dos turnos tuyos seguidos', h.seguidas | 0, 1, 30, 'p'],
      ['🗂️', 'Coleccionista', 'Junta una tercia de cada número, del 1 al 12', numeros, 12, 60, 'o'],
      ['😬', 'Tan cerca', 'Pierde la partida teniendo dos tercias', h.cerca | 0, 1, 10, 'b']
    ];
  },
  tuercas: h => [
    ['🔩', 'Chatarrero', 'Tumba una pieza de otro robot', h.tumba | 0, 1, 10, 'b'],
    ['💥', 'Desarmador', 'Tumba 25 piezas de otros robots', h.tumba | 0, 25, 40, 'o'],
    ['🛡️', 'Acorazado', 'Blinda una pieza con dos aceites', h.blinda | 0, 1, 10, 'b'],
    ['🧲', 'Atracción fatal', 'Llévate una pieza con el Imán', h.iman | 0, 1, 10, 'b'],
    ['🔄', 'Trueque', 'Cambia una pieza con el Intercambio', h.cambio | 0, 1, 10, 'b'],
    ['⚡', 'Corto circuito', 'Pasa tu óxido a otro robot con el Cortocircuito', h.corto | 0, 1, 15, 'p'],
    ['🌩️', 'Tormenta perfecta', 'Desata la Tormenta eléctrica', h.tormenta | 0, 1, 10, 'b'],
    ['✨', 'Recién pulido', 'Gana sin que tu robot se oxide nunca', h.limpio | 0, 1, 40, 'o'],
    ['🏰', 'Fortaleza', 'Gana con dos piezas blindadas', h.blindado | 0, 1, 25, 'p'],
    ['🟣', 'Pieza comodín', 'Gana con la pieza universal en tu robot', h.universal | 0, 1, 15, 'p'],
    ['🚀', 'Ensamblado exprés', 'Gana en tus primeros 6 turnos', h.rapido | 0, 1, 30, 'o'],
    ['🎯', 'Golpe final', 'Gana jugando una carta que no sea pieza', h.remata | 0, 1, 20, 'p']
  ]
};
// Logros con los jefes (los calcula el servidor en perfil.jefes), en tres grupos: el contagio, que empieza en
// las leyendas (jefes fijos, como M4ff); lo de cada leyenda (ganarle y perder con ella), y los demás jefes
// (de temporada, el oculto de cada semana) con Matagigantes y Embajador.
function logrosJefes(p) {
  const x = p.jefes;
  if (!x) return null;
  const c = x.contagio, gen = c ? c.generacion : null, leys = x.leyendas || [], varias = leys.length > 1;
  const nombres = leys.map(l => l.nombre).join(' o ') || 'una leyenda';
  const contagio = x.paciente_cero
    ? [['🧫', 'Paciente cero', 'Eres el origen del contagio', 1, 1, 0, 'o']]
    : [['🦠', 'Contagiado', `Gana una partida en la que juegue ${nombres} o alguien contagiado`, gen != null ? 1 : 0, 1, 20, 'p'],
       ['🧪', 'Cepa pura', `Contágiate ganándole directamente a ${nombres}`, gen === 1 ? 1 : 0, 1, 40, 'o'],
       ['😷', 'Asintomático', 'Juega 10 partidas con contagiados sin contagiarte', x.asintomatico | 0, 10, 15, 'b']];
  contagio.push(['📣', 'Supercontagiador', 'Contagia a 5 jugadores (que tengan 5 partidas o más)', x.contagiados | 0, 5, 50, 'o'],
                ['🧨', 'Brote', 'Contagia a 3 jugadores en un mismo día', x.brote | 0, 3, 30, 'p'],
                ['🌳', 'Linaje', 'Que tus contagiados contagien a 3 jugadores', x.linaje | 0, 3, 40, 'o']);
  const leyendas = [];
  for (const l of leys) {
    const n = l.nombre, de = varias ? ` (${n})` : '';
    leyendas.push(
      ['⚔️', 'Mataleyendas' + de, `Gana una partida en la que juegue ${n}`, l.victorias | 0, 1, 15, 'b'],
      ['👑', `Némesis de ${n}`, `Gánale 10 partidas a ${n} (da el título)`, l.victorias | 0, 10, 50, 'o'],
      ['🔥', 'Paliza' + de, `Gánale 3 seguidas a ${n}`, l.racha | 0, 3, 30, 'p'],
      ['🔁', 'Desquite' + de, `${n} te ganó y le ganas la siguiente del mismo juego (en menos de 30 min)`, l.desquite | 0, 1, 25, 'p'],
      ['🥈', 'Subcampeón' + de, `Queda segundo, sin empate, en una partida que ganó ${n} (3 o más en la mesa)`, l.subcampeon | 0, 1, 15, 'b'],
      ['🏟️', 'En su terreno' + de, `Gánale a ${n} en el juego que más había jugado`, l.terreno | 0, 1, 25, 'p'],
      ['🎯', 'Cazarrecompensas' + de, `Gánale a ${n} en 3 juegos distintos`, l.juegos_ganados | 0, 3, 40, 'o'],
      ['🗡️', 'Verdugo' + de, `Deja fuera a ${n} o quítale algo (piezas, cartas de su tercia)`, l.golpes | 0, 1, 20, 'p'],
      ['☠️', 'Verdugo implacable' + de, `Golpea a ${n} en 10 partidas`, l.golpes | 0, 10, 40, 'o'],
      // cuando la leyenda nos gana
      ['😵', 'Víctima' + de, `Pierde una partida que ganó ${n}`, l.derrotas | 0, 1, 5, 'b'],
      ['🫡', 'Escudero' + de, `Juega 10 partidas que ganó ${n}`, l.derrotas | 0, 10, 20, 'p'],
      ['🫠', 'Humillado' + de, `${n} te gana 3 seguidas`, l.racha_derrotas | 0, 3, 15, 'b'],
      ['🙈', 'Ni la revancha' + de, `${n} te gana dos seguidas del mismo juego (en menos de 30 min)`, l.ni_revancha | 0, 1, 10, 'b'],
      ['🤡', 'Bufón de la corte' + de, `Termina en ceros una partida que ganó ${n}`, l.en_ceros | 0, 1, 10, 'b'],
      ['🧎', 'Pleitesía' + de, `Pierde con ${n} en 3 juegos distintos`, l.juegos_perdidos | 0, 3, 20, 'p'],
      ['💥', 'En la mira' + de, `Que ${n} te deje fuera o te quite algo`, l.golpeado | 0, 1, 10, 'b']);
  }
  const jefes = [
    ['🪓', 'Derrocador', 'Gana una partida en la que juegue el jefe de temporada de ese juego', x.derrocador | 0, 1, 20, 'p'],
    ['🏹', 'Regicida', 'Gana 5 partidas en las que juegue un jefe de temporada', x.derrocador | 0, 5, 40, 'o'],
    ['🛡️', 'Defensa del trono', 'Siendo jefe de temporada, gana 5 partidas de tu juego', x.defensa | 0, 5, 25, 'p'],
    ['🕵️', 'Cazasombras', 'Gana una partida en la que juegue el jefe oculto de esa semana', x.cazasombras | 0, 1, 25, 'p'],
    ['🥷', 'Agente encubierto', 'Sé el jefe oculto, juega 3 partidas o más esa semana y que nadie te gane', x.encubierto | 0, 1, 40, 'o'],
    ['🐘', 'Matagigantes', 'Gánale a alguien con 150 de Elo más que tú (Elo histórico)', x.matagigantes | 0, 150, 40, 'o'],
    ['🤝', 'Embajador', 'Que alguien juegue su primera partida contigo y llegue a 5', x.embajador | 0, 1, 20, 'p'],
    ['🌟', 'Embajador estrella', 'Que 5 jugadores jueguen su primera partida contigo y lleguen a 5', x.embajador | 0, 5, 50, 'o']];
  return { contagio, leyendas, jefes, nombres };
}
const logrosJefesTodos = p => { const g = logrosJefes(p); return g ? g.contagio.concat(g.leyendas, g.jefes) : []; };
// Contagio, jefatura y jefe oculto en una línea del perfil
function lineaJefes(p) {
  const x = p.jefes, c = x && x.contagio;
  if (!x) return '';
  const b = [x.paciente_cero ? '🧫 Paciente cero' : '',
    c && c.generacion > 0 ? `🦠 Contagiado · generación ${c.generacion}${c.por_nombre ? ` (de ${c.por_nombre})` : ''}` : '',
    ...(x.jefe_ahora || []).map(k => `🏆 Jefe de temporada de ${JUEGOS[k] ? JUEGOS[k].nombre : k}`),
    x.oculto_ahora ? '🕵️ Eres el jefe oculto de esta semana: que nadie te gane' : ''].filter(Boolean);
  return `<p class="hint">${b.map(s => `<span class="jbadge on">${esc(s)}</span>`).join(' ')} <button class="jlink" data-ja="arbol">🌳 Árbol del contagio</button></p>`;
}
const TROFEOS = { b: ['🥉', 'Bronce'], p: ['🥈', 'Plata'], o: ['🥇', 'Oro'], x: ['💎', 'Platino'] };
// el platino de un juego se gana al completar todos sus logros (no da puntos, como en PlayStation)
function logrosDeJuego(k, h) {
  const L = LOGROS_JUEGO[k] ? LOGROS_JUEGO[k](h || {}) : null;
  if (!L) return null;
  return L.concat([['💎', `Platino de ${JUEGOS[k].nombre}`, 'Consigue todos los logros de este juego', L.filter(x => x[3] >= x[4]).length, L.length, 0, 'x']]);
}
function todosLosLogros(p) {
  return logros(p).concat(logrosJefesTodos(p), ...Object.keys(JUEGOS).map(k => logrosDeJuego(k, deLogros(p.juegos[k]).hazanas) || []));
}
const hecho = x => x[3] >= x[4];
function resumenLogros(L) {
  const H = L.filter(hecho), cuenta = t => H.filter(x => x[6] === t).length;
  return { puntos: H.reduce((s, x) => s + x[5], 0), max: L.reduce((s, x) => s + x[5], 0), hechos: H.length, total: L.length,
           b: cuenta('b'), p: cuenta('p'), o: cuenta('o'), x: cuenta('x') };
}
const pintarLogros = L => `<div class="jlogros">${L.map(([i, n, d, v, m, g, t]) => `<div class="jlogro${v >= m ? '' : ' off'} t-${t}" title="${esc(d)}"><span>${i}</span><b>${esc(n)}</b><small>${v >= m || m === 1 || t === 'x' ? esc(d) : `${Math.min(v, m)} de ${m}`}</small>
    <em>${TROFEOS[t][0]} ${g ? `${g} G` : TROFEOS[t][1]}</em></div>`).join('')}</div>`;
const subLogros = (titulo, L) => { const r = resumenLogros(L); return `<p class="jsub">${titulo} <small>${r.hechos} de ${r.total} · ${r.puntos} de ${r.max} G</small></p>${pintarLogros(L)}`; };
let perfil = null, perfilJuego = null;
function duracion(s) {
  s = s | 0;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min`;
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return m ? `${h} h ${m} min` : `${h} h`;
}
function pintarPerfil() {
  const p = perfil, body = $('jPerfilBody');
  if (!p) return;
  const yo = p.relacion === 'yo';
  $('jPerfilT').textContent = yo ? `${p.nombre} (tú)` : p.nombre;
  const desde = new Date(p.creado).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  const rel = { amigo: '<span class="jbadge on">Tu amigo</span>', enviada: '<span class="jbadge">Solicitud enviada</span>',
    recibida: `<button class="btn pri" data-ja="perfil-aceptar" data-id="${esc(p.jugador)}">Aceptar su solicitud</button>`,
    ninguna: `<button class="btn" data-ja="perfil-agregar">👥 Agregar amigo</button>` }[p.relacion] || '';
  const orden = [J.juego].concat(Object.keys(JUEGOS).filter(k => k !== J.juego));
  if (!perfilJuego) perfilJuego = orden.find(k => p.juegos[k] && p.juegos[k].partidas > 0) || J.juego;
  const e = p.juegos[perfilJuego] || {}, pct = e.partidas ? Math.round(100 * e.victorias / e.partidas) : 0;
  const tile = (n, t, largo) => `<div class="jtile"><b${largo ? ' class="largo"' : ''}>${n}</b><small>${t}</small></div>`;
  const quien = yo ? 'Tú' : esc(p.nombre);
  const rivales = (e.rivales || []).map(r => `<li><div><button class="jlink" data-ja="perfil" data-id="${esc(r.jugador)}">${esc(r.nombre)}</button>
      <small>${r.partidas} ${r.partidas === 1 ? 'partida' : 'partidas'} juntos · ${quien} ${r.mias} – ${r.suyas} ${esc(r.nombre)}</small></div></li>`).join('');
  const L = logros(p), LJ = logrosDeJuego(perfilJuego, deLogros(e).hazanas), R = resumenLogros(todosLosLogros(p));
  const av = AV() ? avatarDePerfil(p) : null;
  if (av && !yo) avCache.set(p.jugador, av);
  body.innerHTML = `<div class="jptop">${av ? `<div class="javfig">${AV().dibujar(av)}</div>` : ''}<div>
    ${av && av.ti ? `<small class="jtitulo" style="text-align:left;max-width:none">${esc(AV().titulo(av.ti, nombreT))}</small>` : ''}
    <p class="hint">Juega desde ${esc(desde)} · ${p.amigos | 0} ${p.amigos === 1 ? 'amigo' : 'amigos'} ${rel}</p>
    ${lineaJefes(p)}
    ${yo && av ? '<button class="btn" data-ja="avatar">🧍 Cambiar mi avatar</button>' : ''}</div></div>
    <div class="jpuntos" aria-label="Puntos y trofeos">
      <div><b>${R.puntos} G</b><small>puntos de logros</small></div>
      <div class="jtrofeos">${['x', 'o', 'p', 'b'].map(t => `<span title="${TROFEOS[t][1]}">${TROFEOS[t][0]} <b>${R[t]}</b></span>`).join('')}<small>${R.hechos} de ${R.total} logros</small></div>
    </div>
    <div class="seg" role="group" aria-label="Juego">${orden.map(k => `<button aria-pressed="${k === perfilJuego}" data-ja="perfil-juego" data-j="${k}">${esc(JUEGOS[k].nombre)}</button>`).join('')}</div>
    ${pintarElo(e.elo)}
    ${e.partidas ? `<div class="jstats">${tile(e.partidas, 'partidas')}${tile(`${e.victorias} <span>${pct}%</span>`, 'victorias')}${tile(e.victorias_en_linea, 'ganadas en línea')}
      ${tile(e.mejor_racha, 'mejor racha')}${tile(e.racha, 'racha actual')}${tile(duracion(e.segundos), 'jugando', duracion(e.segundos).length > 6)}</div>
      <p class="jsub">Últimas partidas <small>(la más reciente a la izquierda)</small></p>
      <div class="jdots">${[...e.ultimas].map(c => `<span class="${c === 'G' ? 'g' : ''}" title="${c === 'G' ? 'Ganada' : 'Perdida'}">${c === 'G' ? '✓' : '·'}</span>`).join('')}</div>
      ${rivales ? `<p class="jsub">Rivales frecuentes</p><ul class="jlist">${rivales}</ul>` : ''}`
      : `<p class="hint" style="text-align:left">${yo ? 'Todavía no tienes' : 'Todavía no tiene'} partidas guardadas en ${esc(JUEGOS[perfilJuego].nombre)}.</p>`}
    ${LJ ? subLogros(`Logros de ${esc(JUEGOS[perfilJuego].nombre)}`, LJ) : ''}
    ${subLogros('Logros generales', L)}
    ${(G => G ? subLogros('Contagio', G.contagio) + (G.leyendas.length ? subLogros(`Leyendas: ${esc(G.nombres)}`, G.leyendas) : '') + subLogros('Jefes y retos', G.jefes) : '')(logrosJefes(p))}
    <p class="hint" style="text-align:left;margin:8px 0 0">Los logros y sus premios solo cuentan partidas sin la computadora.</p>`;
}
function pintarElo(x) {
  if (!x) return '';
  const a = x.actual, [i, d] = division(a ? a.elo : 1000);
  const pas = (x.pasadas || []).slice(0, 8).map(t => `<li><div><b>${esc(nombreT(t.temporada))}</b><small>${t.puesto ? `${lugar(t.puesto)} de ${t.clasificados}` : 'sin puesto (menos de 5 partidas)'} · ${t.elo} Elo · ${t.partidas} ${t.partidas === 1 ? 'partida' : 'partidas'}</small></div>${t.puesto === 1 && t.clasificados >= 2 ? '<span aria-label="Campeón">🏆</span>' : t.puesto && t.puesto <= 3 && t.clasificados >= 3 ? '<span aria-label="Podio">🏅</span>' : ''}</li>`).join('');
  return `<p class="jsub">Elo · temporada ${esc(nombreT(x.temporada))}</p>
    <div class="jstats"><div class="jtile"><b>${a ? a.elo : '—'}</b><small>${a ? `${i} ${d}` : 'sin partidas aún'}</small></div>
      <div class="jtile"><b>${a && a.puesto ? lugar(a.puesto) : '—'}</b><small>${a && a.puesto ? `de ${a.clasificados}` : a ? `${a.partidas} de 5 para puesto` : 'puesto'}</small></div>
      <div class="jtile"><b>${x.mejor}</b><small>mejor Elo</small></div></div>
    ${pas ? `<p class="jsub">Temporadas pasadas</p><ul class="jlist">${pas}</ul>` : ''}`;
}
async function abrirPerfil(id) {
  $('jPerfilErr').textContent = ''; $('jPerfilBody').innerHTML = '<p class="hint">Cargando…</p>'; $('jPerfilT').textContent = 'Perfil';
  if (!$('jPerfil').open) $('jPerfil').showModal();
  if (!ON || !cuenta()) {
    $('jPerfilBody').innerHTML = !ON ? '<p>El perfil necesita las cuentas, que todavía no están configuradas en este juego.</p>'
      : '<p>Para ver perfiles y estadísticas, <button class="jlink" data-ja="cuenta">entra con tu jugador</button>.</p>';
    return;
  }
  try {
    const p = await pedir('/rest/v1/rpc/perfil', { method: 'POST', body: { p_jugador: validUid(id) } });
    if (!p) throw new Error('Ese jugador ya no existe.');
    if (!perfil || perfil.jugador !== p.jugador) perfilJuego = null;
    perfil = p; pintarPerfil();
  } catch (e) { $('jPerfilBody').innerHTML = ''; $('jPerfilErr').textContent = e.message; }
}
async function accionPerfil(q, a) {
  if (q === 'perfil') return abrirPerfil(a.dataset.id);
  if (q === 'perfil-juego') { perfilJuego = JUEGOS[a.dataset.j] ? a.dataset.j : perfilJuego; return pintarPerfil(); }
  a.disabled = true; $('jPerfilErr').textContent = '';
  try {
    if (q === 'perfil-agregar') {
      const r = await pedir('/rest/v1/rpc/solicitar_amistad', { method: 'POST', body: { p_nombre: perfil.nombre } });
      if (!['enviada', 'aceptada', 'pendiente', 'ya_amigos'].includes(r)) throw new Error((RESP_AMISTAD[r] || (() => 'No se pudo.'))(perfil.nombre));
    } else if (q === 'perfil-aceptar') {
      await pedir('/rest/v1/rpc/responder_amistad', { method: 'POST', body: { p_jugador: perfil.jugador, p_aceptar: true } });
    }
    latir();
    await abrirPerfil(perfil.jugador);
  } catch (e) { $('jPerfilErr').textContent = e.message; }
  finally { a.disabled = false; }
}

/* ---------- avatar ---------- */
// La receta vive en este celular (compartida por los juegos) y en la cuenta (jugadores.avatar).
// Los premios salen de los logros: al ver a otro jugador se quitan los que no ha ganado.
const AVK = 'juegos-avatar';
const AV = () => window.Avatar;
const avCache = new Map();               // id del jugador -> receta (null si no tiene)
const mkCache = new Map();               // id del jugador -> marca (l leyenda, j jefe de temporada, c contagiado, '' nada)
const MKK = 'juegos-marca';
function miMarca() { const x = leer(MKK), c = cuenta(); return x && c && x.id === c.id ? x.m || '' : ''; }
function conMarca(r, mk) { if (!r) return r; const o = Object.assign({}, r); if (mk) o.mk = mk; else delete o.mk; return o; }
function miAvatar() {
  const x = leer(AVK), c = cuenta(), mk = miMarca();
  if (!x || !x.r || !(!x.id || !c || x.id === c.id)) return mk && c && AV() ? conMarca(AV().deNombre(c.nombre), mk) : null;
  return conMarca(x.r, mk);
}
function avatarDe(id, nombre) {
  const c = cuenta();
  if (c && id === c.id) { const m = miAvatar(); if (m) return m; }
  const r = id && avCache.get(id);
  return conMarca(r || (AV() ? AV().deNombre(nombre || id || '') : null), id && mkCache.get(id));
}
async function guardarAvatar(r) {
  r = AV().normalizar(r); delete r.mk;
  const c = cuenta();
  escribir(AVK, { id: c ? c.id : null, r });
  if (c) avCache.set(c.id, r);
  window.dispatchEvent(new CustomEvent('juegos-avatar'));
  if (ON && c) await pedir('/rest/v1/jugadores?id=eq.' + c.id, { method: 'PATCH', body: { avatar: r }, prefer: 'return=minimal' });
}
// al entrar: el de la cuenta manda; si la cuenta no tiene y en este celular hay uno sin dueño (o suyo), se sube
async function traerMiAvatar() {
  const c = cuenta();
  if (!ON || !c || !AV()) return;
  try {
    const r = await pedir('/rest/v1/jugadores?select=avatar&id=eq.' + c.id);
    const srv = r && r[0] && r[0].avatar, x = leer(AVK);
    if (srv) { const n = AV().normalizar(srv); avCache.set(c.id, n); escribir(AVK, { id: c.id, r: n }); window.dispatchEvent(new CustomEvent('juegos-avatar')); }
    else if (x && x.r && (!x.id || x.id === c.id)) await guardarAvatar(x.r);
  } catch (e) {}                         // sin la columna todavía (esquema viejo): queda en el celular
}
async function avatares(ids) {
  if (!ON || !AV()) return;
  const faltan = [...new Set(ids.filter(id => validUid(id) && !avCache.has(id)))];
  if (!faltan.length) return marcas(ids);
  try {
    const r = await pedir('/rest/v1/rpc/avatares', { method: 'POST', auth: !!cuenta(), body: { p_ids: faltan.slice(0, 100) } }) || [];
    for (const id of faltan) avCache.set(id, null);
    for (const x of r) { const n = AV().normalizar(x.avatar); delete n.mk; avCache.set(x.jugador, n); }
  } catch (e) {}
  await marcas(ids);
}
async function marcas(ids) {
  const faltan = [...new Set(ids.filter(id => validUid(id) && !mkCache.has(id)))];
  if (!ON || !faltan.length) return;
  try {
    const r = await pedir('/rest/v1/rpc/marcas', { method: 'POST', auth: !!cuenta(), body: { p_ids: faltan.slice(0, 100) } }) || [];
    for (const id of faltan) mkCache.set(id, '');
    for (const x of r) mkCache.set(x.jugador, x.marca || '');
  } catch (e) {}                         // sin la función todavía (esquema viejo): sin marcas
}
const cabeza = (id, nombre, tam = 32) => AV() ? `<span class="jcab" aria-hidden="true">${AV().dibujar(avatarDe(id, nombre), { cabeza: true, tam, quieto: true, borde: '#ffffff40' })}</span>` : '';
// premios ganados según el perfil (el propio o el de otro)
function premiosPerfil(p) {
  if (!AV() || !p) return { premios: {}, titulos: [], de: {} };
  const L = { g: logros(p).concat(logrosJefesTodos(p)) };
  for (const k of Object.keys(JUEGOS)) L[k] = logrosDeJuego(k, deLogros(p.juegos && p.juegos[k]).hazanas) || [];
  const num = f => {
    const [k, h] = f.split('.');
    if (!h) return Object.values(p.juegos || {}).reduce((s, x) => s + (deLogros(x)[k] | 0), 0);
    return deLogros(p.juegos && p.juegos[k]).hazanas[h] | 0;
  };
  const camp = [...new Set(Object.values(p.juegos || {}).flatMap(x => (x && x.elo && x.elo.pasadas) || []).filter(t => t.puesto === 1 && t.clasificados >= 2).map(t => t.temporada))];
  const x = p.jefes || {}, extra = (x.leyendas || []).filter(l => (l.victorias | 0) >= 10).map(l => 'nemesis:' + l.nombre);
  if (x.paciente_cero) extra.push('paciente');
  return AV().premiosDe(L, num, camp, extra);
}
// la marca del perfil sale de sus datos de jefes (igual que la que da el servidor en marcas())
const marcaDePerfil = p => { const x = p.jefes; return !x ? '' : x.paciente_cero ? 'l' : (x.jefe_ahora || []).length ? 'j' : x.contagio ? 'c' : ''; };
const avatarDePerfil = p => { const P = premiosPerfil(p); return conMarca(AV().soloGanado(p.avatar || (p.relacion === 'yo' && miAvatar()) || AV().deNombre(p.nombre), P.premios, P.titulos), marcaDePerfil(p)); };

// editor
const ed = { r: null, P: null, tab: 'Cuerpo', nota: '' };
const RL = { al: ['Muy bajo', 'Bajo', 'Normal', 'Alto', 'Muy alto'], co: ['Delgada', 'Normal', 'Robusta'], nal: ['Más abajo', 'Abajo', 'En medio', 'Arriba', 'Más arriba'], nan: ['Chica', 'Normal', 'Grande'] };
const TABS = ['Cuerpo', 'Cara', 'Ojos', 'Pelo', 'Maquillaje', 'Aretes', 'Ropa', 'Accesorios'];
const SLOTS_ROPA = ['torso', 'piernas', 'traje', 'abrigo', 'calc', 'calz', 'manos', 'muneca', 'cuello', 'cara'];
const SIN_FORMA = { botas: 1, fantasma: 1 };
async function abrirAvatar() {
  if (!AV()) return;
  const c = cuenta();
  ed.r = AV().normalizar(JSON.parse(JSON.stringify(miAvatar() || AV().deNombre(c ? c.nombre : (J.nombre && J.nombre()) || 'Yo'))));
  ed.P = AV().premiosDe({}, () => 0); ed.tab = 'Cuerpo';
  ed.nota = ON && c ? 'Cargando tus premios…' : 'Entra con tu jugador para ganar premios con tus logros y guardar tu avatar en tu cuenta.';
  $('jAvatarErr').textContent = '';
  pintarAvatar();
  if (!$('jAvatar').open) $('jAvatar').showModal();
  if (ON && c) {
    try {
      const p = await pedir('/rest/v1/rpc/perfil', { method: 'POST', body: { p_jugador: null } });
      if (p) { ed.P = premiosPerfil(p); const n = Object.keys(ed.P.premios).length; ed.nota = n ? `Tienes ${n} ${n === 1 ? 'premio' : 'premios'} de tus logros.` : 'Gana logros para desbloquear premios.'; }
    } catch (e) { ed.nota = 'No se pudieron cargar tus premios: ' + e.message; }
    pintarAvatar();
  }
}
function chip(on, data, texto, extra = '') { return `<button class="jchip" aria-pressed="${!!on}" ${data}${extra}>${texto}</button>`; }
function muestras(lista, val, data, nada) {
  return (nada ? `<button class="jsw nada" aria-pressed="${val < 0}" ${data} data-v="-1" aria-label="${esc(nada)}" title="${esc(nada)}">✕</button>` : '')
    + lista.map((c, k) => `<button class="jsw" aria-pressed="${val === k}" ${data} data-v="${k}" style="background:${c}" aria-label="Color ${k + 1}"></button>`).join('');
}
function pintarAvatar() {
  const A = AV(), r = ed.r, P = ed.P, body = $('jAvatarBody');
  const vista = A.soloGanado(r, P.premios, P.titulos);
  $('jAvatarVista').innerHTML = A.dibujar(vista) + `<div>${A.dibujar(vista, { cabeza: true, tam: 64, borde: '#ffc93c' })}${vista.ti ? `<small class="jtitulo">${esc(A.titulo(vista.ti, nombreT))}</small>` : ''}</div>`;
  $('jAvatarTabs').innerHTML = TABS.map(t => `<button aria-pressed="${t === ed.tab}" data-jav="tab" data-t="${t}">${t}</button>`).join('');
  let h = '';
  if (ed.tab === 'Ropa' || ed.tab === 'Accesorios') {
    const slots = ed.tab === 'Ropa' ? SLOTS_ROPA : A.SLOTS.map(s => s[0]).filter(s => !SLOTS_ROPA.includes(s));
    for (const s of slots) {
      const nom = A.SLOTS.find(x => x[0] === s)[1], ids = Object.keys(A.ITEMS).filter(id => A.ITEMS[id].slot === s);
      const tiene = id => !A.ITEMS[id].t || P.premios[id] > 0;
      ids.sort((a, b) => tiene(b) - tiene(a));
      const sel = r.ro[s], requerido = s === 'torso' || s === 'piernas';
      h += `<div class="javg"><b>${esc(nom)}</b><div class="javops">${requerido ? '' : chip(!sel, `data-jav="item" data-s="${s}" data-id=""`, 'Nada')}${ids.map(id => {
        const it = A.ITEMS[id];
        if (tiene(id)) return chip(sel && sel.id === id, `data-jav="item" data-s="${s}" data-id="${id}"`, (it.t ? '🏅 ' : '') + esc(it.n));
        const d = P.de[id];
        return `<button class="jchip lock" data-jav="lock" data-id="${id}" title="Se gana con «${esc(d ? d[1] : '')}»">🔒 ${esc(it.n)}<small>«${esc(d ? d[1] : '')}»${d && d[0] !== 'g' ? ' · ' + esc(JUEGOS[d[0]].nombre) : ''}</small></button>`;
      }).join('')}</div>`;
      if (sel) {
        const it = A.ITEMS[sel.id];
        if (A.FORMAS[s] && !SIN_FORMA[sel.id]) h += `<div class="javops sub">${A.FORMAS[s].map(([f, n]) => chip(sel.f === f, `data-jav="forma" data-s="${s}" data-v="${f}"`, esc(n))).join('')}</div>`;
        if (it.c) h += `<div class="javops sub">${muestras(A.ROPA, sel.c, `data-jav="color" data-s="${s}"`)}</div>`;
        const cr = A.CRECE[sel.id];
        if (cr) h += `<div class="javops sub">${[1, 2, 3].map(n => (P.premios[sel.id] | 0) >= n ? chip((r.nv[sel.id] || P.premios[sel.id]) === n, `data-jav="nivel" data-id="${sel.id}" data-v="${n}"`, `Nivel ${n}`, ` title="${esc(it.niv[n - 1])}"`)
          : `<button class="jchip lock" data-jav="lock" data-id="${sel.id}" data-n="${n}">🔒 Nivel ${n}<small>${cr.u[n - 1]} ${esc(cr.txt)}</small></button>`).join('')}</div>`;
      }
      h += '</div>';
    }
    if (ed.tab === 'Accesorios') {
      const ts = P.titulos;
      h += `<div class="javg"><b>Título</b><div class="javops">${chip(!r.ti, 'data-jav="titulo" data-v=""', 'Sin título')}${ts.map(t => chip(r.ti === t, `data-jav="titulo" data-v="${esc(t)}"`, esc(A.titulo(t, nombreT)))).join('')}
        ${ts.length ? '' : '<small class="javnota">Los títulos se ganan con el platino de cada juego, al quedar campeón de una temporada y con 10 victorias contra una leyenda.</small>'}</div></div>`;
    }
  } else {
    for (const c of A.CAMPOS.filter(c => c.g === ed.tab)) {
      const v = r[c.k], d = `data-jav="campo" data-k="${c.k}"`;
      let ops = '';
      if (c.o) ops = c.o.map(([x, n]) => chip(v === x, d + ` data-v="${esc(x)}"`, esc(n))).join('');
      else if (c.col) ops = muestras(c.col, v, d, c.nada);
      else if (c.r) { const L = RL[c.k]; for (let x = c.r[0]; x <= c.r[1]; x++) ops += chip(v === x, d + ` data-v="${x}"`, L ? L[x - c.r[0]] : String(x)); }
      else ops = chip(!v, d + ' data-v="0"', 'No') + chip(v, d + ' data-v="1"', 'Sí');
      h += `<div class="javg"><b>${esc(c.n)}</b><div class="javops">${ops}</div></div>`;
    }
  }
  body.innerHTML = h;
  $('jAvatarNota').textContent = ed.nota;
}
function botonAvatar(b) {
  const A = AV(), r = ed.r, q = b.dataset.jav, v = b.dataset.v;
  if (q === 'tab') { ed.tab = b.dataset.t; pintarAvatar(); $('jAvatarBody').scrollTop = 0; return; }
  if (q === 'lock') {
    const it = A.ITEMS[b.dataset.id], d = ed.P.de[b.dataset.id], cr = A.CRECE[b.dataset.id];
    ed.nota = b.dataset.n ? `El nivel ${b.dataset.n} de «${it.n}» llega con ${cr.u[b.dataset.n - 1]} ${cr.txt}.`
      : `«${it.n}» se gana con el logro «${d ? d[1] : ''}»${d && d[0] !== 'g' ? ' de ' + JUEGOS[d[0]].nombre : ''}.`;
    $('jAvatarNota').textContent = ed.nota; return;
  }
  if (q === 'campo') {
    const c = A.CAMPOS.find(x => x.k === b.dataset.k);
    r[c.k] = c.o ? v : +v;
  } else if (q === 'item') {
    const s = b.dataset.s, id = b.dataset.id;
    if (!id) delete r.ro[s];
    else {
      const prev = r.ro[s] || {}, it = A.ITEMS[id], q2 = { id };
      if (A.FORMAS[s]) q2.f = prev.f || (r.cu === 'b' && s === 'piernas' ? 'falda' : A.FORMAS[s][0][0]);
      if (it.c) q2.c = prev.c != null ? prev.c : 5;
      r.ro[s] = q2;
      if (A.CRECE[id] && ed.P.premios[id]) r.nv[id] = ed.P.premios[id];
      // la prenda completa tapa a las de arriba y abajo y al revés
      if (s === 'traje') ed.nota = 'El traje completo va encima de la ropa de arriba y de abajo.';
    }
  } else if (q === 'forma') r.ro[b.dataset.s].f = v;
  else if (q === 'color') r.ro[b.dataset.s].c = +v;
  else if (q === 'nivel') r.nv[b.dataset.id] = +v;
  else if (q === 'titulo') r.ti = v;
  else if (q === 'azar') {
    const x = A.deNombre(String(Math.random()));
    for (const c of A.CAMPOS) r[c.k] = x[c.k];
    r.ro.torso = x.ro.torso; r.ro.piernas = x.ro.piernas;
  } else if (q === 'guardar') {
    b.disabled = true; $('jAvatarErr').textContent = '';
    guardarAvatar(A.soloGanado(r, ed.P.premios, ed.P.titulos))
      .then(() => { $('jAvatar').close(); if ($('jPerfil').open && perfil && perfil.relacion === 'yo') abrirPerfil(perfil.jugador); })
      .catch(e => { $('jAvatarErr').textContent = 'Quedó guardado en este celular, pero no en tu cuenta: ' + e.message; })
      .finally(() => { b.disabled = false; });
    return;
  }
  pintarAvatar();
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
  window.addEventListener('storage', e => { if (e.key === SES) { ses = leer(SES); avisar(); } if (e.key === AVK) window.dispatchEvent(new CustomEvent('juegos-avatar')); });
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

/* ---------- guía del tutorial ---------- */
// Una burbuja con un consejo junto al elemento que explica (que se marca). Va en la capa de arriba
// (popover) para quedar sobre las ventanas abiertas. t: {titulo, texto (HTML), objetivo (elemento), boton, paso, saltar, alCerrar}
const guia = (() => {
  let el = null, foco = null, actual = null;
  function asegurar() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'jguia'; el.setAttribute('popover', 'manual'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Tutorial');
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-jguia]');
      if (!b) return;
      const t = actual;
      cerrar(b.dataset.jguia === 'saltar');
      if (b.dataset.jguia === 'saltar' && t && typeof t.saltar === 'function') t.saltar();
    });
    addEventListener('resize', colocar); addEventListener('scroll', colocar, true);
    // una ventana que se abre después taparía el consejo: se vuelve a poner encima
    const abrirModal = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      abrirModal.call(this);
      if (actual) subir();
    };
  }
  // con una ventana modal abierta, lo de afuera no se puede tocar: el consejo se mete en la de hasta arriba
  function subir() {
    const ms = [...document.querySelectorAll('dialog')].filter(d => { try { return d.matches(':modal'); } catch (e) { return d.open; } });
    const padre = ms.length ? ms[ms.length - 1] : document.body;
    try { el.hidePopover(); } catch (e) {}
    if (el.parentNode !== padre) padre.appendChild(el);
    try { el.showPopover(); } catch (e) {}
    colocar();
  }
  function quitarFoco() { if (foco) foco.classList.remove('jguia-foco'); foco = null; }
  function colocar() {
    if (!actual || !el) return;
    const o = foco && foco.isConnected && foco.getClientRects().length ? foco.getBoundingClientRect() : null;
    const w = Math.min(innerWidth * .92, 380), h = el.offsetHeight, m = 10;
    let top, left = (innerWidth - w) / 2;
    if (o) {
      left = Math.min(Math.max(m, o.left + o.width / 2 - w / 2), innerWidth - w - m);
      top = o.bottom + m + h < innerHeight ? o.bottom + m : o.top - m - h >= 0 ? o.top - m - h : innerHeight - h - m;
    } else top = Math.max(m, (innerHeight - h) / 2);
    el.style.width = w + 'px'; el.style.left = left + 'px'; el.style.top = Math.max(m, top) + 'px';
  }
  function mostrar(t) {
    asegurar(); quitarFoco(); actual = t;
    el.innerHTML = `${t.paso ? `<small>${esc(t.paso)}</small>` : ''}<b>${esc(t.titulo)}</b><p>${t.texto}</p>
      <div class="row">${t.saltar ? '<button class="btn" data-jguia="saltar">Saltar tutorial</button>' : ''}<button class="btn pri" data-jguia="ok">${esc(t.boton || 'Entendido')}</button></div>`;
    foco = t.objetivo || null;
    if (foco) { foco.classList.add('jguia-foco'); try { foco.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    subir(); requestAnimationFrame(colocar);
    const b = el.querySelector('[data-jguia=ok]'); if (b) b.focus({ preventScroll: true });
  }
  function cerrar(saltado) {
    const t = actual; actual = null; quitarFoco();
    if (el) try { el.hidePopover(); } catch (e) {}
    if (t && t.alCerrar) t.alCerrar(!!saltado);
  }
  return { mostrar, cerrar, get abierta() { return !!actual; } };
})();

window.Juegos = { init, configurado: ON, cuenta, guardar, miAvatar, avatarDe, avatares, hazanasGenerales, abrir, subirPendientes, validUid, prepararRed, opcionesPeer, cambiarNombre, presencia, guia,
  visor: { abrir: abrirVisor, cerrar: cerrarVisor, get activo() { return visor.activo; } } };
})();
