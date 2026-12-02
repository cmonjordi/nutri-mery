# Web de anamnesis

Formulario para rellenar la anamnesis de un cliente: **https://nutri-mery.vercel.app**. Es una web estática, sin servidor: lo que se escribe no sale del navegador.

- **Preguntas:** se leen de `plantilla_anamnesis.md` cada vez que se abre la web. Si cambias la plantilla y haces `push`, la web cambia sola.
- **Guardar en Chrome o Edge (ordenador):** «Elegir carpeta personas» una vez; la web lee y escribe `personas/<cliente>/anamnesis.md` y deja la versión anterior en `.anamnesis_anterior.md`. El permiso se recuerda; al volver, basta con pulsar «Abrir carpeta personas».
  - **Brave** trae esta función desactivada: actívala en `brave://flags/#file-system-access-api` o usa Chrome.
- **Guardar en Safari, iPhone u otro navegador:** «Abrir .md» carga una anamnesis y «Guardar» descarga el `anamnesis.md`, que luego se mueve a la carpeta del cliente.
- **Borrador:** se guarda en el navegador mientras escribes y se borra al guardar. Si cierras sin guardar, al volver a abrir el cliente pregunta si lo recuperas.

## Archivos

```
web/
├── index.html     ← diseño (paleta y fuentes del PDF)
├── app.js         ← formulario, carpeta local, descarga y borrador
├── anamnesis.js   ← plantilla ⇄ respuestas ⇄ anamnesis.md (funciones puras)
└── build.sh       ← copia todo a public/ para Vercel
vercel.json        ← (raíz) instalación, build, carpeta public/ y cabeceras
```

## En local

```bash
python3 _generador/anamnesis_web.py
```

Sirve la misma web en http://127.0.0.1:8765 (sin build). Para probar exactamente lo que sube a Vercel: `sh web/build.sh && python3 -m http.server -d public`.

## Vercel

Ya está desplegada (proyecto `nutri-mery`, conectado a GitHub). Para montarla desde cero:

1. En vercel.com → **Add New… → Project** → importa el repositorio `nutri-mery` de GitHub.
2. No cambies nada: `vercel.json` ya indica la instalación (`npm ci --prefix _generador`, para las fuentes), el build (`sh web/build.sh`) y la carpeta de salida (`public/`). Framework: **Other**.
3. **Deploy.** Cada `push` a `main` vuelve a publicar la web.

Solo se publica `public/`: la web, la plantilla y las fuentes. `personas/` no está en el repositorio y nunca llega a Vercel. La página no lleva datos de clientes, así que puede ser pública; aun así, se ha marcado `noindex` para que no salga en buscadores.
