# Word-level alignment for the four pending emoji shorts (emojidic, emojinegro, emojirona, emojiarm).
# Same technique as emojihearts / emojimal: faster-whisper small (CPU, int8), language es, word timestamps,
# initial_prompt = the exact script so the model does not "translate" the dictionary phrasing.
# Writes app/audio/<project>/cache/{voice.wav, words_raw.json}. The cuts in each story.ts are derived from
# these times (cut = round(word_start * 30) - 5 frames).
import json
import os
import subprocess

from faster_whisper import WhisperModel

APP = "D:/Nichos/Video/tools/cartoon-shorts/app"
MODEL = ("D:/Nichos/Video/_models/faster-whisper/"
         "models--Systran--faster-whisper-small/snapshots/536b0662742c02347bc0e980a01041f333bce120")

PROMPTS = {
    "emojidic": (
        "Estos seis emojis los mandas todos los días. Esto es lo que significan de verdad. "
        "Lágrimas de risa: risa incontrolable y contagiosa. Fuego: algo buenísimo, atractivo o en tendencia. "
        "Cien: acuerdo total, o que algo está perfecto. Corazones: fascinación, deseo o admiración. "
        "Ojos: interés, o un claro «cuéntame más». Brillos: énfasis, brillo, o incluso sarcasmo. "
        "¿Cuál de los seis usas más?"
    ),
    "emojinegro": (
        "Ese corazón negro no significa lo que crees. No es «te odio». "
        "En un velorio, es duelo: acompaña sin decir nada. Con una frase irónica, es humor negro. "
        "En una portada o una playlist, es estética. El uso más común, según Emojipedia, sigue siendo amor. "
        "El «se acabó» lo inventaron las redes, no los datos. ¿Y tú, para qué lo usas?"
    ),
    "emojirona": (
        "Una rosa no siempre es una rosa. De tu crush, a medianoche: un halago con segunda intención. "
        "De tu tía, en un «buenos días»: cortesía. En China, a un cliente le dicen «gracias». "
        "De un compañero, sin más texto: indirecta. Después de una discusión, con falsa cortesía: ironía. "
        "¿Y a ti qué te quiso decir?"
    ),
    "emojiarm": (
        "No todos los emojis de amor dicen lo mismo. Dos corazones: cariño de todos los días. "
        "El beso: cariño cercano, un buenas noches. Tres corazones: ternura, el amor que te calma. "
        "Corazones en los ojos: flechazo y adoración. Corazón con destellos: amor que brilla, se nota. "
        "Corazón en llamas: pasión, deseo, puro fuego. ¿Cuál mandas tú cuando te gusta alguien?"
    ),
}


def run(project, model):
    here = os.path.join(APP, "audio", project)
    cache = os.path.join(here, "cache")
    os.makedirs(cache, exist_ok=True)
    wav = os.path.join(cache, "voice.wav")
    if not os.path.exists(wav):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i",
                        os.path.join(APP, "public", project, "audio", "narration.mp3"),
                        "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", wav], check=True)
    segments, info = model.transcribe(
        wav, language="es", beam_size=5, word_timestamps=True,
        initial_prompt=PROMPTS[project], vad_filter=False, condition_on_previous_text=False,
    )
    words, text = [], []
    for seg in segments:
        text.append(seg.text.strip())
        for w in seg.words:
            words.append({"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)})
    out = {"text": " ".join(t for t in text if t), "words": words}
    with open(os.path.join(cache, "words_raw.json"), "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print(f"\n===== {project}: {len(words)} words, audio {info.duration:.3f} s =====")
    print(out["text"])
    for w in words:
        print(f"{w['s']:7.3f} {w['e']:7.3f}  {w['w']}")


def main():
    model = WhisperModel(MODEL, device="cpu", compute_type="int8")
    for p in ("emojidic", "emojinegro", "emojirona", "emojiarm"):
        run(p, model)


if __name__ == "__main__":
    main()
