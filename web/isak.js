// Lectura del PDF de ISAKMetry en el navegador (pdf.js). El PDF no sale del ordenador.
// leerIsak() saca las tablas (actual, anterior, diferencia, Z) por la posición de las columnas,
// y textosIsak() escribe las respuestas de la anamnesis. Sin IMC.

const NUM = /^[-−]?\d+(?:[.,]\d+)?$/;
const FECHA = /^\d{1,2}-\d{1,2}-\d{4}$/;
const num = s => s == null || s === "" ? null : parseFloat(String(s).replace("−", "-").replace(",", "."));

/** Agrupa el texto de cada página en líneas y celdas (trozos de texto separados por un hueco). */
async function lineasDe(pdf) {
  const out = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const { items } = await (await pdf.getPage(p)).getTextContent();
    const filas = [];
    for (const it of items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = it.transform[5], w = it.width || 0;
      let f = filas.find(f => Math.abs(f.y - y) < 2.5);
      if (!f) filas.push(f = { y, items: [] });
      f.items.push({ x, x1: x + w, s: it.str });
    }
    filas.sort((a, b) => b.y - a.y);
    for (const f of filas) {
      f.items.sort((a, b) => a.x - b.x);
      const celdas = [];
      for (const it of f.items) {
        const u = celdas[celdas.length - 1];
        if (u && it.x - u.x1 < 6) { u.s += (it.x - u.x1 > 1.2 && !/\s$/.test(u.s) ? " " : "") + it.s; u.x1 = it.x1; }
        else celdas.push({ ...it });
      }
      for (const c of celdas) c.s = c.s.replace(/\s+/g, " ").trim();
      out.push(celdas.filter(c => c.s));
    }
  }
  return out;
}

/** Devuelve { edad, genero, fecha, fechaAnterior, dias, filas: { etiqueta: { actual, anterior, dif, z } } }. */
export async function leerIsak(pdfjs, datos) {
  const pdf = await pdfjs.getDocument({ data: datos, isEvalSupported: false }).promise;
  const lineas = await lineasDe(pdf);
  const r = { filas: {} };
  let cols = null;
  const cabecera = (celdas, clave) => {
    const i = celdas.findIndex(c => c.s.replace(/:$/, "") === clave);
    return i >= 0 ? celdas[i + 1]?.s : undefined;
  };
  for (const celdas of lineas) {
    const textos = celdas.map(c => c.s);
    r.edad ??= num(cabecera(celdas, "Edad")) ?? undefined;
    r.genero ??= cabecera(celdas, "Género");
    const f = cabecera(celdas, "Fecha"); if (f && FECHA.test(f)) r.fecha ??= f;
    const d = textos.findIndex(t => /^Días transcurridos/.test(t));
    if (d >= 0) { const n = textos.slice(d + 1).find(t => /^\d+$/.test(t)); if (n) r.dias ??= +n; }

    // Cabecera de tabla: «Resultados» o «Valor actual», la fecha anterior y «Diferencia».
    const iAct = textos.findIndex(t => t === "Resultados" || t === "Valor actual");
    // Los números van alineados a la derecha, como los títulos de columna: se emparejan por el borde derecho.
    if (iAct >= 0) {
      cols = [{ k: "actual", x: celdas[iAct].x1 }];
      const fa = celdas.find(c => FECHA.test(c.s));
      if (fa) { cols.push({ k: "anterior", x: fa.x1 }); r.fechaAnterior ??= fa.s; }
      for (const c of celdas) {
        const iDif = c.s.indexOf("Diferencia"), iZ = c.s.search(/Puntuaci[oó]n Z/);
        // A veces «Diferencia Puntuación Z» llega en un solo trozo: se reparte su ancho por letras.
        const borde = fin => c.x + (c.x1 - c.x) * fin / c.s.length;
        if (iDif >= 0) cols.push({ k: "dif", x: borde(iDif + "Diferencia".length) });
        if (iZ >= 0) cols.push({ k: "z", x: c.x1 });
      }
      continue;
    }
    if (!cols) continue;
    const i0 = celdas.findIndex(c => NUM.test(c.s));
    if (i0 <= 0) continue;
    const etiqueta = celdas.slice(0, i0).map(c => c.s).join(" ");
    const valores = {};
    for (const c of celdas.slice(i0)) {
      if (!NUM.test(c.s)) continue;
      const col = cols.reduce((a, b) => Math.abs(b.x - c.x1) < Math.abs(a.x - c.x1) ? b : a);
      valores[col.k] ??= c.s;
    }
    if (valores.actual) r.filas[etiqueta] ??= valores;
  }
  return r;
}

// ---------------------------------------------------------------- textos para la anamnesis
const buscar = (filas, re) => { const k = Object.keys(filas).find(k => re.test(k)); return k ? filas[k] : null; };
const es = (n, dec = 1) => n == null || isNaN(n) ? "" : n.toLocaleString("es-ES", { minimumFractionDigits: dec, maximumFractionDigits: dec });
const conSigno = s => { const n = num(s); return n == null ? "" : (n > 0 ? "+" : n < 0 ? "−" : "") + String(s).replace(/^[-−]/, ""); };
// (es() puede devolver «-0,0»: conSigno lo deja en «0,0»)
const sinUnidad = k => k.replace(/\s*\((?:kg|cm|mm)\)\s*$/, "");

/** Texto de cada respuesta: { fecha, sexo, edad, actual, perimetros, anterior }. */
export function textosIsak(d) {
  const f = d.filas;
  const peso = buscar(f, /^Masa corporal/), talla = buscar(f, /^Talla \(cm\)/);
  const grasa = buscar(f, /^Masa grasa.*Withers/), mlg = buscar(f, /^Masa libre de grasa/);
  const musc = buscar(f, /^Tejido muscular/);
  const pl = Object.entries(f).filter(([k]) => /\(mm\)$/.test(k) && !/Sumatorio/.test(k));
  const s6 = buscar(f, /^Sumatorio de 6/), s8 = buscar(f, /^Sumatorio de 8/);
  // Si el PDF no trae los sumatorios, se calculan: Σ6 (tríceps, subescapular, supraespinal, abdominal, muslo, pierna) y Σ8 (+ bíceps y cresta ilíaca).
  const SEIS = /^(Tríceps|Subescapular|Supraespinal|Abdominal|Muslo|Pierna)/;
  const suma = (col, filtro) => { const v = pl.filter(([k]) => filtro(k)).map(([, x]) => num(x[col])); return v.length && v.every(x => x != null) ? v.reduce((a, b) => a + b, 0) : null; };
  const sigma = (fila, col, filtro, n) => fila?.[col] ?? (pl.filter(([k]) => filtro(k)).length === n ? es(suma(col, filtro)) : null);
  const s6a = sigma(s6, "actual", k => SEIS.test(k), 6), s8a = sigma(s8, "actual", () => true, 8);
  const s6p = sigma(s6, "anterior", k => SEIS.test(k), 6), s8p = sigma(s8, "anterior", () => true, 8);
  const pct = (g, p) => g != null && p ? es(100 * g / p) : "";

  const partes = (col, kgPeso) => [
    peso?.[col] && `${peso[col]} kg`,
    kgPeso && talla?.[col] && `${talla[col]} cm`,
    grasa?.[col] && `${pct(num(grasa[col]), num(peso?.[col]))} % graso Withers (${grasa[col]} kg)`,
    musc?.[col] && `tejido muscular ${musc[col]} kg`,
    mlg?.[col] && `MLG ${mlg[col]} kg`,
    (col === "actual" ? s6a : s6p) && `Σ6 pliegues ${col === "actual" ? s6a : s6p} mm`,
    (col === "actual" ? s8a : s8p) && `Σ8 pliegues ${col === "actual" ? s8a : s8p} mm`,
  ].filter(Boolean).join(" · ");

  const out = {};
  if (d.fecha) out.fecha = d.fecha;
  if (/^masc|^hombre|^var/i.test(d.genero || "")) out.sexo = "Hombre";
  else if (/^fem|^mujer/i.test(d.genero || "")) out.sexo = "Mujer";
  if (d.edad) out.edad = `${d.edad} años`;
  out.actual = partes("actual", true);

  const per = Object.entries(f).filter(([k]) => /\(cm\)$/.test(k) && !/^Talla|^Envergadura|corregid|^Diferencia/i.test(k));
  const diam = per.filter(([k]) => /^(Húmero|Biestiloideo|Fémur|Biacromial|Biiliocrestal|Tórax)/.test(k));
  const peri = per.filter(x => !diam.includes(x));
  const lista = xs => xs.map(([k, v]) => `${sinUnidad(k).toLowerCase()} ${v.actual}`).join(" · ");
  out.perimetros = [peri.length && `Perímetros (cm): ${lista(peri)}`, diam.length && `Diámetros (cm): ${lista(diam)}`].filter(Boolean).join("\n");

  if (d.fechaAnterior && peso?.anterior) {
    const dif = [
      peso?.dif && `peso ${conSigno(peso.dif)} kg`,
      grasa?.dif && peso?.anterior && `% graso ${conSigno(es(100 * num(grasa.actual) / num(peso.actual) - 100 * num(grasa.anterior) / num(peso.anterior)))} puntos`,
      grasa?.dif && `masa grasa ${conSigno(grasa.dif)} kg`,
      musc?.dif && `tejido muscular ${conSigno(musc.dif)} kg`,
      mlg?.dif && `MLG ${conSigno(mlg.dif)} kg`,
      s6?.dif && `Σ6 ${conSigno(s6.dif)} mm`,
      s8?.dif && `Σ8 ${conSigno(s8.dif)} mm`,
      buscar(f, /^Cintura/)?.dif && `cintura ${conSigno(buscar(f, /^Cintura/).dif)} cm`,
    ].filter(Boolean).join(" · ");
    out.anterior = `${d.fechaAnterior}${d.dias ? ` (${d.dias} días antes)` : ""}: ${partes("anterior", false)}` + (dif ? `\nDiferencia: ${dif}` : "");
  }
  return out;
}
