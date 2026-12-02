# Plantilla del plan · formato que lee el generador

Esqueleto del plan. Cópialo a `personas/<cliente>/plan_fase<N>.md` y rellénalo. `_generador/build2.py` lee las secciones por sus títulos, así que **los `##` deben empezar exactamente igual** (`## 01 · Tu estrategia`, `## 04 · Desayunos`…). Los textos de los `###` sí se pueden cambiar: salen tal cual como títulos en el PDF.
Lo que va entre `<…>` se rellena. Ejemplo completo: el plan del primer cliente, en su carpeta de `personas/` (no se sube a git).
Los comentarios `<!-- … -->` son ayudas de formato: bórralos en el plan del cliente (el generador los ignora igualmente).

---

# Plan nutricional · <Nombre Apellido> · Fase <N>

## Portada

- **Etiqueta superior:** Plan nutricional personalizado
- **Fase:** Fase <N> de <total> · <fecha inicio> — <fecha fin>
- **Título:** <Palabra> *<palabra en cursiva>*
- **Subtítulo:** <una frase>
- **Nombre:** <Nombre Apellido>
- **Firma:** Eya Sales · Nutricionista

<!-- La palabra en *cursiva* del título sale en la segunda línea de la portada. -->

## 01 · Tu estrategia

### Dónde estás y hacia dónde vamos

| Masa corporal | Masa grasa (Withers) | Tejido muscular | Σ 6 pliegues |
|---|---|---|---|
| <00,0 kg> | <00,0 % (00,0 kg)> | <00,0 kg> | <00,0 mm> |

<Párrafo: comparación con la antropometría anterior y por qué esta estrategia.>

**Centro del gráfico circular:** <0.000> kcal / día

- **Proteína · <00> %:** ≈ <000> g/día (<0,0> g/kg). <Explicación en una frase.>
- **Carbohidratos · <00> %:** ≈ <000> g/día (<0,0> g/kg). <Explicación.>
- **Grasas · <00> %:** ≈ <000> g/día (<0,0> g/kg). <Explicación.>

> Son **medias semanales orientativas**, no números para clavar al gramo. <Gasto estimado y objetivo de ritmo.>

### Tu plan hasta <mes>

| Fase | Nombre | Fechas | Objetivo |
|---|---|---|---|
| **Fase 1 (actual)** | **<Nombre>** | <fechas> | <objetivo> |
| Fase 2 | <Nombre> | <fechas> | <objetivo> |

<!-- La fila con «(actual)» sale resaltada. -->

## 02 · Cómo funciona

### Elige, cocina, disfruta

Tu día tiene **<N> comidas**. <Explicación de los bloques.>

| Bloque | Energía | Macros |
|---|---|---|
| Desayunos | ≈ <000> kcal | <00> P · <00> C · <00> G |
| Comidas | ≈ <000> kcal | <00> P · <00> C · <00> G |
| Meriendas | ≈ <000> kcal | <00> P · <00> C · <00> G |
| Cenas | ≈ <000> kcal | <00> P · <00> C · <00> G |

**Reglas básicas**

- **<Regla>.** <Explicación.>
- **Pesa en crudo.** <…>
- **Pan 100 % integral y AOVE.** <…>
- **¿No te apetece algo?** Usa la tabla de intercambios (pág. <N>) <…>

**Lo que significan los iconos de las recetas:** airfryer · sartén · tupper · congelados · sin fuego · tiempo total

> **<Título nota>:** <nota con borde mostaza>

## 03 · Tu semana

### Una semana tipo

<Párrafo introductorio.>

|  | Lun | Mar | Mié | Jue | Vie | Sáb | Dom |
|---|---|---|---|---|---|---|---|
| Desayuno | D1–D4 | D1–D4 | D1–D4 | D1–D4 | D1–D4 | D1–D4 | D1–D4 |
| Comida | C1–C4 | C1–C4 | C1–C4 | C1–C4 | C1–C4 | C1–C4 | C1–C4 |
| Merienda (pre-entreno) | M1–M4 | M1–M4 | M1–M4 | M1–M4 | M1–M4 | — | — |
| Entreno | Fuerza ~19 h | <…> | <…> | <…> | <…> | <…> | Descanso |
| Cena | Ce1–Ce4 | Ce1–Ce4 | **<Día especial>** | Ce1–Ce4 | Ce1–Ce4 | Ce1–Ce4 | Ce1–Ce4 |

<!-- Celdas: «—» sale apagada, «**…**» resaltada, «Fuerza…» como entreno. -->

- **<Día · especial>:** <explicación corta, con la página de su pauta>
- **<Día · especial>:** <…>
- **<Día · especial>:** <…>

### Horario orientativo de un día de entreno

| 8–9 h | 14–15 h | 17–18 h | 19–20:30 h | 21–21:30 h |
|---|---|---|---|---|
| Desayuno | Comida | Merienda pre-entreno | **Entreno** | Cena post-entreno |

> **<Título>:** <nota opcional>

## 04 · Desayunos

*<Frase corta> · elige 1 de 4* · **≈ <000> kcal** · <00> P · <00> C · <00> G

### D1 · <Nombre de la receta>

*<Subtítulo>* · <10> min · <sartén> · <tupper> · **<000> kcal** · <00> P · <00> C · <00> G

| Ingrediente | Cantidad | Medida casera |
|---|---|---|
| <Ingrediente> | <000 g> | <medida> |

1. <Paso 1.>
2. <Paso 2.>
3. <Paso 3.>

> Consejo: <consejo>

### D2 · <…>

### D3 · <…>

### D4 · <…>

<!-- Igual para «## 05 · Comidas» (C1–C4), «## 06 · Meriendas» (M1–M4) y «## 07 · Cenas» (Ce1–Ce4).
     Etiquetas válidas (con icono): airfryer · sartén · tupper · congelados · sin fuego.
     El generador acepta cualquier número de recetas por toma (2 por página) y cualquier nº de tomas:
     toda «## NN · Nombre» con la línea «*… · elige 1 de N*» se pinta como sección de recetas. -->

## 05 · Comidas

## 06 · Meriendas

## 07 · Cenas

## 08 · Días especiales

### Vida real, mismo objetivo

#### <Día · ocasión>

*<Subtítulo u objetivo de la toma>*

- **<Etiqueta>:** <texto>
- **<Etiqueta>:** <texto>
- **<Etiqueta>:** <texto>

### Fuera de tu cocina

#### Comida en casa de <familiar>

*Come lo que haya, solo ajusta las raciones*

- **Proteína: ≈ <00> g.** <…>
- **Carbohidrato: ≈ <00> g.** <…>
- **Grasa: ≈ <00> g.** <…>

> **Regla de oro fuera de casa:** <…>

<!-- Cada «###» es una página (título del PDF) con hasta 3 bloques «####»; si hay más, sigue en otra página.
     Un bloque con viñetas Proteína / Carbohidrato / Grasa sale con el diseño de raciones.
     La última cita «>» de la sección sale al final como regla de oro. -->

## 09 · Suplementación

### Tus suplementos

<Párrafo introductorio.>

| Suplemento | Marca / formato | Dosis | Cuándo | Cómo |
|---|---|---|---|---|
| <Suplemento> | HSN · <formato> | <dosis> | <momento> | <explicación> |

**Resumen por momento del día**

- **Desayuno:** <…>
- **Comida:** <…>
- **Cena:** <…>
- **Antes de dormir:** <…>

**¿Se te complica o se te olvida?** No pasa nada: puedes tomarlo todo junto después de una comida. <…>

> **Cafeína:** <nota>

## 10 · Intercambios

### Cambia sin descuadrar

<Párrafo introductorio.>

| Proteína · ≈ 25 g | Carbohidrato · ≈ 50 g | Grasa · ≈ 10 g |
|---|---|---|
| <alimento> | <alimento> | <alimento> |

> **Ejemplo:** <…>

## 11 · Lista de la compra

### Tu compra semanal en Mercadona

<Párrafo: para cuántas comidas está calculada.>

| Sección | Producto | Semana | Formato orientativo |
|---|---|---|---|
| Carnicería | <producto> | <cantidad> | <formato> |
| Pedido HSN (no Mercadona) | <producto> | <cantidad> | <formato> |
| Otro supermercado (opcional) | <producto> | <cantidad> | <formato> |

<!-- Secciones con icono: Carnicería, Charcutería, Congelados, Lácteos y huevos, Refrigerados, Panadería, Despensa, Fruta y verdura. -->

## 12 · Seguimiento

### Cómo vamos a medir el progreso

1. **Peso en ayunas.** <…>
2. **Cintura.** <…>
3. **Fotos.** <…>
4. **Gimnasio (opcional).** <…>

### Qué esperamos ver

Son referencias, no metas: <…>

- **Primeras 2–3 semanas:** <…>
- **A partir de ahí:** <…>

### Revisiones con Eya

- **Cada 2 semanas:** <…>
- **Antropometría de control:** <…>
- **Ajustes:** <…>

> *<Frase final de cierre, opcional>*
