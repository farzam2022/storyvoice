# Film

Turns a StoryVoice narration into a vertical 1080 × 1920 short: faceless people, soft light, lens blur, captions that follow the voice, music and effects. Everything is drawn and synthesised by code, so there are no stock clips or downloaded sounds.

It is a toolkit, not a one-click generator. **Each film's scenes are written in code**, by you or by an AI assistant such as Claude. [AGENTS.md](AGENTS.md) is the guide for both.

## Set up

First install StoryVoice from the [main README](../README.md). You also need Node.js 20 or newer and ffmpeg (`brew install node ffmpeg`). Then:

```bash
cd film
npm run setup
```

This installs three.js, esbuild and Playwright, and downloads a small browser that draws the frames.

## Make the starter film

Keep the StoryVoice Python environment active. From the main folder:

```bash
storyvoice film/films/lighthouse/story.txt --voice my-voice.m4a --i-have-permission --out film/build/lighthouse
cd film
npm run film -- lighthouse stills   # one picture per shot, to check the look
npm run film -- lighthouse make     # the finished video
```

The video is `film/build/lighthouse/lighthouse.mp4`. Do the same with `poon-lim` to remake [He Could Barely Swim. He Survived 133 Days at Sea.](https://youtube.com/shorts/bWXIcFEOJNE) in your voice.

| Command | What it makes in `build/<film>/` |
|---|---|
| `stills` | `stills.jpg`, one frame per shot; add seconds to choose the moments, such as `stills 1.5 4` |
| `cover` | `cover.png`; add a second to choose the moment |
| `sound` | `mix.wav`, the voice with music and effects |
| `make` | `<film>.mp4` |

Settings are environment variables: `PARTS` (how many pieces render at once, default 3; use fewer if the Mac struggles), `FFMPEG` and `PYTHON` (paths, if they aren't the usual ones).

## Make your own film

Copy `films/lighthouse` to a new folder and change four files:

| File | What it holds |
|---|---|
| `story.txt` | the lines, with an emotion for each |
| `scenes.js` | the shots; each one starts on a spoken word |
| `sound.py` | effects and music, placed on the words |
| `captions.js` | optional: your own line breaks and accent words. Without it, captions are made for you |

With an AI assistant that can edit files and look at pictures, open this repository and ask for something like:

> Read film/AGENTS.md. Make a new film about [your true story]. Write the script first and let me approve it.

You still need to check the facts, look at the stills and listen to the result.

## Good to know

- Tested on one M5 Mac. The captions use Gill Sans, which comes with macOS.
- Rendering is slower than real time: each frame is drawn 24 times for soft shadows and blur.
- Use your own voice, or one whose owner agreed. The videos on our channel use a private voice that is not included here.
