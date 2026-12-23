---
name: blobbo-bunny
description: Make finished animated films from one idea, for TikTok, Reels, Shorts or YouTube - story, script, voice-over in Thai, English and about 35 languages, lip-sync, 22 looks (soft 3D, claymation, toy bricks, pixel art, comic, 3D film, anime, low-poly, cartoon, storybook, flat vector and more), 28 camera moves (drone, FPV, POV, orbit, selfie), light, real physics, charts, maps, sound, music, captions and an mp4. Use whenever someone wants an animated short, cartoon, explainer, story video, promo or a video "like this one"; a hook, script, voice-over, lip-sync, captions, cover or title; to take a clip apart shot by shot; or to read retention, chapters or Shorts ideas for a channel. Also for Thai requests such as ทำคลิป, ทำแอนิเมชัน, คลิปสั้น, คลิปอธิบาย, เขียนบทคลิป, พากย์เสียง, ทำซับ, ทำปกคลิป, แกะคลิปนี้, ตั้งชื่อคลิป.
---

# blobbo-bunny

One file, `film.json`, describes the whole film. The tools turn it into voice, mouth shapes, physics, sound, pictures and an mp4. Write the film file; don't write new engine code unless the story truly needs something the file can't say.

`BB` below means `<this folder>/.venv/bin/python <this folder>/tools/bb.py` (Windows: `.venv\Scripts\python`). If there is no `.venv`, run `bash <this folder>/install.sh` (Windows: `install.ps1`), or use the system `python3`.

## Workflow

**0. Ready?** Run `BB doctor`. Fix what it marks `NO`. If the person only wants a script, skip this.

**1. Brief.** You need: topic, language, length (default 20-30 s), shape (vertical by default), look (`soft` unless the story asks for another), voice. Take them from the message and use the defaults for the rest. Ask at most one question.
- There is a `channel.md` in the folder or the one above: read it first, it holds the person's voice, cast and taste (`references/publish.md`).
- They gave a reference clip: read `references/analyze.md` first.

**2. Story.** Read `references/stories.md`, choose the shape that fits the topic, and write three opening lines. Run `BB hook "..." "..." "..."` to catch weak ones, then choose with your own judgement: the score finds problems, it does not predict views.

**3. Script.** Read `references/script.md` (it has Thai rules). Show the script before building when the person is there to answer. A changed line is free now and costs a re-render later.
- Real facts need a source. Invented things must sound invented. Say which is which when you hand over.

**4. Film file.** `BB new <folder>`, then rewrite `film.json` with `references/film.md` open: it lists every look, set, light, prop, act, shot, graphic and effect. Read `references/directing.md` before planning shots, and `references/styles.md` when they name a picture style or a camera move, or want a prompt for an outside video model. Names that don't exist are rejected with a suggestion.

**5. Voice.** Read `references/voice.md`. Give each speaker a `character`. The default `paradee` voice is free, runs offline and may be used commercially. For Thai, run `BB listen <folder>` after building: a speech recogniser writes down what it heard and flags lines that came out wrong. Fix those with `say` or `dict`.

**6. Build and look.** `BB build <folder>`, `BB audit <folder>` (instant: faces out of frame, captions on mouths, the camera inside things), then `BB stills <folder>`. **Open `build/sheet.jpg` and look at it.** Most faults show here in a minute instead of after a long render:
- is the speaker's face in frame, and clear of the captions?
- does the picture show what is being said at that moment?
- is anything cut off, hidden behind a prop, or facing away?
- does each shot differ from the one before?

Fix the film file and repeat until the sheet reads like a comic strip.

**7. Render.** `BB render <folder> --draft` first, then `BB render <folder>`. It runs `check` by itself (black, frozen, silent, too loud), and carries on from where it stopped if it is interrupted. Without a graphics card this is slow: tell the person before starting, give a time only after measuring some frames, and offer `--fast` (full size, simpler lens). `--blur 4` adds motion blur and takes four times as long.

**8. Hand over** the mp4, `build/captions.srt`, and titles and covers (`references/publish.md`). Say what you could not verify. You can't hear the voice. `BB listen` catches wrong syllables, not wrong feeling, so ask them to listen once.

## What makes these work

- **Show the odd thing in the first frame.** People decide within a second. No greeting, no "today we will".
- **Every line changes something on screen.** Tie acts, sounds and cuts to words (`"at": "word:ระเบิด"`), so they still fit when the voice changes.
- **New camera set-up every 2-3 s.** `move` keeps each one alive.
- **One idea, made bigger.** Three rising steps beat five unrelated jokes.
- **Sound sells the gag.** Two or three well-placed effects per scene. A sound on everything is noise.
- **Stop on the punchline.** No "follow for more" unless they ask.

## Boundaries

- Characters, story and look must be original. Learn structure and timing from a reference; never copy its characters, script or footage. Don't make existing cartoon or game characters.
- Don't clone a real person's voice without their permission, or put words in a real person's mouth.
- `mms` is a non-commercial voice, and some `piper` voices are too. Never leave one in a clip that will earn money.
- `gen` spends the person's money. Say what it will make and wait for a yes.
- Added sounds and pictures need a licence that allows the use. Record it in `sounds/CREDITS.md`.
- Never print or commit keys. They live in the project's `.env`.

## Files

| Read | When |
|---|---|
| `references/stories.md` | choosing a story shape |
| `references/script.md` | writing lines, Thai rhythm, hooks |
| `references/film.md` | writing `film.json` |
| `references/directing.md` | choosing camera, light, acting, physics |
| `references/voice.md` | voices, characters, languages, pronunciation, lip-sync |
| `references/sound.md` | effects, music, adding free packs |
| `references/pictures.md` | own or generated pictures and videos |
| `references/analyze.md` | the person shares a clip to learn from |
| `references/publish.md` | titles, covers, chapters, retention, what to make next |
| `references/coverage.md` | what this covers, what is untested |
| `examples/` | finished film files to copy from |
