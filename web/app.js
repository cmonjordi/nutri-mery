import { esquema as leerEsquema, leerRespuestas, generarMd, respuestasPorDefecto, nombreBonito, nombreCarpetaValido } from "./anamnesis.js";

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
    tBorrador = setTimeout(() => localStorage.setItem("borrador:" + cliente, JSON.stringify({ fecha: Date.now(), respuestas })), 400);
  }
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
// Opciones rápidas: cada chip se añade al texto (separado por « · ») y, si ya está, se quita.
const SEP = " · ";
const trozos = v => String(v || "").split(/\s*·\s*/).map(x => x.trim()).filter(Boolean);
const igual = (a, b) => a.localeCompare(b, "es", { sensitivity: "base" }) === 0;
function alternarOpcion(valor, opcion) {
  const t = trozos(valor);
  const i = t.findIndex(x => igual(x, opcion));
  if (i >= 0) t.splice(i, 1); else t.push(opcion);
  return t.join(SEP);
}
function escribirEn(t, valor) {
  t.value = valor;
  t.dispatchEvent(new Event("input", { bubbles: true }));
}
function chips(opciones, t, unica = false) {
  const fila = document.createElement("div"); fila.className = "chips";
  const marcar = () => {
    const t0 = trozos(t.value);
    fila.querySelectorAll("button").forEach(b => b.classList.toggle("on", t0.some(x => igual(x, b.textContent))));
  };
  for (const o of opciones) {
    const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = o;
    b.tabIndex = -1;
    b.onmousedown = e => e.preventDefault(); // que el foco siga en el cuadro de texto
    b.onclick = () => { escribirEn(t, unica ? (igual(t.value.trim(), o) ? "" : o) : alternarOpcion(t.value, o)); t.focus(); };
    fila.append(b);
  }
  t.addEventListener("input", marcar);
  marcar();
  return fila;
}
// ---------------------------------------------------------------- campos especiales
const dos = n => String(n).padStart(2, "0");
const aTexto = d => `${dos(d.getDate())}-${dos(d.getMonth() + 1)}-${d.getFullYear()}`;   // dd-mm-aaaa
const aISO = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const RE_FECHA = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/;
function leerFecha(v) {
  const m = String(v || "").match(RE_FECHA);
  if (!m) return null;
  const d = new Date(+m[3], m[2] - 1, +m[1]);
  return isNaN(d) || d.getDate() !== +m[1] ? null : d;
}
const hoy = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
function proximoLunes() { const d = hoy(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d; }
function edadEn(nac, ref = hoy()) {
  let e = ref.getFullYear() - nac.getFullYear();
  if (ref.getMonth() < nac.getMonth() || (ref.getMonth() === nac.getMonth() && ref.getDate() < nac.getDate())) e--;
  return e;
}
const textoEdad = d => `${aTexto(d)} · ${edadEn(d)} años`;
const valorInicial = tipo => tipo === "fecha-hoy" ? aTexto(hoy()) : tipo === "fecha-lunes" ? aTexto(proximoLunes()) : "";

// Calendario al lado del cuadro: escribe la fecha (o fecha y edad) y deja el resto del texto.
function calendario(tipo, t) {
  const c = document.createElement("input"); c.type = "date"; c.className = "calendario";
  c.title = tipo === "edad" ? "Elegir la fecha de nacimiento (calcula la edad)" : "Elegir en el calendario";
  const sinc = () => { const d = leerFecha(t.value); c.value = d ? aISO(d) : ""; };
  c.onchange = () => {
    if (!c.value) return;
    const [a, m, d] = c.value.split("-").map(Number), f = new Date(a, m - 1, d);
    const nuevo = tipo === "edad" ? textoEdad(f) : aTexto(f);
    const resto = t.value.replace(tipo === "edad" ? /^\s*\d{1,2}[-/.]\d{1,2}[-/.]\d{4}(\s*·\s*\d+\s*años)?/ : RE_FECHA, "").replace(/^\s*·\s*/, "").trim();
    escribirEn(t, resto && !RE_FECHA.test(resto) ? `${nuevo}${SEP}${resto}` : nuevo);
  };
  t.addEventListener("input", sinc); sinc();
  return c;
}

// Escalas: botones 1–10 (o 1–5) que escriben «7/10»; con filas, «Desayuno 7/10 · Comida 5/10…».
function escalas(max, filas, t) {
  const caja = document.createElement("div"); caja.className = "escalas";
  const reDe = f => new RegExp(`^${f ? f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s+" : ""}(\\d+)\\s*/\\s*${max}$`, "i");
  const pintarFila = f => {
    const fila = document.createElement("div"); fila.className = "escala";
    if (f) { const e = document.createElement("span"); e.textContent = f; fila.append(e); }
    for (let n = 1; n <= max; n++) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.tabIndex = -1;
      b.onmousedown = e => e.preventDefault();
      b.onclick = () => {
        const t0 = trozos(t.value), re = reDe(f), i = t0.findIndex(x => re.test(x));
        const nuevo = `${f ? f + " " : ""}${n}/${max}`;
        if (i >= 0) { if (+t0[i].match(re)[1] === n) t0.splice(i, 1); else t0[i] = nuevo; }
        else {
          // Detrás de la última puntuación de otra fila (para que queden juntas), o al principio.
          let j = -1;
          t0.forEach((x, k) => { if (new RegExp(`\\d+\\s*/\\s*${max}$`).test(x)) j = k; });
          t0.splice(j + 1, 0, nuevo);
        }
        escribirEn(t, t0.join(SEP));
      };
      fila.append(b);
    }
    caja.append(fila);
    return () => {
      const v = trozos(t.value).map(x => x.match(reDe(f))).find(Boolean);
      fila.querySelectorAll("button").forEach(b => b.classList.toggle("on", !!v && +v[1] === +b.textContent));
    };
  };
  const marcas = (filas.length ? filas : [""]).map(pintarFila);
  const marcar = () => marcas.forEach(m => m());
  t.addEventListener("input", marcar); marcar();
  return caja;
}

// Frecuencia de consumo: Nunca · Mes · Semana · Día + número de veces; el texto de detrás son los alimentos.
const RE_VECES = /^(nunca|(\d+)\s*\/\s*(mes|semana|día|dia))$/i;
function frecuencia(t) {
  const caja = document.createElement("div"); caja.className = "veces";
  const num = document.createElement("input"); num.type = "number"; num.min = 1; num.max = 99; num.value = 1; num.title = "Veces";
  const botones = ["Nunca", "Mes", "Semana", "Día"].map(p => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = p; b.tabIndex = -1;
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => poner(b.classList.contains("on") ? null : p);
    return b;
  });
  const actual = () => { const t0 = trozos(t.value); return t0.length && RE_VECES.test(t0[0]) ? t0[0].match(RE_VECES) : null; };
  function poner(p) {
    const t0 = trozos(t.value);
    if (actual()) t0.shift();
    if (p) t0.unshift(p === "Nunca" ? "Nunca" : `${Math.max(1, +num.value || 1)}/${p.toLowerCase()}`);
    escribirEn(t, t0.join(SEP));
  }
  const PERIODO = { mes: "Mes", semana: "Semana", "día": "Día", dia: "Día" };
  num.oninput = () => { const m = actual(); if (m?.[3]) poner(PERIODO[m[3].toLowerCase()]); };
  const marcar = () => {
    const m = actual(), p = !m ? "" : m[2] ? m[3].toLowerCase().replace("dia", "día") : "nunca";
    botones.forEach(b => b.classList.toggle("on", b.textContent.toLowerCase() === p));
    if (m?.[2]) num.value = m[2];
    num.disabled = !m?.[2];
  };
  t.addEventListener("input", marcar); marcar();
  const veces = document.createElement("label"); veces.className = "num"; veces.append(num, " veces");
  caja.append(...botones, veces);
  return caja;
}

const opcionesDe = nodo => (nodo.meta?.opciones || "").split("|").map(x => x.trim()).filter(Boolean);

function campo(id, etiqueta, area) {
  const c = document.createElement("div"); c.className = "campo"; c.dataset.campo = "1";
  area.id = id;
  if (etiqueta) { const l = document.createElement("label"); l.htmlFor = id; l.append(etiqueta); c.append(l); }
  c.append(area);
  c.classList.toggle("lleno", !!area.value.trim());
  return c;
}

// «No» / «No aplica» de un clic (si ya está escrito, lo quita).
function botonesNo(t) {
  const d = document.createElement("div"); d.className = "rapidos";
  for (const o of ["No", "No aplica"]) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = o; b.tabIndex = -1;
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { escribirEn(t, alternarOpcion(t.value, o)); t.focus(); };
    d.append(b);
  }
  return d;
}

// ---------------------------------------------------------------- qué se ve
// Lo que no aplica (según sexo y edad) se oculta, salvo con «Mostrar todo». Se sigue guardando vacío.
function contexto() {
  const v = sel => document.querySelector(`[data-dato="${sel}"] textarea`)?.value || "";
  const hombre = /^\s*(hombre|var[oó]n|masculino|h)\b/i.test(v("sexo"));
  const tn = v("edad"), m = tn.match(/(\d+)\s*años/), f = leerFecha(tn);
  const edad = m ? +m[1] : f ? edadEn(f) : null;
  return { hombre, adulto: edad !== null && edad >= 18 };
}
function noAplica(c, ctx) {
  const si = c.dataset.si;
  return (si === "mujer" && ctx.hombre) || (si === "menor" && ctx.adulto);
}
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
      if (esc) c.append(escalas(+esc[1], (nodo.meta?.filas || "").split("|").map(x => x.trim()).filter(Boolean), t));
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
  nombres.forEach(c => s.append(new Option(c, c)));
  s.append(new Option("+ Cliente nuevo…", "__nuevo__"));
  s.value = seleccion; s.dataset.prev = seleccion;
}
function asegurarOpcion(nombre) {
  const s = $("#cliente");
  if (![...s.options].some(o => o.value === nombre)) s.insertBefore(new Option(nombre, nombre), s.lastElementChild);
  s.value = nombre; s.dataset.prev = nombre;
}

function abrir(nombre, textoMd, origen) {
  cliente = nombre;
  respuestas = respuestasPorDefecto(esquema);
  if (textoMd) Object.assign(respuestas, leerRespuestas(textoMd, esquema));
  else for (const n of esquema) if (n.tipo === "pregunta" && !respuestas[n.clave]) respuestas[n.clave] = valorInicial(n.meta?.tipo);
  const b = JSON.parse(localStorage.getItem("borrador:" + nombre) || "null");
  let recuperado = false;
  if (b && confirm(`Hay un borrador de ${nombre} sin guardar (${new Date(b.fecha).toLocaleString("es-ES")}). ¿Recuperarlo?`)) {
    respuestas = b.respuestas; recuperado = true;
  } else if (b) borrarBorrador();
  pintar();
  marcarCambio(recuperado);
  $("#guardar").disabled = $("#ver").disabled = false;
  $("#nota").hidden = false;
  aviso(recuperado ? "Borrador recuperado" : textoMd ? `Cargada la anamnesis de ${nombre}${origen ? " (" + origen + ")" : ""}` : `Anamnesis nueva para ${nombre}`);
  window.scrollTo({ top: 0 });
}

$("#cliente").addEventListener("change", async e => {
  const s = e.target, prev = s.dataset.prev || "";
  if (cambios && !confirm("Hay cambios sin guardar. ¿Cambiar de cliente igualmente?")) { s.value = prev; return; }
  let v = s.value;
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
  if (cambios && !confirm("Hay cambios sin guardar. ¿Abrir otro archivo igualmente?")) return;
  const texto = await f.text();
  const titulo = texto.match(/^# Anamnesis · (.+)$/m)?.[1];
  const propuesto = titulo ? titulo.trim().toLowerCase() : "";
  const escrito = prompt("¿De qué cliente es? (nombre de su carpeta)", propuesto);
  if (!escrito) return;
  try { const v = nombreCarpetaValido(escrito); asegurarOpcion(v); abrir(v, texto, f.name); }
  catch (err) { aviso(err.message, true); }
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
})();
