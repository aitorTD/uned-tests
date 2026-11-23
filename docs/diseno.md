# App de tests UNED

*   **Author:** Aitor
*   **Status:** Draft
*   **Date:** 2026-11-23

--------------------------------------------------------------------------------

## Overview

Una aplicación web de un solo usuario para practicar tipo test de cara a los
exámenes de la UNED de enero de 2027. Se usa desde el iPhone, instalada en la
pantalla de inicio.

Las preguntas no se escriben a mano: las genera un modelo de lenguaje a partir
de los apuntes y de exámenes anteriores, y entran en lotes de JSON validado.
Tú eliges asignatura, temas y cuántas preguntas quieres; dentro de esa
selección, el orden lo decide un planificador, de modo que lo que fallaste
vuelve antes sin que haya una regla aparte para ello.

Hay un segundo modo, el simulacro: cronometrado con la duración real del
examen, sin corrección hasta el final, y con la nota calculada con la fórmula
de penalización de esa asignatura.

El dato que no se puede perder es el historial de respuestas. Las preguntas se
le vuelven a pedir al modelo en una tarde; dos meses de repasos no se
recuperan. De ahí dos decisiones que atraviesan todo el diseño: el historial es
un registro de solo-añadir, y el estado del planificador es un dato derivado de
ese registro.

## The Problem

Preparar tres asignaturas de la UNED exige repasar mucho material en siete
semanas, y el formato del examen es tipo test con penalización por fallo. Hacen
falta dos cosas a la vez: volumen de preguntas y que el tiempo de repaso se
gaste en lo que todavía no sabes.

Existe una herramienta que resuelve la segunda parte, Anki, y se descarta por
ergonomía, no por capacidad. Conviene dejarlo escrito con precisión, porque es
el origen de todo el proyecto y una justificación falsa contaminaría las
decisiones posteriores: **Anki sí puede hacer tipo test**, con plantillas y
complementos, y **AnkiWeb es gratis**, así que «multidispositivo» tampoco era un
argumento en su contra. Lo que es cierto es que su interfaz no invita a abrirla
a diario, que montar tipo test en ella es incómodo y el resultado es feo, y que
AnkiMobile cuesta unos 25 € en iPhone. El criterio de éxito de este proyecto es
que la abras; esa es la razón entera.

De ahí se siguen los dos problemas reales que el diseño tiene que resolver:

**1. La calidad de las preguntas, que es el riesgo dominante y no es técnico.**
Con unas 1.800 preguntas generadas y un 5 % defectuosas, son ~90 hechos falsos
memorizados *con refuerzo espaciado*. Eso es peor que no estudiar. Un botón de
cuarentena solo actúa después de que el error entró, y solo sobre los errores
que detectas. El diseño puede abaratar la detección, no sustituirla.

**2. La contradicción entre el rigor del espaciado y la libertad de machacar lo
que quieras esta noche.** Un planificador clásico te dice qué toca hoy; tú
quieres poder elegir un tema y darle vueltas. Resolverlo con avisos o contadores
reparte la culpa en vez de quitar el problema, y además no arregla el daño
técnico: machacar un tema cuarenta veces en una noche mete cuarenta repasos del
mismo día que inflan los intervalos sin aprendizaje proporcional.

La resolución es una regla, sin interfaz: **de cada pregunta, solo la primera
respuesta de cada día alimenta la planificación.** Las demás se guardan como
refuerzo y no mueven fechas. Puedes machacar lo que quieras, siempre, sin modos
ni interruptores, y además es correcto desde el punto de vista del aprendizaje,
porque la repetición masiva del mismo día es refuerzo y no espaciado.

## Goals

Objetivos de v1, en afirmativo y comprobables.

*   **Importar un lote de preguntas generadas y saber qué entró.** Pegas el JSON,
    la previsualización dice cuántas entran, cuántas se rechazan con un motivo
    por rechazo, cuántas son duplicadas y si se va a crear una asignatura o un
    tema nuevos. Confirmas y entran todas o no entra ninguna.
*   **Hacer una sesión completa desde el iPhone con una sola mano**, con
    corrección al momento y con la justificación de la respuesta a la vista.
*   **Que lo fallado vuelva antes sin configurar nada.** Es consecuencia del
    orden dentro de la selección, no de una lista de falladas.
*   **Hacer un simulacro con nota real**: cronómetro con la duración del examen,
    sin corrección hasta el final, blancos permitidos, y nota calculada con la
    fórmula de penalización de la asignatura, con aciertos, fallos y blancos por
    separado.
*   **Retirar de circulación una pregunta mal generada y deshacer el daño que
    acaba de hacer**, porque ese fallo es del modelo y no tuyo.
*   **No perder el historial.** Réplica completa en el móvil que funciona sin
    red, copia duradera en la Raspberry Pi, y exportación a JSON que se puede
    volver a importar.

Criterios de éxito medibles con lo que el propio sistema ya guarda:

*   **Uso:** al menos 4 días con sesión por semana, durante 4 semanas seguidas,
    contando sesiones de 10 preguntas o más.
*   **Recuerdo:** el acierto *la primera vez que una pregunta reaparece tras 7
    días o más* sube respecto a su valor de la primera semana.
*   **Funcional:** importar un bloque de 50 preguntas y empezar una sesión lleva
    menos de 5 minutos sin tocar el texto a mano. (Valor propuesto; el documento
    de concepto dejaba el umbral sin fijar. Ver *Open Questions*.)

Y un cuarto objetivo que el documento de concepto planteó y no llegó a decidir,
incorporado aquí a v1:

*   **Ver qué parte del programa no has tocado.** El examen muestrea **el
    programa**, no tu banco de preguntas. A siete semanas, el riesgo dominante no
    es un intervalo mal calibrado: es llegar a enero con un tema que apenas has
    visto, porque el modelo generó pocas preguntas de él o porque nunca lo
    eliges. **Ningún planificador detecta eso**, porque solo ve las preguntas que
    existen. Objetivo declarado: ningún tema en rojo el 15 de enero.

Y nada más que eso en pantalla: las dos cifras y la tabla de cobertura. Un panel
de estadísticas completo se come el presupuesto de desarrollo.

## Non-Goals

Fuera de alcance de forma definitiva, no «para más adelante»:

*   **Varias respuestas correctas por pregunta.** Exactamente una, siempre.
*   **Compartir preguntas, cuentas, multiusuario, autenticación.** Un usuario.
*   **Notificaciones push.** Un recordatorio en el Calendario de iOS cuesta cero
    y funciona mejor.
*   **Optimizar los pesos del planificador.** El optimizador necesita miles de
    repasos para mejorar sobre los valores por defecto, y no vas a tenerlos
    antes de enero.
*   **Generar preguntas al vuelo durante la sesión.** Mueve el control de calidad
    al momento más caro, cuando estás estudiando, y rompe el espaciado porque no
    hay ítem estable que programar.
*   **Renderizar Markdown o LaTeX en los enunciados.** El texto es texto plano;
    el importador avisa si los detecta, no rechaza.

Aplazado, con el disparador que lo reabre y la condición que v1 debe cumplir
para no cerrar la puerta:

| Elemento | Disparador para retomarlo | Qué debe hacer v1 para no cerrar la puerta |
|---|---|---|
| Caché de aplicación sin red (*service worker*) | Cuando la sesión en el metro falle de verdad | Servir desde origen HTTPS; no exigir red en cada pregunta |
| Sustituir la heurística de orden por `ts-fsrs` | Cuando v1 funcione y quede tiempo | El orden vive en **una sola función**; ningún componente de interfaz importa la librería |
| Variantes de preguntas muy falladas | Diciembre, sobre los 50 ítems más fallados | Que una pregunta pueda enlazar a un original y compartir estado |
| Copia automática a la Raspberry | Cuando la exportación manual se te olvide dos veces | Que exportación e importación usen el mismo JSON con campo `version` |

Nota sobre el funcionamiento sin red, que el documento de concepto clasificaba
como aplazado: con la decisión de alojamiento la réplica del móvil es completa y
escribe sin red, así que responder sin cobertura **es una consecuencia de la
arquitectura, no una función futura**. Lo aplazado es únicamente cachear el
código de la aplicación en un *service worker* para que también arranque sin
cobertura.

## Open Questions

*   **Fecha de corte y condición de abandono del presupuesto de software.** El
    documento de concepto la pide por escrito y no existe todavía. Sin ella, el
    riesgo «construir la app compite con estudiar» no tiene mitigación real.
*   **El umbral de 5 minutos del criterio funcional** está propuesto aquí, no
    medido. Confirmar o cambiar.
*   **Copia fuera de la Raspberry Pi.** Tercera condición de la decisión de
    alojamiento, aún pendiente. Con réplica completa en el móvil, que muera la
    microSD ya no te deja sin datos, pero una purga de iOS coincidiendo con una
    tarjeta muerta se lleva las dos copias.

## Glosario

Palabras fijadas. Se prohíben los sinónimos, porque en el documento de concepto
se detectaron tres solapes reales: *test* / *sesión* / *repaso* nombraban lo
mismo; *pool* / *selección* / *temas elegidos* también; y *fallada* significaba
tres cosas distintas, una de ellas «la pregunta está mal», que no es un fallo
tuyo.

| Término | Significado |
|---|---|
| **Asignatura** | Unidad superior. Tiene fecha de examen, duración y regla de calificación |
| **Tema** | Etiqueta de lista cerrada dentro de una asignatura. Dos niveles de jerarquía, ni uno más |
| **Pregunta** | Enunciado + 2 a 6 opciones, exactamente una correcta |
| **Sesión** | Una tanda de preguntas. Única palabra: se retiran *test* y *repaso* como entidades |
| **Sesión de repaso** | Sesión cuya selección son las peores preguntas de todas las asignaturas según los tres cubos, preajustada con un toque. En pantalla: «Repaso de hoy» |
| **Sesión a medida** | Tú pones los filtros. En pantalla: «Test a medida» |
| **Simulacro** | Tercer tipo de sesión: cronometrada, sin corrección hasta el final, con nota real. En pantalla: «Simulacro» |
| **Selección** | El conjunto de preguntas que cumple tus filtros. Sustituye a *pool* |
| **Vencida** | **No existe en v1.** Entrará con `ts-fsrs`, que es lo único que calcula fechas. Hasta entonces no hay estado «vencida»: solo hay orden |
| **Nueva** | Nunca respondida |
| **Fallo** | Respuesta incorrecta registrada |
| **Fallada** | Pregunta cuyo último intento fue un fallo |
| **Pospuesta** | Pregunta que los tres cubos pondrían arriba pero que tus filtros excluyen. Sustituye a *desatendido*. La tabla de cobertura es donde se ven |
| **Cobertura** | Las tres columnas por tema: vistas alguna vez, acierto en la última pasada, días desde la última vez. **Nunca un porcentaje solo** |
| **Reportada / En cuarentena** | La acción / el estado, cuando la pregunta está mal |
| **Reserva** | Preguntas apartadas que solo aparecen en simulacros |
| **Día lógico** | De las 04:00 a las 04:00 hora de `Europe/Madrid`. De esto depende la regla de la primera respuesta del día |

--------------------------------------------------------------------------------

## Critical User Journeys (CUJs)

Ocho recorridos. **Si los ocho funcionan, v1 está hecha.** Cada uno nombra las
entidades de datos y la pantalla que lo soportan, para que el plan de
implementación no tenga que inventarlas.

Las entidades que aparecen aquí se definen en el *Technical Plan*: `asignatura`,
`tema`, `pregunta`, `estado_programacion`, `evento` y `sesion`.

### CUJ 1: Importar un lote de preguntas

*   **Given**: Tienes el JSON de un lote generado por el modelo, con cabecera
    `formato: "uned-tests/importacion"` y `version: 1`. La asignatura y el tema
    pueden existir ya en el catálogo o no.
*   **When**: Abres *Importar*, pegas el texto completo tal como salió del modelo
    —vallas de código y texto de cortesía incluidos— y pulsas *Previsualizar*.
*   **Then**: La previsualización muestra, antes de que nada se guarde:
    *   cuántas preguntas entran;
    *   cuántas se rechazan, **con una línea por rechazo diciendo cuál y por qué**;
    *   cuántas son duplicadas de algo ya importado, por hash del enunciado
        normalizado;
    *   si el `id` de asignatura o de tema no existe, **la frase explícita de que
        se va a crear**, con el `id` y el `nombre` que se usarán;
    *   cuántas quedan marcadas para revisión por contexto ausente.

    Al confirmar, **entran todas o no entra ninguna**: una sola transacción. Si
    `declaradas` no coincide con el número de preguntas del fichero, no se
    importa nada y se dice que el lote viene cortado. Si el JSON no es válido, no
    se importa nada y se muestra el error del parser sin intentar arreglarlo.
*   **Entidades**: crea filas en `pregunta`; crea `asignatura` y/o `tema` si el
    `id` es nuevo; **no crea** `estado_programacion`, que nace con la primera
    respuesta.
*   **Pantalla**: *Importar* (pegar → previsualizar → confirmar).
*   **Verificable con**: `ejemplos/sample.json` entra entero;
    `ejemplos/sample-errores.json` se rechaza entero con un motivo por pregunta.

### CUJ 2: Hacer una sesión a medida desde el iPhone

*   **Given**: Hay preguntas importadas en al menos una asignatura. Puede haber
    cobertura o no.
*   **When**: Eliges asignatura, uno o más temas y cuántas preguntas quieres.
    Arrancas y respondes tocando una opción.
*   **Then**:
    *   Si pides más preguntas de las que hay en la selección, la app **lo dice
        antes de empezar** y te da todas las que hay; no falla ni te da menos en
        silencio.
    *   La sesión entera se carga al empezar: responder no necesita red en ningún
        momento.
    *   Cada respuesta se guarda **en el instante en que la marcas**, no al
        terminar la sesión.
    *   Ves la corrección al momento, con **la justificación de la respuesta**.
    *   Las opciones aparecen barajadas, salvo que la pregunta tenga
        `bloquear_orden`.
    *   Todo se puede hacer con una sola mano: los objetivos de toque están en la
        mitad inferior de la pantalla.
*   **Entidades**: lee `pregunta` y `estado_programacion`; escribe un `evento`
    por respuesta; crea una `sesion`.
*   **Pantalla**: *Test a medida* (filtros) → *Sesión*.

### CUJ 3: Ver que lo fallado vuelve antes

*   **Given**: Una sesión terminada en la que fallaste una pregunta concreta a
    propósito.
*   **When**: Empiezas otra sesión del mismo tema.
*   **Then**: Esa pregunta aparece **entre las primeras**. No hay lista de
    falladas, ni ajuste, ni casilla que activar: sale del orden dentro de la
    selección.
*   **Entidades**: lee `estado_programacion`, que a su vez se deriva de los
    `evento`.
*   **Pantalla**: *Sesión*.
*   **Nota**: si fallas y vuelves a responder la misma pregunta **el mismo día
    lógico**, la segunda respuesta se guarda pero no cambia la programación.

### CUJ 4: Reportar una pregunta mal generada

*   **Given**: Estás en una sesión y acabas de responder una pregunta cuya
    respuesta marcada como correcta está mal.
*   **When**: Pulsas *esta respuesta está mal* y escribes el motivo en una línea.
*   **Then**:
    *   La pregunta queda **en cuarentena** y deja de aparecer en sesiones.
    *   **El repaso que acabas de registrar se revierte**: el fallo era del
        modelo, no tuyo, y no debe envenenar la programación.
    *   El motivo queda guardado junto a la `fuente` del lote, para poder
        regenerar el lote entero si el defecto se repite.
    *   Puedes ver **la lista de reportadas en una pantalla**, con su motivo, y
        reactivar una desde ahí.
*   **Entidades**: marca `pregunta.cuarentena`; escribe un `evento` de tipo
    reversión; recalcula `estado_programacion`.
*   **Pantalla**: *Sesión* (botón) → *Reportadas* (lista y reactivación).
*   **Por qué la pantalla no es opcional**: sin ella el botón es un sumidero y
    perderás preguntas válidas sin enterarte.

### CUJ 5: Sacar y restaurar tus datos

*   **Given**: Llevas semanas usando la app.
*   **When**: Pulsas *Exportar*.
*   **Then**:
    *   Se descarga **un único JSON** con el catálogo, las preguntas y el bloque
        `historial` con todos los eventos.
    *   Ese mismo JSON **se puede volver a importar** y reconstruye el estado.
    *   En pantalla se ve **la fecha de la última copia correcta**, para que
        sepas sin preguntar cuánto llevas sin respaldar.
*   **Entidades**: lee todo; la reimportación reconstruye `estado_programacion`
    desde los `evento`, no lo copia.
*   **Pantalla**: *Datos*.

### CUJ 6: Hacer un simulacro

*   **Given**: Una asignatura con `fecha_examen`, `duracion_examen_min` y regla
    de `calificacion` definidas, y preguntas marcadas como `reserva`.
*   **When**: Eliges la asignatura y arrancas el simulacro.
*   **Then**:
    *   Arranca un cronómetro con **la duración real del examen**.
    *   Respondes **sin ver si aciertas**, y puedes dejar preguntas en blanco.
    *   Las preguntas salen de la **reserva: un 15 % de las preguntas de cada
        asignatura**, marcadas al importar, que las sesiones normales no muestran
        nunca.
    *   Al terminar, o al agotarse el tiempo, ves **la nota calculada con la
        fórmula de esa asignatura**, con aciertos, fallos y blancos por separado.
        Los blancos no puntúan ni penalizan.
    *   Las respuestas **se registran en el log crudo pero no mueven la
        programación**: cuarenta respuestas de golpe inflarían los intervalos sin
        aprendizaje proporcional.
    *   Si cierras la app a mitad, al volver sigues donde estabas, con el mismo
        orden de preguntas y de opciones.
*   **Entidades**: lee `pregunta` con `reserva = true`; escribe `evento` marcados
    como simulacro; **no** toca `estado_programacion`; crea una `sesion` de tipo
    simulacro con su semilla de barajado y su hora de inicio.
*   **Pantalla**: *Simulacro* → *Resultado*.
*   **Límite que ningún diseño arregla**: el banco es finito y es tuyo. A partir
    del tercer o cuarto simulacro reconocerás preguntas aunque estén en reserva,
    y la nota estará inflada. La reserva retrasa ese momento, no lo elimina.

### CUJ 7: Repaso de hoy

*   **Given**: Hay preguntas falladas o sin ver en una o más asignaturas.
*   **When**: Abres la app y pulsas *Repaso de hoy* en la pantalla de inicio, sin
    tocar ningún filtro.
*   **Then**:
    *   Arranca una sesión con **las peores de todas las asignaturas** según los
        tres cubos, preseleccionada con un solo toque.
    *   Si no hay ninguna pregunta importada, la pantalla **lo dice y no arranca
        una sesión vacía**; te ofrece ir a *Importar*.
    *   El tamaño de la sesión está topado por defecto, para que un día con 300
        preguntas sin ver no abra una tanda imposible de terminar.
    *   A partir de ahí se comporta exactamente como el CUJ 2: corrección al
        momento, justificación a la vista, cada respuesta guardada al marcarla.
*   **Entidades**: lee `pregunta` y `estado_programacion`; escribe un `evento`
    por respuesta; crea una `sesion` igual que el CUJ 2.
*   **Pantalla**: *Inicio* (botón «Repaso de hoy») → *Sesión*.

**Excepción explícita a la regla de que el planificador no elige temas.** El
resto del diseño sostiene que el planificador **ordena dentro de tu selección**
y no decide qué entra, porque los exámenes de la UNED son por asignatura y
temario y no por madurez de tarjeta. *Repaso de hoy* es el único sitio donde la
selección la compone el vencimiento en vez de tú. Queda escrito como excepción,
no como contradicción, y se sostiene por dos razones:

1.  Sigue siendo **una selección como cualquier otra**, solo que preajustada con
    un toque. El mecanismo es el mismo del CUJ 2; lo que cambia es quién rellena
    los filtros.
2.  Tú puedes salir de ella en cualquier momento yendo a *Test a medida*. No es
    un modo, no bloquea nada y no te reprocha nada si no la usas.

Lo que **no** debe hacer, porque entonces sí contradiría el diseño: insistir,
contar los días que llevas sin pulsarla, o mostrar un número de pendientes en
rojo. Eso son los contadores de desatención por la puerta de atrás, descartados
durante la ideación precisamente por repartir la culpa en vez de resolver nada.

### CUJ 8: Ver qué temas tienes abandonados

*   **Given**: Hay preguntas importadas en varias asignaturas y varios temas, y
    llevas al menos unos días respondiendo.
*   **When**: Abres la app. La tabla está en *Inicio*, sin pulsar nada.
*   **Then**: Ves **una fila por tema** con exactamente tres columnas:
    *   **vistas**: cuántas de sus preguntas has respondido al menos una vez,
        sobre el total del tema;
    *   **acierto en la última pasada**: el porcentaje de la última vez que
        respondiste cada una, no el acumulado histórico;
    *   **días desde la última vez** que tocaste ese tema.

    Un tema se marca en rojo si lleva demasiados días sin tocarse **o** si tiene
    muchas preguntas sin ver. Desde una fila vas directo a una sesión de ese
    tema, con un toque.
*   **Entidades**: lee `pregunta`, `tema` y `evento`. No escribe nada.
*   **Pantalla**: *Inicio*.

**Las tres columnas van juntas o no van.** La cobertura por sí sola se satura en
tres semanas y **premia el barniz**: «visto» no es «sabido», y un tema al 100 %
de vistas con un 40 % de acierto está peor que uno a medias. Un porcentaje único
de cobertura sería un número que sube mientras aprendes menos, que es la peor
clase de métrica que puede tener un sistema de estudio. Por eso el diseño prohíbe
mostrarlo solo.

**Por qué esto está en v1 y no en «más adelante».** Es el único sitio del sistema
que mira **el programa** en vez del banco de preguntas. El planificador ordena lo
que existe; si de un tema solo se generaron ocho preguntas, las ocho estarán
perfectamente programadas y el tema seguirá sin estudiar. Esa ceguera no la cubre
ninguna otra pantalla.

### Requisitos transversales

No son recorridos, pero son v1 y condicionan los ocho:

*   **Cada respuesta se guarda cruda en un registro de solo-añadir**, en el
    momento de marcarla. Es lo único irreversible si no se hace: sin él no puedes
    recalcular, ni revertir un fallo causado por una pregunta mala, ni
    sincronizar después, ni medir si la app funciona.
*   **Una sola capa de datos, de 6 a 8 funciones.** Ningún componente de interfaz
    toca el almacenamiento directamente ni importa la librería del planificador.
    Es lo que permite sustituir la heurística de orden por `ts-fsrs` cambiando
    una función en vez de migrando datos.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### La forma del sistema en una frase

**El navegador es el dueño del cálculo y guarda una réplica completa; la
Raspberry Pi es la copia duradera y el buzón de sincronización, y nunca está en
el camino crítico de responder una pregunta.**

Todo lo demás se deriva de ahí.

```text
  iPhone / portátil (Safari, PWA instalada)
  ┌──────────────────────────────────────────────────┐
  │  Interfaz (pantallas)                            │
  │     │  no toca el almacenamiento ni el orden     │
  │     ▼                                            │
  │  Capa de datos  (6-8 funciones)                  │
  │     │                                            │
  │     ├── ordenarSeleccion()   ← UNA función       │
  │     ├── aplicarEvento()                          │
  │     └── recalcularEstado()                       │
  │     ▼                                            │
  │  IndexedDB: catálogo + preguntas + eventos       │
  │             + estado_programacion (derivado)     │
  └───────────────┬──────────────────────────────────┘
                  │  sincroniza al abrir y al cerrar sesión
                  │  si falla, se encola y no pasa nada
                  ▼
        https://pi-panel.tail7349c3.ts.net   (tailnet, TLS válido)
  ┌──────────────────────────────────────────────────┐
  │  Un proceso Python (stdlib)                      │
  │     ├── sirve dist/ como estáticos               │
  │     ├── POST /api/eventos    (añade, idempotente)│
  │     └── GET  /api/eventos?desde=  (devuelve)     │
  │     ▼                                            │
  │  sqlite3 de la stdlib, un fichero                │
  └──────────────────────────────────────────────────┘
                  │
                  ▼  volcado nocturno (pendiente, ver Open Questions)
              copia fuera de la Pi
```

### Por qué el servidor es Python de stdlib, y por qué eso dejó de ser un dilema

El documento de concepto trataba «Node sobre armv7» como un riesgo abierto, con
dos salidas caras: usar `py-fsrs` en el servidor o reinstalar Raspberry Pi OS de
64 bits. **Ese dilema no existe, y conviene ver por qué, porque la razón es una
consecuencia del propio diseño que nadie había extraído.**

La réplica del móvil responde y registra sin red. Si el orden de las preguntas
lo calculara la Pi, cada pregunta necesitaría el tailnet, que es exactamente lo
que se descartó al sacar a la Pi del camino crítico. Luego **el planificador
tiene que calcular en el navegador, por construcción.** `ts-fsrs` es una
librería TypeScript que se ejecuta en Safari: la Pi no la carga nunca.

Con eso desaparecen del diseño `py-fsrs`, `better-sqlite3`, `node-gyp` y la
reinstalación a 64 bits. Al servidor le queda un trabajo que no necesita
librerías: guardar eventos y devolverlos. Python 3.13 con el `sqlite3` de la
biblioteca estándar ya está instalado en esa máquina, y el panel que ya corre
ahí demuestra que un servidor de stdlib va sobrado a esta escala.

**Se mantiene la restricción de arquitectura:** v1 funciona con un único proceso
y almacenamiento en fichero local. Eso vale igual en la Pi, en un portátil o en
un servidor pequeño, así que dónde se aloja sigue siendo una decisión de
despliegue y no de arquitectura.

### Modelo de datos

Seis entidades. Las tres primeras son contenido, la cuarta es la verdad, la
quinta es caché y la sexta es contexto.

#### `asignatura`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | texto | `^[a-z0-9][a-z0-9-]{1,48}$`. Estable para siempre. **Nunca se cambia** |
| `nombre` | texto | Visible. Se puede cambiar sin romper nada |
| `fecha_examen` | fecha | La necesitará `ts-fsrs` para topar el intervalo máximo. En v1 se guarda y no se usa para programar |
| `duracion_examen_min` | entero, opcional | Cronómetro del simulacro |
| `calificacion` | objeto | `fraccion_errores` (`divisor`, `n_opciones`), `sin_penalizacion`, u `otra` (`descripcion`, y la nota no se calcula) |

#### `tema`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | texto | Misma forma. Único **dentro de la asignatura** |
| `asignatura_id` | texto | |
| `nombre` | texto | Visible |

Exactamente dos niveles de jerarquía. Ni uno más.

#### `pregunta`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | UUID | **Generado en el cliente.** Nunca autoincremental, o la sincronización futura choca |
| `asignatura_id`, `tema_id` | texto | |
| `enunciado` | texto plano | |
| `hash_enunciado` | texto | Hash del enunciado normalizado. **Solo del enunciado, no de las opciones** |
| `opciones` | lista de `{id, texto}` | De 2 a 6. **El `id` es estable y es lo que se compara** |
| `correcta_id` | texto | Identificador de opción, **no un índice** |
| `justificacion` | texto | Obligatoria |
| `fuente` | texto, opcional | Para limpiar un lote entero cuando una sale mal |
| `bloquear_orden` | booleano | `true` ⇒ las opciones no se barajan |
| `reserva` | booleano | `true` ⇒ solo aparece en simulacros |
| `cuarentena` | booleano | `true` ⇒ fuera de toda sesión |
| `motivo_cuarentena` | texto, opcional | La línea que escribiste al reportarla |
| `revisar` | booleano | Marcada por contexto ausente. Fuera de sesiones **hasta que la apruebes** |
| `importado_en`, `lote_id` | fecha, UUID | Para regenerar un lote entero |

**Por qué `correcta_id` y no un índice.** Es la trampa concreta del barajado: si
guardas «la correcta es la 2» y luego barajas el array, cualquier error de
sincronía entre los dos deja la corrección en silencio al revés, y **no hay
síntoma**: la app te dice que fallaste algo que acertaste. Con identificadores
estables, barajar es reordenar una lista y la comparación no depende del orden.
El formato de importación sigue usando índices porque es más fácil de generar
para un modelo; la conversión a identificadores ocurre **una sola vez, al
importar**.

**Por qué el hash es solo del enunciado.** Si incluyera las opciones, cualquier
reformulación de una opción crearía una pregunta «nueva» y perderías su
historial entero.

#### `evento` — el registro de solo-añadir

Es **la única fuente de verdad del sistema**. Todo lo demás se puede reconstruir
desde aquí. Nunca se actualiza ni se borra una fila: corregir algo es **añadir
otro evento**.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | UUID | Generado en el cliente. Es lo que hace la sincronización idempotente |
| `tipo` | texto | `respuesta` \| `anulacion` \| `cuarentena` \| `reactivacion` \| `aprobacion_revision` |
| `pregunta_id` | UUID | |
| `ts_utc` | instante | **Siempre UTC.** Nada de horas locales en el almacenamiento |
| `dia_logico` | fecha | Calculado al escribir. Ver abajo |
| `sesion_id` | UUID | |
| `tipo_sesion` | texto | `a_medida` \| `repaso` \| `simulacro` |
| `opcion_elegida_id` | texto, nulo | Nulo = en blanco |
| `resultado` | texto | `acierto` \| `fallo` \| `blanco` |
| `ms` | entero | Milisegundos hasta responder. **Se guarda aunque v1 no lo use** |
| `anula_evento_id` | UUID, nulo | Solo en `anulacion` |
| `nota` | texto, nulo | El motivo, en `cuarentena` |

El campo `ms` es el ejemplo de por qué este registro es barato: v1 mapea
fallo→*Again* y acierto→*Good* y no mira el tiempo, pero como el tiempo se
guarda igual, probar un mapeo de cuatro niveles más adelante no cuesta una
migración, cuesta cambiar una función.

#### `estado_programacion` — derivado, no fuente

Una fila por pregunta, **en una entidad separada de la pregunta**. Reimportar o
corregir el texto de una pregunta no debe tocar su programación; es el
acoplamiento más caro que este diseño evita.

| Campo | Notas |
|---|---|
| `pregunta_id` | |
| `vista`, `repeticiones`, `aciertos`, `fallos`, `blancos` | Lo que los tres cubos usan de verdad |
| `dia_ultimo`, `dias_desde` | La fecha del último evento que cuenta, y su antigüedad |
| `ultimo_resultado` | Para el desempate |
| `algoritmo`, `version_algoritmo`, `params_hash` | **Qué lo calculó.** Sin esto no sabrás si una fila la escribió la heurística o `ts-fsrs` |
| `recalculado_en` | |

**Se puede borrar entera y reconstruir** recorriendo los eventos. Eso no es un
detalle de implementación: es lo que convierte cambiar de planificador en una
operación sin riesgo, y lo que permite que la cuarentena revierta un repaso sin
inventar una operación inversa.

#### `sesion`

| Campo | Notas |
|---|---|
| `id` | UUID |
| `tipo` | `a_medida` \| `repaso` \| `simulacro` |
| `filtros` | Asignatura, temas, número pedido |
| `semilla_barajado` | **Para poder reanudar** con el mismo orden de preguntas y de opciones |
| `iniciada_en`, `terminada_en` | |
| `duracion_limite_min` | Solo simulacro |
| `orden_preguntas` | La lista, fijada al empezar |

### El día lógico, del que depende la regla principal

Todo se almacena en UTC. El **día lógico** va de las 04:00 a las 04:00 hora de
`Europe/Madrid`.

Sin esta definición, repasar a las 00:30 te cuenta como un día distinto del que
acabas de vivir, y como la regla de «solo la primera respuesta de cada día
alimenta la planificación» se apoya en ella, repasar de madrugada movería
intervalos dos veces. El corte a las 04:00 es arbitrario pero tiene que estar
escrito en un sitio, y este es el sitio.

`dia_logico` se calcula **al escribir el evento** y se guarda. No se recalcula
al leer: si algún día cambia la zona o el corte, el histórico sigue
significando lo que significaba.

### v1 no tiene vencimiento, y por qué

Corrección aplicada el 23-11-2026, tras la revisión de simplicidad. El borrador
decía a la vez dos cosas incompatibles: que v1 sale con una heurística de tres
cubos que **ordena pero no calcula fechas**, y que hay un estado «vencida» con
`vence_el` del que dependían dos recorridos. Ese dato no lo producía nadie.

Solo había dos salidas y una contradice decisiones ya tomadas: meter `ts-fsrs` en
v1, que está aplazado por decisión del autor; o escribir una fórmula de
intervalos propia, que es exactamente lo que la Alternativa B rechaza. Así que
**en v1 no hay vencimiento**: ni `vence_el`, ni `intervalo_dias`, ni tope por
fecha de examen. Los tres cubos dan «lo fallado vuelve antes» íntegro usando solo
el último resultado y su antigüedad, que es lo que el objetivo declara.

Entrará con `ts-fsrs`, y entonces será gratis: el estado es derivado y
desechable, así que se añaden sus campos y se recalcula. No es una migración, es
un paso de despliegue.

### El orden dentro de la selección: una sola función

```text
ordenarSeleccion(preguntas, estados, ahora) -> preguntas ordenadas
```

Es **el único sitio** del sistema donde vive la política de orden, y **ningún
componente de interfaz la importa**. La interfaz pide una sesión a la capa de
datos y recibe una lista.

**v1: heurística de tres cubos.** Falladas → nunca vistas → vistas hace más
tiempo; aleatorio dentro de cada cubo. Unas quince líneas, sin dependencias.

**Después: `ts-fsrs`** (MIT, versión fijada), ordenando por probabilidad de
recuerdo ascendente y desempatando por número de fallos. Sustituir una por otra
es cambiar el cuerpo de esta función; no hay migración de datos porque el estado
ya vive aparte y se puede reconstruir.

Tres reglas que la función debe respetar en cualquiera de las dos versiones:

1.  **El vencimiento es prioridad, no filtro.** Pides «asignatura + temas + N», y
    casi nunca habrá exactamente N que «toquen». Se ordena el conjunto candidato
    entero y se cogen N. Así «lo fallado se prioriza» **sale del propio modelo**,
    sin una lista de falladas ni reglas aparte.
2.  **Cuando entre `ts-fsrs`, el intervalo máximo irá topado por los días que
    faltan hasta `fecha_examen`.** En v1 no hay intervalos que topar: los tres
    cubos ordenan, no programan fechas. Sin esto, una pregunta acertada dos veces se programa para
    febrero y no la vuelves a ver antes del examen. Contrapartida honesta: **la
    app pierde sentido el 21 de enero.** Para este caso está bien, pero no es una
    herramienta «para siempre».
3.  **Mapeo binario:** fallo → *Again*, acierto → *Good*. Nada más en v1. Un
    umbral basado en el tiempo de respuesta sería un número que no puedes
    calibrar con los datos que vas a tener.

### Qué alimenta la planificación y qué no

`recalcularEstado(pregunta_id)` recorre los eventos de esa pregunta en orden y
**descarta**:

*   los eventos anulados por un `anulacion` posterior;
*   **todos los de tipo `simulacro`**, siempre;
*   todas las respuestas de un día lógico **salvo la primera** de ese día.

Lo que queda se aplica en orden a la función de programación. Tres consecuencias
que resuelven tres problemas distintos con el mismo mecanismo:

*   **Machacar un tema es gratis.** Las cuarenta repeticiones de esta noche se
    guardan como refuerzo y no mueven fechas. Sin modos y sin interruptores.
*   **El simulacro no envenena nada.** Cuarenta respuestas de golpe a preguntas
    que no habías tocado hoy inflarían los intervalos sin aprendizaje
    proporcional, y la regla del día no cubre ese caso.
*   **La cuarentena revierte de verdad.** Reportar una pregunta escribe un
    `anulacion` del último `respuesta` y un `cuarentena`, y recalcula. No hace
    falta una operación inversa del planificador: se vuelve a calcular desde
    cero sin el evento malo.

### Sincronización: unión de conjuntos, no fusión

Dos endpoints y una tabla. Funciona **solo porque el registro es de solo-añadir
y los identificadores se generan en el cliente**; con eso, sincronizar es unir
dos conjuntos de eventos, y eso es idempotente, sin versiones y sin conflictos.

| Endpoint | Qué hace |
|---|---|
| `POST /api/eventos` | Recibe una lista de eventos. `INSERT OR IGNORE` por `id`. Reenviar lo mismo no hace daño |
| `GET /api/eventos?desde=<ts>` | Devuelve los eventos del servidor desde ese instante |

Las preguntas y el catálogo viajan por el mismo camino, con el mismo criterio de
identidad.

Cuándo ocurre: al abrir la app y al terminar una sesión. **Si falla, se encola y
no pasa nada**: la app sigue funcionando con su réplica, y el usuario no ve un
error que no puede arreglar desde el metro.

Lo que este diseño **no** hace, y es deliberado: resolver conflictos de edición.
No hay edición concurrente del mismo dato, porque los eventos solo se añaden.

### Calificación del simulacro

| `tipo` | Fórmula |
|---|---|
| `fraccion_errores` | `(aciertos − fallos / divisor) / total × 10` |
| `sin_penalizacion` | `aciertos / total × 10` |
| `otra` | No se calcula. Se guarda la `descripcion` y se muestran los recuentos |

**Los blancos nunca puntúan ni penalizan**, y se cuentan y se muestran aparte de
los fallos. Esa separación es la mitad del valor del simulacro: te dice si tu
problema es que no sabes o que no te arriesgas.

### El importador, y un detalle que los fixtures dejan claro

El parseo tiene tres pasos, y **el tercero es el que atrapa la basura de
verdad**:

1.  **Limpieza previa.** Quitar las vallas ```` ```json ```` y el texto de
    cortesía de alrededor. Es el fallo número uno al pegar la salida de un modelo.
2.  **JSON válido.** Si no lo es, no se importa nada y se muestra el error tal
    cual. **No hay parser tolerante**: volver a pedírselo al modelo cuesta
    segundos, un parser heurístico cuesta horas y falla en silencio.
3.  **Validación semántica**, pregunta a pregunta, contra las reglas de
    `docs/formato-importacion.md`.

**El detalle que cambia el diseño del validador.** En
`ejemplos/sample-errores.json`, el defecto número 10 es que `declaradas` dice 9
cuando hay 10 preguntas: el fichero entero se rechaza por descuadre. Si el
validador parara ahí, arreglarías el descuadre, reimportarías, y descubrirías el
siguiente defecto; nueve veces seguidas. **Así que la validación se ejecuta
entera siempre, y la previsualización enseña todos los motivos a la vez**,
aunque el veredicto global ya esté decidido desde el primer paso.

Matiz sobre ese mismo fixture: el defecto 9 —contexto ausente— **no es un
rechazo**. La pregunta entra marcada con `revisar = true` y queda fuera de las
sesiones hasta que la apruebas. Es la diferencia entre «esto no se puede
importar» y «esto no se puede responder todavía».

**La importación es atómica**: una transacción, entran todas o no entra ninguna.
Sin esto puedes importar 40 de 60 y creer que están las 60.

**La creación de asignatura y tema viene en la cabecera del JSON**, y un `id`
desconocido crea la entidad, siempre **confirmado explícitamente en la
previsualización**: *«se va a crear la asignatura `psicologia-social` y el tema
`t04-actitudes»*. Si el `id` existe, se reutiliza y el `nombre` del fichero se
ignora. El antídoto contra la deriva de identificadores no es teclear bien: es
que **la app exporta el catálogo en texto para pegarlo en el prompt**, de modo
que el modelo elige de una lista cerrada.

### Cobertura: la única vista que mira el programa, no el banco

```text
cobertura(asignatura_id) -> [{tema, vistas, total, acierto_ultima_pasada, dias_desde}]
```

Se calcula recorriendo `evento` y `pregunta`; no guarda estado propio y no toca
`estado_programacion`. A esta escala es una pasada sobre unos miles de filas, así
que no necesita caché ni índice adicional.

Dos reglas de cálculo que hay que respetar o la tabla miente:

*   **«Acierto en la última pasada» usa el último evento de cada pregunta**, no
    la media histórica. La media esconde justo lo que buscas: un tema que
    dominabas en octubre y se te ha caído.
*   **Los eventos de simulacro cuentan como vistas**, porque sí viste la
    pregunta, pero las de `reserva` no entran en el total del tema: nunca vas a
    poder «cubrirlas» desde una sesión normal, y si contaran, ningún tema
    llegaría al 100 %.

### La capa de datos: 6-8 funciones

Es el límite arquitectónico que hace barato todo lo anterior. Ningún componente
de interfaz toca IndexedDB ni importa la librería del planificador.

```text
catalogo()                          -> asignaturas y temas
importarLote(json)                  -> {previsualizacion} | {importado}
componerSesion(filtros)             -> sesion con su orden fijado
registrarEvento(evento)             -> persiste y recalcula lo que toque
reportarPregunta(pregunta_id, nota) -> cuarentena + anulación + recálculo
exportarTodo()                      -> el JSON completo
sincronizar()                       -> empuja y trae; si falla, encola
metricas()                          -> las dos cifras de la pantalla de inicio
cobertura(asignatura_id)            -> la tabla por tema
```

### El cliente, y lo que iOS no te da

PWA servida desde `https://pi-panel.tail7349c3.ts.net`, que ya tiene certificado
de Let's Encrypt válido y renovación automática. El origen seguro no es un
lujo: **sin él no hay *service worker*, ni instalación en la pantalla de inicio,
ni `crypto.subtle`**.

Construida con **Vite + Svelte**; Node vive **solo en el portátil** y a la Pi
sube `dist/`, que son ficheros estáticos. La Pi no ejecuta JavaScript nunca.

Por qué Svelte, dicho sin adornos: **en rendimiento real los candidatos daban
igual.** Las tres pantallas con estado son una lista de opciones, un cronómetro
y una tabla de motivos, sobre un banco que ya vive en IndexedDB; la diferencia
entre frameworks ahí son milisegundos imperceptibles y decenas de kilobytes
frente a los 2-4 MB del propio banco. Lo que decidió fue que el autor empieza de
cero con los tres, y Svelte es el que menos código exige para esas pantallas:
el estado se escribe como variables normales, sin hooks ni reglas de
re-renderizado. Contrapartida real: es el que menos ejemplos sueltos tiene por
ahí cuando busques un problema concreto.

Restricciones reales de Safari en iPhone, todas con consecuencia de diseño:

*   **Nada en segundo plano.** Todo ocurre al abrir la app o al responder. Por eso
    la sincronización es al abrir y al cerrar sesión, y no «cada cinco minutos».
*   **Desalojo de almacenamiento.** WebKit purga tras 7 días de inactividad; las
    apps de la pantalla de inicio quedarían exentas, *lo cual hay que verificar
    en el Safari de finales de 2026*, y `navigator.storage.persist()`
    históricamente no funciona. **Conclusión no opcional: el almacenamiento local
    no puede ser la única copia del historial.** De ahí la Pi.
*   **Sin botón Atrás** en modo instalado: la navegación tiene que ser explícita.
*   `100dvh`, no `100vh`, y respetar las zonas seguras.
*   **Zoom automático al enfocar un campo con fuente menor de 16 px.** Afecta al
    cuadro de texto del motivo de cuarentena y al de importar.
*   La usabilidad real en móvil son 1-2 horas de trabajo, y **es exactamente lo
    que te hizo rechazar Anki. Si se recorta, se repite el error que trajo aquí.**

--------------------------------------------------------------------------------

## Alternatives Considered

Cada entrada dice **por qué se rechazó**, no solo que se rechazó. Una alternativa
sin motivo técnico vuelve sola dentro de tres semanas.

Las marcadas *Rejected by author* son decisiones del autor, no conclusiones
técnicas; se distinguen a propósito, porque se revisan con criterios distintos.

### Alternativa A: Anki + AnkiMobile

*   **Pros**: Resuelto, probado por millones de personas, sincronización gratis
    con AnkiWeb, y un algoritmo de espaciado maduro. Cero código que escribir y
    cero mantenimiento. Estaría funcionando hoy.
*   **Contras**: Interfaz que no invita a abrirla a diario; montar tipo test es
    incómodo y el resultado es feo; AnkiMobile cuesta ~25 € en iPhone.
*   **Rejected by author**: El criterio de éxito declarado del proyecto es que
    abras la aplicación. **Dos argumentos que circulaban en su contra son falsos
    y no sostienen el rechazo**: Anki sí puede hacer tipo test con plantillas y
    complementos, y AnkiWeb es gratis, así que «multidispositivo» nunca fue un
    punto a favor de construir algo propio. El rechazo se sostiene solo sobre
    ergonomía, y eso es suficiente, pero conviene que esté dicho con precisión
    para que nadie lo reabra apoyándose en lo falso.
*   **Honestidad sobre el coste**: ésta es la alternativa que gana en cualquier
    análisis que no incluya «me apetece abrirla». Que ese factor sea decisivo es
    legítimo; que no esté escrito, no.

### Alternativa B: Escribir una fórmula de espaciado propia

*   **Pros**: Ninguna dependencia, control total, y entenderías cada línea.
*   **Contras**: El espaciado es un problema con décadas de investigación
    detrás. Una fórmula casera es indistinguible de una buena **hasta que falla**,
    y cuando falla no te enteras: simplemente estudias peor.
*   **Rejected by author**: «Si la fórmula de Anki funciona de verdad habrá que
    usarla, yo no soy nadie para crear una nueva fórmula.» Se reutiliza
    `ts-fsrs` (MIT), con la versión fijada y anotando en los datos qué parámetros
    se usaron.

### Alternativa C: Optimizar los pesos del planificador

*   **Pros**: FSRS trae un optimizador que ajusta los parámetros a tu historial.
*   **Contras**: Necesita **miles de repasos** para mejorar sobre los valores por
    defecto. Con siete semanas y un banco de ~1.800 preguntas no vas a llegar, y
    optimizar con pocos datos es peor que no optimizar.
*   **Rejected**: Técnico. Los valores por defecto son la decisión correcta aquí.

### Alternativa D: Un banco de preguntas falladas como entidad aparte

*   **Pros**: Obvio de entender y de implementar. «Lo que fallé está en esta
    lista.»
*   **Contras**: Es una lista que **solo crece y de la que nada sale**. Te
    seguiría preguntando en enero algo que dominas desde octubre, que es
    exactamente el tiempo que no tienes.
*   **Rejected**: Técnico. Con el orden dentro de la selección, la prioridad de
    lo fallado **sale del propio modelo**: una pregunta fallada tiene peor
    probabilidad de recuerdo y sube sola, y baja sola cuando la aciertas. Cero
    reglas, cero mantenimiento.

### Alternativa E: Contadores de desatención por tema

*   **Pros**: Intenta conciliar el rigor del espaciado con tu libertad de elegir
    tema, avisándote de lo que estás dejando de lado.
*   **Contras**: Reparte la culpa en vez de resolver el problema: o los ignoras,
    o te sientes mal cada vez que abres la app. Y **no arregla el daño técnico**,
    porque machacar un tema cuarenta veces en una noche sigue metiendo cuarenta
    repasos del mismo día que inflan los intervalos.
*   **Rejected**: Técnico. Sustituidos por la regla de «solo la primera respuesta
    de cada día alimenta la planificación», que resuelve las dos mitades del
    problema con cero interfaz.
*   **Dónde podrían volver por la puerta de atrás**: la pantalla *Repaso de hoy*.
    Por eso el CUJ 7 prohíbe explícitamente que insista, cuente días sin usarla o
    muestre pendientes en rojo.

### Alternativa F: Importar CSV

*   **Pros**: Simple de mirar, abrible en una hoja de cálculo.
*   **Contras**: Los enunciados llevan comas, comillas y saltos de línea. El
    problema no es parsear CSV: es que **el modelo lo genere bien escapado**, y
    no lo hace de forma fiable.
*   **Rejected**: Técnico.

### Alternativa G: Importar Markdown

*   **Pros**: Legible para una persona, y es lo que un modelo escribe por
    defecto.
*   **Contras**: Legible para ti, **ambiguo para la máquina**. Exige un parser
    real y aun así hay que interpretar listas y énfasis. Esfuerzo alto, beneficio
    nulo frente a JSON.
*   **Rejected**: Técnico.

### Alternativa H: Un parser tolerante de texto libre

*   **Pros**: Aceptaría lo que el modelo escupa, sin pelearse con el formato.
*   **Contras**: Es **el riesgo número uno de que «un día» se convierta en
    tres**. El formato irregular no es inevitable: es consecuencia de pedirlo en
    prosa. Pedir JSON con esquema fijo y rechazar lo que no valide cuesta
    segundos de reintento; un parser heurístico cuesta horas **y falla en
    silencio**, que es lo peor que puede hacer un importador de preguntas.
*   **Rejected**: Técnico. Si no es JSON válido, no se importa nada y se muestra
    el error.

### Alternativa I: Detectar duplicados por similitud semántica

*   **Pros**: Cazaría reformulaciones de la misma pregunta, que un hash no ve.
*   **Contras**: Embeddings, un umbral que calibrar y falsos positivos que
    borrarían preguntas buenas, todo para un problema que a esta escala apenas
    existe.
*   **Rejected para v1**: Técnico. Hash del enunciado normalizado y, como mucho,
    distancia de edición sobre los primeros 120 caracteres.

### Alternativa J: PaaS o serverless gestionado

*   **Pros**: Cero mantenimiento de máquina, TLS incluido, desplegar es un push.
*   **Contras**: Arranque en frío de 1-3 segundos en los planes gratuitos, y
    bases de datos que se suspenden por inactividad. **Esperar tres segundos a la
    primera pregunta es justo el síntoma que te hizo rechazar Anki.**
*   **Rejected**: Técnico. Y con la réplica completa en el móvil, el servidor
    hace tan poco que pagar por alojarlo no compra nada.

### Alternativa K: La Raspberry Pi en el camino crítico de cada pregunta

*   **Pros**: Una sola copia de los datos, sin lógica de réplica ni de
    sincronización. Mucho más simple de escribir.
*   **Contras**: Dependerías de la VPN para estudiar fuera de casa: batería,
    túneles que despertar, y degradación a relés cuando el NAT no cruza. Sin
    cobertura **no habría app**, y abrirla en el metro no te daría preguntas. Lo
    contrario de «fluido en el móvil». Además, la microSD es el fallo más
    probable antes de enero: si es la única fuente de verdad, su muerte es la
    tuya.
*   **Rejected**: Técnico. La Pi se conserva como copia duradera y buzón de
    sincronización, que da el mismo valor sin el riesgo.

### Alternativa L: Exportación manual como único mecanismo de sincronización

*   **Pros**: Cero servidor, cero endpoints, cero código de red.
*   **Contras**: **Se abandona en la primera semana**, y entonces el móvil y el
    portátil divergen sin que te enteres hasta que intentas recuperar algo.
*   **Rejected**: Técnico. Se mantiene como salida de emergencia, nunca como
    mecanismo.

### Alternativa M: Docker en la Pi

*   **Pros**: Despliegue reproducible, aislamiento.
*   **Contras**: Una capa de ceremonia sobre 1 GB de RAM sin beneficio a esta
    escala. El servidor es un proceso de Python de la stdlib y un fichero.
*   **Rejected**: Técnico.

### Alternativa N: Generar preguntas al vuelo durante la sesión

*   **Pros**: Banco infinito, nunca te repetirías.
*   **Contras**: Dos problemas que no tienen arreglo. Mueve el control de calidad
    **al momento más caro**, cuando estás estudiando y no vas a parar a revisar.
    Y rompe el espaciado de raíz: **no hay ítem estable que programar**, así que
    el historial deja de significar nada.
*   **Rejected**: Técnico. Es la alternativa que parece más moderna y es la que
    más daño haría al objetivo.

### Alternativa O: Cliente sin paso de build (ES modules a pelo)

*Descartada en esta sesión de redacción.*

*   **Pros**: Cero dependencias que mantener durante siete semanas, y cero
    fricción entre guardar un fichero y verlo en el iPhone. Desplegar es copiar.
*   **Contras**: La pantalla de sesión, el cronómetro reanudable del simulacro y
    la previsualización de importación son estado que habría que sincronizar con
    el DOM a mano. Y meter `ts-fsrs` después exigiría vendorizarlo o cargarlo de
    un CDN, porque es un paquete npm.
*   **Rejected by author**: Prefirió pagar el paso de build a cambio de que esas
    tres pantallas no se escriban a mano. Son precisamente las pantallas que
    deciden si la app se usa.

### Alternativa P: Sin build, con librería de interfaz desde un CDN

*Descartada en esta sesión de redacción.*

*   **Pros**: Despliegue por copia y sin escribir DOM a mano. Lo mejor de las dos.
*   **Contras**: Introduce **una dependencia de red en el arranque**. Si el
    *service worker* no la cachea —y el *service worker* está aplazado—, la app
    no arranca sin cobertura, que es exactamente el caso de uso que justifica
    toda la réplica completa.
*   **Rejected**: Técnico. Es la opción que parece gratis y mete un fallo en el
    único escenario que el diseño entero intenta proteger.

### Alternativa Q: React o Preact en vez de Svelte

*Descartada en esta sesión de redacción.*

*   **Pros**: Ecosistema enorme y, sobre todo, **muchísimos más ejemplos sueltos
    cuando te atasques** con un problema concreto.
*   **Contras**: Más runtime que cargar, y hooks y reglas de re-renderizado que
    aprender para unas pantallas que no los necesitan.
*   **Rejected by author**: El autor empieza de cero con los tres, así que la
    familiaridad previa —que habría sido el argumento decisivo a favor de
    React— no existe. **El rendimiento no decidió nada**: a esta escala los tres
    son imperceptibles, y escribirlo así evita que la decisión se reabra con un
    *benchmark*, que sería la discusión equivocada.

### Alternativa R: Python en el servidor con `py-fsrs`, o reinstalar la Pi a 64 bits

*El documento de concepto la dejaba como disyuntiva abierta. No lo es.*

*   **Planteamiento original**: la Pi es `armv7`, no tiene Node, y compilar
    `better-sqlite3` con node-gyp en 1 GB de RAM es lento y propenso a fallar.
    Luego: o se calcula el espaciado en Python con `py-fsrs`, o se rehace la
    tarjeta con Raspberry Pi OS de 64 bits.
*   **Por qué la disyuntiva se disuelve**: la réplica del móvil responde y
    registra **sin red**. Si el orden lo calculara la Pi, cada pregunta
    necesitaría el tailnet, que es justo lo que se descartó en la alternativa K.
    Luego el planificador **calcula en el navegador por construcción**, `ts-fsrs`
    se ejecuta en Safari y la Pi no lo carga nunca.
*   **Resultado**: desaparecen del diseño `py-fsrs`, `better-sqlite3`, `node-gyp`
    y la reinstalación a 64 bits. Al servidor le quedan dos endpoints y una
    tabla, que el `sqlite3` de la stdlib de Python 3.13 ya instalado cubre de
    sobra. **No se eligió Python por preferencia: es lo único que quedaba por
    hacer en ese lado, y ya estaba ahí.**

--------------------------------------------------------------------------------

## Non-Functional Requirements

Solo lo que es un riesgo real en este proyecto. El resto se omite a propósito.

**Seguridad y privacidad.** Un usuario, sin autenticación, sin datos de
terceros. La app vive dentro del tailnet, que es el único control de acceso y es
suficiente para lo que guarda: preguntas de examen y tus respuestas. El origen
`https://pi-panel.tail7349c3.ts.net` ya tiene certificado de Let's Encrypt con
renovación automática. **El certificado caduca el 21-02-2027**: Tailscale lo
renueva solo mientras el nodo esté conectado, así que no hay acción, pero
conviene saber la fecha porque cae justo después de los exámenes.

**Rendimiento.** No es un requisito, es un no-problema, y escribirlo evita que
alguien optimice lo que no hace falta: 2.000 preguntas son 2-4 MB de texto, el
estado del planificador ~200 KB, el historial a final de curso 4-6 MB, y el pico
de carga es menos de una petición por segundo. **Ninguna decisión de este
documento debe justificarse por rendimiento.** La única latencia que importa es
la de responder una pregunta, y por diseño es local y no toca la red.

**Pérdida de datos.** Es el único riesgo no funcional serio. Tres copias
escalonadas: la réplica del móvil, la Pi, y la exportación manual a JSON. La
tercera condición —un volcado nocturno fuera de la Pi— sigue pendiente (ver
*Open Questions*). **Una copia que nunca se ha restaurado no es una copia**: hay
que restaurar una en el PC y comprobar que las respuestas están, antes de
confiar en ella.

**Despliegue y vuelta atrás.** Desplegar es copiar `dist/` y reiniciar un
proceso. Volver atrás es copiar el `dist/` anterior. El esquema de la base solo
crece: las migraciones añaden columnas con valor por defecto, nunca las quitan,
porque el registro de eventos tiene que seguir siendo legible por cualquier
versión.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Una sola lista con todo lo que hay que tocar. Cada fichero dice **qué cambia y
por qué**. Sin código de implementación: firmas, esquemas y pseudocódigo.

### Estructura

```text
uned-tests/
├── cliente/                 Vite + Svelte. Se construye en el portátil
│   ├── src/
│   │   ├── datos/           LA CAPA DE DATOS. Lo único que toca IndexedDB
│   │   ├── dominio/         Reglas puras, sin interfaz y sin almacenamiento
│   │   ├── pantallas/       Componentes Svelte
│   │   └── app.svelte
│   └── vite.config.js
├── servidor/                Python stdlib. Se copia a la Pi
├── docs/
└── ejemplos/                Ya existen. No se tocan
```

El límite que importa está entre `dominio/` y todo lo demás: **`dominio/` no
importa nada de `datos/` ni de `pantallas/`**, y es donde vive todo lo que hay
que poder probar sin navegador.

### Ficheros a crear

#### 1. `cliente/src/dominio/dia-logico.js` (Crear)

*   **Tipo**: Módulo puro, sin dependencias.
*   **Qué hace**: `diaLogico(instanteUtc) -> "AAAA-MM-DD"`. Convierte a
    `Europe/Madrid` y resta el corte de las 04:00.
*   **Por qué primero**: de esto depende la regla de la primera respuesta del
    día, que es la que resuelve la contradicción central del proyecto. Si está
    mal, todo lo demás está mal y **no da ningún síntoma**.
*   **Casos que debe cubrir**: 03:59 y 04:01 del mismo día; el cambio de hora de
    marzo y el de octubre; un cliente con el reloj en otra zona horaria.

#### 2. `cliente/src/dominio/esquema-importacion.js` (Crear)

*   **Tipo**: Validador, puro.
*   **Qué hace**: `validarLote(texto) -> {cabecera, aceptadas, rechazadas[], avisos[], duplicadas[], crear: {asignatura?, tema?}}`.
*   **Tres pasos**, en orden: limpieza de vallas y texto de cortesía → `JSON.parse`
    → validación semántica.
*   **Regla que lo distingue de un validador normal**: **no para en el primer
    error**. Aunque `declaradas` no cuadre y el veredicto global ya sea «rechazar
    el fichero», recorre todas las preguntas y devuelve todos los motivos. Sin
    esto, arreglas un defecto, reimportas y descubres el siguiente, una y otra
    vez.
*   **Distingue rechazo de aviso**: contexto ausente es `revisar = true` y la
    pregunta **entra**; Markdown o LaTeX detectados son aviso y entra tal cual.
*   **Normalizaciones que avisan pero no rechazan**: quitar prefijos `a)`, `b.`,
    `c -` del texto de las opciones; traducir `"correcta": "b"` a índice; marcar
    `bloquear_orden` al detectar «todas / ninguna de las anteriores».
*   **Referencia normativa**: `docs/formato-importacion.md`. Si los dos divergen,
    manda el documento.

#### 3. `cliente/src/dominio/hash-enunciado.js` (Crear)

*   **Tipo**: Módulo puro.
*   **Qué hace**: normaliza —minúsculas, espacios colapsados, sin acentos, sin
    puntuación final, sin numeración inicial tipo `12.`— y devuelve un hash.
*   **Por qué solo el enunciado**: incluir las opciones haría que reformular una
    opción creara una pregunta «nueva» y te hiciera perder su historial.

#### 4. `cliente/src/dominio/orden.js` (Crear)

*   **Tipo**: Módulo puro. **El fichero más importante del proyecto.**
*   **Firma**: `ordenarSeleccion(preguntas, estados, ahora) -> preguntas[]`.
*   **v1**: heurística de tres cubos —falladas → nunca vistas → vistas hace más
    tiempo—, aleatorio dentro de cada cubo. ~15 líneas.
*   **Después**: `ts-fsrs`, ordenando por probabilidad de recuerdo ascendente y
    desempatando por número de fallos.
*   **Invariante que ningún otro fichero puede romper**: **nada fuera de aquí
    importa la librería del planificador.** Es lo que convierte el cambio de
    algoritmo en editar una función.
*   **Siempre**: el vencimiento ordena, no filtra; se ordena el candidato entero
    y se cogen N.

#### 5. `cliente/src/dominio/programacion.js` (Crear)

*   **Tipo**: Módulo puro.
*   **Firma**: `recalcular(eventosDeUnaPregunta, asignatura, ahora) -> estado_programacion`.
*   **Qué descarta, en este orden**: eventos anulados por un `anulacion`
    posterior; **todos los de simulacro**; y todas las respuestas de un día
    lógico salvo la primera.
*   **Topa el intervalo** a los días que faltan hasta `asignatura.fecha_examen`.
*   **Mapeo**: fallo → *Again*, acierto → *Good*. Nada más.
*   **Propiedad que hay que mantener**: es una función del historial, así que
    recalcular dos veces da lo mismo y **el estado entero se puede tirar y
    reconstruir**.

#### 6. `cliente/src/dominio/calificacion.js` (Crear)

*   **Tipo**: Módulo puro.
*   **Firma**: `calcularNota(recuento, reglaCalificacion) -> {nota|null, aciertos, fallos, blancos}`.
*   **Fórmulas**: `fraccion_errores` → `(aciertos − fallos/divisor) / total × 10`;
    `sin_penalizacion` → `aciertos / total × 10`; `otra` → `nota: null` y se
    muestran los recuentos.
*   **Los blancos nunca puntúan ni penalizan**, y salen siempre contados aparte.

#### 7. `cliente/src/dominio/barajar.js` (Crear)

*   **Tipo**: Módulo puro.
*   **Firma**: `barajar(lista, semilla) -> lista`. Determinista a partir de la
    semilla, **para poder reanudar una sesión con el mismo orden**.
*   **Respeta `bloquear_orden`**: devuelve la lista intacta.
*   **Nunca** devuelve índices: reordena objetos con `id` estable.

#### 7b. `cliente/src/dominio/cobertura.js` (Crear)

*   **Tipo**: Módulo puro.
*   **Firma**: `cobertura(preguntas, eventos, ahora) -> filas[]` con `tema`,
    `vistas`, `total`, `acierto_ultima_pasada` y `dias_desde`.
*   **Reglas que no se pueden relajar**: el acierto es **el del último evento de
    cada pregunta**, no la media; las preguntas de `reserva` **no cuentan en el
    total**, porque no se pueden cubrir desde una sesión normal; los eventos de
    simulacro **sí cuentan como vistas**.
*   **Lo que este módulo no debe devolver nunca**: un porcentaje único de
    cobertura. Sube mientras aprendes menos.

#### 8. `cliente/src/datos/db.js` (Crear)

*   **Tipo**: IndexedDB y migraciones.
*   **Almacenes**: `asignatura`, `tema`, `pregunta`, `evento`,
    `estado_programacion`, `sesion`, `meta`.
*   **Índices que hacen falta**: `pregunta` por `(asignatura_id, tema_id)`, por
    `hash_enunciado` y por `reserva`; `evento` por `pregunta_id` y por `ts_utc`.
*   **Migraciones que solo añaden**, nunca quitan: el registro de eventos tiene
    que poder leerlo cualquier versión.
*   `meta` guarda la marca de la última sincronización y la de la última
    exportación correcta.

#### 9. `cliente/src/datos/api.js` (Crear)

*   **Tipo**: La capa de datos. **Única puerta entre interfaz y almacenamiento.**
*   **Funciones**:

```text
catalogo()                          -> {asignaturas, temas}
catalogoComoTexto()                 -> el bloque para pegar en el prompt
importarLote(texto, {confirmar})    -> previsualización, o importación atómica
componerSesion(filtros)             -> {sesion, preguntas} con el orden fijado
registrarEvento(evento)             -> persiste y recalcula lo que toque
reportarPregunta(pregunta_id, nota) -> cuarentena + anulación + recálculo
exportarTodo()                      -> el JSON completo, con historial
sincronizar()                       -> empuja y trae; si falla, encola
metricas()                          -> las dos cifras de la pantalla de inicio
cobertura(asignatura_id)            -> la tabla por tema
```

*   **Regla**: ningún componente de `pantallas/` importa `db.js` ni `orden.js`.
    Si alguno lo necesita, es que falta una función aquí.
*   `importarLote` **en una sola transacción**: entran todas o no entra ninguna.

#### 10. `cliente/src/datos/sincronizacion.js` (Crear)

*   **Tipo**: Cliente HTTP y cola.
*   **Qué hace**: empuja los eventos locales que el servidor no tiene y trae los
    que faltan. `POST /api/eventos` y `GET /api/eventos?desde=`.
*   **Idempotente por `id`**: reenviar lo mismo no hace daño, así que la cola
    puede reintentar sin llevar la cuenta de qué llegó.
*   **Si falla, se encola y la app sigue.** **No se muestra un error que el
    usuario no puede arreglar desde el metro**; la pantalla de inicio enseña
    cuándo fue la última sincronización correcta y con eso basta.
*   **Cuándo**: al abrir la app y al terminar una sesión. Nunca en mitad de una.

#### 11-18. `cliente/src/pantallas/*.svelte` (Crear)

| Fichero | Qué resuelve | CUJ |
|---|---|---|
| `Inicio.svelte` | Las dos cifras, **la tabla de cobertura por tema**, el botón *Repaso de hoy*, y la fecha de la última copia | 5, 7, 8 |
| `Importar.svelte` | Pegar → previsualizar → confirmar. **La previsualización es la pantalla**, no un paso menor | 1 |
| `TestAMedida.svelte` | Asignatura, temas, número. Avisa **antes de empezar** si pides más de las que hay. Se llega también desde una fila de la cobertura | 2, 8 |
| `Sesion.svelte` | Pregunta, opciones barajadas, corrección al momento con justificación, botón de reportar | 2, 3, 4, 7 |
| `Simulacro.svelte` | Cronómetro, sin corrección, blancos permitidos, reanudable | 6 |
| `Resultado.svelte` | Nota, con aciertos, fallos y blancos separados | 6 |
| `Reportadas.svelte` | Lista de cuarentena con su motivo, y reactivar | 4 |
| `Datos.svelte` | Exportar, importar copia, y ver la fecha de la última correcta | 5 |

*   **Reglas de interfaz que no son opcionales**, porque son las que te hicieron
    rechazar Anki: objetivos de toque en la mitad inferior; fuente de 16 px o más
    en todo campo de texto, o iOS hace zoom al enfocar; `100dvh` y zonas seguras;
    navegación explícita, porque en modo instalado **no hay botón Atrás**.
*   **Cada respuesta se persiste al marcarla**, nunca al terminar la sesión.

#### 19. `cliente/src/app.svelte` y `cliente/index.html` (Crear)

*   Enrutado y contenedor. Manifiesto de PWA con iconos y `display: standalone`.

#### 20. `cliente/vite.config.js`, `cliente/package.json` (Crear)

*   **Solo para el portátil.** Salida estática a `dist/`, sin rutas absolutas,
    para poder servirla desde cualquier origen.
*   Dependencias de v1: Svelte y Vite. **`ts-fsrs` todavía no**: entra cuando se
    sustituya `orden.js`, con la versión fijada.

#### 21. `servidor/servidor.py` (Crear)

*   **Tipo**: Un proceso Python 3.13 de la stdlib. **Sin dependencias
    externas**, que es la razón de que funcione en esa Pi sin instalar nada.
*   **Qué hace**:
    *   sirve `dist/` como estáticos;
    *   `POST /api/eventos` → `INSERT OR IGNORE` por `id`, devuelve cuántos
        entraron;
    *   `GET /api/eventos?desde=<ts>` → los eventos desde ese instante.
*   **Lo que no hace, y es deliberado**: no valida preguntas, no calcula
    programación, no resuelve conflictos. **No hay conflictos que resolver**,
    porque los eventos solo se añaden y los identificadores se generan en el
    cliente.

#### 22. `servidor/esquema.sql` (Crear)

*   Tablas espejo de los almacenes del cliente. `evento.id` como clave primaria,
    que es lo que hace la sincronización idempotente.
*   **Solo se añade, nunca se actualiza ni se borra una fila de `evento`.**

#### 23. `servidor/copia.sh` (Crear)

*   Volcado de la base a un fichero con fecha, para el volcado nocturno fuera de
    la Pi.
*   **Pendiente de decidir a dónde** (ver *Open Questions*). El fichero se crea
    igual, porque la mitad del trabajo es tener el volcado.

### Ficheros existentes

| Fichero | Qué pasa |
|---|---|
| `README.md` | **Modificar** al final: añadir la estructura del código y cómo se despliega |
| `docs/formato-importacion.md` | **Sin cambios.** Es la especificación normativa del importador |
| `concepts_brief.md` | **Sin cambios.** Es el registro de la ideación, no documentación viva |
| `ejemplos/sample.json` | **Sin cambios.** Es el caso de aceptación del validador |
| `ejemplos/sample-errores.json` | **Sin cambios.** Es la prueba de que el validador rechaza |
| `.gitattributes` | **Sin cambios** |

### Verification Plan

**Pruebas unitarias** (`cliente/src/dominio/*.test.js`, con Vitest). Todo lo que
importa es puro a propósito, así que se prueba sin navegador:

*   `dia-logico`: 03:59 y 04:01; los dos cambios de hora; reloj en otra zona.
*   `programacion`: que la segunda respuesta del mismo día **no mueve la fecha**;
    que un evento de simulacro **no cambia nada**; que un `anulacion` deja el
    estado exactamente como estaba antes del evento anulado; que el intervalo
    nunca pasa de `fecha_examen`.
*   `calificacion`: las tres reglas, y que los blancos ni puntúan ni penalizan.
*   `barajar`: misma semilla, mismo orden; `bloquear_orden` deja la lista
    intacta; la correcta se sigue identificando bien después de barajar.
*   `hash-enunciado`: que dos redacciones del mismo enunciado con distinta
    puntuación o numeración colisionan a propósito.
*   `cobertura`: que el acierto usa el último evento y no la media; que las
    preguntas de `reserva` no entran en el total; que un tema sin ninguna
    pregunta respondida sale con `vistas = 0` y no con un error.

**Pruebas contra los fixtures**, que es lo que convierte el CUJ 1 en
comprobable:

*   `ejemplos/sample.json` **entra entero**: 12 preguntas, con los casos límite
    legales —2 opciones, 6 opciones, orden bloqueado, reserva— aceptados.
*   `ejemplos/sample-errores.json` **se rechaza entero**, y la previsualización
    enumera **los diez motivos a la vez**, no solo el descuadre de `declaradas`.
*   La pregunta de contexto ausente entra con `revisar = true` **si se corrige el
    descuadre**, y queda fuera de las sesiones hasta aprobarla.

**Comprobaciones manuales, en el iPhone, no en el simulador del portátil.** Son
las que de verdad deciden si la app se usa:

1.  Instalar en la pantalla de inicio y abrir **sin cobertura**: la sesión
    arranca y se puede responder.
2.  Responder una sesión **con una sola mano**.
3.  Enfocar el campo de motivo de cuarentena: **no debe hacer zoom**.
4.  Matar la app a mitad de un simulacro y volver: sigue donde estaba, con el
    mismo orden de preguntas y de opciones.
5.  Fallar una pregunta a propósito y comprobar que en la siguiente sesión del
    mismo tema sale entre las primeras.
6.  Reportar una pregunta y comprobar que **el repaso que la acompañaba se
    revirtió**, no solo que la pregunta desapareció.
7.  Exportar, **restaurar en el PC**, y comprobar que las respuestas están. Una
    copia sin restaurar no cuenta.

**Orden sugerido de construcción**, pensado para abortar barato si el proyecto
no se sostiene:

1.  **Antes de escribir código: generar 40 preguntas reales de una asignatura y
    revisarlas a mano.** Si más de una de cada diez está mal, el plan entero no
    sirve, y es mejor saberlo el día 1 que el día 10. Es la hora mejor invertida
    del proyecto y **no es tiempo perdido aunque abortes**, porque revisar
    preguntas sobre tus apuntes ya es estudiar.
2.  `dominio/` entero, con sus pruebas. Sin interfaz.
3.  Importar los fixtures y luego 20 preguntas reales.
4.  `Sesion.svelte` y responder **desde el iPhone**. Si esto funciona, lo demás
    es acabado.
5.  Servidor y sincronización.
6.  Tabla de cobertura. Va antes del simulacro porque es la que te dice **en qué
    gastar las semanas que quedan**, y eso tiene valor desde la primera semana.
7.  Simulacro, que es la mayor adición de alcance del documento.

--------------------------------------------------------------------------------

*Drafted with EGM*
