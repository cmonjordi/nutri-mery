#!/bin/sh
# Prepara la web de anamnesis para Vercel en `public/` (estática, sin servidor).
# Vercel lo ejecuta tras instalar las fuentes con `npm ci --prefix _generador`.
# Se puede probar en local: sh web/build.sh && python3 -m http.server -d public
set -e
cd "$(dirname "$0")/.."
F=_generador/node_modules/@fontsource-variable
rm -rf public
mkdir -p public/fuentes
cp web/index.html web/cliente.html web/comun.css web/app.js web/cliente.js web/controles.js web/anamnesis.js public/
cp plantilla_anamnesis.md public/
cp "$F/fraunces/files/fraunces-latin-full-normal.woff2" public/fuentes/fraunces.woff2
cp "$F/fraunces/files/fraunces-latin-full-italic.woff2" public/fuentes/fraunces-italic.woff2
cp "$F/dm-sans/files/dm-sans-latin-wght-normal.woff2" public/fuentes/dm-sans.woff2
echo "Web lista en public/"
