# "La zorra sin cola" - original score + synthesized SFX + narration mix.
# Uses the cartoon engine's numpy synth modules (templates/audio: dsp, instruments, sfx_gen).
# Picture constants mirror src/videos/cola/story.ts (walk-in, snare, struggle, the others, the moral) - change together.
# Output: app/public/cola/audio/master.wav, exactly 38.067 s (1142 frames) / 48 kHz / stereo / 24-bit.
import os
import sys
import time
import subprocess
import numpy as np

AUDIO_LIB = "D:/Nichos/Video/tools/cartoon-shorts/templates/audio"
sys.path.insert(0, AUDIO_LIB)
import dsp
import instruments as I
import sfx_gen as G
from dsp import SR, ns, tt, dbg, rng, pan, st, place, fades, read_wav, write_wav, integrated, true_peak, lp, hp, bp, colored, phase

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
OUT = "D:/Nichos/Video/tools/cartoon-shorts/app/public/cola/audio/master.wav"
NARR = "D:/Nichos/Video/_stickman/cartoon-la-zorra-sin-cola/audio/narration.mp3"
VOICE_DUR = 38.080726
FRAMES = 1142
DUR = FRAMES / 30.0  # 38.0667: the picture is the length of the voice, rounded to whole frames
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
BAR = 1.92


def theme_at(t0, bars, transpose=0, vel=0.5):
    out = []
    for (b, beat, d, m) in THEME:
        if b not in bars:
            continue
        out.append((t0 + b * BAR + beat * BAR / 3, d * BAR / 3, m + transpose, vel))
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

    def tri(t, vel=0.3):
        b.add(I.triangle(vel, r, dur=0.8), t, 0.8, 0.25)

    # ---------- 0 - 1.5: a bright morning in the vineyard, she trots
    pad(0.0, 1.9, CH["F"]["pad"], 0.3)
    bass(0.05, 41, 1.6, 0.44)
    for k, m in enumerate([53, 57, 60, 65, 60, 57]):
        pl(0.1 + k * 0.24, m, 0.4, 0.3, 0.12 * (-1) ** k, 0.5)
    for (t, d, m, v) in theme_at(0.2, [0], vel=0.34):
        mb(t, m, v * 0.85)
    # ---------- 1.5 - 4.7: the wire - everything drops a fifth and tightens
    pad(1.5, 1.6, CH["Dm"]["pad"], 0.34)
    pad(3.1, 1.6, CH["Bb"]["pad"], 0.32)
    bass(1.55, 38, 1.5, 0.5); bass(3.15, 46, 1.5, 0.46)
    b.add(I.brass(F(50), 0.3, 0.55, r, "stab", scoop=0), 1.52, 0.85, 0.0)
    b.add(I.brass(F(45), 0.22, 0.5, r, "stab", scoop=0), 1.72, 0.7, 0.0)
    for k in range(10):
        pl(1.7 + k * 0.28, [62, 60, 57, 60][k % 4], 0.16, 0.22 + 0.02 * (k % 3), (-1) ** k * 0.3, 0.45)
    # ---------- 4.7 - 7.1: she is free, and something is missing
    pad(4.7, 2.4, CH["Am"]["pad"], 0.3)
    bass(4.75, 45, 2.2, 0.42)
    for k, m in enumerate([69, 65, 62, 57]):
        vb(4.8 + k * 0.5, m, 1.4, 0.26, (-1) ** k * 0.2)
    # ---------- 7.1 - 11.0: ashamed, into the vines
    pad(7.1, 3.9, CH["Gm"]["pad"], 0.26)
    bass(7.15, 43, 3.6, 0.34)
    for k, m in enumerate([62, 58, 55, 50]):
        mb(7.4 + k * 0.9, m, 0.3, -0.1)
    # ---------- 11.0 - 15.6: the others stroll past, warm and easy
    pad(11.0, 2.4, CH["Bb"]["pad"], 0.32)
    pad(13.4, 2.2, CH["F"]["pad"], 0.32)
    bass(11.05, 46, 2.2, 0.44); bass(13.45, 41, 2.0, 0.44)
    for k, m in enumerate([58, 62, 65, 70, 65, 62]):
        pl(11.2 + k * 0.42, m, 0.5, 0.28, (-1) ** k * 0.15, 0.5)
    for (t, d, m, v) in theme_at(11.6, [2, 3], vel=0.3):
        mb(t, m, v * 0.85)
    # the idea: two comic stabs
    b.add(I.brass(F(65), 0.22, 0.5, r, "stab", scoop=2), 14.55, 0.7, 0.15)
    b.add(I.brass(F(70), 0.26, 0.5, r, "stab", scoop=2), 14.95, 0.72, 0.15)
    # ---------- 15.6 - 19.8: the pitch - mock majesty
    pad(15.6, 4.2, CH["F"]["pad"], 0.34)
    bass(15.65, 41, 3.8, 0.5)
    b.add(I.brass(F(53), 0.9, 0.48, r, "soft", scoop=-6), 15.7, 0.78, -0.1)
    b.add(I.brass(F(57), 0.9, 0.46, r, "soft", scoop=-6), 15.7, 0.72, 0.1)
    b.add(I.brass(F(60), 0.9, 0.44, r, "soft", scoop=-6), 17.0, 0.72, 0.0)
    for k, m in enumerate([72, 76, 79, 84, 79, 76]):
        mb(16.2 + k * 0.55, m, 0.4)
    tri(18.5, 0.22); tri(19.3, 0.2)
    # ---------- 19.8 - 23.5: the old vixen has stopped. hush.
    pad(19.8, 3.7, CH["Dm"]["pad"], 0.28)
    bass(19.85, 38, 3.4, 0.4)
    for k, m in enumerate([62, 65, 69, 65]):
        vb(20.1 + k * 0.85, m, 1.6, 0.24, (-1) ** k * 0.2)
    # ---------- 23.5 - 29.9: "tu consejo no es para nosotras" - plain, steady truth
    pad(23.5, 3.2, CH["Bb"]["pad"], 0.3)
    pad(26.7, 3.2, CH["C"]["pad"], 0.3)
    bass(23.55, 46, 3.0, 0.42); bass(26.75, 36, 3.0, 0.42)
    for (t, d, m, v) in theme_at(23.8, [0, 1], transpose=-5, vel=0.3):
        mb(t, m, v, -0.15)
    for k, m in enumerate([57, 60, 65, 60]):
        pl(27.1 + k * 0.62, m, 0.44, 0.26, (-1) ** k * 0.18, 0.45)
    # ---------- 29.9 - 33.4: they walk off with what she lost
    pad(29.9, 3.5, CH["F"]["pad"], 0.3)
    bass(29.95, 41, 3.2, 0.4)
    for k, m in enumerate([65, 69, 72, 69, 65]):
        pl(30.1 + k * 0.6, m, 0.42, 0.26, 0.2, 0.5)
    tri(33.2, 0.2)
    # ---------- 33.4 - 38.07: the moral
    pad(33.4, 2.7, CH["Bb"]["pad"], 0.34)
    pad(36.1, 1.95, CH["F"]["pad"], 0.36)
    for (t, d, m, v) in theme_at(33.6, [0, 1, 2], vel=0.4):
        mb(t, m, v, 0.15)
        vb(t, m, 1.5, v * 0.5, -0.15)
    bass(33.45, 46, 2.3, 0.42); bass(36.15, 41, 1.8, 0.44)
    tri(33.5, 0.22); tri(37.9, 0.16)
    for m in CH["F"]["pad"]:
        b.add(I.vibes(F(m + 12), 0.24, r, dur=1.2, damp=1.0, trem_depth=0.1), 37.95, 0.55, 0.0)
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


def rustle(r, dur=0.35):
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


def patter(r, dur=0.07, f=2600, vel=0.5):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), f * 0.5, min(f * 2.2, 12000), 1)
    return fades(nz * np.exp(-t / 0.012) * vel, 0.001, 0.01)


def snare_snap(r):
    """the wire closing: a sharp metallic click plus the loop biting"""
    t = tt(0.22)
    click = bp(r.standard_normal(len(t)), 2600, 9000, 1) * np.exp(-t / 0.006) * 1.1
    t2 = tt(0.5)
    ring = sum(np.sin(2 * np.pi * f * t2) * np.exp(-t2 / d) * a for f, d, a in ((1180, 0.10, 0.32), (1730, 0.07, 0.22), (2640, 0.05, 0.14)))
    out = np.zeros(max(len(click), len(ring)))
    out[: len(click)] += click
    out[: len(ring)] += ring
    return fades(out, 0.0005, 0.12)


def wire_creak(r, dur=0.16, vel=0.5):
    t = tt(dur)
    tone = np.sin(phase(320 * (1 + 0.6 * t / dur))) * np.exp(-t / (dur * 0.6))
    grit = bp(r.standard_normal(len(t)), 900, 3200, 1) * np.exp(-t / (dur * 0.4)) * 0.6
    return fades((tone * 0.5 + grit) * vel, 0.002, 0.03)


def sfx(voice_ref):
    r = rng(4242)
    s = np.zeros((2, N))

    def add(x, t, gain=1.0, p=0.0):
        place(s, pan(x, p) if np.ndim(x) == 1 else x, t, gain)

    # wind bed through the vineyard, birds at the open
    add(G.breeze(DUR, r, level=0.55, gust=0.3, bright=800), 0.0, 0.5, 0.0)
    add(G.bird_chirps(5.0, r, density=0.3), 0.3, 0.4, -0.55)
    add(G.bird_chirps(4.0, r, density=0.26), 11.4, 0.28, 0.5)
    # she trots in: six steps
    for i in range(6):
        add(G.stroll_step(r, scuff=0.55), 0.12 + i * 0.24, 0.62, 0.12)
        add(rustle(r, 0.14), 0.14 + i * 0.24, 0.07, 0.18)
    # the wire closes (1.52), and her whole weight goes onto it
    add(snare_snap(r), 1.52, 0.85, 0.1)
    add(thump(r, 0.45), 1.62, 0.3, 0.1)
    add(rustle(r, 0.5), 1.66, 0.2, 0.15)
    # the struggle: five tugs on the wire
    for i in range(5):
        add(wire_creak(r, 0.18, 0.55), 1.95 + i * 0.42, 0.16, 0.1)
        add(rustle(r, 0.26), 2.02 + i * 0.42, 0.1, 0.2)
    add(whoosh(r, 0.4, 300, 900, down=True), 2.6, 0.12, 0.15)
    # she bites at it (3.1 - 4.6)
    for i in range(4):
        add(patter(r, 0.05, 2200, 0.5), 3.15 + i * 0.36, 0.12, 0.05)
        add(wire_creak(r, 0.1, 0.4), 3.22 + i * 0.36, 0.1, 0.05)
    # tearing free (4.68): the loop lets go, she stumbles forward
    add(snare_snap(r), 4.68, 0.62, 0.1)
    add(whoosh(r, 0.45, 380, 1800), 4.70, 0.3, 0.15)
    add(thump(r, 0.8), 4.95, 0.42, 0.1)
    add(rustle(r, 0.5), 4.98, 0.16, 0.1)
    # two steps, then she turns to look back at what is left in the wire
    add(patter(r, 0.06, 2400, 0.45), 5.5, 0.1, 0.15)
    add(patter(r, 0.06, 2400, 0.45), 5.78, 0.09, 0.15)
    # slinking back into the vines (7.10 - 10.9)
    for i in range(7):
        add(patter(r, 0.05, 2000, 0.35), 7.3 + i * 0.42, 0.08, -0.3)
        add(rustle(r, 0.2), 7.33 + i * 0.42, 0.03, -0.3)
    add(rustle(r, 0.7), 10.2, 0.09, -0.25)
    # the others stroll past (10.95 - 15.5): two sets of steps, the far one softer
    for i in range(9):
        add(G.stroll_step(r, scuff=0.5), 11.0 + i * 0.45, 0.4, 0.35)
    for i in range(8):
        add(G.stroll_step(r, scuff=0.4), 11.15 + i * 0.5, 0.18, -0.35)
    add(whoosh(r, 0.6, 240, 780), 14.4, 0.1, -0.2)
    # she steps out to hold court (15.6 - 16.6)
    for i in range(4):
        add(patter(r, 0.06, 2500, 0.5), 15.62 + i * 0.26, 0.12, 0.1)
    # the old vixen's tail, once, while she takes her in (22.0)
    add(whoosh(r, 0.35, 320, 1000), 22.0, 0.1, -0.1)
    # and walks off with it high (29.9 - 33.2)
    for i in range(6):
        add(patter(r, 0.05, 2300, 0.4), 30.0 + i * 0.44, 0.1, -0.3)
    add(rustle(r, 0.4), 32.6, 0.07, -0.3)
    # the moral: a soft chime, and a last breath of wind
    add(I.triangle(0.3, r, dur=1.6), 33.5, 0.4, 0.0)
    add(G.breeze(2.6, r, level=0.35, gust=0.5), 35.8, 0.36, 0.2)
    return s


# ------------------------------------------------------------------ mix
CUES = [(0.00, 2.98), (3.16, 6.99), (7.56, 10.90), (11.47, 14.47), (15.03, 18.30), (18.50, 19.80),
        (20.56, 23.20), (23.49, 26.87), (27.00, 29.80), (30.57, 33.24),
        (33.70, 34.79), (35.02, 35.87), (36.23, 36.82), (37.26, 38.00)]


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
    with open(os.path.join(HERE, "cues.md"), "w", encoding="utf-8") as fh:
        fh.write("# La zorra sin cola - soundtrack\n\n")
        fh.write("Original score and SFX synthesized in numpy by `build.py` (engine modules `dsp.py`, `instruments.py`, `sfx_gen.py`).\n")
        fh.write(f"Voice: `narration.mp3` (ElevenLabs, Ezequiel, {VOICE_DUR} s), gain only. Picture: {N/SR:.3f} s = {FRAMES} frames.\n\n")
        fh.write(f"- master: 48 kHz stereo 24-bit, {N} samples = {N/SR:.6f} s\n")
        fh.write(f"- integrated {integrated(y):.2f} LUFS, true peak {true_peak(y):.2f} dBTP\n")
        fh.write(f"- voice {vI + G:.1f} LUFS, music {integrated(m) + G:.1f} LUFS (12 LU under the voice, -5.5 dB ducked while she speaks), sfx {integrated(s) + G:.1f} LUFS\n\n")
        fh.write("## Cues (picture constants from story.ts)\n\n")
        rows = [
            (0.12, "six trotting steps in"), (1.52, "the wire closes on her tail (snap)"),
            (1.95, "five tugs on the wire"), (3.15, "she bites at it"), (4.68, "she tears free (snap + stumble)"),
            (7.30, "seven steps back into the vines"), (11.0, "the others stroll past, two sets of steps"),
            (15.62, "she steps out to hold court"), (22.0, "the old vixen's tail"), (30.0, "they walk off"),
            (33.5, "moral chime"), (35.8, "last breath of wind"),
        ]
        for t, d in rows:
            fh.write(f"| {t:6.2f} s | frame {t*30:6.1f} | {d} |\n")
        fh.write("\n## Music\n\n3/4 at 100 bpm in F major: pad bed, pizzicato, music box theme, vibes, comic brass for the pitch; "
                 "sections follow the narration (morning 0-1.5, the wire 1.5-4.7, lighter by a tail 4.7-7.1, shame 7.1-11.0, "
                 "the others 11.0-15.6, the pitch 15.6-19.8, hush 19.8-23.5, plain truth 23.5-29.9, they leave 29.9-33.4, moral 33.4-38.07).\n")
    log(f"done in {time.time() - t0:.1f} s")


if __name__ == "__main__":
    main()
