// Plantilla de anamnesis ⇄ formulario ⇄ anamnesis.md
// Funciones puras: se usan en el navegador (index.html) y en las pruebas con Node.

const RE_Q = /^\*\*(.+?)\*\*\s*$/;              // **Pregunta**
const RE_PARA_BOLD = /^\*\*(.+?)\*\*\s+\S/;       // **Título** (explicación)
const RE_FREQ = /^- \*\*(.+?)\*\*(.*?):\s*(.*)$/; // - **Grupo** (ej.): respuesta
const RE_CHECK = /^- \[( |x|X)\]\s?(.*)$/;
// Metadatos de la plantilla para la web: <!-- opciones: A | B -->, <!-- ayuda: … -->, <!-- tipo: … -->…
// Van debajo de la pregunta (o del título de sección) y nunca salen en el .md del cliente.
const RE_META = /^\s*<!--\s*([\w-]+)\s*:\s*(.*?)\s*-->\s*$/;
const RE_COMENTARIO = /^\s*<!--.*-->\s*$/;

const esEstructura = l =>
  RE_COMENTARIO.test(l) || l.startsWith("## ") || RE_Q.test(l) || RE_FREQ.test(l) || l.startsWith("- ") || RE_PARA_BOLD.test(l);

/** Convierte el texto de la plantilla en la lista de nodos del formulario. */
export function esquema(plantilla) {
  const lineas = plantilla.replace(/\r/g, "").split("\n");
  const nodos = [], vistos = {};
  let seccion = null, i = 0;
  const clave = base => {
    vistos[base] = (vistos[base] || 0) + 1;
    return vistos[base] === 1 ? base : `${base} #${vistos[base]}`;
  };
  // Lo que hay antes del primer ## (título e instrucciones) no va al formulario.
  while (i < lineas.length && !lineas[i].startsWith("## ")) i++;

  const meta = (n, l) => {
    const m = l.match(RE_META);
    if (!m || !n) return;
    n.meta ??= {};
    const k = m[1].toLowerCase();
    n.meta[k] = k === "antes" && n.meta[k] ? [].concat(n.meta[k], m[2]) : m[2];
  };

  while (i < lineas.length) {
    const l = lineas[i];
    let m;
    if (RE_COMENTARIO.test(l)) {
      // Un metadato se aplica al último nodo (pregunta, frecuencia, sección, texto o lista).
      meta(nodos[nodos.length - 1], l);
      i++;
    } else if (l.startsWith("## ")) {
      seccion = l.slice(3).trim();
      nodos.push({ tipo: "seccion", titulo: seccion });
      i++;
    } else if ((m = l.match(RE_Q))) {
      const etiqueta = m[1].trim();
      const n = { tipo: "pregunta", clave: clave("q:" + etiqueta), etiqueta };
      i++;
      const resp = [];
      while (i < lineas.length && (RE_COMENTARIO.test(lineas[i]) || !esEstructura(lineas[i]))) {
        if (RE_COMENTARIO.test(lineas[i])) meta(n, lineas[i++]);
        else resp.push(lineas[i++]);
      }
      n.defecto = resp.join("\n").trim();
      nodos.push(n);
    } else if ((m = l.match(RE_FREQ))) {
      nodos.push({ tipo: "frecuencia", clave: clave("f:" + m[1].trim()), etiqueta: m[1].trim(),
                   detalle: m[2].trim(), defecto: m[3].trim() });
      i++;
    } else if (RE_CHECK.test(l)) {
      const items = [];
      while (i < lineas.length && (m = lineas[i].match(RE_CHECK))) {
        if (m[2].trim()) items.push({ hecho: m[1] !== " ", texto: m[2].trim() });
        i++;
      }
      nodos.push({ tipo: "checklist", clave: clave("c:" + seccion), defecto: items });
    } else if (l.startsWith("- ")) {
      const items = [];
      while (i < lineas.length && lineas[i].startsWith("-") && !RE_FREQ.test(lineas[i])) {
        if (lineas[i].slice(1).trim()) items.push(lineas[i].slice(1).trim());
        i++;
      }
      nodos.push({ tipo: "lista", clave: clave("l:" + seccion), defecto: items.join("\n") });
    } else {
      if (l.trim()) nodos.push({ tipo: "texto", texto: l.trim() });
      i++;
    }
  }
  return nodos;
}

/** Saca las respuestas de una anamnesis ya escrita, emparejándolas con la plantilla. */
export function leerRespuestas(texto, nodos) {
  const preguntas = {}, frecs = {}, porSeccion = {};
  const textos = new Set();
  let sec = null;
  for (const n of nodos) {
    if (n.tipo === "pregunta" && !n.clave.includes("#")) {
      preguntas[n.etiqueta] = n.clave;
      // <!-- antes: … -->: etiqueta antigua, para leer anamnesis escritas con una plantilla anterior.
      for (const a of [].concat(n.meta?.antes ?? [])) preguntas[a] ??= n.clave;
    }
    else if (n.tipo === "frecuencia") frecs[n.etiqueta] = n.clave;
    else if (n.tipo === "texto") textos.add(n.texto);
    else if (n.tipo === "seccion") sec = n.titulo;
    else if (n.tipo === "lista" || n.tipo === "checklist") (porSeccion[sec] ??= {})[n.tipo] = n.clave;
  }
  // Párrafos de la plantilla que empiezan en negrita: se reconocen por su parte en negrita.
  const prefijos = [...textos].map(t => t.match(/^\*\*.+?\*\*/)?.[0]).filter(Boolean);
  const numSec = t => t.split("·")[0].trim();
  const secsPlantilla = Object.fromEntries(Object.keys(porSeccion).map(s => [numSec(s), s]));

  const resp = {}, sueltas = [], extra = [];
  let actual = null;
  sec = null;
  const cerrar = () => {
    if (!actual) return;
    const valor = actual.buf.join("\n").trim();
    if (actual.clave) resp[actual.clave] = valor;
    else if (valor) extra.push(`**${actual.etiqueta}**: ${valor.replace(/\s*\n\s*/g, " ")}`);
    actual = null;
  };

  for (const l of texto.replace(/\r/g, "").split("\n")) {
    let m;
    if (l.startsWith("# ") || RE_COMENTARIO.test(l)) continue;
    if (l.startsWith("## ")) {
      cerrar();
      const t = l.slice(3).trim();
      sec = secsPlantilla[numSec(t)] ?? t;
      continue;
    }
    if ((m = l.match(RE_Q))) {
      cerrar();
      const et = m[1].trim();
      actual = { clave: preguntas[et], etiqueta: et, buf: [] };
      continue;
    }
    if ((m = l.match(RE_FREQ)) && frecs[m[1].trim()]) {
      cerrar();
      resp[frecs[m[1].trim()]] = m[3].trim();
      continue;
    }
    if (textos.has(l.trim()) || prefijos.some(p => l.trim().startsWith(p))) { cerrar(); continue; }
    if (actual) { actual.buf.push(l); continue; }
    // Fuera de una pregunta: listas de notas y checklists de su sección.
    const destino = porSeccion[sec] || {};
    const mc = l.match(RE_CHECK);
    if (mc && destino.checklist) {
      if (mc[2].trim()) (resp[destino.checklist] ??= []).push({ hecho: mc[1] !== " ", texto: mc[2].trim() });
    } else if (l.startsWith("-") && destino.lista) {
      if (l.slice(1).trim()) resp[destino.lista] = ((resp[destino.lista] || "") + "\n" + l.slice(1).trim()).trim();
    } else if (l.trim()) {
      sueltas.push(l.trim());
    }
  }
  cerrar();

  // Lo que no encaja en la plantilla actual no se pierde: va a «Fuera de guion».
  const perdidas = [...extra, ...sueltas];
  const lista = nodos.find(n => n.tipo === "lista")?.clave;
  if (perdidas.length && lista) resp[lista] = ((resp[lista] || "") + "\n" + perdidas.join("\n")).trim();
  return resp;
}

/** Escribe el anamnesis.md con el mismo formato que la plantilla. */
export function generarMd(nodos, resp, nombre) {
  const out = [`# Anamnesis · ${nombre}`, ""];
  nodos.forEach((n, i) => {
    if (n.tipo === "seccion") out.push(`## ${n.titulo}`, "");
    else if (n.tipo === "texto") out.push(n.texto, "");
    else if (n.tipo === "pregunta") {
      const v = String(resp[n.clave] ?? "").trim();
      // Vacía = dos líneas en blanco, como la plantilla; con respuesta, debajo.
      out.push(`**${n.etiqueta}**`, ...(v ? [v, ""] : ["", ""]));
    } else if (n.tipo === "frecuencia") {
      const v = String(resp[n.clave] ?? "").split(/\s+/).filter(Boolean).join(" ");
      out.push(`- **${n.etiqueta}**${n.detalle ? " " + n.detalle : ""}:${v ? " " + v : ""}`);
      if (nodos[i + 1]?.tipo !== "frecuencia") out.push("");
    } else if (n.tipo === "lista") {
      const items = String(resp[n.clave] ?? "").split("\n").map(x => x.trim().replace(/^-\s*/, "")).filter(Boolean);
      out.push(...(items.length ? items.map(x => `- ${x}`) : ["- "]), "");
    } else if (n.tipo === "checklist") {
      const items = (resp[n.clave] || []).filter(x => String(x.texto || "").trim());
      out.push(...(items.length ? items.map(x => `- [${x.hecho ? "x" : " "}] ${x.texto.trim()}`) : ["- [ ] "]), "");
    }
  });
  while (out.length && out[out.length - 1] === "") out.pop();
  return out.join("\n") + "\n";
}

/** Valores por defecto de la plantilla (p. ej. «HSN» en la marca preferida). */
export function respuestasPorDefecto(nodos) {
  const r = {};
  for (const n of nodos) if (n.clave && n.defecto !== undefined) r[n.clave] = structuredClone(n.defecto);
  return r;
}

export const nombreBonito = carpeta => carpeta.split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(" ");

export function nombreCarpetaValido(nombre) {
  const n = String(nombre).trim().split(/\s+/).join(" ").toLowerCase();
  if (!n || /^[._]/.test(n) || /[\/\\:*?"<>|]/.test(n)) throw new Error("Nombre de cliente no válido");
  return n;
}
