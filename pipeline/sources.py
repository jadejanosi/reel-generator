"""
Archival image search with license checks.

Every image returned is either public domain / CC0 or carries a license
that allows commercial reuse with attribution (CC BY, CC BY-SA). Images with
NonCommercial or NoDerivatives terms, or unclear rights, are skipped.

Sources, tried in this order:
  * Wikimedia Commons  (MediaWiki API; license read from each file's metadata)
  * The Metropolitan Museum of Art Open Access  (only objects flagged isPublicDomain, released CC0)
  * Library of Congress Prints & Photographs  (only items marked "No known restrictions on publication")
"""
from __future__ import annotations

import html
import io
import json
import os
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

CONFIG = Path(__file__).resolve().parent.parent / "config.json"
_cfg = json.loads(CONFIG.read_text()) if CONFIG.exists() else {}
CONTACT = _cfg.get("contact", "").strip()
# Wikimedia asks automated tools to identify themselves with a descriptive User-Agent.
USER_AGENT = "VictorianReelGenerator/0.1 (personal video tool" + (f"; {CONTACT}" if CONTACT else "") + ")"
SOURCE_ORDER = _cfg.get("sources", ["wikimedia", "met", "loc"])
MIN_SIDE = 700  # smallest acceptable short side, in pixels
MAX_SIDE = 2000  # downloaded images are resized to this long side


def _get(url: str, timeout: int = 30, raw: bool = False):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read()
    return data if raw else json.loads(data)


def _strip_html(s: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


# ------------------------------------------------------------ Wikimedia

OK_LICENSE = re.compile(r"^(public domain|pd|cc0|cc[- ]by(-sa)?[- ]?\d|cc[- ]by(-sa)?$|no restrictions)", re.I)
BAD_LICENSE = re.compile(r"(nc|nd|noncommercial|noderiv|fair use|copyrighted)", re.I)


def search_wikimedia(query: str, limit: int = 20) -> list[dict]:
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": f"{query} filetype:bitmap",
        "gsrnamespace": "6",
        "gsrlimit": str(limit),
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": str(MAX_SIDE),
    }
    data = _get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params))
    pages = sorted((data.get("query") or {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        ii = (p.get("imageinfo") or [{}])[0]
        if ii.get("mime") not in ("image/jpeg", "image/png", "image/tiff"):
            continue
        meta = ii.get("extmetadata", {})
        lic = _strip_html(meta.get("LicenseShortName", {}).get("value", ""))
        if not lic or BAD_LICENSE.search(lic) or not OK_LICENSE.search(lic):
            continue
        title = _strip_html(meta.get("ObjectName", {}).get("value", "")) or p["title"].replace("File:", "").rsplit(".", 1)[0]
        out.append(
            {
                "id": f"wikimedia:{p['pageid']}",
                "source": "Wikimedia Commons",
                "title": title,
                "creator": _strip_html(meta.get("Artist", {}).get("value", ""))[:120],
                "date": _strip_html(meta.get("DateTimeOriginal", {}).get("value", ""))[:40],
                "license": lic,
                "page": ii.get("descriptionurl", ""),
                "url": ii.get("thumburl") or ii.get("url"),
                "width": ii.get("width", 0),
                "height": ii.get("height", 0),
            }
        )
    return out


# ------------------------------------------------------------ The Met

def search_met(query: str, limit: int = 25) -> list[dict]:
    q = urllib.parse.urlencode({"q": query, "hasImages": "true", "limit": str(limit)})
    ids = _get(f"https://collectionapi.metmuseum.org/public/collection/v1.1/search?{q}").get("objectIDs") or []
    out = []
    for oid in ids[:limit]:
        try:
            d = _get(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}")
        except Exception:
            continue
        if not d.get("isPublicDomain") or not d.get("primaryImage"):
            continue
        out.append(
            {
                "id": f"met:{oid}",
                "source": "The Metropolitan Museum of Art",
                "title": d.get("title", "Untitled"),
                "creator": d.get("artistDisplayName", ""),
                "date": d.get("objectDate", ""),
                "license": "Public domain (CC0, Met Open Access)",
                "page": d.get("objectURL", ""),
                "url": d["primaryImage"],
                "width": 0,
                "height": 0,
            }
        )
        if len(out) >= 8:
            break
    return out


# ------------------------------------------------------------ Library of Congress

def search_loc(query: str, limit: int = 25) -> list[dict]:
    q = urllib.parse.urlencode({"q": query, "fo": "json", "c": str(limit)})
    data = _get(f"https://www.loc.gov/pictures/search/?{q}", timeout=45)
    out = []
    for r in data.get("results", []):
        full = (r.get("image") or {}).get("full", "")
        item = (r.get("links") or {}).get("item")
        if "tile.loc.gov" not in full or not item:
            continue
        try:
            it = _get(item.rstrip("/") + "/?fo=json", timeout=45).get("item", {})
        except Exception:
            continue
        rights = it.get("rights_information", "") or ""
        if "no known restrictions" not in rights.lower():
            continue
        # The "v" derivative is the largest JPEG LoC serves from tile.loc.gov (about 1024 px).
        big = re.sub(r"r\.jpg$", "v.jpg", full)
        creators = it.get("creators") or []
        out.append(
            {
                "id": f"loc:{it.get('id') or item}",
                "source": "Library of Congress",
                "title": r.get("title", "Untitled"),
                "creator": (creators[0].get("title") if creators and isinstance(creators[0], dict) else ""),
                "date": it.get("date", "") or it.get("created_published_date", ""),
                "license": "No known restrictions on publication (Library of Congress)",
                "page": item,
                "url": big,
                "fallback_url": full,
                "width": 0,
                "height": 0,
            }
        )
        if len(out) >= 6:
            break
    return out


SEARCHERS = {"wikimedia": search_wikimedia, "met": search_met, "loc": search_loc}


# ------------------------------------------------------------ download + choose

def _download(c: dict, dest_dir: Path, name: str) -> dict | None:
    from PIL import Image, ImageOps

    for url in [c["url"], c.get("fallback_url")]:
        if not url:
            continue
        try:
            raw = _get(url, timeout=60, raw=True)
            img = Image.open(io.BytesIO(raw))
            img = ImageOps.exif_transpose(img).convert("RGB")
        except Exception:
            continue
        if min(img.size) < MIN_SIDE * 0.7:
            continue
        img.thumbnail((MAX_SIDE, MAX_SIDE))
        fname = f"{name}.jpg"
        img.save(dest_dir / fname, quality=90)
        return {**c, "file": fname, "width": img.size[0], "height": img.size[1]}
    return None


STOP = {"the", "and", "for", "with", "from", "of", "a", "an", "in", "on", "to"}


def _words(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z]+", text.lower()) if len(w) > 2 and w not in STOP}


def find_image(queries: list[str], used: set[str], dest_dir: Path, name: str) -> dict | None:
    """
    Search every archive for each query in turn. Images whose titles share words with the
    search are tried first; if none match any query, the closest leftover is used.
    """
    leftovers: list[dict] = []
    for q in queries:
        cands: list[dict] = []
        for src in SOURCE_ORDER:
            try:
                cands += SEARCHERS[src](q)
            except Exception as e:  # network trouble or rate limit: try the next archive
                print(f"     ({src} search failed for '{q}': {str(e)[:80]})")
            time.sleep(0.3)
        qw = _words(q)
        scored = []
        for c in cands:
            if c["id"] in used:
                continue
            if c["width"] and c["height"] and min(c["width"], c["height"]) < MIN_SIDE:
                continue
            scored.append((len(qw & _words(c["title"])), c))
        scored.sort(key=lambda x: -x[0])  # stable: keeps archive order among ties
        for score, c in scored:
            if score == 0:
                leftovers.append(c)
                continue
            got = _download(c, dest_dir, name)
            if got:
                return got
    for c in leftovers:
        if c["id"] not in used:
            got = _download(c, dest_dir, name)
            if got:
                return got
    return None


def short_caption(p: dict) -> str:
    title = re.sub(r"\s+", " ", p["title"]).strip()
    if len(title) > 70:
        title = title[:67].rsplit(" ", 1)[0] + "…"
    date = re.sub(r"\s+", " ", p.get("date") or "").strip()
    return f"{title}{', ' + date if date and len(date) < 30 else ''}. {p['source']}."
