# "El corazón negro" - score, SFX and narration mix.
# Picture constants mirror src/videos/emojinegro/story.ts; change them together.
# Output: app/public/emojinegro/audio/master.wav, N = round(20.433560 * 48k) samples / 48 kHz / stereo /
# 24-bit, -15 LUFS, TP <= -2 dBTP.
#
# The piece (8 written bars, 120 bpm, C major): low and circular - vi iii IV I6 | ii vi6 V Imaj7 - one bass
# note per bar, quarter-note plucks, no shaker, a long vibes bed and a sparse descending music box.
# Bars 9-11 are a written continuation (IV V vi iii ii V) that lifts the register for the "amor" card.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from score_engine import build  # noqa: E402

CFG = dict(
    project="emojinegro",
    frames=613,
    dur=20.433560,
    cuts=[0, 101, 203, 278, 364, 477, 558],  # 5 frames before En/Con/En/El/El/¿Y
    style="negro",
    seed=20261204,
    prog=["Am", "Em", "F", "C/E", "Dm", "Am/C", "G", "Cmaj7"],
    prog2=["F", "G", "Am", "Em", "Dm", "G"],
    # (bar, beat, beats, midi) - long notes, a falling contour, a lot of air between phrases
    mel=[
        (0, 0, 1.5, 72), (0, 2, 1, 69), (0, 3, 1, 67),
        (1, 0, 2, 64), (1, 2, 1, 67), (1, 3, 1, 71),
        (2, 0, 1.5, 72), (2, 2, 2, 69),
        (3, 0, 1, 67), (3, 1.5, 1.5, 64), (3, 3, 1, 60),
        (4, 0, 1.5, 74), (4, 2, 1, 72), (4, 3, 1, 69),
        (5, 0, 2, 72), (5, 2, 1, 69), (5, 3, 1, 64),
        (6, 0, 1, 67), (6, 1, 1, 71), (6, 2, 2, 74),
        (7, 0, 1.5, 71), (7, 2, 1, 67), (7, 3, 1, 64),
    ],
    # bars 9-11: an octave of lift and a warmer vibes shadow, so the "amor" reading opens up
    mel2=[
        (0, 0, 1, 76), (0, 1, 1, 72), (0, 2, 1, 69), (0, 3, 1, 72),
        (1, 0, 1.5, 76), (1, 2, 1, 79), (1, 3, 1, 76),
        (2, 0, 1, 77), (2, 1, 1, 72), (2, 2, 2, 69),
        (3, 0, 1, 72), (3, 1, 1, 76), (3, 2, 1, 79), (3, 3, 1, 76),
        (4, 0, 1.5, 74), (4, 2, 1, 72), (4, 3, 1, 69),
        (5, 0, 1, 72), (5, 1, 1, 69), (5, 2, 2, 72),
    ],
)

if __name__ == "__main__":
    build(CFG)
