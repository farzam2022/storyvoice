from kit import *

last = mk(4, "home")

# effects: P(time, effect, loudness, left/right)
P(0, swell(S(1), 1.0))
P(S(1), wind(S(2) - S(1), 0.25))
P(S(1) + 0.2, creak(0.7), 0.4)
for n in range(7):
    P(S(2) - 0.2 + n * 0.32, splash(0.3), 0.35, (-1) ** n * 0.3)
P(S(2), hum(S(3) - S(2), 55), 0.8)
P(S(3), hit(), 0.8)
P(S(3) + 0.1, wind(S(4) - S(3), 0.3))
P(S(4), wind(last - S(4), 0.15))
P(last, swell(END - last, 0.8))
P(last + 0.5, gullS(2), 0.3, 0.4)

# music: bars(from, to, chords, beat length, piano loudness, pad loudness)
bars(0, S(1) - 0.05, [Am, F_], 0, 0.3)
bars(S(1), S(2) - 0.05, [Dm], 0, 0.2, 0.16)
bars(S(2), S(3) - 0.05, [E7], 0.6, 0.08, 0.18)
bars(S(4), last - 0.02, [F_], 0, 0.3)
bars(last, END - 0.02, [C], 0, 0.4, 0.15)

finish()
