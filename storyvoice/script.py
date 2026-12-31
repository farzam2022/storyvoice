"""Reads the story file.

    voice: A man in his late twenties with a medium-low, natural voice
    pause: 0.45

    [urgent, breathless] This man can barely swim. And his ship just sank.
    [very quiet and slow, almost a whisper] He's the only one who will survive.
    A line without brackets uses the default delivery.
"""
import re
from dataclasses import dataclass, field

DEFAULT_VOICE = "A man in his late twenties with a medium-low, natural voice"
DEFAULT_EMOTION = "natural and engaging, like telling a friend something unbelievable"


@dataclass
class Line:
    text: str
    emotion: str = DEFAULT_EMOTION


@dataclass
class Story:
    lines: list = field(default_factory=list)
    voice: str = DEFAULT_VOICE
    pause: float = 0.45


def parse(source: str) -> Story:
    story = Story()
    for number, raw in enumerate(source.splitlines(), 1):
        row = raw.strip()
        if not row or row.startswith("#"):
            continue
        setting = re.match(r"(voice|pause)\s*:\s*(.+)$", row, re.I)
        if setting and not story.lines:
            key, value = setting[1].lower(), setting[2].strip()
            if key == "pause":
                try:
                    story.pause = float(value)
                except ValueError:
                    raise ValueError(f"line {number}: pause must be a number of seconds, not {value!r}") from None
                if not 0 <= story.pause <= 10:
                    raise ValueError(f"line {number}: pause must be between 0 and 10 seconds")
            else:
                story.voice = value
            continue
        acted = re.match(r"\[([^\]]*)\]\s*(.*)$", row)
        emotion, text = (acted[1].strip(), acted[2].strip()) if acted else ("", row)
        if not text:
            raise ValueError(f"line {number}: there is an emotion but nothing to say")
        story.lines.append(Line(text, emotion or DEFAULT_EMOTION))
    if not story.lines:
        raise ValueError("the story file has no lines to speak")
    return story
