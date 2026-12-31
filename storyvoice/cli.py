import argparse
import logging
import os
import platform
import sys
import warnings
from pathlib import Path

from . import __version__


def main(argv=None):
    p = argparse.ArgumentParser(prog="storyvoice", description="Narrate a story in your own voice, with emotion that follows each line.")
    p.add_argument("story", help="text file with one line per sentence, e.g. [whispering, afraid] He heard a noise.")
    p.add_argument("--voice", required=True, help="recording of the voice to use, 10 to 20 clear seconds")
    p.add_argument("--i-have-permission", action="store_true", help="confirm that this is your voice, or that its owner agreed")
    p.add_argument("--out", default="out", help="folder for the result (default: out)")
    p.add_argument("--takes", type=int, default=2, help="takes per line; the best one is kept (default: 2)")
    p.add_argument("--drama", type=float, default=0.55, help="0 sounds most like you, 1 is most dramatic (default: 0.55)")
    p.add_argument("--actor-model", help="another Qwen3-TTS VoiceDesign model, or a local folder")
    p.add_argument("--converter-model", help="another Chatterbox model, or a local folder")
    p.add_argument("--listener-model", help="another faster-whisper model")
    p.add_argument("--version", action="version", version=__version__)
    a = p.parse_args(argv)
    if not a.i_have_permission:
        p.error("only use your own voice, or one whose owner agreed. Add --i-have-permission to confirm.")
    if not 1 <= a.takes <= 20:
        p.error("--takes must be between 1 and 20")
    if not 0 <= a.drama <= 1:
        p.error("--drama must be between 0 and 1")
    if sys.platform != "darwin" or platform.machine() != "arm64":
        p.error("StoryVoice needs a Mac with Apple silicon")

    warnings.filterwarnings("ignore")
    logging.disable(logging.WARNING)
    os.environ.setdefault("TRANSFORMERS_VERBOSITY", "error")
    from .make import make
    from .script import parse
    models = {k: v for k, v in dict(actor=a.actor_model, converter=a.converter_model, listener=a.listener_model).items() if v}
    try:
        story = parse(Path(a.story).read_text(encoding="utf-8"))
        report, seconds = make(story, a.voice, a.out, a.takes, a.drama, models)
    except (OSError, ValueError, RuntimeError) as e:
        sys.exit(f"storyvoice: {e}")
    wrong = sum(r["words"] <= 0.99 for r in report)
    print(f"\nDone: {Path(a.out) / 'story.wav'} ({seconds:.0f} seconds), with captions in story.srt")
    if wrong:
        print(f"Listen to {wrong} line(s) marked 'check this line'. More --takes usually fixes them.")


if __name__ == "__main__":
    main()
