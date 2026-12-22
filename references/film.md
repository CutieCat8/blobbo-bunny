# film.json

Metres, seconds, degrees. The camera looks from the front, `+z` comes towards it. `at: [x, z]` on the ground or `[x, y, z]` in the air. Vertical video is narrow: at the default `full` shot about **2.6 m** fit across, so keep people within x = -1 ... 1.

```json
{ "title": "", "lang": "th", "fps": 30, "size": [1080, 1920],
  "voice": {"provider": "paradee", "tempo": 1.08},
  "captions": {"max": 14, "y": 73, "accent": "#ffd93b"},
  "music": {"mood": "playful"},
  "cast": [], "scenes": [] }
```
`captions`: `show`, `y` (% from the top), `size` (px), `max` (letters at a time), `color`, `accent`. 

`look`: `{"style": "soft"}` (default) is soft 3D: rounded clay shapes, studio light, pastel skies, no outlines. `{"style": "ink"}` is cel-shaded cartoon with ink lines. One look per film. Also `{"ao": false}` drops contact shading (faster), `{"ink": false}` no outlines in the ink look, `{"blur": false}` everything sharp, `{"quality": "draft"}` faster.

## cast
`{"id": "fah", "style": "soft", "body": "#ff7a45", "pants": "#3a5ea8", "skin": "#f2b888", "hair": "#2c1e2b", "accent": "#ffd23f", "hat": "bun", "size": 0.9}`
- `style`: `soft` (default, rounded 3D toy; made for the soft look), `flat` (painted 2D card) or `block` (3D blocks; both made for the ink look).
- `hat`: none, tuft, bun, band, cap, helmet, crown, farmer, antenna. `head`: round, square, pear (pear: soft and flat).
- `glasses`, `mustache`: true. `voice`: this character's own voice settings.
- Give each character one colour nobody else has, so viewers find them in wide shots.

## scenes
`id`, `set`, `time` (day, sunset, night), `transition` (cut, fade, flash), `color` (studio, room wall, moon), `background` (picture), `lead`/`tail`/`dur` (seconds).

Sets: `street` (Thai shophouses), `room`, `field`, `beach`, `space` (moon), `studio` (one plain colour).

**lines** `{"who": "fah", "text": "...", "say": "...", "emotion": "scared whisper", "gap": 0.3}`. Leave `who` out for the narrator.

### Times
Any `at` can be: a number (seconds from the scene start), `"line:2"`, `"word:ระเบิด"`, `"word:ไป#2"` (second time it is said), `"end"`, each with `+0.2` or `-0.2`. Prefer words: they survive a new voice.

### actors and props
```json
"actors": [{"id": "fah", "at": [0.7, 0.9], "face": -30, "mood": "worried", "do": [{"act": "jump", "at": 0.1}]}]
"props":  [{"id": "tuk", "kind": "tuktuk", "at": [0, -2], "face": 90, "scale": 1, "color": "#5fd65a", "do": []}]
```
`face`: 0 looks at the camera, 90 to screen right, -90 to screen left, 180 away.

Moods: neutral, happy, sad, angry, shock, smug, worried, sleepy, love. Any act may carry `"mood"` to change the face from then on.

| Acts for everything | Extra keys |
|---|---|
| walk, run, move, fly | `to: [x, z]` or `[x, y, z]`, `dur` |
| jump, float | `height` |
| fall | `to: [x, y, z]` (only y is used) |
| spin, grow, shake | `k` (turns / size / strength) |
| turn | `by`: the new facing |
| show, hide, explode | something whose first of these is `show` starts hidden |

Characters also: wave, point, cheer, laugh, nod, no, think, dance, mood.

Props: tuktuk, car, crate, table, chair, phone, tree, palm, rocket, sign, durian, coin, lamp, rock, planet, bomb, cookie, house, ball, tv, chest, image, shape. `sign`, `phone`, `tv` take `text` (`\n` for a new line); sign also `w`, `h`. Give a prop an `id` if the camera or an effect points at it.

**Anything else: `shape`**, built from parts:
```json
{"kind": "shape", "id": "robot", "at": [1, 0], "parts": [
  {"geo": "box", "size": [0.8, 1, 0.5], "at": [0, 0.7, 0], "color": "#8fb8ea"},
  {"geo": "ball", "size": [0.3], "at": [0, 1.5, 0], "color": "#ffd23f", "glow": true},
  {"geo": "cylinder", "size": [0.05, 0.05, 0.4], "at": [0, 1.95, 0], "color": "#333333"}]}
```
`geo`: box [w,h,d], ball [radius], cylinder [top, bottom, height], cone [radius, height], torus [radius, thickness]. `turn`: [x,y,z] degrees.

### camera
`{"at": "line:2-0.1", "shot": "close", "on": "fah", "angle": 15, "move": "push"}`
- `shot`: macro, close, medium, full, wide, top, low, over (from behind). `on`: an id or a point `[x, y, z]`. Leave it out to follow whoever speaks.
- `angle`: walk around the subject. 10-25 looks livelier than 0.
- `move`: push (default), pull, orbit, rise, sink, left, right, none. `amount` scales it.
- `glide`: seconds to travel from the shot before. Without it: a cut.
- `dist`, `height` (from the subject's feet), `roll`, `blur`: override the shot.
- Two people talking: put them about 1.5 m apart and turn them partly to the camera (`face` 35 and -35).

### fx and sfx
`fx`: explosion, confetti, smoke, sparkles, hearts, rain, speedlines, flash, shake. Keys: `at`, `dur`, `on`, `size`, `color`. Explosion already shakes and flashes.
`sfx`: see `sound.md`.

## Faults and fixes
| On the contact sheet | Change |
|---|---|
| someone is cut off at the side | larger `dist`, or move them nearer x = 0 |
| caption over the mouth | `captions.y` 76-80, or a wider shot |
| a prop hides the actor | move the prop to z -1 or further back |
| back of the head | `face` is relative to the world, not the camera: bring it near the camera's `angle` |
| dull row of the same framing | alternate close / wide / low, and flip the sign of `angle` |
