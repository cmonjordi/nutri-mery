# -*- coding: utf-8 -*-
"""Genera el PDF del plan (diseño versión 1) a partir del .md del plan.
Por defecto, formato tablet (160 × 230 mm, tamaño de iPad); con --movil, el formato móvil (100 × 216 mm);
con --a4, el A4 clásico. Tablet y móvil comparten maquetación (contenido que fluye, una receta por página).
Uso:
  python3 build2.py <plan_fase1.md> <salida.pdf> --cliente "Nombre Apellido" --fase "Fase 1 · Volumen limpio" [--movil | --a4] [--html]
Fuentes: npm i @fontsource-variable/fraunces @fontsource-variable/dm-sans (en esta carpeta).
Navegador: Chrome, Brave, Edge o Chromium (se detecta solo; o --chrome "<ruta>")."""
import re, os, sys, base64, subprocess, shutil, tempfile
from helpers import ic, ring, TAGICON, COL

import argparse
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description="Genera el PDF del plan a partir de su .md")
ap.add_argument("doc_md", help="ruta al .md del plan (formato de plantilla_plan.md)")
ap.add_argument("out_pdf", help="ruta del PDF de salida")
ap.add_argument("--cliente", required=True)
ap.add_argument("--fase", default="Fase 1 · Volumen limpio", help="texto del pie de página")
ap.add_argument("--html", action="store_true", help="guarda también el HTML intermedio junto al PDF")
ap.add_argument("--chrome", help="ruta al navegador (si no, se busca Chrome/Brave/Edge/Chromium)")
ap.add_argument("--a4", action="store_true", help="formato A4 clásico (por defecto se genera el formato tablet)")
ap.add_argument("--movil", action="store_true", help="formato móvil, 100 × 216 mm (por defecto se genera el formato tablet)")
ARGS = ap.parse_args()

class DocError(Exception): pass
STAGE = "inicio"
def _hook(t, e, tb):
    if t is DocError:
        sys.exit(f"\n✗ Error en el doc ({STAGE}): {e}")
    sys.stderr.write(f"\n✗ Fallo procesando «{STAGE}». Revisa que esa sección del doc mantenga el formato de la plantilla.\n")
    sys.__excepthook__(t, e, tb)
sys.excepthook = _hook
BRAND = "Eya Sales · Nutricionista"
CLIENT = ARGS.cliente
FASE = ARGS.fase
MOVIL = not ARGS.a4          # tablet y móvil: maquetación de contenido que fluye
TABLET = MOVIL and not ARGS.movil
FORMATO = "tablet" if TABLET else ("móvil" if MOVIL else "A4")
MD = open(ARGS.doc_md, encoding="utf-8").read()
MD = re.sub(r"<!--.*?-->\n?", "", MD, flags=re.S)  # ayudas de la plantilla
# Restos de exportar desde un editor de documentos: «\~», «&#32;»…
MD = re.sub(r"\\([~#+\-.!()\[\]])", r"\1", MD)
MD = re.sub(r"&#(\d+);", lambda m: chr(int(m.group(1))), MD)

# ---------- utilidades de texto ----------
def il(t):
    t = re.sub(r"(?<=\w)\*\*(?=\w)", "", t)
    if t.count("**") % 2: t = t.replace("**", "")
    t = t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"\*(.+?)\*", r"<em>\1</em>", t)
    if MOVIL:  # en el móvil las páginas cambian: «pág. 13» pasa a ser un enlace al apartado
        t = re.sub(r"(?:la )?págs?\. (\d+)", r'<a class="xref" href="#pg\1">@@XREF\1@@</a>', t)
        # «sección 11» enlaza al principio de esa sección (sirve aunque cambie la numeración).
        t = re.sub(r"(secci[oó]n (\d+))", r'<a class="xref" href="#sec\2">\1</a>', t)
    return t

SECNUM = {}  # nombre de la sección → número que tiene en el doc
def section(title_start):
    """Texto de una sección '## '. Se busca por el nombre («Días especiales»), con o sin número
    delante, para que el doc pueda renumerar las secciones (p. ej. al añadir una toma)."""
    global STAGE
    STAGE = title_start
    name = re.sub(r"^\d+ · ", "", title_start)
    m = re.search(r"^## (?:(\d+) · )?" + re.escape(name) + r".*?$", MD, re.M)
    if not m: raise DocError(f"falta la sección «## {title_start}…»")
    SECNUM[name] = m.group(1) or ""
    start = m.end()
    n = re.search(r"^## ", MD[start:], re.M)
    return MD[start: start + n.start()] if n else MD[start:]

def kicker(name):
    """Texto pequeño de la cabecera: «09 · Días especiales», con el número que tenga en el doc."""
    n = SECNUM.get(name, "")
    return f"{n} · {name}" if n else name

def anchor(name):
    n = SECNUM.get(name, "")
    return f'<span id="sec{n}"></span>' if n else ""

def sub(text, h3):
    m = re.search(r"^### " + re.escape(h3) + r".*?$", text, re.M)
    if not m: raise DocError(f"falta el apartado «### {h3}…»")
    start = m.end()
    n = re.search(r"^### ", text[start:], re.M)
    return text[start: start + n.start()] if n else text[start:]

def sub4(text, h4):
    m = re.search(r"^#### " + re.escape(h4) + r".*?$", text, re.M)
    if not m: raise DocError(f"falta el bloque «#### {h4}»")
    start = m.end()
    n = re.search(r"^#{3,4} ", text[start:], re.M)
    return text[start: start + n.start()] if n else text[start:]

def h3s(text, need=1):
    """Títulos '### ' de una sección, en orden (se usan tal cual en el PDF)."""
    t = re.findall(r"^### (.+?)$", text, re.M)
    if len(t) < need: raise DocError(f"se esperaban al menos {need} apartados «### …» y hay {len(t)}")
    return t

def first(lst, what):
    if not lst: raise DocError(f"no encuentro {what}")
    return lst[0]

def tables(text):
    """Todas las tablas del texto, cada una como lista de filas (sin la fila separadora)."""
    out, cur = [], []
    for l in text.splitlines() + [""]:
        if l.startswith("|"):
            cur.append(l)
            continue
        if cur:
            out.append([[c.strip() for c in r.strip().strip("|").split("|")] for i, r in enumerate(cur) if i != 1])
            cur = []
    return out

def table(text):
    """La primera tabla del texto."""
    t = tables(text)
    return t[0] if t else []

def bullets(text):
    return [l[2:].strip() for l in text.splitlines() if l.startswith("- ")]

def numbered(text):
    return [re.sub(r"^\d+\.\s*", "", l).strip() for l in text.splitlines() if re.match(r"^\d+\.", l)]

def quotes(text):
    return [l[2:].strip() for l in text.splitlines() if l.startswith("> ") and l[2:].strip()]

def paras(text):
    out = []
    for l in text.splitlines():
        l = l.strip()
        if l and not l.startswith(("|", "- ", ">", "#")) and not re.match(r"^\d+\.", l):
            out.append(l)
    return out

def label_split(b):
    m = re.match(r"\*\*(.+?)\*\*\s*(.*)", b)
    if not m: return ("", b)
    rest = m.group(2).rstrip()
    if rest.endswith(":"): rest = rest[:-1] + "."
    return (m.group(1).rstrip(":").rstrip("."), rest)

def footer(n):
    return f'<div class="foot"><span>{BRAND}</span><span>{CLIENT} · {FASE}</span><span>{n}</span></div>'

pages = []
def page(body, cls="", n=None):
    pid = f' id="pg{n}"' if n else ""
    pages.append(f'<section class="page {cls}"{pid}>{body}{footer(n) if n and not MOVIL else ""}</section>')

def note(txt, icon):
    return f'<div class="note">{ic(icon,15)} {il(txt)}</div>'

# ---------- 1. Portada ----------
def portada_libre():
    """Portada sin «## Portada»: lo que va antes de «## 01», tal como lo deja el editor de documentos:
    «**Etiqueta** · Fase…», «## Título *cursiva*», subtítulo y «**Nombre** · Firma»."""
    m = re.search(r"^## 01 · ", MD, re.M)
    head = MD[:m.start()] if m else ""
    tit = re.search(r"^## (.+?)$", head, re.M)
    if not tit: raise DocError("falta la portada: ni «## Portada» ni un título «## …» antes de «## 01 · Tu estrategia»")
    lines = [l.strip() for l in head.splitlines() if l.strip() and not l.startswith("#")]
    before = [l for l in lines if head.index(l) < tit.start()]
    after = [l for l in lines if head.index(l) > tit.start()]
    eti = [l for l in before if l.startswith("**")]
    nom = [l for l in after if l.startswith("**")]
    sub_t = [l for l in after if not l.startswith("**")]
    if not eti or not nom or not sub_t:
        raise DocError("la portada necesita «**Plan nutricional personalizado** · Fase…», el título «## …», un subtítulo y «**Nombre** · firma»")
    e_lab, e_rest = label_split(eti[0]); n_lab, n_rest = label_split(nom[0])
    strip_sep = lambda s: re.sub(r"^·\s*", "", s.strip())
    return {"Etiqueta superior": e_lab, "Fase": strip_sep(e_rest), "Título": tit.group(1),
            "Subtítulo": sub_t[0], "Nombre": n_lab, "Firma": strip_sep(n_rest) or BRAND}
por = (dict(label_split(b) for b in bullets(section("Portada"))) if re.search(r"^## Portada", MD, re.M)
       else portada_libre())
cover_art = '''<svg class="cover-art" viewBox="0 0 400 400">
 <circle cx="250" cy="170" r="150" fill="#2A4D45"/>
 <circle cx="250" cy="170" r="150" fill="none" stroke="#E2A93B" stroke-width="2" stroke-dasharray="3 9"/>
 <path d="M250 20 A150 150 0 0 1 400 170 L250 170Z" fill="#C8664A"/>
 <path d="M400 170 A150 150 0 0 1 180 302 L250 170Z" fill="#E2A93B"/>
 <path d="M180 302 A150 150 0 0 1 250 20 L250 170Z" fill="#8FA89B"/>
 <circle cx="250" cy="170" r="92" fill="#F3EDE3"/>
 <circle cx="250" cy="170" r="70" fill="none" stroke="#1E3A34" stroke-width="1.2" opacity=".25"/>
 <path d="M70 120v92M58 120v30a12 12 0 0 0 24 0v-30M70 212v110" stroke="#F3EDE3" stroke-width="5" stroke-linecap="round" fill="none"/>
</svg>'''
for k in ("Etiqueta superior", "Fase", "Título", "Subtítulo", "Nombre", "Firma"):
    if k not in por: raise DocError(f"falta la viñeta «**{k}:**» en la portada")
# La palabra en *cursiva* del título va en la segunda línea (p. ej. «Volumen *limpio*»).
_tm = re.match(r"^(.*?)\s*\*([^*]+)\*\s*$", por["Título"].strip())
titulo = f"{il(_tm.group(1))}<br><em>{il(_tm.group(2))}</em>" if _tm else il(por["Título"])
page(f'''
<div class="cover">
  <div class="cover-top"><span class="brand">{il(por["Firma"])}</span><span class="pill-l">{il(por["Etiqueta superior"])}</span></div>
  {cover_art}
  <div class="cover-txt">
    <div class="kicker">{il(por["Fase"])}</div>
    <h1>{titulo}</h1>
    <p class="lead">{il(por["Subtítulo"])}</p>
    <div class="cover-name">{il(por["Nombre"])}</div>
  </div>
</div>''', "p-cover")

# ---------- 2. Estrategia ----------
est = section("01 · Tu estrategia")
EST_H = h3s(est, 2)
d1 = sub(est, EST_H[0])
TB1 = tables(d1)
st = TB1[0]
stats = "".join(f'<div class="st"><b>{v.split(" (")[0].replace(" %","<small> %</small>").replace(" kg","<small> kg</small>").replace(" mm","<small> mm</small>")}</b><span>{h}{(" · " + v.split(" (")[1].rstrip(")")) if "(" in v else ""}</span></div>' for h, v in zip(st[0], st[1]))
# Línea de kcal: «**Centro del gráfico circular:** 3.650 kcal / día» o «**Objetivo diario: 2.150 kcal**».
is_kc = lambda p: "gráfico" in p or bool(re.match(r"^\*\*[^*]*\d[\d.]* kcal[^*]*\*\*$", p))
p_intro = first([p for p in paras(d1) if not is_kc(p)], "el párrafo de comparación con la antropometría anterior")
kcal = re.search(r"([\d.]+) kcal", first([p for p in paras(d1) if is_kc(p)], "la línea «**Centro del gráfico circular:** X kcal / día»")).group(1)
# Macros: viñetas «**Proteína · 31 %:** ≈ 277 g/día (3,0 g/kg). …» o tabla «Macro | % | Cantidad | Para qué».
if len(TB1) > 1:
    mac = [(r[0], r[1], r[2], r[3]) for r in TB1[1][1:4]]
    mac = [(f"{a} · {b}", f"{c}. {d}") for a, b, c, d in mac]
else:
    mac = [label_split(b) for b in bullets(d1)]
if len(mac) < 3: raise DocError("faltan los macros: 3 viñetas «**Proteína · 27 %:** ≈ 145 g/día…» o una tabla «Macro | % | Cantidad | Para qué»")
grams = {k: int(re.search(r"≈ (\d+) g", lab + " " + rest).group(1)) for k, (lab, rest) in zip("PCG", mac)}
donut = ring({"P": grams["P"], "C": grams["C"], "G": grams["G"]}, size=170, w=24)
mrows = ""
for k, (lab, rest) in zip("PCG", mac):
    mrows += f'<div class="mrow"><i style="background:{COL[k]}"></i><div><b>{il(lab)}</b><span>{il(rest)}</span></div></div>'
ph = table(sub(est, EST_H[1]))[1:]
ph_html = "".join(f'''<div class="ph {'on' if 'actual' in r[0] else ''}"><div class="ph-n">{il(r[0].replace("**","").replace(" (actual)",""))}</div>
<div class="ph-t">{il(r[1].replace("**",""))}</div><div class="ph-d">{il(r[2])}</div><div class="ph-x">{il(r[3])}</div></div>''' for r in ph)
page(f'''
<div class="hd">{anchor("Tu estrategia")}<div class="hd-k">{kicker("Tu estrategia")}</div><h2>{il(EST_H[0])}</h2></div>
<div class="stats">{stats}</div>
<p class="body">{il(p_intro)}</p>
<div class="strat">
  <div class="donut">{donut}<div class="donut-c"><b>{kcal}</b><span>kcal / día</span></div></div>
  <div class="macros">{mrows}</div>
</div>
{note(quotes(d1)[0], "chart")}
<div class="sub-h">{il(EST_H[1])}</div>
<div class="phases">{ph_html}</div>
''', n=2)

# ---------- 3. Cómo funciona ----------
com = section("02 · Cómo funciona")
blk_rows = table(com)[1:]
def meal_icon(name):
    n = name.lower()
    for k, v in (("desayun", "sun"), ("brunch", "sun"), ("merienda", "bolt"), ("pre", "bolt"), ("media", "bolt"),
                 ("snack", "bolt"), ("postre", "heart"), ("cena", "moon"), ("comida", "plate"), ("almuerzo", "plate")):
        if k in n: return v
    return "plate"
blocks = ""
for r in blk_rows:
    # «Pre-entreno (opcional: …)»: lo que va entre paréntesis sale en pequeño debajo del nombre.
    bn, _, bx = r[0].partition(" (")
    bx = f'<small>{il(bx.rstrip(")"))}</small>' if bx else ""
    blocks += f'<div class="blk"><div class="blk-i">{ic(meal_icon(r[0]),22,"#F3EDE3")}</div><b>{il(bn)}</b>{bx}<span>{r[1]}</span><em>{r[2]}</em></div>'
ricons = ["swap", "check", "leaf", "drop", "heart", "swap"]
rh = ""
for i, b in enumerate(bullets(com)):
    lab, rest = label_split(b)
    rh += f'<div class="rule"><div class="rule-i">{ic(ricons[i % len(ricons)],20)}</div><div><b>{il(lab)}</b><span>{il(rest)}</span></div></div>'
# Leyenda: solo las etiquetas que salen en alguna receta del plan (si no hay ninguna, todas).
_used = set()
for _m in re.finditer(r"^\*.+?\* · (.*?) · \*\*[^*]+ kcal\*\*", MD, re.M):
    _used.update(t.strip() for t in _m.group(1).split("·"))
legend = "".join(f'<span class="chip">{ic(v,13)} {k}</span>' for k, v in TAGICON.items() if k in _used or not _used)
COMO_P = paras(com)
page(f'''
<div class="hd">{anchor("Cómo funciona")}<div class="hd-k">{kicker("Cómo funciona")}</div><h2>{il(h3s(com)[0])}</h2></div>
<p class="body">{il(COMO_P[0])}</p>
<div class="blocks">{blocks}</div>
<div class="rules">{rh}</div>
<div class="sub-h">Lo que significan los iconos de las recetas</div>
<div class="legend">{legend}<span class="chip">{ic("clock",13)} tiempo total</span></div>
{note(quotes(com)[0], "fire")}
''', n=3)

# ---------- 4. Semana ----------
sem = section("03 · Tu semana")
SEM_H = h3s(sem, 2)
wk = table(sub(sem, SEM_H[0]))
def wcls(v):
    if v in ("—",): return "off"
    if v.startswith("**"): return "hl"
    if v.startswith("Fuerza"): return "tr"
    return ""
tb = "".join("<tr><th>" + il(r[0]).replace(" (pre-entreno)", "<br><small>pre-entreno</small>") + "</th>" +
             "".join(f'<td class="{wcls(v)}">{v.replace("**","")}</td>' for v in r[1:]) + "</tr>" for r in wk[1:])
mini_icons = ["grill", "glass", "sun"]
minis = ""
for i, b in enumerate(bullets(sub(sem, SEM_H[0]))):
    lab, rest = label_split(b)
    minis += f'<div class="mini"><div class="mini-i">{ic(mini_icons[i % 3],20)}</div><b>{il(lab)}</b><span>{il(rest)}</span></div>'
hr = table(sub(sem, SEM_H[1]))
tl = "".join(f'<div class="{"on" if "Entreno" in b else ""}"><b>{a}</b><span>{b.replace("**","")}</span></div>' for a, b in zip(hr[0], hr[1]))
def wk_movil():
    """Semana en filas por día (la tabla de 7 columnas no cabe en el móvil)."""
    out = ""
    for j, day in enumerate(wk[0][1:], start=1):
        cells = ""
        for r in wk[1:]:
            v = r[j]
            if v == "—": continue
            cells += f'<span class="{wcls(v)}"><small>{il(r[0]).replace(" (pre-entreno)", "")}</small>{v.replace("**","")}</span>'
        out += f'<div class="wd"><b>{day}</b><div>{cells}</div></div>'
    return f'<div class="weekm">{out}</div>'
WEEK = (wk_movil() if MOVIL else
        f'''<table class="week"><thead><tr>{"".join(f"<th>{h}</th>" for h in wk[0])}</tr></thead><tbody>{tb}</tbody></table>''')
page(f'''
<div class="hd">{anchor("Tu semana")}<div class="hd-k">{kicker("Tu semana")}</div><h2>{il(SEM_H[0])}</h2></div>
<p class="body">{il(paras(sub(sem, SEM_H[0]))[0])}</p>
{WEEK}
<div class="cards3">{minis}</div>
<div class="sub-h">{il(SEM_H[1])}</div>
<div class="tl">{tl}</div>
{"".join(note(q, "cal") for q in quotes(sub(sem, SEM_H[1]))[:1])}
''', n=4)

# ---------- 5. Recetas ----------
def parse_recipes(text):
    out = []
    for m in re.finditer(r"^### (\S+) · (.+?)$(.*?)(?=^### |\Z)", text, re.M | re.S):
        rid, name, body = m.group(1), m.group(2), m.group(3)
        meta = first([l for l in body.splitlines() if l.startswith("*") and "kcal" in l], f"la línea de datos de {rid}")
        mm = re.match(r"\*(.+?)\* · (.*?) · \*\*(.+?) kcal\*\* · (\d+) P · (\d+) C · (\d+) G", meta)
        if not mm: raise DocError(f"la línea de datos de {rid} no sigue el formato «*Subtítulo* · 10 min · sartén · **803 kcal** · 60 P · 86 C · 22 G»: {meta}")
        subt, tags, kc, P, C, G = mm.groups()
        tbs = tables(body)
        rows = tbs[0][1:] if tbs else []
        # Tablas extra de la receta (p. ej. «Ve variando los noodles»), con el párrafo en negrita que las presenta.
        xtit = [p for p in paras(body) if p.startswith("**")]
        extra = [(xtit[i] if i < len(xtit) else "", t) for i, t in enumerate(tbs[1:])]
        out.append(dict(id=rid, name=name, sub=subt, tags=[t.strip() for t in tags.split("·")],
                        kcal=kc, P=int(P), C=int(C), G=int(G), ing=rows,
                        steps=numbered(body), tips=quotes(body), extra=extra))
    return out

def extra_html(r):
    out = ""
    for tit, t in r.get("extra", []):
        li = "".join(f'<li><span>{il(row[0])}</span><b>{il(row[1]) if len(row) > 1 else ""}</b></li>' for row in t[1:])
        out += f'<h4 class="rc-x">{il(tit.rstrip(":"))}</h4><ul>{li}</ul>'
    return out

CONSEJO_RE = r"^Consejo:\s*"
def card(r):
    tags = "".join(f'<span class="chip">{ic(TAGICON.get(t, "clock"),12)} {t}</span>' for t in r["tags"])
    ings = "".join(f'<li><span>{il(a)}</span><b>{b}</b>{f"<em>{il(c)}</em>" if c else ""}</li>' for a, b, c in r["ing"])
    steps = "".join(f"<li>{il(s)}</li>" for s in r["steps"])
    tips = "".join(f'<div class="tip">{ic("check",13)} <span>{il(re.sub(CONSEJO_RE, "", t))}</span></div>' for t in r["tips"])
    return f'''<article class="rc" id="rc-{r['id']}">
  <header><div class="rc-id">{r['id']}</div><div class="rc-tt"><h3>{il(r['name'])}</h3><p>{il(r['sub'])}</p><div class="chips">{tags}</div></div>
  <div class="rc-ring">{ring(r,58,8)}<div><b>{r['kcal'].replace("≈ ","")}</b><span>kcal</span></div></div></header>
  <div class="rc-mac"><span><i style="background:{COL['P']}"></i>{r['P']} g proteína</span><span><i style="background:{COL['C']}"></i>{r['C']} g carbohidratos</span><span><i style="background:{COL['G']}"></i>{r['G']} g grasas</span></div>
  <div class="rc-body"><div class="rc-ing"><h4>Ingredientes</h4><ul>{ings}</ul>{extra_html(r)}</div>
  <div class="rc-st"><h4>Cómo se hace</h4><ol>{steps}</ol>{tips}</div></div>
</article>'''

# Secciones de recetas: cualquier «## NN · Nombre» con la línea «*… · elige 1 de N* · **kcal** · macros».
SECS = []
for m in re.finditer(r"^## (\d+) · (.+?)$", MD, re.M):
    num, title = m.group(1), m.group(2).strip()
    text = section(f"{num} · {title}")
    if re.search(r"^\*.+? · elige 1 de \d+\*", text, re.M): SECS.append((num, title, text))
if not SECS: raise DocError("no hay ninguna sección de recetas (línea «*Frase · elige 1 de 4* · **≈ 800 kcal** · 60 P · 85 C · 23 G»)")
pn = 5
for num, title, text in SECS:
    STAGE = f"{num} · {title}"
    icn = meal_icon(title)
    lead = first([l for l in text.splitlines() if l.startswith("*") and "elige" in l], "la línea «elige 1 de N»")
    lm = re.match(r"\*(.+?) · (elige 1 de \d+)\* · \*\*(.+?)\*\* · (.+)$", lead)
    if not lm: raise DocError(f"la cabecera no sigue el formato «*Frase · elige 1 de 4* · **≈ 800 kcal** · 60 P · 85 C · 23 G»: {lead}")
    rs = parse_recipes(text)
    if not rs: raise DocError("no hay recetas «### D1 · Nombre»")
    if MOVIL:  # móvil: portada de la toma con índice de opciones (enlaces) y una receta por página
        idx = "".join(f'''<a class="ix" href="#rc-{r['id']}"><span class="rc-id">{r['id']}</span><span class="ix-t"><b>{il(r['name'])}</b><em>{il(r['sub'])}</em></span><span class="ix-k">{r['kcal'].replace("≈ ","")}<small>kcal</small></span></a>''' for r in rs)
        head = (f'''<span id="sec{num}"></span><div class="mh"><div class="mh-i">{ic(icn,26,"#F3EDE3")}</div><div><div class="hd-k">{num} · Opciones de {title.lower()}</div>
<h2>{il(title)}</h2><p>{lm.group(1)} · {lm.group(2)}</p></div><div class="mh-t"><b>{lm.group(3)}</b><span>{lm.group(4)}</span></div></div>''')
        page(head + f'<div class="sub-h">Elige 1 de estas {len(rs)} opciones</div><div class="ixl">{idx}</div>' +
             "".join(card(r) for r in rs), "p-rec", n=pn)
        pn += (len(rs) + 1) // 2
        continue
    for k in range(0, len(rs), 2):
        head = (f'''<span id="sec{num}"></span><div class="mh"><div class="mh-i">{ic(icn,26,"#F3EDE3")}</div><div><div class="hd-k">{num} · Opciones de {title.lower()}</div>
<h2>{il(title)}</h2><p>{lm.group(1)} · {lm.group(2)}</p></div><div class="mh-t"><b>{lm.group(3)}</b><span>{lm.group(4)}</span></div></div>'''
                if k == 0 else f'<div class="mh2">{ic(icn,16)} {il(title)} · continuación</div>')
        page(head + "".join(card(r) for r in rs[k:k + 2]), "p-rec", n=pn); pn += 1

# ---------- Días especiales ----------
esp = section("08 · Días especiales")
def sp_block(h4, icon, layout="grid"):
    t = sub4(esp, h4)
    subtitle = [l for l in t.splitlines() if l.startswith("*")][0].strip("*")
    items = bullets(t)
    cells = ""
    for b in items:
        lab, rest = label_split(b)
        cells += f'<div><h4>{il(lab)}</h4><p>{il(rest)}</p></div>'
    cls = "sp-g" if len(items) == 3 else "sp-g sp-g2"
    return f'<div class="sp"><div class="sp-h">{ic(icon,22)} <b>{il(h4)}</b><span>{il(subtitle)}</span></div><div class="{cls}">{cells}</div></div>'

def h4full(prefix):
    return re.search(r"^#### (" + re.escape(prefix) + r".*?)$", esp, re.M).group(1)

# Bloques #### de la sección 08, en el orden del doc. Los que tienen P/C/G usan el diseño de raciones.
H4 = re.findall(r"^#### (.+?)$", esp, re.M)
def esp_icon(t):
    t = t.lower()
    for k, v in (("barbacoa", "grill"), ("sábado", "glass"), ("cena fuera", "glass"), ("domingo", "sun"),
                 ("casa", "home"), ("guardia", "fire"), ("turno", "fire"), ("viaje", "cal")):
        if k in t: return v
    return "cal"
def esp_html(h):
    t = sub4(esp, h)
    bl = bullets(t)
    labs = [label_split(b)[0].lower() for b in bl]
    if len(bl) == 3 and labs[0].startswith("prote") and labs[1].startswith("carbo"):
        hand = ""
        for k, b in zip("PCG", bl):
            lab, rest = label_split(b)
            hand += f'<div class="hd1"><div class="hb" style="background:{COL[k]}">{k}</div><b>{il(lab)}</b><p>{il(rest)}</p></div>'
        st = [l for l in t.splitlines() if l.startswith("*")]
        return f'<div class="sp"><div class="sp-h">{ic(esp_icon(h),22)} <b>{il(h)}</b><span>{il(st[0].strip("*")) if st else ""}</span></div><div class="hand">{hand}</div></div>'
    return sp_block(h, esp_icon(h))
# Cada «### » de la sección es un grupo con su título; cada grupo va en páginas de hasta 3 bloques «#### ».
groups_e = [(m.group(1).strip(), re.findall(r"^#### (.+?)$", m.group(2), re.M))
            for m in re.finditer(r"^### (.+?)$(.*?)(?=^### |\Z)", esp, re.M | re.S)]
if not groups_e: groups_e = [("Días especiales", H4)]
pages_e = [(t, hs[k:k + 3]) for t, hs in groups_e for k in range(0, len(hs), 3)]
qs = quotes(esp)
for i, (t, hs) in enumerate(pages_e):
    last = i == len(pages_e) - 1
    page(f'''
<div class="hd">{anchor("Días especiales")}<div class="hd-k">{kicker("Días especiales")}</div><h2>{il(t)}</h2></div>
{"".join(esp_html(h) for h in hs)}
{note(qs[-1], "heart") if last and qs else ""}
''', "p-esp", n=pn); pn += 1

# ---------- Suplementación ----------
sup = section("09 · Suplementación")
srows = table(sup)[1:]
sh = "".join(f'''<tr><td><b>{il(a)}</b><small>{il(b)}</small></td><td class="dose">{il(c)}</td><td>{il(d)}<small>{il(e)}</small></td></tr>''' for a, b, c, d, e in srows)
sd_icons = {"Desayuno": "sun", "Comida": "plate", "Cena": "moon", "Antes de dormir": "clock"}
sday = ""
for b in bullets(sup):
    lab, rest = label_split(b)
    sday += f'<div><div class="sd-i">{ic(sd_icons.get(lab, "pill"),18)}</div><b>{il(lab)}</b><span>{il(rest)}</span></div>'
olvido = first([p for p in paras(sup) if p.startswith("**¿Se te")], "el párrafo «**¿Se te olvida…?**»")
page(f'''
<div class="hd">{anchor("Suplementación")}<div class="hd-k">{kicker("Suplementación")}</div><h2>{il(h3s(sup)[0])}</h2></div>
<p class="body">{il(paras(sup)[0])}</p>
<table class="sup"><thead><tr><th>Suplemento</th><th>Dosis</th><th>Cuándo y cómo</th></tr></thead><tbody>{sh}</tbody></table>
<div class="sday">{sday}</div>
{note(olvido, "check")}
{"".join(note(q, "pill") for q in quotes(sup)[:1])}
''', "p-sup", n=pn); pn += 1

# ---------- Intercambios ----------
inter = section("10 · Intercambios")
it = table(inter)
cols = list(zip(*it))
ih = ""
for k, col in zip("PCG", cols):
    items = [c for c in col[1:] if c]
    ih += f'<div class="ex"><div class="ex-h" style="background:{COL[k]}">{il(col[0])}</div><ul>{"".join(f"<li>{il(x)}</li>" for x in items)}</ul></div>'
page(f'''
<div class="hd">{anchor("Intercambios")}<div class="hd-k">{kicker("Intercambios")}</div><h2>{il(h3s(inter)[0])}</h2></div>
<p class="body">{il(paras(inter)[0])}</p>
<div class="exg">{ih}</div>
{"".join(note(q, "swap") for q in quotes(inter))}
''', "p-int", n=pn); pn += 1

# ---------- Compra ----------
comp = section("11 · Lista de la compra")
crow = table(comp)[1:]
order = []
groups = {}
for s, p, q, f in crow:
    if s not in groups: order.append(s); groups[s] = []
    groups[s].append((p, q, f))
sicon = {"Carnicería": "plate", "Charcutería": "plate", "Congelados": "snow", "Lácteos y huevos": "drop", "Refrigerados": "drop",
         "Panadería": "leaf", "Despensa": "box", "Fruta y verdura": "leaf"}
lh = ""
for s in order:
    lh += f'<div class="sl"><h4>{ic(sicon.get(s, "cart"),14)} {il(s)}</h4><ul>' + "".join(
        f'<li><i class="cb"></i><span>{il(p)}<small>{il(f)}</small></span><b>{il(q)}</b></li>' for p, q, f in groups[s]) + '</ul></div>'
cintro = first(paras(comp), "el párrafo de introducción de la lista de la compra")
page(f'''
<div class="hd">{anchor("Lista de la compra")}<div class="hd-k">{kicker("Lista de la compra")}</div><h2>{il(h3s(comp)[0])}</h2></div>
<p class="body">{il(cintro)}</p>
<div class="shop">{lh}</div>
''', "p-shop", n=pn); pn += 1

# ---------- Seguimiento ----------
seg = section("12 · Seguimiento")
trk = ""
SEG_H = h3s(seg, 3)
for i, b in enumerate(numbered(sub(seg, SEG_H[0]))):
    m = re.match(r"\*\*(.+?)\*\*\s*(.*)", b)
    trk += f'<div class="tk"><div class="tk-n">{i+1}</div><b>{il(m.group(1).rstrip("."))}</b><p>{il(m.group(2))}</p></div>'
esp_t = sub(seg, SEG_H[1])
exp = "".join(f'<li><b>{il(label_split(b)[0])}</b> {il(label_split(b)[1])}</li>' for b in bullets(esp_t))
rev_icons = ["cal", "chart", "swap"]
rev = ""
for i, b in enumerate(bullets(sub(seg, SEG_H[2]))):
    lab, rest = label_split(b)
    rev += f'<div>{ic(rev_icons[i % 3],18)} <b>{il(lab)}</b><span>{il(rest)}</span></div>'
final = "".join(q.strip("*") for q in quotes(sub(seg, SEG_H[2]))[:1])
if not final:  # frase de cierre sin «>»: un párrafo en cursiva al final
    final = "".join(p.strip("*") for p in paras(sub(seg, SEG_H[2])) if re.match(r"^\*[^*].*\*$", p))
page(f'''
<div class="hd">{anchor("Seguimiento")}<div class="hd-k">{kicker("Seguimiento")}</div><h2>{il(SEG_H[0])}</h2></div>
<div class="trk">{trk}</div>
<div class="sub-h">{il(SEG_H[1])}</div>
<p class="body small">{il(paras(esp_t)[0])}</p>
<ul class="expl">{exp}</ul>
<div class="sub-h">{il(SEG_H[2])}</div>
<div class="rev">{rev}</div>
{f'<div class="end"><div class="end-q">{il(final)}</div></div>' if final else ""}
''', "p-seg", n=pn); pn += 1

# ---------- Índice visual (tablet y móvil) ----------
# Página 2: tarjetas con todos los apartados, cada una enlaza al suyo. En las tomas, cada código
# (D1, C2…) enlaza a su receta. Los números de página se rellenan en una segunda pasada (ver abajo).
IX_DESC = {"Tu estrategia": ("chart", "Tus datos, calorías y macros"),
           "Cómo funciona": ("leaf", "Bloques del día y reglas"),
           "Tu semana": ("cal", "Entrenos y horarios"),
           "Días especiales": ("glass", "Comidas fuera y otros días"),
           "Suplementación": ("pill", "Qué tomar y cuándo"),
           "Intercambios": ("swap", "Cambia un alimento por otro"),
           "Lista de la compra": ("cart", "Tu compra de la semana"),
           "Seguimiento": ("check", "Qué anotar y revisiones")}
SEC_T = {}   # número de sección → nombre (para la cabecera de cada página)
def ix_card(num, name):
    icn, desc = IX_DESC.get(name, ("plate", ""))
    return (f'<a class="xc" href="#sec{num}"><span class="xc-i">{ic(icn,17)}</span><span class="xc-n">{num}</span>'
            f'<b>{il(name)}</b><em>{il(desc)}</em><span class="xc-p">@@PG:sec{num}@@</span></a>')
def ix_toma(num, title, text):
    lead = [l for l in text.splitlines() if l.startswith("*") and "elige" in l][0]
    lm = re.match(r"\*(.+?) · (elige 1 de \d+)\* · \*\*(.+?)\*\* · (.+)$", lead)
    rs = parse_recipes(text)
    kc = re.sub(r"kcal.*", "kcal", lm.group(3))  # «≈ 600 kcal + postre» → «≈ 600 kcal»
    codes = "".join(f'<a class="xr-c" href="#rc-{r["id"]}">{r["id"]}</a>' for r in rs)
    return (f'<div class="xr"><a class="xr-h" href="#sec{num}"><span class="xr-i">{ic(meal_icon(title),18,"#F3EDE3")}</span>'
            f'<span class="xr-t"><b>{il(title)}</b><em>{len(rs)} opciones · {kc}</em></span>'
            f'<span class="xc-p">@@PG:sec{num}@@</span></a><div class="xr-cs">{codes}</div></div>')
if MOVIL:
    STAGE = "índice"
    tomas = {num for num, _, _ in SECS}
    first_toma = min(int(n) for n in tomas)
    antes, despues, rec = "", "", ""
    for m in re.finditer(r"^## (\d+) · (.+?)$", MD, re.M):
        num, title = m.group(1), m.group(2).strip()
        name = next((k for k in SECNUM if SECNUM[k] == num), title)
        SEC_T[num] = title if num in tomas else name
        if num in tomas:
            rec += ix_toma(num, title, next(t for n, _, t in SECS if n == num))
        elif int(num) < first_toma: antes += ix_card(num, name)
        else: despues += ix_card(num, name)
    pages.insert(1, f'''<section class="page p-ix" id="indice" style="page:ix">
<div class="hd"><div class="hd-k">Índice</div><h2>Qué hay en tu plan</h2></div>
<p class="body">Toca un apartado o el código de una receta para ir directo.</p>
<div class="ix-g">Para empezar</div><div class="xg">{antes}</div>
<div class="ix-g">Tus recetas</div><div class="xrg">{rec}</div>
<div class="ix-g">Día a día</div><div class="xg">{despues}</div>
</section>''')
    # Cabecera de cada página: «‹ Índice» a la izquierda y el apartado en el que estás a la derecha.
    # Cada apartado usa su propia página con nombre (@page sNN) para que el texto cambie solo.
    def _named(pg):
        m = re.search(r'id="sec(\d+)"', pg)
        return pg.replace('<section class="page ', f'<section style="page:s{m.group(1)}" class="page ', 1) if m else pg
    pages = pages[:2] + [_named(pg) for pg in pages[2:]]

# ---------- HTML + PDF ----------
STAGE = "generar el PDF"
def font(path):
    full = os.path.join(HERE, path)
    if not os.path.exists(full):
        raise DocError("faltan las fuentes. Ejecuta en _generador/: npm i @fontsource-variable/fraunces @fontsource-variable/dm-sans")
    return base64.b64encode(open(full, "rb").read()).decode()
FR = font("node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2")
FRI = font("node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-italic.woff2")
DM = font("node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2")
CSS = open(os.path.join(HERE, "estilo.css"), encoding="utf-8").read()
if MOVIL:
    css_esc = lambda x: x.replace("\\", "\\\\").replace('"', '\\"')
    CSS += open(os.path.join(HERE, "estilo_movil.css"), encoding="utf-8").read()
    if TABLET:
        CSS += open(os.path.join(HERE, "estilo_tablet.css"), encoding="utf-8").read()
    CSS += (f'@page{{@bottom-left{{content:"{css_esc(BRAND)}  ·  {css_esc(CLIENT)}"}}'
            f'@bottom-right{{content:counter(page)}}}}')
    CSS += '@page{@top-left{content:"‹  Índice"}}@page :first{@top-left{content:none}@top-right{content:none}}@page ix{@top-left{content:none}}'
    CSS += "".join(f'@page s{n}{{@top-right{{content:"{css_esc(n + "  ·  " + re.sub(r"[*_]", "", t))}"}}}}' for n, t in SEC_T.items())
    # Referencias «pág. N»: se sustituyen por el título del apartado al que apuntan.
    TIT = {}
    for pg in pages:
        m = re.search(r'id="pg(\d+)"', pg)
        h = re.search(r"<h2>(.*?)</h2>", pg, re.S) or re.search(r'class="mh2">.*?</svg>\s*(.*?) · continuación', pg, re.S)
        k = re.search(r'class="hd-k">\d+ · (.*?)</div>', pg)
        if m and h:
            t = re.sub(r"<[^>]+>", "", h.group(1)).strip()
            TIT[m.group(1)] = f"{k.group(1)}: {t}" if k and not k.group(1).startswith("Opciones") else t
    pages = [re.sub(r"@@XREF(\d+)@@", lambda m: f"«{TIT.get(m.group(1), 'ver índice')}»", pg) for pg in pages]
# En móvil cada receta debe caber en una página: se mide cada tarjeta con el ancho útil de la página
# y, si no cabe, se compacta por pasos (fit1: menos aire; fit2–fit3: letra algo menor, mínimo 8 pt).
FIT_JS = '''<script>
document.fonts.ready.then(function(){
  var W = "@@W@@mm", H = @@H@@ * 96 / 25.4;  // ancho y alto útiles de la página (página menos márgenes)
  var b = document.body, old = b.style.width; b.style.width = W;
  document.querySelectorAll(".p-rec .rc").forEach(function(c){
    ["fit1","fit2","fit3"].some(function(k){ if (c.offsetHeight <= H) return true; c.classList.add(k); return false; });
  });
  b.style.width = old;
});
</script>'''
# Ancho y alto útiles: móvil 100×216 mm y tablet 160×230 mm, menos los márgenes de @page.
FIT_JS = FIT_JS.replace("@@W@@", "132" if TABLET else "85").replace("@@H@@", "201" if TABLET else "193")
# En A4 las páginas tienen alto fijo: si el contenido de una página llega al pie, se compacta
# esa página por pasos (fit1: menos aire; fit2: medidas caseras en línea; fit3: letra a 8 pt).
FIT_JS_A4 = '''<script>
document.fonts.ready.then(function(){
  document.querySelectorAll(".page").forEach(function(p){
    var f = p.querySelector(".foot"); if (!f) return;
    function over(){
      var lim = f.getBoundingClientRect().top - 6, m = 0;
      p.querySelectorAll(".rc, .sl, .note, .rule, .blk, .sp, .tk, .end, .ph, .ex, table, .sday, .tl, .weekm, .week, .shop li").forEach(function(e){
        m = Math.max(m, e.getBoundingClientRect().bottom); });
      return m > lim;
    }
    ["fit1","fit2","fit3"].some(function(k){ if (!over()) return true; p.classList.add(k); return false; });
  });
});
</script>'''
html = f'''<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Plan nutricional · {CLIENT}</title>
<style>
@font-face{{font-family:"Fraunces";src:url(data:font/woff2;base64,{FR}) format("woff2");font-weight:100 900;}}
@font-face{{font-family:"Fraunces";font-style:italic;src:url(data:font/woff2;base64,{FRI}) format("woff2");font-weight:100 900;}}
@font-face{{font-family:"DM Sans";src:url(data:font/woff2;base64,{DM}) format("woff2");font-weight:100 1000;}}
{CSS}
</style></head><body class="{("movil tablet" if TABLET else "movil") if MOVIL else "a4"}">{"".join(pages)}{FIT_JS if MOVIL else FIT_JS_A4}</body></html>'''
def find_browser():
    cands = [ARGS.chrome, os.environ.get("CHROME"),
             "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
             "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
             "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
             "/Applications/Chromium.app/Contents/MacOS/Chromium",
             shutil.which("google-chrome"), shutil.which("chromium"), shutil.which("chromium-browser")]
    for c in cands:
        if c and os.path.exists(c): return c
    raise DocError('no encuentro Chrome, Brave, Edge ni Chromium. Instala uno o pasa --chrome "<ruta>"')

out = os.path.abspath(ARGS.out_pdf)
def render(html, pdf):
    # El HTML intermedio va a una carpeta temporal (o junto al PDF con --html).
    h = (os.path.splitext(out)[0] + ".html" if ARGS.html
         else os.path.join(tempfile.mkdtemp(prefix="plan_"), "plan.html"))
    open(h, "w", encoding="utf-8").write(html)
    res = subprocess.run([find_browser(), "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=10000",
                          f"--print-to-pdf={pdf}", "file://" + h], capture_output=True, text=True)
    if res.returncode != 0 or not os.path.exists(pdf):
        raise DocError("el navegador no pudo generar el PDF:\n" + res.stderr[-1500:])

if not MOVIL:
    render(html, out)
    print(f"OK · {len(pages)} páginas · {out}")
    sys.exit()

# Tablet y móvil, en dos pasadas: la 1.ª dice en qué página empieza cada apartado y la 2.ª pone esos
# números en el índice. Después se añaden los enlaces de la cabecera (Chrome no enlaza en el margen).
# pypdf se instala dentro del repo (_generador/pylib, fuera de git), nunca en el sistema.
PYLIB = os.path.join(HERE, "pylib")
sys.path.insert(0, PYLIB)
try:
    import pypdf
except ImportError:
    print("Instalando pypdf en _generador/pylib (solo la primera vez)…")
    for extra in ([], ["--break-system-packages"]):
        r_ = subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--target", PYLIB,
                             "-r", os.path.join(HERE, "requirements.txt")] + extra, capture_output=True, text=True)
        if r_.returncode == 0: break
    import importlib; importlib.invalidate_caches()
try:
    import pypdf
    from pypdf.generic import (DictionaryObject, NameObject, ArrayObject, FloatObject,
                               NumberObject, NullObject)
except ImportError:
    pypdf = None
    print("Aviso: no se ha podido instalar pypdf en _generador/pylib. El PDF sale sin números de página en el índice "
          "ni enlaces en la cabecera.")
if pypdf is None:
    render(re.sub(r"@@PG:\w+@@", "", html), out)
    print(f"OK · formato {FORMATO} · {out}")
    sys.exit()
def dest_pages(pdf):
    r = pypdf.PdfReader(pdf)
    return {k.lstrip("/"): r.get_destination_page_number(d) + 1 for k, d in r.named_destinations.items()}
tmp1 = os.path.join(tempfile.mkdtemp(prefix="plan_"), "pasada1.pdf")
render(re.sub(r"@@PG:\w+@@", "pág. 00", html), tmp1)
D = dest_pages(tmp1)
render(re.sub(r"@@PG:(\w+)@@", lambda m: f"pág. {D[m.group(1)]}" if m.group(1) in D else "", html), out)
D = dest_pages(out)
w = pypdf.PdfWriter(clone_from=out)
starts = sorted((p, k) for k, p in D.items() if re.fullmatch(r"sec\d+", k))
ix_page = D.get("indice", 2) - 1
MM = 72 / 25.4
top = (13 if TABLET else 9) * MM   # alto del margen superior, donde va la cabecera
for i, pg in enumerate(w.pages):
    if i <= ix_page: continue
    W_, H_ = float(pg.mediabox.width), float(pg.mediabox.height)
    cur = [k for p, k in starts if p - 1 <= i]
    links = [((0, H_ - top, W_ * .4, H_), ix_page)]
    if cur: links.append(((W_ * .45, H_ - top, W_, H_), D[cur[-1]] - 1))
    for rect, target in links:
        # Destino con referencia a la página (un número de página a secas no lo entienden todos los lectores).
        annot = w._add_object(DictionaryObject({
            NameObject("/Type"): NameObject("/Annot"), NameObject("/Subtype"): NameObject("/Link"),
            NameObject("/Rect"): ArrayObject([FloatObject(v) for v in rect]),
            NameObject("/Border"): ArrayObject([NumberObject(0)] * 3),
            NameObject("/Dest"): ArrayObject([w.pages[target].indirect_reference, NameObject("/XYZ"),
                                              NullObject(), NullObject(), NullObject()])}))
        if "/Annots" not in pg: pg[NameObject("/Annots")] = ArrayObject()
        pg["/Annots"].get_object().append(annot)
w.write(out)
print(f"OK · formato {FORMATO} · {len(w.pages)} páginas · {out}")
