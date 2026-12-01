# "La rosa roja en WhatsApp" - score, SFX and narration mix.
# Picture constants mirror src/videos/emojirona/story.ts; change them together.
# Output: app/public/emojirona/audio/master.wav, N = round(18.901043 * 48k) samples / 48 kHz / stereo /
# 24-bit, -15 LUFS, TP <= -2 dBTP.
#
# The piece (8 written bars, 120 bpm, C major): a descending bass line under a lyrical tune -
# I V6 vi iii6 | IV I6 ii V (C G/B Am Em/G F C/E Dm G) - with a 3+3+2 lilt in the arpeggio, glock doubling
# the melody and no kick. Bars 9-10 are a written continuation (IV V iii vi ii V).
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from score_engine import build  # noqa: E402

CFG = dict(
    project="emojirona",
    frames=567,
    dur=18.901043,
    cuts=[0, 57, 163, 257, 326, 405, 514],  # 5 frames before De/De/En/De/Después/¿Y
    style="rosa",
    seed=20261205,
    prog=["C", "G/B", "Am", "Em/G", "F", "C/E", "Dm", "G"],
    prog2=["F", "G", "Em", "Am", "Dm", "G"],
    # (bar, beat, beats, midi) - stepwise and singing, phrases of 3+3+2
    mel=[
        (0, 0, 1, 76), (0, 1, 1, 74), (0, 2, 1, 72), (0, 3, 1, 74),
        (1, 0, 1.5, 71), (1, 1.5, 1.5, 74), (1, 3, 1, 79),
        (2, 0, 1, 81), (2, 1, 1, 79), (2, 2, 1, 76), (2, 3, 1, 72),
        (3, 0, 2, 76), (3, 2, 1, 79), (3, 3, 1, 76),
        (4, 0, 1, 77), (4, 1, 1, 76), (4, 2, 1, 74), (4, 3, 1, 72),
        (5, 0, 1.5, 76), (5, 1.5, 1.5, 79), (5, 3, 1, 84),
        (6, 0, 1, 81), (6, 1, 1, 79), (6, 2, 1, 77), (6, 3, 1, 74),
        (7, 0, 1, 74), (7, 1, 1, 71), (7, 2, 2, 74),
    ],
    # bars 9-10: the tune answers itself higher, then settles
    mel2=[
        (0, 0, 1, 79), (0, 1, 1, 76), (0, 2, 1, 72), (0, 3, 1, 76),
        (1, 0, 1, 79), (1, 1, 1, 83), (1, 2, 2, 86),
        (2, 0, 1, 84), (2, 1, 1, 81), (2, 2, 1, 79), (2, 3, 1, 76),
        (3, 0, 2, 79), (3, 2, 2, 76),
        (4, 0, 1, 81), (4, 1, 1, 84), (4, 2, 1, 81), (4, 3, 1, 77),
        (5, 0, 1.5, 79), (5, 1.5, 1.5, 76), (5, 3, 1, 74),
    ],
)

if __name__ == "__main__":
    build(CFG)
