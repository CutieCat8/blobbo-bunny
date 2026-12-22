# blobbo-bunny 🐰

**One idea in, one finished cartoon short out.** A Claude skill that writes the story, speaks it, lip-syncs it, animates it, adds the sound and renders the mp4. Thai first, any language welcome.

[ภาษาไทย](README_th.md)

![Pictures from the demo](docs/demo.jpg)

- **One file per film.** Sets, cast, lines, acting, camera and sound all live in `film.json`. No new code per video.
- **Soft 3D by default.** Rounded clay characters, studio light, pastel sets. One line switches the film to an inked cartoon look.
- **Real lip-sync.** Mouths follow the loudness and vowels of the actual voice, in Thai and Latin scripts.
- **Everything is tied to words.** Write `"at": "word:boom"`; change the voice and the explosion still lands.
- **Free to run.** A local Thai voice you may use commercially (Paradee), 48 synthesised sound effects and 5 music moods. ElevenLabs is optional.
- **Pronunciation check.** `bb.py listen` transcribes the Thai voice-over and flags lines that were read wrongly.
- **10 story shapes**, a hook checker, SRT captions, a transcript, and a check for black, frozen or silent video.

## Install
You need Node 20+, Python 3.10+ and ffmpeg.

```bash
git clone https://github.com/CutieCat8/blobbo-bunny ~/.claude/skills/blobbo-bunny
cd ~/.claude/skills/blobbo-bunny
python3 -m venv .venv && . .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
npm install --prefix engine
python tools/bb.py doctor
```
Then tell Claude: *"Make a 20-second short about why cats sit in boxes."*

## Without Claude
```bash
python tools/bb.py new my-film          # copies the demo film
python tools/bb.py build my-film        # voice, timing, lip-sync, sound
python tools/bb.py stills my-film       # contact sheet, look before you render
python tools/bb.py render my-film --draft
```
The free local voice speaks Thai. For other languages use VoxCPM2, ElevenLabs or your own recording: see `references/voice.md`. `listen` and `transcribe` need `pip install sherpa-onnx`.

## Status: 0.2
Tested on Linux with Node 22 and Python 3.13. Known limits:
- VoxCPM2 has not been run in this pipeline yet, and ElevenLabs has only been tested against a stand-in server. Reports welcome.
- The free Thai voice is one speaker; a cast is made by shifting its pitch.
- Windows and macOS are untested.
- Rendering wants a graphics card. On two CPU cores without one, a draft frame takes seconds.
- Word times are estimates unless the voice is ElevenLabs.
- No video files inside a scene, no hand poses, no walking up stairs.

## Licence
MIT. Parts come from [claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (MIT). Remotion has its own licence and is paid for larger companies. Details in [CREDITS.md](CREDITS.md).
