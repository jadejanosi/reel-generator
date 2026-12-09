"""
Victorian Reel generator: script in, finished vertical MP4 out.

    python pipeline/make_reel.py stories/vesalius.txt

Steps:
  1. Read the story file (title, subtitle, scenes).
  2. Find a public-domain / openly licensed archival image for every scene
     (Wikimedia Commons, The Metropolitan Museum of Art, Library of Congress)
     and record its credit and license.
  3. Narrate every scene with Kokoro TTS (runs locally, no account needed).
  4. Time every word with faster-whisper (runs locally) and line the timings
     up with the original script text, so captions are spelled correctly.
  5. Write public/reel.json and render with Remotion.
"""
from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
MODELS = ROOT / "models"
OUT = ROOT / "out"

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sources  # noqa: E402

ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"]


# ---------------------------------------------------------------- story file

def parse_story(path: Path) -> dict:
    """
    Format:
        TITLE: The Man Who Corrected Galen
        SUBTITLE: Andreas Vesalius & the Fabrica, 1543
        SERIES: Curiosities of Science        (optional)
        ISSUE: No. I                          (optional)
        VOICE: bm_george                      (optional)
        SEARCH: anatomy engraving             (optional fallback search for every scene)
        ---
        [search: anatomical drawing]
        Narration for scene one.
        ---
        Narration for scene two.
    """
    text = path.read_text(encoding="utf-8")
    blocks = [b.strip() for b in re.split(r"^\s*---\s*$", text, flags=re.M)]
    header, scene_blocks = blocks[0], [b for b in blocks[1:] if b]
    meta = {"series": "Curiosities of Science", "issue": "No. I", "voice": "bm_george", "search": ""}
    for line in header.splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = v.strip()
    if "title" not in meta:
        raise SystemExit("The story file needs a TITLE: line at the top.")
    scenes = []
    for b in scene_blocks:
        m = re.search(r"\[search:\s*(.+?)\]", b, flags=re.I)
        search = m.group(1).strip() if m else ""
        narration = re.sub(r"\[search:.*?\]", "", b, flags=re.I).strip()
        narration = re.sub(r"\s+", " ", narration)
        if narration:
            scenes.append({"text": narration, "search": search})
    if not scenes:
        raise SystemExit("The story file has no scenes. Separate scenes with a line containing only ---")
    meta["scenes"] = scenes
    return meta


# ---------------------------------------------------------------- narration

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def two_digits(n: int) -> str:
    if n < 20:
        return ONES[n]
    t, o = divmod(n, 10)
    return TENS[t] + ("-" + ONES[o] if o else "")


def say_year(y: int) -> str:
    hi, lo = divmod(y, 100)
    if lo == 0:
        return f"{two_digits(hi)} hundred"
    if lo < 10:
        return f"{two_digits(hi)} oh {ONES[lo]}"
    return f"{two_digits(hi)} {two_digits(lo)}"


def speakable(text: str) -> str:
    """Make years sound like a narrator says them: 1543 -> fifteen forty-three."""
    text = re.sub(r"\b(1[0-9]{3})s\b", lambda m: say_year(int(m.group(1))) + "s", text)
    text = re.sub(r"\b(1[0-9]{3})\b", lambda m: say_year(int(m.group(1))), text)
    return text.replace("&", "and")


def narrate(scenes: list[dict], voice: str, speed: float, workdir: Path) -> tuple[Path, list[tuple[float, float]]]:
    import numpy as np
    import soundfile as sf
    from kokoro_onnx import Kokoro

    kokoro = Kokoro(str(MODELS / "kokoro-v1.0.onnx"), str(MODELS / "voices-v1.0.bin"))
    lang = "en-gb" if voice.startswith("b") else "en-us"
    sr = 24000
    lead = np.zeros(int(0.25 * sr), dtype=np.float32)
    gap = np.zeros(int(0.45 * sr), dtype=np.float32)
    pieces, spans, t = [lead], [], len(lead) / sr
    for i, sc in enumerate(scenes):
        print(f"  narrating scene {i + 1}/{len(scenes)}")
        samples, sr = kokoro.create(speakable(sc["text"]), voice=voice, speed=speed, lang=lang)
        samples = samples.astype(np.float32)
        sf.write(workdir / f"scene_{i:02d}.wav", samples, sr)
        start = t
        t += len(samples) / sr
        spans.append((start, t))
        pieces.append(samples)
        pieces.append(gap)
        t += len(gap) / sr
    audio = np.concatenate(pieces)
    peak = float(np.max(np.abs(audio))) or 1.0
    audio = audio / peak * 0.89
    out = workdir / "narration.wav"
    sf.write(out, audio, sr)
    return out, spans


def paced_timing(scenes: list[dict], wpm: float) -> tuple[list[tuple[float, float]], list[dict]]:
    """For silent videos: give each scene as long as it takes to read aloud at the given pace."""
    per_word = 60.0 / wpm
    t, spans, words = 0.4, [], []
    for sc in scenes:
        start = t
        for tok in sc["text"].split():
            d = per_word * (1.0 + 0.04 * max(0, len(tok) - 6))
            words.append({"text": tok, "start": round(t, 3), "end": round(t + d, 3)})
            t += d
            if re.search(r"[.!?]$", tok):
                t += 0.35
            elif re.search(r"[,;:]$", tok):
                t += 0.15
        spans.append((start, t))
        t += 0.6
    return spans, words


# ---------------------------------------------------------------- word timing

def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9]", "", w.lower())


def transcribe_words(model, wav: Path) -> list[dict]:
    import soundfile as sf

    tmp = wav.with_suffix(".16k.wav")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-ar", "16000", "-ac", "1", str(tmp)], check=True)
    audio, _ = sf.read(tmp, dtype="float32")
    segments, _ = model.transcribe(audio, word_timestamps=True, language="en", beam_size=5)
    words = []
    for seg in segments:
        for w in seg.words or []:
            words.append({"text": w.word.strip(), "start": float(w.start), "end": float(w.end)})
    return words


def align(script_text: str, heard: list[dict], span: tuple[float, float]) -> list[dict]:
    """Give every word of the script a start/end time, using Whisper's timings where words match."""
    tokens = script_text.split()
    start0, end0 = span
    dur = end0 - start0
    times: list[list[float] | None] = [None] * len(tokens)
    a = [norm(t) for t in tokens]
    b = [norm(w["text"]) for w in heard]
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            h = heard[blk.b + k]
            times[blk.a + k] = [h["start"], h["end"]]
    # Fill gaps (numbers, names Whisper misspelled) by spreading them evenly by length.
    i = 0
    while i < len(tokens):
        if times[i] is not None:
            i += 1
            continue
        j = i
        while j < len(tokens) and times[j] is None:
            j += 1
        left = times[i - 1][1] if i > 0 else 0.0
        right = times[j][0] if j < len(tokens) else dur
        if right <= left:
            right = left + 0.25 * (j - i)
        weights = [max(1, len(a[k])) for k in range(i, j)]
        total = sum(weights)
        cur = left
        for k, wgt in zip(range(i, j), weights):
            d = (right - left) * wgt / total
            times[k] = [cur, cur + d]
            cur += d
        i = j
    return [{"text": tok, "start": round(start0 + s, 3), "end": round(start0 + e, 3)} for tok, (s, e) in zip(tokens, times)]


# ---------------------------------------------------------------- main

def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60] or "reel"


def main() -> None:
    ap = argparse.ArgumentParser(description="Make a Victorian-style vertical Reel from a story file.")
    ap.add_argument("story", type=Path)
    ap.add_argument("--speed", type=float, default=0.92, help="narration speed (1.0 = normal)")
    ap.add_argument("--no-render", action="store_true", help="prepare everything but skip the video render")
    ap.add_argument("--voice", action="store_true", help="add AI narration (Kokoro) instead of a silent video")
    ap.add_argument("--captions", action="store_true", help="burn in captions (on by default only with --voice)")
    ap.add_argument("--wpm", type=float, help="your reading pace in words per minute for silent videos")
    args = ap.parse_args()
    cfg = json.loads((ROOT / "config.json").read_text()) if (ROOT / "config.json").exists() else {}
    use_voice = args.voice or cfg.get("narration", False)
    use_captions = args.captions or cfg.get("captions", False) or use_voice
    wpm = args.wpm or cfg.get("words_per_minute", 150)

    story = parse_story(args.story)
    slug = slugify(story["title"])
    asset_dir = PUBLIC / "reel"
    if asset_dir.exists():
        shutil.rmtree(asset_dir)
    asset_dir.mkdir(parents=True)
    OUT.mkdir(exist_ok=True)

    print("1/4  Finding archival images")
    used: set[str] = set()
    picks = []
    for i, sc in enumerate(story["scenes"]):
        queries = [q for q in [sc["search"], story.get("search", ""), story["title"]] if q]
        pick = sources.find_image(queries, used, asset_dir, f"plate_{i:02d}")
        if pick:
            used.add(pick["id"])
            print(f"  scene {i + 1}: {pick['title'][:70]}  [{pick['source']}, {pick['license']}]")
        else:
            print(f"  scene {i + 1}: no image found, the plate will stay blank")
        picks.append(pick)

    if use_voice:
        print("2/4  Narrating with Kokoro (local)")
        wav, spans = narrate(story["scenes"], story["voice"], args.speed, asset_dir)

        print("3/4  Timing captions with Whisper (local)")
        os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
        from faster_whisper import WhisperModel

        model = WhisperModel("base.en", device="cpu", compute_type="int8", download_root=str(MODELS / "whisper"))
        words = []
        for i, sc in enumerate(story["scenes"]):
            heard = transcribe_words(model, asset_dir / f"scene_{i:02d}.wav")
            words += align(sc["text"], heard, spans[i])
    else:
        print(f"2/4  Silent video: timing each plate to a reading pace of {wpm:.0f} words per minute")
        spans, words = paced_timing(story["scenes"], wpm)
        print("3/4  (no narration or Whisper needed)")
    if not use_captions:
        words = []

    total = spans[-1][1] + 0.6
    scenes = []
    for i, (sc, pick) in enumerate(zip(story["scenes"], picks)):
        start = 0.0 if i == 0 else spans[i][0] - 0.2
        end = total if i == len(spans) - 1 else spans[i + 1][0] - 0.2
        scenes.append(
            {
                "start": round(start, 3),
                "end": round(end, 3),
                "image": f"reel/{pick['file']}" if pick else None,
                "width": pick["width"] if pick else 0,
                "height": pick["height"] if pick else 0,
                "figure": f"Fig. {ROMAN[i % len(ROMAN)]}.",
                "caption": sources.short_caption(pick) if pick else "",
                "credit": f"{pick['source']} · {pick['license']}" if pick else "",
            }
        )
    used_sources = sorted({p["source"] for p in picks if p})
    props = {
        "series": story["series"],
        "issue": story["issue"],
        "title": story["title"],
        "subtitle": story.get("subtitle", ""),
        "audio": "reel/narration.wav" if use_voice else None,
        "durationSeconds": round(total, 3),
        "scenes": scenes,
        "words": words,
        "sources": used_sources or ["public archives"],
    }
    (PUBLIC / "reel.json").write_text(json.dumps(props, indent=2), encoding="utf-8")

    credits = OUT / f"{slug}-credits.txt"
    lines = [f"{story['title']}\n", "Image credits (paste into your Instagram caption or keep for your records)\n"]
    for i, p in enumerate(picks):
        if p:
            lines.append(
                f"Fig. {ROMAN[i % len(ROMAN)]}. {p['title']}"
                + (f", {p['creator']}" if p.get("creator") else "")
                + (f", {p['date']}" if p.get("date") else "")
                + f". {p['source']}. License: {p['license']}. {p['page']}"
            )
    if use_voice:
        lines.append("\nNarration: Kokoro-82M text-to-speech (Apache 2.0 license).")
    else:
        lines.append("\nVoiceover cue sheet (when each plate appears, so you can match your reading):")
        for i, (sc, (a, _)) in enumerate(zip(story["scenes"], spans)):
            lines.append(f"  {int(a // 60)}:{a % 60:04.1f}  Fig. {ROMAN[i % len(ROMAN)]}.  {sc['text']}")
    credits.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"     credits written to {credits}")

    if args.no_render:
        print("Skipping render (--no-render).")
        return

    print("4/4  Rendering video with Remotion")
    out_file = OUT / f"{slug}.mp4"
    npx = "npx.cmd" if os.name == "nt" else "npx"
    cmd = [npx, "remotion", "render", "src/index.ts", "VictorianReel", str(out_file), "--props=public/reel.json"]
    if os.environ.get("REMOTION_BROWSER"):
        cmd.append(f"--browser-executable={os.environ['REMOTION_BROWSER']}")
    subprocess.run(cmd, cwd=ROOT, check=True)
    print(f"\nDone. Your Reel is at: {out_file}")


if __name__ == "__main__":
    main()
