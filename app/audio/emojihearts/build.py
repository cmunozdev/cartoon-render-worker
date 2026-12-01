# "Los corazones de WhatsApp por color" - original light score + synthesized pop/whoosh SFX + narration mix.
# Uses the cartoon engine's numpy synth modules (templates/audio: dsp, instruments, sfx_gen) - no samples,
# no third-party audio. Picture constants mirror src/videos/emojihearts/story.ts; change them together.
# Output: app/public/emojihearts/audio/master.wav, exactly 17.275646 s / 48 kHz / stereo / 24-bit.
#
# Levels (skill rule): music and SFX sit at 50 % of the voice level (~ -6 LU), the music is ducked 4 dB
# while the narrator speaks (keyed from the faster-whisper word times, never from the audio), the master
# goes to -15 LUFS with a true peak ceiling of -1.2 dBTP.
import os
import sys
import json
import time
import subprocess
import numpy as np
from scipy import ndimage, signal

AUDIO_LIB = "D:/Nichos/Video/tools/cartoon-shorts/templates/audio"
sys.path.insert(0, AUDIO_LIB)
import dsp
import instruments as I
import sfx_gen as G
from dsp import (SR, ns, tt, TAU, dbg, rng, st, place, pan, fades, read_wav, write_wav, integrated,
                 momentary, momentary_max, short_term, lra, true_peak, make_ir, convolve_st, hp, lp)

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
APP = "D:/Nichos/Video/tools/cartoon-shorts/app"
NARR = os.path.join(APP, "public/emojihearts/audio/narration.mp3")
OUT = os.path.join(APP, "public/emojihearts/audio/master.wav")
DUR = 17.275646
N = ns(DUR)
FPS = 30
BPM = 120
BEAT = 60.0 / BPM          # 0.5 s
BAR = 4 * BEAT             # 2.0 s
TARGET_LUFS = -15.0
CEIL_DBTP = -1.2
DUCK_DB = -4.0
MUSIC_LU = -6.0            # 50 % of the voice (integrated, before ducking)
SFX_LU = -6.0              # pop transients: 50 % of the voice
WHOOSH_LU = -11.0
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
# 8 bars of 2.0 s (120 bpm) = 16.0 s, then the last C rings into the 1.276 s tail: light, bright, happy.
PROG = ["C", "Am", "F", "G", "C", "Em", "F", "C"]
CH = {
    "C":  dict(root=48, tones=[60, 64, 67, 72]),
    "Am": dict(root=45, tones=[57, 60, 64, 69]),
    "F":  dict(root=41, tones=[53, 57, 60, 65]),
    "G":  dict(root=43, tones=[55, 59, 62, 67]),
    "Em": dict(root=40, tones=[52, 55, 59, 64]),
}
# (bar, beat, beats, midi) - the little four-note hook, answered twice
MEL = [
    (0, 0, 1, 76), (0, 1, 1, 79), (0, 2, 1, 81), (0, 3, 1, 79),
    (1, 0, 1, 76), (1, 1, 1, 72), (1, 2, 2, 69),
    (2, 0, 1, 72), (2, 1, 1, 77), (2, 2, 1, 76), (2, 3, 1, 74),
    (3, 0, 2, 74), (3, 2, 1, 71), (3, 3, 1, 74),
    (4, 0, 1, 76), (4, 1, 1, 79), (4, 2, 1, 84), (4, 3, 1, 81),
    (5, 0, 2, 79), (5, 2, 1, 76), (5, 3, 1, 71),
    (6, 0, 1, 77), (6, 1, 1, 76), (6, 2, 1, 74), (6, 3, 1, 72),
    (7, 0, 4, 72),
]
F = I.m2f


def kick(r, vel=0.45):
    t = tt(0.24)
    f = 50 + 80 * np.exp(-t / 0.016)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.060)
    click = lp(r.standard_normal(len(t)), 2600) * np.exp(-t / 0.004) * 0.25
    return fades((y + click) * vel, 0.0012, 0.04)


def build_music(cues):
    r = rng(20261130)
    m = np.zeros((2, N))
    for b, name in enumerate(PROG):
        ch = CH[name]
        t0 = b * BAR
        # soft vibes chord on the downbeat (warmth, no mud)
        for k, midi in enumerate(ch["tones"][1:]):
            x = I.vibes(F(midi), vel=0.15, r=r, dur=1.5)
            place(m, pan(x, -0.10 + 0.10 * k), t0 + 0.005 * k, 1.0)
        # bass on 1 and 3
        for bt in (0, 2):
            x = I.pluck(F(ch["root"] - 12), vel=0.42, r=r, dur=0.75, bright=0.22)
            place(m, pan(x, 0.0), t0 + bt * BEAT, 1.0)
        # ukulele-ish arpeggio on 8ths: root, 3rd, 5th, octave, 5th, 3rd, 5th, octave
        seq = [0, 1, 2, 3, 2, 1, 2, 3]
        for i in range(8):
            midi = ch["tones"][seq[i] % 4] + (12 if seq[i] >= 3 else 0)
            x = I.pluck(F(midi), vel=0.34 if i % 2 == 0 else 0.27, r=r, dur=0.45, bright=0.72)
            place(m, pan(x, -0.28), t0 + i * BEAT / 2, 1.0)
        # light kit: kick 1 & 3, brush 2 & 4, shaker on 8ths
        for bt in (0, 2):
            place(m, kick(r, 0.34), t0 + bt * BEAT, 1.0)
        for bt in (1, 3):
            x = I.brush(vel=0.12, r=r, dur=0.32)
            place(m, pan(x, 0.30), t0 + bt * BEAT, 1.0)
        for i in range(8):
            x = I.brush(vel=0.032, r=r, dur=0.075, swish=True)
            place(m, pan(x, 0.38), t0 + i * BEAT / 2 + 0.012, 1.0)
        cues.append((t0, f"bar {b + 1}: {name}"))
    # melody (music box) - the hook that makes it feel like a friendly guide
    for (b, bt, d, midi) in MEL:
        x = I.musicbox(F(midi), vel=0.62, r=r, dur=1.35)
        g = I.glock(F(midi + 12), vel=0.10, r=r, dur=1.0)
        place(m, pan(g, 0.20), b * BAR + bt * BEAT, 1.0)
        place(m, pan(x, 0.10), b * BAR + bt * BEAT, 1.0)
        cues.append((b * BAR + bt * BEAT, f"melody {midi}"))
    # a small room so the plucks sit in one space
    ir = make_ir(0.85, 31, pre=0.010)
    m = m + 0.13 * convolve_st(m, ir)
    return m


# ------------------------------------------------------------------ sfx
def pop(r, f0=920.0, f1=300.0, dur=0.15):
    t = tt(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.018)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.036)
    click = hp(r.standard_normal(len(t)), 3200) * np.exp(-t / 0.004) * 0.30
    return fades(y + click, 0.0008, 0.03)


def sparkle(r):
    out = np.zeros((2, ns(0.7)))
    for k, midi in enumerate([84, 88, 91, 96]):
        x = I.musicbox(F(midi), vel=0.30, r=r, dur=0.5)
        place(out, pan(x, -0.3 + 0.2 * k), 0.045 * k, 1.0)
    return out


def build_sfx(words, vpeak):
    r = rng(777)
    s = np.zeros((2, N))
    E = []

    def at_peak(x, db):
        """scale an event so its sample peak sits `db` under the voice peak (transient = peak rule)"""
        x = st(x)
        cur = 20 * np.log10(np.abs(x).max() + 1e-12)
        return x * dbg(vpeak - db - cur)

    cards = [("rojo", 78), ("naranja", 109), ("amarillo", 180), ("azul", 238),
             ("morado", 287), ("blanco", 338), ("close", 398)]
    for name, f in cards:
        t = f / FPS
        # whoosh into the cut, pop on it
        w = G.whoosh(0.38, r, peak=0.15, f_lo=420, f_hi=2800, width=0.85, tail=0.22, air=0.20)
        place(s, at_peak(w, 14.0), max(0.0, t - 0.16), 1.0)
        p = pop(r) if name != "close" else pop(r, 760, 240, 0.18)
        place(s, at_peak(p, 8.0), t + 0.008, 1.0)
        E.append((t, name, "whoosh + pop"))
        if name == "close":
            place(s, at_peak(sparkle(r), 12.0), t + 0.02, 1.0)
            E.append((t + 0.02, "close", "music-box sparkle"))
    # a tiny tick when the palette strip gets its last heart (the closer's green)
    return s, E


# ------------------------------------------------------------------ limiter (same as templates/audio/mix.py)
def limiter(x, ceil_db=CEIL_DBTP, look=0.003, rel=0.08):
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g1 = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    g2 = g1.copy()
    idx = np.flatnonzero(g1 < 1.0)
    if len(idx):
        kr = 1 - np.exp(-1 / (rel * SR))
        gap = ns(rel * 8)
        brk = np.flatnonzero(np.diff(idx) > gap)
        starts = np.concatenate([[idx[0]], idx[brk + 1]])
        ends = np.concatenate([idx[brk], [idx[-1]]])
        for a, b_ in zip(starts, ends):
            e = min(n, b_ + gap)
            seg = g1[a:e]
            out = np.empty(len(seg))
            g = 1.0
            for k in range(len(seg)):
                g = min(seg[k], g + (1 - g) * kr)
                out[k] = g
            g2[a:e] = out
    g3 = ndimage.uniform_filter1d(g2, 2 * La + 1, mode="nearest")
    return x * np.minimum(g3, 1.0)[None, :], np.minimum(g3, 1.0)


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
    # normalise the bed to voice - 6 LU (50 %) before the duck
    G0 = (vI + MUSIC_LU) - lufs(m)
    m = m * dbg(G0)
    log(f"music: {lufs(m):.2f} LUFS raw -> {G0:+.2f} dB -> {lufs(m):.2f} LUFS (voice {MUSIC_LU:+.1f} LU)")

    dk = duck_db(spans)
    m = m * dbg(dk)[None, :]
    m_speech = float(np.mean(dk[ns(spans[0][0]):ns(spans[-1][1])]))
    log(f"duck: {DUCK_DB:+.1f} dB while speaking (mean {m_speech:+.2f} dB over the spoken region)")

    s_st, E = build_sfx(words, 20 * np.log10(np.abs(v).max() + 1e-12))
    log(f"sfx: {lufs(s_st):.2f} LUFS, {len(E)} events, peak {20 * np.log10(np.abs(s_st).max() + 1e-12):.2f} dBFS")

    # gentle ends: music in at 0, everything out over the last 0.30 s (exact N samples kept)
    m[:, :ns(0.06)] *= np.linspace(0, 1, ns(0.06))[None, :]
    tail = ns(0.30)
    m[:, N - tail:] *= np.linspace(1, 0, tail)[None, :] ** 1.5

    mix0 = v + m + s_st
    G = TARGET_LUFS - lufs(mix0)
    for it in range(5):
        y, g3 = limiter(mix0 * dbg(G))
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

    # per-event peak, to prove the pops sit at 50 %
    ev = []
    for t, name, what in E:
        a, b = ns(t), min(N, ns(t + 0.5))
        seg = gs[:, a:b]
        ev.append((t, name, what, 20 * np.log10(np.abs(seg).max() + 1e-12)))
    for e in ev:
        log(f"sfx {e[0]:6.3f}s {e[1]:<9} {e[2]:<22} peak {e[3]:6.2f} dBFS")

    L = ["# EmojiHeartsShort - soundtrack cue sheet", "",
         "All sound original: numpy/scipy synthesis (`templates/audio`: dsp, instruments, sfx_gen). "
         "Voice = Orozco narration.mp3, gain only.", "",
         f"- master: **{stats['I']:.2f} LUFS**, TP **{stats['TP']:.2f} dBTP**, LRA {stats['LRA']:.1f} LU, "
         f"{N} samples = **{N / SR:.6f} s** / 48 kHz / stereo / 24-bit",
         f"- stems at mix gain: voice {stats['voice_I']:.2f} LUFS, music {stats['music_I']:.2f} LUFS "
         f"({stats['music_minus_voice']:+.2f} LU vs voice), SFX {stats['sfx_I']:.2f} LUFS "
         f"({stats['sfx_minus_voice']:+.2f} LU vs voice)",
         f"- music ducked {DUCK_DB:+.1f} dB while the narrator speaks (keyed from word times)",
         f"- sample clipping: {stats['clip']} samples over full scale", "",
         "## SFX events (peak dBFS at mix gain)", "",
         "| time s | frame | card | sound | peak dBFS |", "|---|---|---|---|---|"]
    for t, name, what, pk in ev:
        L.append(f"| {t:.3f} | {t * FPS:.1f} | {name} | {what} | {pk:.2f} |")
    L += ["", "## Music map (C major, 120 bpm, 8 x 2 s bars + ring-out)", "",
          "| time s | cue |", "|---|---|"]
    for t, d in sorted(cues):
        L.append(f"| {t:.2f} | {d} |")
    open(os.path.join(HERE, "cues.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    log(f"done in {time.time() - t_start:.0f} s")


if __name__ == "__main__":
    main()
