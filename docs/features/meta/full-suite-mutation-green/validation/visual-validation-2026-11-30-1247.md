# Visual validation — Full suite green again on main

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/ (pragma, signed in as `hugo`)
- Run at: 2026-11-30T12:50:47Z
- Tooling: agent-browser 0.41.2

The spec has one row a browser can show, *Organisers see the same poster*. The other rows of *Behaviours and their evidence* are Stryker and vitest runs, which belong to `/technical-validation`. No design bundle exists for this feature.

The local dev server has no uploads bucket. `POST …/poster-upload` answered 500 with `UploadsConfigError: UPLOADS_BUCKET not set` in the dev server log (measured). So rows 01 to 03 and 05 to 07 ran on the real concert page with an init script that rewrites `fetch` for three calls only:

- the `poster-upload` mint, answered with a fake presigned URL;
- the `PUT` to that URL, whose body (the PNG the browser rendered) is kept for measurement;
- the `announcement` `PATCH`, answered with a `blob:` URL of that PNG.

Nothing else is mocked. The PDF render, the trim, `preparePoster` and the panel are the app's own code. The test poster is an A4 PDF (595 × 842 pt) with a red rectangle at (100, 100, 395 × 642 pt), white text and white margins. At the 3 000 000-pixel budget the expected scale is √(3 000 000 / (595 × 842)) = 2.4471, so the render is 1457 × 2061 px and the trimmed box is about 966.6 × 1571.0 px (computed).

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviours | "Organisers see the same poster": a PDF poster uploaded on the concert page shows as its rendered poster | On `/sessions/<concert>?view=public`, "Add a poster", upload `poster.pdf`, then screenshot the Poster panel | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-30-1247/01-public-page-before.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-11-30-1247/02-public-page-after-pdf-upload.png`. Requests sent: `POST poster-upload {"contentType":"image/png","byteSize":66983}`, `PUT` image/png 66983 B, `PATCH announcement {"posterS3Key":…}`. Panel `<img>` is 966 × 1570, and `broken-images.sh` exits 0 | PASS |
| 02 | Behaviours | "A poster upload still trims the same margins" (the part a browser shows) | Decode the uploaded PNG in the page and read its size, corner pixel and left and right edge columns | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-30-1247/03-uploaded-poster.png`: 966 × 1570 against 966.6 × 1571.0 computed. Pixel (0,0) = `217,26,51,255`, the rectangle's fill (0.85, 0.1, 0.2). 0 white pixels on the left and right edge columns | PASS |
| 03 | Behaviours | "The production render keeps its budget": `preparePoster` passes no option, so organisers get the 3 000 000-pixel render | In the page, import `/src/lib/pdf-poster.adapter.ts` and render the same PDF with no option, with `{pixelBudget: 3000000}` and with `{pixelBudget: 30000}`. Compare each pixel with the uploaded PNG | Deterministic: `{"uploaded":[966,1570],"default":[966,1570],"explicit3M":[966,1570],"small30k":[96,156],"uploadedEqDefault":true,"defaultEqExplicit3M":true}` | PASS |
| 04 | Behaviours | "`/visual-validation` uploads a PDF poster on the concert page of the preview", through real storage, then reads it back on the concert page and the visitor page | Look for a pull request and preview of `fix/full-suite-stryker`, and probe the local `poster-upload` without the mock | No PR (`gh api …/pulls?head=…:fix/full-suite-stryker&state=all` returns nothing) and no remote branch. Locally `POST …/poster-upload` → `500`, `error.type: UploadsConfigError`, `"UPLOADS_BUCKET not set"` | UNVERIFIABLE |
| 05 | Edge (375 px rule) | The Poster panel holding the rendered poster fits a 375 px viewport | `set viewport 375 812`, scroll to the poster, measure | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-30-1247/04-panel-375.png`. `scrollWidth = 375`, poster `<img>` 120 × 195 at x = 33, `broken-images.sh` exits 0 | PASS |
| 06 | Edge | An image poster (PNG) skips the PDF render and uploads unchanged | Upload a 66 983-byte PNG on the same panel | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-30-1247/06-png-upload.png`. `PUT` size 66983 = file size 66983, type image/png | PASS |
| 07 | Edge | A PDF that cannot be rendered uploads nothing and shows an error | Upload `broken.pdf` (`%PDF-1.4` header, no body) | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-30-1247/05-broken-pdf.png`. Requests captured `[]`. Panel text: "The public page could not be saved." | PASS |
| 08 | Reachability | The concert page offers a way to create a poster | Snapshot of the Public page tab before upload | `button "Add a poster"` present. After upload it reads "Replace" with "Remove" (`01-public-page-before.png`, `02-public-page-after-pdf-upload.png`) | PASS |

## Notes

- Row 04 is UNVERIFIABLE because the spec names the preview as the place for this check, and no preview existed for this branch at run time. The local server cannot sign an upload URL (`UploadsConfigError: UPLOADS_BUCKET not set` in the dev server log). Two things were therefore not observed: the PNG landing in the uploads bucket, and the presigned `posterUrl` reading it back on the concert page and the public visitor page. Rows 01 to 03 show that the browser renders, trims and sends the 3 000 000-pixel poster with this branch's code. Re-run row 04 on `pragma-pr-<n>.preview.borso.fr` once the PR deploys. That preview signs in with production credentials unless it is seeded (`docs/knowledge/a-pragma-preview-cannot-be-signed-into.md`).
- Row 03 compares this branch's default render with an explicit 3 000 000 budget, not with a build of `main`. `main`'s adapter could not be served without writing into `apps/`. The branch diff to the adapter only threads `options.pixelBudget` into `selectRenderScale`, whose default is `POSTER_PIXEL_BUDGET`. The measured 966 × 1570 matches the size computed from that budget.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
