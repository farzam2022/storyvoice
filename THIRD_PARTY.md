# Models and libraries

StoryVoice does not include any model. It downloads these on first use, under their own licences.

| What | Used for | Made by | Licence shown by its source |
|---|---|---|---|
| [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) ([8-bit copy](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit)) | acting | Qwen team, Alibaba | Apache 2.0 |
| [Chatterbox](https://huggingface.co/ResembleAI/chatterbox) ([8-bit copy](https://huggingface.co/mlx-community/chatterbox-8bit)) | changing the voice | Resemble AI | MIT (original), Apache 2.0 (copy) |
| [S3TokenizerV2](https://huggingface.co/mlx-community/S3TokenizerV2) | reading the performance | converted from [CosyVoice2](https://huggingface.co/FunAudioLLM/CosyVoice2-0.5B), FunAudioLLM | Apache 2.0 (original); the copy names none |
| [mlx-audio](https://github.com/Blaizzy/mlx-audio) | running the speech models | Prince Canuma and contributors | MIT |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) | checking the words | SYSTRAN | MIT |
| NumPy, SciPy, soundfile | sound processing | their authors | BSD |

The film toolkit installs these separately:

| What | Used for | Licence shown by its source |
|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) | 3D | MIT |
| [esbuild](https://github.com/evanw/esbuild) | bundling | MIT |
| [Playwright](https://github.com/microsoft/playwright), with a Chromium build | drawing the frames | Apache 2.0; Chromium has its own notices |
| [ffmpeg](https://ffmpeg.org/legal.html) | video files | LGPL or GPL, depending on the build |

Captions use Gill Sans from macOS. No font file is included.
