<div align="center">

# blobbo-bunny 🐰

**One idea in, one finished animated film out.**

A Claude skill that writes the story, speaks it, lip-syncs it, lights it, films it, drops real physics on it, adds the sound and renders the mp4. On your own computer, with no video-generation bill.

[![test](https://github.com/CutieCat8/blobbo-bunny/actions/workflows/test.yml/badge.svg)](https://github.com/CutieCat8/blobbo-bunny/actions/workflows/test.yml) [![licence](https://img.shields.io/badge/licence-MIT-4fc38a)](LICENSE) ![systems](https://img.shields.io/badge/Linux%20%C2%B7%20macOS%20%C2%B7%20Windows-tested-5b9bf0)

[ภาษาไทย](README_th.md)

<img src="docs/demo.webp" width="100%" alt="Moments from the four example films">

</div>

```bash
curl -fsSL https://raw.githubusercontent.com/CutieCat8/blobbo-bunny/main/install.sh | bash
```
Then tell Claude Code: *"Make a 20-second short about why cats sit in boxes."*

## Same film, twenty-two looks
One word in `film.json` changes everything: materials, light, outlines, lens and print.

<img src="docs/looks.jpg" width="100%" alt="One scene in all twenty-two looks">

<img src="docs/styles.webp" width="100%" alt="One walk through ten styles">

Ask for **claymation, toy bricks, pixel art, comic book, 3D animation, anime, low-poly, cartoon, storybook or flat vector**, or change style in the middle of a film.

## What you get

| | |
|---|---|
| **Story** | 15 story shapes, 12 ways to open, a hook checker for Thai and English |
| **Voice** | Thai with 12 characters from one free voice, English, Chinese, and about 35 more languages. Your own recordings or ElevenLabs if you prefer |
| **Ears** | A speech recogniser listens to every line and tells you which words came out wrong |
| **Cast** | Grown-ups, big-headed little people and 14 animals, robots and aliens, lip-synced to the real voice, with fingers that point, count and hold things |
| **World** | 28 places, 117 props, 12 materials from gold to jelly, 20 light moods that can change on a word, 11 kinds of weather |
| **Camera** | 23 shots, 28 moves (drone, FPV, POV, selfie, orbits), whip pans, dolly zoom, flight paths, rack focus |
| **Physics** | Things fall, stack, swing, break and explode, the same way every time, and make their own noise |
| **Graphics** | 28 kinds: charts, bar races, maps, code, chats, quizzes, counters |
| **Sound** | 147 effects and 15 kinds of music, all synthesised, nothing to license |
| **Check** | Finds faces out of frame, captions on mouths and dull cuts before you render |
| **Channel** | Titles, covers, chapters, Shorts, retention, and a tool that takes other clips apart, shot by shot, voice from music |

<img src="docs/places.jpg" width="100%" alt="Places"> <img src="docs/props.jpg" width="100%" alt="Props">

## It is one readable file
```json
{ "look": {"style": "clay"},
  "cast": [{"id": "bun", "species": "rabbit", "voice": {"character": "girl"}}],
  "scenes": [{
    "set": "street", "light": ["day", {"use": "storm", "at": "word:boom", "glide": 1}],
    "lines":  [{"who": "bun", "text": "I only touched it a little. Boom."}],
    "actors": [{"id": "bun", "do": [{"act": "point", "what": "ball", "at": 0.3}]}],
    "props":  [{"kind": "ball", "id": "ball", "at": [1, 3], "body": {"push": [0, 1, -8], "mass": 20}}],
    "piles":  [{"kind": "crate", "shape": "pyramid", "count": 15, "at": [0, -2]}],
    "camera": [{"shot": "medium", "on": "bun"}, {"shot": "low", "on": "ball", "at": "word:boom-0.2", "ease": "whip"}] }] }
```
Everything is tied to words. Change the voice and the explosion still lands on "boom".

## Install
Needs Node 20+, Python 3.10+ and ffmpeg. The one-line installer above works on Linux, WSL and macOS. Windows without WSL: clone, then `powershell -ExecutionPolicy Bypass -File install.ps1`.

As a Claude Code plugin: `/plugin install blobbo-bunny --marketplace CutieCat8/blobbo-bunny`, then ask Claude to run its `install.sh`.

## Without Claude
```bash
cd ~/.claude/skills/blobbo-bunny && . .venv/bin/activate
python tools/bb.py new my-film --story domino-bunny
python tools/bb.py build my-film      # voice, timing, physics, sound
python tools/bb.py audit my-film      # what would a viewer trip over?
python tools/bb.py looks my-film      # choose a look
python tools/bb.py render my-film --draft
```
`python tools/bb.py --help` lists all 25 commands. The guides are in [`references/`](references).

## Honest limits
- **Drawing is slow without a graphics card.** On two processor cores: about 1 to 2 seconds a frame with `--fast` at 720p, 6 seconds at full quality 1080p. A stopped render carries on where it was.
- The free Thai voice is one speaker. The characters are made by changing her melody and throat, not by other people.
- Speech recognition says the words are right. It cannot say whether a voice sounds natural: listen before you publish.
- `gen` (outside picture and video models) and ElevenLabs were tested against stand-in servers, VoxCPM2 not at all. Reports welcome.
- Word times are estimates unless the voice is ElevenLabs.
- What this covers of the projects that inspired it, and what it does not: [coverage](references/coverage.md).

## Licence
MIT. Remotion, which does the rendering, has its own licence and is paid for larger companies. Everything borrowed is listed in [CREDITS.md](CREDITS.md). Want to add a prop, a place or a look? [CONTRIBUTING.md](CONTRIBUTING.md) starts with things that take a few lines.
