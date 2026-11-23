/**
 * IndexedDB: el almacén local. La réplica completa vive aquí.
 *
 * Es el ÚNICO fichero que habla con IndexedDB. Ningún componente de interfaz lo
 * importa: todo pasa por `api.js`.
 *
 * Las migraciones solo añaden, nunca quitan: el registro de eventos tiene que
 * poder leerlo cualquier versión.
 */

export const NOMBRE_DB = 'uned-tests';
export const VERSION_DB = 2;

const ALMACENES = {
  asignatura: { keyPath: 'id' },
  tema: { keyPath: 'id', indices: { por_asignatura: 'asignatura_id' } },
  pregunta: {
    keyPath: 'id',
    indices: {
      por_tema: ['asignatura_id', 'tema_id'],
      por_hash: 'hash_enunciado',
      por_asignatura: 'asignatura_id'
    }
  },
  evento: { keyPath: 'id', indices: { por_pregunta: 'pregunta_id', por_ts: 'ts_utc' } },
  estado_programacion: { keyPath: 'pregunta_id' },
  sesion: { keyPath: 'id' },
  meta: { keyPath: 'clave' },
  // Lo que aun no ha llegado al servidor. Va aparte a proposito: marcarlo
  // dentro del documento obligaria a editarlo, y la sincronizacion funciona
  // justamente porque los documentos no se editan nunca.
  pendiente: { keyPath: 'clave', indices: { por_coleccion: 'coleccion' } }
};

let promesaDb = null;

export const ESPERA_MAXIMA_MS = 8000;

export function abrir() {
  if (promesaDb) return promesaDb;
  promesaDb = new Promise((resolver, rechazar) => {
    // IndexedDB encola las peticiones por base de datos. Si una anterior se
    // queda bloqueada, las siguientes esperan en la cola y NO disparan
    // `onblocked`: se quedan pendientes para siempre. Sin este limite, la app
    // se abre en blanco y no dice por que, que es el peor fallo posible.
    const limite = setTimeout(() => {
      rechazar(new Error('La base de datos no responde. Cierra las demas pestañas de la app y vuelve a entrar.'));
    }, ESPERA_MAXIMA_MS);
    const terminar = (fn) => (...args) => {
      clearTimeout(limite);
      return fn(...args);
    };

    const peticion = indexedDB.open(NOMBRE_DB, VERSION_DB);
    peticion.onupgradeneeded = () => {
      const db = peticion.result;
      for (const [nombre, def] of Object.entries(ALMACENES)) {
        const almacen = db.objectStoreNames.contains(nombre)
          ? peticion.transaction.objectStore(nombre)
          : db.createObjectStore(nombre, { keyPath: def.keyPath });
        for (const [indice, campo] of Object.entries(def.indices ?? {})) {
          if (!almacen.indexNames.contains(indice)) almacen.createIndex(indice, campo);
        }
      }
    };
    peticion.onsuccess = terminar(() => {
      const db = peticion.result;
      // Si otra pestaña pide una version mas nueva, esta conexion tiene que
      // apartarse. Sin esto, la pestaña vieja bloquea la actualizacion y la
      // nueva se queda esperando para siempre.
      db.onversionchange = () => {
        db.close();
        promesaDb = null;
      };
      resolver(db);
    });
    peticion.onerror = terminar(() => rechazar(peticion.error));
    peticion.onblocked = terminar(() =>
      rechazar(
        new Error(
          'Hay otra pestaña de la app abierta con una version anterior. Cierrala y vuelve a entrar.'
        )
      )
    );
  });

  // Un fallo no se cachea: si se cachease, un bloqueo momentaneo dejaria la app
  // rota hasta recargar. `abrir` se queda colgada si nadie contempla
  // `onblocked`, y entonces se cuelga TODO lo que toca la base sin dar ningun
  // sintoma: ese fue el fallo real que destapo subir la version a 2.
  promesaDb.catch(() => {
    promesaDb = null;
  });

  return promesaDb;
}

function esperar(peticion) {
  return new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

/** Ejecuta `trabajo` dentro de una transacción. Si lanza, la transacción aborta. */
export async function enTransaccion(almacenes, modo, trabajo) {
  const db = await abrir();
  const tx = db.transaction(almacenes, modo);
  const stores = Object.fromEntries(almacenes.map((n) => [n, tx.objectStore(n)]));

  const terminada = new Promise((resolver, rechazar) => {
    tx.oncomplete = () => resolver();
    tx.onerror = () => rechazar(tx.error);
    tx.onabort = () => rechazar(tx.error ?? new Error('Transacción abortada'));
  });

  let resultado;
  try {
    resultado = await trabajo(stores, esperar);
  } catch (error) {
    try { tx.abort(); } catch { /* ya abortada */ }
    throw error;
  }
  await terminada;
  return resultado;
}

export async function leerTodo(almacen) {
  return enTransaccion([almacen], 'readonly', (s, esp) => esp(s[almacen].getAll()));
}

export async function leerPorIndice(almacen, indice, clave) {
  return enTransaccion([almacen], 'readonly', (s, esp) => esp(s[almacen].index(indice).getAll(clave)));
}

export async function obtener(almacen, clave) {
  return enTransaccion([almacen], 'readonly', (s, esp) => esp(s[almacen].get(clave)));
}

/**
 * Datos llanos, aptos para el algoritmo de clonado estructurado.
 *
 * IndexedDB no puede clonar un proxy, y la interfaz trabaja con estado reactivo
 * que SÍ lo es. Si un proxy llega hasta aquí, `put` lanza `DataCloneError` y la
 * transacción aborta: el síntoma es que la pantalla se queda cargando para
 * siempre, sin que nada en la interfaz indique por qué.
 *
 * Aplanar en la frontera es más barato y más seguro que acordarse de
 * desenvolver el estado en cada pantalla. Todo lo que se guarda es JSON de
 * todas formas: identificadores, texto, números y fechas en ISO.
 */
export function plano(valor) {
  return JSON.parse(JSON.stringify(valor));
}

export async function guardar(almacen, valor) {
  return enTransaccion([almacen], 'readwrite', (s, esp) => esp(s[almacen].put(plano(valor))));
}

export async function guardarVarios(almacen, valores) {
  return enTransaccion([almacen], 'readwrite', async (s, esp) => {
    for (const v of valores) await esp(s[almacen].put(plano(v)));
  });
}

export async function borrarTodo() {
  const nombres = Object.keys(ALMACENES);
  return enTransaccion(nombres, 'readwrite', async (s, esp) => {
    for (const n of nombres) await esp(s[n].clear());
  });
}
