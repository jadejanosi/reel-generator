# Reel generator

Two templates, one folder:

1. **Victorian journal** (any story file): archival plates with slow camera moves.
2. **Planetary transit** (a story file with a `PLANET:` line): an antique zodiac wheel whose
   planets move to their real, calculated positions. See "Planetary transit videos" below.

Turns a short script into a silent 1080 x 1920 vertical MP4 in the style of a
Victorian scientific journal: archival plates with slow Ken Burns camera moves,
an engraved masthead, figure legends and film grain. You add your own voiceover
and captions in CapCut.

Each plate stays on screen for as long as its lines take to read aloud at
150 words per minute. Change `words_per_minute` in `config.json` to match your pace.

## Updates

`make-reel-windows.bat` checks https://github.com/jadejanosi/reel-generator before every video and
updates this folder by itself. Your own story files and `config.json` are never overwritten.
With no internet it skips the check and uses the version you have.

## Windows

One time: install Node.js LTS from https://nodejs.org, then double-click `setup-windows.bat`.

Every video:
1. Copy `stories\TEMPLATE.txt`, rename it, and write your script in it (Notepad is fine).
2. Drag your story file onto `make-reel-windows.bat` (or double-click it and type the file name).
3. The `out` folder opens with your MP4 and a `-credits-and-cues.txt` file.

## Mac / Linux

One time: install Node.js LTS, then run `npm install` in this folder.
Every video: `node pipeline/make-reel.mjs stories/your-story.txt`

## In CapCut

1. Import the MP4.
2. Record your voiceover while reading the cue sheet in the credits file. It lists the
   second each plate appears and the lines that go with it.
3. Use Auto captions. The space under each plate is left empty for them.
4. Paste the image credits into your Instagram caption.

## Planetary transit videos

Copy `stories\TRANSIT-TEMPLATE.txt`, rename it, fill it in, and drag it onto
`make-reel-windows.bat` like any other story. Examples: `mercury-retrograde-feb-2027.txt`,
`pluto-enters-aquarius.txt`.

| Line | What it does |
| --- | --- |
| `PLANET:` | Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune or Pluto |
| `WITH:` | Optional. Other planets to show, separated by commas. Their exact aspects to PLANET are marked. |
| `FROM:` / `TO:` | The dates the video covers, like `2027-01-20`. Leave both out to show the planet's next retrograde. |
| `TIME ZONE:` | Optional. Times in the cue sheet and banners, e.g. `America/New_York`. Defaults to your computer's. |
| `ON-SCREEN TEXT:` | Optional. `hook` shows each scene's words large in cream at the top, like a professional Reel (degrees, signs, New Moon and words in *asterisks* turn gold). `yes` shows them small in the header. |
| `CLOSING CARD:` | Optional. `no` leaves off the credits card at the end. |
| `[date: 2027-02-09]` | Optional, above a scene. The wheel reaches that date just as the scene starts. |

If you leave out the scenes, the generator writes suggested lines from the facts it found.

The credits file lists every station, sign change, retrograde shadow and exact aspect with its
date and time, when each one appears in the video, and your voiceover cues.

How to read the wheel: the angle is the planet's exact zodiac longitude; the path spirals
inward as time passes, so a retrograde shows as a loop instead of retracing itself. Red path =
direct motion, blue = retrograde, dots = one per day (or per week for slow planets), so they
crowd together when the planet stations. For slow planets the degrees are magnified so a few
degrees of movement fill the screen; the degree numbers show the scale.

Accuracy: positions come from astronomy-engine 2.1.19 (MIT license) and are apparent geocentric
longitudes on the tropical zodiac. They agree with NASA JPL Horizons within 18 arcseconds for
every planet from 1990 to 2029; run `node validation/check-against-horizons.mjs` to see the
comparison. The background is a public-domain 1708 plate from Andreas Cellarius's
Harmonia Macrocosmica (Library of Congress, Geography and Map Division).

## Archive look (bolder style)

Add `STYLE: archive` to the top of a story to get the bolder look: full-screen pictures,
quick zooms into the most detailed part of each picture with a red-ink circle, pictures that
slide in from the side, and big cream text at the top. Put the on-screen line for a scene
in `[text: ...]`, and wrap the words to highlight in red in asterisks:

    [text: Called outside. *Then the roof fell.*]

`CTA:` sets the line on the closing card. The bottom of the screen stays clear for your
CapCut captions. Stories without `STYLE: archive` keep the Victorian journal look.

Add `TALKING HEAD: yes` when you will put a cutout of yourself over the lower half in CapCut.
The text gets a little smaller, and the zooms, red circles and closing card all stay in the
upper part of the screen, above you.
Example: `stories/simonides-memory-ss0253.txt`.

## Peacock Cabinet typography templates

Four templates in the Sapienne Seditiosa Peacock Cabinet identity (colours and fonts live in
`src/brand.ts`). Start a story with a `TEMPLATE:` line; each scene's voiceover line sets its length.

| Template | Header lines | Scene tags | Example |
|---|---|---|---|
| Forbidden Vocabulary | WORD, PRONUNCIATION, PART OF SPEECH, ORIGIN, FIRST USE, DEFINITION (split senses with \|), EXAMPLE | `[show: word]`, `[show: pronunciation]`, `[show: origin]`, `[show: definition]`, `[show: example]` | stories/forbidden-vocabulary-sesquipedalian.txt |
| Anatomy of a Thought | THOUGHT, BY, WORK | `[focus: words from the thought]`, `[note: annotation]` | stories/anatomy-wollstonecraft.txt |
| Literary Rebellion | PASSAGE, AUTHOR, WORK, YEAR | `[underline: words]`, `[circle: words]`, `[note: margin note]` | stories/literary-rebellion-woolf.txt |
| Architecture of Language | CONCEPT | `[node: Name \| gloss]`, `[detail: one line]` | stories/architecture-five-canons.txt |

All four also take BRAND, SERIES, ISSUE, CTA (closing card) and SOURCE (copied to the cue sheet).
Words in `[focus: ...]`, `[underline: ...]` and `[circle: ...]` must match the text exactly.

## Choosing a specific image

Put `[image: File:Exact name.jpg]` above a scene to use that Wikimedia Commons file.
Its license is still checked; if it isn't reusable, the scene's `[search: ...]` is used instead.

## Options

`--wpm 140` slower pacing for one video, `--captions` burn in captions timed to the
reading pace, `--no-render` prepare images and the cue sheet only.

## Image rules

Only public domain, CC0, CC BY or CC BY-SA images are used (commercial reuse allowed;
CC BY and CC BY-SA need the credit line). NonCommercial and NoDerivatives images are
skipped. Archives occasionally mislabel rights, so glance at the credits before posting.

## Tools and licenses

Remotion 4 (free for individuals and companies of up to 3 people, remotion.dev/license),
sharp (Apache 2.0), astronomy-engine (MIT). The optional AI-voice version (`pipeline/make_reel.py`, Mac/Linux,
needs Python) uses Kokoro-82M and faster-whisper.

## Jade in Retrograde: talking-head backgrounds (Background Studio)

Six animated backgrounds for the astrology page, in the **Herbarium Plate** design system
(Parchment, Linen, Ink, Sage, Dried Rose, Ochre; IM Fell English, IM Fell English SC, IBM Plex Mono, Instrument Sans).
They are separate from the Sapienne Seditiosa templates and do not change them.

| Background | Use it for |
| --- | --- |
| 01 The Celestial Atlas | daily and weekly astrology, planetary transits (real zodiac constellations) |
| 02 The Planetary Herbarium | rituals, botanical astrology (always labeled "traditional correspondence, not medical advice") |
| 03 The Astrological Observatory | aspects, retrogrades, ingresses (degrees computed by the ephemeris engine) |
| 04 The Lunar Archive | New and Full Moons, eclipses (phase computed for the date, or chosen) |
| 05 The Seditious Grimoire | Venus, Pluto, money, love, ritual; light and dark versions |
| 06 The Astrological Dispatch | collective and historical astrology, announcements, optional two-date timeline |

**Windows:** double-click `open-background-studio.bat`. It checks for updates, then opens the studio in your browser
(http://localhost:3210). Pick a background, choose where you stand (center, left, right, or lower with an illustration
above), upload your clip, type your words, and press a render button. Files land in the `out` folder.

- Footage: ordinary video (shown as-is or framed as a specimen plate), green screen (keyed in the app), or video that is
  already transparent (WebM with alpha or ProRes 4444). No paid background removal. For ordinary footage without a green
  screen, render **Background only** and use CapCut's free Remove Background on top of it.
- Exports: finished MP4 (your audio kept, no music added), background-only MP4, still PNG, transparent overlay MOV
  (ProRes 4444: text and border only), thumbnail JPG. 1080×1920, 30 fps, H.264 + AAC.
- Animation: Static, Subtle (default) or Editorial. Lengths 15/30/45/60/90 s, custom, or matched to your clip.
- Text appears only in the boxes you fill. `*word*` sets a word in Dried Rose italics. Subtitles load from an .srt file.
- Presets: 16 built in; **Save** keeps yours in `stories/presets/` (updates never overwrite that folder).
- Guides: the preview can show Instagram interface zones and the face zone. Renders never include them.
- Facts: degrees, phases and aspects are computed by `pipeline/ephemeris.mjs` for the date you enter. Without a date,
  markers are decorative and the plate says "schematic".

Code: `src/herbarium/` (theme, glyphs, drawings, layouts, templates, presets), `studio/` (server and app).
After editing `studio/src/app.tsx`, run `npm run build-studio`. Asset sources and licenses: `src/herbarium/assets/SOURCES.md`.
