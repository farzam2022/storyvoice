"""The three models: one acts, one changes the voice, one listens."""
import contextlib
import gc
import io
import logging

import numpy as np

from .audio import SR, resample

ACTOR = "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit"
CONVERTER = "mlx-community/chatterbox-8bit"
LISTENER = "small"


@contextlib.contextmanager
def _quiet():
    """The model libraries print a lot while loading."""
    logging.getLogger("transformers").setLevel(logging.ERROR)
    with contextlib.redirect_stdout(io.StringIO()):
        yield


def _free():
    import mlx.core as mx
    gc.collect()
    mx.clear_cache()


class Actor:
    """Performs a line from a description of the voice and the emotion."""

    def __init__(self, model=ACTOR, language="english"):
        with _quiet():
            from mlx_audio.tts.utils import load_model
            self.model, self.language = load_model(model), language

    def say(self, text, voice, emotion):
        how = f"{voice}, telling a gripping true story to a friend. Delivery: {emotion}. " \
              "Very expressive, with big rises and falls in pitch and natural timing."
        parts = list(self.model.generate(text=text, instruct=how, lang_code=self.language))
        if not parts:
            raise RuntimeError(f"the actor produced no sound for: {text}")
        return resample(np.concatenate([np.array(p.audio).reshape(-1) for p in parts]), parts[0].sample_rate, SR)

    def close(self):
        self.model = None
        _free()


class Converter:
    """Keeps the performance and changes the voice to the one in the sample."""

    def __init__(self, sample, model=CONVERTER):
        import mlx.core as mx
        with _quiet():
            from mlx_audio.tts.models.chatterbox import chatterbox as cb
            from mlx_audio.tts.utils import load_model
            self.mx, self.cb, self.model = mx, cb, load_model(model)
        if getattr(self.model, "_s3_tokenizer", None) is None:
            raise RuntimeError("this Chatterbox model has no speech tokenizer, which voice conversion needs")
        self.target = self.model.prepare_conditionals(mx.array(np.asarray(sample, dtype=np.float32)), SR).gen
        self.me = self._print(sample)

    def _print(self, x):
        v = np.array(self.model.ve.embeds_from_wavs([resample(x, SR, 16000)], sample_rate=16000)).mean(0)
        return v / np.linalg.norm(v)

    def likeness(self, x):
        """How close a clip is to the sample, up to 1."""
        return float(self.me @ self._print(x))

    def convert(self, x):
        mx = self.mx
        y = resample(x / (np.abs(x).max() + 1e-9) * 0.8, SR, 16000)
        mel = mx.expand_dims(self.cb.log_mel_spectrogram(mx.array(y)), 0)
        tokens, _ = self.model._s3_tokenizer(mel, mx.array([mel.shape[2]]))
        tokens = self.cb.drop_invalid_tokens(tokens[0]).reshape(1, -1)
        return np.array(self.model.s3gen(speech_tokens=tokens, ref_dict=self.target, finalize=True)).reshape(-1)

    def close(self):
        self.model = self.target = None
        _free()


class Listener:
    """Writes down what it hears, with the time of each word."""

    def __init__(self, model=LISTENER, language="en"):
        import ctranslate2
        from faster_whisper import WhisperModel
        ctranslate2.set_log_level(logging.ERROR)
        self.model, self.language = WhisperModel(model, device="cpu", compute_type="int8"), language

    def hear(self, x):
        parts, _ = self.model.transcribe(resample(x, SR, 16000), language=self.language, word_timestamps=True)
        words = [(w.word.strip(), w.start, w.end) for p in parts for w in (p.words or [])]
        return " ".join(w[0] for w in words), words
