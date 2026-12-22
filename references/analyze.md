# Learning from a reference clip

Goal: take the *method*, not the content.

1. Get the file from the person. Don't download from a platform for them. If a browser tool can play the page, looking there is fine.
2. `BB analyze clip.mp4 --lang th --split` writes `report.html`, `sheet.jpg` and `shots.json`: every shot with its length, camera move, colours, brightness and words, plus loudness, tempo and how many cuts land on the beat. **Look at the sheet.** `--split` also separates `voice.wav` and `music.wav` (free, offline after a 34 MB download) and reads the words from the voice alone. Dissolves are missed, and a camera move inside a crowd is a guess.
3. Write down, with times: the hook; what changes in each shot; where the turn comes; how the end connects to the start; caption style; average shot length.
4. Read the shot pictures yourself for text on screen, light (where it comes from, hard or soft, colour) and lens (wide or long, what is blurred). Put it in a table, one row a shot: time, picture, camera, light, text, sound, what it does for the story. If the person wants to film it for real, add: place, props, where the light and phone go, what to say. If they want to generate it, add one prompt per shot for `BB gen`.
5. How was it made: filmed, 3D, 2D, AI video, screen recording? Evidence of AI video: objects that change shape, hands, garbled text, details that differ after a cut. A stable set seen from many angles suggests real 3D. Give your confidence. **"Not sure" is a valid answer.**
6. Name the one mechanism that makes it work, in a sentence.
7. `BB remake <analysis folder> <new folder>` gives an empty film with the same shot lengths and camera moves.
8. Make something new with that mechanism: other world, other characters, other jokes, own words. Tell the person what you kept and what you changed.

For a fuller forensic report with a studio page, rea-video is a separate open-source tool: https://github.com/JuneYaooo/rea-video
