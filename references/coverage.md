# What was gathered, and from where

This skill set out to cover what six other projects do, in one tool with one file format. "Here" says what does the job in this repository. No text or code was copied unless `CREDITS.md` says so.

| Project | What it offers | Here | Not here |
|---|---|---|---|
| [claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (MIT) | ink-line cartoon in a 3D town, lens blur, synthesised sound and march music, picture QA | `ink` and `comic` looks and the sound synthesis use its code; `BB stills`, `audit`, `check` | its reference frames, its bridge story |
| A paid animation pack (not redistributable) | story types, host character, light kit, nature, acting studies, realism effects, overlap audit | written from scratch: 15 story shapes, characters, 20 light moods, forest/desert/snow, 79 acts, real physics, contact shading, motion blur, haze, 12 materials from gold to ice and wax, `BB audit` | its files, texts and measured tables |
| [explainer-video](https://github.com/doorlessai/explainer-video) (MIT) | 132 ready templates imitating known channels, maps, charts, code, covers, 16:9 and 9:16 | 16 looks x 26 sets, 28 graphics including `map`, `race`, `code`, `terminal`, `chat`; covers; any frame size; a code repository into a film (`stories.md`) | the 132 templates and the channels they imitate |
| [rea-video](https://github.com/JuneYaooo/rea-video) (Apache-2.0) | takes a clip apart: how each shot was made, on-screen text, separated sound, filming plans | `BB analyze`: shots, camera moves, colours, words, loudness, beat, voice and music apart, report; `BB remake`. On-screen text, light, filming plan and how it was made: Claude looks at the shot pictures (`analyze.md`) | its studio page and its automatic verdicts |
| [youtube-agent-skill](https://github.com/Jakeschincariol/youtube-agent-skill) (MIT) | hooks, titles, trims, chapters, retention, outliers, Shorts, comments, planning | `BB hook`, `title`, `trim` (it also cuts the file), `chapters`, `retention`, `outliers`, `shorts`; a channel file; `publish.md` | posting or reading comments through an account |
| [Open-Generative-AI](https://github.com/Anil-matcha/Open-Generative-AI) (MIT) | a studio app over hundreds of picture and video models | `BB gen` with six providers; `fal`, `replicate` and `comfyui` accept any model they host | the app itself, its workflow editor, and its "no filter" mode: provider safety filters stay on here |

## Tested and not tested
- On every push: 29 tests and one film from start to finish on Linux, macOS and Windows.
- Voices checked by speech recognition: Thai and its 12 characters, English, Spanish, French, German, Italian, Portuguese, Indonesian. Nobody has judged how natural they sound.
- `gen` was tested against stand-in servers only, never with a real key. ElevenLabs likewise. VoxCPM2 has not been run.
