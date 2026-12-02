#!/usr/bin/env python3
"""Abre en local el formulario de anamnesis (la misma web que está en Vercel).

La web está en `web/`: lee `plantilla_anamnesis.md`, y en Chrome, Brave o Edge
guarda directamente en la carpeta `personas/` que elijas; en otros navegadores
descarga el `anamnesis.md`. Este script solo sirve esos archivos en
127.0.0.1 (no envía nada fuera).

Uso (desde la raíz):  python3 _generador/anamnesis_web.py [--no-abrir]
"""
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
WEB = RAIZ / "web"
FONTSOURCE = AQUI / "node_modules/@fontsource-variable"
# Mismos nombres que copia web/build.sh para Vercel.
ARCHIVOS = {
    "plantilla_anamnesis.md": RAIZ / "plantilla_anamnesis.md",
    "fuentes/fraunces.woff2": FONTSOURCE / "fraunces/files/fraunces-latin-full-normal.woff2",
    "fuentes/fraunces-italic.woff2": FONTSOURCE / "fraunces/files/fraunces-latin-full-italic.woff2",
    "fuentes/dm-sans.woff2": FONTSOURCE / "dm-sans/files/dm-sans-latin-wght-normal.woff2",
    "pdfjs/pdf.min.js": AQUI / "node_modules/pdfjs-dist/build/pdf.min.mjs",
    "pdfjs/pdf.worker.min.js": AQUI / "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
}
TIPOS = {".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
         ".md": "text/markdown", ".woff2": "font/woff2", ".svg": "image/svg+xml"}


class Manejador(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        ruta = unquote(urlparse(self.path).path).lstrip("/") or "index.html"
        if ruta.rstrip("/") == "cliente":  # como en Vercel (cleanUrls): /cliente → cliente.html
            ruta = "cliente.html"
        f = ARCHIVOS.get(ruta) or (WEB / ruta)
        if ruta not in ARCHIVOS and (".." in ruta or not f.is_file()):
            self.send_error(404)
            return
        if not f.is_file():
            self.send_error(404, "Falta un archivo: instala las fuentes con npm i en _generador/")
            return
        tipo = TIPOS.get(f.suffix, "application/octet-stream")
        self.send_response(200)
        self.send_header("Content-Type", tipo + ("; charset=utf-8" if tipo.startswith("text") else ""))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(f.read_bytes())


def main():
    for puerto in range(8765, 8785):
        try:
            srv = ThreadingHTTPServer(("127.0.0.1", puerto), Manejador)
            break
        except OSError:
            continue
    else:
        sys.exit("No hay ningún puerto libre entre 8765 y 8784.")
    url = f"http://127.0.0.1:{puerto}/"
    print(f"Anamnesis abierta en {url}  (Ctrl+C para cerrar)", flush=True)
    if "--no-abrir" not in sys.argv:
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nCerrado.")


if __name__ == "__main__":
    main()
