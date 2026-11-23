# Etapa 5 — Revisión inicial de simplicidad y alcance

*   **Documento revisado:** `docs/diseno.md` (1.352 líneas, fichero completo)
*   **Fecha:** 2026-11-23
*   **Revisores:** simplicidad y alcance (*zoom out*) + contradicciones y
    transformaciones inventivas (*inventive catalyst*), en paralelo, cada uno en
    contexto limpio
*   **Contexto que recibieron:** `ejemplos/sample.json` y
    `ejemplos/sample-errores.json`. **No** recibieron `concepts_brief.md`, a
    propósito: la revisión comprueba si el diseño se explica solo

## Veredicto

**No pasa el estándar de simplicidad.** Los dos revisores llegan al mismo sitio
por caminos distintos: las decisiones individuales están casi todas bien
justificadas, y el conjunto no está presupuestado. El problema raíz declarado es
«el criterio de éxito es que la abras», y el plan que sale son 23 ficheros, 8
pantallas, 6 entidades, 5 tipos de evento, dos lenguajes y dos endpoints, a
construir en siete semanas mientras se estudian tres asignaturas.

El segundo revisor lo dice de la forma más útil: el documento es **inusualmente
bueno** eliminando contradicciones —la regla de la primera respuesta del día y
el estado derivado disuelven de verdad dos tensiones—, y los hallazgos son
exactamente los sitios donde **no** hizo eso y pagó un mecanismo para
administrar una tensión en vez de quitarla.

## Hallazgos, deduplicados y por gravedad

Los dos revisores coincidieron en seis hallazgos. Están marcados **(×2)**.

### 🔴 Bloqueantes

**B1. El planificador de v1 no puede producir el dato del que dependen dos
recorridos.** v1 son «unas quince líneas» de tres cubos, que ordenan pero **no
calculan fechas de vencimiento**. Y sin embargo el CUJ 7 exige preguntas «con
`estado_programacion` vencido», el CUJ 2 avisa «si pides más de las que están
vencidas», el glosario define *Vencida*, y la tabla tiene `vence_el` e
`intervalo_dias`. Solo hay dos salidas y las dos contradicen al documento: meter
`ts-fsrs` en v1, que los *Non-Goals* aplazan y `package.json` excluye; o escribir
una fórmula de intervalos casera, que es lo que la Alternativa B rechaza. **Es un
dato central sin dueño.**

*Salida propuesta:* eliminar el vencimiento de v1. Los tres cubos ya satisfacen
el objetivo «que lo fallado vuelva antes» y el CUJ 3 íntegros usando solo el
último evento y su fecha. *Repaso de hoy* pasa a ser «las N peores según los tres
cubos». Cuesta la palabra «vencida» como estado real y reformular el aviso del
CUJ 2. La alternativa es declarar que `ts-fsrs` **es** v1 y quitarlo de los
aplazados.

**B2. No hay ni una estimación de esfuerzo, y la mitigación declarada no
existe (×2).** El documento escribe que falta la fecha de corte y que «sin ella,
el riesgo *construir la app compite con estudiar* no tiene mitigación real». El
`README.md` afirma lo contrario como hecho: «El presupuesto de software va topado
y **con fecha de corte escrita**». Una de las dos frases es falsa. Y en 1.300
líneas hay **una sola** cifra de esfuerzo: «la usabilidad real en móvil son 1-2
horas». Un documento cuya restricción dominante es el tiempo del autor no cuesta
nada. El orden de construcción reparte el riesgo pero **sin número no para
nunca**.

*Salida propuesta:* horas al lado de los 7 pasos del orden de construcción, una
fecha de corte de código, y el punto a partir del cual todo es opcional. El
segundo revisor propone cortar después del paso 4 («si esto funciona, lo demás es
acabado»), con la advertencia de que los pasos 5-7 incluyen el servidor y no solo
pantallas.

### 🟡 Mayores

**M1. El simulacro es la única razón de existir de nueve mecanismos repartidos
por todo el diseño (×2).** No cuesta dos pantallas: cuesta `reserva`,
`calificacion.js`, `asignatura.calificacion`, `duracion_examen_min`,
`sesion.duracion_limite_min`, el barajado determinista con semilla persistida, la
reanudación de sesión, una de las tres reglas de descarte de `recalcular`, y dos
reglas de excepción en la cobertura. Y el 15 % de reserva retira ~270 preguntas
del estudio real durante las siete semanas para comprar una frescura que el
propio documento declara que no compra: «a partir del tercer o cuarto simulacro
reconocerás preguntas aunque estén en reserva, y la nota estará inflada».

Peor: la reserva obliga a que **la tabla de cobertura mienta sobre el tamaño del
tema** para no romperse, y la tabla de cobertura es justo «el único sitio del
sistema que mira el programa».

*Salidas propuestas, en dos niveles.* Barato: borrar `reserva` y componer el
simulacro al arrancarlo con las N preguntas de mayor «días desde la última vez».
Los datos ya existen y los eventos de simulacro ya están excluidos. Caro y
recomendado por los dos: sacar el simulacro de v1, con el cronómetro del iPhone y
la fórmula a mano como sustituto. Cuesta la nota automática y la separación de
blancos, que tiene valor real.

**M2. `pregunta` no es inmutable, así que «sincronización sin conflictos» es
falso.** El documento afirma que no hay conflictos «porque los eventos solo se
añaden», y a la vez manda las preguntas «por el mismo camino» con
`INSERT OR IGNORE` por `id`. Pero `pregunta` tiene cuatro campos mutables:
`cuarentena`, `motivo_cuarentena`, `revisar`, `reserva`. Con `INSERT OR IGNORE`,
**la primera versión de la fila gana para siempre**: pones una pregunta en
cuarentena en el portátil y el iPhone no lo sabe nunca. Es exactamente la
divergencia silenciosa que la Alternativa L usa para rechazar la exportación
manual, reintroducida por la puerta de atrás.

*Salida propuesta, y el diseño ya tiene la pieza en la mano:* `evento.tipo` ya
incluye `cuarentena | reactivacion | aprobacion_revision` y `evento.nota` ya
guarda el motivo —duplicado hoy en `pregunta.motivo_cuarentena`, con capacidad de
discrepar—. Derivar los flags del log igual que `estado_programacion`. Con eso
`pregunta` pasa a ser contenido inmutable de verdad y la frase sobre conflictos
pasa a ser demostrable.

**M3. El escenario que justifica toda la arquitectura es un caso de prueba que
v1 no puede pasar.** El *service worker* está aplazado, y la comprobación manual
número 1 es «instalar en la pantalla de inicio y abrir **sin cobertura**: la
sesión arranca». Sin *service worker* una PWA instalada va a buscar su HTML y su
JS al origen en cada arranque en frío: sin cobertura no arranca. Y es el mismo
razonamiento que el documento aplica para rechazar la Alternativa P, sin
aplicárselo a su propio bundle.

*Salida propuesta:* un *service worker* de app-shell son ~20 líneas sin plugin, y
el requisito previo —origen seguro— ya está pagado. Meterlo en v1 cuesta menos
que mantener la contradicción escrita. La alternativa honesta es degradar el caso
de prueba a «modo avión con la app ya abierta» y aceptar que el arranque en frío
sin red no funciona en v1.

**M4. `revisar = true` es el sumidero que el documento prohíbe para la
cuarentena (×2).** El diseño razona bien que la pantalla de reportadas «no es
opcional: sin ella el botón es un sumidero y perderás preguntas válidas sin
enterarte». Y luego crea un segundo estado invisible sin aplicarse la regla:
contexto ausente entra marcado y queda fuera «hasta que la apruebes», y
**ninguna de las ocho pantallas tiene dónde aprobarlo**. El tipo de evento
`aprobacion_revision` existe en el modelo sin nadie que lo escriba, y ningún CUJ
lo cubre, pese a «si los ocho funcionan, v1 está hecha».

Consecuencia medible: las preguntas en `revisar` y en `cuarentena` **sí** cuentan
en el total del tema, así que un tema con tres marcadas nunca llega al 100 % y
puede quedarse en rojo para siempre. Rompe «ningún tema en rojo el 15 de enero»
por higiene del banco, no por estudio.

*Salidas propuestas.* Una: tratar el contexto ausente como rechazo, igual que los
otros nueve defectos, y que se regenere —que es la respuesta que el documento da
a todo lo demás—. Dos: unificar los dos estados invisibles en uno, «preguntas
retiradas», con su motivo y su acción; una pantalla en vez de dos. En ambos
casos, excluir del total del tema lo que no se puede responder desde una sesión
normal.

**M5. «Exportación e importación son el mismo JSON» es estructuralmente
imposible, y esconde un segundo importador (×2).** El formato de importación
obliga a **una** asignatura, **un** tema, `declaradas` por lote, opciones como
cadenas y `correcta` como **índice**. La exportación lleva todas las asignaturas,
todos los temas, `opciones: [{id, texto}]`, `correcta_id` y el bloque
`historial`. Son dos esquemas, luego dos validadores, y **el que restaura tus
datos será el que nunca se ha probado contra un fixture** — en un documento que
escribe «una copia que nunca se ha restaurado no es una copia».

*Salidas propuestas.* Una: cambiar hoy la raíz del formato a
`{formato, version, lotes: [...], historial?}`; un lote del modelo es una lista de
longitud 1 y una copia completa es la misma estructura con N lotes. Un esquema,
un validador, un fixture. Cuesta tocar `formato-importacion.md` —que el plan
declara «sin cambios»— y pedir al modelo un nivel más de anidamiento. Dos:
renunciar a la frase, declarar dos formatos y darle a la restauración su propio
fixture.

**M6. El servidor se contradice consigo mismo en la misma página.** Es «tablas
espejo de los almacenes del cliente», seis entidades duplicadas en otro lenguaje
con su propia política de migraciones, y a la vez «no valida preguntas, no
calcula programación, no resuelve conflictos». Si nunca interpreta un campo, el
espejo es coste puro: **una tabla de dos columnas** (`id TEXT PRIMARY KEY,
json TEXT`) con `INSERT OR IGNORE` da el 100 % de lo descrito, deja
`servidor.py` en unas 40 líneas y elimina `esquema.sql` como pieza de
mantenimiento.

Relacionado: la sincronización es **bidireccional sin que ningún CUJ la
necesite**. `GET /api/eventos?desde=` solo hace falta si otro dispositivo
registra respuestas, y el portátil aparece solo como máquina de build y destino
de restauración. Si el API sobrevive, debería ser solo empuje.

Y el rechazo de la alternativa más simple **no es técnico**: «se abandona en la
primera semana» es una predicción de conducta. El mismo documento acepta ese tipo
de solución sin inmutarse en otro sitio: «un recordatorio en el Calendario de iOS
cuesta cero y funciona mejor».

**M7. `estado_programacion` está dimensionado para la librería que los Non-Goals
aplazan (×2).** Declara `estabilidad`, `dificultad`, `lapsos`, `repeticiones`,
`algoritmo`, `version_algoritmo`, `params_hash` para una v1 cuyo planificador son
quince líneas. El argumento que las mata está dos líneas más abajo, escrito por
el propio documento: «se puede borrar entera y reconstruir». Si el estado es
desechable, **añadir columnas el día que entre `ts-fsrs` cuesta cero**: se tira la
tabla y se recalcula. Y las tres de procedencia responden una pregunta que no
llega a plantearse, porque nunca habrá filas de procedencia mixta.

*Salida propuesta:* dejar la tabla en lo que los tres cubos usan de verdad
—`pregunta_id`, `ultimo_resultado`, fecha del último evento, contador de fallos—
y escribir que sustituir `orden.js` implica borrar y reconstruir, que es un paso
de despliegue y no una migración.

**M8. Las «normalizaciones automáticas» son un parser tolerante en miniatura, y
ningún fixture las ejercita.** Quitar prefijos `a)`, traducir `"correcta": "b"` a
índice y detectar «todas/ninguna de las anteriores» por texto: **ninguno de los
tres casos aparece en ninguno de los dos fixtures**. `sample.json` usa índices
enteros en las 12 preguntas, sin prefijos, y las dos preguntas de
«todas/ninguna» ya traen `bloquear_orden: true` explícito. Son tres
normalizadores sin un solo caso de prueba, y contradicen la Alternativa H: un
detector de «ninguna de las anteriores» por texto **es** un heurístico que falla
en silencio.

*Salida propuesta:* las tres fuera; si el modelo lo devuelve mal, es un rechazo
con su motivo y se repite el prompt. La normalización del **hash** sí hace falta y
el defecto 8 del fixture la ejercita: consérvala. Y quitar «distancia de edición
sobre los primeros 120 caracteres» de la Alternativa I, que es una segunda vía
colada sin caso de uso.

**M9. El contrato de `sample-errores.json` tiene tres lecturas incompatibles en
tres sitios (×2).** El CUJ 1 dice «se rechaza entero con un motivo por
pregunta»; el Technical Plan dice que el defecto 9 «no es un rechazo»; el plan de
verificación dice «los diez motivos a la vez» **y** que la de contexto ausente
«entra si se corrige el descuadre»; y la cabecera del fixture dice «si entra
aunque sea una sola pregunta, el validador está mal». No pueden ser las cuatro
verdad. El desglose real son **8 rechazos + 1 duplicada + 1 marcada para revisión
+ 1 error de fichero**.

Y hay un agujero de cobertura de pruebas detrás: los dos fixtures cubren «todo
entra» y «todo se rechaza», y **ninguno de los tres veredictos intermedios**
—aviso, revisión, duplicada— es comprobable, siendo justamente los que el
documento dice que «cambian el diseño del validador». La prueba de duplicados
además depende del orden (`sample.json` antes), y eso no está escrito. Hace falta
un tercer fixture mixto, o levantar la congelación del de errores.

### 🟢 Menores

*   **`metricas()` nunca se especifica (×2).** «Las dos cifras de la pantalla de
    inicio» aparece tres veces y **el documento no dice en ningún sitio cuáles
    son**. Hay una función de la capa de datos y un trozo de pantalla sin
    requisito. O se definen en una línea, o se quitan: la tabla de cobertura ya
    es la pantalla de inicio.
*   **El veredicto de las duplicadas no está decidido.** Ni si entran, ni si se
    descartan en silencio, ni si rechazan el lote. La única lectura compatible
    con que aparezcan contadas aparte es: no entran y no rechazan. Hay que
    escribirlo. Y colisiona con el elemento aplazado «variantes de preguntas muy
    falladas»: una variante con el mismo enunciado y distintos distractores es,
    por construcción, un duplicado para este hash.
*   **El límite «6-8 funciones» se incumple en el propio documento**, antes de
    existir código: el encabezado lista 9 y `api.js` lista 10. Es el síntoma del
    patrón de fondo —cada número de presupuesto se rebasa en la misma página—.
    Mejor sustituirlo por la regla cualitativa que ya está escrita: ningún
    componente de pantallas importa `db.js` ni `orden.js`.
*   **Umbrales rojos de la cobertura sin definir.** «Demasiados días» y «muchas
    preguntas sin ver» son dos números mágicos sin valor.
*   **Tres casos de prueba imposibles.** Los dos cambios de hora no ocurren
    durante la vida útil del sistema —el examen es en enero y «la app pierde
    sentido el 21 de enero»—, y «un cliente con el reloj en otra zona» no existe:
    un usuario, un iPhone, España.
*   **`sesion` como entidad persistida.** Sin simulacro, de sus siete campos
    sobreviven `id` y `tipo`, y `evento.sesion_id` ya agrupa las respuestas.
*   **Una frase heredada del diseño servidor-céntrico.** «La sesión entera se
    carga al empezar: responder no necesita red en ningún momento». Con la
    réplica completa no hay nada que cargar ni red que evitar. Fijar
    `orden_preguntas` al empezar sí tiene razón propia —que no se reordene
    mientras respondes—, pero la justificación por red es de un diseño que la
    Alternativa K ya descartó.

## Qué no hay que tocar

Los dos revisores lo marcan por separado, y conviene que el recorte no se lo
lleve por delante:

*   **El registro de eventos de solo-añadir con `id` de cliente, y el estado como
    derivado desechable.** Es lo que hace baratos casi todos los recortes de
    arriba.
*   **La regla de la primera respuesta del día**, con cero interfaz. Resuelve dos
    problemas con un mecanismo.
*   **`correcta_id` en vez de índice**, y el hash solo del enunciado.
*   **La frontera interfaz / capa de datos**, y que la política de orden viva en
    una sola función.
*   **La atomicidad de la importación y la previsualización como pantalla**, con
    validación completa sin parada en el primer error.
*   **Las restricciones de Safari con consecuencia de diseño** y la hora de
    usabilidad móvil. Lo último que debe recortarse.
*   **El paso 1 del orden de construcción**: generar y revisar 40 preguntas
    reales antes de escribir código.
*   **Las Alternativas F, G, H, J, K, M, N**, bien rechazadas y con motivo
    técnico.

## Recorte propuesto, agregado

| Recorte | Qué desaparece | Qué cuesta |
|---|---|---|
| Simulacro y `reserva` | 2 pantallas, `calificacion.js`, el barajado con semilla, la reanudación, 1 de 3 reglas de `recalcular`, 2 de cobertura, 5 campos | La nota automática y la separación de blancos; ~270 preguntas vuelven al estudio |
| Vencimiento y `vence_el` | El dilema «`ts-fsrs` ya o fórmula casera», `intervalo_dias`, el tope por fecha de examen | La palabra «vencida»; el CUJ 7 pasa a «las N peores» |
| Espejo del servidor y el `GET` | `esquema.sql`, medio `sincronizacion.js`, 1 endpoint | Nada identificable: el servidor nunca interpreta un campo |
| `revisar` y `aprobacion_revision` | 1 campo, 1 tipo de evento, 1 detector heurístico, 1 pantalla fantasma | Una pregunta rescatable se regenera en vez de aprobarse |
| 3 normalizaciones y la distancia de edición | La parte más fácil de subestimar del validador | Algún reintento de prompt, en segundos |
| Columnas de FSRS en `estado_programacion` | 7 campos en 4 sitios | Nada: el estado es reconstruible |

Con los recortes, v1 quedaría en torno a **5 pantallas y ~10 ficheros** en vez de
8 y 23, **sin perder ninguno de los objetivos declarados salvo el simulacro**.

Los dos revisores mantendrían la tabla de cobertura pese a ser una adición de
alcance autoconfesada, porque identifica una ceguera que ninguna otra pieza
cubre. Pero con una condición explícita: **tiene que pasar por el presupuesto de
B2 como cualquier otra cosa**, no por el argumento de que es importante.
