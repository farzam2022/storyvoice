# StoryVoice

Tell a true story as a cinematic short, in **your own voice**, with emotion that follows each line. It runs on your Mac, with no account and no fees.

![Shots from the Poon Lim example film](film/preview.jpg)

- **The voice** turns a script into an acted narration that sounds like you. This page explains it, and you can use it alone.
- **[The film toolkit](film/README.md)** turns that narration into a vertical 3D video with captions, music and effects. The scenes are written in code, by you or an AI assistant. The complete example is [this short](https://youtube.com/shorts/bWXIcFEOJNE).

## How the voice works

Voice cloning usually copies the energy of your sample too. If you recorded it calmly, every line comes out calm, even "Run!". StoryVoice splits the job:

1. **Act.** Qwen3-TTS VoiceDesign performs each line from a short direction, such as *terrified whisper*.
2. **Change the voice.** Chatterbox keeps that performance and turns it into your voice.
3. **Bring back the drama.** The voice change flattens the delivery, so StoryVoice restores part of the actor's melody and loudness.
4. **Check and choose.** It makes several takes, listens to each one, and keeps the best for correct words, likeness, energy and pauses.

You get the narration, captions timed to the words, and a report that marks any line worth checking.

The voice is built on open models. It is not a new speech model.

## Install

You need a Mac with Apple silicon and Python 3.11 or newer.

```bash
git clone https://github.com/farzam2022/storyvoice.git
cd storyvoice
python3 -m venv .venv && source .venv/bin/activate
pip install .
```

The first run downloads about 5 GB of models. After that it works offline.

## Use

Write the story with one line per sentence or beat, and put the emotion in brackets:

```text
voice: A man in his late twenties with a medium-low, natural voice
pause: 0.45

[calm and warm, setting the scene] Every night, Tom lights the lamp in the old lighthouse.
[terrified whisper, trembling] And there are wet footprints on the stairs.
[shouting in panic] Who's there? Come out!
```

Then run:

```bash
storyvoice examples/lighthouse.txt --voice my-voice.m4a --i-have-permission
```

| File in `out/` | What it is |
|---|---|
| `story.wav` | the narration |
| `story.srt` | captions |
| `words.json` | start and end time of every word |
| `timing.json` | the same, line by line, for the film toolkit |
| `report.json` | the scores for each line, and what was heard |

| Option | What it does | Default |
|---|---|---|
| `--drama` | 0 sounds most like you, 1 is most dramatic | 0.55 |
| `--takes` | takes per line; more is slower but better | 2 |
| `--out` | folder for the result | `out` |

### Tips

- **Record 10 to 20 clear seconds** in a quiet room, close to the microphone. Avoid recordings sent through chat apps, because they lose the crisp part of the voice.
- **Make `voice:` similar to you** in age and depth. The closer the actor is, the better the result.
- **Describe how, not just what.** "Low, tired and hopeless" works better than "sad".
- **Say one feeling per line.** Split a sentence that changes mood.

## Limits

- It has been tested in English only, with one voice and on one Mac.
- More drama makes the voice sound a little less like you.
- The scores are measurements, not taste. Listen before you publish.
- A 16-second story with two takes per line took one to two minutes on an M5 Mac.

## Use it fairly

Only use your own voice, or one whose owner clearly agreed. Don't use it to impersonate anyone, to deceive people, or to get past voice checks. If you publish the result, follow the platform's rules on AI-made audio.

Your recordings stay on your computer. `.gitignore` leaves out audio files, so a voice sample isn't committed by accident.

## Development

```bash
pip install -e ".[dev]"
pytest
```

## Licence

The code is MIT. The models have their own licences; see [THIRD_PARTY.md](THIRD_PARTY.md).
