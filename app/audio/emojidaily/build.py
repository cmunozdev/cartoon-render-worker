# "La calavera no es una amenaza" - score, SFX and narration mix (daily piece, 2026-12-01).
# Picture constants mirror src/videos/emojidaily/samples/hoy.json; change them together.
# Output: app/public/emojidaily/audio/master.wav, N = round(21.362358 * 48k) samples / 48 kHz / stereo /
# 24-bit, -15 LUFS, TP <= -2 dBTP.
#
# The piece (8 written bars, 120 bpm, C major): dry and ticking, like a clock in a quiet room -
# Cadd9 Am7 Dm7 G7 | Em Am7 F G7 - two bass notes per bar, a pluck on 2 and 4, quiet brush ticks and a
# two-note music-box cell. Bars 9-11 are a written continuation (F G7 Cadd9) that opens the register
# for the "flor marchita" card.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from score_engine import build  # noqa: E402

CFG = dict(
    project="emojidaily",
    frames=641,
    dur=21.362358,
    # 5 frames before Emojipedia / La / Ojo / Y en / ¿Tú
    cuts=[112, 270, 425, 534, 611],
    style="daily",
    seed=20261201,
    prog=["Cadd9", "Am7", "Dm7", "G7", "Em", "Am7", "F", "G7"],
    prog2=["F", "G7", "Cadd9"],
    # (bar, beat, beats, midi) - two-note cells, each phrase answering the one before
    mel=[
        (0, 0, 1, 72), (0, 1, 1, 76), (0, 2, 2, 79),
        (1, 0, 1, 76), (1, 1.5, 1.5, 72), (1, 3, 1, 69),
        (2, 0, 1, 74), (2, 1, 1, 77), (2, 2, 2, 74),
        (3, 0, 1, 71), (3, 2, 1, 74), (3, 3, 1, 71),
        (4, 0, 2, 76), (4, 2, 1, 71), (4, 3, 1, 67),
        (5, 0, 1, 72), (5, 1, 1, 76), (5, 2, 2, 81),
        (6, 0, 1.5, 77), (6, 2, 1, 72), (6, 3, 1, 69),
        (7, 0, 1, 71), (7, 1, 1, 74), (7, 2, 2, 79),
    ],
    # bars 9-11: an octave up, longer notes, so the closing question lands open
    mel2=[
        (0, 0, 1, 84), (0, 1, 1, 79), (0, 2, 1, 76), (0, 3, 1, 79),
        (1, 0, 1.5, 81), (1, 2, 1, 77), (1, 3, 1, 74),
        (2, 0, 2, 79), (2, 2, 2, 84),
    ],
)

if __name__ == "__main__":
    build(CFG)
