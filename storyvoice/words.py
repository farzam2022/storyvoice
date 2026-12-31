"""Compares what was heard with what was written, and finds when each word is spoken."""
import difflib
import re

ONES = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen "
        "sixteen seventeen eighteen nineteen").split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
SPELLING = {"color": "colour", "colors": "colours", "gray": "grey", "favorite": "favourite"}


def number_words(n: int) -> str:
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + (" " + ONES[n % 10] if n % 10 else "")
    if n < 1000:
        return ONES[n // 100] + " hundred" + (" " + number_words(n % 100) if n % 100 else "")
    if 1100 <= n < 2000 and n % 100:  # said as a year
        return number_words(n // 100) + " " + ("oh " if n % 100 < 10 else "") + number_words(n % 100)
    if n < 1_000_000:
        return number_words(n // 1000) + " thousand" + (" " + number_words(n % 1000) if n % 1000 else "")
    return str(n)


def normal(text: str) -> list:
    text = text.lower().replace("\u2019", "'").replace("-", " ")
    text = re.sub(r"(?<=\d),(?=\d{3})", "", text)
    text = re.sub(r"\d+", lambda m: f" {number_words(int(m[0]))} ", text)
    text = re.sub(r"[^a-z' ]", " ", text)
    text = re.sub(r"\ba (hundred|thousand)\b", r"one \1", text)
    text = re.sub(r"\b(hundred|thousand) and\b", r"\1", text)
    return [SPELLING.get(w, w) for w in text.split()]


def match(written: str, heard: str) -> float:
    """1.0 when every word was heard as written."""
    return difflib.SequenceMatcher(None, normal(written), normal(heard), autojunk=False).ratio()


def align(written: str, heard: list, duration: float) -> list:
    """heard is [(word, start, end)]. Returns [(written word, start, end)], filling any gaps evenly."""
    words = written.split()
    key = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
    start = [None] * len(words)
    blocks = difflib.SequenceMatcher(None, [key(w) for w in words], [key(h[0]) for h in heard], autojunk=False)
    for a, b, size in blocks.get_matching_blocks():
        for k in range(size):
            start[a + k] = heard[b + k][1]
    if start and start[0] is None:
        start[0] = heard[0][1] if heard else 0.0
    known = [i for i, s in enumerate(start) if s is not None] + [len(words)]
    for left, right in zip(known, known[1:]):
        until = start[right] if right < len(words) else duration
        for i in range(left + 1, right):
            start[i] = start[left] + (until - start[left]) * (i - left) / (right - left)
    ends = start[1:] + [duration]
    return [(w, round(s, 3), round(max(s, e), 3)) for w, s, e in zip(words, start, ends)]


def srt(words: list, most: int = 5) -> str:
    """Short caption blocks that break at punctuation."""
    stamp = lambda t: "%02d:%02d:%02d,%03d" % (t // 3600, t // 60 % 60, t % 60, round(t % 1 * 1000) % 1000)
    blocks, now = [], []
    for w in words:
        now.append(w)
        if len(now) >= most or w[0][-1:] in ".?!,:;":
            blocks.append(now)
            now = []
    if now:
        blocks.append(now)
    rows = [f"{i}\n{stamp(b[0][1])} --> {stamp(b[-1][2])}\n{' '.join(w[0] for w in b)}\n" for i, b in enumerate(blocks, 1)]
    return "\n".join(rows)
