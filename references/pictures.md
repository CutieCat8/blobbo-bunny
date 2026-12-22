# Pictures from elsewhere

The engine draws its own sets and characters. Add a picture when the story needs one: a screenshot, a product, a painted backdrop. Files go in `assets/`.
- on a flat stand: `{"kind": "image", "src": "cat.png", "h": 1.6}` (a transparent PNG looks best)
- on a screen: `{"kind": "phone", "src": "screen.png"}` (portrait) or `{"kind": "tv", "src": "chart.png"}` (landscape)
- behind the whole scene: `"background": "temple.jpg"` on the scene

If you have an image tool, use it. Otherwise give the person a prompt to paste into theirs. Any generator works; check that its terms allow the use.

**Backdrop**
```
Vertical 9:16 background, [PLACE] at [TIME], soft 3D clay render, rounded shapes, matte pastel materials, large softbox light, gentle contact shadows,
saturated [COLOUR A] and [COLOUR B], low horizon in the lower third, empty ground in front, no people, no text
```
**Object**
```
Single [OBJECT], front three-quarter view, soft 3D clay render, rounded, matte pastel material, softbox light, plain flat background, no text
```
**Video generators.** Render stills from this engine as first and last frames, and prompt only the movement. The result can be edited in afterwards; the engine itself does not play video files.

Don't prompt for existing characters, brands, living artists' styles or real people.

Ink look (`"look": {"style": "ink"}`): swap the clay words for "cartoon, thick dark plum ink outlines, three-tone cel shading".
