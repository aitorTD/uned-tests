# uned-tests

App de tests para preparar exámenes de la UNED. Un solo usuario: Aitor.

Estado: **fase de concepto.** No hay código todavía.

## Qué hay aquí

| Ruta | Qué es |
|---|---|
| [`concepts_brief.md`](concepts_brief.md) | El documento de concepto. Decisiones, alcance, riesgos y preguntas abiertas. Empieza por aquí |
| [`docs/diseno.md`](docs/diseno.md) | El documento de diseño técnico. Arquitectura, modelo de datos, los ocho recorridos de v1 y el plan de implementación fichero a fichero |
| [`docs/formato-importacion.md`](docs/formato-importacion.md) | Formato JSON para meter preguntas, con las reglas de validación |
| [`ejemplos/sample.json`](ejemplos/sample.json) | 12 preguntas válidas para desarrollar contra ellas. Incluye los casos límite legales: 2 opciones, 6 opciones, orden bloqueado y reserva para simulacro |
| [`ejemplos/sample-errores.json`](ejemplos/sample-errores.json) | Todas sus preguntas tienen un defecto a propósito. **Importarlo es la prueba del validador**: debe fallar entero y explicar cada motivo |

Los ejemplos usan la asignatura `zz-fixtures` a propósito, para que no se puedan
mezclar por accidente con una asignatura real.

## La idea en tres frases

Tú eliges asignatura, temas y cuántas preguntas. Las preguntas las genera un
modelo de lenguaje a partir de tus apuntes y de exámenes anteriores, y entran en
bloque validadas. Dentro de tu selección, el orden lo decide un planificador de
repetición espaciada, así que lo que fallas vuelve antes sin reglas aparte.

Además hay un modo simulacro: cronometrado, sin corrección hasta el final y con
la nota calculada con la fórmula de cada asignatura.

## Lo que no se puede perder

El **historial de respuestas**. Las preguntas se vuelven a pedir al modelo; dos
meses de repasos no. De ahí que se guarde en un registro de solo-añadir desde la
primera respuesta, y que el estado del planificador sea un dato derivado.

## Fecha límite

Exámenes de enero de 2027. El presupuesto de software va topado y con fecha de
corte escrita; el tiempo que sobre va a generar y revisar preguntas, que es la
parte que de verdad aprueba el examen.

## Despliegue en la Raspberry

La app está publicada en **`https://pi-panel.tail7349c3.ts.net:8443/`**, dentro
del tailnet. El panel sigue en la raíz del mismo nombre, sin tocar.

Se le dio un puerto propio en vez de colgarla de `/tests` por dos razones: la
app vive en la raíz, así que las rutas relativas de `dist/` funcionan sin
prefijos; y el mapeo `/` del panel no se toca, que es lo único que podía
romperse en esa máquina.

| Pieza | Dónde |
|---|---|
| Ficheros | `/opt/uned-tests/` (`dist/` y `servidor.py`) |
| Servicio | `proj-uned-tests.service`, usuario `unedtests`, escucha en `127.0.0.1:8100` |
| TLS y publicación | `tailscale serve --bg --https=8443 http://127.0.0.1:8100` |
| Panel | Registrado en `/etc/pidash/projects.json`; se enciende y apaga desde ahí |

El prefijo `proj-` del nombre de la unidad no es decorativo: el panel valida esa
forma antes de arrancar o parar nada por `sudo`. Sin él, lo ignora.

El TLS no lo hace el servidor: lo termina `tailscale serve` delante, y por eso
el proceso escucha solo en `127.0.0.1`. Eso da **contexto seguro**, que es lo
que hace posibles el *service worker*, la instalación en la pantalla de inicio
y `crypto.subtle`.

### Volver a desplegar

```sh
cd cliente && npm run build
rsync -az --delete dist/ aitor@pi-panel:/opt/uned-tests/dist/
```

No hace falta reiniciar el servicio: sirve ficheros del disco. `index.html` va
con `no-cache` y los assets llevan el hash en el nombre, así que el móvil coge
la versión nueva sin trucos.
