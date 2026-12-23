# film.json

Metres, seconds, degrees. The camera looks from the front, `+z` comes towards it. `at: [x, z]` on the ground or `[x, y, z]` in the air. In a vertical `full` shot about **2.6 m** fit across: keep people within x = -1 ... 1.

```json
{ "title": "", "lang": "th", "fps": 30, "size": [1080, 1920],
  "look": {"style": "soft"},
  "voice": {"provider": "paradee", "tempo": 1.08},
  "music": {"mood": "playful"},
  "captions": {"max": 14, "y": 73},
  "cast": [], "scenes": [] }
```
`size`: `[1080, 1920]` Shorts, `[1920, 1080]` YouTube, `[1080, 1080]` square. Everything adapts.
`captions`: `show`, `y` (% from the top), `size`, `max` (letters at a time), `color`, `accent`, `stroke`.

## look
One for the film; a scene may have its own with `"look": "pixel"`. `BB looks <folder>` draws your scene in all of them. `styles.md` says how to direct the ten most asked for.

| style | what it is | good for |
|---|---|---|
| soft | rounded toys, studio light (default) | almost anything friendly |
| clay | stop motion with fingerprints, held poses | cosy, handmade stories |
| bricks | plastic toy bricks: studs, seams, square people | kids, building, how parts fit |
| movie | feature-film 3D: deep warm and cool light, glow | feelings, evening scenes |
| anime | two tones, thin brown line, warm air | drama, school, travel |
| cartoon | thick outline, loud flat colour, oval shadow | comedy, satire |
| storybook | watercolour and sepia pen on rough paper | bedtime, legends, memories |
| vector | geometry and few colours, no lines | business, apps, explainers |
| real | physical materials, film tone | products, machines, nature |
| ceramic | glossy glazed figures | premium, calm |
| lowpoly | facets | games, tech |
| paper | cut paper with fibre | folk tales, history |
| flat | clean vector colours with glow | science, data |
| ink | cel shading, ink lines | cartoons, comedy |
| comic | thick ink, halftone dots | action, jokes |
| sketch | pencil and hatching | "let me explain" |
| paint | brush strokes | poetic, legends |
| noir | black and white, hard light | mystery, crime |
| neon | glowing edges in the dark | cyber, music, night |
| pixel | big pixels, few colours | retro games |
| blueprint | white lines on blue | how things work |
| retro | old tape: scan lines, colour fringes | nostalgia |

Also in `look`: `{"twos": 3}` holds each pose 3 frames, `{"bloom": 0.6}`, `{"ao": false}`, `{"blur": false}` no lens blur, `{"ink": false}`, `{"grade": {"sat": 1.2, "contrast": 1.1, "vignette": 0.4, "grain": 0.05, "halftone": 0, "hatch": 0, "levels": 0, "paper": 0, "mono": 0, "scan": 0, "chroma": 0, "lift": 0, "tint": [1, 1, 1]}}`.

## cast
`{"id": "fah", "body": "#ff7a45", "pants": "#3a5ea8", "skin": "#f2b888", "hair": "#2c1e2b", "accent": "#ffd23f", "hat": "bun", "size": 0.9, "voice": {"character": "girl"}}`
- `species`: human, cat, fox, dog, rabbit, bear, panda, pig, frog, elephant, monkey, buffalo, chick, robot, alien. For animals `skin` is the fur and `accent` the muzzle.
- `style` (left out: the look decides): `soft` (3D, big head, hands with fingers), `person` (a grown-up with knees and elbows; `"outfit"`: office, tshirt, dress, coat), `flat` (painted card), `block`.
- `hat`: none, tuft, bun, band, cap, helmet, crown, farmer, antenna; for a `person` also bob, long. `head`: round, square, pear. `glasses`, `mustache`: true.
- Give each character one colour nobody else has.

## scenes
`id`, `set`, `time` or `light`, `weather`, `lamps`, `background` (picture or video in assets/), `color`, `transition` (cut, fade, flash), `lead`/`tail`/`dur` (seconds), `lines`, `actors`, `props`, `piles`, `physics`, `camera`, `fx`, `sfx`, `show`.

**set**: studio (one plain colour), street (Thai shophouses), room, field, beach, space (moon), forest, desert, snow, city, underwater, sky, clouds, volcano, stage, lab, office, kitchen, classroom, bedroom, gallery, temple, market, farm (rice field), castle, grid (synthwave), workroom (an office that rebuilds itself for each look), ruins (columns and gates on every side, for cameras that go round).

**lines**: `{"who": "fah", "text": "...", "say": "...", "emotion": "scared whisper", "gap": 0.3}`. Leave `who` out for the narrator.

### Times
Any `at` can be a number (seconds from the scene start), `"line:2"`, `"word:ระเบิด"`, `"word:ไป#2"` (second time it is said), `"end"`, each with `+0.2` or `-0.2`. Prefer words: they survive a new voice.

### light
`"light": "golden"`, or changes over time: `"light": ["day", {"use": "storm", "at": "word:ฝน", "glide": 1.5}]`.
Moods: day, morning, golden, sunset, blue, night, overcast, storm, fog, space, studio, noir, spotlight, candle, neon, backlit, underwater, horror, fire, snow.
Fine control: `{"use": "day", "from": 120, "high": 20, "power": 1.2, "color": "#ffd9a0", "haze": 2}`. `from`: 0 behind the camera, 90 screen right, 180 behind the subject. `high`: degrees up.
`"lamps": [{"kind": "spot", "at": [1, 6, 2], "on": "fah", "color": "#fff1d6", "power": 1, "angle": 18, "sweep": 1, "flicker": true, "on_at": "word:ไฟ", "off_at": "end-1"}, {"kind": "point", "at": [0, 1.2, 0.5]}]`

### weather
`["rain"]` or `[{"kind": "snow", "amount": 1.5, "wind": 0.6, "at": 2, "until": "end-1"}]`. Kinds: rain, snow, leaves, petals, dust, embers, fireflies, bubbles, ash, money, stars.

### actors and props
```json
"actors": [{"id": "fah", "at": [0.7, 0.9], "face": -30, "mood": "worried", "do": [{"act": "point", "what": "tuk", "at": 0.1}]}]
"props":  [{"id": "tuk", "kind": "tuktuk", "at": [0, -2], "face": 90, "scale": 1, "color": "#5fd65a", "do": []}]
```
`face`: 0 looks at the camera, 90 to screen right, -90 left, 180 away. Moods: neutral, happy, sad, angry, shock, smug, worried, sleepy, love. Any act may carry `"mood"`.

**Acts for everything**: walk, run, move, fly, slide, roll, sneak, swim, climb, rise (`to`, `dur`); jump, hop, bounce, float, flip (`height`); fall (`to`); circle (`height` = radius, `k` = turns); spin, grow, shake, blowup, squash, stretch, pulse, wobble (jelly), swing, sway, tip (`k` = strength); turn (`by` = new facing); show, hide, explode; mood. Something whose first of these is `show` starts hidden.

**Characters**: wave, point (`what`: an id), cheer, laugh, nod, no, think, dance, clap, shrug, facepalm, salute, pray (the wai), cross, hips, hero, thumbsup, peace, stop, beckon, count, scratch, look (`by`), call, type, drive, eat, drink, push, pull, punch, kick, stomp, tremble, bow, crouch, sit, lie, sleep, stand, faint, squash, hand (`what`: open, fist, point, thumb, peace, three).
**Carrying**: `pick`, `drop`, `throw`, `catch` with `"what": "mango"`; `"hand": "both"` for big things; `throw` takes `to`. `"hold": "mango"` on the actor starts the scene with it in hand (`"hands": "both"` for a stack of `papers`). Hands need the `soft` or `person` body.

**prop kinds**
- transport: tuktuk, car, bus, truck, motorbike, plane, boat, rocket, drone
- furniture and rooms: table, chair, sofa, bed, shelf, fridge, door, whiteboard, lamp, tv, bench, fence, ladder, stall, pedestal, umbrella, house, bridge, chedi
- things: crate, box, barrel, chest, bag, gift, book, laptop, phone, clock, key, lock, bell, bulb, battery, magnet, gear, spring, hammer, sword, shield, mic, drum, syringe, server, globe, atom, dna, robot, flag, sign, trophy, coin, money, candle, lantern, krathong, campfire, bomb, tire, balloon
- to knock over: domino, block, brick, plank, ramp, wall, pin, can, tin (flat, for fish), bottle, dice, ball, beachball, football, basketball
- food: durian, mango, somtam, bowl (noodles), burger, cookie, icecream, egg, cup, pot
- nature and animals: tree, pine, palm, cactus, flower, mushroom, rock, mountain, volcano, cloud, planet, fish, chicken, buffalo
- symbols: star, heart, arrow, check, cross
- your own: image, video (`src` in assets/, `h`), shape

`can`, `tin`, `bottle`, `barrel` print `text` on a label. `sign`, `phone`, `tv` take `text` (`\n` for a new line) or, for phone and tv, `src` with a picture or a video. Videos: `start`, `rate`, `loop`.

**Anything else: `shape`**, built from parts:
```json
{"kind": "shape", "id": "bot", "at": [1, 0], "parts": [
  {"geo": "box", "size": [0.8, 1, 0.5], "at": [0, 0.7, 0], "color": "#8fb8ea"},
  {"geo": "ball", "size": [0.3], "at": [0, 1.5, 0], "color": "#ffd23f", "glow": true}]}
```
`geo`: box [w,h,d], ball [radius], cylinder [top, bottom, height], cone [radius, height], torus [radius, thickness]. `turn`: [x,y,z] degrees.

**What it is made of**: `"finish": "gold"` on a prop, a pile or a cast member, in any look: gold, silver, copper, metal, glass, ice, jelly, wax, plastic, wood, stone, wool. A gold rabbit is a statue; an ice cube is `{"kind": "block", "finish": "ice"}`.

### physics
Give a prop a `body` and it falls, rolls, stacks and collides. Impacts make their own sound and shake the camera a little.
```json
"props": [{"kind": "ball", "id": "b", "at": [0, 0.4, 4], "body": {"push": [0, 1, -8], "mass": 20}},
          {"kind": "wall", "at": [0, -1], "body": {"break": 2, "pieces": 27}}],
"piles": [{"kind": "domino", "shape": "line", "count": 14, "at": [1.4, 1.2], "to": [-1.4, -1], "colors": ["#ff7a6b", "#5b9bf0"]}]
```
- `body`: `"dynamic"`, `"fixed"` (others bump into it), `"kinematic"` (moves by its acts and pushes the rest: a tuk-tuk through crates), or `{"type", "mass", "bounce" 0-1, "friction", "push": [x,y,z] m/s, "spin": [x,y,z], "at": time it is let go, "break": hardness (true, or 1.5 weak ... 6 strong), "pieces", "rope": [x,y,z] anchor}`.
- `piles.shape`: line (with `curve` degrees, `gap`), tower (`twist`), wall (`wide`), pyramid, circle (`radius`), grid, rain (falls from above). Copies are named `pile1_1`, `pile1_2`, or by the pile's `id`.
- An `explosion` throws nearby bodies. People push things they walk into. `"physics": {"gravity": -1.6, "sound": false}`; space and underwater are already light.
- The same film always falls the same way.

### camera
`{"at": "line:2-0.1", "shot": "close", "on": "fah", "angle": 15, "move": "push"}`
- `shot`: extreme, macro, close, medium, full, wide, establishing, top, birdseye, low, worm, hero, over, shoulder, dutch, profile, front, back, pov, two (with `"with": "other id"`), telephoto, insert, selfie (the actor holds the camera).
- `move`: push (default), pull, orbit, rise, sink, left, right, crane, spiral, handheld, dollyzoom, crash, tilt, pan, track, breathe, none; `fly` with `"path": [[x,y,z], ...]`. `amount` scales it. Whole journeys in one word, see `styles.md`: verticalarc, arc180, arc360, pendulum, cranedown, drone, fpv, backtrack, sidetrack, walkpov.
- `glide`: seconds to travel from the shot before. `ease`: smooth, snap, whip, linear. Without either: a cut.
- `on`: an id or `[x, y, z]`; left out, it follows whoever speaks. `angle` walks around the subject: 10-25 is livelier than 0.
- `lens` in mm (18 wide ... 85 long), `focus` (id to keep sharp), `dist`, `height`, `roll`, `blur`, `shift` and `lift` (metres to slide the whole camera sideways or tilt it up, to make room for text).

### fx and sfx
`fx`: explosion, smoke, fire, sparks, splash, dust, poof, magic, sparkles, confetti, hearts, coins, notes, bubbles, rain, shock (ring on the ground), lightning, speedlines, flash, shake. Keys: `at`, `dur`, `on`, `size`, `color`.
`sfx`: `{"name": "boing", "at": "word:เด้ง", "gain": -4}`. Names: `BB sfx list`, and `sound.md`.

### show: the flat layer
`{"kind": "stat", "at": "word:ล้าน", "until": "end", "value": 1200000, "prefix": "฿", "text": "หายไปในคืนเดียว"}`. Common keys: `x`, `y` (% of the frame, centre), `w` (% wide), `scale`, `color`, `bg`, `dur`.

| kind | keys |
|---|---|
| title, big, lower, quote | `text`, `sub`, `size`, `tilt` |
| stat | `value`, `from`, `prefix`, `suffix`, `digits`, `text` |
| bars, donut | `text`, `rows: [{"name", "value", "color"}]`, `suffix` |
| race, line | `labels: [...]`, `rows: [{"name", "series": [...]}]`, `time` |
| table | `table: [[...], ...]` |
| list, steps | `text`, `items`, `gap`, `check` |
| versus | `left`, `right`: `{"text", "items", "color"}` |
| timeline | `events: [{"when", "text"}]` |
| quiz | `text`, `items`, `answer` (1, 2 ...), `seconds` |
| timer, progress | `seconds` / `value`, `text` |
| code, terminal | `text`, `title`, `time` |
| chat | `text` (name), `messages: [{"text", "me": true}]` |
| map | `countries: ["Thailand"]` (English names), `pins: [{"at": [lon, lat], "text"}]`, `route: [[lon, lat], ...]`, `full: false` for a card |
| callout, pointer, circle | `on`: id or `[x, y, z]`, `text`, `turn` |
| image | `src`, `text`, `frame: false` |
| tape, frame, confetti2d | `text` |

Keep them clear of the captions (y 73). `BB audit` tells you when they collide.

## Faults and fixes
| On the contact sheet or in `BB audit` | Change |
|---|---|
| cut off at the side | larger `dist`, or nearer x = 0 |
| caption over the mouth | `captions.y` 76-80, or a wider shot |
| a prop hides the actor | prop to z -1 or further back |
| back of the head | bring `face` near the camera's `angle` |
| the same framing twice | alternate close / wide / low, flip the sign of `angle` |
| the pile stands there | more `mass` or `push` on what hits it |
