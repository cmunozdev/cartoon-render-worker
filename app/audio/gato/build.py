# "La zorra y el gato" - original score + synthesized SFX + narration mix.
# Uses the cartoon engine's numpy synth modules (templates/audio: dsp, instruments, sfx_gen).
# Picture constants mirror src/videos/gato/story.ts (walk-in 3.0, leap 16.6-18.7, barks 13.1-16.3) - change them together.
# Output: app/public/gato/audio/master.wav, exactly 36.734 s / 48 kHz / stereo / 24-bit.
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
OUT = "D:/Nichos/Video/tools/cartoon-shorts/app/public/gato/audio/master.wav"
NARR = "D:/Nichos/Video/_stickman/cartoon-la-zorra-y-el-gato/audio/narration.mp3"
DUR = 36.734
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

# the fable theme (bar, beat, length in beats, midi) in F major, 3/4 at 100 bpm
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
BAR = 1.92  # 3/4 at 100 bpm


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
    r = rng(707)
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

    # ---------- 0 - 3.0: the field at morning, the pair walks in
    pad(0.0, 3.2, CH["F"]["pad"], 0.3)
    bass(0.2, 41, 2.6, 0.45)
    for k, m in enumerate([53, 57, 60, 65, 60, 57, 53, 57]):
        pl(0.3 + k * 0.34, m, 0.5, 0.32, -0.12, 0.45)
    for (t, d, m, v) in theme_at(0.8, [0, 1], vel=0.38):
        mb(t, m, v * 0.9)
    tri(3.0, 0.2)
    # ---------- 3.0 - 7.4: "yo sé mil trucos" - smug, jaunty
    pad(3.05, 2.2, CH["Bb"]["pad"], 0.31)
    pad(5.25, 2.2, CH["C"]["pad"], 0.32)
    bass(3.1, 46, 2.0, 0.46); bass(5.3, 36, 2.0, 0.46)
    for (t, d, m, v) in theme_at(3.3, [2, 3], vel=0.42):
        mb(t, m, v, 0.15)
    for k, m in enumerate([58, 62, 65, 70, 65, 62, 58, 62]):
        pl(3.4 + k * 0.48, m, 0.4, 0.3, 0.12, 0.55)
    # ---------- 7.4 - 9.6: "solo uno" - plain, low, no flourish
    pad(7.45, 2.2, CH["Dm"]["pad"], 0.3)
    bass(7.5, 38, 1.8, 0.42)
    for k, m in enumerate([50, 53, 57]):
        vb(7.6 + k * 0.55, m, 1.6, 0.3, (-1) ** k * 0.18)
    # ---------- 9.6 - 11.6: "subirme a un árbol" - a look up, a small rising figure
    pad(9.65, 2.0, CH["Gm"]["pad"], 0.3)
    bass(9.7, 43, 1.8, 0.44)
    for k, m in enumerate([55, 58, 62, 67, 70, 74]):
        pl(9.8 + k * 0.22, m, 0.3, 0.3 + k * 0.02, 0.1, 0.62)
    # ---------- 11.6 - 13.1: the fox laughs in his face - comic stabs
    pad(11.65, 1.6, CH["F"]["pad"], 0.3)
    bass(11.7, 41, 1.4, 0.45)
    for k, m in enumerate([69, 72, 69, 74, 72, 69]):
        stab(11.7 + k * 0.24, m, 0.34 + 0.03 * (k % 3))
    for k, m in enumerate([53, 57, 60]):
        pl(11.75 + k * 0.42, m, 0.3, 0.3, 0.15, 0.55)
    # ---------- 13.1 - 16.3: BARKS. the tune stops dead; a low tremolo holds the floor
    pad(13.15, 3.2, CH["Am"]["pad"], 0.26)
    bass(13.2, 45, 2.8, 0.5)
    t = 13.2
    while t < 16.1:
        vb(t, [45, 48, 52][int((t - 13.2) / 0.62) % 3], 1.1, 0.2, 0.0)
        t += 0.62
    # ---------- 16.3 - 18.9: the leap. a rising run, then the landing
    bass(16.3, 38, 1.0, 0.42)
    for k, m in enumerate([50, 53, 56, 58, 60, 62, 65, 69]):
        pl(16.45 + k * 0.075, m, 0.2, 0.34 + k * 0.015, 0.2, 0.7)
    pad(18.1, 1.2, CH["F"]["pad"], 0.34)
    bass(18.2, 41, 1.2, 0.5)
    # ---------- 18.9 - 24.0: "la zorra dudó" - a clock under the unease
    pad(19.2, 2.4, CH["Dm"]["pad"], 0.3)
    pad(21.6, 2.4, CH["Bb"]["pad"], 0.31)
    bass(19.3, 38, 2.0, 0.44); bass(21.7, 46, 2.2, 0.44)
    for k in range(8):
        vb(19.4 + k * 0.58, [57, 62][k % 2], 0.5, 0.22, (-1) ** k * 0.25)
    for k, m in enumerate([62, 65, 69, 65, 62, 58, 62, 65]):
        pl(19.5 + k * 0.55, m, 0.26, 0.24, (-1) ** k * 0.2, 0.5)
    # ---------- 24.0 - 26.9: "mil trucos y ninguno a tiempo" - she spins, the tune spirals
    pad(24.0, 2.9, CH["Gm"]["pad"], 0.33)
    bass(24.05, 43, 2.6, 0.5)
    for k, m in enumerate([67, 64, 62, 58, 55, 58, 62, 55, 50, 55, 62, 67]):
        pl(24.1 + k * 0.22, m, 0.2, 0.3, (-1) ** k * 0.22, 0.68)
    # ---------- 26.9 - 29.9: "ya era tarde" - everything drops away, one low note
    pad(26.95, 3.0, CH["Am"]["pad"], 0.24)
    bass(27.0, 45, 2.6, 0.4)
    for k, m in enumerate([57, 60, 64]):
        vb(27.1 + k * 0.9, m, 1.8, 0.26, -0.2)
    # ---------- 29.9 - 32.4: the cat looks down - the theme again, alone
    pad(30.0, 2.5, CH["Dm"]["pad"], 0.3)
    bass(30.05, 38, 2.2, 0.4)
    for (t, d, m, v) in theme_at(30.1, [0], transpose=-3, vel=0.34):
        mb(t, m, v, -0.1)
    # ---------- 32.4 - 36.73: the moral. warm, simple, cadence
    pad(32.4, 2.6, CH["Bb"]["pad"], 0.33)
    pad(34.9, 1.4, CH["C"]["pad"], 0.3)
    pad(36.0, 0.7, CH["F"]["pad"], 0.36)
    for (t, d, m, v) in theme_at(32.6, [0, 1], vel=0.38):
        mb(t, m, v, 0.15)
        vb(t, m, 1.5, v * 0.5, -0.15)
    bass(32.45, 46, 2.2, 0.42); bass(34.95, 36, 1.4, 0.4); bass(36.05, 41, 0.6, 0.46)
    tri(32.5, 0.22); tri(36.1, 0.18)
    return b.m


Bus.add = lambda self, x, t, gain=1.0, p=0.0: place(self.m, pan(x, p) if np.ndim(x) == 1 else x, t, gain)


# ------------------------------------------------------------------ sfx
def thump(r, big=1.0):
    d = 0.5
    t = tt(d)
    body = np.sin(phase(78 * (1 + 0.5 * np.exp(-t / 0.02)))) * np.exp(-t / 0.09) * 1.4
    soil = lp(r.standard_normal(len(t)), 500, 2) * np.exp(-t / 0.06) * 0.9
    scuff = bp(r.standard_normal(len(t)), 700, 3500, 1) * np.exp(-t / 0.045) * 0.25
    return fades((body + soil + scuff) * big, 0.0, 0.18)


def rustle(r, dur=0.35, tone=0.0):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), 1800, 7000, 1)
    env = np.clip(t / 0.03, 0, 1) * np.exp(-t / (dur * 0.45))
    return fades(nz * env * 0.5, 0.002, 0.05)


def whoosh(r, dur=0.34, f0=420, f1=1900, down=False):
    t = tt(dur)
    nz = colored(len(t), r, 0.8)
    sw = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.3
    a, b = (f1, f0) if down else (f0, f1)
    band = bp(nz, min(a, b), max(a, b), 1) * sw
    air = hp(nz, 3000) * sw * 0.25
    return fades(band + air, 0.005, 0.09)


def bark(r, f0=178, dur=0.26, big=1.0):
    """a dog's woof: a buzzy saw through a throat formant, one breathy burst"""
    t = tt(dur)
    f = f0 * (1 + 0.30 * np.exp(-t / 0.035)) * (1 + 0.05 * np.sin(2 * np.pi * 17 * t))
    ph = phase(f)
    saw = np.zeros(len(t))
    for k in range(1, 13):
        saw += np.sin(k * ph) / k
    body = bp(saw, 380, 1700, 1) + 0.35 * bp(saw, 1700, 3300, 1)
    env = np.clip(t / 0.012, 0, 1) * np.exp(-t / 0.085)
    breath = bp(r.standard_normal(len(t)), 700, 2800, 1) * 0.3
    return fades((body + breath) * env * 0.55 * big, 0.004, 0.05)


def growl(r, dur=0.9, f0=92):
    t = tt(dur)
    f = f0 * (1 + 0.06 * np.sin(2 * np.pi * 6.5 * t)) * (1 + 0.02 * np.sin(2 * np.pi * 31 * t))
    ph = phase(f)
    saw = np.zeros(len(t))
    for k in range(1, 9):
        saw += np.sin(k * ph) / k
    body = bp(saw, 180, 1100, 1)
    noise = bp(r.standard_normal(len(t)), 300, 1600, 1) * 0.4
    env = np.clip(t / 0.12, 0, 1) * np.clip((dur - t) / 0.25, 0, 1)
    return fades((body + noise) * env * 0.45, 0.01, 0.08)


def sfx(voice_ref):
    r = rng(4242)
    s = np.zeros((2, N))

    def add(x, t, gain=1.0, p=0.0):
        place(s, pan(x, p) if np.ndim(x) == 1 else x, t, gain)

    # wind bed through the field (very low)
    add(G.breeze(DUR, r, level=0.55, gust=0.3, bright=800), 0.0, 0.5, 0.0)
    add(G.bird_chirps(6.0, r, density=0.3), 0.4, 0.4, -0.55)
    add(G.bird_chirps(4.0, r, density=0.3), 31.0, 0.26, 0.5)
    # the pair walks in: 0.5 .. 2.9 (fox heavier, cat lighter and a step behind)
    for i in range(7):
        t = 0.5 + i * 0.36
        add(G.stroll_step(r, scuff=0.6), t, 0.8, 0.1)
        add(rustle(r, 0.14), t + 0.02, 0.1, 0.2)
        add(rustle(r, 0.05), t + 0.17, 0.12, 0.35)
    # she stops and plants a paw
    add(rustle(r, 0.3), 2.98, 0.16, 0.15)
    # ---------- the barks: distant and wide, then closer (13.1 - 16.3)
    ir = make_ir(0.6, r, hf=0.55)

    def far(x, wet=0.55):
        """a dry/wet stereo pair for something heard across the field"""
        dry = st(x) if np.ndim(x) == 1 else x
        return (1 - wet) * dry + wet * convolve_st(x, ir)

    for t, g, p in [(13.18, 0.34, -0.7), (13.72, 0.3, -0.55), (14.36, 0.42, -0.5), (15.05, 0.5, -0.4), (15.62, 0.46, -0.3), (16.1, 0.55, -0.2)]:
        x = bark(r, 170 + float(r.random()) * 24, 0.24, 1.0)
        add(far(x, 0.62), t, g, p)
    # the cat is already up: a scratch of claws on bark and a push off the ground
    add(rustle(r, 0.22), 16.52, 0.3, 0.3)
    add(whoosh(r, 0.5, 500, 2200), 16.6, 0.44, 0.25)
    add(whoosh(r, 0.4, 2600, 900, down=True), 17.6, 0.24, 0.2)
    # he lands on the limb: a wooden clack and the leaves shivering
    add(G.clink(r, f0=430, dur=0.16, bright=0.35), 18.70, 0.4, 0.2)
    add(thump(r, 0.55), 18.72, 0.42, 0.15)
    add(G.flag_flutter(0.9, r), 18.75, 0.1, -0.1)
    # ---------- the fox dithers: paws shifting in the dust (20.1 - 24.0)
    for t in (20.6, 21.15, 22.4, 23.0, 23.5):
        add(rustle(r, 0.2), t, 0.2, 0.1)
    # ---------- "mil trucos y ninguno a tiempo": she spins, paws scuffing (24.0 - 26.9)
    for i in range(9):
        add(G.stroll_step(r, scuff=0.9), 24.1 + i * 0.3, 0.42, 0.05 + (i % 3) * 0.08)
        add(rustle(r, 0.12), 24.12 + i * 0.3, 0.14, 0.2)
    # ---------- "ya era tarde": the dogs are at the fence, one growl under it (26.9 - 29.9)
    add(far(growl(r, 1.1, 90), 0.35), 27.1, 0.4, -0.45)
    add(far(bark(r, 150, 0.26), 0.3), 28.2, 0.45, -0.5)
    add(far(bark(r, 160, 0.22), 0.3), 28.55, 0.34, -0.35)
    # ---------- the moral: a soft chime, and a last breath of wind
    add(I.triangle(0.3, r, dur=1.6), 32.5, 0.4, 0.0)
    add(G.breeze(2.2, r, level=0.35, gust=0.5), 34.4, 0.38, 0.2)
    return s


# ------------------------------------------------------------------ mix
CUES = [(0.0, 1.0), (1.04, 2.02), (3.0, 5.6), (6.16, 7.3), (7.4, 8.9), (9.6, 10.6), (11.5, 12.5),
        (13.05, 14.3), (15.02, 16.4), (17.2, 18.85), (18.9, 19.9), (20.1, 21.6), (21.8, 22.95),
        (24.0, 25.95), (26.92, 28.95), (29.95, 31.15),
        (32.44, 33.3), (33.5, 34.4), (34.44, 34.96), (35.0, 36.5)]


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
    G = -15.0 - integrated(mix)
    y = mix * dbg(G)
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
