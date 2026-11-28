# Writes the soundtrack: sounds 10-22 and music.txt.
# 80s synthwave in A minor, Am - F - C - G, about 128 bpm (speed 14: each step is a 16th note).
# Each sound is 32 steps = 2 bars, one chord per bar. Pitch 33 = A4, 12 per octave.
# Waves: 0 triangle, 1 tilted saw, 2 saw, 3 square, 4 pulse, 6 noise.
# Effects: 0 none, 2 vibrato, 3 drop, 5 fade out.
import pathlib
G = pathlib.Path(__file__).resolve().parent.parent
SPEED = 14
REST = (24, 0, 0, 0)

def write(n, name, notes):
    assert len(notes) == 32, (name, len(notes))
    lines = [f"name {name}", f"speed {SPEED} loop 0 0", "# pitch wave volume effect"]
    lines += [" ".join(map(str, nt)) for nt in notes]
    for old in G.glob(f"sfx/{n:02d}-*.txt"): old.unlink()
    (G / f"sfx/{n:02d}-{name}.txt").write_text("\n".join(lines) + "\n")

# ---------- drums: kick on 1 and 3, snare on 2 and 4, off-beat hats ----------
KICK, KICK2 = (24, 0, 7, 3), (24, 0, 5, 3)
SNARE, HAT, HAT2 = (36, 6, 6, 5), (60, 6, 2, 5), (60, 6, 1, 5)
def drum_bar(fill=False):
    b = [REST] * 16
    b[0] = KICK; b[2] = HAT; b[4] = SNARE; b[6] = HAT
    b[8] = KICK; b[10] = HAT; b[11] = KICK2; b[12] = SNARE; b[14] = HAT; b[15] = HAT2
    if fill:   # snare roll into the next pattern
        b[12:16] = [(36, 6, 4, 5), (38, 6, 5, 5), (40, 6, 6, 5), (42, 6, 7, 5)]
    return b
write(10, "m-drums", drum_bar() + drum_bar())
write(11, "m-drums-fill", drum_bar() + drum_bar(fill=True))

# ---------- bass: saw, bouncing between the root and its octave every 16th ----------
AM, F, C, GG = 9, 5, 12, 7          # A2, F2, C3, G2
def bass_bar(root):
    return [(root, 2, 5, 0) if i % 2 == 0 else (root + 12, 2, 3, 0) for i in range(16)]
write(12, "m-bass-am-f", bass_bar(AM) + bass_bar(F))
write(13, "m-bass-c-g", bass_bar(C) + bass_bar(GG))

# ---------- arpeggio: quiet pulse running through the chord tones ----------
CHORD = {"am": [21, 24, 28, 33], "f": [17, 21, 24, 29], "c": [24, 28, 31, 36], "g": [19, 23, 26, 31]}
ORDER = [0, 1, 2, 3, 2, 1, 2, 3]
def arp_bar(ch):
    t = CHORD[ch]
    return [(t[ORDER[i % 8]] + 12, 4, 2, 0) for i in range(16)]
write(14, "m-arp-am-f", arp_bar("am") + arp_bar("f"))
write(15, "m-arp-c-g", arp_bar("c") + arp_bar("g"))

# ---------- lead: saw with vibrato on long notes; each note eases off on its last step ----------
def lead(bar):
    out = []
    for pitch, n in bar:
        if pitch is None:
            out += [REST] * n; continue
        fx = 2 if n >= 4 else 0
        out += [(pitch, 2, 4, fx)] * (n - 1) + [(pitch, 2, 3, 5)]
    assert len(out) == 16, bar
    return out
R = None
A1 = lead([(45, 4), (43, 2), (40, 2), (43, 4), (40, 4)]) + lead([(41, 6), (40, 2), (36, 8)])
A2 = lead([(43, 4), (40, 2), (36, 2), (40, 4), (43, 4)]) + lead([(47, 6), (45, 2), (43, 8)])
A3 = lead([(43, 4), (40, 2), (36, 2), (40, 4), (43, 4)]) + lead([(43, 4), (45, 4), (47, 4), (48, 4)])
B1 = lead([(52, 2), (R, 2), (52, 2), (50, 2), (48, 2), (R, 2), (45, 4)]) + lead([(48, 2), (R, 2), (48, 2), (50, 2), (48, 4), (45, 4)])
B2 = lead([(48, 2), (R, 2), (48, 2), (50, 2), (52, 4), (55, 4)]) + lead([(55, 6), (52, 2), (50, 8)])
B3 = lead([(52, 4), (50, 4), (48, 4), (47, 4)]) + lead([(47, 8), (50, 4), (55, 4)])
for n, name, notes in [(16, "m-lead-a1", A1), (17, "m-lead-a2", A2), (18, "m-lead-a3", A3),
                       (19, "m-lead-b1", B1), (20, "m-lead-b2", B2), (21, "m-lead-b3", B3)]:
    write(n, name, notes)

# ---------- the song: an intro that builds, then an 8-pattern loop ----------
song = [
    ("10 12 - -", ""),            # 0 drums + bass
    ("11 13 - -", ""),            # 1
    ("10 12 14 -", ""),           # 2 + arpeggio
    ("11 13 15 -", ""),           # 3
    ("10 12 14 16", "start"),     # 4 + lead, verse
    ("10 13 15 17", ""),          # 5
    ("10 12 14 16", ""),          # 6
    ("11 13 15 18", ""),          # 7
    ("10 12 14 19", ""),          # 8 chorus, higher
    ("10 13 15 20", ""),          # 9
    ("10 12 14 19", ""),          # 10
    ("11 13 15 21", "back"),      # 11 back to 4
]
(G / "music.txt").write_text("".join(f"{i}: {ch} {fl}".rstrip() + "\n" for i, (ch, fl) in enumerate(song)))
