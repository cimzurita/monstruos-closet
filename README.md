# Monstruos del Clóset

Juego de cartas para celular. Cada quien tiene un monstruo secreto. En tu turno robas otro y juegas uno
de los dos para usar su poder. Gana la ronda quien tenga el monstruo más fuerte cuando se acabe el
mazo, o quien quede solo. Cada ronda ganada vale una luna.

Se juega contra la computadora o en línea con amigos, de 2 a 6 jugadores. Es una aplicación web
instalable, sin compilación.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | Pantallas, juego en línea, reacciones y ajustes |
| `engine.js` | Reglas de la partida y la computadora; no depende de la página |
| `art.js` | Dibujos de los 11 monstruos (SVG propios) |
| `tools/simular.js` | Simula miles de partidas entre computadoras y revisa las reglas y las repeticiones |
| `cuenta.js` | Jugadores, partidas guardadas, ranking, amigos en línea y visor de repeticiones (el mismo archivo que en Tercia) |
| `supabase-config.js` | Dirección y llave pública del proyecto de Supabase (vacío = sin cuentas) |
| `voz.js` | Chat de voz en las salas: micrófono abierto con botón para silenciarse y para dejar de oír a otros (el mismo archivo que en Tercia) |
| `supabase/esquema.sql` | Tablas, reglas de acceso y ranking en Supabase, para los dos juegos |
| `manifest.webmanifest`, `sw.js`, `icons/` | Instalación en el celular y juego sin conexión |
| `vendor/peerjs.min.js` | [PeerJS](https://peerjs.com) 1.5.5 (licencia MIT, en `vendor/peerjs-LICENSE.txt`) para el juego en línea |

## Cartas

| # | Cant. | Monstruo | Efecto |
| --- | --- | --- | --- |
| 10 | 1 | Rey Sombra | Si queda a la vista por cualquier motivo, quien lo tenía queda fuera de la ronda. |
| 9 | 1 | Coco Usurpador | Quien tenga al Rey Sombra lo cambia por tu carta. |
| 8 | 1 | Duende Cambiazo | Cambias tu carta con la de otro jugador. |
| 7 | 1 | Remolino de Calcetines | Todos regresan su carta al mazo, se baraja y se reparte otra vez. |
| 6 | 1 | Topo del Sótano | Ves la carta escondida y, si quieres, la cambias por la tuya. |
| 5 | 2 | Bruja del Clóset | Un jugador (también tú) tira su carta sin efecto y roba otra. |
| 4 | 2 | Fantasma Sábana | Tienes escudo: nadie te puede afectar hasta tu siguiente turno. |
| 3 | 3 | Bigotes Peleonero | Duelo secreto con otro jugador: quien tenga la carta menor queda fuera. |
| 2 | 3 | Ojo Curioso | Ves la carta de arriba del mazo y la regresas arriba, en medio o al fondo. |
| 1 | 5 | Pelusa Adivina | Adivinas la carta de otro jugador (no se vale decir 1); si aciertas, queda fuera. |
| 0 | 1 | La Lamparita | Al final de la ronda gana si otro jugador tiene al Rey Sombra; si nadie lo tiene, pierde. |

Con 2 o 3 jugadores se necesitan 3 lunas para ganar; con 4 o más, 2. Se puede cambiar al crear la
partida. En empate gana quien jugó la carta más alta en la ronda. Quien gana una ronda empieza la
siguiente.

## Juego en línea

Funciona igual que en Tercia. Uno crea la sala y comparte el código de 4 letras, y los celulares se
conectan directo con PeerJS. El anfitrión lleva la partida y manda a cada invitado solo lo que puede
ver: su carta, lo que se jugó y sus secretos (espiar, duelos, intercambios). Si un invitado deja de
responder 15 s, la computadora juega por él.

En la sala, **🔗 Compartir enlace** abre el menú de compartir del celular (o copia el enlace):
quien lo abre entra directo a la sala, y si no tiene nombre se le pide antes. **👥 Invitar amigos**
abre la lista de amigos. Al terminar, cada invitado puede tocar **Quiero revancha**; el anfitrión ve
quién la pidió y con **Revancha** reparte otra vez con la misma mesa.

### Respaldo para conectarse (Cloudflare)

Cuando las redes no dejan que los celulares se conecten directo (pasa mucho con datos móviles), la
partida pasa por un servidor TURN de Cloudflare. El Worker `cloudflare/turn-worker.js` guarda la llave
y da credenciales que duran 4 horas; su dirección va en `JUEGOS_TURN_URL` de `supabase-config.js`
(aquí y en Tercia). Sin ella, o si el Worker no responde, se usan los servidores de PeerJS.

1. En Cloudflare: **Realtime → TURN Server → Create**. Guarda el *Turn Token ID* y el *API Token*.
2. **Workers & Pages → Create → Worker**: pega `cloudflare/turn-worker.js` y publica.
3. En el Worker, **Settings → Variables and Secrets**: `TURN_KEY_ID` (texto) y `TURN_KEY_API_TOKEN` (secreto).
4. Copia la dirección del Worker (`https://….workers.dev`) a `JUEGOS_TURN_URL`.

## Jugadores, partidas y repeticiones

Cada partida terminada se guarda con su repetición: la semilla con la que se barajó y la lista de
jugadas (unos 2 KB). En el menú, **Partidas** muestra las últimas y **Ver repetición** la vuelve a jugar
paso a paso con todas las cartas a la vista (botones Anterior y Siguiente, barra y reproducción
automática). Funciona sin internet: las últimas 30 quedan en el celular.

Con Supabase configurado, además:

- **Tu jugador:** nombre y contraseña, sin correo. Con ellos entras desde cualquier celular, en
  Monstruos y en Tercia. Por dentro el nombre se vuelve un correo interno que nunca recibe mensajes.
  Los jugadores creados antes (sin contraseña) conservan su nombre y sus partidas al ponerle una.
- **Partidas en la nube:** al terminar, el anfitrión manda la partida a cada invitado; todos la
  guardan en su celular y la puede subir cualquiera que tenga jugador. Se guarda una sola vez
  y cada participante aparta su asiento. Solo la ven (con su repetición) quienes jugaron.
- **Ranking** por juego: partidas jugadas y ganadas. Lo puede ver cualquiera, aun sin entrar.
- **Amigos:** se agregan por el nombre exacto de su jugador y el otro acepta. Son los mismos en
  Monstruos y en Tercia. Se ve quién está en línea, en qué juego y en qué sala; desde la lista te
  unes a su sala (aunque sea del otro juego) o lo invitas a la tuya y le llega un aviso.
  Cada juego abierto manda un latido cada 45 s; sin latido en 90 s, el amigo aparece desconectado.
- **Perfil:** partidas, victorias, rachas, últimas 10, tiempo jugado y rivales frecuentes de cada juego,
  más los logros: 14 generales, 15 de Monstruos del Clóset y 9 de Tercia, con puntos G (como Xbox),
  trofeos de bronce, plata y oro y un platino por juego (como PlayStation). Las jugadas que cuentan
  para los logros se anotan con la partida (`hazanas` de cada asiento). Se abre desde tu jugador («📊 Mi perfil»), tocando un amigo o un nombre del ranking.
  Solo muestra cuentas, nunca las partidas de otros.
- **Buzón:** solicitudes de amistad, «aceptó tu solicitud» e invitaciones a salas, en los dos juegos.
  Cada aviso nuevo sale además como aviso emergente la próxima vez que abras cualquiera de los dos.

Lo que no protege todavía: el anfitrión registra el resultado, así que alguien que modifique la página
podría inventar victorias. Para evitarlo, una función en el servidor puede repetir la partida con
`MC.replay` y revisar el ganador antes de guardarla.

### Configurar Supabase (una vez, para los dos juegos)

1. Crea un proyecto en [supabase.com](https://supabase.com) (el plan gratuito alcanza).
2. En **SQL Editor** pega `supabase/esquema.sql` y ejecútalo (también para actualizar una instalación anterior).
3. En **Authentication → Sign In / Providers** activa **Allow anonymous sign-ins** y, en **Email**,
   desactiva **Confirm email** (las cuentas usan nombre y contraseña, no un correo real).
4. En **Project Settings → API** copia la **Project URL** y la llave pública (**anon** o **publishable**)
   a `supabase-config.js`, en este repositorio y en el de Tercia.
5. Publica los dos juegos (ya traen `VERSION` nuevo en `sw.js`).

En el plan gratuito el proyecto se pausa tras una semana sin uso; se reactiva desde el panel.

## Probar en la computadora

```bash
npx http-server -p 8080 .
node tools/simular.js 3000
```

Cada vez que publiques una versión nueva, cambia `VERSION` en `sw.js`.
