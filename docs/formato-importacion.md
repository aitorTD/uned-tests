# Formato de importación

Versión 1 · 2026-11-23

Un fichero JSON **por asignatura y tema**. Autodescriptivo: la cabecera dice a
qué asignatura y tema pertenece, así que no hace falta configurar nada antes de
importar el primer lote.

## Por qué la cabecera lleva `id` aparte del nombre

Si la asignatura y el tema se identificaran por su nombre visible, a la tercera
importación tendrías `Tema 3`, `Tema 3: Memoria` y `memoria` como tres temas
distintos, y el filtro por tema —que es la función principal de la app— mostraría
doce temas donde hay siete. Es el modo de fallo más común de este diseño.

La solución son dos campos separados:

* **`id`**: identificador estable, en minúsculas, sin acentos, con guiones. Es
  lo que la app usa para reconocer la asignatura o el tema. **No se cambia nunca.**
* **`nombre`**: el texto que ves en pantalla. Puedes cambiarlo cuando quieras sin
  romper nada.

Y una regla de comportamiento: **crear una asignatura o un tema nuevos nunca
ocurre en silencio.** Si el `id` no existe, la pantalla de previsualización lo
dice antes de confirmar: *«se va a crear la asignatura `psicologia-social` y el
tema `t04-actitudes`»*. Si existe, se reutiliza y el `nombre` del fichero se
ignora. Así tienes creación dinámica sin deriva.

No es una pantalla extra ni un clic extra: la previsualización existe de todas
formas para enseñarte cuántas preguntas entran, cuántas se rechazan y cuántas
están duplicadas. Esto es una línea más en ella.

### Que el identificador no haya que recordarlo

Escribir siempre el mismo `id` a mano funciona casi siempre, y cuando falla lo
hace **en silencio**: un tema casi duplicado no da error, parte tu banco en dos
y no te enteras hasta que el filtro tiene doce entradas donde hay siete.

La forma de que deje de depender de tu memoria: **la app genera el catálogo de
asignaturas y temas que ya existen, en texto, para pegarlo en el prompt.** Algo
así:

```text
Asignaturas y temas existentes. Usa EXACTAMENTE estos identificadores:
  psicologia-social — Psicología Social
    t01-introduccion   Tema 1. Introducción
    t04-actitudes      Tema 4. Actitudes y cambio de actitud
```

Con eso el modelo elige de una lista cerrada en vez de teclear de memoria, y la
fuente de verdad del catálogo es la base de datos de la app, no un fichero
aparte que se desincroniza. Para el primer lote de una asignatura nueva no hay
catálogo todavía: ahí es donde la creación dinámica hace su trabajo.

## Estructura

```json
{
  "formato": "uned-tests/importacion",
  "version": 1,
  "asignatura": {
    "id": "psicologia-social",
    "nombre": "Psicología Social",
    "fecha_examen": "2027-01-20",
    "duracion_examen_min": 90,
    "calificacion": {
      "tipo": "fraccion_errores",
      "divisor": 3,
      "n_opciones": 4
    }
  },
  "tema": {
    "id": "t04-actitudes",
    "nombre": "Tema 4. Actitudes y cambio de actitud"
  },
  "declaradas": 2,
  "preguntas": [
    {
      "enunciado": "¿Cuál es la capital de Francia?",
      "opciones": ["Lyon", "París", "Marsella", "Burdeos"],
      "correcta": 1,
      "justificacion": "París es la capital de Francia desde el siglo X.",
      "fuente": "Fixture de desarrollo",
      "bloquear_orden": false,
      "reserva": false
    }
  ]
}
```

## Campos

### Raíz

| Campo | Obligatorio | Qué es |
|---|---|---|
| `formato` | sí | Siempre `"uned-tests/importacion"`. Si no coincide, el fichero se rechaza entero |
| `version` | sí | Entero. Hoy `1` |
| `asignatura` | sí | Ver abajo |
| `tema` | sí | Ver abajo |
| `declaradas` | sí | Cuántas preguntas dice el fichero que trae. **Si no coincide con las que hay, no se importa nada.** Es lo que detecta que el modelo se quedó sin salida a mitad |
| `preguntas` | sí | Lista. Entre 1 y 200 |

### `asignatura`

| Campo | Obligatorio | Qué es |
|---|---|---|
| `id` | sí | `^[a-z0-9][a-z0-9-]{1,48}$`. Estable para siempre |
| `nombre` | sí | Texto visible. Solo se usa al crear la asignatura |
| `fecha_examen` | sí | `AAAA-MM-DD`. **La necesita el planificador** para no programar repasos más allá del examen |
| `duracion_examen_min` | solo si vas a hacer simulacros | Entero. El cronómetro del simulacro |
| `calificacion` | sí | Cómo se calcula la nota real. Ver abajo |

### `asignatura.calificacion`

Cada asignatura evalúa distinto, así que esto es un objeto y no un número.

| `tipo` | Campos | Nota |
|---|---|---|
| `fraccion_errores` | `divisor`, `n_opciones` | `(aciertos − fallos / divisor) / total × 10`. Lo habitual en la UNED, con divisor 3 para cuatro opciones |
| `sin_penalizacion` | — | `aciertos / total × 10` |
| `otra` | `descripcion` | Se guarda el texto y la nota no se calcula. Salida de emergencia para no bloquear una importación |

Los blancos nunca puntúan ni penalizan, y se cuentan aparte de los fallos.

### `tema`

| Campo | Obligatorio | Qué es |
|---|---|---|
| `id` | sí | `^[a-z0-9][a-z0-9-]{1,48}$`, único dentro de la asignatura |
| `nombre` | sí | Texto visible |

Exactamente dos niveles de jerarquía: asignatura y tema. Ni uno más.

### `preguntas[]`

| Campo | Obligatorio | Qué es |
|---|---|---|
| `enunciado` | sí | Texto plano, no vacío. Markdown y LaTeX **no se renderizan**: el importador avisa si los detecta, no rechaza |
| `opciones` | sí | Lista de 2 a 6 textos, no vacíos y sin repetirse entre sí |
| `correcta` | sí | **Índice empezando en 0** dentro de `opciones`. También se acepta la letra `"a"`–`"f"` y se normaliza avisando |
| `justificacion` | sí | Una línea explicando por qué esa opción es la correcta. **Es obligatoria a propósito** (ver abajo) |
| `fuente` | no | De dónde sale. Útil para limpiar un lote entero cuando una sale mal |
| `bloquear_orden` | no | `true` cuando las opciones no se pueden barajar («todas las anteriores», «ninguna de las anteriores», «a y c son correctas»). Por defecto `false`, y el importador lo pone a `true` solo si detecta esas fórmulas |
| `reserva` | no | `true` si la pregunta queda apartada para los simulacros y las sesiones normales no la muestran nunca. Por defecto `false` |

No hay campo `id`: lo genera la app como UUID en la primera importación. La
identidad de una pregunta **nunca** es su texto ni su posición en el fichero.

## Por qué `justificacion` es obligatoria

Es el control de calidad más barato que existe para preguntas generadas por un
modelo. Hace dos cosas a la vez:

1. **Detecta respuestas mal marcadas.** Al revisar el lote, una justificación que
   no sostiene la opción marcada salta a la vista. Sin ella tendrías que
   verificar cada pregunta contra los apuntes.
2. **Convierte el repaso en estudio.** Mostrarla al corregir es la diferencia
   entre memorizar cuál era la letra y entender por qué.

## Qué valida el importador, en orden

El parseo tiene tres pasos. Los dos primeros son mecánicos; **el tercero es el
que atrapa la basura de verdad**, y `JSON.parse` no lo hace.

1. **Limpieza previa:** quitar las vallas de código ```` ```json ```` y el texto
   de cortesía antes y después. Es el fallo número uno al pegar la salida de un
   modelo.
2. **JSON válido.** Si no lo es, no se importa nada y se muestra el error. No hay
   parser tolerante: arreglarlo pidiéndoselo otra vez al modelo cuesta segundos,
   un parser heurístico cuesta horas y falla en silencio.
3. **Validación semántica**, pregunta a pregunta:
   * `formato` y `version` reconocidos
   * `declaradas` coincide con `preguntas.length`
   * `id` de asignatura y tema con la forma correcta
   * entre 2 y 6 opciones, ninguna vacía, ninguna repetida
   * `correcta` dentro de rango
   * `enunciado` y `justificacion` no vacíos
   * duplicados contra lo ya importado, por hash del **enunciado** normalizado
     (minúsculas, espacios colapsados, sin acentos, sin puntuación final, sin
     numeración inicial del tipo `12.`)

**La importación es atómica**: o entran todas o no entra ninguna. Sin esto
puedes importar 40 de 60 y creer que están las 60.

### Normalizaciones automáticas, que avisan pero no rechazan

| Caso | Qué se hace |
|---|---|
| `"a) Madrid"` como texto de opción | Se quita el prefijo `a)`, `b.`, `c -`. Si no, al barajar verías `c) a) Madrid` |
| `"correcta": "b"` | Se traduce a índice |
| Comillas tipográficas, Markdown, LaTeX | Se deja tal cual y se avisa |
| «todas / ninguna de las anteriores» | `bloquear_orden = true` |
| «según el texto anterior», «la figura», «como se vio en la pregunta 4» | Se marca para revisión y **queda fuera de las sesiones** hasta que la apruebes |

## Lo que la previsualización enseña antes de confirmar

Sin esto, una importación mala es invisible hasta que ya estás estudiando con
preguntas corruptas.

* Cuántas entran
* Cuántas se rechazan, **con una línea por rechazo diciendo cuál y por qué**
* Cuántas son duplicadas de algo ya importado
* Si se va a crear una asignatura o un tema nuevos, cuáles
* Cuántas quedan marcadas para revisión por contexto ausente

## Exportación

El formato de exportación y el de importación son **el mismo JSON**, con el campo
`version`. Así copia de seguridad, restauración y sincronización manual comparten
un único camino, ya probado por el flujo de importación.

La exportación completa añade a la raíz un bloque `historial` con el registro de
respuestas, que es el único dato que no se puede regenerar: las preguntas se
vuelven a pedir al modelo, dos meses de repasos no.

## Prompt para generar lotes

Guarda una plantilla fija y pídele al modelo salida estructurada. Los modelos
actuales admiten forzar la forma con un esquema JSON; **comprueba cómo se llama
el parámetro en el proveedor que uses**.

> Genera N preguntas tipo test de [asignatura], [tema], a partir del material
> adjunto. Devuelve **solo** un objeto JSON con el formato
> `uned-tests/importacion` versión 1, sin texto antes ni después y sin vallas de
> código. Una sola opción correcta, entre 3 y 4 opciones. `correcta` es el índice
> empezando en 0. Incluye `justificacion` de una línea en cada pregunta, basada
> en el material, no en conocimiento general. El campo `declaradas` debe ser
> exactamente el número de preguntas que devuelves.
>
> Usa EXACTAMENTE estos identificadores de asignatura y tema, copiados tal cual:
> [pegar aquí el catálogo que exporta la app]

Pide lotes de **20 a 30**, no de 200: un lote grande es más probable que se corte
y más costoso de revisar.
