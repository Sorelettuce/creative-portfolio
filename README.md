# Jennifer Raymond — Creative Technology Portfolio

**[View the live portfolio website](https://sorelettuce.github.io/creative-portfolio/)**

https://sorelettuce.github.io/creative-portfolio/

Explore interactive 3D studies, embroidery digitization, AI-assisted web applications, and visual design case studies.


## Preview and test locally

Run `python -m http.server 8000 --bind 127.0.0.1` from this directory and open [the local portfolio](http://127.0.0.1:8000/). The pages are static and require no build.

Use Node.js 24.8 or later. Run `npm ci`, `npx playwright install chromium` and `npm test`. Optionally set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an installed Chromium executable. Tests check markup, local links and assets, listing rules, hoop dimensions, stitch playback and the interactive gallery and WebGL viewer. Browser requests are intercepted locally.

## Maintaining the portfolio

After changing an original patch photo, run `npm run thumbnails` with ImageMagick 7. For ImageMagick 6, set `MAGICK_BIN=convert`. Review the generated WebP sizes and shared JPEG alongside the originals. Keep the full-size photographs available in the lightbox.

The review page requests exclusion from search results. Anyone with its URL can still open it. Confirm illustration, design and trademark permissions before distributing examples. The [private project notice](LICENSE) preserves third-party rights, including the [Manrope font license](manrope-license.txt).
