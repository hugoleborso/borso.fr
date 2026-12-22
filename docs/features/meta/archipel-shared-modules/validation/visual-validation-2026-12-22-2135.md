# Visual validation — Two modules Archipel shares with borso-fr and Last Loop Lépin

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/ (borso-fr) and http://localhost:5174/ (last-loop-lepin)
- Run at: 2026-12-22T21:43:09Z
- Tooling: agent-browser 0.45.0
- Baseline: production, `https://borso.fr` and `https://last-loop-lepin.borso.fr`, which run without this branch. It was only read, and no credential was sent to it.
- Second server: rows marked *port 5175* ran on a private copy of the same commit, with its own API and database. The API behind 5174 answers every POST with 403 `{"error":"origin rejected"}`, because `dev:api` allows only `http://localhost:5173`, which borso-fr held. The private copy sets its own origin and a fake `GOOGLE_CLIENT_ID`.
- *Google stub*: Google's script replaced through `network route` by one that records its calls and returns the credential `stub.header.signature` on a click.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 1 | "The Mondrian of borso-fr draws the same picture […] for the same seed" | Open `/art/mondrian/` at 1280 × 900 here and on production for seeds `DEADBEEF`, `00000001` (muted palette), `00001234`, `FFFFFFFF`, `00000000`, then compare the position, size, fill and outline of each rectangle | The extracted JSON is byte-identical for all 5 seeds, 22 rectangles each. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/01-seed0-impl.png` and `01-seed0-prod.png`, to `01-seed4-*.png` in the same folder | PASS |
| 02 | Behaviour 1 | "and gives it the same title for the same seed" | Same pages, compare the `h2` text | Same title on both for all 5 seeds, such as `Un souffle soudain en cobalt` for `DEADBEEF` and `Une dispute attentive en ocre` for `00000001` | PASS |
| 03 | Behaviour 1, URL state | A composed seed redraws the same picture | Click *Composer*, reload, then go back | The seed became `5CBE6BFF`, the reload gave identical JSON, and back returned `DEADBEEF` with its title. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/02-composed.png` | PASS |
| 04 | Behaviour 1, invalid input | An invalid seed and palette still draw a picture | Open `?seed=ZZZZ&palette=nope` | URL became `?seed=AFF1F935&palette=classic`, title `Un geste attentif en safran` | PASS |
| 05 | Behaviour 1, 375 px | The picture and title hold on a phone, in dark mode and with reduced motion | 375 × 812, list elements past the right edge, compare JSON with row 01 | No element past the edge. JSON identical to 1280 px, also with reduced motion. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/03-mondrian-375.png`, `03-mondrian-375-dark.png` | PASS |
| 06 | Behaviour 1, touch | *Composer* answers a tap | `scripts/phone.sh touch 'main > button'` | `isRealTouch: true`, new seed `620A49B8`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/18-mondrian-tap.png` | PASS |
| 07 | Behaviour 2 | The Google button "keeps its text" | `/compte` here (config mocked) and on production, Google stub, English and French | `Continue with Google` and `Continuer avec Google` on both, and `text: continue_with` passed to Google. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/04-google-1280-impl.png`, `04-google-1280-prod.png` | PASS |
| 08 | Behaviour 2 | "its light theme" | Read the options passed to `renderButton`, in light and dark mode | `theme: outline` on both sides in both modes. The visible face has the same colours as production in each mode. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/07-google-dark-impl.png`, `07-google-dark-prod.png` | PASS |
| 09 | Behaviour 2 | "its width of at most 400 px" | Read the options passed to `renderButton` | `width: 400` on both sides, at 1280 px and 375 px | PASS |
| 10 | Behaviour 2 | "its position" | `getBoundingClientRect()` of the visible button and of Google's layer, here and on production | Button `380, 198.9, 520 × 56` at 1280 px and `20, 216.3, 335 × 56` at 375 px, equal to production, as is Google's layer. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/05-google-375-impl.png`, `05-google-375-prod.png` | PASS |
| 11 | Behaviour 2 | "and its language" | Save `fr` as the site language, reload | `locale: fr` on both, `locale: en` before. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/06-google-fr-impl.png`, `06-google-fr-prod.png` | PASS |
| 12 | Behaviour 2 | Google's own script receives the same request | Load the real script on port 5175 and on production, compare the frame URL without the client id and per-load ids | Same parameters: `type=standard&theme=outline&size=large&text=continue_with&shape=rectangular&logo_alignment=left&width=400&…&hl=en`. The fake client's frame measures 0 × 0, so Google's drawing itself was not compared. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/11-google-real.png` | PASS |
| 13 | Behaviour 2, second place | The button on `/admin` takes the same options | Open `/admin` on port 5175, Google stub | `outline`, `continue_with`, `400`, `en`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/12-google-admin.png` | PASS |
| 14 | Behaviour 3 | "Signing in with Google […] sends the same credential to the same route" | Click the Google layer with the stub, port 5175, and read the request | `POST /api/auth/google` with `{"credential":"stub.header.signature"}`, the string the stub returned. Production was not clicked, so "same as before" rests on the branch diff, which changes only an import in `GoogleSignInButton.tsx` | PASS |
| 15 | Behaviour 3, accepted | An accepted credential signs the runner in | Same click, with the route answered by a mocked account | The page shows `Google Runner` and *Sign out*. The API's acceptance is mocked. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/13-google-success.png` | PASS |
| 16 | Behaviour 3, refused | A refused credential shows an error | Same click against the real API, port 5175 | 401 and `Google did not confirm who you are. Try again.` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/08-google-click.png` | PASS |
| 17 | Behaviour 3, third party down | Google's script does not load | Abort `**accounts.google.com**` before the first load, port 5175 | `The Google button could not load. Reload the page.`, and the password form stays. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/10-google-blocked.png` | PASS |
| 18 | Behaviour 3, touch | A tap at 375 px sends the credential | `scripts/phone.sh touch '#stub-google'` in French, port 5175 | `isRealTouch: true`, `POST /api/auth/google`, message `Google n'a pas confirmé ton identité. Réessaie.` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/16-phone-fr-tapped.png` | PASS |
| 19 | Behaviour 4, Last Loop Lépin only | "The account e-mails and the anonymous account are off" | List the controls of `/compte`, then create an account by password, port 5175 | No guest or anonymous control. Sign-up opened the account at once with no e-mail step on screen. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/15-signup-form.png`, `17-signed-up.png` | PASS |
| 20 | Reachability | `/compte` offers a way to create an account | *Create an account*, fill the form, submit, reload, port 5175 | `Vera Validator` is signed in, and still is after the reload. I added this account to the private local database | PASS |
| 21 | Seeded sign-in | The test sign-in opens the organiser's account | Test form with `organiser@last-loop-lepin.test`, port 5175 | *Organiser area* appears. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2135/14-test-sign-in.png` | PASS |
| D1 | Seen | The palette selector of the Mondrian studio stays inside its column | Open `/art/mondrian/?seed=DEADBEEF` at 1280 × 900 and measure the selector | It ends at x = 324, and the sliders, rules and animation selector above and below it end at x = 301. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/festive-knuth-c5cowa/docs/features/meta/archipel-shared-modules/validation/visual-validation-2026-12-22-2135/D1-palette-overflow.png` | FAIL |

## Notes

> *One bullet per FAIL or UNVERIFIABLE row, expanding what was observed and what was missing. PASS rows do not need a note. A defect is never a note: it is a `D` row. A bullet that is no row's expansion is a product question, and starts with `Question:`.*

- D1: the five-option selector (*Classique* to *Libre*) is 294 px wide in a 270 px column at 1280 px, so its right edge sticks out by about 23 px. At 961 px it ends at 317.6 px, near the edge of the 320 px rail. Production measures the same at 961, 1024, 1280, 1440 and 1600 px, so this branch did not cause it. At 375 px the selector wraps and stays inside.

Not given a row, because no screen shows them: the account options of the other applications (behaviour 4), the `qrcode.react` catalogue entry (behaviour 5), and the unit tests the spec cites as evidence. They belong to `/technical-validation`. Pragma was not running, so its QR code was not looked at.

## Verdict: FAIL
