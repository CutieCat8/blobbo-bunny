# Styles and camera journeys

Ten picture styles and twelve camera journeys people ask for by name, how to set them here, and the words to use when the picture is made by an outside video model instead (`BB gen`).

## Ten styles
Set one for the film, `"look": {"style": "anime"}`, or one for a scene, `"look": "anime"` inside the scene. `examples/ten-styles` cuts through all ten in the middle of one walk.

`"set": "workroom"` is an office that is rebuilt for each style: wall, floor, window view, time of day. `"style": "person"` in the cast is a grown-up with knees and elbows. Together they show a style at its clearest. Every other set and character works too.

| Asked for | `style` | What carries it | Direct it like this | Words for a video model |
|---|---|---|---|---|
| Claymation | `clay` | dents in the surface, matte colour, 10 poses a second | few, bold poses; props a hand could have made; slow camera | stop-motion claymation, visible thumbprints, matte plasticine, miniature set, soft studio light, animated on threes |
| Toy bricks | `bricks` | studs on the ground, seams in the walls, square people, plastic shine | jumps and stiff turns; build and break things with `piles` | toy building-brick world, studded baseplate, glossy ABS plastic, macro lens, shallow depth of field |
| Pixel art | `pixel` | big pixels, ordered dither, dark outline, few colours | side view (`profile`, `sidetrack`), loops, night colours | 16-bit pixel art, side-scroller, limited palette, ordered dithering, neon city at night |
| Comic book | `comic` | ink, solid blacks, dots, bricks and cracks drawn by hand | `dutch`, `hero`, `crash`; one word big on screen | vintage comic book, heavy black ink, halftone dots, spot blacks, off-register print colours |
| 3D animation | `movie` | deep light, warm lamp against cool night, glow, film curve | lamps, `focus` pulls, `over` and `close`; let faces act | feature-film 3D animation, soft subsurface skin, warm practical lights, moonlight, cinematic depth of field |
| Anime | `anime` | two tones, thin brown line, warm air | still holds, then one fast move; sky and light do the feeling | hand-drawn 2D anime, cel shading, painted background, thin warm line art, morning light |
| Retro low-poly | `lowpoly` | few flat faces, each its own shade | wide, `drone`, `arc360`; strong silhouettes | retro low-poly 3D, flat-shaded triangles, faceted terrain, clean pastel light |
| Cartoon | `cartoon` | thick outline, loud flat colour, an oval for a shadow | squash, `boing`, quick cuts, big reactions | flat 2D TV cartoon, thick uniform black outlines, saturated colours, simple oval shadow |
| Storybook | `storybook` | watercolour that pools at the edges, sepia pen, rough paper | slow `push` and `pull`, a narrator, quiet sound | watercolour storybook illustration, sepia ink lines, textured paper, gentle washes |
| Flat vector | `vector` | geometry, few colours, no lines | charts and icons beside the person, `none` or slow slides | flat vector illustration, geometric shapes, limited palette, no outlines, motion-graphics style |

Common words are accepted as names: claymation, toy-bricks, pixel-art, comic-book, 3d-animation, low-poly, flat-vector, watercolor, realistic.

Changing style inside a film needs a reason: a memory (`storybook`), a game (`pixel`), a dream (`neon`), a plan (`blueprint`). For a match cut keep the actor's place, pose and camera the same on both sides: start the same `walk` one step earlier in each next scene (`"at": -1.3`), as the example does.

## Twelve camera journeys
One word in `move` is a whole path that arrives on the subject at the end of the shot. Give it 2.5-6 seconds; shorter feels like a mistake. `amount` below 1 calms it, `angle` turns the whole path. `examples/twelve-moves` shows all of them.

| Name | Here | Use it for | Words for a video model |
|---|---|---|---|
| Vertical arc | `verticalarc` | arriving in a story: from straight above down to the face | camera starts directly overhead, arcs down in one move to an eye-level frontal shot |
| 180 arc | `arc180` with `on` and `with` | two people, the balance between them turns | smooth 180-degree arc around the couple, constant distance |
| 360 arc | `arc360` | a peak: a dance, a win, a decision | full 360-degree orbit around the subject, background sweeps past |
| FPV | `fpv` (or `fly` with a `path` through doors and gaps) | speed, a place with depth | FPV drone flight, fast, banking through the columns, ends behind the subject |
| POV | `"shot": "pov", "move": "walkpov"` | being the character; the actor must `walk` | first-person view, natural walking sway, glancing left and right |
| Backward tracking | `backtrack` | people walking and talking towards us | camera tracks backwards in front of the walking couple, constant distance |
| Side tracking | `sidetrack` | a walk with things passing in front | lateral tracking shot parallel to the walkers, foreground columns passing |
| Pendulum swing | `pendulum` | unease, wonder, a slow reveal from behind something | camera swings like a pendulum around the subject, tilting slightly at each end |
| Crane down | `cranedown` | from the place to the person | crane shot descending from a high wide view to a medium shot |
| Drone | `drone` | the largest opening there is | aerial drone shot, high and far, gliding down and forward to the subject |
| Selfie | `"shot": "selfie"` | a character talking to the viewer; the arm reaches for the camera by itself | handheld selfie video, arm extended to the camera, wide lens, slight shake |
| Close-up | `"shot": "close", "move": "push", "amount": 2` | the thought behind the face | slow push-in to a close-up, background falls out of focus |

A camera that goes round needs a place that has a back. `ruins`, `forest`, `desert`, `snow`, `clouds` and `space` do; rooms and streets are built for the front, so stay within about 60 degrees there.
