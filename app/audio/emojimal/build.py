# "Emojis que usas mal todos los días" - original light score + synthesized pop/whoosh/thump SFX + narration mix.
# Same family as the EmojiHearts score (video 1): C major, 120 bpm, plucks + bass + vibraphone + music box +
# brush kit, all synthesized with the cartoon engine's numpy modules (templates/audio: dsp, instruments,
# sfx_gen). No samples, no third-party audio, no ElevenLabs call.
#
# Variation on video 1 (so it is not the same piece): new 8-bar progression (I - V6 - vi - IV - I6 - ii - IV - V
# instead of C - Am - F - G - C - Em - F - C), new melody, syncopated ukulele arpeggio, shaker on the upbeats
# only, and a 2-bar coda (F - C) that lands the tonic under the closing question. The 8 A-section bars are the
# piece; bars 9-10 are the written coda that fills the 3.7 s the longer voice needs.
#
# Mix chain follows templates/audio/mix.py: voice gain only, music and SFX at 50 % of the voice level
# (music -6 LU before ducking), music ducked -4 dB while the narrator speaks (keyed from the faster-whisper
# word times, never from the audio), 4x-oversampled look-ahead limiter from mix.py itself, master to
# -15 LUFS with a true-peak ceiling of -1.2 dBTP.
#
# Output: app/public/emojimal/audio/master.wav, exactly 947374 samples = 19.736958 s / 48 kHz / stereo / 24-bit
# (the voice file is 19.736961 s as measured by ffprobe; at 48 kHz that is 947374.128, so we keep the nearest
# sample and the picture's 592 frames = 19.7333 s).
import os
import sys
import json
import time
import subprocess
import numpy as np
from scipy import ndimage

AUDIO_LIB = "D:/Nichos/Video/tools/cartoon-shorts/templates/audio"
sys.path.insert(0, AUDIO_LIB)
import dsp
import instruments as I
import sfx_gen as G
import mix as M  # limiter + ebur128 report: the same mastering stage as the engine's mix.py
from dsp import (SR, ns, tt, TAU, dbg, rng, st, place, pan, fades, read_wav, write_wav, integrated,
                 momentary, short_term, lra, true_peak, make_ir, convolve_st, hp, lp, bp)

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
APP = "D:/Nichos/Video/tools/cartoon-shorts/app"
NARR = os.path.join(APP, "public/emojimal/audio/narration.mp3")
OUT = os.path.join(APP, "public/emojimal/audio/master.wav")
DUR = 19.736961
N = ns(DUR)
FPS = 30
BPM = 120
BEAT = 60.0 / BPM          # 0.5 s
BAR = 4 * BEAT             # 2.0 s
TARGET_LUFS = -15.0
CEIL_DBTP = -1.2
DUCK_DB = -4.0
MUSIC_LU = -6.0            # 50 % of the voice (integrated, before ducking)
os.makedirs(CACHE, exist_ok=True)


def log(*a):
    print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)


# ------------------------------------------------------------------ voice
def load_voice():
    wav = os.path.join(CACHE, "voice.wav")
    if not os.path.exists(wav):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", NARR, "-ac", "1", "-ar", str(SR),
                        "-c:a", "pcm_s16le", wav], check=True)
    x, sr = read_wav(wav)
    assert sr == SR, sr
    v = x[0] if x.shape[0] == 1 else x.mean(0)
    out = np.zeros(N)
    out[: min(N, len(v))] = v[:N]
    return out


def load_words():
    with open(os.path.join(CACHE, "words_raw.json"), encoding="utf-8") as fh:
        words = json.load(fh)["words"]
    for w in words:
        if w["e"] > DUR:
            w["e"] = round(DUR, 3)
    return words


def speech_spans(words, merge=0.30):
    sp = []
    for w in words:
        s, e = float(w["s"]), float(w["e"])
        if sp and s - sp[-1][1] < merge:
            sp[-1][1] = max(sp[-1][1], e)
        else:
            sp.append([s, e])
    return sp


def duck_db(spans, depth=DUCK_DB, pre=0.10, post=0.16, att=0.06, rel=0.35):
    """same keying as mix.py, parameterised by this clip's duration"""
    ctrl = 1000
    nc = int(DUR * ctrl) + 2
    va = np.zeros(nc)
    for s, e in spans:
        va[max(0, int((s - pre) * ctrl)): int((e + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    env = np.zeros(nc)
    e = 0.0
    for i in range(nc):
        tgt = va[i]
        e += (tgt - e) * (ka if tgt > e else kr)
        env[i] = e
    return np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, depth * env)


# ------------------------------------------------------------------ score
# A section: I - V6 - vi - IV - I6 - ii - IV - V (8 bars, 16 s). Coda: IV - I (bars 9-10, 16-20 s).
PROG = ["C", "G/B", "Am", "F", "C/E", "Dm", "F", "G", "F", "C"]
CH = {
    "C":   dict(root=48, tones=[60, 64, 67, 72]),
    "G/B": dict(root=47, tones=[59, 62, 67, 71]),
    "Am":  dict(root=45, tones=[57, 60, 64, 69]),
    "F":   dict(root=41, tones=[53, 57, 60, 65]),
    "C/E": dict(root=40, tones=[52, 55, 60, 64]),
    "Dm":  dict(root=38, tones=[50, 53, 57, 62]),
    "G":   dict(root=43, tones=[55, 59, 62, 67]),
}
# (bar, beat, beats, midi) - a new theme: it opens on the 5th, falls in dotted steps, and answers low
MEL = [
    (0, 0, 1, 79), (0, 1, 0.5, 81), (0, 1.5, 0.5, 79), (0, 2, 1, 76), (0, 3, 1, 74),
    (1, 0, 1.5, 74), (1, 1.5, 0.5, 71), (1, 2, 1, 74), (1, 3, 1, 79),
    (2, 0, 1, 81), (2, 1, 1, 84), (2, 2, 1.5, 81), (2, 3.5, 0.5, 79),
    (3, 0, 1, 77), (3, 1, 1, 76), (3, 2, 2, 72),
    (4, 0, 0.5, 76), (4, 0.5, 0.5, 79), (4, 1, 0.5, 84), (4, 1.5, 1.5, 83), (4, 3, 1, 79),
    (5, 0, 1, 81), (5, 1, 1, 79), (5, 2, 1, 77), (5, 3, 1, 74),
    (6, 0, 1, 72), (6, 1, 1, 77), (6, 2, 1, 81), (6, 3, 1, 79),
    (7, 0, 2, 74), (7, 2, 1, 71), (7, 3, 1, 67),
    (8, 0, 1, 77), (8, 1, 1, 81), (8, 2, 2, 84),                       # coda: F
    (9, 0, 4, 84),                                                      # coda: C, rings to the end
]
F = I.m2f


def kick(r, vel=0.45):
    t = tt(0.24)
    f = 50 + 80 * np.exp(-t / 0.016)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.060)
    click = lp(r.standard_normal(len(t)), 2600) * np.exp(-t / 0.004) * 0.25
    return fades((y + click) * vel, 0.0012, 0.04)


def build_music(cues):
    r = rng(20261201)
    m = np.zeros((2, N))
    for b, name in enumerate(PROG):
        ch = CH[name]
        t0 = b * BAR
        coda = b >= 8
        # soft vibes chord on the downbeat (warmth, no mud); the coda voices it lower and longer
        for k, midi in enumerate(ch["tones"][1:]):
            x = I.vibes(F(midi), vel=0.15 if not coda else 0.17, r=r, dur=1.5 if not coda else 2.2)
            place(m, pan(x, -0.10 + 0.10 * k), t0 + 0.005 * k, 1.0)
        # bass on 1 and 3; the coda holds the root
        for bt in ((0, 2) if not coda else (0,)):
            x = I.pluck(F(ch["root"] - 12), vel=0.42, r=r, dur=0.75 if not coda else 1.8, bright=0.22)
            place(m, pan(x, 0.0), t0 + bt * BEAT, 1.0)
        # ukulele arpeggio: syncopated sixths on the off-eighths (video 1 ran straight eighths)
        if not coda:
            seq = [(0, 0), (0.5, 2), (1.5, 1), (2.0, 3), (2.5, 2), (3.5, 1)]
        else:
            seq = [(0, 0), (0.5, 2), (1.0, 1), (1.5, 3)]
        for bt, deg in seq:
            midi = ch["tones"][deg] + (12 if deg >= 3 else 0)
            x = I.pluck(F(midi), vel=0.30 if bt % 1 == 0 else 0.24, r=r, dur=0.45, bright=0.70)
            place(m, pan(x, -0.30), t0 + bt * BEAT, 1.0)
        if not coda:
            # light kit: kick 1 & 3, brush 2 & 4, shaker only on the upbeats
            for bt in (0, 2):
                place(m, kick(r, 0.33), t0 + bt * BEAT, 1.0)
            for bt in (1, 3):
                x = I.brush(vel=0.12, r=r, dur=0.32)
                place(m, pan(x, 0.30), t0 + bt * BEAT, 1.0)
            for bt in (0.5, 1.5, 2.5, 3.5):
                x = I.brush(vel=0.030, r=r, dur=0.075, swish=True)
                place(m, pan(x, 0.38), t0 + bt * BEAT + 0.012, 1.0)
        cues.append((t0, f"bar {b + 1}: {name}" + (" (coda)" if coda else "")))
    # melody (music box) - the theme that makes it feel like a friendly guide
    for (b, bt, d, midi) in MEL:
        t = b * BAR + bt * BEAT
        x = I.musicbox(F(midi), vel=0.60 if b < 8 else 0.52, r=r, dur=1.35 if b < 8 else 2.4)
        g = I.glock(F(midi + 12), vel=0.09 if b < 8 else 0.07, r=r, dur=1.0)
        place(m, pan(g, 0.20), t, 1.0)
        place(m, pan(x, 0.10), t, 1.0)
        cues.append((t, f"melody {midi}"))
    # small music-box turnaround at the tonic in the coda (C6 G5 E5 C5), answers the closing question
    for k, midi in enumerate([84, 79, 76, 72]):
        place(m, pan(I.musicbox(F(midi), vel=0.34, r=r, dur=1.1), 0.16), 18.0 + 0.115 * k, 1.0)
    cues.append((18.0, "coda arpeggio C6 G5 E5 C5"))
    # a small room so the plucks sit in one space
    ir = make_ir(0.85, 31, pre=0.010)
    m = m + 0.13 * convolve_st(m, ir)
    return m


# ------------------------------------------------------------------ sfx
def pop(r, f0=900.0, f1=300.0, dur=0.15):
    t = tt(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.018)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.036)
    click = hp(r.standard_normal(len(t)), 3200) * np.exp(-t / 0.004) * 0.30
    return fades(y + click, 0.0008, 0.03)


def thump(r, dur=0.42):
    """the extra hit on the closer: a chest-level downbeat, not a drum fill"""
    t = tt(dur)
    f = 52 + 96 * np.exp(-t / 0.022)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.115)
    body = lp(r.standard_normal(len(t)), 240, 2) * np.exp(-t / 0.055) * 0.55
    click = bp(r.standard_normal(len(t)), 900, 3600, 1) * np.exp(-t / 0.004) * 0.16
    return fades(y + body + click, 0.001, 0.09)


def sparkle(r):
    out = np.zeros((2, ns(0.7)))
    for k, midi in enumerate([88, 91, 96]):
        x = I.musicbox(F(midi), vel=0.24, r=r, dur=0.5)
        place(out, pan(x, -0.2 + 0.2 * k), 0.04 * k, 1.0)
    return out


CUTS = [("upside", 72), ("skull", 147), ("nails", 234), ("pray", 321),
        ("clown", 407), ("melt", 488), ("close", 557)]


def build_sfx(vpeak):
    r = rng(777)
    s = np.zeros((2, N))
    E = []

    def at_peak(x, db):
        """scale an event so its sample peak sits `db` under the voice peak (transient = peak rule)"""
        x = st(x)
        cur = 20 * np.log10(np.abs(x).max() + 1e-12)
        return x * dbg(vpeak - db - cur)

    def add(x, db, t, name, what):
        """place one event and record its own peak (not the overlap's), so the cue sheet is honest"""
        y = at_peak(x, db)
        place(s, y, t, 1.0)
        E.append((t, name, what, 20 * np.log10(np.abs(y).max() + 1e-12)))

    for name, fr in CUTS:
        t = fr / FPS
        # whoosh into the cut, pop on it: the pop is the same gesture as video 1, a different colour
        w = G.whoosh(0.38, r, peak=0.15, f_lo=420, f_hi=2800, width=0.85, tail=0.22, air=0.20)
        add(w, 14.0, max(0.0, t - 0.16), name, "whoosh")
        p = pop(r) if name != "close" else pop(r, 760, 240, 0.18)
        add(p, 8.0, t + 0.008, name, "pop")
        if name == "close":
            # the three-beat shake starts 2 frames into the closer: hit it once, hard and low
            add(thump(r), 5.0, t + 2 / FPS, "close shake", "low thump")
            add(sparkle(r), 13.0, t + 0.02, "close", "music-box sparkle")
    return s, E


# ------------------------------------------------------------------ report
def section_table(v, m, s, words):
    Mv, Mb = momentary(v), momentary(m + s)
    tc = np.arange(len(Mv)) * 0.01 + 0.2
    speak = np.zeros(len(tc), bool)
    for w in words:
        speak |= (tc >= float(w["s"]) + 0.03) & (tc <= float(w["e"]) - 0.03)
    speak &= Mv > lufs(v) - 10
    rows = []
    spans = [("hook", 0.0, 72 / FPS)]
    spans += [(CUTS[i][0], CUTS[i][1] / FPS, (CUTS[i + 1][1] if i + 1 < len(CUTS) else 592) / FPS)
              for i in range(len(CUTS))]
    for name, a, b in spans:
        k = speak & (tc >= a) & (tc < b) & np.isfinite(Mb) & (Mb > -70)
        if k.sum() <= 5:
            rows.append((name, a, b, 0.0, float("nan"), float("nan")))
            continue
        rows.append((name, a, b, float(k.sum()) * 0.01,
                     float(np.percentile(Mv[k] - Mb[k], 10)), float(np.median(Mv[k] - Mb[k]))))
    return rows


def lufs(x):
    v = integrated(x)
    return v if np.isfinite(v) else -99.0


def main():
    t_start = time.time()
    words = load_words()
    spans = speech_spans(words)
    v = st(load_voice())
    vI = lufs(v)
    log(f"voice: {vI:.2f} LUFS, TP {true_peak(v):.2f} dBTP, {N} samples = {N / SR:.6f} s")

    cues = []
    m = build_music(cues)
    m = st(m)
    G0 = (vI + MUSIC_LU) - lufs(m)
    m = m * dbg(G0)
    log(f"music: {lufs(m):.2f} LUFS raw -> {G0:+.2f} dB -> {lufs(m):.2f} LUFS (voice {MUSIC_LU:+.1f} LU)")

    dk = duck_db(spans)
    m = m * dbg(dk)[None, :]
    m_speech = float(np.mean(dk[ns(spans[0][0]):ns(spans[-1][1])]))
    log(f"duck: {DUCK_DB:+.1f} dB while speaking (mean {m_speech:+.2f} dB over the spoken region)")

    s_st, E = build_sfx(20 * np.log10(np.abs(v).max() + 1e-12))
    log(f"sfx: {lufs(s_st):.2f} LUFS, {len(E)} events, peak {20 * np.log10(np.abs(s_st).max() + 1e-12):.2f} dBFS")

    # gentle ends: music in at 0, everything out over the last 0.30 s (exact N samples kept)
    m[:, :ns(0.06)] *= np.linspace(0, 1, ns(0.06))[None, :]
    tail = ns(0.30)
    m[:, N - tail:] *= np.linspace(1, 0, tail)[None, :] ** 1.5

    mix0 = v + m + s_st
    G = TARGET_LUFS - lufs(mix0)
    for it in range(5):
        y, g3 = M.limiter(mix0 * dbg(G), ceil_db=CEIL_DBTP)
        L = lufs(y)
        log(f"master {it}: gain {G:+.2f} dB -> {L:.2f} LUFS, TP {true_peak(y):.2f} dBTP, max GR {-20 * np.log10(g3.min()):.2f} dB")
        if abs(L - TARGET_LUFS) < 0.02:
            break
        G += TARGET_LUFS - L
    y = fades(y, 0.0, 0.02)
    assert y.shape == (2, N), y.shape
    y = y[:, :N]
    write_wav(OUT, y)
    write_wav(os.path.join(HERE, "stem_voice.wav"), v * dbg(G))
    write_wav(os.path.join(HERE, "stem_music.wav"), m * dbg(G))
    write_wav(os.path.join(HERE, "stem_sfx.wav"), s_st * dbg(G))
    log("wrote", OUT)

    # ---------------- report
    gv, gm, gs = v * dbg(G), m * dbg(G), s_st * dbg(G)
    stats = dict(duration=N / SR, samples=N, I=lufs(y), TP=true_peak(y), LRA=lra(y),
                 voice_I=lufs(gv), music_I=lufs(gm), sfx_I=lufs(gs),
                 voice_peak=20 * np.log10(np.abs(gv).max() + 1e-12),
                 music_peak=20 * np.log10(np.abs(gm).max() + 1e-12),
                 sfx_peak=20 * np.log10(np.abs(gs).max() + 1e-12),
                 music_minus_voice=lufs(gm) - lufs(gv), sfx_minus_voice=lufs(gs) - lufs(gv),
                 gain=G, duck_db=DUCK_DB, clip=int((np.abs(y) > 1.0).sum()))
    log(json.dumps({k: (round(x, 3) if isinstance(x, float) else x) for k, x in stats.items()}))
    rows = section_table(gv, gm, gs, words)
    for name, a, b, voiced, p10, med in rows:
        log(f"section {name:<7} {a:5.2f}-{b:5.2f}s voiced {voiced:4.1f}s  voice-bed p10 {p10:5.1f} dB  median {med:5.1f} dB")

    ev = [(t, name, what, pk) for t, name, what, pk in E]
    for e in ev:
        log(f"sfx {e[0]:6.3f}s {e[1]:<12} {e[2]:<22} peak {e[3]:6.2f} dBFS")

    L = ["# EmojiMalShort - soundtrack cue sheet", "",
         "All sound original: numpy/scipy synthesis (`templates/audio`: dsp, instruments, sfx_gen). "
         "Voice = Orozco narration.mp3 (19.736961 s), gain only. Mix chain = `templates/audio/mix.py` "
         "(duck keyed from word times, 4x look-ahead limiter, -15 LUFS / -1.2 dBTP).", "",
         f"- master: **{stats['I']:.2f} LUFS**, TP **{stats['TP']:.2f} dBTP**, LRA {stats['LRA']:.1f} LU, "
         f"{N} samples = **{N / SR:.6f} s** / 48 kHz / stereo / 24-bit",
         f"- stems at mix gain: voice {stats['voice_I']:.2f} LUFS, music {stats['music_I']:.2f} LUFS "
         f"({stats['music_minus_voice']:+.2f} LU vs voice), SFX {stats['sfx_I']:.2f} LUFS "
         f"({stats['sfx_minus_voice']:+.2f} LU vs voice)",
         f"- music ducked {DUCK_DB:+.1f} dB while the narrator speaks (keyed from word times)",
         f"- sample clipping: {stats['clip']} samples over full scale", "",
         "## SFX events (own peak dBFS at mix gain, before overlap)", "",
         "| time s | frame | card | sound | peak dBFS |", "|---|---|---|---|---|"]
    for t, name, what, pk in ev:
        L.append(f"| {t:.3f} | {t * FPS:.1f} | {name} | {what} | {pk:.2f} |")
    L += ["", "## Voice over bed (momentary, spoken windows only)", "",
          "| card | from s | to s | voiced s | p10 voice-bed dB | median voice-bed dB |", "|---|---|---|---|---|---|"]
    for name, a, b, voiced, p10, med in rows:
        L.append(f"| {name} | {a:.2f} | {b:.2f} | {voiced:.1f} | {p10:.1f} | {med:.1f} |")
    L += ["", "## Music map (C major, 120 bpm, 8 x 2 s A section + 2-bar coda F - C)", "",
          "| time s | cue |", "|---|---|"]
    for t, d in sorted(cues):
        L.append(f"| {t:.2f} | {d} |")
    open(os.path.join(HERE, "cues.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    log(f"done in {time.time() - t_start:.0f} s")


if __name__ == "__main__":
    main()
