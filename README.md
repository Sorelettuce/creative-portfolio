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

## Stitch inspector

Open [the inspector](inspector.html) directly or from either embroidery study. The viewer has no upload endpoint. It reads one local design in memory, discards a stale read if another file wins, and never writes to the original. The generated Ridgeline example is an illustration, not a production file.

The reader follows the [DST](https://edutechwiki.unige.ch/en/Embroidery_format_DST) and [PES](https://edutechwiki.unige.ch/en/Embroidery_format_PES) machine records, including the [PEC](https://edutechwiki.unige.ch/en/Embroidery_format_PEC) block in PES. Standard DST stops count as changes. Sequin mode is unsupported. Only explicit trims are counted. Thread tags and PEC palette swatches are approximate, with editable fallback colors for missing entries. The app does not read editable PES objects.

The command slider counts needle drops separately from travel. The displayed dimensions span recorded positions, including jump endpoints. The initial file origin is included for an initial sewn segment. Centering and quarter turns move the path within a nominal rectangular stitch field. A border touch leaves no clearance. Verify the safe sewing area and trace on the actual machine.

You can also select a stored or deflated ZIP. Its menu lists only DST and PES entries. The browser verifies the chosen entry’s size and CRC before parsing it in memory. Close ZIP releases the list and keeps the active design. Restore sample clears both. Limits are 256 entries, 32 MiB compressed, 64 MiB expanded, and 8 MiB per design. For encrypted, split, ZIP64 or older non-UTF-8 archives, open the individual designs instead.

## Reading review hints

Fabric and stabilizer change illustrative thresholds. Short stitches compare consecutive needle drops within a run. Jump length sums consecutive movement records, including direction changes. Density uses 2 × 2 mm windows stepped every millimeter. A needle drop in multiple flagged windows counts once. The review links up to 12 examples per category to their original command positions. These are prompts for a test sew, not machine instructions or pass/fail guarantees.

Choose **Length limits → Patch** for a fixed check across materials. This flags distances strictly below 1 mm between consecutive needle drops in a run and continuous jump travel strictly above 12 mm. Both endpoints are excluded. Fabric and stabilizer still set the density threshold. **By material** restores the original adaptive length limits.

The reader rejects incomplete records, unsupported PEC change markers and unexpected data after an end marker. DST permits NUL, space and 0x1a padding. PES permits NUL padding inside the declared stitch block and ignores thumbnails outside it. A rejected import leaves the previous path and thread edits in place. The preview cannot verify every possible file defect.
