#!/usr/bin/env python3
"""
Servidor de la app de tests UNED.

Un proceso, biblioteca estandar, sin dependencias. Eso es lo que permite que
corra en una Raspberry Pi armv7 sin instalar nada: la Pi ya trae Python 3.13.

QUE HACE: servir dist/ como ficheros estaticos.

QUE NO HACE, y es deliberado: no valida preguntas, no calcula programacion, no
guarda eventos. El planificador calcula en el navegador, porque la replica del
movil tiene que responder sin red; si calculara aqui, cada pregunta necesitaria
el tailnet. Por eso este fichero no carga ninguna libreria.

Los dos endpoints de sincronizacion (POST /api/eventos, GET /api/eventos?desde=)
entran cuando el cliente tenga codigo de sincronizacion. Escribirlos antes seria
servidor sin nadie que lo llame.

El TLS no es cosa de este proceso: lo termina `tailscale serve` delante. Por eso
escucha solo en 127.0.0.1 y nunca en todas las interfaces.
"""

import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

RAIZ = os.environ.get("UNED_TESTS_RAIZ", os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist"))
BIND = os.environ.get("UNED_TESTS_BIND", "127.0.0.1")
PUERTO = int(os.environ.get("UNED_TESTS_PUERTO", "8100"))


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
