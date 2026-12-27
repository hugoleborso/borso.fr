---
summary: 'Call `agent-browser` directly: it needs no flag or config here. A click is a mouse press, so a real tap is `scripts/phone.sh touch <target>`. A swipe is `scripts/phone.sh swipe <target> <dx> <dy>`. A target is a CSS selector or `text=<name>`. Plus the traps of a signed-in pragma run, such as the saved query cache hiding an API write and reads batched behind one POST.'
triggers:
  commands:
    - '\.preview\.borso\.fr'
    - 'scripts/dev-server\.sh\s+start\s+pragma'
    - 'scripts/phone\.sh'
    - '(?i)psql\b.*\b(update|insert into|delete from)\b'
    - 'agent-browser install'
    - 'agent-browser\s+network\s+route'
    - 'agent-browser\s+(\S+\s+)*upload\b'
  output:
    - 'ERR_CONNECTION_RESET'
---

# Driving the previews with agent-browser

## No setup

Call `agent-browser` directly, from any folder. It needs no wrapper, flag or
config file in this sandbox, and `agent-browser install` must not be run: it
downloads a second Chromium the image already has.

Last verified: 2026-10-29 — agent-browser 0.35.2, with no
`~/.agent-browser/config.json` and no `AGENT_BROWSER_*` variable, found the
image's Chromium under `/opt/pw-browsers` on its own, launched it with
`--no-sandbox` and `--enable-unsafe-swiftshader`, and opened `https://borso.fr`,
`https://pragma.borso.fr`, `https://github.com`, `https://www.wikipedia.org`
and `http://localhost:8765/` with no error. WebGL ran on SwiftShader and the
`borso-fr` galaxy logged no console error.

Until that date this repository needed three settings, and a wrapper script
applied them: the Chromium path, because the CLI did not
look under `/opt/pw-browsers`; `--ssl-version-max=tls1.2`, because the proxy
reset every TLS 1.3 handshake with `ERR_CONNECTION_RESET`; and three
SwiftShader flags. If `ERR_CONNECTION_RESET` comes back on every https page
while `curl` reaches the same host, the proxy has regressed: retry with
`AGENT_BROWSER_ARGS=--ssl-version-max=tls1.2` after `agent-browser close`,
because the daemon reads its launch settings only when it starts.

Use `--session <name>` to give each agent its own browser. Without it, agents
share one and fight over the active page. The CLI's other traps are in
[`agent-browser-cli-quirks.md`](./agent-browser-cli-quirks.md).

## A click is not a tap

`agent-browser click` sends a mouse press, and `set device` gives neither touch
events nor `pointer: coarse`. When the task is about touch, tap with:

```bash
scripts/phone.sh start https://pragma-pr-95.preview.borso.fr/
scripts/phone.sh touch '[aria-label="Stop"]'
agent-browser --session phone screenshot /abs/path.png
scripts/phone.sh stop
```

`touch` drives the `phone` session of `agent-browser` through
[`scripts/browser/touch-tap.ts`](../../scripts/browser/touch-tap.ts): it sets a
375 × 812 mobile viewport with touch emulation, sends
`Input.dispatchTouchEvent`, and exits 1 unless `touchstart` and a `click` with
`pointerType: "touch"` reached the element.

A drag as touch is `scripts/phone.sh drag '<from>' '<to>'`, through
[`scripts/browser/touch-drag.ts`](../../scripts/browser/touch-drag.ts). It moves
a react-chessboard piece, which `agent-browser click` cannot:
`scripts/phone.sh drag '#bors-board-piece-bP-e7' '[data-square="e5"]'`. It
exits 1 when the browser took the gesture to pan (`pointercancel`), so read the
page back for the outcome. A row that lifts only after a long press, such as a
dnd-kit touch sensor with a 200 ms delay, needs the hold as a third argument:
`scripts/phone.sh drag '<from>' '<to>' 300` presses 300 ms before it moves.
Without it the drag exits 0 and the row stays, as measured on pragma's
instruments list. See
[`real-touch-gestures-over-cdp.md`](./real-touch-gestures-over-cdp.md).

A swipe judged by distance rather than by target is `scripts/phone.sh swipe
'<from>' <dx> <dy>`, such as `swipe 'dialog .overflow-y-auto' -120 0` for the
next song in Scene Mode. It scrolls the start into view and moves in the same
CDP connection, and puts the 375 px viewport back before it returns, as `drag`
and `touch` do. Three validator runs on PR #377 wrote their own CDP swipe
script instead, and two of them left the page at desktop width.
A swipe accepts a `pointercancel`: on a scrolling chart the browser offers to
pan, and the page's touch handlers still receive the gesture. Four runs of
`drag` on PR #380's Scene Mode reported a failed drag while the song changed.
Read the page back for the outcome.

The `phone` session is its own browser with its own cookies. Sign in there,
with `agent-browser --session phone`, because a sign-in on the default session
does not carry over; PR #234 met that as `no element matches` on a signed-out
page. `touch` taps the first visible match of the selector, so pragma's hidden
desktop sidebar no longer catches a tap meant for the tab bar. A selector that
matches only hidden elements fails with `no visible element matches`. A button
or a lyric line with no selector of its own is aimed at as `text=<name>`, the
innermost visible element whose `aria-label` or text is exactly that name.
"Text" is the raw `textContent`, not the accessible name a snapshot prints:
on PR #465 a row the snapshot named « Colette Marchand 100 j » matched only
as `text=Colette Marchand100 j`. A toast that leaves after a few seconds can
be gone before the next `phone.sh` call taps it, as the undo toast of PR #465
was. Run the action and the tap from one script file, so no model turn sits
between them.
`touch` taps only a point where the page answers with the target or with
something inside it (`scripts/browser/touch-tap.ts`). An icon inside a button
can answer with the button, and the tap then exits 1 with « the whole target
stayed covered, its centre by `<button …>` », as the logo of PR #591 did. Aim
at the button the message names, which is what takes the tap.
`scripts/browser/screens.ts` sets each of its six sizes in turn, waits 600 ms
and shoots, so a state that leaves on a timer is gone before the last one: on
PR #591 a notice that stays 5 s was. Shoot such a state one size per action,
from a script file that sets the size, runs the action and takes the
screenshot.
Two validators of PR #380 tagged elements with data attributes at runtime
before this existed.

## Every new session opens in English

Each agent-browser session, the default one and `phone` alike, reports
`navigator.language` as `en-US` (measured on 2026-11-27). pragma reads the
language stored in `localStorage` under `pragma.locale` first, then
`navigator.language`, and falls back to French last. So a session that never
picked French, such as a fresh `scripts/phone.sh start`, shows English. Before a French check,
run `agent-browser --session phone eval "localStorage.setItem('pragma.locale', 'fr')"`
and reload. PR #417's validator redid an accessible-name check for this.

## Back-button checks need a tab with no earlier history

A check that the browser's back button does not reopen a page reads the tab's
whole history. On PR #354 entries pushed by earlier steps in the same tab made
an old child page come back, which read as a back-link defect. Open a fresh
session and sign in again before such a check, so every entry in the history
is one the check made.

## WebGL is slow

SwiftShader renders the `borso-fr` galaxy at 1 to 2 frames per second. When a
check fails only on a WebGL-heavy page, suspect the renderer before the code.

## Preview URLs

`https://<app>-pr-<number>.preview.borso.fr`, one per application per open pull
request. The pull request's sticky comment carries the live links and the commit
each was built from.

The API of a preview has its own host, `https://<app>-pr-<number>-api.preview.borso.fr`
(`API_HOSTNAME_SUFFIX` in `infra/cdk/src/internal/naming.utils.ts`). The site
host does not forward `/api`: on PR #609 a `POST /api/auth/login` there answered
403 from CloudFront and a `GET /api/auth/me` 404 (measured). So a `curl` or a
script sends `/api/__test/seed` and every other API call to the `-api` host.

On a preview nothing has seeded yet, the seeded members answer 401
`invalid-credentials` until `POST /api/__test/seed` has run once (measured on
PR #609, where the seed then answered `adminCredentials: already-set`).

## Traps when the application holds a session

Each cost a visual validator a run on `pragma`.

**A full-page navigation drops the session.** `agent-browser open <url>` lands
on `/login`. Once signed in, move through the application's own links and keep
`open` for the first navigation of a run.

**Re-running the seed invalidates the session.** `POST
/api/__test/seed?fixture=basic-band` recreates the members, so the cookie's
member no longer exists and the login screen reports wrong credentials. Seed
once, before signing in. Five failed sign-ins trip a fifteen-minute rate limit;
`POST /api/__test/rate-limits/reset` clears it on a preview.
On `mois-des-darons` ten sign-ins in fifteen minutes trip it, successful ones
included. The form then stays and every list reads as empty. Sign each member in
once and keep the cookies, or seed again, which clears the count.

**pragma serves a reload from its saved cache.** The site keeps every API
answer in `localStorage` under `pragma.query-cache`, fresh for five minutes. A
chart or a note written through the API therefore does not show after a
reload, and no request leaves the page. Two validators on PR #377 lost a row
to it. Put the case in the app's test seed under `api/src/__test/` when you
can, so the next run has it too. When you must write through the API, run
`agent-browser eval "localStorage.removeItem('pragma.query-cache')"` and reload.
A `psql` write to the local database hides the same way: a validator of PR #526
kept seeing the old gear after reload and reopen until it removed the key.

**pragma sends its reads as one `POST /api/read-batch`.** A `network route`
on `/api/streaks` never matches, because no `GET /api/streaks` leaves the page
(measured on PR #395). Seed the state instead. If you must mock a read, wrap
`fetch` in an init script and answer the batch entry, then clear
`pragma.query-cache` so the restored answer does not hide it.

**An uploaded file must be readable by every user.** `agent-browser upload`
of a mode-600 file made the page's `File` read fail with `NotReadableError`,
which the ERP showed only as its generic save error (measured on PR #413).
Run `chmod 644` on the file first.

**The seeded concert has no poster, prize or message.** `POST
/api/__test/seed` does not restore them, and no bucket runs locally to hold a
poster (measured on PR #413). A row that removes them needs a preview, or a
note that the local run cannot put them back.

**`screenshot --full` captures the window, not a scrolled container.** Where a
page scrolls an inner element, scroll it into view or screenshot the element,
and check the image shows what the row claims.

**`screenshot --full` repeats sticky bars.** On a page with a sticky header or
a fixed bottom bar, such as every Pragma screen, the full-page image draws them
again in the middle of the content, so the evidence looks broken. Scroll and
take viewport screenshots instead. A validator on PR #367 hit it.

## `scripts/phone.sh` timing, seen on PR #511 (2026-12-16)

- `scripts/phone.sh swipe '.leaflet-container' 120 120 9000`, started in the background, began its touch about 7 s after launch. A screenshot taken 5.5 s in showed the map not yet moved. Wait for the command's own output before reading the screen.
- `scripts/phone.sh touch '<marker selector>'` printed `isOnTarget: false` for all four events on its first run, and `true` for all four when run again straight after. Read the line before trusting a tap that changed nothing.

