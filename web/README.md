# Web de anamnesis

Formulario para rellenar la anamnesis de un cliente: **https://nutri-mery.vercel.app**. Es una web estática, sin servidor: lo que se escribe no sale del navegador.

- **Preguntas:** se leen de `plantilla_anamnesis.md` cada vez que se abre la web. Si cambias la plantilla y haces `push`, la web cambia sola.
- **Guardar en Chrome o Edge (ordenador):** «Elegir carpeta personas» una vez; la web lee y escribe `personas/<cliente>/anamnesis.md` y deja la versión anterior en `.anamnesis_anterior.md`. El permiso se recuerda; al volver, basta con pulsar «Abrir carpeta personas».
  - **Brave** trae esta función desactivada: actívala en `brave://flags/#file-system-access-api` o usa Chrome.
- **Guardar en Safari, iPhone u otro navegador:** «Abrir .md» carga una anamnesis y «Guardar» descarga el `anamnesis.md`, que luego se mueve a la carpeta del cliente.
- **Borrador:** se guarda en el navegador mientras escribes y se borra al guardar. Si cierras sin guardar, al volver a abrir el cliente pregunta si lo recuperas.

## Qué hace el formulario

- **Opciones rápidas (chips):** debajo de cada pregunta. Al pulsar una se añade al texto separada por « · »; si ya está, se quita. El texto sigue siendo editable.
- **Texto gris de ayuda** dentro de cada cuadro vacío, con un ejemplo de respuesta.
- **Fechas con calendario:** la entrevista sale con la fecha de hoy y el inicio del plan con el próximo lunes (solo en anamnesis nuevas). La fecha de nacimiento escribe también la edad: «14-03-1994 · 32 años».
- **Escalas con botones** (sueño, estrés, intensidad, ciclo, hambre por comida y ganas de cocinar): escriben «7/10» y se puede añadir un comentario detrás.
- **Frecuencia de consumo:** Nunca · Mes · Semana · Día y número de veces, y al lado los alimentos: `2/día · yogur, leche`.
- **Pregunta activa** más grande y resaltada; las contestadas, en un tono más apagado.
- **«No» y «No aplica»** arriba a la derecha de cada pregunta.
- **Lo que no aplica se oculta:** si es hombre, ciclo, embarazo y menopausia; si es mayor de edad, los datos del tutor. «Mostrar todo» las enseña. Se guardan vacías.
- **Buscador y «Solo vacías»** en la barra lateral.
- **Nota rápida** (abajo a la derecha): Enter la añade a «Fuera de guion» o, pulsando el texto amarillo, a «Pendiente de confirmar».
- **Leer PDF de ISAK:** lee el PDF de ISAKMetry en el navegador con pdf.js (no se sube a ningún sitio) y propone fecha, sexo y edad (si están vacíos), antropometría actual (peso, talla, % graso y kg Withers, tejido muscular, MLG, Σ6 y Σ8), perímetros y diámetros, y la medición anterior con las diferencias. Sin IMC. Enseña lo encontrado con casillas; lo que ya tenía respuesta sale sin marcar.
- **Respuestas del cliente:** «Pegar respuestas» (el texto que copia el cliente) o «Abrir .md» (el archivo que manda). Con un cliente abierto se combinan sin borrar nada; si una respuesta choca con lo tuyo, eliges juntar las dos, lo tuyo o lo suyo.

## Versión para el cliente

**https://nutri-mery.vercel.app/cliente** (en local, http://127.0.0.1:8765/cliente). Se manda al cliente antes de la primera cita.

- Una pregunta cada vez, de tú, con chips y ayuda en primera persona. Enter = siguiente, «Omitir», «Atrás», barra de progreso y resumen final.
- Solo lo que puede contestar él: no ve antropometría, fases, suplementos a pautar, marca, primera impresión, pendientes ni las preguntas marcadas con `cliente: no`.
- Borrador en su navegador; puede dejarlo a medias.
- Al terminar: **Descargar archivo** (`anamnesis_<nombre>.md`, mismo formato) o **Copiar texto**, para mandarlo por WhatsApp o email. Nada se envía solo.

## Editar la plantilla

Las preguntas, opciones y ayudas se cambian en `plantilla_anamnesis.md`, con comentarios HTML justo debajo de cada pregunta. No se ven al leer el `.md` ni salen en la anamnesis del cliente:

```
**Hora habitual de entreno**
<!-- opciones: Mañana | Mediodía | Tarde | Noche | Variable -->
<!-- ayuda: Franja y hora aproximada, p. ej. «Tarde, 19–20:30 h» -->
<!-- pregunta-cliente: ¿A qué hora sueles entrenar? -->
<!-- ayuda-cliente: p. ej. «Por la tarde, de 19 a 20:30 h» -->
```

| Metadato | Para qué |
| --- | --- |
| `opciones: A \| B` | Chips de respuesta rápida |
| `ayuda: …` | Texto gris del cuadro |
| `tipo: fecha \| fecha-hoy \| fecha-lunes \| edad \| sexo \| escala-10 \| escala-5` | Calendario, edad automática, Mujer/Hombre o escala con botones |
| `filas: A \| B` | En una escala, una fila de botones por cada una |
| `si: mujer \| menor` | Se oculta si es hombre o si es mayor de edad |
| `antes: …` | Texto antiguo de la pregunta, para leer anamnesis escritas con la plantilla anterior |
| `cliente: no` | No sale en `/cliente` (debajo de un `##`, toda la sección) |
| `pregunta-cliente`, `ayuda-cliente`, `opciones-cliente` | Cómo se le pregunta al cliente |

Si cambias el texto de una pregunta, añade `<!-- antes: texto viejo -->` para que las anamnesis anteriores se sigan leyendo bien.

## Archivos

```
web/
├── index.html     ← web de Eya (diseño con la paleta y fuentes del PDF)
├── app.js         ← formulario, carpeta local, descarga, borrador, combinar e ISAK
├── cliente.html   ← versión para el cliente (/cliente)
├── cliente.js     ← modo entrevista, borrador, descarga y copia
├── controles.js   ← chips, calendario, escalas, frecuencias (comunes a las dos)
├── comun.css      ← fuentes, colores y controles comunes
├── anamnesis.js   ← plantilla ⇄ respuestas ⇄ anamnesis.md (funciones puras)
├── isak.js        ← lectura del PDF de ISAKMetry
├── favicon.svg
└── build.sh       ← copia todo a public/ para Vercel (también pdf.js)
vercel.json        ← (raíz) instalación, build, carpeta public/, URLs sin .html y cabeceras
```

pdf.js (`pdfjs-dist`) y las fuentes se instalan con npm en `_generador/`.

## En local

```bash
python3 _generador/anamnesis_web.py
```

Sirve la misma web en http://127.0.0.1:8765 (sin build). Para probar exactamente lo que sube a Vercel: `sh web/build.sh && python3 -m http.server -d public` (ahí `/cliente` es `/cliente.html`).

## Vercel

Ya está desplegada (proyecto `nutri-mery`, conectado a GitHub). Para montarla desde cero:

1. En vercel.com → **Add New… → Project** → importa el repositorio `nutri-mery` de GitHub.
2. No cambies nada: `vercel.json` ya indica la instalación (`npm ci --prefix _generador`, para las fuentes y pdf.js), el build (`sh web/build.sh`) y la carpeta de salida (`public/`). Framework: **Other**.
3. **Deploy.** Cada `push` a `main` vuelve a publicar la web.

Solo se publica `public/`: la web, la plantilla, las fuentes y pdf.js. `personas/` no está en el repositorio y nunca llega a Vercel. La página no lleva datos de clientes, así que puede ser pública; aun así, se ha marcado `noindex` para que no salga en buscadores.
