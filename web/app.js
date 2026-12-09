import { esquema as leerEsquema, leerRespuestas, generarMd, respuestasPorDefecto, nombreBonito, nombreCarpetaValido } from "./anamnesis.js";
import { SEP, escribirEn, alternarOpcion, chips, calendario, escalas, frecuencia, botonesNo, opcionesDe, filasDe,
         valorInicial, contextoDe, noAplicaSi } from "./controles.js";

// Dos formas de guardar:
//  · Chrome, Brave o Edge en el ordenador: se elige una vez la carpeta `personas/` y la web
//    lee y escribe directamente `personas/<cliente>/anamnesis.md`.
//  · Safari, móvil u otros: «Abrir .md» para cargar uno y «Guardar» lo descarga.
// Nada se envía a ningún servidor.

const $ = s => document.querySelector(s);
const CON_CARPETA = "showDirectoryPicker" in window;
let esquema = [], cliente = "", respuestas = {}, cambios = false, carpeta = null;

// ---------------------------------------------------------------- avisos y estado
function aviso(texto, error = false) {
  const a = $("#aviso"); a.textContent = texto; a.className = "aviso ver" + (error ? " error" : "");
  clearTimeout(a._t); a._t = setTimeout(() => a.className = "aviso" + (error ? " error" : ""), 3600);
}
let tBorrador;
function marcarCambio(v = true) {
  cambios = v;
  $("#estado").textContent = v ? "Cambios sin guardar" : "";
  progreso();
  if (v && cliente) {
    clearTimeout(tBorrador);
    tBorrador = setTimeout(volcarBorrador, 400);
  }
}
function volcarBorrador() {
  if (!cliente || !cambios) return;
  try { localStorage.setItem("borrador:" + cliente, JSON.stringify({ fecha: Date.now(), respuestas })); } catch {}
}
// Al cerrar o salir de la pestaña, se guarda ya, sin esperar al retardo.
window.addEventListener("pagehide", () => { clearTimeout(tBorrador); volcarBorrador(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { clearTimeout(tBorrador); volcarBorrador(); } });
const CADUCA = 30 * 24 * 3600 * 1000; // los borradores se borran solos a los 30 días
function borradoresPendientes() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith("borrador:")) continue;
      let b = null; try { b = JSON.parse(localStorage.getItem(k)); } catch {}
      if (!b?.respuestas || Date.now() - (b.fecha || 0) > CADUCA) { localStorage.removeItem(k); i--; continue; }
      out.push({ nombre: k.slice(9), fecha: b.fecha });
    }
  } catch {}
  return out.sort((a, b) => b.fecha - a.fecha);
}
const borrarBorrador = () => { clearTimeout(tBorrador); localStorage.removeItem("borrador:" + cliente); };
function crecer(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }

// ---------------------------------------------------------------- carpeta (File System Access)
const idb = (modo, fn) => new Promise((ok, ko) => {
  const r = indexedDB.open("anamnesis", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("kv");
  r.onerror = () => ko(r.error);
  r.onsuccess = () => {
    const tx = r.result.transaction("kv", modo), st = tx.objectStore("kv");
    const q = fn(st); tx.oncomplete = () => ok(q?.result); tx.onerror = () => ko(tx.error);
  };
});
const recordarCarpeta = h => idb("readwrite", st => st.put(h, "carpeta"));
const carpetaRecordada = () => idb("readonly", st => st.get("carpeta")).catch(() => null);

async function permiso(h, pedir) {
  const o = { mode: "readwrite" };
  if ((await h.queryPermission(o)) === "granted") return true;
  return pedir && (await h.requestPermission(o)) === "granted";
}

async function usarCarpeta(h) {
  carpeta = h;
  $("#carpeta").textContent = "Carpeta: " + h.name;
  const nombres = [];
  for await (const [n, e] of h.entries()) if (e.kind === "directory" && !/^[._]/.test(n)) nombres.push(n);
  nombres.sort((a, b) => a.localeCompare(b, "es"));
  rellenarClientes(nombres);
  if (h.name !== "personas") aviso(`Has elegido «${h.name}». Lo normal es elegir la carpeta personas.`);
}

async function leerDeCarpeta(nombre) {
  try {
    const d = await carpeta.getDirectoryHandle(nombre);
    const f = await (await d.getFileHandle("anamnesis.md")).getFile();
    return await f.text();
  } catch { return null; }
}

async function guardarEnCarpeta(nombre, md) {
  const d = await carpeta.getDirectoryHandle(nombre, { create: true });
  const anterior = await leerDeCarpeta(nombre);
  if (anterior !== null && anterior !== md) await escribir(d, ".anamnesis_anterior.md", anterior);
  await escribir(d, "anamnesis.md", md);
}
async function escribir(dir, nombre, texto) {
  const w = await (await dir.getFileHandle(nombre, { create: true })).createWritable();
  await w.write(texto); await w.close();
}

function descargar(md) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
  a.download = "anamnesis.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- formulario
function partir(et) {
  const m = et.match(/^(.*?)\s*(\(.*\))\s*$/);
  return m && m[1] ? [m[1], m[2]] : [et, ""];
}
function etiquetaHTML(et) {
  const [a, b] = partir(et);
  const e = document.createElement("span"); e.textContent = a;
  if (b) { const s = document.createElement("small"); s.textContent = " " + b; e.append(s); }
  return e;
}
const quitarNegrita = t => t.replace(/\*\*(.+?)\*\*/g, "$1");

function areaTexto(clave, valor, placeholder = "") {
  const t = document.createElement("textarea");
  t.rows = 1; t.value = valor ?? ""; t.placeholder = placeholder;
  t.addEventListener("input", () => {
    respuestas[clave] = t.value; crecer(t);
    t.closest(".campo")?.classList.toggle("lleno", !!t.value.trim());
    marcarCambio();
  });
  requestAnimationFrame(() => crecer(t));
  return t;
}
function campo(id, etiqueta, area) {
  const c = document.createElement("div"); c.className = "campo"; c.dataset.campo = "1";
  area.id = id;
  if (etiqueta) { const l = document.createElement("label"); l.htmlFor = id; l.append(etiqueta); c.append(l); }
  c.append(area);
  c.classList.toggle("lleno", !!area.value.trim());
  return c;
}

// ---------------------------------------------------------------- qué se ve
// Lo que no aplica (según sexo y edad) se oculta, salvo con «Mostrar todo». Se sigue guardando vacío.
function contexto() {
  const v = sel => document.querySelector(`[data-dato="${sel}"] textarea`)?.value || "";
  return contextoDe(v("sexo"), v("edad"));
}
const noAplica = (c, ctx) => noAplicaSi(c.dataset.si, ctx);
function filtrar() {
  const ctx = contexto();
  const todo = $("#mostrarTodo")?.checked, vacias = $("#soloVacias")?.checked;
  const q = ($("#buscar")?.value || "").trim().toLocaleLowerCase("es").normalize("NFD").replace(/\p{M}/gu, "");
  const norm = x => x.toLocaleLowerCase("es").normalize("NFD").replace(/\p{M}/gu, "");
  let ocultas = 0;
  document.querySelectorAll("section.tarjeta").forEach(sec => {
    let alguna = false;
    sec.querySelectorAll("[data-campo]").forEach(c => {
      const na = noAplica(c, ctx);
      if (na) ocultas++;
      const texto = norm((c._etiqueta || c.querySelector(":scope > label"))?.textContent || "");
      const valor = c.querySelector("textarea")?.value.trim();
      const ver = (!na || todo) && (!vacias || !valor || c === document.activeElement?.closest(".campo")) && (!q || texto.includes(q));
      c.classList.toggle("oculta", !ver); c.classList.toggle("no-aplica", na);
      c._etiqueta?.classList.toggle("oculta", !ver);
      alguna ||= ver;
    });
    // Notas sueltas, subtítulos y checklists: solo sin filtros.
    const filtro = vacias || q;
    sec.querySelectorAll(":scope > .nota, :scope > .subtitulo").forEach(e => e.classList.toggle("oculta", !!filtro));
    sec.classList.toggle("oculta", !!filtro && !alguna && !sec.querySelector(".check, .anadir"));
  });
  const mt = $("#mostrarTodoCaja"); if (mt) mt.hidden = !ocultas;
  progreso();
}

// ---------------------------------------------------------------- nota rápida
let anadirFuera = null, anadirPendiente = null;
const notaTexto = $("#notaTexto"), notaDestino = $("#notaDestino");
notaDestino.onclick = () => {
  const p = notaDestino.dataset.destino !== "pendiente";
  notaDestino.dataset.destino = p ? "pendiente" : "fuera";
  notaDestino.textContent = p ? "→ Pendiente de confirmar" : "→ Fuera de guion";
  notaTexto.focus();
};
notaTexto.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  const v = notaTexto.value.trim();
  if (!v) return;
  const pend = notaDestino.dataset.destino === "pendiente", fn = pend ? anadirPendiente : anadirFuera;
  if (!fn) return aviso("Esta plantilla no tiene ese apartado", true);
  fn(v); notaTexto.value = "";
  aviso(`Apuntado en «${pend ? "Pendiente de confirmar" : "Fuera de guion"}»`);
});

function pintar() {
  anadirFuera = anadirPendiente = null;
  const main = $("#formulario"); main.innerHTML = "";
  const nav = $("#indice");
  nav.innerHTML = `<div class="filtros">
      <input type="search" id="buscar" placeholder="Buscar pregunta…" autocomplete="off">
      <label><input type="checkbox" id="soloVacias"> Solo vacías</label>
      <label id="mostrarTodoCaja" hidden title="Ciclo, embarazo, menopausia o datos del tutor"><input type="checkbox" id="mostrarTodo"> Mostrar todo</label>
    </div><div class="barra"><i id="barra"></i></div>`;
  ["#buscar", "#soloVacias", "#mostrarTodo"].forEach(id => nav.querySelector(id).addEventListener("input", filtrar));
  let tarjeta = null, frec = null, n = 0;

  esquema.forEach((nodo, i) => {
    if (nodo.tipo !== "frecuencia") frec = null;
    if (nodo.tipo === "seccion") {
      n++;
      tarjeta = document.createElement("section"); tarjeta.className = "tarjeta"; tarjeta.id = "s" + n;
      const [num, ...resto] = nodo.titulo.split("·");
      const h = document.createElement("h2"), sp = document.createElement("span");
      sp.textContent = num.trim(); h.append(sp, resto.join("·").trim());
      tarjeta.append(h); main.append(tarjeta);
      const a = document.createElement("a"); a.href = "#s" + n; a.dataset.sec = "s" + n;
      const t = document.createElement("span"); t.textContent = nodo.titulo;
      const c = document.createElement("span"); c.className = "cuenta";
      a.append(t, c); nav.append(a);
    } else if (nodo.tipo === "texto") {
      const d = document.createElement("div");
      const m = nodo.texto.match(/^\*\*(.+?)\*\*\s*(.*)$/);
      if (m) {
        d.className = "subtitulo"; d.textContent = m[1];
        if (m[2]) { const s = document.createElement("small"); s.textContent = " " + quitarNegrita(m[2]); d.append(s); }
      } else { d.className = "nota"; d.textContent = quitarNegrita(nodo.texto); }
      tarjeta.append(d);
    } else if (nodo.tipo === "pregunta") {
      const tipo = nodo.meta?.tipo || "";
      const t = areaTexto(nodo.clave, respuestas[nodo.clave], nodo.meta?.ayuda || "");
      const c = campo("c" + i, etiquetaHTML(nodo.etiqueta), t);
      if (/^fecha|^edad$/.test(tipo)) {
        const f = document.createElement("div"); f.className = "con-calendario";
        t.replaceWith(f); f.append(t, calendario(tipo, t));
      }
      const esc = tipo.match(/^escala-(\d+)$/);
      if (esc) c.append(escalas(+esc[1], filasDe(nodo), t));
      const ops = opcionesDe(nodo);
      if (ops.length) c.append(chips(ops, t, tipo === "sexo"));
      c.prepend(botonesNo(t));
      if (nodo.meta?.si) c.dataset.si = nodo.meta.si.trim().toLowerCase();
      if (tipo === "sexo" || tipo === "edad") { c.dataset.dato = tipo; t.addEventListener("input", filtrar); }
      tarjeta.append(c);
    } else if (nodo.tipo === "frecuencia") {
      if (!frec) { frec = document.createElement("div"); frec.className = "frecuencias"; tarjeta.append(frec); }
      const l = document.createElement("label"); l.htmlFor = "c" + i; l.textContent = nodo.etiqueta;
      if (nodo.detalle) { const s = document.createElement("small"); s.textContent = nodo.detalle; l.append(s); }
      const t = areaTexto(nodo.clave, respuestas[nodo.clave], "Qué alimentos");
      const c = campo("c" + i, null, t);
      c.prepend(frecuencia(t));
      c._etiqueta = l;
      frec.append(l, c);
    } else if (nodo.tipo === "lista") {
      const et = document.createElement("span"); et.textContent = "Notas";
      const s = document.createElement("small"); s.textContent = " (una por línea)"; et.append(s);
      const t = areaTexto(nodo.clave, respuestas[nodo.clave], "Cada línea será una viñeta"); t.style.minHeight = "90px";
      anadirFuera ??= texto => escribirEn(t, (t.value.trim() ? t.value.replace(/\s+$/, "") + "\n" : "") + texto);
      tarjeta.append(campo("c" + i, et, t));
    } else if (nodo.tipo === "checklist") {
      const caja = document.createElement("div");
      if (!Array.isArray(respuestas[nodo.clave])) respuestas[nodo.clave] = [];
      const lista = respuestas[nodo.clave];
      const fila = item => {
        const f = document.createElement("div"); f.className = "check";
        const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!item.hecho;
        const tx = document.createElement("input"); tx.type = "text"; tx.value = item.texto || ""; tx.placeholder = "Algo pendiente de confirmar";
        tx.classList.toggle("hecho", cb.checked);
        const x = document.createElement("button"); x.className = "quitar"; x.textContent = "×"; x.title = "Quitar";
        cb.onchange = () => { item.hecho = cb.checked; tx.classList.toggle("hecho", cb.checked); marcarCambio(); };
        tx.oninput = () => { item.texto = tx.value; marcarCambio(); };
        tx.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); nuevo(); } };
        x.onclick = () => { lista.splice(lista.indexOf(item), 1); f.remove(); marcarCambio(); };
        f.append(cb, tx, x); caja.append(f); return tx;
      };
      const nuevo = () => { const it = { hecho: false, texto: "" }; lista.push(it); fila(it).focus(); };
      anadirPendiente = texto => { const it = { hecho: false, texto }; lista.push(it); fila(it); marcarCambio(); };
      lista.forEach(fila);
      const b = document.createElement("button"); b.className = "anadir"; b.textContent = "+ Añadir"; b.onclick = nuevo;
      tarjeta.append(caja, b);
    }
  });
  filtrar();
  vigilarIndice();
}

function progreso() {
  let total = 0, llenos = 0;
  document.querySelectorAll("section.tarjeta").forEach(s => {
    const campos = [...s.querySelectorAll("[data-campo]")].filter(c => !c.classList.contains("no-aplica"));
    const ll = campos.filter(c => c.querySelector("textarea")?.value.trim()).length;
    total += campos.length; llenos += ll;
    const a = document.querySelector(`nav a[data-sec="${s.id}"]`);
    if (a) {
      a.querySelector(".cuenta").textContent = campos.length ? `${ll}/${campos.length}` : "";
      a.classList.toggle("completa", campos.length > 0 && ll === campos.length);
    }
  });
  const b = $("#barra"); if (b) b.style.width = (total ? 100 * llenos / total : 0) + "%";
}

function vigilarIndice() {
  const obs = new IntersectionObserver(es => {
    const vis = es.filter(e => e.isIntersecting);
    if (vis.length) document.querySelectorAll("nav a").forEach(a => a.classList.toggle("activa", a.dataset.sec === vis[0].target.id));
  }, { rootMargin: "-90px 0px -70% 0px" });
  document.querySelectorAll("section.tarjeta").forEach(s => obs.observe(s));
}

// ---------------------------------------------------------------- clientes
function rellenarClientes(nombres, seleccion = "") {
  const s = $("#cliente"); s.innerHTML = "";
  s.append(new Option("— Elige —", ""));
  const conBorrador = new Set(borradoresPendientes().map(b => b.nombre));
  [...new Set([...nombres, ...conBorrador])].sort((a, b) => a.localeCompare(b, "es")).forEach(c =>
    s.append(new Option(conBorrador.has(c) ? c + " · borrador sin guardar" : c, c)));
  s.append(new Option("+ Cliente nuevo…", "__nuevo__"));
  s.value = seleccion; s.dataset.prev = seleccion;
}
function asegurarOpcion(nombre) {
  const s = $("#cliente");
  if (![...s.options].some(o => o.value === nombre)) s.insertBefore(new Option(nombre, nombre), s.lastElementChild);
  s.value = nombre; s.dataset.prev = nombre;
}

function abrir(nombre, textoMd, origen, auto = false) {
  cliente = nombre;
  respuestas = respuestasPorDefecto(esquema);
  if (textoMd) Object.assign(respuestas, leerRespuestas(textoMd, esquema));
  else for (const n of esquema) if (n.tipo === "pregunta" && !respuestas[n.clave]) respuestas[n.clave] = valorInicial(n.meta?.tipo);
  const b = JSON.parse(localStorage.getItem("borrador:" + nombre) || "null");
  let recuperado = false;
  if (b && (auto || confirm(`Hay un borrador de ${nombre} sin guardar (${new Date(b.fecha).toLocaleString("es-ES")}). ¿Recuperarlo?`))) {
    respuestas = b.respuestas; recuperado = true;
  } else if (b) borrarBorrador();
  pintar();
  marcarCambio(recuperado);
  $("#guardar").disabled = $("#ver").disabled = $("#isak").disabled = false;
  $("#nota").hidden = false;
  aviso(recuperado ? "Borrador recuperado" : textoMd ? `Cargada la anamnesis de ${nombre}${origen ? " (" + origen + ")" : ""}` : `Anamnesis nueva para ${nombre}`);
  window.scrollTo({ top: 0 });
}

$("#cliente").addEventListener("change", async e => {
  const s = e.target, prev = s.dataset.prev || "";
  if (cambios && !confirm("Hay cambios sin guardar. ¿Cambiar de cliente igualmente?")) { s.value = prev; return; }
  let v = s.value;
  clearTimeout(tBorrador); volcarBorrador(); // se guarda el borrador del cliente que se deja
  try {
    if (v === "__nuevo__") {
      const escrito = prompt("Nombre y apellido del cliente (será el nombre de su carpeta):");
      if (!escrito) { s.value = prev; return; }
      v = nombreCarpetaValido(escrito);
      asegurarOpcion(v);
    }
    s.dataset.prev = v;
    if (!v) return;
    abrir(v, carpeta ? await leerDeCarpeta(v) : null);
  } catch (err) { aviso(err.message, true); s.value = prev; s.dataset.prev = prev; }
});

// «Abrir .md»: sirve en cualquier navegador (también en el móvil).
$("#abrirMd").onclick = () => $("#archivo").click();
$("#archivo").onchange = async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  importar(await f.text(), f.name);
};

// «Pegar respuestas»: el texto que copia el cliente en /cliente (o cualquier anamnesis.md).
$("#pegar").onclick = () => { $("#pegado").value = ""; $("#pegarDlg").showModal(); $("#pegado").focus(); };
$("#pegarCancelar").onclick = () => $("#pegarDlg").close();
$("#pegarOk").onclick = () => {
  const texto = $("#pegado").value;
  if (!texto.trim()) return;
  $("#pegarDlg").close();
  importar(texto, "texto pegado");
};

// Con un cliente abierto, se combinan las respuestas con lo que ya hay; si no, se abre como antes.
function importar(texto, origen) {
  if (cliente && confirm(`¿Añadir estas respuestas a la anamnesis de ${cliente} que tienes abierta?\n\nNo se borra nada de lo que ya hay. (Cancelar = abrirla como otro cliente)`)) {
    return combinar(leerRespuestas(texto, esquema), origen);
  }
  if (cambios && !confirm("Hay cambios sin guardar. ¿Abrir otra anamnesis igualmente?")) return;
  const titulo = texto.match(/^# Anamnesis · (.+)$/m)?.[1];
  const propuesto = titulo && !/^sin nombre$/i.test(titulo.trim()) ? titulo.trim().toLowerCase() : "";
  const escrito = prompt("¿De qué cliente es? (nombre de su carpeta)", propuesto);
  if (!escrito) return;
  try { const v = nombreCarpetaValido(escrito); asegurarOpcion(v); abrir(v, texto, origen); }
  catch (err) { aviso(err.message, true); }
}

const lineas = v => String(v || "").split("\n").map(x => x.trim()).filter(Boolean);
function combinar(nuevas, origen) {
  const def = respuestasPorDefecto(esquema), conflictos = [];
  let anadidas = 0;
  for (const n of esquema) {
    if (!n.clave || !(n.clave in nuevas)) continue;
    if (n.tipo === "checklist") {
      const ya = (respuestas[n.clave] ||= []);
      for (const it of nuevas[n.clave]) if (!ya.some(x => x.texto.trim() === it.texto.trim())) { ya.push(it); anadidas++; }
      continue;
    }
    const mia = String(respuestas[n.clave] ?? "").trim(), suya = String(nuevas[n.clave] ?? "").trim();
    if (!suya || mia === suya) continue;
    if (!mia || mia === String(def[n.clave] ?? "").trim()) { respuestas[n.clave] = suya; anadidas++; continue; }
    if (n.tipo === "lista") {
      const ya = lineas(mia), extra = lineas(suya).filter(x => !ya.includes(x));
      if (extra.length) { respuestas[n.clave] = [...ya, ...extra].join("\n"); anadidas++; }
      continue;
    }
    conflictos.push({ n, mia, suya });
  }
  const terminar = () => {
    pintar(); marcarCambio(true);
    aviso(`Añadidas ${anadidas} respuestas${origen ? " (" + origen + ")" : ""}. Revisa y guarda.`);
  };
  if (!conflictos.length) return terminar();
  // Conflictos: por defecto se juntan las dos respuestas; se puede elegir otra cosa en cada una.
  const lista = $("#conflictosLista"); lista.innerHTML = "";
  for (const c of conflictos) {
    const d = document.createElement("div"); d.className = "conflicto";
    const h = document.createElement("strong"); h.textContent = c.n.etiqueta;
    const a = document.createElement("p"); a.innerHTML = "<b>Lo tuyo:</b> "; a.append(c.mia);
    const b = document.createElement("p"); b.innerHTML = "<b>Del cliente:</b> "; b.append(c.suya);
    const s = document.createElement("select");
    s.append(new Option("Juntar las dos", "juntar"), new Option("Mantener lo mío", "mia"), new Option("Usar lo del cliente", "suya"));
    c.sel = s;
    d.append(h, a, b, s); lista.append(d);
  }
  $("#conflictosOk").onclick = () => {
    for (const c of conflictos) {
      const v = c.sel.value;
      if (v === "suya") respuestas[c.n.clave] = c.suya;
      else if (v === "juntar") respuestas[c.n.clave] = c.mia + (/\n/.test(c.mia + c.suya) ? "\n" : SEP) + c.suya;
      if (v !== "mia") anadidas++;
    }
    $("#conflictos").close();
    terminar();
  };
  $("#conflictos").showModal();
}

// ---------------------------------------------------------------- PDF de ISAK
// Se lee en el navegador con pdf.js (copiado en pdfjs/); el PDF no se sube a ningún sitio.
let pdfjs = null;
async function cargarPdfjs() {
  if (!pdfjs) {
    pdfjs = await import("./pdfjs/pdf.min.js");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs/pdf.worker.min.js", location.href).href;
  }
  return pdfjs;
}
const DESTINOS_ISAK = [
  { k: "fecha", titulo: "Fecha de la antropometría", nodo: n => /^Fecha de la antropometría/.test(n.etiqueta) },
  { k: "sexo", titulo: "Sexo", nodo: n => n.meta?.tipo === "sexo", soloVacio: true },
  { k: "edad", titulo: "Edad", nodo: n => n.meta?.tipo === "edad", soloVacio: true },
  { k: "actual", titulo: "Antropometría actual", nodo: n => /^Antropometría actual/.test(n.etiqueta) },
  { k: "perimetros", titulo: "Perímetros y diámetros", nodo: n => /^Perímetros y diámetros/.test(n.etiqueta) },
  { k: "anterior", titulo: "Antropometría anterior y comparación", nodo: n => /^Antropometría anterior/.test(n.etiqueta) },
];
$("#isak").onclick = () => $("#archivoPdf").click();
$("#isakCancelar").onclick = () => $("#isakDlg").close();
$("#archivoPdf").onchange = async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f || !cliente) return;
  let textos;
  try {
    aviso("Leyendo el PDF…");
    const [lib, { leerIsak, textosIsak }] = await Promise.all([cargarPdfjs(), import("./isak.js")]);
    textos = textosIsak(await leerIsak(lib, new Uint8Array(await f.arrayBuffer())));
  } catch (err) { return aviso("No se ha podido leer el PDF: " + err.message, true); }
  const filas = [];
  for (const d of DESTINOS_ISAK) {
    const v = textos[d.k], i = esquema.findIndex(d.nodo);
    if (!v || i < 0) continue;
    const ahora = String(respuestas[esquema[i].clave] ?? "").trim();
    if (ahora === v.trim() || (d.soloVacio && ahora)) continue;
    filas.push({ ...d, v, i, ahora });
  }
  if (!filas.length) return aviso(textos.actual ? "Los datos del PDF ya están en la anamnesis" : "No he encontrado datos de ISAKMetry en este PDF", !textos.actual);
  const lista = $("#isakLista"); lista.innerHTML = "";
  for (const r of filas) {
    const d = document.createElement("label"); d.className = "isak-fila";
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !r.ahora; r.cb = cb;
    const t = document.createElement("div");
    const h = document.createElement("strong"); h.textContent = r.titulo + (r.ahora ? " · sustituir lo que hay" : "");
    const nuevo = document.createElement("p"); nuevo.textContent = r.v;
    t.append(h, nuevo);
    if (r.ahora) { const a = document.createElement("p"); a.className = "ahora"; a.textContent = "Ahora: " + r.ahora; t.append(a); }
    d.append(cb, t); lista.append(d);
  }
  $("#isakOk").onclick = () => {
    let n = 0;
    for (const r of filas) if (r.cb.checked) { escribirEn(document.getElementById("c" + r.i), r.v); n++; }
    $("#isakDlg").close();
    aviso(n ? `ISAK: ${n} respuestas rellenadas. Revisa y guarda.` : "No se ha cambiado nada");
  };
  $("#isakDlg").showModal();
};

async function guardar() {
  if (!cliente) return;
  const md = generarMd(esquema, respuestas, nombreBonito(cliente));
  try {
    if (carpeta && await permiso(carpeta, true)) {
      await guardarEnCarpeta(cliente, md);
      aviso(`Guardado en ${carpeta.name}/${cliente}/anamnesis.md`);
    } else {
      descargar(md);
      aviso(`Descargado anamnesis.md: muévelo a personas/${cliente}/`);
    }
    borrarBorrador();
    const op = [...$("#cliente").options].find(o => o.value === cliente); if (op) op.textContent = cliente;
    marcarCambio(false);
    $("#estado").textContent = "Guardado " + new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  } catch (err) { aviso("No se ha podido guardar: " + err.message, true); }
}
$("#guardar").onclick = guardar;
document.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); guardar(); } });

$("#ver").onclick = () => { $("#vistaTexto").textContent = generarMd(esquema, respuestas, nombreBonito(cliente)); $("#vista").showModal(); };
$("#cerrar").onclick = () => $("#vista").close();
window.addEventListener("beforeunload", e => { if (cambios) { e.preventDefault(); e.returnValue = ""; } });

$("#carpeta").onclick = async () => {
  try {
    let h = await carpetaRecordada();
    if (!(h && await permiso(h, true))) {
      h = await window.showDirectoryPicker({ id: "personas", mode: "readwrite" });
      await recordarCarpeta(h);
    }
    await usarCarpeta(h);
  } catch (err) { if (err.name !== "AbortError") aviso(err.message, true); }
};

// ---------------------------------------------------------------- arranque
(async () => {
  try {
    esquema = leerEsquema(await (await fetch("plantilla_anamnesis.md", { cache: "no-cache" })).text());
  } catch { aviso("No se ha podido cargar la plantilla", true); return; }
  rellenarClientes([]);
  if (CON_CARPETA) {
    $("#carpeta").hidden = false;
    $("#ayuda").textContent = "Pulsa «Elegir carpeta personas» y elige la carpeta personas de tu ordenador. Después, elige el cliente: si ya tiene anamnesis, se cargan sus respuestas, y al guardar se escribe en su carpeta.";
    const h = await carpetaRecordada();
    if (h && await permiso(h, false)) await usarCarpeta(h);
    else if (h) $("#carpeta").textContent = "Abrir carpeta " + h.name;
  } else {
    $("#ayuda").textContent = "En este navegador no se puede escribir en carpetas: elige «Cliente nuevo…» o «Abrir .md» para cargar uno, y al guardar se descargará el anamnesis.md para que lo muevas a la carpeta del cliente.";
  }
  // Si se recargó o se cerró la pestaña a medias, se retoma el último borrador.
  const pend = borradoresPendientes()[0];
  if (pend && !cliente) { asegurarOpcion(pend.nombre); abrir(pend.nombre, "", "", true); }
})();
