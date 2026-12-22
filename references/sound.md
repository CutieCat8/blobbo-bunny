# Sound

`BB sfx list` prints every name. `BB sfx demo` writes one file with all of them in order.

Everything built in is synthesised, so it is free to use anywhere. A file in `sounds/` with the same name replaces the built-in.

**Placing.** `{"name": "boom", "at": "word:ระเบิด", "gain": -4}`. `gain` is in dB. Things with a physics `body` make their own impact sounds. Put a hit exactly on its word; start a `riser` about 2 s before the moment, a `whoosh` about 0.1 s before a cut.

| Moment | Try |
|---|---|
| appears, small gag | pop, boing, click, ding |
| falls, lands, hit | drop then thud, punch, crack |
| money, win | coin, success, applause |
| fails, awkward | fail, error, scratch, crickets |
| tension | riser, heartbeat, tick, creak |
| big | boom, bigboom, rocket, drum_hit |
| place | birds, wind, rain, crickets, engine, ocean, city, crowd, fire, underwater, space |
| comedy | rimshot, sad_trombone, tada, spring, honk, record_stop, slide_down |
| suspense | suspense, dundun, stinger, clock, thunder |
| screens | keyboard, notification, message, ringtone, levelup, gameover, cash |
| animals | meow, bark, moo, rooster, quack, frog, elephant, monster |
| Thai | ranat, ching, tuktuk |

Don't use a place sound under every scene. The voice should win; the mix already lowers music while someone speaks and sets the clip to about -14 LUFS.

**Music.** `"music": {"mood": "playful", "gain": 0, "seed": 1}`. Moods: playful, mystery, epic, chill, chase, lofi, spooky, heroic, sad, thai, synthwave, corporate, circus, arcade, lullaby, none. Change `seed` for another tune. For your own track: `{"mood": "file", "src": "track.mp3"}` with the file in `assets/`.

## Adding free packs
"Free to download" is not "free to redistribute". Look for **CC0** (no credit needed) or CC-BY (credit needed). Avoid NC for anything that earns money.
- kenney.nl (audio packs), opengameart.org (filter by CC0), freesound.org (filter by Creative Commons 0; needs an account)

The person downloads the pack, then:
```
BB sfx import ~/Downloads/pack.zip --credit "Pack name, CC0, https://..."
```
Don't commit sounds to a public repository unless their licence allows redistribution.
