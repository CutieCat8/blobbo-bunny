# Helping out

Good first things to add, each a few lines: a prop (`engine/src/props.ts`), a place (`sets.ts`), a light mood (`light.ts`), a look (`looks.ts`), an act (`motion.ts`), a graphic (`graphics.tsx`), a sound (`tools/moresounds.py`), a Piper voice you have checked, or a film in `examples/`.

1. `bash install.sh`
2. Make the change, then `node engine/catalog.mjs` (names) and add the name to `references/film.md`.
3. Look at it: `python tools/bb.py stills <folder> 1` and put the picture in the pull request.
4. `npm run check --prefix engine` and `python -m unittest discover tests`.

House rules
- A frame is a pure function of time. No `Math.random()`, no clocks, nothing kept from the frame before.
- Shapes, textures and sounds are made by code. No downloaded models, samples or fonts without a licence that allows sharing them, noted in `CREDITS.md`.
- Original characters only. No brands, no existing cartoon or game characters, no imitation of a living artist or a named channel.
- Nothing from paid packs, even rewritten line by line.
- Error messages say what to do next.
