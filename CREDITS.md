# Credits

## Code included here
| From | Licence | What |
|---|---|---|
| [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) | MIT, `licenses/claude-animated-shorts.txt` | `engine/src/vendor/` (ink outlines, lens blur, painted textures) and `tools/vendor/` (sound synthesis) |

## Ideas, no code copied
- [JuneYaooo/rea-video](https://github.com/JuneYaooo/rea-video): judge a reference clip shot by shot, and say what you could not verify.
- [Jakeschincariol/youtube-agent-skill](https://github.com/Jakeschincariol/youtube-agent-skill): score a hook on several properties and weigh the weakest one heavily; judge a video against its own channel; title and thumbnail as one pair; read retention against the transcript.
- [Anil-matcha/Open-Generative-AI](https://github.com/Anil-matcha/Open-Generative-AI): treat pictures, voice and lip-sync as one workflow.

- [doorlessai/explainer-video](https://github.com/doorlessai/explainer-video): the soft 3D direction, lighting with panels like a photo studio, a range of looks in one tool, 2D charts and maps over 3D.
- A paid animation pack: which subjects a full kit should cover. None of its text, code or numbers is here.

## Installed separately, under their own licences
- [Remotion](https://www.remotion.dev/license): free for individuals and small teams. **Larger companies need a paid licence.** Check its page.
- three.js, React, react-three-fiber (MIT), postprocessing (Zlib), PyThaiNLP (Apache-2.0), Kanit font (OFL-1.1), n8ao (CC0-1.0), Rapier physics (Apache-2.0), d3-geo and world-atlas (ISC; map shapes from Natural Earth, public domain), topojson-client (ISC), JetBrains Mono (OFL-1.1), pyworld / WORLD (MIT / BSD), OpenCV (Apache-2.0, optional).
- [PyThaiTTS](https://github.com/PyThaiNLP/PyThaiTTS) with the Paradee voice (Apache-2.0), the default.
- sherpa-onnx (Apache-2.0) and its Thai speech recogniser, used only by `listen` and `transcribe`. The recogniser is downloaded on first use; check its own model licence before you redistribute it.
- Spleeter by Deezer (MIT), converted by the sherpa-onnx project, used only by `analyze --split` and downloaded on first use.
- Kokoro voices (Apache-2.0), optional. Piper voices, optional: **each has its own licence**, printed when it is first used. Whisper (MIT), used by `listen` and `transcribe` for languages other than Thai.
- VoxCPM2 (Apache-2.0), optional. Meta MMS Thai voice (**CC-BY-NC 4.0, drafts only**), optional.

All built-in sound effects and music are synthesised by the code in `tools/`. No samples are included.
