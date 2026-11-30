# "La zorra y las uvas" - original score + synthesized SFX + narration mix.
# Uses the cartoon engine's numpy synth modules (templates/audio: dsp, instruments, sfx_gen).
# Picture constants mirror src/videos/fabula/story.ts (leaps, landings, gaze) - change them together.
# Output: app/public/fabula/audio/master.wav, exactly 37.941 s / 48 kHz / stereo / 24-bit.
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
OUT = "D:/Nichos/Video/tools/cartoon-shorts/app/public/fabula/audio/master.wav"
NARR = "D:/Nichos/Video/_stickman/piloto-la-zorra-y-las-uvas/audio/narration-ezequiel.mp3"
DUR = 37.941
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
# one chord per 3.2 s (2 bars of 3/4 at 100 bpm); the last bar lands on F
PROG = ["F", "Dm", "Bb", "C", "F", "Dm", "Gm", "C", "F", "Dm", "Bb", "F"]

# the fable theme (bar, beat, length in beats, midi) in F major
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


def theme_at(t0, bars, transpose=0, vel=0.5, instr="musicbox"):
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
        self.duck_enabled = False

    def add(self, x, t, gain=1.0, p=0.0):
        if x is None:
            return
        place(self.m, pan(x, p) if np.ndim(x) == 1 else x, t, gain)


def music():
    r = rng(707)
    b = Bus()
    q = BAR / 3  # one beat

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

    # ---------- 0 - 6.3: the vineyard, morning light. warm pad, arpeggio, the theme on a music box
    pad(0.0, 3.3, CH["F"]["pad"], 0.3)
    pad(3.2, 3.2, CH["Dm"]["pad"], 0.3)
    bass(0.2, 41, 2.6, 0.45)
    bass(3.4, 38, 2.4, 0.42)
    for k, m in enumerate([53, 57, 60, 65, 60, 57, 53, 57, 60, 65, 69, 65]):
        pl(0.35 + k * 0.48, m, 0.5, 0.34, -0.15, 0.45)
    for (t, d, m, v) in theme_at(1.15, [0, 1, 2], vel=0.4):
        mb(t, m, v * 0.9)
    tri(4.7, 0.22)
    # ---------- 6.3 - 13.1: she sees them, crouches, first leap
    pad(6.35, 3.2, CH["Bb"]["pad"], 0.3)
    pad(9.55, 3.6, CH["C"]["pad"], 0.32)
    for k, m in enumerate([46, 50, 53, 58, 53, 50, 46, 50, 53, 58, 60, 58]):
        pl(6.45 + k * 0.5, m, 0.35, 0.4, 0.1, 0.55)
    bass(6.5, 46, 2.4, 0.5)
    bass(9.6, 36, 2.6, 0.5)
    for (t, d, m, v) in theme_at(7.0, [2, 3, 4], transpose=0, vel=0.5):
        mb(t, m, v)
        vb(t, m, 1.2, v * 0.6)
    brush(7.0); brush(8.9)
    # a rising pizzicato under the jump (the whoosh is in the SFX)
    for k, m in enumerate([53, 56, 58, 60, 62, 65]):
        pl(7.9 + k * 0.11, m, 0.22, 0.4, 0.2, 0.7)
    # ---------- 13.1 - 18.4: again, harder, again
    pad(13.15, 2.6, CH["F"]["pad"], 0.34)
    pad(15.7, 2.7, CH["Dm"]["pad"], 0.36)
    for k in range(16):
        t = 13.25 + k * 0.32
        pl(t, [53, 57, 60, 65, 60, 57][k % 6], 0.28, 0.36 + 0.02 * (k // 6), (-1) ** k * 0.25, 0.6)
    bass(13.2, 41, 2.2, 0.5)
    bass(15.75, 38, 2.2, 0.52)
    for (t, d, m, v) in theme_at(14.0, [4, 5], vel=0.46):
        mb(t, m, v)
    for k, m in enumerate([60, 62, 65, 67, 69]):
        pl(17.85 + k * 0.1, m, 0.2, 0.32 + k * 0.02, 0.2, 0.7)
    brush(14.4, 0.2); brush(16.6, 0.24); brush(17.9, 0.2)
    # ---------- 18.4 - 21.5: on the ground, panting. sparse and low
    pad(18.45, 3.2, CH["Am"]["pad"], 0.3)
    bass(18.6, 45, 2.6, 0.38)
    for k, m in enumerate([57, 60, 64]):
        vb(19.0 + k * 0.85, m, 1.6, 0.3, -0.25)
    # ---------- 21.5 - 28.2: gets up, looks, the disdain. wry, dry
    pad(21.55, 3.2, CH["Gm"]["pad"], 0.26)
    pad(24.75, 3.4, CH["C"]["pad"], 0.28)
    bass(21.6, 43, 1.0, 0.45); bass(22.4, 43, 1.0, 0.4)
    for k, m in enumerate([62, 65, 67, 62, 65, 67, 70, 67]):
        pl(21.8 + k * 0.75, m, 0.4, 0.4, 0.15, 0.5)
    for (t, d, m, v) in theme_at(24.9, [0, 1], transpose=-5, vel=0.4):
        mb(t, m, v, -0.2)
    # the "hmph": a dry low stab on the word
    b.add(I.brass(F(41), 0.22, 0.5, r, "stab", scoop=-25), 25.6, 0.7, -0.15)
    # ---------- 28.2 - 31.6: the exit, chin up. jaunty
    pad(28.25, 3.3, CH["F"]["pad"], 0.3)
    for k, m in enumerate([41, 53, 57, 41, 53, 57, 43, 55, 58, 41, 53, 57]):
        pl(28.35 + k * 0.28, m, 0.34 if k % 3 else 0.5, 0.42 if k % 3 == 0 else 0.3, 0.05, 0.55)
    bass(28.3, 41, 0.8, 0.5); bass(29.3, 43, 0.8, 0.45); bass(30.3, 41, 0.9, 0.48)
    brush(28.5, 0.24); brush(29.0, 0.2); brush(29.5, 0.24); brush(30.0, 0.2); brush(30.5, 0.24)
    for k, m in enumerate([69, 72, 74, 77]):
        mb(30.15 + k * 0.12, m, 0.4)
    # ---------- 31.6 - 37.94: the moral. warm, simple, cadence
    pad(31.65, 3.4, CH["Bb"]["pad"], 0.34)
    pad(34.9, 3.0, CH["C"]["pad"], 0.32)
    pad(36.35, 1.55, CH["F"]["pad"], 0.36)
    for (t, d, m, v) in theme_at(31.9, [0, 1, 2, 3], vel=0.42):
        mb(t, m, v, 0.15)
        vb(t, m, 1.5, v * 0.55, -0.15)
    bass(31.7, 46, 2.8, 0.42); bass(34.95, 36, 2.4, 0.4); bass(36.4, 41, 1.4, 0.5)
    tri(31.75, 0.24); tri(37.0, 0.2)
    # final ring
    for m in CH["F"]["pad"]:
        b.add(I.vibes(F(m + 12), 0.3, r, dur=2.2, damp=1.9, trem_depth=0.1), 36.45, 0.7, 0.0)
    return b.m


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
    y = nz * env * 0.5
    for k in range(4):
        y += modal(dur, [(r.uniform(900, 2200), 0.25, 0.05)], r) * np.exp(-((t - r.uniform(0.02, dur * 0.7)) / 0.02) ** 2) * 0.1
    return fades(y, 0.002, 0.05)


def whoosh_up(r, dur=0.34, f0=420, f1=1900):
    t = tt(dur)
    nz = colored(len(t), r, 0.8)
    sw = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.3
    band = bp(nz, f0, f1, 1) * sw
    air = hp(nz, 3000) * sw * 0.25
    return fades(band + air, 0.005, 0.09)


def breath(r, dur=0.5, f=520):
    t = tt(dur)
    nz = bp(r.standard_normal(len(t)), f * 0.6, f * 2.2, 1)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.7
    return fades(nz * env, 0.03, 0.1)


def sfx(voice_ref):
    r = rng(4242)
    s = np.zeros((2, N))

    def add(x, t, gain=1.0, p=0.0):
        place(s, pan(x, p) if np.ndim(x) == 1 else x, t, gain)

    # wind bed through the vineyard (very low)
    add(G.breeze(DUR, r, level=0.55, gust=0.3, bright=800), 0.0, 0.5, 0.0)
    # birds: opening and closing
    add(G.bird_chirps(7.0, r, density=0.35), 0.35, 0.5, -0.55)
    add(G.bird_chirps(5.0, r, density=0.4), 32.2, 0.4, 0.5)
    # footsteps in (fox walking to the pergola): 0.55 .. 3.0
    for i in range(7):
        t = 0.55 + i * 0.38
        add(G.stroll_step(r, scuff=0.6), t, 0.85, 0.1)
        add(rustle(r, 0.18), t + 0.02, 0.12, 0.2)
    # crouches (cloth + leaves) and leaps (whoosh up)
    for tc in (7.35, 13.6, 15.75, 17.3):
        add(rustle(r, 0.4), tc, 0.22, 0.15)
    for tj, amp in ((7.95, 1.0), (14.18, 0.85), (16.32, 0.7), (17.86, 0.6)):
        add(whoosh_up(r, 0.34, 420, 1800), tj, 0.4 * amp, 0.25)
    # paws brush the bunch: leaves + a light woody knock
    add(rustle(r, 0.55), 8.95, 0.5, 0.35)
    add(G.clink(r, f0=720, dur=0.18, bright=0.6), 9.02, 0.35, 0.3)
    # landings
    for tl, amp in ((9.45, 1.0), (15.38, 0.6), (17.40, 0.5), (18.82, 1.15)):
        add(thump(r, amp), tl, 0.62 if tl < 10 else 0.9, 0.05)
        add(rustle(r, 0.3), tl + 0.02, 0.25, 0.1)
    # panting under the parra: 19.0 -> 21.2
    tt0 = 19.0
    k = 0
    while tt0 < 21.25:
        add(breath(r, 0.32, 620 + 80 * (k % 2)), tt0, 0.2, 0.25)
        tt0 += 0.38 + 0.03 * (k % 3)
        k += 1
    # the disdain: a dry huff through the nose
    add(breath(r, 0.22, 900), 25.45, 0.42, 0.25)
    # footsteps out (chin up, a strut): 28.4 .. 31.4
    for i in range(8):
        t = 28.4 + i * 0.38
        add(G.stroll_step(r, scuff=0.35), t, 0.72 - i * 0.03, 0.3)
        add(rustle(r, 0.14), t + 0.02, 0.08, 0.35)
    # moral: a soft chime when the word lands, and a last leaf
    add(I.triangle(0.3, r, dur=1.6), 31.66, 0.4, 0.0)
    add(G.breeze(2.0, r, level=0.35, gust=0.5), 35.6, 0.4, 0.2)
    return s


# ------------------------------------------------------------------ mix
def main():
    t0 = time.time()
    v = load_voice()
    vI = integrated(st(v))
    log(f"voice {len(v)/SR:.3f} s, {vI:.2f} LUFS, TP {true_peak(st(v)):.2f}")

    m = music()
    s = sfx(vI)
    # speech spans from the captions (already -0.20 s to this mp3)
    cues = [(0.0, 1.22), (1.48, 2.8), (2.82, 3.86), (4.5, 5.84), (6.32, 8.26), (8.9, 9.3), (9.32, 11.42), (11.5, 12.62),
            (13.22, 14.62), (15.0, 15.76), (16.32, 17.8), (18.48, 19.56), (19.58, 20.96), (21.4, 23.08), (23.48, 24.52),
            (25.72, 26.86), (26.98, 27.72), (28.32, 29.3), (29.32, 30.44), (31.66, 32.3), (33.2, 34.84), (35.58, 36.42), (36.44, 37.38)]
    # duck the music -4.5 dB while she speaks (attack 80 ms, release 380 ms)
    ctrl = 1000
    nc = int(DUR * ctrl) + 2
    plan = np.zeros(nc)
    for a, b in cues:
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

    # levels: music 12 LU and sfx 15 LU under the voice, measured over each stem's own active span
    Lm, Ls = integrated(m), integrated(s)
    gm = dbg((vI - 12.0) - Lm)
    gs = dbg((vI - 15.5) - Ls)
    m, s = m * gm, s * gs
    log(f"music raw {Lm:.1f} -> {integrated(m):.1f} LUFS ({gm:+.1f} dB), sfx {Ls:.1f} -> {integrated(s):.1f} LUFS ({gs:+.1f} dB)")

    mix = st(v) + m + s
    # master: -15 LUFS, true peak <= -1.2 dBTP (scale down if needed)
    G = -15.0 - integrated(mix)
    y = mix * dbg(G)
    tp = true_peak(y)
    if tp > -1.2:
        y *= dbg(-1.2 - tp)
        log(f"peak safety: {-1.2 - tp:+.2f} dB")
    y = fades(y, 0.0, 0.06)
    # hard guarantee of the duration
    assert y.shape == (2, N), y.shape
    write_wav(OUT, y, bits=24)
    log(f"wrote {OUT}: {N} samples = {N/SR:.3f} s, {integrated(y):.2f} LUFS, TP {true_peak(y):.2f} dBTP")

    # stems + cue sheet
    for name, x in (("voice", st(v)), ("music", m), ("sfx", s)):
        write_wav(os.path.join(HERE, f"stem_{name}.wav"), x, bits=24)
    with open(os.path.join(HERE, "cues.md"), "w", encoding="utf-8") as fh:
        fh.write("# La zorra y las uvas - soundtrack\n\n")
        fh.write(f"Original score and SFX synthesized in numpy by `build.py` (engine modules `dsp.py`, `instruments.py`, `sfx_gen.py`).\n")
        fh.write(f"Voice: `narration-ezequiel.mp3` (ElevenLabs, 37.941 s), gain only.\n\n")
        fh.write(f"- master: 48 kHz stereo 24-bit, {N} samples = {N/SR:.6f} s\n")
        fh.write(f"- integrated {integrated(y):.2f} LUFS, true peak {true_peak(y):.2f} dBTP\n")
        fh.write(f"- voice {vI + G:.1f} LUFS, music {integrated(m) + G:.1f} LUFS (12 LU under the voice, -4.5 dB ducked while she speaks), sfx {integrated(s) + G:.1f} LUFS\n\n")
        fh.write("## Cues (picture constants from story.ts)\n\n")
        rows = [
            (0.55, "footsteps in x7 (grass)"), (7.35, "crouch rustle"), (7.95, "leap 1 whoosh"), (8.95, "paws brush the bunch: leaves + woody knock"),
            (9.45, "landing 1 thump"), (13.6, "crouch 2"), (14.18, "leap 2 whoosh"), (15.38, "landing 2"), (15.75, "crouch 3"),
            (16.32, "leap 3 whoosh"), (17.3, "crouch 4"), (17.4, "landing 3"), (17.86, "leap 4 whoosh"), (18.82, "collapse thump"),
            (19.0, "panting 19.0-21.25"), (25.45, "dry huff (disdain)"), (28.4, "footsteps out x8 (strut)"), (31.66, "moral chime"),
        ]
        for t, d in rows:
            fh.write(f"| {t:6.2f} s | frame {t*30:6.1f} | {d} |\n")
        fh.write("\n## Music\n\n3/4 at 100 bpm in F major: pad bed, pizzicato arpeggios, music-box theme, vibes; sections follow the narration beats "
                 "(intro 0-6.3, first try 6.3-13.1, harder tries 13.1-18.4, down 18.4-21.5, disdain 21.5-28.2, exit 28.2-31.6, moral 31.6-37.94).\n")
    log(f"done in {time.time() - t0:.1f} s")


if __name__ == "__main__":
    main()
