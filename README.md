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

Open [the inspector](inspector.html) directly or from either embroidery study. The viewer has no upload endpoint. It opens one active design at a time in memory and can retain up to eight layout snapshots, discards a stale read if another file wins, and never writes to the original. The generated Ridgeline example is an illustration, not a production file.

The reader follows the [DST](https://edutechwiki.unige.ch/en/Embroidery_format_DST) and [PES](https://edutechwiki.unige.ch/en/Embroidery_format_PES) machine records, including the [PEC](https://edutechwiki.unige.ch/en/Embroidery_format_PEC) block in PES. Standard DST stops count as changes. Sequin mode is unsupported. Only explicit trims are counted. Thread tags and PEC palette swatches are approximate, with editable fallback colors for missing entries. The app does not read editable PES objects.

The command slider counts needle drops separately from travel. The displayed dimensions span recorded positions, including jump endpoints. The initial file origin is included for an initial sewn segment. Centering and quarter turns move the path within a nominal rectangular stitch field. A border touch leaves no clearance. Verify the safe sewing area and trace on the actual machine.

You can also select a stored or deflated ZIP. Its menu lists only DST and PES entries. The browser verifies the chosen entry’s size and CRC before parsing it in memory. Close ZIP releases the list and keeps the active design. Restore sample clears both. Limits are 256 entries, 32 MiB compressed, 64 MiB expanded, and 8 MiB per design. For encrypted, split, ZIP64 or older non-UTF-8 archives, open the individual designs instead.

## Reading review hints

Fabric and stabilizer change illustrative thresholds. Short stitches compare consecutive needle drops within a run. Jump length sums consecutive movement records, including direction changes. Density uses 2 × 2 mm windows stepped every millimeter. A needle drop in multiple flagged windows counts once. The review links up to 12 examples per category to their original command positions. These are prompts for a test sew, not machine instructions or pass/fail guarantees.

Choose **Length limits → Patch** for a fixed check across materials. This flags distances strictly below 1 mm between consecutive needle drops in a run and continuous jump travel strictly above 12 mm. Both endpoints are excluded. Fabric and stabilizer still set the density threshold. **By material** restores the original adaptive length limits.

The reader rejects incomplete records, unsupported PEC change markers and unexpected data after an end marker. DST permits NUL, space and 0x1a padding. PES permits NUL padding inside the declared stitch block and ignores thumbnails outside it. A rejected import leaves the previous path and thread edits in place. The preview cannot verify every possible file defect.

## Planning several designs in one hoop

In **Hoop check**, choose a rectangular stitch field or enter custom millimeters. A nominal 13 × 12 inch preset is available. Use the actual sewing area for your setup. Follow **Plan a multi-design hoop** to add the current design. Open another file, select another ZIP member or add the same piece again. Each copy keeps the colors and rotation shown when you added it. Changing the active file does not change the layout. Remove an individual piece with **Remove piece**. Reloading clears all pieces. The tool never uploads, combines or rewrites machine files.

Set each center in 0.1 mm steps from the field center, with positive X to the right and positive Y up. Each piece turns clockwise in 90° steps. The preview reports the smallest edge clearance and the closest straight-line distance between two rectangular footprints, including recorded travel endpoints. A border touch, overlap, or contact between pieces is flagged even at zero gap. A positive gap applies between pieces only. Rectangles can rule out some interlocking shapes. They cannot account for clamps or travel between designs.

**Auto arrange** tries each column count and both footprint orientations per piece. It centers rows and columns in insertion order and rechecks rounded coordinates. It maximizes the smaller of edge clearance and surplus inter-piece distance among the tested grids. If none work, your existing layout stays in place. This search does not exhaust all manual placements.

**View pass order** lists each sewn pass by piece number with its stitch count. By default the planner groups matching preview colors across pieces without reversing any design’s pass order. It excludes empty stops, keeps unassigned threads separate and treats a manually edited color as assigned. Verify actual thread codes, intentional stops, trims and inter-piece travel separately. Choose **Keep each design together** to compare with insertion order. Saved changes are measured against that order.

The search tracks the next ready pass per piece. When it picks a color it can take every ready pass of that color without adding a dependency. Breadth-first search therefore finds the fewest preview color groups. At 6,000 states the planner switches to a suggestion, choosing whichever of ready-color grouping and insertion order uses fewer changes. Only a completed exact search earns the minimum label. This is a visual planning tool. Trace the field and test sew before production.
