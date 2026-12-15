# PhotoArtify

Turn your photos into art. A static HTML, CSS, and JavaScript app following PhotoGrid and WeatherSnap’s visual conventions. No packages, build step, backend, external requests, or API keys.

## Use

1. **Import Photo:** use the header button to choose an image, or drop an image anywhere on the page.
2. **Result:** compare the artwork with the original. Save opens the output options; choose Download image or, on supported devices, Save to Photos. The first Save to Photos action prepares the image; tap Save and Save to Photos again to open the native share sheet.
3. **Settings:** choose oil painting, watercolor, pencil sketch, paper craft, cross-stitch, or vintage; adjust strength. Preview updates automatically.

Photo details appear below Settings and show file size, format, and available camera, lens, date taken, exposure, aperture, ISO, and focal length. EXIF is read locally from JPEG, PNG, WebP, and TIFF containers; other formats or files with stripped metadata show basic file details. Date taken keeps the camera’s recorded time and timezone offset, when present. Metadata is displayed only and is not copied to exported artwork.

The header includes Import Photo, an English/Traditional Chinese toggle, and an About dialog opened by the app name. Only the language preference is stored. Photos and artwork are held in memory, so download your work before closing or reloading.

## Run and deploy

From this directory:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Serve over HTTP(S), rather than opening `index.html` as a file, so the Web Worker can load. Deploy this directory’s contents directly through GitHub Pages; all asset URLs are relative. HTTPS or localhost is required for native sharing. The manifest provides standalone launch metadata; there is no service worker or guaranteed offline cache.

## Processing

Canvas decodes and resizes the original; a dedicated Web Worker applies the pixel filter. Preview jobs are debounced and obsolete workers terminated. Style cards preview the selected photo. Preview longest edge is 900 px; exports use the original photo at up to 1200 or 2400 px without upscaling. Transparent images are flattened against white, animated images use a still frame, and output keeps the original aspect ratio. Browser-decodable inputs under 40 MB and up to 60 megapixels are accepted; unsupported formats such as HEIC need conversion on browsers without a decoder.

Painting and craft styles are approximate filters, not generative AI. Oil uses local color modes, watercolor combines smoothing/quantization/paper grain, pencil uses a grayscale dodge effect, paper uses quantized color and edge shadows, cross-stitch draws sampled thread patterns, and vintage adds warm tones, grain, and a vignette. Export and preview texture scale follows resolution; their pixel-level details can differ.

## Files

- `index.html`: vertically stacked result, settings, and photo details; native save-options and About dialogs.
- `assets/index.css`: responsive layout and shared visual conventions.
- `assets/app.js`: image lifecycle, previews, comparison, and export.
- `assets/filters.js`: pure pixel processing, also used for style thumbnails.
- `assets/metadata.js`: bounded local EXIF reader and photo detail formatting.
- `assets/worker.js`: background filter processing.
- `assets/i18n.js`: English/Traditional Chinese strings and language preference.
- `tests/filters.cjs`: deterministic filter, alpha, boundary, and validation tests.

## Validation

```sh
node --test tests/*.cjs
node --check assets/app.js
node --check assets/filters.js
node --check assets/i18n.js
node --check assets/worker.js
```

Manually check import/replacement, all six styles, rapid strength changes, comparison, both export sizes and formats in the save dialog, mobile sharing, import during processing, invalid files, keyboard controls, and language switching. Worker and Canvas support are required. Native photo-library sharing requires a compatible device; download is always offered.

## License

GNU GPL v3. See [LICENSE](LICENSE).

## Social sharing preview

The HTML includes a canonical URL, Open Graph metadata, and a Twitter large-image card, following PhotoGrid and WeatherSnap. The static preview is `assets/social/photo-artify-preview.jpg` (1200 × 630 JPEG); both sharing metadata sets use its absolute GitHub Pages URL.

Deploy the updated HTML and banner together. The configured public URL is `https://jovol-studio.github.io/photo-artify/`; update the canonical, `og:url`, and image URLs if hosting elsewhere. The banner is a promotional illustration, not a screenshot of filter output. Generation details are in `assets/social/PROMPT.md`.
