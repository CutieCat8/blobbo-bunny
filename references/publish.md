# Publishing and running a channel

You prepare; the person uploads. Nothing here logs in anywhere.

**Title.** `BB title "..." "..." --thumb "cover words"` checks length on phones, empty praise words, and whether title and cover say the same thing. An object plus a tension, no answer in it. Write three.

**Cover.** `BB cover <folder> --text "สองคำ" --at 2.9 --shape 9:16|16:9|1:1` draws three layouts at that moment. A big face with a strong mood and one strange object. At most four words, never the title again.

**Description.** First line says what happens, in words a person would search for. Then sources for real facts, credits (`CREDITS.md`, `sounds/CREDITS.md`, `assets/CREDITS.md`, the voice), three to five exact hashtags. For long videos add `BB chapters build/captions.srt` and rename each chapter as a promise.

**Before uploading**
- [ ] someone listened to the whole clip with sound
- [ ] the voice's licence allows earning (not `mms`; check `piper` voices)
- [ ] captions clear of the app's buttons (right edge and bottom)
- [ ] AI-content label set where the platform asks for it
- [ ] rights to every added sound and picture

## After it is out
- `BB retention export.csv --subs build/captions.srt` (YouTube Studio → Engagement → download): what the opening lost, each cliff with the words spoken there, the slow leak, and what people replayed. Fix the biggest one next time. One clip proves nothing; look for the same drop in several.
- **Comments.** Sort into: questions (answer), stories (thank with one detail), corrections (check, then admit or explain), abuse (leave). Pin the question that would make a good next video. Draft replies in the person's voice; they post them.

## What to make next
- `BB outliers videos.json` with `[{"channel", "title", "views", "url"}, ...]` that the person or a browser collected, at least four per channel. It ranks each video against the middle of its own channel, so big channels don't win by size. Take the *idea's shape*, not the video.
- `BB shorts long-video.srt` finds stretches that open on a hook and end cleanly. Write a new first line for each.
- `BB trim talk.srt --video talk.mp4` removes silence, filler and repeated starts.
- A week that lasts: one main piece, one cheap one (a sketch in an old set), two or three Shorts cut from them. Plan by the hours the person really has.
- Looking at a whole channel? End with **one** thing to change, with the number that shows it.

## The channel file
When someone makes more than one film, offer to keep `channel.md` next to the film folders, and update it only with what they tell you or what their numbers show:
- who it is for, language, length, how often
- how they talk: three real sentences of theirs, words they use, words they never use
- the regular cast, copied from `film.json` so faces and voices stay the same
- look, music mood, how films open and end
- what worked and what did not, with the number behind it

Read it before writing a script. A line that sounds like anybody could have said it goes back.
