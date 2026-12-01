# "Emojis de amor según lo que sientes" - score, SFX and narration mix.
# Picture constants mirror src/videos/emojiarm/story.ts; change them together.
# Output: app/public/emojiarm/audio/master.wav, N = round(22.848435 * 48k) samples / 48 kHz / stereo /
# 24-bit, -15 LUFS, TP <= -2 dBTP.
#
# The piece (8 written bars, 120 bpm, C major): warm and additive, so the sound climbs with the intensity
# meter - I IV vi7 V | iii ii7 IV6 Iadd9 (C F Am7 G Em Dm7 F/A Cadd9). Bars 1-2 bass + vibes only, the
# arpeggio enters on bar 3, brush on bar 2, kick on bar 5, shaker and glock on the last two. Bars 9-12 are a
# written continuation (IV V iii vi ii7 V) that keeps the top of the build.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from score_engine import build  # noqa: E402

CFG = dict(
    project="emojiarm",
    frames=685,
    dur=22.848435,
    cuts=[0, 71, 156, 237, 324, 413, 500, 621],  # 5 frames before Dos/El/Tres/Corazones/Corazón/Corazón/Cuál
    style="arm",
    seed=20261206,
    prog=["C", "F", "Am7", "G", "Em", "Dm7", "F/A", "Cadd9"],
    prog2=["F", "G", "Em", "Am", "Dm7", "G"],
    # (bar, beat, beats, midi) - an ascending sequence, one step per bar, peaking on bar 7
    mel=[
        (0, 0, 1, 72), (0, 1, 1, 76), (0, 2, 1, 79), (0, 3, 1, 76),
        (1, 0, 1, 77), (1, 1, 1, 81), (1, 2, 1, 84), (1, 3, 1, 81),
        (2, 0, 1, 76), (2, 1, 1, 79), (2, 2, 1, 84), (2, 3, 1, 88),
        (3, 0, 1, 83), (3, 1, 1, 79), (3, 2, 1, 74), (3, 3, 1, 79),
        (4, 0, 1, 76), (4, 1, 1, 79), (4, 2, 1, 83), (4, 3, 1, 86),
        (5, 0, 1, 77), (5, 1, 1, 81), (5, 2, 1, 84), (5, 3, 1, 86),
        (6, 0, 1.5, 86), (6, 1.5, 1.5, 84), (6, 3, 1, 81),
        (7, 0, 2, 79), (7, 2, 1, 76), (7, 3, 1, 72),
    ],
    # bars 9-12: the same rise held at the top of the register
    mel2=[
        (0, 0, 0.5, 84), (0, 0.5, 0.5, 88), (0, 1, 2, 91), (0, 3, 1, 88),
        (1, 0, 1, 86), (1, 1, 1, 84), (1, 2, 2, 81),
        (2, 0, 1, 84), (2, 1, 1, 88), (2, 2, 1, 91), (2, 3, 1, 88),
        (3, 0, 2, 86), (3, 2, 1, 83), (3, 3, 1, 79),
        (4, 0, 1, 83), (4, 1, 1, 86), (4, 2, 1, 88), (4, 3, 1, 91),
        (5, 0, 2, 88), (5, 2, 1, 84), (5, 3, 1, 81),
    ],
)

if __name__ == "__main__":
    build(CFG)
