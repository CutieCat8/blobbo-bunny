# Learning from a reference clip

Goal: take the *method*, not the content.

1. Get the file from the person. Don't download from a platform for them. If a browser tool can play the page, looking there is fine.
2. `BB analyze clip.mp4 --lang th` writes `report.html`, `sheet.jpg` and `shots.json`: every shot with its length, camera move, colours, brightness and words, plus loudness, tempo and how many cuts land on the beat. **Look at the sheet.** Dissolves are missed, and a camera move inside a crowd is a guess.
3. Write down, with times: the hook; what changes in each shot; where the turn comes; how the end connects to the start; caption style; average shot length.
4. How was it made: filmed, 3D, 2D, AI video, screen recording? Evidence of AI video: objects that change shape, hands, garbled text, details that differ after a cut. A stable set seen from many angles suggests real 3D. Give your confidence. **"Not sure" is a valid answer.**
5. Name the one mechanism that makes it work, in a sentence.
6. `BB remake <analysis folder> <new folder>` gives an empty film with the same shot lengths and camera moves.
7. Make something new with that mechanism: other world, other characters, other jokes, own words. Tell the person what you kept and what you changed.

For deeper forensics (separated voice and music, on-screen text timing, lighting set-ups for filming, a prompt per shot), rea-video is a separate open-source tool: https://github.com/JuneYaooo/rea-video
