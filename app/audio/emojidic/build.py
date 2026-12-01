# "Diccionario rápido: qué significa cada emoji" - score, SFX and narration mix.
# Picture constants mirror src/videos/emojidic/story.ts; change them together.
# Output: app/public/emojidic/audio/master.wav, exactly N = round(26.006349 * 48k) samples / 48 kHz /
# stereo / 24-bit, -15 LUFS, TP <= -2 dBTP.
#
# The piece (8 written bars, 120 bpm, C major): an enumerating walk up the scale - I ii iii IV | V vi ii7 V7 -
# with an 8th-note pluck arpeggio, a pick-up bass, shaker and a question-answer music-box hook. Bars 9-13
# are a written continuation (IV V iii vi ii7 V7), not a copy of bars 1-8.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from score_engine import build  # noqa: E402

CFG = dict(
    project="emojidic",
    frames=780,
    dur=26.006349,
    cuts=[0, 129, 224, 330, 438, 542, 618, 721],  # 5 frames before Lágrimas/Fuego/Cien/Corazones/Ojos/Brillos/Cuál
    style="dic",
    seed=20261203,
    prog=["C", "Dm", "Em", "F", "G", "Am", "Dm7", "G7"],
    prog2=["F", "G", "Em", "Am", "Dm7", "G7"],
    # (bar, beat, beats, midi) - bouncy, syncopated, ends each 4-bar phrase on a question
    mel=[
        (0, 0, 0.5, 76), (0, 0.5, 0.5, 79), (0, 1.5, 0.5, 81), (0, 2, 0.5, 79), (0, 3, 0.5, 76), (0, 3.5, 0.5, 72),
        (1, 0, 0.5, 74), (1, 0.5, 0.5, 77), (1, 1, 0.5, 81), (1, 2, 1, 77), (1, 3.5, 0.5, 74),
        (2, 0, 0.5, 76), (2, 0.5, 0.5, 79), (2, 1.5, 0.5, 83), (2, 2, 0.5, 79), (2, 3, 0.5, 76),
        (3, 0, 1, 81), (3, 1, 0.5, 79), (3, 1.5, 0.5, 77), (3, 2, 1, 76), (3, 3, 0.5, 74),
        (4, 0, 0.5, 79), (4, 0.5, 0.5, 83), (4, 1, 1, 86), (4, 2.5, 0.5, 83), (4, 3.5, 0.5, 79),
        (5, 0, 0.5, 81), (5, 0.5, 0.5, 84), (5, 1, 0.5, 81), (5, 1.5, 0.5, 76), (5, 2.5, 1, 72),
        (6, 0, 0.5, 74), (6, 0.5, 0.5, 77), (6, 1, 0.5, 81), (6, 2, 0.5, 84), (6, 3, 0.5, 81),
        (7, 0, 0.5, 79), (7, 1, 0.5, 77), (7, 1.5, 0.5, 74), (7, 2, 1, 71), (7, 3.5, 0.5, 74),
    ],
    # bars 9-13: same instrument, new contour, opened up an octave down with a glock on top
    mel2=[
        (0, 0, 0.5, 72), (0, 0.5, 0.5, 76), (0, 1, 0.5, 79), (0, 2, 1, 84), (0, 3, 1, 79),
        (1, 0, 0.5, 77), (1, 0.5, 0.5, 81), (1, 1, 0.5, 84), (1, 2, 1, 81), (1, 3, 0.5, 77),
        (2, 0, 0.5, 76), (2, 0.5, 0.5, 79), (2, 1, 0.5, 83), (2, 2, 0.75, 86), (2, 3, 0.75, 83),
        (3, 0, 1, 84), (3, 1, 0.5, 81), (3, 1.5, 0.5, 79), (3, 2, 1, 77), (3, 3, 0.5, 76),
        (4, 0, 0.5, 79), (4, 0.5, 0.5, 83), (4, 1, 1, 86), (4, 2, 0.5, 83), (4, 2.5, 0.5, 79), (4, 3, 1, 74),
        (5, 0, 1, 81), (5, 1, 1, 84), (5, 2, 1, 81), (5, 3, 1, 76),
    ],
)

if __name__ == "__main__":
    build(CFG)
