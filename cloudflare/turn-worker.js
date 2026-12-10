// Cloudflare Worker: entrega credenciales temporales del TURN de Cloudflare a Monstruos del Clóset y a Tercia.
// El TURN retransmite la partida cuando las redes de los celulares no dejan que se conecten directo
// (pasa mucho con datos móviles). La llave del TURN se queda aquí, nunca en el juego.
//
// Variables del Worker (Settings → Variables and Secrets):
//   TURN_KEY_ID         Turn Token ID de Realtime → TURN Server (texto)
//   TURN_KEY_API_TOKEN  API Token de esa misma llave (secreto)
// Responde a GET con {"iceServers":[...]} y solo a páginas de los orígenes permitidos.

const ORIGENES = ['https://cimzurita.github.io'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const DURACION = 4 * 60 * 60; // las credenciales valen 4 horas: alcanza para una tarde de partidas

export default {
  async fetch(req, env) {
    const origen = req.headers.get('Origin') || '';
    const permitido = ORIGENES.includes(origen) || LOCAL.test(origen);
    const cors = permitido ? { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: permitido ? 204 : 403, headers: cors });
    if (!permitido) return new Response('Origen no permitido', { status: 403 });
    if (req.method !== 'GET') return new Response('Método no permitido', { status: 405, headers: cors });
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ error: 'Faltan TURN_KEY_ID o TURN_KEY_API_TOKEN en el Worker' }, 500, cors);

    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: DURACION })
    });
    if (!r.ok) return json({ error: `Cloudflare respondió ${r.status}` }, 502, cors);
    const d = await r.json();
    return json({ iceServers: d.iceServers, ttl: DURACION }, 200, cors);
  }
};

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
