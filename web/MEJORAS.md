# Mejoras de la web de anamnesis · decididas con Eya (02-12-2026)

Especificación para implementarlas. La web está en `web/` (ver `web/README.md`): `anamnesis.js` (plantilla ⇄ respuestas ⇄ .md, funciones puras), `app.js` (formulario), `index.html` (diseño). Publicada en https://nutri-mery.vercel.app; cada push a `main` despliega.

**Reglas que no cambian:** nada sale del navegador (sin servidor, sin analítica, sin CDNs: todo autoalojado). El `.md` generado mantiene exactamente el formato de la plantilla (pregunta en negrita, respuesta debajo). Ningún dato de clientes fuera de `personas/`. Al acabar, comprobar que que una anamnesis real de `personas/` sale idéntica al cargarlo y guardarlo sin cambios.

## 1. Opciones rápidas (chips) y ayuda en gris
- Debajo de cada pregunta, **chips** con las respuestas típicas. Al pulsar uno se **añade** al texto (separado por « · » o coma) y se pueden combinar; el cuadro de texto sigue ahí para editar. Pulsar un chip ya incluido lo quita.
- Dentro del cuadro vacío, en **gris** (placeholder), una explicación breve de qué poner o un ejemplo de cómo suele quedar. Solo donde aporte.
- **Se editan en la plantilla**, con comentarios HTML justo debajo de cada pregunta (no se ven al leer el .md):
  ```
  **Hora habitual de entreno**
  <!-- opciones: Mañana | Mediodía | Tarde | Noche | Variable -->
  <!-- ayuda: Franja y hora aproximada, p. ej. «Tarde, 19–20:30 h» -->
  ```
  El parser lee esos comentarios como metadatos del nodo y **no** los trata como respuesta; `generarMd` los omite en el `.md` del cliente. Escribir las opciones y ayudas iniciales para todas las preguntas donde tenga sentido (español de España, tono de CLAUDE.md, criterios de Eya: p. ej. supermercado «Mercadona», marca «HSN»).
- Otros metadatos que usan los puntos siguientes van en el mismo formato: `<!-- tipo: fecha | fecha-hoy | fecha-lunes | escala-10 | escala-5 | edad -->`, `<!-- si: mujer -->`, `<!-- si: menor -->`, `<!-- cliente: no -->`.

## 2. Campos especiales (siempre editables a mano)
- **Fechas con calendario** (`tipo: fecha`): selector de fecha; se guarda como `dd-mm-aaaa`. «Fecha de la entrevista» = **hoy** por defecto (`fecha-hoy`). «Fecha de inicio del plan» = **próximo lunes** (`fecha-lunes`). Fecha de la antropometría: calendario (o la rellena el PDF de ISAK, punto 5).
- **Edad automática**: «Fecha de nacimiento y edad» con calendario; al elegir la fecha escribe «dd-mm-aaaa · NN años».
- **Sin IMC** (Eya no lo quiere: quitarlo también del texto de la pregunta de antropometría si aparece como dato a rellenar, previa confirmación con ella).
- **Escalas con botones** (`escala-10` / `escala-5`): fila de números 1–10 (o 1–5) que se pulsan; el texto queda «7/10» y se puede añadir un comentario detrás. Aplica a: calidad del sueño, estrés, intensidad percibida, abundancia del ciclo, hambre en cada comida (una fila por toma: desayuno, almuerzo, comida, merienda, cena, resopón) y ganas de cocinar (1–5).
- **Frecuencias con botones** (tabla de consumo): por grupo, botones **Nunca · Mes · Semana · Día** + número de veces, y al lado el texto de los alimentos. En el `.md`: `- **Lácteos** (…): 2/día · yogur, leche semidesnatada`.

## 3. Agilizar la entrevista
- **Pregunta activa destacada**: la que tiene el foco sale más grande y resaltada; las **contestadas, en un tono más apagado**. Todo sigue visible (Eya quiere ver lo de arriba y abajo; **no** modo entrevista para ella).
- **Botón «No / no aplica»** en cada pregunta: escribe «No» (o «No aplica») de un clic.
- **Ocultar lo que no aplica**: según «Sexo» y la edad, se esconden ciclo menstrual, embarazo/lactancia y menopausia (si es hombre) y los datos del tutor (si es mayor de edad). Un interruptor «Mostrar todo» las enseña. Lo oculto se sigue guardando vacío en el `.md`.
- **Filtro «Solo vacías»** y **buscador** de preguntas en la barra lateral.

## 4. Nota rápida flotante
- Caja siempre visible (esquina inferior) para apuntar algo al vuelo. Al pulsar Enter se añade a **«Fuera de guion»** o, con un conmutador, a **«Pendiente de confirmar»**.

## 5. Leer el PDF de ISAK
- Botón «Leer PDF de ISAK». Se procesa **en el navegador** con **pdf.js** (`pdfjs-dist`, instalado con npm en `_generador/` y copiado a `public/` en `web/build.sh`; en local lo sirve `anamnesis_web.py`). El PDF no se sube a ningún sitio.
- El PDF de ISAKMetry tiene texto (comprobado con pdftotext): filas «Etiqueta   actual   anterior   diferencia   Z», en bloques Medidas básicas, Pliegues, Perímetros, Diámetros, Fraccionamiento molecular (Masa grasa Withers, MLG) y tisular (Tejido adiposo Kerr, muscular Lee, óseo Rocha); cabecera con Edad, Género, Fecha y fecha de la evaluación anterior.
- Rellena: fecha de la antropometría, sexo y edad (si están vacíos), «Antropometría actual» (peso, talla, % graso y kg Withers, tejido muscular, MLG, Σ6 y Σ8 pliegues calculados), «Perímetros y diámetros», «Antropometría anterior (fecha y valores) y comparación» con las diferencias. **Sin IMC.**
- Antes de aplicar, muestra un resumen de lo encontrado para confirmar; no sobrescribe respuestas ya escritas sin preguntar.
- Probar con un PDF de ISAK real de `personas/` (en local; nunca subirlo ni copiar sus datos fuera de `personas/`).

## 6. Versión para el cliente
- Enlace aparte (p. ej. `/cliente`) para que el cliente rellene **antes de la cita** todo lo que quiera de: datos personales y contacto, salud, recordatorio de 24 h y frecuencias, gustos, cocina, rutina y entreno.
- **Solo preguntas que pueda juzgar por sí mismo.** Fuera: antropometría e interpretación, «Primera impresión (para mí)», «Suplementos que quiero pautar», «Pendiente de confirmar», marca preferida y cualquier cosa de valoración profesional. Se marcan en la plantilla con `<!-- cliente: no -->`.
- Se presenta en **modo entrevista**: una pregunta cada vez, en grande, con chips y ayuda, Enter = siguiente, botón **«Omitir»** (puede dejar cualquiera sin contestar), barra de progreso, volver atrás y resumen final. Redacción de tú, cercana, sin tecnicismos (las etiquetas de la plantilla están pensadas para Eya: añadir un texto para el cliente donde haga falta, p. ej. `<!-- pregunta-cliente: ¿A qué hora sueles entrenar? -->`).
- Borrador en su navegador mientras rellena.
- Al terminar, **dos opciones**: **descargar el archivo** (`anamnesis_<nombre>.md`, con el mismo formato) para mandarlo por WhatsApp o email, y **copiar el texto** para pegarlo en un mensaje.
- En la web de Eya: «Abrir .md» ya carga el archivo; añadir **«Pegar respuestas»** para el texto copiado. Al importar, se combinan con lo que ya haya (sin borrar lo que Eya haya escrito; si hay conflicto, preguntar).
- Aviso de privacidad para el cliente: las respuestas no se envían a ningún sitio hasta que él mismo manda el archivo o el texto.

## Orden sugerido
1 (metadatos en la plantilla + chips/ayuda) → 2 → 3 → 4 → 6 → 5. Probar cada paso en el navegador y hacer commit al validarlo Eya.
