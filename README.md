# Planes nutricionales · Eya Sales

Herramientas para preparar planificaciones nutricionales personalizadas: una plantilla de anamnesis, una plantilla del plan en Markdown y un generador que convierte ese plan en un PDF maquetado (A4, ~18 páginas, legible también en el móvil).

El trabajo se hace con [Claude Code](https://claude.com/claude-code): `CLAUDE.md` recoge la metodología (cálculos, criterios de alimentación, suplementación, tono, estructura y diseño del PDF) y el flujo de trabajo con cada cliente.

## Contenido

```
├── CLAUDE.md               ← metodología y flujo de trabajo
├── plantilla_anamnesis.md  ← entrevista inicial (10 apartados)
├── plantilla_plan.md       ← esqueleto del plan con el formato que lee el generador
├── _generador/
│   ├── build2.py           ← Markdown → HTML → PDF
│   ├── helpers.py          ← iconos y anillos de macros
│   └── estilo.css          ← diseño (paleta verde bosque, arena y terracota)
└── personas/               ← datos de clientes (no se versiona)
```

## Requisitos

- Python 3.
- Node.js, para instalar las fuentes (Fraunces y DM Sans), que se incrustan en el PDF:
  ```bash
  cd _generador && npm install
  ```
- Un navegador basado en Chromium: Chrome, Brave, Edge o Chromium. Se detecta solo; si no, se indica con `--chrome "<ruta>"`.

## Uso

1. Crea la carpeta del cliente en `personas/nombre apellido/` y rellena su anamnesis a partir de `plantilla_anamnesis.md`. Para hacerlo como un formulario, usa la web de `web/` (en Vercel o en local con `python3 _generador/anamnesis_web.py`): carga las preguntas de la plantilla y guarda `personas/<cliente>/anamnesis.md` en tu ordenador. Lo que escribes no sale del navegador. Detalles y despliegue en [`web/README.md`](web/README.md).
2. Copia `plantilla_plan.md` a `personas/nombre apellido/plan_fase1.md` y escribe el plan. Los títulos `##` y los formatos de línea deben mantenerse; los títulos `###` salen tal cual en el PDF.
3. Genera el PDF:
   ```bash
   python3 _generador/build2.py "personas/nombre apellido/plan_fase1.md" \
     "personas/nombre apellido/Plan_Nutricional_Fase1.pdf" \
     --cliente "Nombre Apellido" --fase "Fase 1 · Volumen limpio"
   ```
   Con `--html` guarda también el HTML intermedio. Si el plan no sigue el formato, el generador indica la sección y lo que falta.

## Privacidad

La carpeta `personas/` y todos los PDF están en `.gitignore`: los datos de clientes (anamnesis, antropometría, planes y notas) se quedan solo en local y nunca se suben al repositorio.
