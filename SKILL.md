---
name: blobbo-bunny
description: Make finished vertical animated shorts (TikTok, Reels, YouTube Shorts) from one idea - story, Thai or other-language script, voice-over, lip-sync, soft 3D clay, 2D-cartoon or 3D-block characters, camera, sound effects, music, word-by-word captions and an mp4. Use whenever someone wants an animated short, cartoon clip, explainer, story video, promo clip, a video "like this one", or asks for a hook, script, voice-over, lip-sync or captions for a short. Also for Thai requests such as ทำคลิป, ทำแอนิเมชัน, คลิปสั้น, เขียนบทคลิป, พากย์เสียง, ทำซับ, แกะคลิปนี้.
---

# blobbo-bunny

One file, `film.json`, describes the whole short. The tools turn it into voice, mouth shapes, sound, pictures and an mp4. Write the film file; don't write new engine code unless the story truly needs something the file can't say.

`BB` below means `<this folder>/.venv/bin/python <this folder>/tools/bb.py` (Windows: `.venv\Scripts\python`). If there is no `.venv`, use the system `python3`, or create one as the README shows: Ubuntu and WSL refuse a plain `pip install`.

## Workflow

**0. Ready?** Run `BB doctor`. Fix what it marks `NO`. If the person only wants a script, skip this.

**1. Brief.** You need: topic, language, length (default 20-30 s), look (`soft` 3D by default, or `ink` cartoon), voice. Take them from the message and use the defaults for the rest. Ask at most one question.
- They gave a reference clip: read `references/analyze.md` first.

**2. Story.** Read `references/stories.md`, choose the shape that fits the topic, and write three opening lines. Run `BB hook "..." "..." "..."` to catch weak ones, then choose with your own judgement: the score finds problems, it does not predict views.

**3. Script.** Read `references/script.md` (it has Thai rules). Show the script before building when the person is there to answer. A changed line is free now and costs a re-render later.
- Real facts need a source. Invented things must sound invented. Say which is which when you hand over.

**4. Film file.** `BB new <folder>`, then rewrite `film.json` with `references/film.md` open. It lists every set, prop, act, shot and effect. Names that don't exist are rejected with a suggestion.

**5. Voice.** Read `references/voice.md`. The default `paradee` voice is free, runs offline and may be used commercially. For Thai, run `BB listen <folder>` after building: a speech recogniser writes down what it heard and flags lines that came out wrong. Fix those with `say` or `dict`.

**6. Build and look.** `BB build <folder>`, then `BB stills <folder>`. **Open `build/sheet.jpg` and look at it.** Most faults show here in a minute instead of after a long render:
- is the speaker's face in frame, and clear of the captions?
- does the picture show what is being said at that moment?
- is anything cut off, hidden behind a prop, or facing away?
- does each shot differ from the one before?

Fix the film file and repeat until the sheet reads like a comic strip.

**7. Render.** `BB render <folder> --draft` first, then `BB render <folder>`. It runs `check` by itself (black, frozen, silent, too loud). Without a graphics card this is slow: tell the person before starting, and give a time only after measuring some frames.

**8. Hand over** the mp4, `build/captions.srt`, and title and cover ideas from `references/publish.md`. Say what you could not verify. You can't hear the voice. `BB listen` catches wrong syllables, not wrong feeling, so ask them to listen once.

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
- `mms` is a non-commercial voice. Never leave it in a clip that will earn money.
- Added sounds and pictures need a licence that allows the use. Record it in `sounds/CREDITS.md`.
- Never print or commit keys. They live in the project's `.env`.

## Files

| Read | When |
|---|---|
| `references/stories.md` | choosing a story shape |
| `references/script.md` | writing lines, Thai rhythm, hooks |
| `references/film.md` | writing `film.json` |
| `references/voice.md` | voices, pronunciation, timing, lip-sync |
| `references/sound.md` | effects, music, adding free packs |
| `references/pictures.md` | image prompts, using generated or own pictures |
| `references/analyze.md` | the person shares a clip to learn from |
| `references/publish.md` | titles, covers, description, upload |
| `examples/` | finished film files to copy from |
