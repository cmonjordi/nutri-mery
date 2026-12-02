// Controles del formulario que comparten la web de Eya (app.js) y la del cliente (cliente.js):
// chips, calendario, escalas, frecuencias y «No / No aplica». Todos escriben en un <textarea>,
// que sigue siendo editable a mano.

// Opciones rápidas: cada chip se añade al texto (separado por « · ») y, si ya está, se quita.
export const SEP = " · ";
export const trozos = v => String(v || "").split(/\s*·\s*/).map(x => x.trim()).filter(Boolean);
export const igual = (a, b) => a.localeCompare(b, "es", { sensitivity: "base" }) === 0;
export function alternarOpcion(valor, opcion) {
  const t = trozos(valor);
  const i = t.findIndex(x => igual(x, opcion));
  if (i >= 0) t.splice(i, 1); else t.push(opcion);
  return t.join(SEP);
}
export function escribirEn(t, valor) {
  t.value = valor;
  t.dispatchEvent(new Event("input", { bubbles: true }));
}
export function chips(opciones, t, unica = false) {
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
export const aTexto = d => `${dos(d.getDate())}-${dos(d.getMonth() + 1)}-${d.getFullYear()}`;   // dd-mm-aaaa
const aISO = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const RE_FECHA = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/;
export function leerFecha(v) {
  const m = String(v || "").match(RE_FECHA);
  if (!m) return null;
  const d = new Date(+m[3], m[2] - 1, +m[1]);
  return isNaN(d) || d.getDate() !== +m[1] ? null : d;
}
const hoy = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
function proximoLunes() { const d = hoy(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d; }
export function edadEn(nac, ref = hoy()) {
  let e = ref.getFullYear() - nac.getFullYear();
  if (ref.getMonth() < nac.getMonth() || (ref.getMonth() === nac.getMonth() && ref.getDate() < nac.getDate())) e--;
  return e;
}
const textoEdad = d => `${aTexto(d)} · ${edadEn(d)} años`;
export const valorInicial = tipo => tipo === "fecha-hoy" ? aTexto(hoy()) : tipo === "fecha-lunes" ? aTexto(proximoLunes()) : "";

// Calendario al lado del cuadro: escribe la fecha (o fecha y edad) y deja el resto del texto.
export function calendario(tipo, t) {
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
export function escalas(max, filas, t) {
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
export function frecuencia(t) {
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

// En la web del cliente se usan «opciones-cliente» si las hay.
export const opcionesDe = (nodo, paraCliente = false) =>
  (paraCliente && nodo.meta?.["opciones-cliente"] ? nodo.meta["opciones-cliente"] : nodo.meta?.opciones || "").split("|").map(x => x.trim()).filter(Boolean);

// «No» / «No aplica» de un clic (si ya está escrito, lo quita).
export function botonesNo(t) {
  const d = document.createElement("div"); d.className = "rapidos";
  for (const o of ["No", "No aplica"]) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = o; b.tabIndex = -1;
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { escribirEn(t, alternarOpcion(t.value, o)); t.focus(); };
    d.append(b);
  }
  return d;
}

const listaMeta = v => String(v || "").split("|").map(x => x.trim()).filter(Boolean);
export const filasDe = nodo => listaMeta(nodo.meta?.filas);

// Lo que no aplica según el sexo y la edad (<!-- si: mujer --> / <!-- si: menor -->).
export function contextoDe(sexo, nacimiento) {
  const hombre = /^\s*(hombre|var[oó]n|masculino|h)\b/i.test(sexo || "");
  const tn = String(nacimiento || ""), m = tn.match(/(\d+)\s*años/), f = leerFecha(tn);
  const edad = m ? +m[1] : f ? edadEn(f) : null;
  return { hombre, adulto: edad !== null && edad >= 18 };
}
export const noAplicaSi = (si, ctx) => {
  si = String(si || "").trim().toLowerCase();
  return (si === "mujer" && ctx.hombre) || (si === "menor" && ctx.adulto);
};
