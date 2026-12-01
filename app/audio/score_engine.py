# Shared score/mix engine for the emoji series (videos 3-6).
#
# One musical grammar, four different pieces: C major, 120 bpm, plucks / bass / vibes / music box, written
# bar by bar (8 bars per project, no bar repeated, and each project has its own progression, melody and
# texture). When the narration is longer than 8 bars the piece continues into a *written* second section
# (PROG2 + MEL2), never a copy of the first eight bars.
#
# Mix rules inherited from audio/emojihearts/build.py and audio/emojimal/build.py:
#   * music and SFX at 50 % of the voice (~ -6 LU), the bed ducked 4 dB while the narrator speaks, keyed
#     from faster-whisper word times (never from the audio envelope);
#   * master at -15 LUFS integrated with a -2.0 dBTP ceiling, 48 kHz stereo 24-bit, exactly N = round(dur*SR)
#     samples so the WAV matches the take.
#
# Synthesis only: numpy/scipy through templates/audio (dsp, instruments, sfx_gen). No samples.
import json
import os
import sys
import time

import numpy as np
from scipy import ndimage, signal

AUDIO_LIB = "D:/Nichos/Video/tools/cartoon-shorts/templates/audio"
sys.path.insert(0, AUDIO_LIB)
import dsp
import instruments as I
import sfx_gen as G
from dsp import (SR, ns, tt, TAU, dbg, rng, st, place, pan, fades, read_wav, write_wav,
                 integrated, lra, true_peak, make_ir, convolve_st, lp, hp)

APP = "D:/Nichos/Video/tools/cartoon-shorts/app"
FPS = 30
BPM = 120
BEAT = 60.0 / BPM
BAR = 4 * BEAT
TARGET_LUFS = -15.0
CEIL_DBTP = -2.0
DUCK_DB = -4.0
MUSIC_LU = -6.0
F = I.m2f


def log(*a):
    print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)


# ------------------------------------------------------------------ voice / words
def load_voice(project, n):
    here = os.path.join(APP, "audio", project)
    wav = os.path.join(here, "cache", "voice.wav")
    if not os.path.exists(wav):
        import subprocess
        os.makedirs(os.path.dirname(wav), exist_ok=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i",
                        os.path.join(APP, "public", project, "audio", "narration.mp3"),
                        "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", wav], check=True)
    x, sr = read_wav(wav)
    assert sr == SR, sr
    v = x[0] if x.shape[0] == 1 else x.mean(0)
    out = np.zeros(n)
    out[: min(n, len(v))] = v[:n]
    return out


def load_words(project, dur):
    path = os.path.join(APP, "audio", project, "cache", "words_raw.json")
    with open(path, encoding="utf-8") as fh:
        words = json.load(fh)["words"]
    for w in words:
        if w["e"] > dur:
            w["e"] = round(dur, 3)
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


def duck_env(spans, n, depth=DUCK_DB, pre=0.10, post=0.16, att=0.06, rel=0.35):
    ctrl = 1000
    nc = int(n / SR * ctrl) + 2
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
    return np.interp(np.arange(n) / SR, np.arange(nc) / ctrl, depth * env)


# ------------------------------------------------------------------ shared voices
def kick(r, vel=0.45):
    t = tt(0.24)
    f = 50 + 80 * np.exp(-t / 0.016)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.060)
    click = lp(r.standard_normal(len(t)), 2600) * np.exp(-t / 0.004) * 0.25
    return fades((y + click) * vel, 0.0012, 0.04)


def pop(r, f0=920.0, f1=300.0, dur=0.15):
    t = tt(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.018)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.036)
    click = hp(r.standard_normal(len(t)), 3200) * np.exp(-t / 0.004) * 0.30
    return fades(y + click, 0.0008, 0.03)


def thump(r):
    """the close card's low hit: felt more than heard"""
    t = tt(0.34)
    f = 38 + 46 * np.exp(-t / 0.05)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.115)
    body = lp(r.standard_normal(len(t)), 420) * np.exp(-t / 0.05) * 0.20
    return fades(y + body, 0.002, 0.06)


def sparkle(r):
    out = np.zeros((2, ns(0.7)))
    for k, midi in enumerate([84, 88, 91, 96]):
        x = I.musicbox(F(midi), vel=0.30, r=r, dur=0.5)
        place(out, pan(x, -0.3 + 0.2 * k), 0.045 * k, 1.0)
    return out


# ------------------------------------------------------------------ arrangements
def _vibes_bar(m, ch, t0, r, vel=0.13, dur=1.5, spread=0.10):
    for k, midi in enumerate(ch["tones"][1:]):
        x = I.vibes(F(midi), vel=vel, r=r, dur=dur)
        place(m, pan(x, -spread + spread * k), t0 + 0.005 * k, 1.0)


def arr_dic(m, bars, prog, prog2, mel, mel2, r, cues):
    """Playful, enumerating: walking 8th-note plucks, an 8th-note shaker and a question-answer hook."""
    for b in range(bars):
        ch = prog[b] if b < 8 else prog2[(b - 8) % len(prog2)]
        t0 = b * BAR
        _vibes_bar(m, ch, t0, r, vel=0.12, dur=1.4)
        # bass: 1, 2-and pickup, 3
        for bt, vel in ((0, 0.40), (1.5, 0.26), (2, 0.34)):
            x = I.pluck(F(ch["root"] - 12), vel=vel, r=r, dur=0.62, bright=0.24)
            place(m, pan(x, 0.0), t0 + bt * BEAT, 1.0)
        # 8th-note arpeggio with a lift on the off-beats
        seq = [0, 2, 1, 3, 2, 1, 3, 2]
        for i in range(8):
            midi = ch["tones"][seq[i] % 4] + (12 if seq[i] >= 3 else 0)
            x = I.pluck(F(midi), vel=0.32 if i % 2 == 0 else 0.24, r=r, dur=0.42, bright=0.74)
            place(m, pan(x, -0.30 if i % 2 == 0 else 0.24), t0 + i * BEAT / 2, 1.0)
        for bt in (0, 2):
            place(m, kick(r, 0.30), t0 + bt * BEAT, 1.0)
        for bt in (1, 3):
            place(m, pan(I.brush(vel=0.10, r=r, dur=0.30), 0.30), t0 + bt * BEAT, 1.0)
        for i in range(8):
            place(m, pan(I.brush(vel=0.028, r=r, dur=0.07, swish=True), 0.38), t0 + i * BEAT / 2 + 0.012, 1.0)
        cues.append((t0, f"compás {b + 1}"))
    for b in range(8):
        for (bb, bt, d, midi) in mel:
            if bb != b:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi), vel=0.50, r=r, dur=1.15), 0.10), t, 1.0)
            place(m, pan(I.glock(F(midi + 12), vel=0.070, r=r, dur=0.9), 0.22), t, 1.0)
    for b in range(8, bars):
        for (bb, bt, d, midi) in mel2:
            if bb != b - 8:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi - 12), vel=0.50, r=r, dur=1.4), -0.06), t, 1.0)
            place(m, pan(I.glock(F(midi), vel=0.075, r=r, dur=0.9), 0.18), t, 1.0)


def arr_negro(m, bars, prog, prog2, mel, mel2, r, cues):
    """Sparse and nocturnal: low vibes, one bass note per bar, quarter-note plucks, no shaker."""
    for b in range(bars):
        ch = prog[b] if b < 8 else prog2[(b - 8) % len(prog2)]
        t0 = b * BAR
        _vibes_bar(m, ch, t0, r, vel=0.10, dur=1.9, spread=0.06)
        x = I.pluck(F(ch["root"] - 12), vel=0.34, r=r, dur=1.15, bright=0.18)
        place(m, pan(x, 0.0), t0, 1.0)
        # slow arpeggio, one note per beat, dropping to the fifth
        seq = [0, 2, 3, 1]
        for i in range(4):
            midi = ch["tones"][seq[i] % 4] + (12 if i == 2 else 0)
            x = I.pluck(F(midi), vel=0.21 if i in (0, 2) else 0.16, r=r, dur=0.8, bright=0.42)
            place(m, pan(x, -0.22 if i % 2 == 0 else 0.20), t0 + i * BEAT, 1.0)
        place(m, pan(I.brush(vel=0.055, r=r, dur=0.42), 0.26), t0 + 3 * BEAT, 1.0)
        cues.append((t0, f"compás {b + 1}"))
    for b in range(8):
        for (bb, bt, d, midi) in mel:
            if bb != b:
                continue
            place(m, pan(I.musicbox(F(midi), vel=0.50, r=r, dur=1.6), 0.08), b * BAR + bt * BEAT, 1.0)
    for b in range(8, bars):
        for (bb, bt, d, midi) in mel2:
            if bb != b - 8:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi), vel=0.52, r=r, dur=1.5), 0.08), t, 1.0)
            place(m, pan(I.vibes(F(midi - 12), vel=0.10, r=r, dur=1.2), -0.15), t, 1.0)


def arr_rosa(m, bars, prog, prog2, mel, mel2, r, cues):
    """Romantic 3+3+2 lilt: accented eighths on beats 0 / 1.5 / 3, glock doubling the tune."""
    for b in range(bars):
        ch = prog[b] if b < 8 else prog2[(b - 8) % len(prog2)]
        t0 = b * BAR
        _vibes_bar(m, ch, t0, r, vel=0.12, dur=1.6, spread=0.12)
        for bt, vel in ((0, 0.34), (1.5, 0.22), (3, 0.24)):
            x = I.pluck(F(ch["root"] - 12), vel=vel, r=r, dur=0.72, bright=0.20)
            place(m, pan(x, 0.0), t0 + bt * BEAT, 1.0)
        seq = [0, 1, 2, 3, 2, 1, 0, 1]
        accent = {0, 3, 6}
        for i in range(8):
            midi = ch["tones"][seq[i] % 4] + (12 if seq[i] >= 3 else 0)
            x = I.pluck(F(midi), vel=0.30 if i in accent else 0.19, r=r, dur=0.55, bright=0.86)
            place(m, pan(x, -0.26 if i % 2 == 0 else 0.22), t0 + i * BEAT / 2, 1.0)
        for bt in (1.5, 3):
            place(m, pan(I.brush(vel=0.07, r=r, dur=0.34), 0.30), t0 + bt * BEAT, 1.0)
        cues.append((t0, f"compás {b + 1}"))
    for b in range(8):
        for (bb, bt, d, midi) in mel:
            if bb != b:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi), vel=0.56, r=r, dur=1.5), 0.06), t, 1.0)
            place(m, pan(I.glock(F(midi + 12), vel=0.12, r=r, dur=1.1), 0.20), t, 1.0)
    for b in range(8, bars):
        for (bb, bt, d, midi) in mel2:
            if bb != b - 8:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi), vel=0.54, r=r, dur=1.5), 0.06), t, 1.0)
            place(m, pan(I.glock(F(midi + 12), vel=0.10, r=r, dur=1.1), 0.20), t, 1.0)


def arr_arm(m, bars, prog, prog2, mel, mel2, r, cues):
    """Builds with the intensity meter: bars 1-2 bare, then arp, brush, kick and a glock lift."""
    for b in range(bars):
        ch = prog[b] if b < 8 else prog2[(b - 8) % len(prog2)]
        t0 = b * BAR
        _vibes_bar(m, ch, t0, r, vel=0.13, dur=1.5, spread=0.12)
        for bt, vel in ((0, 0.36), (2, 0.30)):
            x = I.pluck(F(ch["root"] - 12), vel=vel, r=r, dur=0.66, bright=0.22)
            place(m, pan(x, 0.0), t0 + bt * BEAT, 1.0)
        if b >= 2:  # the arpeggio enters on bar 3
            seq = [0, 1, 2, 3, 1, 2, 3, 2]
            ramp = min(0.30, 0.16 + 0.02 * b)
            for i in range(8):
                midi = ch["tones"][seq[i] % 4] + (12 if seq[i] >= 3 else 0)
                x = I.pluck(F(midi), vel=ramp if i % 2 == 0 else ramp * 0.72, r=r, dur=0.5, bright=0.80)
                place(m, pan(x, -0.28 if i % 2 == 0 else 0.22), t0 + i * BEAT / 2, 1.0)
        if b >= 1:  # brush from bar 2
            for bt in (1, 3):
                place(m, pan(I.brush(vel=0.085, r=r, dur=0.32), 0.30), t0 + bt * BEAT, 1.0)
        if b >= 4:  # kick from bar 5
            for bt in (0, 2):
                place(m, kick(r, 0.26), t0 + bt * BEAT, 1.0)
        if b >= 6:  # shaker only at the top of the build
            for i in range(8):
                place(m, pan(I.brush(vel=0.024, r=r, dur=0.07, swish=True), 0.38), t0 + i * BEAT / 2 + 0.012, 1.0)
        cues.append((t0, f"compás {b + 1}"))
    for b in range(8):
        for (bb, bt, d, midi) in mel:
            if bb != b:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi), vel=0.54 + 0.01 * b, r=r, dur=1.35), 0.08), t, 1.0)
            if b >= 4:
                place(m, pan(I.glock(F(midi + 12), vel=0.10, r=r, dur=1.0), 0.20), t, 1.0)
    for b in range(8, bars):
        for (bb, bt, d, midi) in mel2:
            if bb != b - 8:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi), vel=0.58, r=r, dur=1.35), 0.08), t, 1.0)
            place(m, pan(I.glock(F(midi + 12), vel=0.11, r=r, dur=1.0), 0.20), t, 1.0)


def arr_daily(m, bars, prog, prog2, mel, mel2, r, cues):
    """Dry and ticking, like a clock in a quiet room: two bass notes per bar, a pluck on 2 and 4,
    quiet eighth-note brush ticks, a long vibes bed and a two-note music-box cell that answers itself.
    No kick: the daily piece has to sit under a speaking voice without pushing it."""
    for b in range(bars):
        ch = prog[b] if b < 8 else prog2[(b - 8) % len(prog2)]
        t0 = b * BAR
        _vibes_bar(m, ch, t0, r, vel=0.11, dur=1.7, spread=0.12)
        for bt, vel in ((0, 0.34), (2, 0.24)):
            x = I.pluck(F(ch["root"] - 12), vel=vel, r=r, dur=0.70, bright=0.20)
            place(m, pan(x, 0.0), t0 + bt * BEAT, 1.0)
        # the tick: one pluck on the backbeat, always the same two strings
        for bt, idx, vel in ((1, 1, 0.30), (3, 2, 0.26)):
            x = I.pluck(F(ch["tones"][idx]), vel=vel, r=r, dur=0.30, bright=0.58)
            place(m, pan(x, -0.26 if bt == 1 else 0.22), t0 + bt * BEAT, 1.0)
        for i in range(8):
            place(m, pan(I.brush(vel=0.024, r=r, dur=0.06, swish=True), 0.40), t0 + i * BEAT / 2 + 0.010, 1.0)
        cues.append((t0, f"compás {b + 1}"))
    for b in range(8):
        for (bb, bt, d, midi) in mel:
            if bb != b:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi), vel=0.46, r=r, dur=1.25), 0.08), t, 1.0)
            place(m, pan(I.glock(F(midi + 12), vel=0.062, r=r, dur=0.95), 0.20), t, 1.0)
    for b in range(8, bars):
        for (bb, bt, d, midi) in mel2:
            if bb != b - 8:
                continue
            t = b * BAR + bt * BEAT
            place(m, pan(I.musicbox(F(midi - 12), vel=0.46, r=r, dur=1.5), -0.06), t, 1.0)
            place(m, pan(I.glock(F(midi), vel=0.068, r=r, dur=0.95), 0.16), t, 1.0)


ARR = {"dic": arr_dic, "negro": arr_negro, "rosa": arr_rosa, "arm": arr_arm, "daily": arr_daily}

# Voicings shared by the four pieces. Roots sit in C3-C5 so `root - 12` lands in the 65-123 Hz bass
# register; tones are written as the four notes the pluck arpeggio picks from.
CHORDS = {
    "C":     dict(root=48, tones=[60, 64, 67, 72]),
    "Dm":    dict(root=50, tones=[62, 65, 69, 74]),
    "Em":    dict(root=52, tones=[64, 67, 71, 76]),
    "F":     dict(root=53, tones=[65, 69, 72, 77]),
    "G":     dict(root=55, tones=[67, 71, 74, 79]),
    "Am":    dict(root=57, tones=[69, 72, 76, 81]),
    "Dm7":   dict(root=50, tones=[62, 65, 69, 72]),
    "G7":    dict(root=55, tones=[67, 71, 74, 77]),
    "C/E":   dict(root=52, tones=[64, 67, 72, 76]),
    "Cmaj7": dict(root=48, tones=[60, 64, 67, 71]),
    "Am/C":  dict(root=48, tones=[57, 60, 64, 69]),
    "G/B":   dict(root=59, tones=[67, 71, 74, 79]),
    "Em/G":  dict(root=55, tones=[64, 67, 71, 76]),
    "Am7":   dict(root=57, tones=[69, 72, 76, 79]),
    "Cadd9": dict(root=48, tones=[60, 64, 67, 74]),
    "F/A":   dict(root=57, tones=[65, 69, 72, 77]),
}


# ------------------------------------------------------------------ limiter (templates/audio/mix.py)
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


def build(cfg):
    """cfg: project, dur, cuts (frames), prog, prog2, mel, mel2, style, seed"""
    project, dur, cuts = cfg["project"], cfg["dur"], cfg["cuts"]
    n = ns(dur)
    bars = int(np.ceil(dur / BAR - 1e-9))
    here = os.path.join(APP, "audio", project)
    out = os.path.join(APP, "public", project, "audio", "master.wav")
    t_start = time.time()
    log(f"{project}: {n} samples = {n / SR:.6f} s ({dur:.6f}), {bars} bars of {BAR:.1f} s, style {cfg['style']}")

    words = load_words(project, dur)
    spans = speech_spans(words)
    v = st(load_voice(project, n))
    vI = lufs(v)
    log(f"voice: {vI:.2f} LUFS, TP {true_peak(v):.2f} dBTP, {len(words)} words, {len(spans)} speech spans")

    cues = []
    r = rng(cfg["seed"])
    m = np.zeros((2, n))
    prog = [CHORDS[x] for x in cfg["prog"]]
    prog2 = [CHORDS[x] for x in cfg["prog2"]]
    ARR[cfg["style"]](m, bars, prog, prog2, cfg["mel"], cfg["mel2"], r, cues)
    ir = make_ir(0.85, 31, pre=0.010)
    m = m + 0.12 * convolve_st(m, ir)
    m = st(m)
    g0 = (vI + MUSIC_LU) - lufs(m)
    m = m * dbg(g0)
    log(f"music: {lufs(m):.2f} LUFS raw -> {g0:+.2f} dB -> {lufs(m):.2f} LUFS ({MUSIC_LU:+.1f} LU vs voice)")

    dk = duck_env(spans, n)
    m = m * dbg(dk)[None, :]
    m_speech = float(np.mean(dk[ns(spans[0][0]):ns(spans[-1][1])]))
    log(f"duck: {DUCK_DB:+.1f} dB while speaking (mean {m_speech:+.2f} dB over the spoken region)")

    # ---------------- sfx: whoosh into every cut, pop on it, thump + sparkle on the close
    s = np.zeros((2, n))
    rs = rng(cfg["seed"] + 7)
    vpeak = 20 * np.log10(np.abs(v).max() + 1e-12)
    events = []

    def at_peak(x, db):
        x = st(x)
        cur = 20 * np.log10(np.abs(x).max() + 1e-12)
        return x * dbg(vpeak - db - cur)

    for i, f in enumerate(cuts):
        if f <= 0:
            continue
        t = f / FPS
        w = G.whoosh(0.38, rs, peak=0.15, f_lo=420, f_hi=2800, width=0.85, tail=0.22, air=0.20)
        place(s, at_peak(w, 14.0), max(0.0, t - 0.16), 1.0)
        place(s, at_peak(pop(rs), 8.0), t + 0.008, 1.0)
        events.append((t, f"corte {i}", "whoosh + pop", "pop"))
        if i == len(cuts) - 1:
            place(s, at_peak(thump(rs), 7.0), t + 0.015, 1.0)
            place(s, at_peak(sparkle(rs), 12.0), t + 0.02, 1.0)
            events.append((t + 0.015, f"corte {i}", "thump", "thump"))
            events.append((t + 0.02, f"corte {i}", "music-box sparkle", "sparkle"))
    log(f"sfx: {lufs(s):.2f} LUFS, {len(events)} events, peak {20 * np.log10(np.abs(s).max() + 1e-12):.2f} dBFS")

    m[:, :ns(0.06)] *= np.linspace(0, 1, ns(0.06))[None, :]
    tail = ns(0.30)
    m[:, n - tail:] *= np.linspace(1, 0, tail)[None, :] ** 1.5

    mix0 = v + m + s
    G0 = TARGET_LUFS - lufs(mix0)
    y = mix0
    g3 = np.ones(n)
    for it in range(6):
        y, g3 = limiter(mix0 * dbg(G0))
        L = lufs(y)
        log(f"master {it}: gain {G0:+.2f} dB -> {L:.2f} LUFS, TP {true_peak(y):.2f} dBTP, "
            f"max GR {-20 * np.log10(g3.min()):.2f} dB")
        if abs(L - TARGET_LUFS) < 0.02:
            break
        G0 += TARGET_LUFS - L
    y = fades(y, 0.0, 0.02)
    assert y.shape == (2, n), y.shape
    y = y[:, :n]
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_wav(out, y)
    write_wav(os.path.join(here, "stem_voice.wav"), v * dbg(G0))
    write_wav(os.path.join(here, "stem_music.wav"), m * dbg(G0))
    write_wav(os.path.join(here, "stem_sfx.wav"), s * dbg(G0))
    log("wrote", out)

    gv, gm, gs = v * dbg(G0), m * dbg(G0), s * dbg(G0)
    stats = dict(project=project, duration=n / SR, samples=n, frames=cfg.get("frames"),
                 I=lufs(y), TP=true_peak(y), LRA=lra(y),
                 voice_I=lufs(gv), music_I=lufs(gm), sfx_I=lufs(gs),
                 voice_peak=20 * np.log10(np.abs(gv).max() + 1e-12),
                 music_peak=20 * np.log10(np.abs(gm).max() + 1e-12),
                 sfx_peak=20 * np.log10(np.abs(gs).max() + 1e-12),
                 music_minus_voice=lufs(gm) - lufs(gv), sfx_minus_voice=lufs(gs) - lufs(gv),
                 gain=G0, duck_db=DUCK_DB, clip=int((np.abs(y) > 1.0).sum()))
    log(json.dumps({k: (round(x, 3) if isinstance(x, float) else x) for k, x in stats.items()}))

    ev = []
    for t, name, what, kind in events:
        a, b = ns(t), min(n, ns(t + 0.5))
        seg = gs[:, a:b]
        ev.append((t, name, what, 20 * np.log10(np.abs(seg).max() + 1e-12)))

    # per-word voice-over-bed ratio, the real proof that the narrator wins
    ratios = []
    for w in words:
        a, bb = ns(float(w["s"])), min(n, ns(float(w["e"])))
        if bb - a < ns(0.05):
            continue
        vv = np.sqrt(np.mean(gv[:, a:bb] ** 2) + 1e-20)
        mm = np.sqrt(np.mean(gm[:, a:bb] ** 2) + 1e-20)
        ratios.append(20 * np.log10(vv / mm))
    ratios = np.array(sorted(ratios))
    word_ratio = dict(med=float(np.median(ratios)), p10=float(np.percentile(ratios, 10)), min=float(ratios.min()))
    log(f"voice over music per word: med {word_ratio['med']:+.1f} dB, p10 {word_ratio['p10']:+.1f}, "
        f"min {word_ratio['min']:+.1f} dB")

    L = [f"# {project} - soundtrack cue sheet", "",
         "All sound original: numpy/scipy synthesis (`templates/audio`: dsp, instruments, sfx_gen). "
         "Voice = Orozco narration.mp3, gain only.", "",
         f"- master: **{stats['I']:.2f} LUFS**, TP **{stats['TP']:.2f} dBTP**, LRA {stats['LRA']:.1f} LU, "
         f"{n} samples = **{n / SR:.6f} s** / 48 kHz / stereo / 24-bit, {cfg.get('frames')} frames @30",
         f"- stems at mix gain: voice {stats['voice_I']:.2f} LUFS, music {stats['music_I']:.2f} LUFS "
         f"({stats['music_minus_voice']:+.2f} LU vs voice), SFX {stats['sfx_I']:.2f} LUFS "
         f"({stats['sfx_minus_voice']:+.2f} LU vs voice)",
         f"- music ducked {DUCK_DB:+.1f} dB while the narrator speaks (mean {m_speech:+.2f} dB over the spoken region)",
         f"- voice over music per word: median {word_ratio['med']:+.1f} dB, p10 {word_ratio['p10']:+.1f} dB, "
         f"min {word_ratio['min']:+.1f} dB",
         f"- sample clipping: {stats['clip']} samples over full scale", "",
         "## SFX events (peak dBFS at mix gain)", "",
         "| time s | frame | cut | sound | peak dBFS |", "|---|---|---|---|---|"]
    for t, name, what, pk in ev:
        L.append(f"| {t:.3f} | {t * FPS:.1f} | {name} | {what} | {pk:.2f} |")
    L += ["", f"## Music map (C major, 120 bpm, {bars} x 2 s bars; 8 written + continuation)", "",
          "| time s | cue |", "|---|---|"]
    for t, d in sorted(cues):
        L.append(f"| {t:.2f} | {d} |")
    with open(os.path.join(here, "cues.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(L) + "\n")
    log(f"done in {time.time() - t_start:.0f} s")
    return stats
