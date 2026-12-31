import numpy as np
import pytest

from storyvoice import drama, words
from storyvoice.pitch import move, semitones, track
from storyvoice.script import DEFAULT_EMOTION, parse

SR = 24000


def voice(hz, seconds=1.0):
    t = np.arange(int(SR * seconds)) / SR
    f = np.full(len(t), float(hz)) if np.isscalar(hz) else np.interp(t, np.linspace(0, seconds, len(hz)), hz)
    phase = 2 * np.pi * np.cumsum(f) / SR
    return sum(np.sin(k * phase) / k for k in range(1, 12)).astype(np.float32) * 0.2


def test_script():
    s = parse("# note\nvoice: An old woman\npause: 0.3\n\n[sad] She waited.\nNobody came.")
    assert (s.voice, s.pause) == ("An old woman", 0.3)
    assert [(l.emotion, l.text) for l in s.lines] == [("sad", "She waited."), (DEFAULT_EMOTION, "Nobody came.")]


@pytest.mark.parametrize("bad", ["", "# only a note", "[sad]", "pause: soon\nHi.", "pause: 99\nHi."])
def test_script_errors(bad):
    with pytest.raises(ValueError):
        parse(bad)


@pytest.mark.parametrize("written, heard", [
    ("It's 1942.", "It\u2019s nineteen forty-two"),
    ("a hundred and thirty-three days", "133 days"),
    ("The colour changes.", "the color changes"),
    ("1,500 people", "1500 people"),
])
def test_same_words(written, heard):
    assert words.match(written, heard) == 1


def test_wrong_word_is_noticed():
    assert words.match("bends it into a fish hook", "bends it into a fishhawk") < 0.99


def test_align_fills_missing_words():
    got = words.align("He finds a raft.", [("He", 0.1, 0.2), ("raft", 0.9, 1.2)], 1.3)
    assert [w[0] for w in got] == ["He", "finds", "a", "raft."]
    starts = [w[1] for w in got]
    assert starts == sorted(starts) and starts[-1] == 0.9 and got[-1][2] == 1.3


def test_align_with_nothing_heard():
    assert len(words.align("Three small words", [], 1.0)) == 3


def test_srt():
    text = words.srt([("Hello", 0, .5), ("there.", .5, 1), ("Bye.", 61.25, 62)])
    assert "00:00:00,000 --> 00:00:01,000\nHello there." in text and "00:01:01,250" in text


@pytest.mark.parametrize("hz", [85, 120, 180, 260])
def test_track(hz):
    found = track(voice(hz), SR)
    assert abs(np.median(found[found > 0]) - hz) < hz * 0.02


@pytest.mark.parametrize("shift", [-4, -2, 3, 4.5])
def test_move(shift):
    x = voice(130)
    hz = track(x, SR)
    y = move(x, SR, hz, np.full(len(hz), float(shift)))
    got = track(y, SR)
    assert len(y) == len(x)
    assert abs(semitones(np.median(got[got > 0])) - semitones(130) - shift) < 0.4
    assert 0.6 < np.sqrt((y ** 2).mean()) / np.sqrt((x ** 2).mean()) < 1.5


def test_silence_does_not_break():
    x = np.zeros(SR, np.float32)
    assert not track(x, SR).any()
    assert np.array_equal(move(x, SR, track(x, SR), np.zeros(100)), x)


def test_drama_brings_the_melody_back():
    actor, flat = voice([120, 200, 110], 1.5), voice(120, 1.5)
    out = drama.restore(actor, flat, SR, semitones(130), semitones(120), 0.55)
    spread = lambda x: np.ptp(np.percentile(semitones(track(x, SR)[track(x, SR) > 0]), [10, 90]))
    assert spread(out) > spread(flat) + 2
    assert drama.restore(actor, flat, SR, 0, 0, 0) is flat
