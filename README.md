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
| `tools/simular.js` | Simula miles de partidas entre computadoras y revisa las reglas |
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

## Probar en la computadora

```bash
npx http-server -p 8080 .
node tools/simular.js 3000
```

Cada vez que publiques una versión nueva, cambia `VERSION` en `sw.js`.
