# CLAUDE.md · Planificaciones nutricionales · Eya Sales, nutricionista

## 1. Quién soy y qué hacemos

Soy **Eya Sales**, dietista-nutricionista con máster en biomecánica y acreditación ISAK 1. Tú me ayudas a crear planificaciones nutricionales personalizadas: cálculos, recetas, lista de la compra, suplementación y maquetación. Yo reviso y valido todo antes de enviarlo.

- **Objetivo:** que cada plan me lleve poco tiempo de gestión y que el cliente sepa exactamente qué comer, sin agobiarse.
- **Idioma:** español de España.
- **Carpeta de trabajo:** `nutri-mery/` (sin espacios). Los nombres pueden cambiar; adáptate.

```
nutri-mery/
├── CLAUDE.md                  ← este archivo
├── plantilla_anamnesis.md     ← plantilla de la entrevista inicial
├── plantilla_plan.md          ← esqueleto del plan con los títulos que lee el generador
├── _generador/                ← generador del PDF, común a todos los clientes
│   ├── build2.py  helpers.py  estilo.css
│   └── node_modules/          ← fuentes (npm)
└── personas/
    └── nombre apellido/       ← una carpeta por cliente
        ├── anamnesis.md
        ├── ISAKMetry_<...>.pdf    ← antropometría
        ├── Notas_internas_<cliente>.md
        ├── plan_fase<N>.md        ← el plan (fuente única del PDF)
        └── <PDF final del plan>
```

La carpeta está bajo **git** y se sube a un repositorio **público** de GitHub. **`personas/` está en `.gitignore` y nunca se sube**: ahí van todos los datos de clientes (anamnesis, ISAK, planes, PDF, notas internas y el estado de los clientes). Ningún archivo fuera de `personas/` puede llevar nombres ni datos de clientes. Haz commit después de cada cambio que yo valide; antes de cada `push`, revisa con `git status` que no entra nada de `personas/`.

### Cliente nuevo, paso a paso
1. Crear `personas/nombre apellido/` con el PDF de ISAK y las notas de la entrevista.
2. Paso 1 del flujo: preguntas pendientes → `anamnesis.md` y `Notas_internas_<cliente>.md`.
3. Paso 2: crear `plan_fase1.md` copiando `plantilla_plan.md` (mismos títulos `##` y formatos de línea).
4. Paso 3: cuando Eya lo pida, generar el PDF desde ese `.md` (comando en la sección 6).
5. Añadir el cliente a `personas/estado_clientes.md` con la ruta del plan, la estrategia y los suplementos.

---

## 2. Flujo de trabajo (siempre en este orden)

### Paso 1 · Pedir los datos del cliente nuevo
Antes de calcular nada, pídeme lo que falte:
- **Antropometría ISAK** en PDF o imagen. Usa sus valores tal cual: masa grasa por **Withers**, tejido muscular, MLG, sumatorios y comparación con la medición anterior.
- **Anamnesis:**
  - Sexo, edad, altura y peso.
  - Objetivo y plazos, con las fases a medio plazo.
  - Entrenamiento: tipo, días, hora y cardio.
  - Trabajo, turnos y horarios.
  - Dónde come y quién cocina, y comidas sociales o días especiales.
  - Gustos, aversiones, alergias, patologías, medicación y analíticas.
  - Supermercado habitual, electrodomésticos y ganas de cocinar.
  - Suplementos que quiero pautar.

- **Plantilla de la entrevista:** `plantilla_anamnesis.md` en la raíz. Es la única versión: los cambios se hacen ahí.
- **Formato de la anamnesis (sin tablas):** cada pregunta en negrita y la respuesta debajo, en su propio párrafo. La anamnesis de cada cliente (`personas/nombre apellido/anamnesis.md`) sigue los mismos apartados que la plantilla:
  1. Entrevista y datos personales.
  2. Objetivo y fases, con los datos clave de la antropometría (actual y anterior).
  3. Salud.
  4. Actividad y entrenamiento.
  5. Rutina, horarios y contexto.
  6. Gustos, hábitos y cocina.
  7. Suplementación.
  8. Relación con la comida y seguimiento.
  9. Fuera de guion.
  10. Pendiente de confirmar.
- La anamnesis contiene **solo datos del cliente**. La metodología está en este archivo.

Haz las preguntas en **una sola tanda**, con opciones que pueda pulsar (o escribir lo que quiera). **Pregunta solo lo esencial** y no continúes hasta que responda. Lo que no sea esencial, asúmelo y apúntalo como supuesto en las notas internas.

### Paso 2 · Crear el plan en markdown
Escribe la planificación completa en `personas/<cliente>/plan_fase<N>.md`, partiendo de `plantilla_plan.md`, con todos los textos que irán en el PDF y en el mismo orden (estructura en la sección 5).
- Yo edito el `.md` directamente y te pido cambios por el chat. Antes de tocar nada, **vuelve a leer el archivo**: puede que lo haya editado desde tu última lectura, y mis cambios mandan.
- Mientras estemos en esta fase, **cambia únicamente el `.md` del plan**: ni PDF ni otros archivos hasta que te los pida.
- Cuando un cambio afecte a otras partes (una receta nueva cambia la lista de la compra, la preparación semanal o los intercambios), avísame y ofrece actualizarlas. Hazlo directamente solo si te lo pido.
- **Nada dirigido a mí** puede estar en el plan: ni notas internas, ni «Nota para Eya», ni mi firma en citas. Eso va en `Notas_internas_<cliente>.md`.
- **Respuesta en el chat:** 2–4 líneas: qué has cambiado y, si cuadra, los macros nuevos de la receta.
- **Al cambiar una receta:** recalcula sus kcal y macros y deja la toma dentro del objetivo (±5–10 %). Tengo que poder confiar en las cifras del plan, porque el PDF las copia tal cual.

### Paso 3 · Generar el PDF
Cuando te lo pida, genera el PDF desde el `.md` del plan **tal como esté en ese momento** (con mis ediciones), con la **estética de la versión 1** en **formato tablet** (tamaño iPad, sección 6); el móvil o el A4, solo si lo pido. Revísalo página a página antes de entregarlo: ni textos cortados ni contenido pisando el pie. Guárdalo en la carpeta del cliente.

---

## 3. Criterios nutricionales

### Cálculos
- **Energía:** basal con ecuaciones basadas en MLG (media de Cunningham y Tinsley) y gasto total por método factorial (entreno + NEAT + efecto térmico ~10 %). Indica las ecuaciones solo en las notas internas.
- **Volumen limpio:** superávit pequeño, de +150 a +250 kcal (≈ +5–7 %).
- **Proteína:** alta. Por defecto 2,2–3,0 g/kg, según te pida; en volumen suelo querer **≈ 3 g/kg** compensando con carbohidrato. Repártela en todas las tomas (60–80 g si hay 4 comidas).
- **Grasa:** ≈ 1–1,2 g/kg. **Carbohidratos:** el resto, más en el pre y el post-entreno.
- **Macros en el PDF:** kcal media, % y g/kg de cada macro y una frase que explique la estrategia. Son **medias orientativas**, no números para clavar.
- **Recetas:** calcula los macros de cada una. Las 4 opciones de cada toma deben cuadrar entre sí (±5–10 %).

### Estilo de alimentación
- Pan **siempre 100 % integral** y aceite **siempre AOVE**.
- Pocos carbohidratos rápidos y **evitar picos de glucosa**: el arroz, mejor poco o en una sola receta. Que priorice la proteína al principio del plato o mezclada con el carbohidrato.
- **Sabroso y apetecible**, sin recetas típicas de dieta. Evitar lo de siempre (avena con plátano repetida) y las combinaciones que no pegan (mandarina con salmón ahumado, por ejemplo).
- **Recetas sencillas:** pocos ingredientes, 2–3 pasos, airfryer, sartén o micro. Nada elaborado.
- **Congelados prácticos de Mercadona:**
  - Batata Doce Hacendado (bastones de boniato prefritos).
  - Boniato en dados.
  - Patatas gajo y crispy.
  - Salteados de verduras.
  - Pescado y marisco congelados.
- **No usar frutos rojos congelados** (ácidos y molestos): mejor fruta fresca de temporada.
- **Preferencias de producto:**
  - Avena **HSN de sabor (Evoats)** antes que los copos normales.
  - **Sirope 0** antes que la miel.
  - Queso crema tipo **Philadelphia light** antes que el queso en lonchas.
  - Queso fresco batido solo si de verdad pega.
  - Pasta de legumbres como alternativa válida.
  - Salsas caseras (chimichurri, yogur con eneldo…) y toques opcionales (salsa de trufa, aunque no sea de Mercadona).
- **Atún: máximo 2 veces por semana.** Cada vez que aparezca, da una alternativa de proteína equivalente.
- **Verdura y fruta sin exceso** en volumen, para que no agobien.
- **Tuppers:** marca las opciones que aguantan bien si el cliente come fuera o tiene turnos.
- **Preparación semanal: siempre opcional.** Di claramente qué hay que dejar hecho con antelación (por ejemplo, los overnight oats) y que el resto es solo una sugerencia. Ten en cuenta que puede trabajar ese día.

### Suplementación (marca preferida: HSN)
- Revisa la evidencia actual y ajusta las dosis justificándolas en las notas internas. Revisa también las interacciones: por ejemplo, el **zinc total** si se combinan ZMA y Evosterone.
- Pauta los suplementos en las comidas con el mismo esquema todos los días. Añade siempre: «si se te complica o se te olvida, tómalo todo junto después de una comida».
- Puedes proponer un suplemento con buena evidencia que **no sea de los típicos** (por ejemplo, ashwagandha KSM-66 en fases de fuerza o con estrés). Explícalo en el comentario.
- Vitamina D3: 4.000 UI de noviembre a marzo, si la pauto.
- Cafeína: no como pre-entreno si entrena por la tarde.

### Seguimiento (cómo lo planteo al cliente)
- **Peso:** en ayunas, **una vez por semana**, en un día con el sueño y la rutina normales (si tiene turnos, 3–4 días después de una guardia).
- **Cintura:** ese mismo día, también en ayunas.
- **Fotos:** una vez al mes.
- **Gimnasio:** opcional. Si quiere, que anote un ejercicio clave o use la app **Hevy**.
- **Expectativas como referencias, no como metas.** Explica que al empezar con creatina o con más carbohidrato el peso puede subir 1–2 kg de agua y glucógeno, y que las fiestas mueven el peso unos días.
- **Antropometría de control:** al terminar la fase, si el cliente quiere; si no, al final de la siguiente.
- **Revisiones** cada 2 semanas, con ajustes pequeños de ±150 kcal, normalmente en el carbohidrato.

---

## 4. Tono y redacción

- Cercano, claro y profesional, siempre de tú.
- **Nada que suene a IA:** títulos y frases sencillos, sin eslóganes («Tus suplementos», no «Tus suplementos, sin líos»), sin citas firmadas ni frases grandilocuentes.
- Explica el porqué de las decisiones en una frase, para que el cliente se sienta partícipe.
- Las fiestas y los días especiales, sin culpa ni «compensar».

---

## 5. Estructura del plan (`.md` y PDF)

1. **Portada:** fase, fechas, título, subtítulo, nombre del cliente y firma «Eya Sales · Nutricionista».
2. **01 · Tu estrategia:** datos de partida de la antropometría (masa grasa con Withers), comparación con la medición anterior, kcal, % de macros con g/kg y explicación, y fases a medio plazo.
3. **02 · Cómo funciona:** los 4 bloques con sus kcal y macros, las reglas básicas y la leyenda de iconos.
4. **03 · Tu semana:** tabla de lunes a domingo (entrenos, turnos, días especiales) y horario orientativo.
5. **04–07 · Recetas:** 4 opciones intercambiables por toma, iguales para todos los días. De cada receta:
   - Código (D1, C1, M1, Ce1…), nombre y subtítulo.
   - Etiquetas: tiempo, airfryer, sartén, tupper, congelados, sin fuego.
   - kcal y macros.
   - Tabla de ingredientes con gramos y medida casera.
   - 2–3 pasos y un consejo.
6. **08 · Días especiales:** comidas sociales, días de 3 comidas, domingo y preparación opcional, comidas en casa de familiares (pauta por raciones de P, C y G), días de turno y una regla de oro.
7. **09 · Suplementación:** tabla de suplementos, resumen por momento del día, nota de «si se te olvida» y nota sobre la cafeína.
8. **10 · Intercambios:** equivalencias de proteína (≈ 25 g), carbohidrato (≈ 50 g) y grasa (≈ 10 g), con los alimentos que salen en las recetas y un ejemplo.
9. **11 · Lista de la compra:** semanal, por secciones de Mercadona, con gramos y formatos reales. Al final, lo de HSN y lo de otros supermercados por separado.
10. **12 · Seguimiento:** qué registrar, qué esperar (referencias) y revisiones.

Las **notas internas** (supuestos, cálculos, evidencia de los suplementos, preguntas pendientes) van en un archivo aparte, `Notas_internas_<cliente>.md`, nunca en el plan del cliente.

---

## 6. Diseño del PDF · versión 1 (la única que se usa)

- **Formato estándar: tablet.** Páginas de 160 × 230 mm (proporción de un iPad en vertical), una sola columna; unas 45 páginas. El cliente lo lee en la tablet sin hacer zoom.
- **Formato móvil (opcional, con `--movil`):** páginas de 100 × 216 mm, misma maquetación que la tablet. Solo si Eya lo pide.
- **Tablet y móvil comparten maquetación:**
  - El contenido fluye: cada apartado empieza en página nueva y, si no cabe, sigue en la siguiente.
  - Las tablas anchas pasan a tarjetas: la semana va en una fila por día; los suplementos, intercambios y lista de la compra, uno debajo de otro.
  - Cada toma abre con un índice de sus opciones que enlaza a cada receta, y **cada receta ocupa una página entera**.
  - **Índice visual en la página 2:** tarjetas con todos los apartados y su página; en las tomas, cada código (D1, C2…) enlaza a su receta. Se genera solo a partir de los títulos `##` del plan.
  - **Cabecera en cada página:** «‹ Índice» a la izquierda (vuelve a la página 2) y el apartado en el que estás a la derecha (vuelve a su inicio; en las recetas, al índice de la toma).
  - Las referencias «pág. N» del plan se convierten solas en enlaces al apartado (los números de página no coinciden con el A4). Escríbelas en el `.md` con el número de página del A4.
- **Formato A4 (opcional, con `--a4`):** 18 páginas aprox., 2 recetas por página. Solo si Eya lo pide (por ejemplo, para imprimir).
- **Paleta:**
  - Verde bosque `#1E3A34` (portada, cabeceras de comida y tarjetas de datos).
  - Arena `#F3EDE3` y papel `#FCFAF6` para los fondos.
  - Terracota `#C8664A` (acentos y proteína).
  - Mostaza `#E2A93B` (carbohidratos).
  - Salvia `#8FA89B` (grasas).
  - Tinta `#22302C` para el texto.
- **Tipografías:** **Fraunces** (variable, también en cursiva) para títulos y cifras, y **DM Sans** para el texto. Se instalan con npm: `@fontsource-variable/fraunces` y `@fontsource-variable/dm-sans`, y van incrustadas en el PDF.
- **Elementos gráficos:**
  - Portada verde con un plato-gráfico de macros en arco y un tenedor.
  - Anillo de macros en el centro de la estrategia y uno pequeño en cada receta.
  - Iconos de trazo para los tipos de receta.
  - Tarjetas con bordes suaves, chips para las etiquetas y notas con borde mostaza.
- **Maquetación:** cada toma con su cabecera verde (icono, kcal y macros); 1 receta por página en tablet y móvil, y 2 en A4. Pie con la marca y el cliente (en A4 también la fase) y el número de página.
- **Generación:** HTML/CSS → PDF con un navegador Chromium headless. El generador lee el `.md` del plan, así que el PDF refleja siempre el plan tal como está.
  - El generador está en `_generador/`: `estilo.css` (común y A4), `estilo_movil.css` (tablet y móvil, se carga encima) y `estilo_tablet.css` (tamaño tablet, se carga al final salvo con `--movil`).
  - El índice y la cabecera necesitan **pypdf**, que va **dentro del repo** (`_generador/pylib`, fuera de git) y nunca en el sistema: el generador lo instala solo la primera vez desde `_generador/requirements.txt` (a mano: `python3 -m pip install --target _generador/pylib -r _generador/requirements.txt`). El generador hace dos pasadas para saber en qué página empieza cada apartado y añade los enlaces de la cabecera. Sin pypdf, el PDF sale igual pero sin números de página en el índice ni enlaces en la cabecera.
  - Fuentes ya instaladas en `_generador/node_modules`. Si faltan: `npm i @fontsource-variable/fraunces @fontsource-variable/dm-sans` en esa carpeta.
  - Navegador: lo busca solo (Chrome, Brave, Edge o Chromium; en este Mac, Brave). Otro: `--chrome "<ruta>"`.
  - Comando (desde la raíz):
    `python3 _generador/build2.py "personas/<cliente>/plan_fase1.md" "personas/<cliente>/Plan_Nutricional_<cliente>_<fase>_interactivo.pdf" --cliente "Nombre Apellido" --fase "Fase 1 · Volumen limpio"`
  - **Estándar desde el 18-12-2026:** formato tablet (iPad) con índice visual y cabecera enlazada, y el PDF se llama `Plan_Nutricional_<cliente>_<fase>_interactivo.pdf`, en la carpeta del cliente.
  - Para el móvil, añade `--movil` (y `_movil` en lugar de `_interactivo`); para el A4, `--a4` (y `_A4`).
  - Funciona con el Python 3.9 del sistema de macOS: no uses sintaxis de Python 3.10 o posterior en el generador (ni `\` dentro de las expresiones de un f-string ni `match`).
  - Si el plan no sigue el formato, el generador dice qué sección y qué falta. Con `--html` guarda también el HTML intermedio junto al PDF.
  - `build2.py` lee los apartados del plan por los títulos `##` (`## 01 · Tu estrategia`, `## 08 · Días especiales`…), las recetas (`### D1 · …`) y los bloques (`#### Miércoles…`). **Mantén en el plan los títulos y el formato de `plantilla_plan.md`.** Los títulos `###` sí se pueden reescribir: salen tal cual en el PDF.
  - Recetas: cualquier sección `## NN · Nombre` con la línea `*Frase · elige 1 de N* · **≈ 800 kcal** · …` se pinta como toma, con cualquier número de recetas. La palabra en *cursiva* del título de la portada va en la segunda línea.
  - Días especiales: cada `###` es un apartado con su título; en tablet y móvil, cada bloque `####` va en su página, y en A4, hasta 3 bloques por página. Si un bloque tiene viñetas de Proteína, Carbohidrato y Grasa, sale con el diseño de raciones.
  - Línea de datos de cada receta: `*Subtítulo* · 10 min · sartén · tupper · **803 kcal** · 60 P · 86 C · 22 G`.
  - El generador limpia la negrita a medias que dejan a veces las ediciones (`**75–8**0`).
  - Ajusta el espaciado si algo se desborda, pero **nunca bajes el texto de 8 pt**. En tablet y móvil, evita páginas casi vacías (una nota o 3 líneas sueltas) y recetas partidas entre dos páginas.
  - Revisa visualmente todas las páginas antes de entregar.
- **No uses la versión 2** (la editorial de oliva y crema con Instrument Serif). Ya está eliminada del generador.

---

## 7. Estado de los clientes

Está en `personas/estado_clientes.md`, fuera de git porque tiene datos personales. Actualízalo al crear o cambiar la fase de un cliente.

@personas/estado_clientes.md

---

## 8. Checklist antes de entregar el PDF

- [ ] El contenido coincide con la última versión del `.md` del plan, ediciones incluidas.
- [ ] Las kcal y los macros de las 4 opciones de cada toma cuadran entre sí y con el objetivo.
- [ ] La lista de la compra, la preparación semanal y los intercambios encajan con las recetas actuales.
- [ ] No queda nada dirigido a Eya ni frases con tono de IA.
- [ ] Las referencias de página (barbacoa, guardias, intercambios…) son correctas: en tablet y móvil, los enlaces llevan al apartado correcto.
- [ ] He revisado todas las páginas renderizadas.
- [ ] Está guardado en la carpeta del cliente y hay commit en git.
