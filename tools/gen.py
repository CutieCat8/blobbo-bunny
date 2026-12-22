"""Pictures and clips from outside models. The person's own key, the provider's own safety rules, one file per call, and a line in assets/CREDITS.md saying where it came from.

  openai     OPENAI_API_KEY       pictures
  gemini     GEMINI_API_KEY       pictures
  fal        FAL_KEY              pictures and video (any model id on fal.ai)
  replicate  REPLICATE_API_TOKEN  pictures and video (any model id on replicate.com)
  sdwebui    no key               pictures, Stable Diffusion WebUI or Forge on this computer (SDWEBUI_URL)
  comfyui    no key               pictures or video, your own ComfyUI workflow exported as API json (COMFYUI_URL, COMFYUI_WORKFLOW with {prompt} in it)
"""
import base64, json, os, time, urllib.error, urllib.request
from pathlib import Path

LOOK = {"soft": "soft 3D clay render, rounded shapes, matte pastel materials, large softbox light", "clay": "stop-motion plasticine, visible fingerprints, miniature set", "real": "photorealistic, natural light, 35 mm lens", "lowpoly": "low-poly 3D, flat shaded facets",
        "paper": "layered cut-paper collage, visible paper fibre, small drop shadows", "flat": "flat vector illustration, clean shapes, bright limited palette", "ink": "cartoon, thick dark ink outlines, three-tone cel shading", "comic": "comic book panel, bold ink, halftone dots",
        "sketch": "pencil sketch on white paper, cross-hatching", "paint": "thick gouache brush strokes", "noir": "black and white film noir, hard side light, deep shadows", "neon": "dark synthwave scene, glowing neon edges", "pixel": "16-bit pixel art", "blueprint": "white line technical drawing on blueprint blue", "retro": "1980s VHS still", "ceramic": "glossy glazed ceramic figurines, studio light"}


class GenError(RuntimeError): pass


def call(url, body=None, headers=None, raw=False, timeout=300):
    h = {"User-Agent": "blobbo-bunny", **(headers or {})}
    if body is not None: h["Content-Type"] = "application/json"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode() if body is not None else None, h), timeout=timeout) as r:
            d = r.read(); return d if raw else json.loads(d)
    except urllib.error.HTTPError as e:
        t = e.read().decode(errors="replace")[:400]
        raise GenError({401: "the key was refused", 403: "the provider refused this request", 429: "too many requests, or out of credit"}.get(e.code, f"error {e.code}") + f": {t}") from None
    except urllib.error.URLError as e:
        raise GenError(f"could not reach {url.split('/')[2]}: {e.reason}") from None


def key(name):
    v = os.getenv(name)
    if not v: raise GenError(f"{name} is missing. Put it in the project's .env file (never in chat or in film.json).")
    return v


def first_url(o):
    """providers bury the file's address in different places"""
    if isinstance(o, str): return o if o.startswith(("http", "data:")) else None
    for v in (o.values() if isinstance(o, dict) else o if isinstance(o, list) else []):
        u = first_url(v)
        if u: return u


def openai(p, o):
    d = call(os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1") + "/images/generations", {"model": o.get("model") or "gpt-image-1", "prompt": p, "size": {"9:16": "1024x1536", "16:9": "1536x1024"}.get(o["shape"], "1024x1024"), **({"background": "transparent"} if o.get("cutout") else {})}, {"Authorization": "Bearer " + key("OPENAI_API_KEY")})["data"][0]
    return base64.b64decode(d["b64_json"]) if d.get("b64_json") else call(d["url"], raw=True)


def gemini(p, o):
    d = call(os.getenv("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta") + f"/models/{o.get('model') or 'gemini-2.5-flash-image'}:generateContent", {"contents": [{"parts": [{"text": f"{p}. Aspect ratio {o['shape']}."}]}]}, {"x-goog-api-key": key("GEMINI_API_KEY")})
    for c in d.get("candidates", []):
        for q in c.get("content", {}).get("parts", []):
            b = q.get("inlineData") or q.get("inline_data")
            if b: return base64.b64decode(b["data"])
    raise GenError("no picture came back" + (f" ({d['promptFeedback']})" if d.get("promptFeedback") else ""))


def wait(get, done, failed, every=3, limit=900):
    t = time.time()
    while time.time() - t < limit:
        d = get(); s = str(d.get("status", "")).lower()
        if s in done: return d
        if s in failed: raise GenError(f"the provider gave up: {d.get('error') or s}")
        time.sleep(every)
    raise GenError("still not finished after 15 minutes")


def fal(p, o):
    h, base = {"Authorization": "Key " + key("FAL_KEY")}, os.getenv("FAL_BASE_URL", "https://queue.fal.run"); m = o.get("model") or ("fal-ai/kling-video/v2.1/standard/text-to-video" if o["video"] else "fal-ai/flux/schnell")
    j = call(f"{base}/{m}", {"prompt": p, **({"aspect_ratio": o["shape"], "duration": str(o.get("seconds", 5))} if o["video"] else {"image_size": {"9:16": "portrait_16_9", "16:9": "landscape_16_9"}.get(o["shape"], "square_hd")})}, h)
    wait(lambda: call(j["status_url"], headers=h), ("completed",), ("failed", "error"), o.get("every", 3)); u = first_url(call(j["response_url"], headers=h))
    if not u: raise GenError("no file came back")
    return call(u, raw=True)


def replicate(p, o):
    h, m = {"Authorization": "Bearer " + key("REPLICATE_API_TOKEN")}, o.get("model") or ("minimax/video-01" if o["video"] else "black-forest-labs/flux-schnell")
    j = call(os.getenv("REPLICATE_BASE_URL", "https://api.replicate.com/v1") + f"/models/{m}/predictions", {"input": {"prompt": p, "aspect_ratio": o["shape"]}}, h)
    d = wait(lambda: call(j["urls"]["get"], headers=h), ("succeeded",), ("failed", "canceled"), o.get("every", 3)); u = first_url(d.get("output"))
    if not u: raise GenError("no file came back")
    return call(u, raw=True)


def sdwebui(p, o):
    w, h = {"9:16": (768, 1344), "16:9": (1344, 768)}.get(o["shape"], (1024, 1024))
    return base64.b64decode(call(os.getenv("SDWEBUI_URL", "http://127.0.0.1:7860") + "/sdapi/v1/txt2img", {"prompt": p, "width": w, "height": h, "steps": 28, "seed": o.get("seed", -1)})["images"][0])


def comfyui(p, o):
    base, f = os.getenv("COMFYUI_URL", "http://127.0.0.1:8188"), os.getenv("COMFYUI_WORKFLOW")
    if not f or not Path(f).is_file(): raise GenError("COMFYUI_WORKFLOW must point at a workflow saved with 'Export (API)', with {prompt} where the prompt goes")
    flow = json.loads(Path(f).read_text(encoding="utf-8").replace("{prompt}", json.dumps(p)[1:-1])); i = call(base + "/prompt", {"prompt": flow})["prompt_id"]; t = time.time()
    while time.time() - t < 1800:
        d = call(f"{base}/history/{i}").get(i)
        if d:
            for out in d.get("outputs", {}).values():
                for k in ("videos", "gifs", "images"):
                    for x in out.get(k, []): return call(f"{base}/view?" + urllib.parse.urlencode({"filename": x["filename"], "subfolder": x.get("subfolder", ""), "type": x.get("type", "output")}), raw=True)
            raise GenError("the workflow finished without a file")
        time.sleep(o.get("every", 2))
    raise GenError("ComfyUI did not finish in 30 minutes")


import urllib.parse
PROVIDERS = {"openai": openai, "gemini": gemini, "fal": fal, "replicate": replicate, "sdwebui": sdwebui, "comfyui": comfyui}
VIDEO = ("fal", "replicate", "comfyui")


def kind(b):
    return ".png" if b[:4] == b"\x89PNG" else ".jpg" if b[:2] == b"\xff\xd8" else ".webp" if b[8:12] == b"WEBP" else ".mp4" if b[4:8] == b"ftyp" else ".webm" if b[:4] == b"\x1aE\xdf\xa3" else ".gif" if b[:3] == b"GIF" else None


def make(prompt, project, provider, name=None, look=None, **o):
    if provider not in PROVIDERS: raise GenError(f"unknown provider '{provider}'. Choose: {', '.join(PROVIDERS)}")
    if o.get("video") and provider not in VIDEO: raise GenError(f"{provider} makes pictures only. For video use: {', '.join(VIDEO)}")
    full = prompt + (f", {LOOK[look]}" if look in LOOK else "") + ("" if o.get("video") else ", no text, no watermark"); data = PROVIDERS[provider](full, {"shape": "9:16", "video": False, **o}); ext = kind(data)
    if not ext: raise GenError("the provider sent something that is not a picture or a video")
    d = Path(project) / "assets"; d.mkdir(parents=True, exist_ok=True); stem = name or "gen"; n = 1; f = d / (stem + ext)
    while f.exists(): n += 1; f = d / f"{stem}-{n}{ext}"
    f.write_bytes(data)
    with open(d / "CREDITS.md", "a", encoding="utf-8") as c: c.write(f"- {f.name}: made with {provider}{' / ' + o['model'] if o.get('model') else ''}. Prompt: {prompt}\n")
    return f
