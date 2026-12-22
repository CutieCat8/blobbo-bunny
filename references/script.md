# Script

## Hook, the first 2-3 seconds
One sentence with a specific person or object, something wrong with it, and a cost.
- `ลุงคนนี้เติมทุเรียนแทนน้ำมัน แล้วเมืองก็เกือบหายไปทั้งเมือง`
- `This man put a durian in his tuk-tuk, and the city nearly vanished.`

Weak: greetings, "did you know", "in this video", a question nobody asked, words like "amazing". If the answer is in the hook, the rest has no job.

## Length
| Clip | Thai syllables | English words |
|---|---|---|
| 15 s | about 65 | 45 |
| 30 s | 130 | 95 |
| 60 s | 260 | 195 |

These are starting points. `BB build` prints the true length; `voice.tempo` 1.05-1.2 tightens it.

## Lines
- One thought, one breath. Split at the joke, not at the comma.
- Turns start with: แต่, แล้ว, จนกระทั่ง, ปัญหาคือ / but, then, until.
- Numbers and names beat adjectives: "สองร้อย" is funnier than "แพงมาก".
- Say it straight. The flatter the narrator, the funnier the picture.
- Don't describe what the picture shows. Add what it can't.

## Thai
- Write how people talk: `อะ`, `นะ`, `เนี่ย`, `ปะ`. Give each character their own particles and pronouns.
- Spell numbers as words (`สองร้อย`, not `200`), and write short forms out (`กรุงเทพ`, not `กทม.`).
- English brand names: keep the spelling in `text`, put the sound in `say`: `{"text": "เปิด PrintGo", "say": "เปิดพริ้นท์โก"}`.
- `ๆ` stays attached: `เร็วๆ`.
- Put a space where the voice should breathe. Captions break there too.
- Read it aloud. If you trip, the voice will.

## Read-through before building
Does line 1 stand alone? Does every line change something? Could any line go? Is the last line the best one?
