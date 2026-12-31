"""Story in, narration out."""
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import soundfile as sf

from . import drama, engine, words
from .audio import SR, level, longest_pause, read, trim
from .pitch import semitones, track


@dataclass
class Take:
    number: int
    audio: np.ndarray
    heard: list
    match: float
    likeness: float
    movement: float
    pause: float
    loudness: float

    @property
    def score(self):
        # wrong words cost most, then a wrong voice, then flat delivery and dead air
        return 4 * self.match + self.likeness + 0.05 * min(self.movement, 8) - 0.5 * max(0, self.pause - 0.9)


def sample(path):
    x = trim(read(path))
    seconds = len(x) / SR
    if seconds < 5:
        raise ValueError(f"the voice sample is {seconds:.1f} seconds long; record at least 5, ideally 10 to 20")
    return x


def make(story, voice, out, takes=2, amount=0.55, models=None, say=print):
    models, out = models or {}, Path(out)
    me = sample(voice)
    out.mkdir(parents=True, exist_ok=True)

    say(f"Acting {len(story.lines)} lines, {takes} takes each")
    actor = engine.Actor(models.get("actor", engine.ACTOR))
    acted = [[actor.say(line.text, story.voice, line.emotion) for _ in range(takes)] for line in story.lines]
    actor.close()

    say("Changing the performance into your voice")
    converter = engine.Converter(me, models.get("converter", engine.CONVERTER))
    pitches = [track(t, SR) for line in acted for t in line]
    voiced = np.concatenate([p[p > 0] for p in pitches])
    if not len(voiced):
        raise RuntimeError("the actor's takes have no clear voice in them")
    actor_middle = float(np.median(semitones(voiced)))
    my_middle = drama.middle(me, SR) + 1
    typical = float(np.median([level(t) for line in acted for t in line]))

    listener = engine.Listener(models.get("listener", engine.LISTENER))
    best = []
    for i, (line, options) in enumerate(zip(story.lines, acted), 1):
        tried = []
        for k, performance in enumerate(options, 1):
            plain = converter.convert(performance)
            x = trim(drama.restore(performance, plain, SR, actor_middle, my_middle, amount))
            heard, timed = listener.hear(x)
            hz = track(x, SR)
            s = semitones(hz[hz > 0]) if hz.any() else np.zeros(1)
            tried.append(Take(k, x, timed, words.match(line.text, heard), converter.likeness(x),
                              float(np.percentile(s, 90) - np.percentile(s, 10)), longest_pause(x), level(performance)))
        take = max(tried, key=lambda t: t.score)
        best.append(take)
        note = "" if take.match > 0.99 else f'   check this line, heard: "{" ".join(w[0] for w in take.heard)}"'
        say(f"  {i:2d}  take {take.number}  words {take.match:.2f}  voice {take.likeness:.2f}  "
            f"movement {take.movement:.1f}{note}")
    converter.close()

    track_out, timing, lines, at = [], [], [], 0.15
    track_out.append(np.zeros(int(at * SR), np.float32))
    for i, (line, take) in enumerate(zip(story.lines, best)):
        # lines keep part of the actor's loudness, so a shout stays louder than a whisper
        gain = 0.08 / level(take.audio) * float(np.clip((take.loudness / typical) ** 0.5, 0.65, 1.5))
        x = np.tanh(take.audio * gain / 0.8) * 0.8
        said = [(w, round(at + a, 3), round(at + b, 3)) for w, a, b in words.align(line.text, take.heard, len(x) / SR)]
        timing += said
        lines.append(dict(i=i, start=round(at, 3), end=round(at + len(x) / SR, 3), words=[[w, a] for w, a, _ in said]))
        gap = np.zeros(int(story.pause * SR), np.float32)
        track_out += [x.astype(np.float32), gap]
        at += (len(x) + len(gap)) / SR
    full = np.concatenate(track_out)
    full = full / np.abs(full).max() * 0.89

    sf.write(out / "story.wav", full, SR)
    (out / "story.srt").write_text(words.srt(timing), encoding="utf-8")
    report = [dict(text=l.text, emotion=l.emotion, take=t.number, words=round(t.match, 3), voice=round(t.likeness, 3),
                   movement=round(t.movement, 1), longest_pause=round(t.pause, 2),
                   heard=" ".join(w[0] for w in t.heard)) for l, t in zip(story.lines, best)]
    (out / "words.json").write_text(json.dumps([dict(word=w, start=a, end=b) for w, a, b in timing], indent=1, ensure_ascii=False))
    (out / "timing.json").write_text(json.dumps(lines, indent=1, ensure_ascii=False), encoding="utf-8")
    (out / "report.json").write_text(json.dumps(report, indent=1, ensure_ascii=False))
    return report, len(full) / SR
