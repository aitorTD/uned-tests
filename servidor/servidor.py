#!/usr/bin/env python3
"""
Servidor de la app de tests UNED.

Un proceso, biblioteca estandar, sin dependencias. Eso es lo que permite que
corra en una Raspberry Pi armv7 sin instalar nada: la Pi ya trae Python 3.13.

QUE HACE: servir dist/ como ficheros estaticos, y guardar y devolver documentos
para que el movil y el portatil vean lo mismo.

QUE NO HACE, y es deliberado: no valida preguntas, no calcula programacion y no
interpreta un solo campo de lo que guarda. El planificador calcula en el
navegador, porque la replica del movil tiene que responder sin red; si calculara
aqui, cada pregunta necesitaria el tailnet. Por eso este fichero no carga ninguna
libreria y la tabla tiene dos columnas utiles: el id y el JSON.

Sincronizar es unir dos conjuntos, no fusionar. Funciona solo porque los
identificadores se generan en el cliente y los documentos no se editan: cada uno
entra una vez con INSERT OR IGNORE y reenviarlo no hace dano. Lo que SI cambia
(una pregunta retirada, por ejemplo) viaja como un evento mas, nunca como una
edicion de la fila.

El `seq` lo pone el servidor y es lo que el cliente usa para pedir "lo nuevo
desde X". Deliberadamente no se usan relojes: dos dispositivos con la hora
descuadrada se perderian documentos entre ellos sin dar ningun sintoma.

El TLS no es cosa de este proceso: lo termina `tailscale serve` delante. Por eso
escucha solo en 127.0.0.1 y nunca en todas las interfaces.
"""

import json
import os
import sqlite3
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

RAIZ = os.environ.get("UNED_TESTS_RAIZ", os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist"))
BIND = os.environ.get("UNED_TESTS_BIND", "127.0.0.1")
PUERTO = int(os.environ.get("UNED_TESTS_PUERTO", "8100"))
BASE = os.environ.get("UNED_TESTS_BASE", os.path.join(os.path.dirname(os.path.abspath(__file__)), "datos.sqlite3"))

# Solo estas. Un nombre que no este aqui se rechaza, para que un error del
# cliente no llene la base de colecciones fantasma.
COLECCIONES = ("asignatura", "tema", "pregunta", "evento")

MAX_CUERPO = 32 * 1024 * 1024

ESQUEMA = """
CREATE TABLE IF NOT EXISTS documento (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  coleccion  TEXT NOT NULL,
  id         TEXT NOT NULL,
  json       TEXT NOT NULL,
  UNIQUE(coleccion, id)
);
CREATE INDEX IF NOT EXISTS documento_por_seq ON documento(seq);
"""

_candado = threading.Lock()


def conexion():
    cx = sqlite3.connect(BASE, timeout=10)
    cx.execute("PRAGMA journal_mode=WAL")
    cx.execute("PRAGMA synchronous=NORMAL")
    return cx


def iniciar_base():
    with conexion() as cx:
        cx.executescript(ESQUEMA)


def guardar(colecciones):
    """Inserta lo que no exista. Devuelve cuantos entraron y el seq final."""
    entraron = 0
    with _candado, conexion() as cx:
        for nombre, documentos in colecciones.items():
            if nombre not in COLECCIONES:
                raise ValueError(f"coleccion desconocida: {nombre}")
            for doc in documentos:
                ident = doc.get("id") if nombre != "estado" else None
                if not isinstance(ident, str) or not ident:
                    raise ValueError(f"documento sin id en {nombre}")
                cur = cx.execute(
                    "INSERT OR IGNORE INTO documento(coleccion, id, json) VALUES (?, ?, ?)",
                    (nombre, ident, json.dumps(doc, ensure_ascii=False, separators=(",", ":"))),
                )
                entraron += cur.rowcount
        fila = cx.execute("SELECT COALESCE(MAX(seq), 0) FROM documento").fetchone()
    return entraron, fila[0]


def leer_desde(seq, limite=5000):
    with conexion() as cx:
        filas = cx.execute(
            "SELECT seq, coleccion, json FROM documento WHERE seq > ? ORDER BY seq LIMIT ?",
            (seq, limite),
        ).fetchall()
        tope = cx.execute("SELECT COALESCE(MAX(seq), 0) FROM documento").fetchone()[0]

    colecciones = {nombre: [] for nombre in COLECCIONES}
    ultimo = seq
    for s, nombre, texto in filas:
        colecciones[nombre].append(json.loads(texto))
        ultimo = s
    # `completo` dice si queda cola: el cliente vuelve a pedir hasta vaciarla.
    return {"seq": ultimo, "tope": tope, "completo": ultimo >= tope, "colecciones": colecciones}


def cuentas():
    with conexion() as cx:
        filas = cx.execute("SELECT coleccion, COUNT(*) FROM documento GROUP BY coleccion").fetchall()
        tope = cx.execute("SELECT COALESCE(MAX(seq), 0) FROM documento").fetchone()[0]
    return {"seq": tope, "cuentas": dict(filas)}


class Manejador(SimpleHTTPRequestHandler):
    # Tipos que Python no acierta solo y que la app necesita. Si el navegador
    # recibe un modulo como text/plain, se niega a ejecutarlo y la pantalla sale
    # en blanco sin ningun error visible.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
        ".woff2": "font/woff2",
    }

    def end_headers(self):
        ruta = self.path.split("?", 1)[0]
        # Los ficheros de assets llevan el hash del contenido en el nombre, asi
        # que se pueden cachear para siempre. index.html NO: si se cachea, un
        # despliegue nuevo no llega nunca al movil.
        if ruta.startswith("/assets/"):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    # --- API de sincronizacion ------------------------------------------

    def _json(self, codigo, cuerpo):
        datos = json.dumps(cuerpo, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(datos)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(datos)

    def do_POST(self):
        ruta = urlparse(self.path)
        if ruta.path != "/api/documentos":
            self._json(404, {"error": "no encontrado"})
            return
        try:
            largo = int(self.headers.get("Content-Length") or 0)
            if largo <= 0 or largo > MAX_CUERPO:
                raise ValueError("cuerpo vacio o demasiado grande")
            cuerpo = json.loads(self.rfile.read(largo).decode("utf-8"))
            colecciones = cuerpo.get("colecciones")
            if not isinstance(colecciones, dict):
                raise ValueError("falta el objeto colecciones")
            entraron, seq = guardar(colecciones)
        except ValueError as error:
            self._json(400, {"error": str(error)})
            return
        except Exception as error:  # noqa: BLE001 - un solo usuario, mejor verlo
            self._json(500, {"error": str(error)})
            return
        self._json(200, {"entraron": entraron, "seq": seq})

    def do_GET(self):
        ruta = urlparse(self.path)
        if ruta.path == "/api/documentos":
            try:
                desde = int((parse_qs(ruta.query).get("desde") or ["0"])[0])
            except ValueError:
                self._json(400, {"error": "desde tiene que ser un entero"})
                return
            self._json(200, leer_desde(max(0, desde)))
            return
        if ruta.path == "/api/estado":
            self._json(200, cuentas())
            return
        super().do_GET()

    def send_head(self):
        # La navegacion de la app es en memoria, pero una ruta desconocida no
        # debe dar 404: devuelve index.html y que decida el cliente.
        ruta = self.translate_path(self.path)
        if not os.path.exists(ruta) and "." not in os.path.basename(ruta):
            self.path = "/"
        return super().send_head()

    def list_directory(self, path):
        # Sin listados: lo unico que hay que servir es la app.
        self.send_error(404, "No encontrado")
        return None

    def log_message(self, formato, *args):
        # A journald, sin la IP: en un tailnet de un solo usuario no aporta y es
        # un dato personal que no hace falta guardar.
        sys.stderr.write("%s - %s\n" % (self.log_date_time_string(), formato % args))


def main():
    if not os.path.isdir(RAIZ):
        sys.exit(f"No existe el directorio a servir: {RAIZ}")
    iniciar_base()
    print(f"Base en {BASE}", flush=True)
    manejador = partial(Manejador, directory=RAIZ)
    servidor = ThreadingHTTPServer((BIND, PUERTO), manejador)
    print(f"Sirviendo {RAIZ} en http://{BIND}:{PUERTO}", flush=True)
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        servidor.server_close()


if __name__ == "__main__":
    main()
