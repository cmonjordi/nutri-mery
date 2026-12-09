#!/bin/sh
# Prepara la web de anamnesis para Vercel en `public/` (estática, sin servidor).
# Vercel lo ejecuta tras instalar las fuentes con `npm ci --prefix _generador`.
# Se puede probar en local: sh web/build.sh && python3 -m http.server -d public
set -e
cd "$(dirname "$0")/.."
F=_generador/node_modules/@fontsource-variable
rm -rf public
mkdir -p public/fuentes
cp web/index.html web/cliente.html web/comun.css web/tema.js web/app.js web/cliente.js web/controles.js web/isak.js web/anamnesis.js web/favicon.svg public/
cp plantilla_anamnesis.md public/
cp "$F/fraunces/files/fraunces-latin-full-normal.woff2" public/fuentes/fraunces.woff2
cp "$F/fraunces/files/fraunces-latin-full-italic.woff2" public/fuentes/fraunces-italic.woff2
cp "$F/dm-sans/files/dm-sans-latin-wght-normal.woff2" public/fuentes/dm-sans.woff2
# pdf.js para leer el PDF de ISAK en el navegador (con extensión .js para que se sirva como JavaScript)
mkdir -p public/pdfjs
cp _generador/node_modules/pdfjs-dist/build/pdf.min.mjs public/pdfjs/pdf.min.js
cp _generador/node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdfjs/pdf.worker.min.js
echo "Web lista en public/"
