# Voice, timing and lip-sync

Set in `film.json`: `"voice": {"provider": "...", "tempo": 1.1}`. A cast member or a single line may have its own `voice`, which adds to it.

| Provider | Cost | Use | Notes |
|---|---|---|---|
| `paradee` | free, any CPU | **default**, commercial allowed | Thai. PyThaiTTS (Apache-2.0), offline. One female voice; make a cast with `character` |
| `kokoro` | free, any CPU | commercial allowed (Apache-2.0) | English: 28 voices, US `af_`/`am_`, UK `bf_`/`bm_`. Chinese: 8, `zf_`/`zm_`. `voice_id`, 130 MB once |
| `piper` | free, any CPU | licence differs per voice, printed at first use | About 35 languages. `voice_id` such as `es_ES-davefx-medium`, `fr_FR-siwis-medium`, `de_DE-thorsten-medium`, `it_IT-paola-medium`, `pt_BR-faber-medium`, `id_ID-news_tts-medium`, `vi_VN-vais1000-medium`; the full list is at https://rhasspy.github.io/piper-samples/ |
| `voxcpm` | free, on this computer | final, commercial allowed | VoxCPM2, 30 languages including Thai. `pip install voxcpm`. Wants an NVIDIA card with about 8 GB, or Apple silicon |
| `elevenlabs` | paid | final | Keys in the project's `.env`. Returns exact letter times, so captions and mouths fit best |
| `file` | free | final | The person records. `BB voice <folder>` lists the file names |
| `mms` | free, any CPU | avoid | Thai. Mispronounces about three times as much as `paradee`, and CC-BY-NC: no monetised use |
| `silent` | free | timing drafts | Any language, no sound |

**Characters: one voice, many people.** `"voice": {"character": "uncle"}` on a cast member. The melody and the size of the throat change separately, so it sounds like another person rather than a slowed tape. Works on every provider.
woman, aunt, grandma, girl, boy, teen, man, uncle, grandpa, giant, tiny, robot. `BB voices say "..."` writes a sample of each.

**Options**
- `style`: how to say it, in English: `"dry, tired middle-aged man"`. Used by `voxcpm`, and by `elevenlabs` when `"tags": true` with a model that reads tags. A line's `emotion` is added to it.
- `reference` (voxcpm): path to a short clean recording to copy the voice from. Only the person's own voice, or one they have permission for. **Use a reference for any recurring character**: a `style` text alone can give a different voice on every line.
- `voice_id`, `model` (elevenlabs), `speed` (mms), `pitch` (all; semitones: -5 an older man, +3 a child; past ±6 it sounds processed), `tempo` (all; changes speed without changing pitch).

`.env` in the project folder:
```
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
```
Ask the person to paste keys into that file themselves. Never ask for a key in chat.

**Lines are cached.** Only changed lines are generated again, so editing one line doesn't pay for the rest.

**Pronunciation.** The person hears `กทม.` read wrongly: add `"say": "กรุงเทพมหานคร"`. The caption still shows `text`.

**Check Thai lines.** `BB listen <folder>` transcribes every line and compares it with the script. Below 85% look at the word it heard: write that word as it sounds in `say`, or once for the whole film, with any voice, in `"voice": {"dict": {"กทม.": "กรุงเทพ"}}`. The recogniser also slips, on numbers and names above all, so a flag means "listen here", not "wrong".

**Word times** are exact with ElevenLabs (unless the line has `say`), and estimated from syllables and pauses for the others. If a caption feels early or late, split the line in two at a pause: each line starts on its exact time.

**Lip-sync** needs nothing from you. How far the mouth opens follows the loudness of the real voice, its shape follows the vowels (Thai and Latin letters), and it shuts for ม บ ป พ ภ / m b p. Off-screen speakers use `narrator`, which moves no mouth.
