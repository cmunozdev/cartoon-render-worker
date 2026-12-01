# "La zorra y el cuervo" - original score + synthesized SFX + narration mix.
# Uses the cartoon engine's numpy synth modules (templates/audio: dsp, instruments, sfx_gen).
# Picture constants mirror src/videos/cuervo/story.ts (walk-in, leap, drop, catch) - change them together.
# Output: app/public/cuervo/audio/master.wav, exactly 38.127 s / 48 kHz / stereo / 24-bit.
import os
import sys
import time
import json
import subprocess
import numpy as np

AUDIO_LIB = "D:/Nichos/Video/tools/cartoon-shorts/templates/audio"
sys.path.insert(0, AUDIO_LIB)
import dsp
import instruments as I
import sfx_gen as G
from dsp import SR, ns, tt, dbg, rng, pan, st, place, fades, read_wav, write_wav, integrated, true_peak, lp, hp, bp, colored, phase, modal, make_ir, convolve_st

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
OUT = "D:/Nichos/Video/tools/cartoon-shorts/app/public/cuervo/audio/master.wav"
NARR = "D:/Nichos/Video/_stickman/cartoon-la-zorra-y-el-cuervo/audio/narration.mp3"
DUR = 38.127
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
    q = BAR / 3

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

    # ---------- 0 - 3.6: the vineyard at morning, the fox walks in
    pad(0.0, 3.0, CH["F"]["pad"], 0.3)
    pad(3.0, 1.2, CH["Dm"]["pad"], 0.3)
    bass(0.2, 41, 2.6, 0.45)
    for k, m in enumerate([53, 57, 60, 65, 60, 57, 53, 57]):
        pl(0.3 + k * 0.44, m, 0.5, 0.32, -0.12, 0.45)
    for (t, d, m, v) in theme_at(0.9, [0, 1], vel=0.38):
        mb(t, m, v * 0.9)
    tri(3.2, 0.2)
    # ---------- 3.6 - 7.1: she looks up, and she is hungry
    pad(3.65, 2.0, CH["Bb"]["pad"], 0.3)
    pad(5.55, 1.7, CH["Dm"]["pad"], 0.32)
    bass(3.7, 46, 1.8, 0.44); bass(5.6, 38, 1.5, 0.46)
    for k, m in enumerate([58, 62, 65, 70, 65, 62]):
        vb(3.8 + k * 0.55, m, 1.3, 0.32, (-1) ** k * 0.2)
    for (t, d, m, v) in theme_at(4.2, [2, 3], transpose=-5, vel=0.34):
        mb(t, m, v, -0.15)
    # ---------- 7.1 - 11.4: "buenos días, señor cuervo" - silky flattery
    pad(7.1, 2.2, CH["F"]["pad"], 0.32)
    pad(9.3, 2.2, CH["Bb"]["pad"], 0.33)
    bass(7.15, 41, 2.0, 0.46); bass(9.35, 46, 2.0, 0.46)
    for k, m in enumerate([69, 72, 77, 72, 69, 72, 77, 81]):
        mb(7.2 + k * 0.5, m, 0.42)
    for k, m in enumerate([53, 57, 60, 65, 60, 57, 60, 65]):
        pl(7.3 + k * 0.5, m, 0.4, 0.3, 0.12, 0.5)
    # ---------- 11.4 - 15.0: she waits; the crow swells with pride
    pad(11.5, 3.4, CH["C"]["pad"], 0.34)
    bass(11.6, 36, 3.0, 0.5)
    for (t, d, m, v) in theme_at(12.3, [4, 5], transpose=5, vel=0.44):
        mb(t, m, v)
        vb(t, m, 1.4, v * 0.5, 0.2)
    # a little upward swell on "orgulloso"
    for k, m in enumerate([60, 64, 67, 72]):
        pl(14.15 + k * 0.12, m, 0.24, 0.34 + k * 0.03, 0.1, 0.7)
    # ---------- 15.0 - 19.2: "dicen que tu canto..." - the trap closes, sweetly
    pad(15.1, 2.1, CH["Dm"]["pad"], 0.33)
    pad(17.2, 2.1, CH["Gm"]["pad"], 0.35)
    bass(15.15, 38, 2.0, 0.47); bass(17.25, 43, 2.0, 0.47)
    for k, m in enumerate([74, 77, 81, 77, 74, 70, 74, 77]):
        mb(15.2 + k * 0.5, m, 0.4)
    for k in range(10):
        pl(15.3 + k * 0.38, [62, 65, 69, 74][k % 4], 0.28, 0.3, (-1) ** k * 0.2, 0.55)
    # ---------- 19.2 - 22.4: the anticipation and the song. comic, wide
    pad(19.2, 1.6, CH["Gm"]["pad"], 0.34)
    pad(20.8, 1.7, CH["C"]["pad"], 0.38)
    bass(19.25, 43, 1.3, 0.5); bass(20.85, 36, 1.4, 0.52)
    for k, m in enumerate([55, 58, 62, 55, 58, 62, 64, 67]):
        pl(19.3 + k * 0.2, m, 0.16, 0.3 + k * 0.02, 0.15, 0.65)
    # the crow's "song": a bright, silly trumpet figure in the clear
    b.add(I.brass(F(72), 0.28, 0.5, r, "stab", scoop=4), 20.45, 0.75, 0.15)
    b.add(I.brass(F(76), 0.22, 0.5, r, "stab", scoop=4), 20.95, 0.75, 0.15)
    b.add(I.brass(F(79), 0.5, 0.55, r, "stab", scoop=6), 21.4, 0.78, 0.15)
    # ---------- 22.4 - 25.4: the cheese falls, the fox leaps. tension, then the catch
    pad(22.45, 1.2, CH["Am"]["pad"], 0.3)
    bass(22.5, 45, 1.0, 0.42)
    # the drop: a run down while it falls
    for k, m in enumerate([67, 64, 62, 60, 58, 55]):
        pl(22.5 + k * 0.13, m, 0.2, 0.34, 0.2, 0.6)
    # the jump: a quick rise, then the catch
    for k, m in enumerate([53, 56, 58, 60, 62, 65, 69]):
        pl(23.0 + k * 0.06, m, 0.18, 0.36 + k * 0.02, 0.22, 0.72)
    pad(23.65, 1.75, CH["F"]["pad"], 0.36)
    bass(23.7, 41, 1.5, 0.5)
    # ---------- 25.4 - 30.6: the gloat. jaunty F, chin up
    pad(25.5, 2.6, CH["F"]["pad"], 0.32)
    for k, m in enumerate([41, 53, 57, 41, 53, 57, 43, 55, 58, 41, 53, 57]):
        pl(25.6 + k * 0.28, m, 0.34 if k % 3 else 0.5, 0.42 if k % 3 == 0 else 0.3, 0.05, 0.55)
    bass(25.55, 41, 0.8, 0.5); bass(26.55, 43, 0.8, 0.45); bass(27.55, 41, 0.9, 0.48)
    for k, m in enumerate([69, 72, 74, 77]):
        mb(27.9 + k * 0.12, m, 0.38)
    brush(25.7, 0.22); brush(26.2, 0.2); brush(26.7, 0.22)
    # ---------- 30.6 - 32.4: the crow alone. sparse, low
    pad(30.6, 2.0, CH["Am"]["pad"], 0.28)
    bass(30.65, 45, 1.8, 0.36)
    for k, m in enumerate([57, 60, 64]):
        vb(30.9 + k * 0.7, m, 1.6, 0.28, -0.2)
    # ---------- 32.4 - 38.13: the moral. warm, simple, cadence
    pad(32.4, 3.0, CH["Bb"]["pad"], 0.34)
    pad(35.3, 2.0, CH["C"]["pad"], 0.32)
    pad(37.2, 0.9, CH["F"]["pad"], 0.36)
    for (t, d, m, v) in theme_at(32.6, [0, 1, 2], vel=0.4):
        mb(t, m, v, 0.15)
        vb(t, m, 1.5, v * 0.5, -0.15)
    bass(32.45, 46, 2.6, 0.42); bass(35.35, 36, 2.0, 0.4); bass(37.25, 41, 0.8, 0.48)
    tri(32.5, 0.22); tri(37.3, 0.2)
    for m in CH["F"]["pad"]:
        b.add(I.vibes(F(m + 12), 0.28, r, dur=1.4, damp=1.2, trem_depth=0.1), 37.3, 0.65, 0.0)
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


def breath(r, dur=0.5, f=520):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), f * 0.6, f * 2.2, 1)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.7
    return fades(nz * env, 0.03, 0.1)


def caw(r, f0=560, dur=0.34):
    """a crow's caw: a buzzy saw through a throat formant, two pulses"""
    t = tt(dur)
    f = f0 * (1 + 0.18 * np.exp(-t / 0.05)) * (1 + 0.03 * np.sin(2 * np.pi * 23 * t))
    ph = phase(f)
    saw = np.zeros(len(t))
    for k in range(1, 14):
        saw += np.sin(k * ph) / k
    saw = bp(saw, 700, 2600, 1)
    env = np.clip(t / 0.012, 0, 1) * np.exp(-t / 0.12)
    pul = 1 + 0.55 * np.exp(-((t - 0.16) / 0.035) ** 2)
    return fades(saw * env * pul * 0.5, 0.004, 0.05)


def crunch(r, dur=0.12):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), 900, 4200, 1)
    return fades(nz * np.exp(-t / 0.035) * 0.5, 0.002, 0.02)


def fluff(r, dur=0.5):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), 1500, 6500, 1)
    env = np.clip(t / 0.08, 0, 1) * np.exp(-t / (dur * 0.5))
    return fades(nz * env * 0.32, 0.01, 0.08)


def sfx(voice_ref):
    r = rng(4242)
    s = np.zeros((2, N))

    def add(x, t, gain=1.0, p=0.0):
        place(s, pan(x, p) if np.ndim(x) == 1 else x, t, gain)

    # wind bed through the vineyard (very low)
    add(G.breeze(DUR, r, level=0.55, gust=0.3, bright=800), 0.0, 0.5, 0.0)
    add(G.bird_chirps(6.0, r, density=0.3), 0.4, 0.4, -0.55)
    add(G.bird_chirps(4.5, r, density=0.35), 33.2, 0.32, 0.5)
    # the fox walks in: 0.5 .. 3.4
    for i in range(7):
        t = 0.5 + i * 0.42
        add(G.stroll_step(r, scuff=0.6), t, 0.8, 0.1)
        add(rustle(r, 0.18), t + 0.02, 0.1, 0.2)
    # she stops and looks up
    add(rustle(r, 0.3), 3.62, 0.16, 0.15)
    # the crow's feathers when the chest swells ("orgulloso")
    add(fluff(r, 0.6), 12.55, 0.4, -0.35)
    add(fluff(r, 0.4), 13.5, 0.22, -0.3)
    # anticipation: paw back in the dirt
    add(rustle(r, 0.42), 19.5, 0.2, 0.15)
    # the song: two caws (the beak opens on 20.1)
    add(caw(r, 560, 0.36), 20.25, 0.55, -0.3)
    add(caw(r, 505, 0.5), 21.05, 0.6, -0.3)
    # the cheese leaves the beak and falls; the fox jumps under it
    add(whoosh(r, 0.5, 900, 2600, down=True), 21.98, 0.32, -0.1)
    add(whoosh(r, 0.34, 420, 1800), 22.12, 0.4, 0.25)
    # the catch: a small clack, then the landing
    add(G.clink(r, f0=980, dur=0.14, bright=0.7), 23.3, 0.4, 0.2)
    add(thump(r, 0.9), 24.35, 0.55, 0.05)
    add(rustle(r, 0.3), 24.37, 0.2, 0.1)
    # eating it, unhurried: 26.8 .. 27.6
    for i in range(3):
        add(crunch(r), 26.85 + i * 0.3, 0.3, 0.1)
    # footsteps out (chin up): 27.6 .. 30.4
    for i in range(8):
        t = 27.6 + i * 0.38
        add(G.stroll_step(r, scuff=0.35), t, 0.68 - i * 0.03, 0.3)
        add(rustle(r, 0.14), t + 0.02, 0.07, 0.35)
    # the crow is left alone: one dry wing shift
    add(fluff(r, 0.55), 30.15, 0.3, -0.3)
    # moral: a soft chime, and a last breath of wind
    add(I.triangle(0.3, r, dur=1.6), 31.5, 0.4, 0.0)
    add(G.breeze(2.2, r, level=0.35, gust=0.5), 35.4, 0.38, 0.2)
    return s


# ------------------------------------------------------------------ mix
CUES = [(0.0, 1.68), (1.72, 3.94), (4.56, 6.0), (6.04, 7.16), (7.96, 9.72), (9.98, 11.3), (12.3, 14.18), (14.22, 14.96),
        (15.74, 17.9), (19.14, 21.2), (21.82, 23.12), (23.5, 25.24), (26.08, 27.4), (27.46, 30.0),
        (31.5, 32.4), (33.28, 34.3), (34.34, 35.2), (35.6, 37.5)]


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
        fh.write("# La zorra y el cuervo - soundtrack\n\n")
        fh.write("Original score and SFX synthesized in numpy by `build.py` (engine modules `dsp.py`, `instruments.py`, `sfx_gen.py`).\n")
        fh.write("Voice: `narration.mp3` (ElevenLabs, Ezequiel, 38.127 s), gain only.\n\n")
        fh.write(f"- master: 48 kHz stereo 24-bit, {N} samples = {N/SR:.6f} s\n")
        fh.write(f"- integrated {integrated(y):.2f} LUFS, true peak {true_peak(y):.2f} dBTP\n")
        fh.write(f"- voice {vI + G:.1f} LUFS, music {integrated(m) + G:.1f} LUFS (12 LU under the voice, -5.5 dB ducked while she speaks), sfx {integrated(s) + G:.1f} LUFS\n\n")
        fh.write("## Cues (picture constants from story.ts)\n\n")
        rows = [
            (0.5, "footsteps in x7 (grass)"), (12.55, "feathers fluff (the chest swells)"), (19.5, "paw back in the dirt"),
            (20.25, "caw 1"), (21.05, "caw 2"), (21.98, "the cheese falls (whoosh down)"), (22.12, "the fox jumps (whoosh up)"),
            (23.3, "the catch: clack"), (24.35, "landing thump"), (26.85, "eating it x3"), (27.6, "footsteps out x8"),
            (30.15, "the crow shifts a wing"), (31.5, "moral chime"),
        ]
        for t, d in rows:
            fh.write(f"| {t:6.2f} s | frame {t*30:6.1f} | {d} |\n")
        fh.write("\n## Music\n\n3/4 at 100 bpm in F major: pad bed, pizzicato arpeggios, music-box theme, vibes; sections follow the narration "
                 "(intro 0-3.6, the look up 3.6-7.1, flattery 7.1-11.4, the pride 11.4-15.0, the trap 15.0-19.2, the song 19.2-22.4, "
                 "the drop and the catch 22.4-25.4, the gloat 25.4-30.6, the crow alone 30.6-32.4, moral 32.4-38.13).\n")
    log(f"done in {time.time() - t0:.1f} s")


if __name__ == "__main__":
    main()
