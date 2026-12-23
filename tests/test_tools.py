"""python -m unittest discover tests : everything that can be checked without a voice model or a graphics card."""
import base64, http.server, json, os, shutil, subprocess, sys, tempfile, threading, unittest
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]; sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tools/vendor")]
import analyze, bb, channel, character, gen, soundbank, timeline, voice

SRT = "\n\n".join(f"{i}\n00:0{a // 60}:{a % 60:02}.000 --> 00:0{b // 60}:{b % 60:02}.000\n{t}" for i, (a, b, t) in enumerate([
    (0, 4, "Why does this cat own seven buildings?"), (4, 9, "Nobody signed the papers."), (9, 11, "um"), (15, 22, "The first building was a mistake"), (22, 30, "The first building was a mistake by a tired clerk."),
    (40, 52, "Then the rent started coming in."), (52, 66, "Tenants paid in tuna."), (75, 90, "The tax office finally asked one question."), (90, 104, "Who is the landlord?")], 1))


class Case(unittest.TestCase):
    def setUp(self): self.d = Path(tempfile.mkdtemp()); self.addCleanup(shutil.rmtree, self.d, True)
    def film(self, *scenes, **k):
        (self.d / "film.json").write_text(json.dumps({"title": "t", "voice": {"provider": "silent"}, "cast": [{"id": "a"}, {"id": "b", "species": "cat"}], "scenes": list(scenes), **k}), encoding="utf-8"); return self.d
    def tl(self): return json.loads((self.d / "build/public/timeline.json").read_text(encoding="utf-8"))


class Films(Case):
    def test_styles_people_ask_for_by_name(self):
        for name in ("claymation", "toy-bricks", "pixel-art", "comic-book", "3d-animation", "anime", "low-poly", "cartoon", "storybook", "flat-vector"):
            timeline.validate({"look": {"style": name}, "cast": [{"id": "a", "style": "person", "outfit": "coat"}], "scenes": [{"set": "workroom", "look": name, "actors": [{"id": "a"}], "camera": [{"on": "a", "move": "drone"}]}]}, Path("."))
        with self.assertRaises(timeline.FilmError): timeline.validate({"scenes": [{"look": "clayy"}]}, Path("."))

    def test_eyebrows_say_what_the_mood_says(self):
        """angry must pull the inner ends down, worried must lift them: it was the wrong way round once"""
        src = (ROOT / "engine/src/soft.ts").read_text(encoding="utf-8")
        self.assertIn("Math.PI / 2 - e.s * inner;", src); self.assertIn('m === "angry" ? -0.5', src)

    def test_finishes_are_checked_and_reach_piles(self):
        film = {"cast": [{"id": "a", "finish": "gold"}], "scenes": [{"props": [{"kind": "box", "finish": "gould"}], "piles": [{"kind": "crate", "count": 2, "finish": "ice"}]}]}
        with self.assertRaises(timeline.FilmError) as e: timeline.validate(film, Path("."))
        self.assertIn("gold", str(e.exception)); self.assertNotIn("cast a", str(e.exception))
        self.assertEqual({q["finish"] for q in timeline.piles(film["scenes"][0])}, {"ice"})

    def test_every_example_builds(self):
        for e in sorted((ROOT / "examples").iterdir()):
            with self.subTest(e.name):
                p = self.d / e.name; shutil.copytree(e, p); f = json.loads((p / "film.json").read_text(encoding="utf-8"))
                f["voice"] = {"provider": "silent"}
                for c in f.get("cast", []): c.pop("voice", None)
                for s in f["scenes"]:
                    for ln in s.get("lines", []): ln.pop("voice", None)
                (p / "film.json").write_text(json.dumps(f, ensure_ascii=False), encoding="utf-8"); r = timeline.build(p); self.assertGreater(r["seconds"], 3)

    def test_mistakes_are_named_and_a_fix_is_offered(self):
        self.film({"set": "stret", "light": "goldn", "actors": [{"id": "zed"}], "props": [{"kind": "tuktuc"}], "camera": [{"shot": "closs", "on": "nobody"}], "show": [{"kind": "barz"}]})
        with self.assertRaises(timeline.FilmError) as e: timeline.build(self.d)
        for w in ("'street'", "'golden'", "'zed' is not in cast", "'tuktuk'", "'close'", "'nobody'", "'bars'"): self.assertIn(w, str(e.exception))

    def test_times_follow_words(self):
        self.film({"lines": [{"who": "a", "text": "one two three boom"}], "actors": [{"id": "a"}], "fx": [{"kind": "explosion", "at": "word:boom+0.1"}], "light": ["day", {"use": "night", "at": "word:three", "glide": .5}]})
        timeline.build(self.d); s = self.tl()["scenes"][0]; w = {x["w"].strip(): x["a"] for c in self.tl()["caps"] for x in c["w"]}
        self.assertAlmostEqual(s["fx"][0]["at"], w["boom"] + .1, 2); self.assertAlmostEqual(s["light"][1]["at"], w["three"], 2)

    def test_thai_line_becomes_captions_and_mouths(self):
        self.film({"lines": [{"who": "a", "text": "ลุงคนนี้เติมทุเรียนแทนน้ำมัน"}], "actors": [{"id": "a"}]}); timeline.build(self.d); t = self.tl()
        self.assertEqual("".join(w["w"] for c in t["caps"] for w in c["w"]).strip(), "ลุงคนนี้เติมทุเรียนแทนน้ำมัน"); self.assertIn("a", t["mouths"]); self.assertIn("-->", (self.d / "build/captions.srt").read_text(encoding="utf-8"))

    def test_video_in_a_scene_becomes_numbered_frames(self):
        self.film({"dur": 1, "props": [{"kind": "tv", "src": "v.mp4"}]}); (self.d / "assets").mkdir()
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=s=320x180:d=2:r=24", str(self.d / "assets/v.mp4")], check=True); timeline.build(self.d)
        self.assertGreaterEqual(self.tl()["videos"]["v.mp4"]["n"], 30); self.assertTrue((self.d / "build/public/assets/_v/v.mp4/00001.jpg").is_file())


class Physics(Case):
    def run_twice(self, s):
        out = []
        for _ in range(2): self.film(s); timeline.build(self.d); out.append(self.tl()["scenes"][0]["baked"])
        self.assertEqual(out[0], out[1], "the same film must fall the same way every time"); return out[0]

    def test_things_fall_land_and_make_a_sound(self):
        b = self.run_twice({"dur": 2, "props": [{"kind": "crate", "at": [0, 3, 0], "body": "dynamic"}]}); p = b["bodies"][0]["p"]
        self.assertAlmostEqual(p[1], 3, 2); self.assertLess(abs(p[-6]), .05); self.assertTrue(b["hits"])

    def test_dominoes_all_go_down(self):
        b = self.run_twice({"dur": 4, "piles": [{"kind": "domino", "count": 8, "at": [0, 0], "face": 0, "gap": .42}], "props": [{"kind": "ball", "at": [0, .4, -1.6], "scale": .7, "body": {"push": [0, .5, 5], "mass": 20}}]})
        lying = [abs(1 - 2 * (r["p"][-4] ** 2 + r["p"][-2] ** 2)) < .75 for r in b["bodies"][1:]]; self.assertTrue(all(lying), lying)

    def test_breaking_leaves_pieces(self):
        b = self.run_twice({"dur": 2, "props": [{"kind": "bottle", "at": [0, 3, 0], "body": {"break": 2}}]}); self.assertGreater(sum("piece" in r for r in b["bodies"]), 3); self.assertIn("glass", [h["kind"] for h in b["hits"]])

    def test_explosion_throws_things(self):
        b = self.run_twice({"dur": 1.5, "props": [{"kind": "crate", "at": [1, 0, 0], "body": "dynamic"}], "fx": [{"kind": "explosion", "at": .3, "on": [0, 0, 0]}]}); self.assertGreater(b["bodies"][0]["p"][-7], 1.5)


class Audit(Case):
    def look(self, s, **k): self.film(s, **k); timeline.build(self.d); bb.audit(type("A", (), {"folder": str(self.d)})); return json.loads((self.d / "build/audit.json").read_text(encoding="utf-8"))
    LINE = {"lines": [{"who": "a", "text": "this sentence takes a little while to say out loud"}]}
    def test_finds_a_speaker_outside_the_picture(self): self.assertTrue(any("without a face" in x["what"] for x in self.look({**self.LINE, "actors": [{"id": "a", "at": [6, 0]}], "camera": [{"shot": "close", "on": [0, 0, 0]}]})))
    def test_finds_a_turned_back(self): self.assertTrue(any("facing away" in x["what"] for x in self.look({**self.LINE, "actors": [{"id": "a", "face": 180}], "camera": [{"shot": "medium", "on": "a"}]})))
    def test_is_quiet_about_a_good_scene(self): self.assertEqual(self.look({**self.LINE, "actors": [{"id": "a"}], "camera": [{"shot": "medium", "on": "a"}, {"shot": "close", "on": "a", "angle": 35, "at": 2}]}), [])


class Sound(Case):
    def test_every_sound_and_mood_is_audible(self):
        for n in soundbank.names():
            x = soundbank.get(n); self.assertTrue(np.isfinite(x).all() and np.sqrt((x ** 2).mean()) > .003, n)
        for m in soundbank.MOODS: self.assertGreater(float(np.sqrt((soundbank.music(m, 5) ** 2).mean())), .01, m)

    def test_characters_move_the_melody(self):
        try: import pyworld as pw
        except ImportError: self.skipTest("pyworld")
        sr = 24000; t = np.arange(sr) / sr; x = sum(np.sin(2 * np.pi * 220 * k * t) / k for k in range(1, 20)).astype(np.float32) * .2
        for n in ("man", "girl"):
            m = character.CHARACTERS[n]; f, _ = pw.harvest(character.change(x, sr, *m[:5]).astype(np.float64), sr); self.assertAlmostEqual(float(np.median(f[f > 0])), 220 * m[0], delta=12)


class Channel(Case):
    def cs(self): f = self.d / "s.srt"; f.write_text(SRT, encoding="utf-8"); return channel.cues(f)
    def test_chapters_follow_the_rules(self):
        c = channel.chapters(self.cs()); t = [x for x, _ in c]; self.assertEqual(t[0], 0); self.assertGreaterEqual(len(t), 3); self.assertTrue(all(b - a >= 10 for a, b in zip(t, t[1:])))
    def test_trim_finds_all_three_kinds(self): self.assertEqual({k for *_, k, _ in [(a, b, k, t) for a, b, k, t in channel.trim(self.cs())]}, {"silence", "filler", "said twice, keep the second"})
    def test_title_and_thumbnail_must_differ(self): self.assertTrue(any("both say" in n for n in channel.title(["The cat that owned 7 buildings"], "cat buildings")[0][2]))
    def test_retention_names_the_cliff(self):
        f = self.d / "r.csv"; f.write_text("pos,watch\n" + "\n".join(f"{i},{100 - i * .4 - (18 if i > 50 else 0)}" for i in range(0, 101, 2)), encoding="utf-8"); r = channel.retention(f, self.cs()); self.assertEqual(len(r["cliffs"]), 1); self.assertAlmostEqual(r["cliffs"][0][0], 52, delta=2)
    def test_outliers_are_measured_against_their_own_channel(self):
        v = [{"channel": "big", "title": f"b{i}", "views": 900000} for i in range(5)] + [{"channel": "small", "title": f"s{i}", "views": 1000} for i in range(4)] + [{"channel": "small", "title": "hit", "views": 9000}]
        self.assertEqual([x["title"] for _, x in channel.outliers(v)[0]], ["hit"])
    def test_shorts_do_not_overlap(self): s = sorted(channel.shorts(self.cs()), key=lambda x: x[1]); self.assertTrue(s and all(a[2] <= b[1] for a, b in zip(s, s[1:])))
    def test_a_greeting_scores_lower(self): self.assertLess(bb.hook_score("สวัสดีครับ วันนี้เราจะมาคุยกัน")[0], bb.hook_score("ทำไมลุงคนนี้ถึงเติมทุเรียน 3 ลูกแทนน้ำมัน")[0])


class Learn(Case):
    def test_cuts_are_found(self):
        v = self.d / "c.mp4"; subprocess.run(["ffmpeg", "-v", "error", *sum((["-f", "lavfi", "-i", f"testsrc2=s=270x480:d=1.5:r=30,hue=h={h}"] for h in (0, 120, 240)), []), "-filter_complex", "concat=n=3", str(v)], check=True)
        f, fps, W, H, dur, _ = analyze._frames(v); c = [round(x / fps, 1) for x in analyze.cuts(f, fps)]; self.assertEqual(c, [0, 1.5, 3.0]); self.assertEqual((W, H), (270, 480))


class Fake(http.server.BaseHTTPRequestHandler):
    PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
    def log_message(self, *_): pass
    def out(self, d, code=200): self.send_response(code); self.end_headers(); self.wfile.write(d if isinstance(d, bytes) else json.dumps(d).encode())
    def do_GET(self):
        u = f"http://127.0.0.1:{self.server.server_port}"
        self.out(self.PNG if "file" in self.path else {"status": "COMPLETED"} if "status" in self.path else {"images": [{"url": u + "/file.png"}]} if "result" in self.path else {"status": "succeeded", "output": [u + "/file.png"]})
    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length", 0))); u = f"http://127.0.0.1:{self.server.server_port}"; b = base64.b64encode(self.PNG).decode()
        if self.headers.get("Authorization", "").endswith("bad"): return self.out({"error": "no"}, 401)
        self.out({"data": [{"b64_json": b}]} if "generations" in self.path else {"candidates": [{"content": {"parts": [{"inlineData": {"data": b}}]}}]} if "generateContent" in self.path else {"images": [b]} if "txt2img" in self.path else {"urls": {"get": u + "/poll"}} if "predictions" in self.path else {"status_url": u + "/status", "response_url": u + "/result"})


class Generate(Case):
    def setUp(self):
        super().setUp(); s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fake); threading.Thread(target=s.serve_forever, daemon=True).start(); self.addCleanup(s.server_close); self.addCleanup(s.shutdown); u = f"http://127.0.0.1:{s.server_port}"
        old = dict(os.environ); self.addCleanup(lambda: (os.environ.clear(), os.environ.update(old))); os.environ.update({k: u for k in ("OPENAI_BASE_URL", "GEMINI_BASE_URL", "FAL_BASE_URL", "REPLICATE_BASE_URL", "SDWEBUI_URL")}); os.environ.update({k: "good" for k in ("OPENAI_API_KEY", "GEMINI_API_KEY", "FAL_KEY", "REPLICATE_API_TOKEN")})
    def test_every_provider_saves_a_file_and_a_credit(self):
        for p in ("openai", "gemini", "fal", "replicate", "sdwebui"): f = gen.make("a mango", self.d, p, p, every=.01); self.assertEqual(f.suffix, ".png"); self.assertIn(p, (self.d / "assets/CREDITS.md").read_text(encoding="utf-8"))
    def test_a_refused_key_is_explained_and_never_printed(self):
        os.environ["OPENAI_API_KEY"] = "secret-bad"
        with self.assertRaises(gen.GenError) as e: gen.make("x", self.d, "openai")
        self.assertIn("key was refused", str(e.exception)); self.assertNotIn("secret-bad", str(e.exception))
    def test_a_missing_key_points_at_env(self):
        del os.environ["FAL_KEY"]
        with self.assertRaises(gen.GenError) as e: gen.make("x", self.d, "fal")
        self.assertIn(".env", str(e.exception))


class Repo(unittest.TestCase):
    def test_catalogue_matches_the_engine(self):
        f = ROOT / "engine/catalog.json"; old = f.read_text(encoding="utf-8")
        try: subprocess.run(["node", str(ROOT / "engine/catalog.mjs")], check=True, capture_output=True); self.assertEqual(json.loads(f.read_text(encoding="utf-8")), json.loads(old), "run: node engine/catalog.mjs")
        finally: f.write_text(old, encoding="utf-8", newline="\n")
    def test_guides_name_only_real_things(self):
        import re
        t = (ROOT / "references/film.md").read_text(encoding="utf-8"); c = json.loads((ROOT / "engine/catalog.json").read_text(encoding="utf-8"))
        for k in ("looks", "moods", "shots", "moves", "weather", "sets", "props", "acts", "fx", "graphics", "species"):
            miss = [n for n in c[k] if not re.search(rf"(?<![\w-]){re.escape(n)}(?![\w-])", t)]; self.assertFalse(miss, f"{k} missing from references/film.md: {miss}")


if __name__ == "__main__": unittest.main()
