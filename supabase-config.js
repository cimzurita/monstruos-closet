// Proyecto de Supabase para jugadores, partidas y ranking (el mismo en Monstruos del Clóset y en Tercia).
// Supabase → Project Settings → API: «Project URL» y la llave pública («anon» o «publishable»).
// Esa llave se puede publicar: los datos los protegen las reglas de supabase/esquema.sql.
// Vacío = sin cuentas: las partidas y sus repeticiones se guardan solo en el celular.
window.JUEGOS_SUPABASE = {
  url: 'https://vbjqlwvkujfatovklwxi.supabase.co',
  key: 'sb_publishable_e1eDJ07YwHFtVO5hLUIc4w_W-ZbUqzI'
};
// Worker de Cloudflare (cloudflare/turn-worker.js) que da los servidores de respaldo para jugar en línea.
// Vacío = los de PeerJS.
window.JUEGOS_TURN_URL = 'https://juegos-turn.mrzrcs.workers.dev/';
