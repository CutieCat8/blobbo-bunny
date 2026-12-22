# Pictures from elsewhere

The engine draws its own sets and characters. Add a picture when the story needs one: a screenshot, a product, a painted backdrop. Files go in `assets/`.
- on a flat stand: `{"kind": "image", "src": "cat.png", "h": 1.6}` (a transparent PNG looks best)
- on a screen: `{"kind": "phone", "src": "screen.png"}` (portrait) or `{"kind": "tv", "src": "chart.png"}` (landscape)
- behind the whole scene: `"background": "temple.jpg"` on the scene
- flat, over the picture: `show` with `{"kind": "image", "src": "..."}`

Any of these except the last also takes a video.

If you have an image tool, use it. Otherwise give the person a prompt to paste into theirs. Any generator works; check that its terms allow the use.

## Making them here
```
BB gen <folder> "a night market seen from above" --provider openai --name market
BB gen <folder> "steam rising from a noodle bowl" --provider fal --video --seconds 5
```
Providers: `openai`, `gemini` (pictures); `fal`, `replicate` (pictures and video, any `--model`); `sdwebui`, `comfyui` (on the person's own computer, free). The key goes into the project's `.env`: `OPENAI_API_KEY`, `GEMINI_API_KEY`, `FAL_KEY`, `REPLICATE_API_TOKEN`. The film's look is added to the prompt by itself (`--look none` to stop that), and the source is written to `assets/CREDITS.md`. **It costs the person money**: say so and wait for a yes before each batch. Provider safety filters stay on. Model names change: if one is refused, look up the current one and pass `--model`.

## Prompts to paste elsewhere
**Backdrop**
```
Vertical 9:16 background, [PLACE] at [TIME], soft 3D clay render, rounded shapes, matte pastel materials, large softbox light, gentle contact shadows,
saturated [COLOUR A] and [COLOUR B], low horizon in the lower third, empty ground in front, no people, no text
```
**Object**
```
Single [OBJECT], front three-quarter view, soft 3D clay render, rounded, matte pastel material, softbox light, plain flat background, no text
```
**Video generators.** Render stills from this engine as first and last frames, and prompt only the movement. Put the result in `assets/` and use it as a `background`, a `video` prop, or on a `tv` or `phone` (`start`, `rate`, `loop`).

Don't prompt for existing characters, brands, living artists' styles or real people.

Ink look (`"look": {"style": "ink"}`): swap the clay words for "cartoon, thick dark plum ink outlines, three-tone cel shading".
