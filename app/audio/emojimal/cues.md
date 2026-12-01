# EmojiMalShort - soundtrack cue sheet

All sound original: numpy/scipy synthesis (`templates/audio`: dsp, instruments, sfx_gen). Voice = Orozco narration.mp3 (19.736961 s), gain only. Mix chain = `templates/audio/mix.py` (duck keyed from word times, 4x look-ahead limiter, -15 LUFS / -1.2 dBTP).

- master: **-15.00 LUFS**, TP **-2.75 dBTP**, LRA 1.7 LU, 947374 samples = **19.736958 s** / 48 kHz / stereo / 24-bit
- stems at mix gain: voice -15.20 LUFS, music -25.13 LUFS (-9.93 LU vs voice), SFX -23.50 LUFS (-8.30 LU vs voice)
- music ducked -4.0 dB while the narrator speaks (keyed from word times)
- sample clipping: 0 samples over full scale

## SFX events (peak dBFS at mix gain)

| time s | frame | card | sound | peak dBFS |
|---|---|---|---|---|
| 2.400 | 72.0 | upside | whoosh + pop | -10.98 |
| 4.900 | 147.0 | skull | whoosh + pop | -10.19 |
| 7.800 | 234.0 | nails | whoosh + pop | -11.54 |
| 10.700 | 321.0 | pray | whoosh + pop | -9.93 |
| 13.567 | 407.0 | clown | whoosh + pop | -9.48 |
| 16.267 | 488.0 | melt | whoosh + pop | -9.56 |
| 18.567 | 557.0 | close | whoosh + pop | -6.20 |
| 18.633 | 559.0 | close shake | low thump | -6.20 |
| 18.587 | 557.6 | close | music-box sparkle | -6.20 |

## Voice over bed (momentary, spoken windows only)

| card | from s | to s | voiced s | p10 voice-bed dB | median voice-bed dB |
|---|---|---|---|---|---|
| hook | 0.00 | 2.40 | 1.4 | 4.3 | 10.2 |
| upside | 2.40 | 4.90 | 1.5 | 4.8 | 9.4 |
| skull | 4.90 | 7.80 | 1.6 | 8.1 | 11.0 |
| nails | 7.80 | 10.70 | 1.5 | 1.9 | 7.3 |
| pray | 10.70 | 13.57 | 1.6 | 6.0 | 10.5 |
| clown | 13.57 | 16.27 | 1.6 | 3.7 | 10.4 |
| melt | 16.27 | 18.57 | 1.3 | 2.3 | 9.3 |
| close | 18.57 | 19.73 | 0.4 | -0.4 | 6.1 |

## Music map (C major, 120 bpm, 8 x 2 s A section + 2-bar coda F - C)

| time s | cue |
|---|---|
| 0.00 | bar 1: C |
| 0.00 | melody 79 |
| 0.50 | melody 81 |
| 0.75 | melody 79 |
| 1.00 | melody 76 |
| 1.50 | melody 74 |
| 2.00 | bar 2: G/B |
| 2.00 | melody 74 |
| 2.75 | melody 71 |
| 3.00 | melody 74 |
| 3.50 | melody 79 |
| 4.00 | bar 3: Am |
| 4.00 | melody 81 |
| 4.50 | melody 84 |
| 5.00 | melody 81 |
| 5.75 | melody 79 |
| 6.00 | bar 4: F |
| 6.00 | melody 77 |
| 6.50 | melody 76 |
| 7.00 | melody 72 |
| 8.00 | bar 5: C/E |
| 8.00 | melody 76 |
| 8.25 | melody 79 |
| 8.50 | melody 84 |
| 8.75 | melody 83 |
| 9.50 | melody 79 |
| 10.00 | bar 6: Dm |
| 10.00 | melody 81 |
| 10.50 | melody 79 |
| 11.00 | melody 77 |
| 11.50 | melody 74 |
| 12.00 | bar 7: F |
| 12.00 | melody 72 |
| 12.50 | melody 77 |
| 13.00 | melody 81 |
| 13.50 | melody 79 |
| 14.00 | bar 8: G |
| 14.00 | melody 74 |
| 15.00 | melody 71 |
| 15.50 | melody 67 |
| 16.00 | bar 9: F (coda) |
| 16.00 | melody 77 |
| 16.50 | melody 81 |
| 17.00 | melody 84 |
| 18.00 | bar 10: C (coda) |
| 18.00 | coda arpeggio C6 G5 E5 C5 |
| 18.00 | melody 84 |
