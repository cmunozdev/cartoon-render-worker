# "El gato y el ratón viejo" - original score + synthesized SFX + narration mix.
# Uses the cartoon engine's numpy synth modules (templates/audio: dsp, instruments, sfx_gen).
# Picture constants mirror src/videos/viejo/story.ts - change them together.
# Output: app/public/viejo/audio/master.wav, exactly 35.480 s / 48 kHz / stereo / 24-bit.
import os
import sys
import time
import subprocess
import numpy as np

AUDIO_LIB = "D:/Nichos/Video/tools/cartoon-shorts/templates/audio"
sys.path.insert(0, AUDIO_LIB)
import instruments as I
import sfx_gen as G
from dsp import SR, ns, tt, dbg, rng, pan, st, place, fades, read_wav, write_wav, integrated, true_peak, lp, hp, bp, colored, phase, make_ir, convolve_st

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
OUT = "D:/Nichos/Video/tools/cartoon-shorts/app/public/viejo/audio/master.wav"
NARR = "D:/Nichos/Video/_stickman/cartoon-el-gato-y-el-raton-viejo/audio/narration.mp3"
DUR = 35.480
N = ns(DUR)
os.makedirs(CACHE, exist_ok=True)


def log(*a):
    print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)


# ------------------------------------------------------------------ voice
def load_voice():
    wav = os.path.join(CACHE, "voice.wav")
    if not os.path.exists(wav):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", NARR, "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", wav], check=True)
    x, sr = read_wav(wav)
    assert sr == SR, sr
    v = x[0] if x.shape[0] == 1 else x.mean(0)
    out = np.zeros(N)
    out[: min(N, len(v))] = v[:N]
    return out


# ------------------------------------------------------------------ harmony
F = I.m2f
CH = {
    "F": dict(bass=41, pad=[53, 57, 60, 65]),
    "Dm": dict(bass=38, pad=[50, 53, 57, 62]),
    "Bb": dict(bass=46, pad=[50, 53, 58, 62]),
    "C": dict(bass=36, pad=[48, 52, 55, 60]),
    "Gm": dict(bass=43, pad=[50, 55, 58, 62]),
    "Am": dict(bass=45, pad=[52, 57, 60, 64]),
}

# the fable theme (bar, beat, length in beats, midi) in F major, 3/4 at 90 bpm
THEME = [
    (0, 0, 2, 69), (0, 2, 1, 67),
    (1, 0, 2, 65), (1, 2, 1, 60),
    (2, 0, 1, 62), (2, 1, 1, 65), (2, 2, 1, 69),
    (3, 0, 3, 67),
    (4, 0, 1, 69), (4, 1, 1, 70), (4, 2, 1, 69),
    (5, 0, 2, 67), (5, 2, 1, 64),
    (6, 0, 1, 65), (6, 1, 1, 69), (6, 2, 1, 72),
    (7, 0, 3, 65),
]
BAR = 2.0  # 3/4 at 90 bpm


def theme_at(t0, bars, transpose=0, vel=0.5):
    out = []
    for (b, beat, d, m) in THEME:
        if b not in bars:
            continue
        t = t0 + b * BAR + beat * BAR / 3
        dur = d * BAR / 3
        out.append((t, dur, m + transpose, vel))
    return out


# ------------------------------------------------------------------ music
class Bus:
    def __init__(self):
        self.m = np.zeros((2, N))


def music():
    r = rng(1201)
    b = Bus()

    def pl(t, m, dur=0.45, vel=0.5, p=0.0, bright=0.5):
        b.add(I.pluck(F(m), vel, r, dur=dur, bright=bright), t, 0.9, p)

    def bass(t, m, dur=0.9, vel=0.55):
        b.add(I.brass(F(m), dur, vel, r, "soft", scoop=-10), t, 0.8, -0.05)

    def mb(t, m, vel=0.45, p=0.2):
        b.add(I.musicbox(F(m), vel, r), t, 0.9, p)

    def vb(t, m, dur=1.4, vel=0.4, p=-0.2):
        b.add(I.vibes(F(m), vel, r, dur=dur, damp=dur * 0.8, trem_depth=0.12), t, 0.9, p)

    def pad(t, dur, ms, vel=0.35):
        b.add(I.pad([F(m) for m in ms], dur, vel, r, att=0.8, rel=0.9), t, 0.85, 0.0)

    def brush(t, vel=0.25):
        b.add(I.brush(vel, r, dur=0.3, swish=True), t, 0.8, 0.1)

    def tri(t, vel=0.3):
        b.add(I.triangle(vel, r, dur=0.8), t, 0.8, 0.25)

    def stab(t, m, vel=0.5):
        b.add(I.brass(F(m), 0.16, vel, r, "stab", scoop=5), t, 0.8, 0.1)

    # ---------- 0 - 2.9: the old cat shuffles up the row, dust and morning
    pad(0.0, 3.0, CH["F"]["pad"], 0.26)
    bass(0.15, 41, 2.5, 0.4)
    for k, m in enumerate([53, 57, 60, 65, 60, 57, 53]):
        pl(0.25 + k * 0.38, m, 0.5, 0.26, -0.12, 0.42)
    for (t, d, m, v) in theme_at(0.7, [0, 1], vel=0.3):
        mb(t, m, v * 0.85)
    tri(2.72, 0.14)
    # ---------- 2.9 - 5.0: the hunger, the idea — a low, sly shade
    pad(2.95, 2.1, CH["Dm"]["pad"], 0.28)
    bass(3.0, 38, 1.9, 0.44)
    vb(3.35, 57, 1.5, 0.22, -0.2); vb(4.15, 56, 1.2, 0.2, 0.15)
    mb(4.32, 69, 0.3, 0.1)
    # ---------- 5.0 - 9.9: he sits by the sack and shuts his eyes
    pad(5.05, 2.4, CH["Bb"]["pad"], 0.3)
    pad(7.4, 2.5, CH["C"]["pad"], 0.28)
    bass(5.1, 46, 2.2, 0.44); bass(7.45, 36, 2.2, 0.4)
    for k, m in enumerate([58, 62, 65, 62, 58, 55]):
        pl(5.2 + k * 0.55, m, 0.5, 0.26, 0.12, 0.5)
    for (t, d, m, v) in theme_at(6.6, [2, 3], vel=0.32):
        mb(t, m, v, 0.1)
    # ---------- 9.9 - 13.2: dead still — almost nothing, a held breath
    pad(9.95, 3.3, CH["Am"]["pad"], 0.2)
    vb(10.1, 69, 2.6, 0.14, -0.25); vb(12.0, 72, 1.1, 0.12, 0.2)
    bass(10.0, 45, 3.0, 0.26)
    # ---------- 13.2 - 15.5: the old mouse surfaces — a curious, comic pizzicato
    pad(13.25, 2.3, CH["F"]["pad"], 0.26)
    bass(13.3, 41, 2.0, 0.36)
    for k, m in enumerate([65, 69, 72, 69, 65]):
        pl(13.4 + k * 0.42, m, 0.22, 0.3, -0.2 + 0.1 * k, 0.62)
    # ---------- 15.5 - 18.5: up at the ears, down at the paws — the walk down the cat
    pad(15.55, 3.1, CH["C"]["pad"], 0.24)
    bass(15.6, 36, 2.6, 0.34)
    for k, m in enumerate([67, 72, 76, 72, 67, 64]):
        pl(15.7 + k * 0.45, m, 0.26, 0.27, 0.15, 0.6)
    # ---------- 18.5 - 21.5: the tail — a wobble that gives the game away
    pad(18.55, 3.0, CH["Gm"]["pad"], 0.26)
    bass(18.6, 43, 2.6, 0.38)
    t = 18.7
    while t < 21.3:
        vb(t, [67, 70, 67, 74][int((t - 18.7) / 0.66) % 4], 0.8, 0.2, 0.12 * np.sin(t))
        t += 0.66
    # ---------- 21.6 - 24.6: "los gatos que duermen no mueven la cola" — smug and dry
    pad(21.65, 3.0, CH["Bb"]["pad"], 0.28)
    bass(21.7, 46, 2.6, 0.42)
    for k, m in enumerate([65, 63, 62]):
        mb(21.8 + k * 0.7, m, 0.3, 0.18)
    brush(22.6, 0.2); brush(23.6, 0.16)
    # ---------- 24.6 - 26.6: one eye opens — the music stops and looks back
    pad(24.65, 2.0, CH["Am"]["pad"], 0.22)
    bass(24.7, 45, 1.7, 0.5)
    stab(24.78, 45, 0.26)
    for k, m in enumerate([45, 44, 45]):
        vb(25.0 + k * 0.4, m, 0.7, 0.16, 0.0)
    # ---------- 26.6 - 28.4: the mouse bolts home — small feet, quick
    pad(26.65, 1.9, CH["Dm"]["pad"], 0.28)
    bass(26.7, 38, 1.6, 0.46)
    for k, m in enumerate([50, 53, 56, 58, 62, 65]):
        pl(26.72 + k * 0.1, m, 0.14, 0.3 + k * 0.015, 0.15, 0.7)
    # ---------- 28.4 - 30.5: alone with the hunger
    pad(28.45, 2.1, CH["Am"]["pad"], 0.24)
    bass(28.5, 45, 1.9, 0.38)
    vb(28.6, 57, 1.8, 0.2, -0.2); vb(29.6, 60, 1.0, 0.16, 0.15)
    # ---------- 30.5 - 35.48: the moral — warm, simple, cadence
    pad(30.55, 2.4, CH["Bb"]["pad"], 0.32)
    pad(32.9, 1.7, CH["C"]["pad"], 0.3)
    pad(34.5, 1.0, CH["F"]["pad"], 0.34)
    for (t, d, m, v) in theme_at(30.7, [0, 1], vel=0.34):
        mb(t, m, v, 0.15)
        vb(t, m, 1.4, v * 0.5, -0.15)
    bass(30.6, 46, 2.0, 0.42); bass(32.95, 36, 1.4, 0.4); bass(34.55, 41, 0.8, 0.46)
    tri(30.7, 0.2); tri(34.6, 0.16)
    return b.m


Bus.add = lambda self, x, t, gain=1.0, p=0.0: place(self.m, pan(x, p) if np.ndim(x) == 1 else x, t, gain)


# ------------------------------------------------------------------ sfx
def thump(r, big=1.0):
    d = 0.4
    t = tt(d)
    body = np.sin(phase(84 * (1 + 0.5 * np.exp(-t / 0.02)))) * np.exp(-t / 0.08) * 1.2
    soil = lp(r.standard_normal(len(t)), 600, 2) * np.exp(-t / 0.055) * 0.8
    return fades((body + soil) * big, 0.0, 0.15)


def rustle(r, dur=0.28, tone=0.0):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), 2200, 8000, 1)
    env = np.clip(t / 0.02, 0, 1) * np.exp(-t / (dur * 0.45))
    return fades(nz * env * 0.4, 0.002, 0.04)


def scrabble(r, dur=0.12):
    """tiny clawed feet on dry earth"""
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), 1400, 6000, 1)
    env = np.exp(-t / 0.02)
    return fades(nz * env * 0.55, 0.001, 0.02)


def swish(r, dur=0.34, lo=500, hi=2600):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), lo, hi, 1)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.6
    return fades(nz * env * 0.5, 0.01, 0.05)


def footstep(r, heavy=1.0):
    t = tt(0.09)
    nz = bp(r.standard_normal(len(t)), 120, 900, 1) * np.exp(-t / 0.022)
    body = np.sin(phase(70 * np.ones(len(t)))) * np.exp(-t / 0.03) * 0.5
    return fades((nz + body) * heavy * 0.7, 0.001, 0.03)


def meow_low(r, dur=0.9, f0=300, level=0.3):
    t = tt(dur)
    f = f0 * (1 + 0.35 * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.4) * (1 + 0.03 * np.sin(2 * np.pi * 6 * t))
    ph = phase(f)
    saw = np.zeros(len(t))
    for k in range(1, 11):
        saw += np.sin(k * ph) / k
    body = bp(saw, 300, 2100, 1)
    env = np.clip(t / 0.12, 0, 1) * np.clip((dur - t) / 0.3, 0, 1)
    return fades(body * env * level, 0.01, 0.1)


def sfx(voice_ref):
    r = rng(7341)
    s = np.zeros((2, N))

    def add(x, t, gain=1.0, p=0.0):
        place(s, pan(x, p) if np.ndim(x) == 1 else x, t, gain)

    # the vineyard: wind all the way through, birds at the quiet holes
    add(G.breeze(DUR, r, level=0.5, gust=0.3, bright=800), 0.0, 0.42, 0.0)
    add(G.bird_chirps(4.0, r, density=0.3), 1.2, 0.26, -0.5)
    add(G.bird_chirps(2.6, r, density=0.22), 11.2, 0.16, 0.5)
    add(G.bird_chirps(2.4, r, density=0.2), 29.0, 0.14, -0.4)
    # the old cat's slow paws up the row (0.25 - 2.6)
    for i in range(9):
        t = 0.25 + i * 0.3
        add(footstep(r, 1.35), t, 0.26, -0.35 + 0.1 * (i % 2))
        add(rustle(r, 0.08), t + 0.02, 0.07, -0.3)
    # he stops, licks his chops: a small wet tick
    add(rustle(r, 0.1), 4.12, 0.12, 0.0)
    add(rustle(r, 0.08), 4.3, 0.1, 0.1)
    # sitting down by the sack: cloth, and a soft settle in the dust
    add(rustle(r, 0.38), 5.06, 0.26, 0.1)
    add(thump(r, 0.28), 5.6, 0.3, 0.05)
    add(rustle(r, 0.2), 5.62, 0.1, 0.1)
    # the ear that keeps working in the still shot
    add(rustle(r, 0.05), 10.6, 0.07, 0.15)
    add(rustle(r, 0.05), 11.95, 0.07, 0.15)
    # the old mouse comes up out of his hole (13.3 - 14.2)
    add(scrabble(r, 0.22), 13.32, 0.3, -0.3)
    add(scrabble(r, 0.18), 13.62, 0.24, -0.25)
    add(rustle(r, 0.3), 13.95, 0.14, -0.2)
    # head turns as he studies the cat (16.0, 17.5, 18.8)
    add(rustle(r, 0.07), 16.0, 0.1, -0.25)
    add(rustle(r, 0.07), 17.48, 0.09, -0.25)
    add(rustle(r, 0.08), 18.76, 0.1, -0.25)
    # the tail: two slow waves, then the flick that gives it away
    add(swish(r, 0.55, 420, 1800), 18.95, 0.14, 0.3)
    add(swish(r, 0.34, 600, 2400), 20.3, 0.3, 0.35)
    add(swish(r, 0.5, 380, 1600), 20.44, 0.16, 0.3)
    # the cat opens one eye: a low, dry "hmm"
    add(meow_low(r, 0.55, 190, 0.22), 24.8, 0.3, 0.1)
    # the mouse bolts home: six tiny steps, a dive, a puff of dust
    for i in range(6):
        add(scrabble(r, 0.07), 26.64 + i * 0.1, 0.26, -0.2 + 0.1 * (i % 2))
    add(thump(r, 0.2), 27.28, 0.24, -0.25)
    add(rustle(r, 0.24), 27.3, 0.12, -0.2)
    # alone: one breath out
    add(rustle(r, 0.5), 28.7, 0.09, 0.05)
    # the moral: a soft chime and a last breath of wind
    add(I.triangle(0.3, r, dur=1.5), 30.65, 0.32, 0.0)
    add(G.breeze(2.2, r, level=0.3, gust=0.5), 33.1, 0.3, 0.2)
    return s


# ------------------------------------------------------------------ mix
CUES = [(0.0, 2.66), (3.28, 4.58), (5.3, 9.14), (9.94, 12.3), (13.26, 15.46), (16.02, 16.88),
        (17.5, 18.26), (18.76, 19.34), (19.9, 20.82), (21.6, 23.96), (24.74, 25.96), (26.58, 28.1),
        (28.44, 29.8), (30.5, 31.18), (31.54, 32.92), (33.44, 35.08)]


def main():
    t0 = time.time()
    v = load_voice()
    vI = integrated(st(v))
    log(f"voice {len(v)/SR:.3f} s, {vI:.2f} LUFS, TP {true_peak(st(v)):.2f}")

    m = music()
    s = sfx(vI)
    # duck the music -5.5 dB while the narration speaks (attack 80 ms, release 380 ms)
    ctrl = 1000
    nc = int(DUR * ctrl) + 2
    plan = np.zeros(nc)
    for a, b in CUES:
        plan[max(0, int((a - 0.10) * ctrl)): int((b + 0.16) * ctrl)] = 1.0
    env = np.zeros(nc)
    e = 0.0
    ka, kr = 1 - np.exp(-1 / (0.08 * ctrl)), 1 - np.exp(-1 / (0.38 * ctrl))
    for i in range(nc):
        tgt = plan[i]
        e += (tgt - e) * (ka if tgt > e else kr)
        env[i] = e
    duck = np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, -5.5 * env)
    m = m * dbg(duck)[None, :]

    # levels: music 12 LU and sfx 15.5 LU under the voice
    Lm, Ls = integrated(m), integrated(s)
    gm = dbg((vI - 12.0) - Lm)
    gs = dbg((vI - 15.5) - Ls)
    m, s = m * gm, s * gs
    log(f"music raw {Lm:.1f} -> {integrated(m):.1f} LUFS ({gm:+.1f} dB), sfx {Ls:.1f} -> {integrated(s):.1f} LUFS ({gs:+.1f} dB)")

    mix = st(v) + m + s
    G_ = -15.0 - integrated(mix)
    y = mix * dbg(G_)
    tp = true_peak(y)
    if tp > -1.2:
        y *= dbg(-1.2 - tp)
        log(f"peak safety: {-1.2 - tp:+.2f} dB")
    y = fades(y, 0.0, 0.06)
    assert y.shape == (2, N), y.shape
    write_wav(OUT, y, bits=24)
    log(f"wrote {OUT}: {N} samples = {N/SR:.3f} s, {integrated(y):.2f} LUFS, TP {true_peak(y):.2f} dBTP")

    for name, x in (("voice", st(v)), ("music", m), ("sfx", s)):
        write_wav(os.path.join(HERE, f"stem_{name}.wav"), x, bits=24)
    log(f"done in {time.time() - t0:.1f} s")


if __name__ == "__main__":
    main()
