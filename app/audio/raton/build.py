# "El ratón de campo y el ratón de ciudad" - original score + synthesized SFX + narration mix.
# Uses the cartoon engine's numpy synth modules (templates/audio: dsp, instruments, sfx_gen).
# Picture constants mirror src/videos/raton/story.ts - change them together.
# Output: app/public/raton/audio/master.wav, exactly 37.431 s / 48 kHz / stereo / 24-bit.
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
OUT = "D:/Nichos/Video/tools/cartoon-shorts/app/public/raton/audio/master.wav"
NARR = "D:/Nichos/Video/_stickman/cartoon-el-raton-de-campo/audio/narration.mp3"
DUR = 37.431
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
    "F":  dict(bass=41, pad=[53, 57, 60, 65]),
    "Dm": dict(bass=38, pad=[50, 53, 57, 62]),
    "Bb": dict(bass=46, pad=[50, 53, 58, 62]),
    "C":  dict(bass=36, pad=[48, 52, 55, 60]),
    "Gm": dict(bass=43, pad=[50, 55, 58, 62]),
    "Am": dict(bass=45, pad=[52, 57, 60, 64]),
}

# the field theme (bar, beat, length in beats, midi) in F major, 3/4 at 96 bpm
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
    r = rng(909)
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

    # ---------- 0 - 6.2: the small field, one mouse, morning
    pad(0.0, 3.4, CH["F"]["pad"], 0.28)
    pad(3.3, 3.2, CH["Dm"]["pad"], 0.27)
    bass(0.2, 41, 2.6, 0.42); bass(3.3, 38, 2.4, 0.4)
    for k, m in enumerate([53, 57, 60, 65, 60, 57, 53, 57]):
        pl(0.3 + k * 0.34, m, 0.5, 0.3, -0.12, 0.45)
    for (t, d, m, v) in theme_at(0.8, [0, 1], vel=0.36):
        mb(t, m, v * 0.9)
    tri(6.15, 0.18)
    # ---------- 6.2 - 9.6: the cousin walks in, all waistcoat
    pad(6.25, 3.4, CH["Bb"]["pad"], 0.3)
    bass(6.3, 46, 2.8, 0.46)
    for k, m in enumerate([58, 62, 65, 70, 65, 62, 58, 65]):
        pl(6.35 + k * 0.4, m, 0.36, 0.3, 0.14, 0.58)
    for t in (6.6, 7.4, 8.2, 9.0):
        brush(t, 0.18)
    # ---------- 9.6 - 12.9: "¿comes esto?" — the grain turned over, disdain
    pad(9.7, 3.2, CH["Am"]["pad"], 0.26)
    bass(9.75, 45, 2.6, 0.4)
    for k, m in enumerate([57, 60, 64, 60, 57, 53]):
        vb(9.85 + k * 0.5, m, 1.2, 0.26, (-1) ** k * 0.2)
    # ---------- 12.9 - 15.9: the boast — chest out, brass up
    pad(12.95, 3.0, CH["C"]["pad"], 0.33)
    bass(13.0, 36, 2.6, 0.5)
    for k, m in enumerate([60, 64, 67, 72, 67, 64]):
        stab(13.05 + k * 0.36, m, 0.3 + 0.04 * (k % 3))
    for k, m in enumerate([53, 57, 60, 65]):
        pl(13.1 + k * 0.5, m, 0.3, 0.28, 0.15, 0.55)
    # ---------- 15.9 - 18.0: the offered grain — simple, warm, one line
    pad(15.95, 2.1, CH["F"]["pad"], 0.3)
    bass(16.0, 41, 1.8, 0.42)
    for k, m in enumerate([65, 69, 72]):
        mb(16.1 + k * 0.55, m, 0.34, 0.1)
    # ---------- 18.0 - 19.8: he spits it out — comic stabs, a sour turn
    pad(18.05, 1.8, CH["Gm"]["pad"], 0.28)
    bass(18.1, 43, 1.5, 0.44)
    for k, m in enumerate([67, 66, 67, 73, 67]):
        stab(18.05 + k * 0.2, m, 0.3)
    # ---------- 19.8 - 21.5: the cheese — a little flourish, up
    pad(19.85, 1.8, CH["C"]["pad"], 0.3)
    bass(19.9, 36, 1.5, 0.44)
    for k, m in enumerate([60, 64, 67, 72, 76]):
        pl(19.9 + k * 0.16, m, 0.26, 0.32, 0.18, 0.66)
    # ---------- 21.5 - 24.1: THE CAT. the tune stops dead; a low tremolo, the floor goes cold
    pad(21.55, 2.7, CH["Am"]["pad"], 0.24)
    bass(21.6, 45, 2.4, 0.5)
    t = 21.6
    while t < 23.9:
        vb(t, [45, 44, 45, 43][int((t - 21.6) / 0.58) % 4], 1.3, 0.18, 0.0)
        t += 0.58
    # ---------- 24.1 - 26.0: the bolt — fast, low, rising
    pad(24.15, 2.0, CH["Dm"]["pad"], 0.3)
    bass(24.2, 38, 1.8, 0.5)
    for k, m in enumerate([50, 53, 56, 58, 60, 62, 65, 69]):
        pl(24.2 + k * 0.11, m, 0.16, 0.34 + k * 0.015, 0.2, 0.7)
    for k in range(6):
        brush(24.2 + k * 0.28, 0.3)
    # ---------- 26.0 - 28.9: the cheese alone on the ground — sparse, one low note
    pad(26.05, 2.9, CH["Am"]["pad"], 0.24)
    bass(26.1, 45, 2.5, 0.38)
    for k, m in enumerate([57, 60]):
        vb(26.2 + k * 1.1, m, 2.0, 0.22, -0.25)
    # ---------- 28.9 - 32.9: "allí se come con miedo" — the theme alone, low
    pad(28.95, 3.6, CH["Dm"]["pad"], 0.28)
    bass(29.0, 38, 3.0, 0.38)
    for (t, d, m, v) in theme_at(29.1, [0, 1], transpose=-3, vel=0.3):
        mb(t, m, v, -0.12)
    # ---------- 32.9 - 37.43: the moral — warm, simple, cadence
    pad(32.9, 2.4, CH["Bb"]["pad"], 0.32)
    pad(35.0, 1.5, CH["C"]["pad"], 0.3)
    pad(36.2, 1.0, CH["F"]["pad"], 0.36)
    for (t, d, m, v) in theme_at(33.0, [0, 1], vel=0.36):
        mb(t, m, v, 0.15)
        vb(t, m, 1.5, v * 0.5, -0.15)
    bass(32.95, 46, 2.0, 0.42); bass(35.05, 36, 1.3, 0.4); bass(36.25, 41, 0.7, 0.46)
    tri(33.0, 0.22); tri(36.3, 0.18)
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


def nibble(r, dur=0.12):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), 1800, 5200, 1)
    env = np.exp(-t / 0.018)
    return fades(nz * env * 0.5, 0.001, 0.02)


def spit(r):
    t = tt(0.26)
    nz = bp(r.standard_normal(len(t)), 900, 4200, 1)
    env = np.clip(t / 0.008, 0, 1) * np.exp(-t / 0.06)
    return fades(nz * env * 0.7, 0.002, 0.05)


def meow_low(r, dur=0.9, f0=300):
    t = tt(dur)
    f = f0 * (1 + 0.35 * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.4) * (1 + 0.03 * np.sin(2 * np.pi * 6 * t))
    ph = phase(f)
    saw = np.zeros(len(t))
    for k in range(1, 11):
        saw += np.sin(k * ph) / k
    body = bp(saw, 300, 2100, 1)
    env = np.clip(t / 0.12, 0, 1) * np.clip((dur - t) / 0.3, 0, 1)
    return fades(body * env * 0.3, 0.01, 0.1)


def footstep(r, heavy=1.0):
    t = tt(0.09)
    nz = bp(r.standard_normal(len(t)), 120, 900, 1) * np.exp(-t / 0.022)
    body = np.sin(phase(70 * np.ones(len(t)))) * np.exp(-t / 0.03) * 0.5
    return fades((nz + body) * heavy * 0.7, 0.001, 0.03)


def sfx(voice_ref):
    r = rng(5151)
    s = np.zeros((2, N))

    def add(x, t, gain=1.0, p=0.0):
        place(s, pan(x, p) if np.ndim(x) == 1 else x, t, gain)

    # the field: wind, two birds
    add(G.breeze(DUR, r, level=0.5, gust=0.3, bright=800), 0.0, 0.45, 0.0)
    add(G.bird_chirps(5.0, r, density=0.3), 0.3, 0.36, -0.55)
    add(G.bird_chirps(3.0, r, density=0.25), 27.0, 0.24, 0.5)
    # ticks of a mouse at his grain (0.6 - 5.8)
    for i in range(11):
        add(nibble(r, 0.1 + 0.03 * (i % 3)), 0.7 + i * 0.46, 0.22, -0.1 + 0.1 * (i % 2))
    add(rustle(r, 0.3), 6.05, 0.12, 0.1)
    # the cousin's little footsteps up the row (6.3 - 9.5), shoes with a leather tick
    for i in range(11):
        t = 6.35 + i * 0.29
        add(footstep(r, 0.75), t, 0.3, 0.35)
        add(rustle(r, 0.07), t + 0.03, 0.1, 0.3)
    add(G.clink(r, f0=1450, dur=0.09, bright=0.9), 10.9, 0.16, 0.2)  # the grain turned over
    add(rustle(r, 0.2), 16.0, 0.14, 0.0)
    # the spit (18.3 - 19.0)
    add(spit(r), 18.35, 0.42, 0.1)
    add(rustle(r, 0.22), 18.4, 0.16, 0.15)
    # the cheese comes out of the bag (19.9)
    add(rustle(r, 0.34), 19.85, 0.22, 0.2)
    add(G.clink(r, f0=780, dur=0.12, bright=0.5), 20.3, 0.2, 0.2)
    # ---------- the cat (21.5 - 26.0): paws in the dust, closer and closer, a low purr-growl
    ir = make_ir(0.5, r, hf=0.5)

    def far(x, wet=0.5):
        dry = st(x) if np.ndim(x) == 1 else x
        return (1 - wet) * dry + wet * convolve_st(x, ir)

    for i, (t, g, p) in enumerate([(21.62, 0.26, 0.55), (22.15, 0.3, 0.45), (22.7, 0.36, 0.35), (23.2, 0.42, 0.3), (23.75, 0.46, 0.25)]):
        add(far(footstep(r, 1.6), 0.45), t, g, p)
    add(far(meow_low(r, 1.0, 280), 0.4), 22.0, 0.3, 0.3)
    # the pounce and the bolt (24.1 - 25.9)
    add(G.whoosh(0.4, r, peak=0.35, f_lo=300, f_hi=1800), 24.15, 0.3, 0.1)
    for i in range(7):
        add(footstep(r, 0.6), 24.2 + i * 0.24, 0.24, -0.1 + 0.1 * (i % 2))
        add(rustle(r, 0.1), 24.24 + i * 0.24, 0.12, 0.0)
    add(thump(r, 0.5), 25.85, 0.34, -0.1)
    add(rustle(r, 0.3), 25.88, 0.16, -0.1)
    # the cat puts his nose on the cheese (26.4 - 28.6): breathing, a sniff
    for i in range(5):
        t = 26.5 + i * 0.42
        add(rustle(r, 0.14), t, 0.12, -0.2)
    add(meow_low(r, 0.7, 240), 27.6, 0.18, -0.15)
    # the moral: a soft chime and a last breath of wind
    add(I.triangle(0.3, r, dur=1.5), 33.0, 0.36, 0.0)
    add(G.breeze(2.4, r, level=0.32, gust=0.5), 34.6, 0.34, 0.2)
    return s


# ------------------------------------------------------------------ mix
CUES = [(0.0, 2.85), (3.1, 5.75), (6.18, 10.15), (10.72, 12.8), (13.1, 15.1), (15.98, 17.95),
        (18.12, 19.6), (19.78, 21.4), (21.5, 24.05), (24.12, 25.8), (25.95, 27.95), (28.95, 32.3),
        (32.9, 33.9), (34.05, 35.05), (35.1, 36.15), (36.2, 37.43)]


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
