# Portable guides

The editor writes a single HTML document containing an offline viewer and an inert JSON block. A deployed page and a downloaded file have the same format. Only open HTML from sources you trust. To update a guide, select its file in the editor. The importer reads the JSON block as text and does not run the file.

## What gets shared

Only slide titles, descriptions, language, accent, click points and visible raster images go into the guide. The source recording, audio, original file names, undo stack and cover coordinates stay out. The editor decodes images onto a white canvas, scales the longer side to at most 1,920 pixels and uses WebP when the browser supports it. The browser can fall back to PNG. Importing an exported guide decodes its images again, so avoid repeated conversions when fidelity is critical.

A solid cover is drawn onto a new canvas before export. Edges round outward to whole pixels. A covered screen is written to lossless PNG. Changing the CSS of the exported page cannot reveal pixels under that cover. Inside the editor the source remains available until the tab closes. Review each frame, especially if a field moves, a step was duplicated, or several steps reuse an image. Leave extra space around text. A mask does not remove information from captions, other steps, unmasked copies or the original recording.

This is manual redaction. It does not detect personal data, encrypt a guide or restrict who can forward it. Review the file before sharing. Browsers, extensions, hosting providers and download folders have their own behavior. Opening the public site requests the application from GitHub Pages. The editor includes no analytics or media-upload service. For an offline session use the release HTML. Language preference is stored locally if available.

## Structure

The header `<script id="plum-guide" type="application/json">` precedes a JSON object. The player uses text nodes for captions. Strings are escaped for the HTML boundary. External image URLs are rejected at import.

```json
{
  "format": "plum-steps/1",
  "lang": "en",
  "title": "My guide",
  "accent": "#7441df",
  "slides": [
    {
      "title": "Open the menu",
      "text": "Choose the icon in the top right.",
      "image": "data:image/png;base64,...",
      "point": { "x": 0.84, "y": 0.12 }
    }
  ]
}
```

The shortened image is illustrative. Use a real PNG, JPEG or WebP data URL. Coordinates range from 0 to 1 relative to the image, measured from the upper left. A slide may have a null point. The limit is 48 slides, 96 MiB of HTML, 90 UTF-16 code units per title, 600 per description and an allowed color in `src/core.ts`. The original six values for `accent` remain valid. For vermilion, the writer stores `"accent": "#ad5312"` and `"hotspotColor": "#d43711"` together. A 1.0 editor reads the fallback ochre. Other `hotspotColor` values are ignored. Very large guides can exhaust device memory before reaching these limits. A static site with a policy that blocks inline JavaScript cannot run the viewer without additional configuration.

## Offline typography

The editor includes Instrument Sans and two Korean subsets of Pretendard. English guides without Hangul omit the Korean fonts. Other glyphs use system fallbacks. For the exact font license notices see the embedded CSS in each file.

## Sampling

The browser seeks to evenly spaced points, about three per second for short clips and at most 660 in all. Each is reduced to 128 × 72. A pixel counts as changed if an RGB channel differs by more than 32. The default setting looks for a 1.2% change from the last accepted screen. More uses 0.3% and Fewer uses 5.5%. Adjacent samples must settle long enough to form a run. The first and last run can be shorter. The middle of each accepted run becomes a proposed step. If a guide is nearly full, the selector samples across the sequence to fit the remaining slots.

A recording contains pixels, not a reliable list of clicks. Small text edits, quick popovers and continuous motion can be missed. Pause on a frame and add it manually. The tool never transcribes sound, infers your intent or generates instructions from a recording.
