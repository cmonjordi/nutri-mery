import { esquema as leerEsquema, generarMd, respuestasPorDefecto, nombreBonito } from "./anamnesis.js";
import { chips, calendario, escalas, frecuencia, opcionesDe, filasDe, contextoDe, noAplicaSi } from "./controles.js";

// Versión para el cliente: una pregunta cada vez, con lo que puede contestar él mismo
// (lo marcado en la plantilla con <!-- cliente: no --> no sale). Al final descarga el
// anamnesis_<nombre>.md o copia el texto. Nada se envía a ningún sitio.

const $ = s => document.querySelector(s);
const BORRADOR = "anamnesis-cliente";
let nodos = [], pasos = [], resp = {}, actual = -1;

function aviso(texto, error = false) {
  const a = $("#aviso"); a.textContent = texto; a.className = "aviso ver" + (error ? " error" : "");
  clearTimeout(a._t); a._t = setTimeout(() => a.className = "aviso", 3200);
}
const guardarBorrador = () => { try { localStorage.setItem(BORRADOR, JSON.stringify({ fecha: Date.now(), resp, actual })); } catch {} };
const CADUCA = 30 * 24 * 3600 * 1000; // el borrador se borra solo a los 30 días
const leerBorrador = () => {
  try {
    const b = JSON.parse(localStorage.getItem(BORRADOR) || "null");
    if (b && Date.now() - (b.fecha || 0) > CADUCA) { localStorage.removeItem(BORRADOR); return null; }
    return b;
  } catch { return null; }
};
const borrarTodo = () => { try { localStorage.removeItem(BORRADOR); } catch {} resp = respuestasPorDefecto(nodos); };
const el = (tag, cls, texto) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; };
function crecer(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }

// ---------------------------------------------------------------- pasos
const sinParentesis = t => t.replace(/\s*\(.*\)\s*$/, "");
const textoPregunta = n => n.meta?.["pregunta-cliente"] || sinParentesis(n.etiqueta);
const seccionCorta = t => t.split("·").slice(1).join("·").trim() || t;

function construirPasos() {
  const out = [];
  let sec = "", fuera = false;
  nodos.forEach((n, i) => {
    if (n.tipo === "seccion") { sec = n.meta?.["pregunta-cliente"] || seccionCorta(n.titulo); fuera = n.meta?.cliente === "no"; return; }
    if (fuera || n.meta?.cliente === "no") return;
    if (n.tipo === "pregunta") out.push({ tipo: "pregunta", nodo: n, sec });
    else if (n.tipo === "texto" && n.meta?.["pregunta-cliente"]) {
      // Un párrafo con pregunta-cliente seguido de frecuencias: un solo paso con todos los grupos.
      const grupo = [];
      for (let j = i + 1; nodos[j]?.tipo === "frecuencia"; j++) grupo.push(nodos[j]);
      if (grupo.length) out.push({ tipo: "frecuencias", titulo: n.meta["pregunta-cliente"], nodos: grupo, sec });
    } else if (n.tipo === "lista" && n.meta?.["pregunta-cliente"]) out.push({ tipo: "lista", nodo: n, sec });
  });
  return out;
}
function contexto() {
  const v = tipo => resp[nodos.find(n => n.meta?.tipo === tipo)?.clave] || "";
  return contextoDe(v("sexo"), v("edad"));
}
const aplica = p => !p.nodo || !noAplicaSi(p.nodo.meta?.si, contexto());
function siguienteVisible(desde, paso) {
  let i = desde + paso;
  while (i >= 0 && i < pasos.length && !aplica(pasos[i])) i += paso;
  return i;
}
const respondido = p => p.tipo === "frecuencias" ? p.nodos.some(n => String(resp[n.clave] || "").trim()) : !!String(resp[p.nodo.clave] || "").trim();

// ---------------------------------------------------------------- pantallas
function barra() {
  const vis = pasos.filter(aplica), hecho = actual < 0 ? 0 : actual >= pasos.length ? vis.length : vis.indexOf(pasos[actual]);
  $("#barra").style.width = (vis.length ? 100 * hecho / vis.length : 0) + "%";
}
function ir(i) {
  actual = i; if (i >= 0) guardarBorrador(); barra();
  if (i < 0) inicio(); else if (i >= pasos.length) final(); else paso(pasos[i]);
  window.scrollTo({ top: 0 });
}

function inicio() {
  const b = leerBorrador();
  const t = el("div", "tarjeta");
  t.append(el("h2", "grande", "Hola, antes de vernos"));
  t.append(el("p", "", "Estas preguntas me ayudan a preparar tu primera cita: tu día a día, tu salud, qué te gusta comer y cómo entrenas. Contesta lo que quieras; puedes saltarte cualquier pregunta y la vemos juntos en la consulta."));
  t.append(el("p", "suave", "Se tarda unos 15–20 minutos. Puedes dejarlo a medias: se va guardando solo en este navegador (en este móvil u ordenador) y sigues cuando quieras, también si lo cierras por error. Si lo abres desde otro dispositivo o en una ventana privada, empezará de cero."));
  const acc = el("div", "acciones");
  if (b?.resp && Object.values(b.resp).some(v => String(v || "").trim())) {
    const seguir = el("button", "btn principal", "Seguir donde lo dejé");
    seguir.onclick = () => ir(Math.min(Math.max(0, b.actual ?? 0), pasos.length));
    const cero = el("button", "btn texto", "Empezar de cero");
    cero.onclick = () => { if (confirm("¿Borrar lo que llevas escrito y empezar de cero?")) { borrarTodo(); ir(0); } };
    acc.append(seguir, cero);
  } else {
    const empezar = el("button", "btn principal", "Empezar"); empezar.onclick = () => ir(0);
    acc.append(empezar);
  }
  t.append(acc);
  t.append(el("p", "privado", "Tus respuestas no se envían a ningún sitio. Al terminar podrás descargar un archivo o copiar el texto, y eres tú quien me lo manda por WhatsApp o por email."));
  $("#pantalla").replaceChildren(t);
  acc.querySelector("button").focus();
}

function areaPara(clave, placeholder, multilinea) {
  const t = el("textarea"); t.rows = 1; t.value = resp[clave] ?? ""; t.placeholder = placeholder || "";
  t.addEventListener("input", () => { resp[clave] = t.value; crecer(t); guardarBorrador(); });
  t.addEventListener("keydown", e => {
    // Enter = siguiente; en las preguntas largas (varias líneas), Ctrl/Cmd + Enter.
    const sigue = multilinea ? e.metaKey || e.ctrlKey : !e.shiftKey;
    if (e.key === "Enter" && sigue && !e.isComposing) { e.preventDefault(); adelante(); }
  });
  requestAnimationFrame(() => crecer(t));
  if (multilinea) t.style.minHeight = "96px";
  return t;
}

function paso(p) {
  const t = el("div", "tarjeta");
  const vis = pasos.filter(aplica);
  const secs = [...new Set(vis.map(x => x.sec))], n = vis.indexOf(p) + 1;
  const pr = el("div", "progreso");
  const bloque = el("span"); bloque.append(el("b", "", `Bloque ${secs.indexOf(p.sec) + 1} de ${secs.length}`));
  pr.append(bloque, el("span", "", `Pregunta ${n} de ${vis.length} · ${Math.round(100 * (n - 1) / vis.length)} %`));
  t.append(pr, el("div", "seccion", p.sec));
  let primero, largo = false;
  if (p.tipo === "frecuencias") {
    t.append(el("h2", "", p.titulo));
    for (const n of p.nodos) {
      const g = el("div", "grupo"), et = el("strong", "", n.etiqueta);
      if (n.detalle) et.append(el("small", "", n.detalle.replace(/^\(|\)$/g, "")));
      const a = areaPara(n.clave, "Qué alimentos");
      g.append(et, frecuencia(a), a); t.append(g);
      primero ??= a;
    }
  } else {
    const n = p.nodo, tipo = n.meta?.tipo || "";
    t.append(el("h2", "", textoPregunta(n)));
    largo = p.tipo === "lista" || /Recordatorio/.test(n.etiqueta);
    const a = areaPara(n.clave, n.meta?.["ayuda-cliente"] ?? n.meta?.ayuda, largo);
    if (/^fecha|^edad$/.test(tipo)) { const f = el("div", "con-calendario"); f.append(a, calendario(tipo, a)); t.append(f); }
    else t.append(a);
    const esc = tipo.match(/^escala-(\d+)$/);
    if (esc) t.append(escalas(+esc[1], filasDe(n), a));
    const ops = opcionesDe(n, true);
    if (ops.length) t.append(chips(ops, a, tipo === "sexo"));
    primero = a;
  }
  const acc = el("div", "acciones");
  const atras = el("button", "btn texto", "← Atrás"); atras.onclick = () => ir(siguienteVisible(actual, -1));
  const omitir = el("button", "btn claro", "Omitir"); omitir.onclick = () => ir(siguienteVisible(actual, 1));
  const sig = el("button", "btn principal", "Siguiente"); sig.onclick = adelante;
  acc.append(atras, el("span", "hueco"), omitir, sig);
  t.append(acc, el("div", "pista", largo ? "Ctrl + Enter para seguir" : "Enter para seguir · Mayús + Enter para otra línea"));
  $("#pantalla").replaceChildren(t);
  primero?.focus();
}
const adelante = () => ir(siguienteVisible(actual, 1));

// ---------------------------------------------------------------- final
function nombreCliente() {
  const n = nodos.find(x => x.tipo === "pregunta" && /^Nombre y apellidos/.test(x.etiqueta));
  return String(resp[n?.clave] || "").trim().split(/\s+/).filter(Boolean).join(" ");
}
const md = () => generarMd(nodos, resp, nombreBonito(nombreCliente() || "Sin nombre"));
function nombreArchivo() {
  const n = nombreCliente().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9ñ]+/g, "_").replace(/^_|_$/g, "");
  return `anamnesis${n ? "_" + n : ""}.md`;
}

function final() {
  const t = el("div", "tarjeta");
  const vis = pasos.filter(aplica), hechas = vis.filter(respondido).length;
  t.append(el("h2", "grande", "¡Listo, gracias!"));
  t.append(el("p", "", `Has contestado ${hechas} de ${vis.length} preguntas. Lo que falte lo vemos en la cita. Revisa el resumen si quieres (pulsa una pregunta para cambiarla) y mándamelo como prefieras:`));
  const acc = el("div", "acciones");
  const bajar = el("button", "btn principal", "Descargar archivo");
  bajar.onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md()], { type: "text/markdown;charset=utf-8" }));
    a.download = nombreArchivo(); a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    aviso("Descargado: mándamelo por WhatsApp o por email");
  };
  const copiar = el("button", "btn", "Copiar texto");
  copiar.onclick = async () => {
    try { await navigator.clipboard.writeText(md()); aviso("Copiado: pégalo en un mensaje y envíamelo"); }
    catch {
      const ta = el("textarea"); ta.value = md(); document.body.append(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove();
      aviso(ok ? "Copiado: pégalo en un mensaje y envíamelo" : "No se ha podido copiar; usa «Descargar archivo»", !ok);
    }
  };
  acc.append(bajar, copiar);
  t.append(acc);
  t.append(el("p", "suave", "Con el archivo: adjúntalo en WhatsApp o en un email. Con el texto: pégalo tal cual en el mensaje."));

  const r = el("div", "resumen");
  vis.forEach(p => {
    const b = el("button", respondido(p) ? "" : "vacia");
    const q = p.tipo === "frecuencias" ? "Frecuencia de consumo" : textoPregunta(p.nodo);
    const v = p.tipo === "frecuencias"
      ? p.nodos.filter(n => String(resp[n.clave] || "").trim()).map(n => `${n.etiqueta}: ${resp[n.clave].trim()}`).join("\n")
      : String(resp[p.nodo.clave] || "").trim();
    b.append(el("b", "", q), el("span", "", v || "Sin contestar"));
    b.onclick = () => ir(pasos.indexOf(p));
    r.append(b);
  });
  t.append(el("h2", "", "Resumen"), r);
  const vuelta = el("div", "acciones");
  const atras = el("button", "btn texto", "← Atrás"); atras.onclick = () => ir(siguienteVisible(pasos.length, -1));
  const borrar = el("button", "btn texto", "Borrar mis respuestas de este navegador");
  borrar.onclick = () => { if (confirm("¿Borrar todas las respuestas guardadas en este navegador? Asegúrate de haber descargado o copiado antes el archivo.")) { borrarTodo(); ir(-1); aviso("Respuestas borradas"); } };
  vuelta.append(atras, borrar);
  t.append(vuelta);
  t.append(el("p", "privado", "Tus respuestas siguen solo en este navegador. Cuando me las hayas mandado, puedes borrarlas con el botón de abajo, sobre todo si usas un móvil u ordenador que no es tuyo."));
  $("#pantalla").replaceChildren(t);
  bajar.focus();
}

// ---------------------------------------------------------------- arranque
(async () => {
  try {
    nodos = leerEsquema(await (await fetch("plantilla_anamnesis.md", { cache: "no-cache" })).text());
  } catch { $("#pantalla").replaceChildren(el("div", "tarjeta", "No se ha podido cargar el cuestionario. Vuelve a intentarlo en un rato.")); return; }
  pasos = construirPasos();
  resp = Object.assign(respuestasPorDefecto(nodos), leerBorrador()?.resp || {});
  ir(-1);
})();
