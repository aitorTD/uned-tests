# App de tests UNED

* **Autor:** Aitor
* **Fecha:** 2026-11-23
* **Estado:** borrador de concepto, con dos decisiones sin cerrar
* **Fecha límite real:** exámenes de enero de 2027 (≈7 semanas desde hoy)

---

## Overview

Una aplicación web propia para practicar tests tipo UNED, pensada para usarse
en el móvil. Tú eliges asignatura, temas y cuántas preguntas quieres. Las
preguntas las genera un modelo de lenguaje a partir de tus apuntes y de
exámenes de años anteriores, y entran en bloque. Dentro de la selección que
pides, el orden en que salen lo decide un planificador de repetición espaciada
con estado por pregunta, de modo que lo que fallaste sube de prioridad solo,
sin reglas aparte.

Usuario: uno, tú. Sin equipo, sin otros consumidores, sin autenticación.

El motivo de no usar Anki, dicho con precisión: su interfaz no invita a abrirla
a diario, montar tipo test en ella es incómodo y el resultado es feo, y en
iPhone AnkiMobile cuesta unos 25 €. **No es cierto que Anki no pueda hacer
tipo test** — se puede con plantillas y complementos. Queda escrito para que
ninguna decisión posterior se apoye en esa falsedad.

---

## Analysis

### Lo que las siete lentes dicen igual

**1. El riesgo dominante no es técnico: es la calidad de las preguntas.** Con
unas 1.800 preguntas y un 5 % defectuosas son ~90 hechos falsos que vas a
memorizar *con refuerzo espaciado*. Eso es peor que no estudiar. El botón de
cuarentena solo actúa después de que el error entró, y solo sobre los errores
que detectas; los que no detectas no tienen solución técnica.

> Recomendación unánime: revisar cada lote al importarlo, en bloques de 30-40,
> no «luego». Pedir al modelo **una línea de justificación por pregunta** y
> mostrarla al corregir: es a la vez el detector más barato de respuestas mal
> marcadas y lo que hace que repasar enseñe algo. Preferible **600-900
> preguntas revisadas que 2.000 sin revisar**. Revisar preguntas sobre tus
> apuntes *es* estudiar, así que ese tiempo no compite con el examen.

**2. Registro de respuestas en modo solo-añadir desde la primera versión, y
estado del planificador como dato derivado.** Una fila por respuesta: id,
pregunta, fecha UTC, opción elegida, acierto/fallo/blanco, milisegundos,
nota enviada, sesión, invalidado. Cuatro lentes lo marcan como lo único
irreversible si no se hace: sin él no puedes recalcular, ni revertir un fallo
causado por una pregunta mala, ni sincronizar después, ni medir si la app
funciona, ni calcular la penalización hacia atrás. Coste: una tabla más y unos
milisegundos al arrancar.

**3. El estado del planificador va en una entidad separada de la pregunta,
nunca dentro.** Reimportar o corregir el texto de una pregunta no debe tocar su
programación. Es el acoplamiento más caro del concepto.

**4. No construir un parser tolerante de texto libre.** El formato irregular
del modelo no es inevitable: es consecuencia de pedirlo en prosa. Pide JSON con
esquema fijo, valida, y si no es JSON válido no importes nada y enseña el
error. Arreglarlo en el chat del modelo cuesta segundos; un parser heurístico
cuesta horas y falla en silencio. Es el riesgo número uno de que «un día» se
convierta en tres.

### La contradicción central, y cómo se disuelve

Querías el rigor del espaciado y a la vez libertad para machacar esta noche el
tema que te dé la gana. El apaño que traíamos (contadores de desatención)
reparte el dolor en vez de resolverlo: o los ignoras, o te sientes culpable
cada vez que abres la app. Y no arregla el daño técnico, porque machacar un
tema 40 veces en una noche mete 40 repasos del mismo día que inflan los
intervalos sin que hayas aprendido en proporción.

**La resolución, en una regla y cero interfaz:** de cada pregunta, **solo la
primera respuesta de cada día alimenta la planificación**; las demás del mismo
día se guardan como refuerzo y no mueven fechas. Con eso puedes machacar lo que
quieras, siempre, sin modos y sin interruptores. Es además correcto desde el
punto de vista del aprendizaje: la repetición masiva del mismo día es refuerzo,
no espaciado. Es la propuesta más rentable de todo el análisis.

**La segunda pieza: la fecha del examen conduce la planificación.** El
intervalo máximo por defecto es de años; una pregunta acertada dos veces se
programaría para febrero y no la volverías a ver. Limitado a los días que
faltan hasta el examen de esa asignatura, ningún intervalo pasa de unas tres
semanas y desaparece la sensación de camisa de fuerza, que es de donde venía
buena parte de tu rechazo a Anki. Contrapartida honesta: **la app pierde
sentido el 21 de enero**. Para tu caso está bien, pero no es una herramienta
«para siempre».

### El planificador: lo que importa de verdad

Si entra un planificador de repetición espaciada, tres ajustes sin los cuales
**trabaja contra tu objetivo**:

1. **Intervalo máximo atado a la fecha del examen** (de ahí un campo
   `fecha_examen` por asignatura). Esto importa más que el mapeo de notas.
2. **El vencimiento es prioridad, no filtro.** Como pides «asignatura + temas +
   N preguntas», casi nunca habrá exactamente N vencidas. Ordena el conjunto
   candidato por probabilidad de recuerdo ascendente, desempatando por número
   de fallos, y coge N. Así **«las falladas se priorizan» sale del propio
   modelo**, sin reglas aparte.
3. **Mapeo binario:** fallo → *Again*, acierto → *Good*. Nada más en v1. Un
   test de una sola respuesta correcta encaja bien con el modelo, no lo estás
   forzando.

Sobre no inventar la fórmula tenías razón y las lentes la refuerzan: existe
`ts-fsrs` (MIT) y se usa tal cual, con la versión fijada y anotando en los
datos qué parámetros se usaron. **No optimices los pesos**: el optimizador
necesita miles de repasos para mejorar sobre los valores por defecto.

### Dónde vive el estado: el desacuerdo principal

Aquí **no hay problema de escala** y conviene saberlo antes de discutir: 2.000
preguntas son 2-4 MB de texto, el estado del planificador ~200 KB, el historial
a final de curso 4-6 MB, y el pico de carga menos de una petición por segundo.
Ninguna opción falla por rendimiento ni por coste. La decisión es operativa:
qué falla cuando estás en el metro, qué hay que mantener en diciembre, y qué
pasa si se pierden los datos.

Tres lentes recomiendan tres cosas distintas y está sin decidir (ver
*Preguntas abiertas*). Lo único en lo que **coinciden todas**: no poner la
Raspberry detrás de Tailscale en el camino crítico de responder una pregunta.
Depender de la VPN para estudiar fuera de casa significa batería, túneles que
hay que despertar, y degradación a relés cuando el NAT no cruza — lo contrario
de «fluido en el móvil». Y la microSD es el fallo más probable antes de enero:
si es la fuente de verdad, su muerte es la tuya.

El papel de la Pi en el que sí coinciden: **destino de copias de seguridad, no
fuente de verdad.** Media tarde de trabajo, añadible en diciembre.

### PWA en iPhone: lo que no te dan

- **Nada en segundo plano.** Todo ocurre al abrir o al responder.
- **Desalojo de almacenamiento.** WebKit purga almacenamiento tras 7 días de
  inactividad; las apps añadidas a la pantalla de inicio quedarían exentas
  (*por verificar en Safari de finales de 2026*), pero iOS puede purgar por
  espacio y `navigator.storage.persist()` históricamente no funciona en Safari.
  **Conclusión no opcional: el almacenamiento local no puede ser la única copia
  de tu historial.**
- Sin botón Atrás en modo instalado, zonas seguras, `100dvh` en vez de `100vh`,
  y **zoom automático al enfocar campos con fuente menor de 16 px**.
- La usabilidad real en móvil son 1-2 horas de trabajo y **es exactamente lo que
  te hizo rechazar Anki: si la recortas, repites el error que te trajo aquí.**

### Trampas concretas de la importación

Detectadas por regex en la importación, cada una de minutos de trabajo: letras
dentro del texto de la opción (`a) Madrid` → al barajar sale `c) a) Madrid`);
«todas / ninguna de las anteriores», típicas en la UNED, que **no se pueden
barajar** y necesitan una marca de bloqueo; contexto ausente («según el texto
anterior», «la figura»), imposibles de responder; número de opciones variable
(2 a 6, no cuatro huecos fijos); y recorte a mitad del modelo, que se evita
pidiendo un campo con el número declarado de preguntas e importando en una
transacción atómica — o entran todas o no entra ninguna.

**Barajar opciones es obligatorio** y tiene su propia trampa: nunca guardes
«índice de la correcta» y barajes el array; guarda un identificador estable por
opción y compara por identificador. El modelo tiende a poner la correcta en la
misma posición, así que sin barajar memorizarás la letra, no el contenido.

### La cuarentena tiene dos efectos, no uno

Cuando pulsas «esta respuesta está mal», acabas de registrar **un fallo que no
es tuyo, es del modelo**. Si no lo deshaces, cada pregunta mala envenena el
planificador. Hacen falta los dos efectos: marcar la pregunta y excluirla, **y
revertir la calificación** que acabas de aplicar. Esto afecta al esquema, así
que se decide ahora o implica migración después.

Además: un fallo en preguntas generadas por un modelo **casi nunca es aislado**,
suele afectar a todo el lote del mismo tema y el mismo prompt. Si registras el
motivo en una línea, la cuarentena deja de ser un parche y se convierte en la
entrada para regenerar el lote. Y hace falta **una pantalla para revisar las
reportadas**: sin ella el botón es un sumidero y perderás preguntas válidas sin
enterarte.

### Tus criterios de éxito, hoy, no son verificables

«Uso habitual» y «noto que recuerdo» no se pueden comprobar, y la app descrita
no mide ninguna de las dos cosas. Propuesta con umbral y ventana, calculable
con lo que ya se guarda:

- **Uso:** al menos 4 días con sesión por semana, durante 4 semanas seguidas,
  contando sesiones de 10 preguntas o más.
- **Recuerdo:** el acierto **la primera vez que una pregunta reaparece tras 7
  días o más** sube respecto a su valor de la primera semana.
- **Funcional:** importar un bloque de 50 preguntas y empezar una sesión lleva
  menos de X minutos sin tocar el texto a mano.

Y nada más: dos cifras en la pantalla de inicio. Un panel de estadísticas
completo se come el día de desarrollo que tienes.

### Reformulación que merece considerarse: medir cobertura del programa

El examen muestrea **el programa**, no tu banco de preguntas. A siete semanas,
el riesgo dominante no es un intervalo mal calibrado: es llegar a enero con un
tema que apenas has tocado porque el modelo generó pocas preguntas de él o
porque nunca lo eliges. La pantalla principal sería una tabla por tema con tres
columnas — vistas al menos una vez, acierto en la última pasada, días desde la
última vez — y el objetivo declarado «ningún tema en rojo el 15 de enero».
Contra: la cobertura se satura en tres semanas y premia el barniz, porque
«visto» no es «sabido»; por eso tienen que ser las tres columnas juntas, nunca
el porcentaje de cobertura solo.

### Glosario (fijar estas palabras y prohibirse sinónimos)

Se detectaron tres solapes reales: *test* / *sesión* / *repaso* nombran lo
mismo; *pool* / *selección* / *temas elegidos* también; y *fallada* significaba
tres cosas distintas, una de ellas «la pregunta está mal», que no es un fallo
tuyo.

| Término | Significado |
|---|---|
| **Asignatura** | Unidad superior. Tiene fecha de examen y regla de penalización |
| **Tema** | Etiqueta de **lista cerrada** por asignatura. Dos niveles de jerarquía, ni uno más |
| **Pregunta** | Enunciado + 2 a 6 opciones, exactamente una correcta |
| **Sesión** | Una tanda. Única palabra: se retiran *test* y *repaso* como entidades |
| **Sesión de repaso** | La elige el planificador. En pantalla: «Repaso de hoy» |
| **Sesión a medida** | Tú pones los filtros. En pantalla: «Test a medida» |
| **Selección** | El conjunto que cumple tus filtros. Sustituye a *pool*, que es jerga |
| **Vencida** | Toca repasarla hoy o antes |
| **Nueva** | Nunca respondida |
| **Fallo** | Respuesta incorrecta registrada |
| **Fallada** | Pregunta cuyo último intento fue un fallo |
| **Pospuesta** | Vencida pero excluida por tus filtros. Sustituye a *desatendido* |
| **Reportada / En cuarentena** | La acción / el estado, cuando la pregunta está mal |

---

## Goals vs. Non-Goals

### Alcance de v1 (en afirmativo y observable)

Cinco recorridos. Si los cinco funcionan, v1 está hecha.

1. **Importar un lote.** Pego el JSON de un lote generado por el modelo, elijo
   la asignatura y el tema de una lista cerrada, veo cuántas entran, cuántas se
   rechazan y por qué, y cuántas son duplicadas; confirmo y entran todas o
   ninguna.
2. **Hacer una sesión a medida desde el iPhone.** Elijo asignatura, temas y
   número; la app me dice qué va a hacer si pide más de las que tocan; respondo
   con una sola mano, veo la corrección al momento con la justificación de la
   respuesta, y cada respuesta se guarda en el instante en que la marco.
3. **Ver que lo fallado vuelve antes.** Fallo una a propósito y en la siguiente
   sesión del mismo tema aparece entre las primeras.
4. **Reportar una pregunta mala.** Pulso «esta respuesta está mal», escribo el
   motivo en una línea, la pregunta sale de circulación y **el repaso que acabo
   de registrar se revierte**. Puedo ver la lista de reportadas en una pantalla.
5. **Sacar mis datos.** Un botón exporta todo a JSON, y ese mismo JSON se puede
   volver a importar. Veo en pantalla la fecha de la última copia correcta.
6. **Hacer un simulacro.** Elijo asignatura, arranca un cronómetro con la
   duración real del examen, respondo sin ver si acierto, puedo dejar preguntas
   en blanco, y al terminar —o al agotarse el tiempo— veo la nota calculada con
   la fórmula de esa asignatura, con aciertos, fallos y blancos por separado.
   Las preguntas salen de la reserva del 15 % y el resultado no mueve la
   planificación.

Más dos requisitos transversales que no son recorridos pero son v1:

- Cada respuesta se guarda cruda en un registro de solo-añadir.
- Una sola capa de datos con 6-8 funciones; ningún componente de interfaz toca
  la base ni importa la librería del planificador.

### Fuera de alcance, definitivo

- Varias respuestas correctas por pregunta.
- Compartir preguntas con otras personas, cuentas, multiusuario.
- Notificaciones push. Un recordatorio en Calendario de iOS cuesta cero y
  funciona mejor.
- Optimizar los pesos del planificador.
- Generar preguntas al vuelo durante la sesión: mueve el control de calidad al
  momento más caro, cuando estás estudiando, y rompe el espaciado porque no hay
  ítem estable que programar.
- Renderizar Markdown o LaTeX en los enunciados. El texto es texto plano; el
  importador avisa, no rechaza.

### Aplazado

| Elemento | Por qué no en v1 | Disparador para retomarlo | Qué debe hacer v1 para no cerrar la puerta |
|---|---|---|---|
| ~~Penalización por fallo~~ | **Movida a v1 el 23-11-2026** (D14 revisada): sin nota real el simulacro no sirve | — | — |
| ~~Simulacro de examen~~ | **Movido a v1 el 23-11-2026** (D17), con D18 y D20 como condiciones | — | — |
| Sincronización entre dispositivos | Depende de la decisión de hosting | Cuando uses de verdad dos dispositivos | Identificadores generados en el cliente (UUID), nunca autoincrementales |
| Offline completo | Deseable, no requisito | — | No exigir red en cada pregunta: la sesión se carga entera al empezar |
| Variantes de preguntas muy falladas | Con 600 ítems acabarás memorizando la letra | Diciembre, sobre los 50 ítems más fallados | Que una pregunta pueda enlazar a un original y compartir estado |
| Copia automática a la Raspberry | Media tarde, y no bloquea nada | Cuando la exportación manual se te olvide dos veces | Que exportación e importación usen el mismo JSON con campo `version` |

---

## Alternatives Weighed

| Alternativa | Veredicto | Motivo |
|---|---|---|
| **Anki + AnkiMobile (25 €)** | Rechazada por el autor | La interfaz no invita a usarla a diario y montar tipo test es incómodo y feo. Corrección al concepto original: **AnkiWeb es gratis**, así que «multidispositivo» no era un argumento contra Anki; la objeción de 25 € era solo a la app de iPhone |
| **Escribir tu propia fórmula de espaciado** | Rechazada por el autor | «Si la fórmula de Anki funciona de verdad habrá que usarla, yo no soy nadie para crear una nueva fórmula». Se reutiliza `ts-fsrs` (MIT) |
| **Banco de preguntas falladas como entidad aparte** | Rechazada durante la ideación | Una lista que solo crece y de la que nada sale: te seguiría preguntando en enero algo que dominas desde octubre. Con el planificador, la prioridad de lo fallado sale del propio modelo |
| **Contadores de desatención por tema** | Rechazada durante la ideación | Reparten la culpa en vez de resolver el problema: o los ignoras o te amargan. Sustituidos por la regla de «primera respuesta del día» y, como mucho, un único número con precio en el tiempo |
| **Importar CSV** | Rechazada | Los enunciados llevan comas, comillas y saltos de línea. El problema no es parsear CSV, es que el modelo lo genere bien escapado |
| **Importar Markdown** | Rechazada | Legible para ti, ambiguo para la máquina. Exige un parser real y aun así hay que interpretar listas. Esfuerzo alto, beneficio nulo |
| **PaaS o serverless gestionado** | Rechazada | Arranque en frío de 1-3 s en planes gratuitos y bases que se suspenden por inactividad. Esperar 3 segundos a la primera pregunta es justo el síntoma que te hizo rechazar Anki |
| **Raspberry Pi en el camino crítico de cada pregunta** | Rechazada | Dependerías de la VPN para estudiar fuera de casa y sin cobertura no habría app. Se conserva la Pi como copia duradera y buzón de sincronización, que da el mismo valor sin el riesgo (D15) |
| **Exportación manual como único mecanismo de sincronización** | Rechazada | Se abandona en la primera semana y entonces el móvil y el portátil divergen sin que te enteres. Se mantiene como salida de emergencia, no como mecanismo |
| **Similitud semántica para detectar duplicados** | Rechazada para v1 | Hash del enunciado normalizado y, como mucho, distancia de edición sobre los primeros 120 caracteres |
| **Docker en la Pi** | Rechazada | Capa de ceremonia sobre 1 GB de RAM sin beneficio a esta escala |

---

## Key Decisions & Staging for Next Steps

### Decisiones con identificador citable

| ID | Decisión | Alternativa descartada | Motivo | Revertir | Estado |
|---|---|---|---|---|---|
| D1 | App propia | Anki + AnkiMobile | Ergonomía: el criterio de éxito es que la abras | Caro | Cerrada |
| D2 | Reutilizar `ts-fsrs`, versión fijada | Fórmula propia; SM-2 a mano | No inventar lo resuelto | Barato | Cerrada |
| D3 | El planificador ordena **dentro** de tu selección; no decide qué temas entran | Que el algoritmo mande en todo | Los exámenes de la UNED son por asignatura y temario, no por madurez de tarjeta | Barato | Cerrada |
| D4 | **Solo la primera respuesta de cada día** alimenta la planificación | Contadores de desatención; modo «no reprogramar» | Elimina la contradicción sin añadir interfaz | Barato | Cerrada |
| D5 | Intervalo máximo atado a la fecha del examen | Intervalos por defecto, de años | Sin esto, lo que aciertas dos veces no vuelve antes de enero | Barato | Cerrada |
| D6 | Mapeo binario: fallo → *Again*, acierto → *Good* | Cuatro niveles usando el tiempo de respuesta | Umbral arbitrario que no puedes calibrar. El tiempo se guarda igual, así que probarlo después es gratis | Barato | Cerrada |
| D7 | Registro de respuestas de solo-añadir; estado del planificador **derivado** | Guardar solo el estado | Lo único irreversible si no se hace | Caro | Cerrada |
| D8 | Estado del planificador en entidad separada de la pregunta | Dentro de la fila de la pregunta | El acoplamiento más caro del concepto | Caro | Cerrada |
| D9 | Identidad por UUID generado en el cliente; duplicados por hash del **enunciado** normalizado | Hash de enunciado + opciones | Si incluyes las opciones, cualquier reformulación crea una pregunta «nueva» y pierdes el historial | Caro | Cerrada |
| D10 | Importación en JSON con esquema, validada y atómica | Parser tolerante de texto libre | El formato irregular se arregla en el prompt, no en el parser | Barato | Cerrada |
| D11 | La cuarentena **revierte** el último repaso | Solo marcar la pregunta | Un fallo del modelo no es un fallo tuyo y envenena el planificador | Caro | Cerrada |
| D12 | Barajar opciones con marca de bloqueo para «todas/ninguna de las anteriores» | No barajar | Sin barajar memorizas la letra, no el contenido | Barato | Cerrada |
| D13 | Una sola respuesta correcta | Varias válidas | Decisión del autor | Medio | Cerrada |
| D14 | ~~Sin penalización en v1~~ → **la nota real con la fórmula de cada asignatura entra en v1** | Aplazarla a v2 | Revisada el 23-11-2026 al decidir D17: un simulacro sin nota real no sirve para lo que lo quieres | Barato | Cerrada (revisada) |
| D15 | **El móvil guarda una réplica completa y puede escribir sin red; la Raspberry guarda la copia duradera y hace de buzón de sincronización** | Todo en el navegador sin servidor; la Pi en el camino crítico de cada pregunta | Quieres un historial único y persistente sin depender de exportar a mano, y la réplica completa evita que la Pi esté en el camino crítico | Caro | Cerrada |
| D16 | **El orden dentro de la selección es una sola función.** v1 sale con la heurística de tres cubos; `ts-fsrs` la sustituye cuando dé tiempo | Decidir ahora si el planificador entra o no | Convierte una apuesta en un cambio de una función. Posible solo porque D7 y D8 existen | Barato | Cerrada |
| D17 | **Simulacro de examen en v1**: sin corrección hasta el final, cronometrado, con la nota real de la asignatura | Un solo modo con corrección inmediata | Decisión del autor: es lo único que mide si aprobaría. **Es la mayor adición de alcance del documento** | Medio | Cerrada |
| D18 | **El simulacro se registra en el log crudo pero el planificador lo ignora** | Que cuente como repaso normal | 40 respuestas de golpe inflarían los intervalos sin aprendizaje proporcional, y D4 no cubre este caso | Barato (es decisión de lectura) | Cerrada |
| D19 | **La cabecera del JSON lleva identificador estable aparte del nombre; crear asignatura o tema nuevos se confirma en la previsualización** | Crear en silencio a partir del nombre; lista cerrada creada a mano antes de importar | Da la creación dinámica que pide el autor sin la deriva de `Tema 3` / `Tema 3: Memoria` / `memoria`, que rompería el filtro por tema. El nombre visible se puede cambiar sin partir el tema | Medio | Cerrada |
| D21 | **La app exporta el catálogo de asignaturas y temas en texto, para pegarlo en el prompt** | Confiar en escribir siempre el mismo identificador a mano | Convierte «pondré siempre el mismo formato» en un hecho: el modelo elige de una lista cerrada. La fuente de verdad sigue siendo la base de datos, no un fichero aparte | Barato | Cerrada |
| D20 | **Reservar un 15 % de preguntas por asignatura que las sesiones normales nunca muestran** | Que el simulacro use todo el banco | Sin reserva, a partir del tercer simulacro reconoces las preguntas y la nota está inflada | Barato si se marca al importar | Cerrada |

### Preguntas abiertas

**P1 — Resuelta (23-11-2026): réplica completa en el móvil, copia duradera en
la Raspberry.** El móvil guarda una copia **completa** del banco y del
historial, no una caché del tamaño de una sesión; puede responder y registrar
sin red; al abrir la app sincroniza con la Pi, que es donde viven los datos que
tienen que sobrevivir. Si la Pi está apagada o no hay cobertura, la app
funciona igual y la sincronización se encola.

Esto funciona **solo porque D7 existe**. Con un registro de solo-añadir e
identificadores generados en el cliente, sincronizar es unir dos conjuntos de
eventos: idempotente, sin fusión, sin versiones y sin conflictos. Dos endpoints
de unas 50 líneas (`POST /events`, `GET /events?desde=`) y una tabla. Sin D7,
esta misma arquitectura exige resolver conflictos y deja de ser un fin de
semana.

Precisión importante sobre el enunciado original: **no es «los datos viven en
la Pi y el móvil los pide»**. Si el banco viviera solo en la Pi, abrir la app
en el metro no te daría preguntas. Las dos partes guardan todo; la diferencia
es cuál es la copia que debe sobrevivir a que formatees el móvil o a que iOS
purgue el almacenamiento.

**Tres condiciones que esta decisión arrastra**, por orden de coste:

1. ~~HTTPS en la Pi~~ → **hecho el 23-11-2026.** Una dirección del tailnet sin
   TLS no es contexto seguro, y sin contexto seguro no hay *service worker*, ni
   funcionamiento sin red, ni instalación en la pantalla de inicio, ni
   `crypto.subtle`. Resuelto: certificados HTTPS activados en el tailnet,
   certificado de Let's Encrypt emitido (válido hasta el 21-02-2027, renovación
   automática) y el panel servido en **`https://pi-panel.tail7349c3.ts.net`**
   con cadena verificada. La app de tests se servirá desde ese mismo origen, así
   que no habrá contenido mixto al hablar con el buzón de sincronización.
2. ~~Desactivar la caducidad de clave del nodo~~ → **hecho el 23-11-2026.**
3. **Sacar una copia fuera de la Pi.** Pendiente. Con réplica completa en el
   móvil, que muera la microSD ya no te deja sin datos. Pero si coinciden una
   purga de iOS y una tarjeta muerta, se van las dos copias. Un volcado nocturno
   al PC lo cubre.

> Restricción de arquitectura que se mantiene: **v1 debe funcionar con un único
> proceso y almacenamiento en fichero local en el lado servidor.** Compatible
> con la Pi, con un portátil y con un servidor pequeño, así que dónde se aloja
> sigue siendo decisión de despliegue y no de arquitectura.

**Dato que cambia la elección de tecnología en el servidor:** tu Pi corre
`armv7l` / `armhf`, o sea 32 bits, y **no tiene Node instalado**. En armv7 es
fácil que no haya binarios precompilados de `better-sqlite3` ni builds recientes
de Node, y compilar con node-gyp en una Pi 3 con 1 GB es lento y propenso a
fallar. En cambio ya tiene **Python 3.13 con sqlite 3.46.1 en la biblioteca
estándar**, y el panel que ya corre ahí demuestra que un servidor Python de
stdlib va sobrado. Dos salidas: usar Python en el servidor (con `py-fsrs` si el
cálculo se hace ahí), o reinstalar Raspberry Pi OS de 64 bits, ya que la Pi 3 es
ARMv8 y el problema desaparece. **Lo primero no cuesta nada; lo segundo implica
rehacer la tarjeta otra vez.**

**P2 — Resuelta (23-11-2026) convirtiéndola en D16.** No hacía falta decidirlo:
si el orden dentro de la selección vive en una sola función, v1 sale con la
heurística de tres cubos (falladas → nunca vistas → vistas hace más tiempo,
aleatorio dentro de cada cubo, ~15 líneas) y `ts-fsrs` la sustituye cuando haya
tiempo. Con D7 y D8 ya cerradas, eso es cambiar una función, no migrar datos.
Regla de redacción que se deriva: **ningún componente de interfaz importa la
librería del planificador**.

**P3 — Resuelta (23-11-2026) a favor del simulacro, con tres consecuencias.** El
autor lo quiere con cronómetro, sin corrección hasta el final y con la nota real
de la asignatura. Consecuencias registradas como D14 revisada, D18 y D20:

1. La penalización deja de estar aplazada y **entra en v1** (D14 revisada).
2. El simulacro **no alimenta al planificador** (D18). La regla D4 no cubre este
   caso porque en un simulacro respondes preguntas que no habías tocado ese día.
3. Hace falta **reservar un 15 % de preguntas** que las sesiones normales nunca
   muestran (D20), o a partir del tercer simulacro reconocerás las preguntas y la
   nota estará inflada. Límite que ningún diseño arregla: el banco es finito y
   es tuyo.

**Coste de alcance, dicho sin adornos:** el simulacro es la mayor adición de
todo el documento — segunda pantalla, cronómetro, estado sin corregir, vista de
resultados con nota. Saca a v1 del presupuesto de un fin de semana. Es decisión
tomada, no un punto a rediscutir, pero queda escrito para que la estimación no
se lea como si fuera gratis.

### Riesgos

| Riesgo | Consecuencia observable | Mitigación | Decisión que lo causa |
|---|---|---|---|
| Preguntas mal generadas que no detectas | Memorizas con refuerzo espaciado algo falso y lo sueltas en el examen | Revisión por lotes de 30-40 al importar; justificación de una línea mostrada al corregir | — |
| Construir la app compite con estudiar | Llegas a enero con una app bonita y el temario a medias | Presupuesto de software topado y **fecha de corte escrita**; el tiempo que sobre va a generar y revisar preguntas | — |
| iOS purga el almacenamiento local | Pierdes semanas de historial sin aviso | La Pi guarda la copia duradera (D15); más exportación manual a JSON | D15 |
| ~~Publicación sin TLS, sin contexto seguro~~ | ~~Sin *service worker* no hay offline ni instalación~~ | **Resuelto el 23-11-2026**: certificados HTTPS activados, certificado de Let's Encrypt emitido y el panel republicado en `https://pi-panel.tail7349c3.ts.net` con cadena válida. El puerto 80 ya no sirve el panel | D15 |
| ~~Caduca la clave del nodo de Tailscale~~ | ~~Pierdes acceso y sincronización sin aviso~~ | **Resuelto el 23-11-2026**: caducidad de clave desactivada en la consola | D15 |
| El certificado caduca el 21-02-2027 | El navegador rechaza la app justo después de los exámenes | Tailscale lo renueva solo mientras el nodo esté conectado. Sin acción, pero conviene saber la fecha | D15 |
| Mueren a la vez la microSD y el almacenamiento del móvil | Se van las dos copias del historial | Volcado nocturno de la Pi al PC | D15 |
| El servidor se escribe en Node sobre `armv7` | Horas perdidas compilando `better-sqlite3` con node-gyp en 1 GB de RAM | Python con `sqlite3` de la stdlib, que ya está en la Pi; o pasar a Raspberry Pi OS de 64 bits | D15 |
| Los temas se duplican («Tema 3», «Tema 3: Memoria», «memoria») | El filtro, que es la función principal, muestra doce temas donde hay siete | Lista cerrada de temas por asignatura creada a mano; **el tema se elige en el formulario de importación, no se parsea del texto**; la importación no crea temas | D10 |
| Preguntas que dependen de contexto ausente | Preguntas imposibles de responder en mitad de una sesión | Regex sobre un puñado de fórmulas → marcar para revisión y dejar fuera hasta aprobarla | D10 |
| Pérdida de sesión a medias en el iPhone | Pierdes 40 preguntas de simulacro y dejas de usar la app | Guardar cada respuesta en el momento, no al terminar; semilla de barajado guardada para reanudar | — |
| Copia que nunca se ha restaurado | Descubres en enero que el respaldo no servía | Restaurar una en el PC y comprobar que las respuestas están | — |

### Cifras y su origen

Nada de esto está medido; queda anotado para no tratarlo luego como un hecho.

- ~600 preguntas por asignatura, ~1.800 en total: estimación a ojo, 23-11-2026.
- 3 asignaturas: las de la convocatoria de enero, no todas las matriculadas.
- «v1 en un día»: estimación del autor. La lente de ejecución la desglosa en
  ~6,5 h para el prototipo en el portátil y **2,5-4 días** para «lo uso desde el
  iPhone con datos reales y copias». Lo optimista está en el despliegue, los
  iconos y comportamiento de PWA en iOS, la usabilidad real en móvil, las
  copias, la zona horaria, y el volumen de importación y limpieza.
- 25 € de AnkiMobile: correcto como motivo, pero es un dato con fecha.

### Lo primero que haría, si solo tuviera hoy

1. **Generar 40 preguntas reales de una asignatura y revisarlas a mano.** Si más
   de 1 de cada 10 está mal, el plan entero no sirve. Es la señal de abortar el
   día 1 en vez del día 10, y es la hora mejor invertida del proyecto.
2. Fijar el esquema: identidad de la pregunta, estado separado, registro de
   solo-añadir, reversión de la cuarentena. Y el JSON de importación.
3. Importar 20 preguntas reales y hacer una sesión **desde el iPhone**. Si eso
   funciona hoy, lo demás es acabado.
4. Escribir la fecha de corte y la condición de abandono. Decidirlo ahora, no
   cuando lleves 14 horas.

### Zona horaria y límite de día

Sin una definición de «día», repasarás a las 00:30 y la sesión te tratará como
si fuera otro día — y la regla D4 depende de esto. Todo en UTC, día lógico en
`Europe/Madrid` con corte a las **04:00 locales**, escrito aquí para no dudar
después.
