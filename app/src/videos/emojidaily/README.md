# EmojiDailyShort — la composición genérica del diario

Una sola composición de Remotion (1080 × 1920, 30 fps) que se renderiza **solo con props**. No se
toca código por vídeo: el guion llega como JSON (`inputProps`) y la composición decide layout,
duración y animación.

- `EmojiDailyShort.tsx` — la composición: tarjeta de gancho, N tarjetas, tarjeta de cierre.
- `emojis.ts` — catálogo de emojis dibujados con el `Pen` del motor (nada de fuentes de emoji del sistema).
- `props.ts` — normalización y valores por defecto (tolerante a datos incompletos).
- `paper.ts` — papel cálido 1080 × 1920, con semilla fija.
- `samples/` — JSON de ejemplo: `full.json`, `minimal.json`, `unknown.json`, `empty.json`, `eight.json`.

Registrada en `src/Root.tsx` como `EmojiDailyShort`; `calculateMetadata` hace que la duración salga
de `durationInFrames`, así que el worker no necesita saberla de antemano.

---

## 1. Esquema de props

Todo es opcional. Un JSON vacío (`{}`) también renderiza.

| prop | tipo | por defecto | notas |
|---|---|---|---|
| `hook` | `string` | `"¿Qué significa este emoji?"` | máx. 220 caracteres; `\n` fuerza salto de línea |
| `emojiKey` | `string` | `heart_red` | clave del catálogo (ver §2); desconocida → `generic` |
| `accentColor` | `string` | color propio del emoji | `#rrggbb` o `#rgb`; si falta o es inválido se usa el acento del emoji |
| `cards` | `array` | 3 tarjetas de ejemplo | 1–8 elementos; si falta o está vacío → las 3 por defecto |
| `cards[].label` | `string` | `"EMOJI n"` | máx. 28 caracteres, una línea |
| `cards[].text` | `string` | `"significado pendiente"` | máx. 90 caracteres, hasta 2 líneas |
| `cards[].emojiKey` | `string` | el `emojiKey` del gancho | desconocida → `generic` |
| `closing` | `string` | `"¿Cuál usas tú?"` | máx. 140 caracteres, hasta 2 líneas |
| `durationInFrames` | `number` | `600` (20 s) | se recorta a 90–1800 (3–60 s) |
| `cardStarts` | `number[]` | — | frames en que cada tarjeta toma el foco; alineado con la voz. Si falta o no mide `cards.length`, el foco camina repartido |
| `closeStart` | `number` | 87 % de la duración | frame del golpe del cierre; `-1` = el 87 % por defecto |

Ejemplo completo:

```json
{
  "hook": "¿Te mandan un corazón y no sabes qué significa?",
  "emojiKey": "heart_red",
  "accentColor": "#e8404f",
  "cards": [
    { "label": "ROJO", "text": "amor y romance", "emojiKey": "heart_red" },
    { "label": "VERDE", "text": "no es celos", "emojiKey": "heart_green" },
    { "label": "AZUL", "text": "confianza y calma", "emojiKey": "heart_blue" }
  ],
  "closing": "¿Cuál usas tú?",
  "durationInFrames": 600
}
```

`accentColor` tiñe el anillo interior de cada tarjeta, el subrayado de la etiqueta, la barra de la
tarjeta activa, la barra del cierre y la hairline de progreso del pie.

### Tolerancia a datos

| caso | resultado |
|---|---|
| falta `hook` / `closing` | texto por defecto |
| falta `cards` o es `[]` | 3 tarjetas por defecto |
| `cards` con 9+ elementos | se recortan a 8, sin error |
| un elemento de `cards` es un string | se usa como `text` |
| falta `emojiKey` en una tarjeta | hereda el emoji del gancho |
| `emojiKey` desconocida (gancho o tarjeta) | sticker `generic` (círculo con «?») |
| `accentColor` inválido (`"rojo"`, `"red"`) | acento propio del emoji |
| `durationInFrames` ausente / negativo / enorme | 600 / recorte a 90–1800 |
| un campo llega con el tipo equivocado | se ignora y se usa el valor por defecto |

Los textos largos se reducen de tamaño automáticamente y se recortan a 4 líneas (gancho) o 2
(cartas y cierre); el JSON inválido nunca rompe el render.

---

## 2. Claves de emoji

`EMOJI_KEYS` (en `emojis.ts`) es el mapa `clave → componente`; `EMOJI_CATALOG` guarda el dibujo con
el `Pen` y el acento. Todas las claves son válidas también en `cards[].emojiKey`.

| clave | dibujo | acento |
|---|---|---|
| `upside` | cara al revés 🙃 | `#f2c235` |
| `skull` | calavera 💀 | `#cfc2a4` |
| `nails` | uñas pintadas 💅 | `#e8404f` |
| `pray` | manos juntas 🙏 | `#e8b445` |
| `clown` | payaso 🤡 | `#ef7f2e` |
| `melt` | cara derritiéndose 🫠 | `#f2c235` |
| `heart_red` | corazón rojo | `#e8404f` |
| `heart_orange` | corazón naranja | `#f08a2e` |
| `heart_yellow` | corazón amarillo | `#f4c23c` |
| `heart_green` | corazón verde | `#4faa67` |
| `heart_blue` | corazón azul | `#4a83d3` |
| `heart_purple` | corazón morado | `#9463cf` |
| `heart_white` | corazón blanco | `#d8c8ae` |
| `rose` | rosa roja | `#cf3346` |
| `generic` | reserva: «?» dibujado | `#d9a441` |

Para añadir un emoji nuevo: una función de dibujo en `emojis.ts`, una entrada en `EMOJI_CATALOG` y
la clave queda disponible sin tocar la composición.

---

## 3. Renderizar

### 3.1 Script de casa (Chrome del sistema, el camino probado en este equipo)

```bash
cd D:/Nichos/Video/tools/cartoon-shorts/app

# stills: prefijo + frame(s) + escala
node scripts/emojidaily-render.mjs still src/videos/emojidaily/samples/full.json out/emojidaily/still_full_ 30,300 1

# vídeo completo, con el largo que pide el JSON
node scripts/emojidaily-render.mjs video src/videos/emojidaily/samples/full.json out/emojidaily/final.mp4 1 4

# preview mudo: rango de frames inclusivo [0, 269] = 9 s
node scripts/emojidaily-render.mjs video src/videos/emojidaily/samples/full.json out/emojidaily/preview_mudo.mp4 0.5 4 0,269
```

El script imprime la composición resuelta (`600 frames = 20.00 s`) antes de renderizar: si esa línea
no coincide con el JSON, el problema está en las props.

### 3.2 CLI de Remotion con `--props`

```bash
cd D:/Nichos/Video/tools/cartoon-shorts/app

# un still
npx remotion still src/index.ts EmojiDailyShort out/emojidaily/still.jpg \
  --props=src/videos/emojidaily/samples/full.json --frame=300

# el vídeo entero (la duración la fija el JSON)
npx remotion render src/index.ts EmojiDailyShort out/emojidaily/final.mp4 \
  --props=src/videos/emojidaily/samples/full.json --concurrency=4
```

`--props` acepta una ruta a JSON o JSON en línea. En este equipo los scripts de §3.1 son los que
usan el Chrome instalado; el CLI puede pedir su propio Chrome Headless Shell.

### 3.3 Worker del VPS (`POST /render`)

El worker ya pasa `inputProps` a `getCompositions` y a `renderMedia`, y `calculateMetadata` fija la
duración: **no hay que rebuildear ni indicar frames**.

```bash
curl -X POST http://<VPS>:8788/render \
  -H "x-render-token: $RENDER_TOKEN" \
  -H "content-type: application/json" \
  -d '{
    "project": "cartoon-shorts",
    "composition": "EmojiDailyShort",
    "scale": 1,
    "inputProps": {
      "hook": "¿Te mandan un corazón y no sabes qué significa?",
      "emojiKey": "heart_red",
      "accentColor": "#e8404f",
      "cards": [
        { "label": "ROJO", "text": "amor y romance", "emojiKey": "heart_red" },
        { "label": "VERDE", "text": "no es celos", "emojiKey": "heart_green" },
        { "label": "AZUL", "text": "confianza y calma", "emojiKey": "heart_blue" }
      ],
      "closing": "¿Cuál usas tú?",
      "durationInFrames": 600
    }
  }'
# -> { "id": "...", "status": "queued", "queuePosition": 1 }

curl -H "x-render-token: $RENDER_TOKEN" http://<VPS>:8788/status/<id>
curl -H "x-render-token: $RENDER_TOKEN" -o final.mp4 http://<VPS>:8788/out/<id>.mp4
```

`project` es el directorio del worker que contiene `package.json` (el `app/` copiado a
`PROJECTS_ROOT`); si allí se llama distinto, usa ese nombre. El bundle se cachea por huella del
proyecto: cambiar solo el JSON es cache hit, cambiar `src/` re-bundlea una vez.

---

## 4. Notas y limitaciones

- **Muda por diseño**: la composición no lleva pista de audio. La voz/música se monta después
  (o se añade en el worker de vídeo), igual que en los otros shorts.
- **Catálogo cerrado**: un emoji nuevo exige dibujarlo en `emojis.ts` (es código, no dato).
- **Auto-ajuste heurístico**: el tamaño de texto se estima por longitud de cadena, no se mide glifo
  a glifo; con textos absurdamente largos entra el recorte por líneas (`line-clamp`).
- **Un solo acento global** para todas las tarjetas; no hay color por tarjeta.
- **1–8 tarjetas**: menos de 3 también renderiza (las tarjetas se hacen más altas); más de 8 se
  descartan.
- **Herramientas gráficas**: el layout asume 1080 × 1920; no es responsive a otros aspect ratios.
- El cierre es visible desde el principio (ancla el pie del póster) y recibe el golpe de animación al
  87 % de la duración; si el vídeo es muy corto, ese golpe cae casi al final.
- Con `npx remotion studio src/index.ts` puedes pegar el JSON en el panel de props para previsualizar
  sin renderizar.
