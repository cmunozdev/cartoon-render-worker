# Emojis de amor según lo que sientes — guion, escala y fuentes

**Serie:** Significado de los emojis · **Vídeo 6**
**Formato:** 1080 × 1920, 30 fps, **486 frames = 16,200 s**, mudo (preview sin voz ni música)
**Composición:** `EmojiAmorShort` · `src/videos/emojiarm/EmojiAmorShort.tsx`
**Duración:** 60 palabras ÷ 3,7 palabras/s = 16,2162 s → `round(16,2162 × 30) = 486` frames
**Ángulo:** la escala de intensidad del amor, del cariño al amor declarado. No repite el “corazón por color”
del vídeo 1 ni el “usas mal los emojis” del vídeo 2.

---

## Guion exacto (para narrar)

> No todos los emojis de amor dicen lo mismo.
> Dos corazones: cariño de todos los días.
> El beso: cariño cercano, un buenas noches.
> Tres corazones: ternura, el amor que te calma.
> Corazones en los ojos: flechazo y adoración.
> Corazón con destellos: amor que brilla, se nota.
> Corazón en llamas: pasión, deseo, puro fuego.
> ¿Cuál mandas tú cuando te gusta alguien?

**60 palabras.** Sin hashtags, sin acotaciones, sin marcas de lectura. Los dos puntos hacen la pausa.

### Reparto por tarjeta

| # | Tarjeta | Emoji | Nivel | Palabras | Desde | Hasta | Frames | Seg |
|---|---------|-------|:-----:|---------:|------:|------:|-------:|----:|
| 1 | Gancho | 💕 😍 ❤️‍🔥 | 0 | 9 | 0 | 73 | 73 | 2,433 |
| 2 | Dos corazones | 💕 | 1 | 7 | 73 | 130 | 57 | 1,900 |
| 3 | Beso | 😘 | 2 | 7 | 130 | 186 | 56 | 1,867 |
| 4 | Carita con corazones | 🥰 | 3 | 8 | 186 | 251 | 65 | 2,167 |
| 5 | Ojos de corazón | 😍 | 4 | 7 | 251 | 308 | 57 | 1,900 |
| 6 | Corazón brillante | 💖 | 5 | 8 | 308 | 373 | 65 | 2,167 |
| 7 | Corazón en llamas | ❤️‍🔥 | 6 | 7 | 373 | 429 | 56 | 1,867 |
| 8 | Cierre | — | 6 | 7 | 429 | 486 | 57 | 1,900 |
| | **Total** | | | **60** | | | **486** | **16,200** |

Cada corte = `palabras acumuladas ÷ 60 × 486`, redondeado. La última tarjeta mantiene el medidor lleno (6/6)
para que la pregunta final se lea sobre la escala completa.

### Texto en pantalla (no es la locución)

| Nivel | Emoji | Nombre sobre la tarjeta | Línea grande | Nota de fuente (itálica) |
|:-----:|-------|-------------------------|--------------|--------------------------|
| 1 | 💕 | DOS CORAZONES | Cariño cotidiano, también con amigos. | Emojipedia: «el amor está en el aire». |
| 2 | 😘 | BESO | Un beso de buenas noches. | Emojipedia: despedida o buenas noches. |
| 3 | 🥰 | CARITA CON CORAZONES | Ternura que te calma. | Emojipedia: «sentimental, pero no sexual». |
| 4 | 😍 | OJOS DE CORAZÓN | Flechazo y adoración. | Emojipedia: amor, enamoramiento, adoración. |
| 5 | 💖 | CORAZÓN BRILLANTE | Amor que brilla y se nota. | Emojipedia: corazón rosa con destellos. |
| 6 | ❤️‍🔥 | CORAZÓN EN LLAMAS | Pasión: amor que quema. | Emojipedia: «amor o deseo extremo». |

Las tarjetas condensan la idea; la locución la desarrolla. Es el mismo reparto que en el vídeo 2
(la voz explica, la tarjeta remata), y evita que el texto de pantalla sea un teleprónter.

---

## Orden de intensidad y por qué

La escala no es oficial: Unicode no publica un ranking de amor. Es una síntesis editorial de lo que
Emojipedia y la prensa documentan sobre **intensidad emocional**, no sobre compromiso de pareja.

| Nivel | Emoji | Lo que dicen las fuentes | Por qué va aquí |
|:-----:|-------|--------------------------|-----------------|
| 1 | 💕 Dos corazones | «Two pink love hearts, one larger than the other. Can be used to display that “love is in the air”.» | Es el corazón genérico y el segundo más usado en Twitter (2020) tras ❤️: cabe con amigos, familia y pareja sin declarar nada. El escalón más bajo y el más seguro. |
| 2 | 😘 Beso | «May represent a kiss goodbye or good night and convey feelings of love and affection more generally.» | Afecto dirigido a una persona concreta, pero de despedida o rutina. Emojipedia lo describe como más romántico que 🥰, lo que lo sube un peldaño en intimidad. |
| 3 | 🥰 Carita con corazones | «Expresses a range of happy, affectionate feelings, especially being in love.» Blog: «glowing but gratified, radiant but relaxed», «sentimental but not sexual, loving but not lustful». | Amor tierno y seguro: el que se siente, no el que se declara. Su propio análisis lo separa de 😍 por ser reactivo («you give me the warm and fuzzies») y no activo. |
| 4 | 😍 Ojos de corazón | «Often conveys enthusiastic feelings of love, infatuation, and adoration.» Blog: «more excited and enthusiastic… “I go gaga for you!”», «a like button with an exclamation point». | Pico de entusiasmo: flechazo, adoración, el “me encanta” que también se manda a una pizza o a un cachorro. Muy intenso, pero no necesariamente profundo. |
| 5 | 💖 Corazón brillante | «A pink love heart with stars around it, making it look like it is sparkling or shimmering.» Emojipedia lo agrupa entre los *elaborated hearts*: los destellos son el rasgo que lo separa de los corazones simples. | Corazón suelto, sin cara: no es una reacción, es una afirmación. Los destellos lo marcan como especial y luminoso: el escalón del amor que se nota y se declara. |
| 6 | ❤️‍🔥 Corazón en llamas | «A heart shown on fire, for extreme or passionate forms of love or lust. Most representative of desire or lust.» | El techo de la escala: deseo explícito. Emojipedia añade que también puede señalar un amor pasado que se quema, pero el uso dominante es pasión. |

### El punto discutible, dicho en voz alta

- **😍 frente a 💖** es el salto más fino. 😍 es una reacción intensa (se puede mandar a una persona, a una
  comida o a un famoso); 💖 es un corazón autónomo, el que se usa para declarar. Por eso 💖 va después:
  menos exclamación, más afirmación.
- **💖 es el más ambiguo de la escala.** El País (01/11/2025) abre su reportaje justo con eso: un corazón
  rosa con estrellitas enviado a una amiga «puede desatar la confusión, la ilusión o el pánico». El vídeo
  lo coloca en 5 por su lectura de amor que brilla, no porque sea un código cerrado.
- **🥰 frente a 😍**: Emojipedia avisa de que mucha gente los usa igual. La diferencia que sostiene el vídeo
  es la de su propio análisis: 😍 envía el amor (activo), 🥰 lo recibe (reactivo).
- **No hay escala de “corazones por color”**: eso es el vídeo 1 y aquí no se toca.

---

## Cómo está hecho

- **Dibujo:** los seis emojis están dibujados con el `Pen` del motor (`love.ts`), sin fuente de emojis del
  sistema. Corazón de dos lóbulos con seis curvas bézier y ondulación a mano (mismo patrón que
  `emojihearts/hearts.ts`), caras amarillas con el degradado cálido de la serie.
- **Se distinguen a tamaño de miniatura:** 💕 dos corazones sin destellos · 😘 un ojo guiñado, labios
  fruncidos y un corazón fuera de la cara · 🥰 ojos cerrados y tres corazones flotando · 😍 corazones por
  ojos y boca abierta con dientes y lengua · 💖 un corazón con tres destellos de cuatro puntas y puntos ·
  ❤️‍🔥 tres lenguas de fuego con punta afilada detrás del corazón rojo.
- **Medidor de intensidad:** seis barras de altura creciente (26 → 80 px) bajo el rótulo INTENSIDAD; se
  encienden una por tarjeta con un rebote de 9 frames y el contador sube de 0/6 a 6/6. Las barras apagadas
  se ven al 56 % de su altura para que la escala se lea desde el primer frame.
- **Movimiento:** entrada con overshoot de 10 frames, latido doble y respiración lenta por sticker; shake
  amortiguado solo en el cierre. El fondo de papel se mece 9-11 px.
- **Assets propios:** `public/emojiarm/fonts/Lora.ttf` (copia local, no se lee de `emojimal`).

---

## Fuentes

Todas consultadas el **1 de diciembre de 2026**. Las citas son textuales de la fuente.

1. **Emojipedia — Smiling Face with Heart-Eyes 😍**
   «Often conveys enthusiastic feelings of love, infatuation, and adoration, e.g., I love/am in love with
   this person or thing.»
   https://emojipedia.org/smiling-face-with-heart-eyes

2. **Emojipedia — Smiling Face with Hearts 🥰**
   «Expresses a range of happy, affectionate feelings, especially being in love.»
   https://emojipedia.org/smiling-face-with-hearts

3. **Emojipedia Blog — “What Does The 🥰 Smiling Face With Hearts Emoji Mean?”**
   «😍 … has a more excited and enthusiastic expression… “I go gaga for you!” 🥰 … is glowing but gratified,
   radiant but relaxed… “You give me the warm and fuzzies!” … sentimental but not sexual, loving but not
   lustful.»
   https://blog.emojipedia.org/emojiology-smiling-face-with-hearts/

4. **Emojipedia — Face Blowing a Kiss 😘**
   «May represent a kiss goodbye or good night and convey feelings of love and affection more generally.»
   https://emojipedia.org/face-blowing-a-kiss

5. **Emojipedia — Two Hearts 💕**
   «Two pink love hearts, one larger than the other. Can be used to display that “love is in the air”.»
   https://emojipedia.org/two-hearts

6. **Emojipedia — Sparkling Heart 💖**
   «A pink love heart with stars around it, making it look like it is sparkling or shimmering.»
   https://emojipedia.org/sparkling-heart

7. **Emojipedia Blog — “What Every Heart Emoji Really Means” (K. Broni, J. Burge, 11/02/2021)**
   Agrupa 💖 entre los *elaborated hearts* («💖 Sparkling Heart, 💘 Heart with Arrow, 💝 Heart with Ribbon»)
   y sitúa 💕 como el segundo corazón más usado en Twitter en 2020, tras ❤️.
   https://blog.emojipedia.org/what-every-heart-emoji-really-means/

8. **Emojipedia — Heart on Fire ❤️‍🔥**
   «A heart shown on fire, for extreme or passionate forms of love or lust. Most representative of desire or
   lust, this emoji may also indicate a sense of burning a past love and moving on.»
   https://emojipedia.org/heart-on-fire

9. **El País — “Dime qué emoji de corazón envías y te diré quién eres” (Juanjo Villalba, 01/11/2025)**
   «Uno de esos rosas con estrellitas alrededor, enviado a una amiga, puede desatar la confusión, la ilusión
   o el pánico.» (Artículo de pago: solo se leyó la entradilla y el primer párrafo.)
   https://elpais.com/estilo-de-vida/2025-11-01/dime-que-emoji-de-corazon-envias-y-te-dire-quien-eres.html

10. **Dictionary.com — Heart on Fire ❤️‍🔥**
    «It can be used to represent passionate love (“burning love”) or intense liking of something.»
    https://www.dictionary.com/culture/emoji/heart-on-fire-emoji

---

## Limitaciones

1. **Mudo por alcance.** Este vídeo es el preview sin voz ni música; no se generó audio, no se publicó nada
   y no se tocó YouTube. La duración se calcula con la regla de 3,7 palabras/s, no con una toma real.
2. **La escala es editorial.** Unicode no ordena los emojis por intensidad. El orden se apoya en las
   definiciones citadas, pero 😍 ↔ 💖 es un salto defendible, no un hecho medible.
3. **💖 es ambiguo de verdad.** El País lo documenta: el mismo corazón rosa con destellos puede leerse como
   amistad, coqueteo o declaración. El vídeo lo usa en su lectura más romántica y lo dice en la tarjeta.
4. **Estilización propia.** Los diseños no replican a Apple, Google ni WhatsApp: el color exacto del corazón
   y la forma de los labios cambian por plataforma.
5. **Sin voz no hay re-timeo real.** Los cortes están repartidos por presupuesto de palabras. Si se graba la
   locución, conviene re-timear con faster-whisper como en los vídeos 1 y 2 (corte 5 frames antes de la
   palabra que abre la frase).

---

## Reproducir

```
cd app
node scripts/stills.mjs EmojiAmorShort out/emojiarm/still_ 20,105,165,275,400 1
TEMP='D:\Nichos\Video\tools\cartoon-shorts\app\tmp\remotion' \
TMP='D:\Nichos\Video\tools\cartoon-shorts\app\tmp\remotion' \
npx remotion render src/index.ts EmojiAmorShort out/emojiarm/preview_mudo.mp4 \
  --codec=h264 --crf=18 --pixel-format=yuv420p --concurrency=2
```
