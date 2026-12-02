#!/usr/bin/env python3
"""Formulario web local para rellenar la anamnesis de un cliente.

Lee las preguntas de `plantilla_anamnesis.md` (la única versión de la plantilla),
carga la anamnesis del cliente si ya existe y, al guardar, escribe
`personas/<cliente>/anamnesis.md` con el mismo formato (pregunta en negrita y
respuesta debajo). Todo funciona en este ordenador: el servidor solo escucha en
127.0.0.1 y no envía nada fuera.

Uso (desde la raíz):  python3 _generador/anamnesis_web.py
"""
import json
import re
import shutil
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
PLANTILLA = RAIZ / "plantilla_anamnesis.md"
PERSONAS = RAIZ / "personas"
HTML = AQUI / "anamnesis_web.html"
FUENTES = {
    "fraunces.woff2": AQUI / "node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2",
    "fraunces-italic.woff2": AQUI / "node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2",
    "dm-sans.woff2": AQUI / "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
}

RE_Q = re.compile(r"^\*\*(.+?)\*\*\s*$")           # **Pregunta**
RE_PARA_BOLD = re.compile(r"^\*\*(.+?)\*\*\s+\S")   # **Título** (explicación)
RE_FREQ = re.compile(r"^- \*\*(.+?)\*\*(.*?):\s*(.*)$")  # - **Grupo** (ej.): respuesta
RE_CHECK = re.compile(r"^- \[( |x|X)\]\s?(.*)$")


# ---------------------------------------------------------------- plantilla

def esquema():
    """Convierte la plantilla en una lista de nodos para el formulario."""
    lineas = PLANTILLA.read_text(encoding="utf-8").splitlines()
    nodos, seccion, vistos = [], None, {}
    i = 0
    # Lo que hay antes del primer ## (título e instrucciones) no va al formulario.
    while i < len(lineas) and not lineas[i].startswith("## "):
        i += 1

    def clave(base):
        vistos[base] = vistos.get(base, 0) + 1
        return base if vistos[base] == 1 else f"{base} #{vistos[base]}"

    while i < len(lineas):
        l = lineas[i]
        if l.startswith("## "):
            seccion = l[3:].strip()
            nodos.append({"tipo": "seccion", "titulo": seccion})
            i += 1
        elif RE_Q.match(l):
            etiqueta = RE_Q.match(l).group(1).strip()
            i += 1
            resp = []
            while i < len(lineas) and not es_estructura_plantilla(lineas[i]):
                resp.append(lineas[i])
                i += 1
            nodos.append({"tipo": "pregunta", "clave": clave("q:" + etiqueta),
                          "etiqueta": etiqueta, "defecto": "\n".join(resp).strip()})
        elif RE_FREQ.match(l):
            m = RE_FREQ.match(l)
            nodos.append({"tipo": "frecuencia", "clave": clave("f:" + m.group(1).strip()),
                          "etiqueta": m.group(1).strip(), "detalle": m.group(2).strip(),
                          "defecto": m.group(3).strip()})
            i += 1
        elif RE_CHECK.match(l):
            items = []
            while i < len(lineas) and RE_CHECK.match(lineas[i]):
                m = RE_CHECK.match(lineas[i])
                if m.group(2).strip():
                    items.append({"hecho": m.group(1) != " ", "texto": m.group(2).strip()})
                i += 1
            nodos.append({"tipo": "checklist", "clave": clave("c:" + seccion), "defecto": items})
        elif l.startswith("- "):
            items = []
            while i < len(lineas) and lineas[i].startswith("-") and not RE_FREQ.match(lineas[i]):
                if lineas[i][1:].strip():
                    items.append(lineas[i][1:].strip())
                i += 1
            nodos.append({"tipo": "lista", "clave": clave("l:" + seccion), "defecto": "\n".join(items)})
        elif l.strip():
            nodos.append({"tipo": "texto", "texto": l.strip()})
            i += 1
        else:
            i += 1
    return nodos


def es_estructura_plantilla(l):
    return bool(l.startswith("## ") or RE_Q.match(l) or RE_FREQ.match(l)
                or l.startswith("- ") or RE_PARA_BOLD.match(l))


# ---------------------------------------------------------------- anamnesis existente

def leer_respuestas(texto, nodos):
    """Saca las respuestas de una anamnesis ya escrita, emparejándolas con la plantilla."""
    preguntas = {n["etiqueta"]: n["clave"] for n in nodos if n["tipo"] == "pregunta" and "#" not in n["clave"]}
    frecs = {n["etiqueta"]: n["clave"] for n in nodos if n["tipo"] == "frecuencia"}
    textos = {n["texto"] for n in nodos if n["tipo"] == "texto"}
    # Párrafos de la plantilla que empiezan en negrita: se reconocen por su parte en negrita.
    prefijos = [m.group(0) for t in textos if (m := re.match(r"^\*\*.+?\*\*", t))]
    por_seccion = {}
    sec = None
    for n in nodos:
        if n["tipo"] == "seccion":
            sec = n["titulo"]
        elif n["tipo"] in ("lista", "checklist"):
            por_seccion.setdefault(sec, {})[n["tipo"]] = n["clave"]

    resp, sueltas, extra = {}, [], []
    actual, sec = None, None
    num_sec = lambda t: t.split("·")[0].strip()
    secs_plantilla = {num_sec(s): s for s in por_seccion}

    def cerrar():
        if actual is not None:
            clave, etiqueta, buf = actual
            valor = "\n".join(buf).strip()
            if clave:
                resp[clave] = valor
            elif valor:
                extra.append(f"**{etiqueta}**: {valor}")

    for l in texto.splitlines():
        if l.startswith("# "):
            continue
        if l.startswith("## "):
            cerrar(); actual = None
            sec = secs_plantilla.get(num_sec(l[3:].strip()), l[3:].strip())
            continue
        m = RE_Q.match(l)
        if m:
            cerrar()
            et = m.group(1).strip()
            actual = (preguntas.get(et), et, [])
            continue
        m = RE_FREQ.match(l)
        if m and m.group(1).strip() in frecs:
            cerrar(); actual = None
            resp[frecs[m.group(1).strip()]] = m.group(3).strip()
            continue
        if l.strip() in textos or any(l.strip().startswith(p) for p in prefijos):
            cerrar(); actual = None
            continue
        if actual is not None:
            actual[2].append(l)
            continue
        # Fuera de una pregunta: listas de notas y checklists de su sección.
        destino = por_seccion.get(sec, {})
        mc = RE_CHECK.match(l)
        if mc and "checklist" in destino:
            if mc.group(2).strip():
                resp.setdefault(destino["checklist"], []).append(
                    {"hecho": mc.group(1) != " ", "texto": mc.group(2).strip()})
        elif l.startswith("-") and "lista" in destino:
            if l[1:].strip():
                resp[destino["lista"]] = (resp.get(destino["lista"], "") + "\n" + l[1:].strip()).strip()
        elif l.strip():
            sueltas.append(l.strip())
    cerrar()

    # Lo que no encaja en la plantilla actual no se pierde: va a «Fuera de guion».
    perdidas = extra + sueltas
    if perdidas:
        lista = next((n["clave"] for n in nodos if n["tipo"] == "lista"), None)
        if lista:
            resp[lista] = (resp.get(lista, "") + "\n" + "\n".join(perdidas)).strip()
    return resp


# ---------------------------------------------------------------- escribir el .md

def generar_md(nodos, resp, nombre):
    out = [f"# Anamnesis · {nombre}", ""]
    for n in nodos:
        t = n["tipo"]
        if t == "seccion":
            out += [f"## {n['titulo']}", ""]
        elif t == "texto":
            out += [n["texto"], ""]
        elif t == "pregunta":
            valor = str(resp.get(n["clave"], "")).strip()
            # Igual que la plantilla: vacía = dos líneas en blanco; con respuesta, debajo.
            out += [f"**{n['etiqueta']}**", valor, ""] if valor else [f"**{n['etiqueta']}**", "", ""]
        elif t == "frecuencia":
            valor = " ".join(str(resp.get(n["clave"], "")).split())
            det = f" {n['detalle']}" if n["detalle"] else ""
            out.append(f"- **{n['etiqueta']}**{det}:{' ' + valor if valor else ''}")
            # Línea en blanco al acabar el bloque de frecuencias
            sig = nodos[nodos.index(n) + 1] if nodos.index(n) + 1 < len(nodos) else None
            if not sig or sig["tipo"] != "frecuencia":
                out.append("")
        elif t == "lista":
            items = [x.strip().lstrip("-").strip() for x in str(resp.get(n["clave"], "")).splitlines() if x.strip()]
            out += [f"- {x}" for x in items] or ["- "]
            out.append("")
        elif t == "checklist":
            items = [x for x in resp.get(n["clave"], []) if str(x.get("texto", "")).strip()]
            out += [f"- [{'x' if x.get('hecho') else ' '}] {x['texto'].strip()}" for x in items] or ["- [ ] "]
            out.append("")
    while out and out[-1] == "":
        out.pop()
    return "\n".join(out) + "\n"


def carpeta_cliente(nombre):
    nombre = " ".join(str(nombre).split())
    if not nombre or nombre.startswith(".") or any(c in nombre for c in "/\\:") or nombre.startswith("_"):
        raise ValueError("Nombre de cliente no válido")
    return PERSONAS / nombre


def clientes():
    if not PERSONAS.exists():
        return []
    return sorted(p.name for p in PERSONAS.iterdir()
                  if p.is_dir() and not p.name.startswith((".", "_")))


def nombre_bonito(carpeta):
    return " ".join(w[:1].upper() + w[1:] for w in carpeta.split())


# ---------------------------------------------------------------- servidor

class Manejador(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def responder(self, codigo, cuerpo, tipo="application/json; charset=utf-8"):
        if isinstance(cuerpo, (dict, list)):
            cuerpo = json.dumps(cuerpo, ensure_ascii=False)
        if isinstance(cuerpo, str):
            cuerpo = cuerpo.encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        try:
            if u.path == "/":
                return self.responder(200, HTML.read_text(encoding="utf-8"), "text/html; charset=utf-8")
            if u.path.startswith("/fuentes/") and u.path[9:] in FUENTES:
                return self.responder(200, FUENTES[u.path[9:]].read_bytes(), "font/woff2")
            if u.path == "/api/esquema":
                return self.responder(200, esquema())
            if u.path == "/api/clientes":
                return self.responder(200, clientes())
            if u.path == "/api/anamnesis":
                carpeta = carpeta_cliente(q.get("cliente", [""])[0])
                f = carpeta / "anamnesis.md"
                if not f.exists():
                    return self.responder(200, {"existe": False, "respuestas": {}})
                return self.responder(200, {"existe": True,
                                            "respuestas": leer_respuestas(f.read_text(encoding="utf-8"), esquema())})
        except (ValueError, OSError) as e:
            return self.responder(400, {"error": str(e)})
        self.responder(404, {"error": "No encontrado"})

    def do_POST(self):
        u = urlparse(self.path)
        try:
            datos = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            carpeta = carpeta_cliente(datos.get("cliente", ""))
            md = generar_md(esquema(), datos.get("respuestas", {}), nombre_bonito(carpeta.name))
            if u.path == "/api/vista":
                return self.responder(200, {"md": md})
            if u.path == "/api/guardar":
                carpeta.mkdir(parents=True, exist_ok=True)
                f = carpeta / "anamnesis.md"
                if f.exists():  # copia de la versión anterior, por si acaso
                    shutil.copy2(f, carpeta / ".anamnesis_anterior.md")
                f.write_text(md, encoding="utf-8")
                return self.responder(200, {"ok": True, "ruta": str(f.relative_to(RAIZ)), "md": md})
        except (ValueError, OSError, json.JSONDecodeError) as e:
            return self.responder(400, {"error": str(e)})
        self.responder(404, {"error": "No encontrado"})


def main():
    puerto = 8765
    for p in range(8765, 8785):
        try:
            srv = ThreadingHTTPServer(("127.0.0.1", p), Manejador)
            puerto = p
            break
        except OSError:
            continue
    else:
        sys.exit("No hay ningún puerto libre entre 8765 y 8784.")
    url = f"http://127.0.0.1:{puerto}/"
    print(f"Anamnesis abierta en {url}  (Ctrl+C para cerrar)")
    if "--no-abrir" not in sys.argv:
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nCerrado.")


if __name__ == "__main__":
    main()
