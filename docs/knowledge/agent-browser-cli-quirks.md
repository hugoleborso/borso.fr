---
summary: 'agent-browser traps: ignored launch flags, wedged sessions, no-op clicks and fills, stale refs, lost routes, leaky offline mode, `networkidle` under Vite, relative screenshot paths, `find` and CSS uppercase, `tab` ids, `addinitscript` refused, an empty `::after` blocking a click, empty WebGL recordings, clipboard grant, Playwright `pages()[0]`.'
triggers:
  commands:
    - '\bagent-browser\b'
    - '[?&]lng=(en|fr)\b'
    - 'AGENT_BROWSER_(USER_AGENT|ARGS)'
    - '\baddinitscript\b'
    - '\brecord\s+start\b'
    - '\brecord\s+stop\b'
    - 'setBlockedURLs'
    - 'connectOverCDP'
    - 'datetime-local'
  output:
    - 'No element found by (text|label) '
    - 'encoder fell (more than|behind)'
    - 'Element not found: text='
    - 'chrome-error://chromewebdata'
    - 'daemon already running'
    - 'Identifier ''\w+'' has already been declared'
    - 'MissingAllowOriginHeader'
    - 'covered by <'
    - 'Unknown ref: e\d+'
    - '(Write|Read) permission denied'
---

# `agent-browser` CLI quirks worth remembering

CLI footguns hit during PR #8 and PR #60 that cost more time than they
should have.

## 1. Launch settings are read only when the daemon starts

`--executable-path`, `--args`, `--user-agent` and their `AGENT_BROWSER_*`
variables are read when a session's daemon starts. Against a running daemon
the flag prints one easy-to-miss line and does nothing:

```
⚠ --executable-path ignored: daemon already running. Use 'agent-browser close' first to restart with new options.
```

Run `agent-browser --session <name> close` first, then open with the setting.

## 2. `agent-browser screenshot` takes a **positional** output path, not a `--output` flag

```bash
# WRONG — creates a literal file named '--output' in the cwd:
agent-browser screenshot @VIEWPORT --output /tmp/shot.png

# RIGHT:
agent-browser screenshot @VIEWPORT /tmp/shot.png
```

The CLI parser doesn't reject the `--output` flag — it interprets it as
the positional `path` argument, then writes the PNG to a file literally
named `--output` in the current working directory. Combined with `git
add -A`, a stray `--output` PNG ends up committed (this happened in
PR #8 — recovery commit `a8dadb4`).

The `--screenshot-dir` flag DOES exist and sets the default output
directory, but the per-call path is always positional.

## 3. No browser setup is needed, and `agent-browser install` is wrong here

Last verified: 2026-10-29 — agent-browser 0.35.2 found the image's Chromium
under `/opt/pw-browsers` with no config file and no flag. `agent-browser
install` would download a second Chromium, and behind the proxy it can fail
with `invalid peer certificate: UnknownIssuer`. Before 0.35.2 the CLI reported
*"Chrome not found"* while a Chromium sat at `$PLAYWRIGHT_BROWSERS_PATH`; see
[`docs/dantotsus/the-browser-was-on-disk-and-unreachable.md`](../dantotsus/the-browser-was-on-disk-and-unreachable.md).

On the Mac, agent-browser 0.45.0 prints a warning at each launch that its
Chrome is behind the current stable release, and advises `agent-browser
install` (PR #549). Read past it. The page opens, and the command stays
forbidden.

## 4. `click` on a ref below the fold of a nested scroller does nothing, and says it did

Observed 2026-08-18. `agent-browser click <ref>` printed `✓ Done` and no
request left the page. The element was real, enabled and 830 px down a 812 px
viewport — inside a `<main>` that owns the scrolling, with `document.body`
itself unscrollable:

```bash
agent-browser eval "(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('Build setlist')); const r = b.getBoundingClientRect(); return { top: r.top, innerHeight: window.innerHeight, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) }; })()"
# { top: 830.8, innerHeight: 812, hit: null }
```

`window.scrollTo` is a no-op on such a page — `document.documentElement.scrollHeight`
equals the viewport height — so the fix is to scroll the container that owns
the overflow, then re-check the hit point before believing the click:

```bash
agent-browser eval "(() => { const m = document.querySelector('main'); m.scrollTop = m.scrollHeight; return m.scrollTop; })()"
```

Read this before concluding that a button is dead. During PR #60 this exact
sequence read as *"the create button does nothing"*, which was wrong, and the
real defect was elsewhere.

## There is no `resize`; the command is `set viewport`

_Observed 2026-08-21 on agent-browser 0.27.0._ Widths are changed with
`agent-browser set viewport <w> <h>`, listed under *Browser Settings* in
`--help`. There is no `resize` command, and `--width` / `--height` passed to
`open` are accepted and ignored, so a pass that thinks it measured 390 px
measured whatever the default is. Check `agent-browser get box body` after
setting it if the numbers matter.

The same section carries `set device <name>`, which does **not** give a coarse
pointer — see [`agent-browser-coarse-pointer-emulation.md`](./agent-browser-coarse-pointer-emulation.md).

## The `eval` scope is shared between calls, so `const` collides

_Observed 2026-08-21._ Two `eval` calls in a row, each declaring the same
name, fail on the second:

```bash
agent-browser open "data:text/html,<p id=x>hi</p>"
agent-browser eval "const el = document.getElementById('x'); el.textContent"
# "hi"
agent-browser eval "const el = document.getElementById('x'); el.tagName"
# ✗ Evaluation error: SyntaxError: Identifier 'el' has already been declared
```

The declarations persist in one scope for the life of the session, so an
iteration loop that reuses an obvious name dies on its second turn with an
error that names a JavaScript problem rather than a CLI one. Wrap every
snippet in an IIFE — `(() => { … })()` — which is the form the examples above
already use, and the collision cannot happen.

## A session wedges after roughly forty drives, and the symptom reads as an application defect

This is the expensive one, because it does not announce itself as a tooling
problem. Three times in one task (2026-09-16), two different agents, a session
stopped completing its fetches after roughly forty to fifty page drives:

- a reload never returned and the panel rendered with every query empty;
- a React mutation stayed pending, so a button read as permanently disabled;
- a panel froze mid-round showing `TIME LEFT 0s`, with the request log holding
  two polls where thirty were due.

Each of those is exactly what a real defect looks like from a browser. A
validator that records a FAIL here records a false one, and the only evidence
that tells the two apart — how many times this session has been driven — is
not visible from inside the session.

**Before recording a FAIL on a page that looks frozen, run `agent-browser
--session <name> close`, reopen the page and check whether the symptom survives
a fresh browser.**

A long-lived session can also report a resource as missing. On PR #493 the
default session saw an IGN orthophoto tile answer 404, and
`scripts/browser/broken-images.sh`, now the `screenshot-page-health` hook, failed on it, while `curl` and a fresh
session got 200 for the same URL (observed by PR #493's visual validator).

Page errors outlive the page that threw them. On PR #536 the first screenshot
of a reused default session, which had lived through Vite HMR reloads while
the implementer worked, listed `useContext` and `useRef` null TypeErrors
through the `screenshot-page-health` hook. After `close` and a fresh `open` the
same page listed none (observed by PR #536's visual validator). Before a FAIL
rests on a `[page-health]` error, close the session, reopen the page and
screenshot it again.

## `find label … fill` can print `Done` and leave the field empty

On PR #118's account page, `find label "SECRET ICAL ADDRESS" fill <url>`
printed `Done`, and the input stayed empty. The `Save` that followed sent an
empty address, and the server's refusal read as a validation defect in the
application. Read the field back with `get value <ref>` after every fill, or
fill by the ref from a fresh `snapshot`, before treating what the server says
as a finding.

## On macOS, seen on PR #509 (2026-12-16)

Both were logged by its visual validator, and the sweep did not run them again.

- `agent-browser check` on a React checkbox that saves on change printed `effect_not_observed`, sent two writes and left the box checked. A plain `click` sent one. Use `click`, then read `checked` with `eval`.
- `agent-browser record start` answered `ffmpeg not found or failed to execute`. The operator's Mac has no ffmpeg, so a motion assertion there is proved with timed screenshots.

## A long idle wedges the session the same way forty drives do

After an eighty-minute wait on PR #118, every `fetch` the page made answered
`TypeError: Failed to fetch` until the daemon was restarted. The application
was fine, and a fresh session loaded it at once. If a validator has to wait
for a time window, close the session and open a new one afterwards rather than
reuse the one that sat idle.

## `--session` silently discards the page when a later call omits a launch flag

Calling the same `--session` again without a launch flag it was created with —
`--init-script`, for instance — drops the page and its globals. The next `eval`
then fails with a `ReferenceError` and a `SecurityError` on `about:blank`,
naming neither the session nor the missing flag. Pass every launch flag on
every call to that session, or accept that the session is new.

Observed 2026-09-16.

## `batch` re-parses each quoted command and strips the inner quotes

`eval __vote.vote('Wonderwall')` inside a `batch` reaches the page as
`vote(Wonderwall)` and dies with a `ReferenceError`, while the identical `eval`
outside `batch` works. Anything carrying quoted arguments goes as its own call.

Observed 2026-09-16.

## `find` rejects `--name` placed before the action

The working order is action first, then `--name`. The CLI's own help prints the
option list under a `Usage` line that puts `[action]` last, so the order that
works is not the order the help suggests.

Observed 2026-09-16.

## A ref goes stale within a second when the accessible name carries live text

A pool row whose accessible name includes a live vote count and a countdown
gets a new ref on every one-second poll, so click-by-ref loses the race. Find
and click in the same beat, or drive the element by a stable attribute instead
of by ref.

Observed 2026-09-16.

## 0.35.2: settings that do nothing, and settings that restart the browser

_Measured on PR #193 (2026-10-24) and re-checked on 2026-10-25._

- **`--user-agent` is ignored.** `agent-browser --session x --user-agent Foo open …`
  leaves `navigator.userAgent` at `HeadlessChrome/…`; the environment variable
  `AGENT_BROWSER_USER_AGENT` works.
- **A changed user agent or flag list relaunches the browser, silently.** The
  daemon compares `AGENT_BROWSER_USER_AGENT` and `AGENT_BROWSER_ARGS` on every
  call, so a later call that omits the user agent, or a fake-microphone flag
  the session was launched with, restarts Chromium on `about:blank`: the page,
  the session cookie and the CDP port are gone, and the next step fails as if
  the application had logged you out. Export both variables once in the shell
  that drives the session, rather than setting them on one call.
- **`addinitscript` answers `Unknown command`.** It was listed in `--help` on
  0.35.2. On 0.45.0 the help lists only `removeinitscript`, and the command is
  still refused (measured 2026-12-15). Pass `--init-script` when the session
  opens, inject over CDP (`Page.addScriptToEvaluateOnNewDocument`), or serve a
  stub with `network route --body` as PR #493 did for the Google script.
- **`fill @ref ""` keeps the old value** and prints `Done`. On PR #354 an
  empty-name case ran with the previous name still in the field. Clear a
  field with `eval` (set `value` to `''`, dispatch `input`) or select it and
  press `Backspace`, then read it back with `get value`.
- **`fill` on an `input[type=datetime-local]` leaves it empty**, with no error,
  and digits typed into its spin-button segments are ignored too (PR #381). Set
  the value through `eval` and dispatch `input` and `change`.
- **`display-mode` cannot be emulated.** Chromium ignores it in
  `Emulation.setEmulatedMedia`, and agent-browser has no setting for it, so a
  `display-mode: standalone` assertion needs a `matchMedia` shim and says so in
  the report.

## A redirect to a closed loopback port lands on `chrome-error://chromewebdata/`

An OAuth consent page ends by redirecting to the client's `redirect_uri`,
which for a command-line client is `http://127.0.0.1:<port>/callback`. When
nothing listens on that port, Chromium shows its own error page, and
`get url` answers `chrome-error://chromewebdata/` instead of the address the
page redirected to, so the `code` and `state` a validator wants to read are
gone. PR #206's consent rows hit this (`implementation-07-7` in
`docs/features/pragma/assistants-act-on-pragma/kaizen.md`).

Start a listener on the port before pressing Allow or Deny, so the redirect
lands on a real page; its log then holds the request line with `code` and
`state`. The agent that hit this did not record its exact commands, so this is
the shape rather than a measured recipe:

```bash
python3 -m http.server 8976 --bind 127.0.0.1 > callback.log 2>&1 &
agent-browser click @e7              # the ref snapshot gave the Allow button
grep 'GET /callback' callback.log     # GET /callback?code=…&state=… HTTP/1.1
```

## `get cdp-url` on a session that was never opened launches a browser

Logged by PR #224's `browser-simplify` agent, not re-measured since. `agent-browser
--session <name> get cdp-url` on a session with no daemon does not fail. It
starts a browser on `about:blank` and prints that browser's URL, so a script
that reads the URL to attach to an existing page attaches to an empty one.
Open the page in that session first, then ask for the URL.

## A routed response carries no CORS headers

Logged by PR #261's `visual-validator`, with agent-browser 0.35.2.
`agent-browser network route '<pattern>' --body '<json>'` answers with the body
and no `Access-Control-Allow-Origin`. A page calling a cross-origin API, such
as any preview (see [`preview-api-cross-origin.md`](./preview-api-cross-origin.md)),
rejects the mock as `MissingAllowOriginHeader`, and the app's retry then reads
like a retry loop in the app. Mock a same-origin path, or drive `pnpm dev`,
where the Vite proxy keeps the API same-origin.

## Offline emulation does not close an open WebSocket

Logged by the same agent. `Network.emulateNetworkConditions` with
`offline: true` blocks new requests in Chromium but leaves an already open
WebSocket open and delivering. It cannot simulate a phone losing its socket.
Close the socket from the page (an init script that keeps a handle on each
`WebSocket`) or hide the tab, if the app closes its socket when hidden.
A proxy that cuts the site's port does not close it either: the local socket
listens on its own port, which `scripts/dev-server.sh` sets as `SOCKET_PORT`
(PR #593).

## Back online, the page sends what waited before the next command

Logged by the visual validator of the sweep of PR #597. On pragma, a change
kept with no network left for the server between `agent-browser set offline
off` and the next `open`, so its kept record could no longer be edited. Open
`about:blank` while still offline, then go back online: the record stays on the
disk until the app is opened again.

## `network route` cannot answer with a status

`agent-browser network route --help` lists `--abort`, `--body` and
`--allow-origin`, and no status (read on agent-browser 0.45.1). A 500 to one
request cannot be mocked there. The same validator got it from the local
database, with a trigger on the table the request writes.

## Offline emulation and route aborts miss service-worker and worker requests

_2026-11-13_ (PR #321, logged by `visual-validation-01` and `visual-validation-02`):
`agent-browser set offline` and `network route <url> --abort` act on the page's
own requests. A fetch that the service worker makes, or answers from its cache,
goes through. So an "offline and not cached" row passes or fails for the wrong
reason on any app that registers a worker, which every PWA here does.
Reproduce that row with the worker never registered: launch the session with an
init script that replaces `navigator.serviceWorker.register` by a function that
returns a promise that never resolves, and only then open the page. The
`--init-script` section below says why the launch has to be fresh.

_2026-11-14_ (PR #321, `board-feel-01`): CDP `Network.setBlockedURLs` does not
block the script of a dedicated `Worker` either. To simulate a Stockfish worker
that fails to load, stub the `Worker` class from an init script, with a
constructor that fires `error` on the next tick.

## `--init-script` against a running daemon is ignored, and relaunching drops the sign-in

_Logged by `impl-5` and `fix-3` on PR #278 (2026-11-05)._ `--init-script` is
a launch setting, like the ones in section 1, and against a running daemon it
does nothing, with no warning. Closing the session to relaunch with the script
also drops the session cookie, so a gated app lands on its sign-in page. Pass
`--init-script` on the call that opens the session, before signing in.

## `record start <path> <url>` opens the url without the session's cookie

_Logged by `vis-val` on PR #278._ The recording opens `<url>` in a fresh
context, so a gated screen recorded that way is the sign-in page. Open the
screen in the session first and record from there.

## Under `pnpm dev`, the resource timing buffer is full before the first API call

_Logged by `impl-4` and `vis-val` on PR #278._ Vite serves each source module
as its own request, and Chromium keeps 250 resource timing entries by default.
`performance.getEntriesByType('resource')` then holds no `/api/` entry and a
request count reads 0. Raise the buffer before the app loads, from the init
script the session opens with:

```js
performance.setResourceTimingBufferSize(5000);
```

## An element screenshot stops at the border box, so a box-shadow ring is cut off

_Measured 2026-11-23, agent-browser 0.41.2._ `agent-browser screenshot '#mark' out.png`
captures the element's border box. A ring drawn with `box-shadow` lies outside
it, so it is missing from the image: a 40 px box with an 8 px ring gave a
40 by 40 shot, and its 12 px padded parent gave 64 by 64 with the ring. To show
a ring, such as Skull King's highlighted porthole, screenshot a parent with
room around the element, or the viewport.

## `fill @ref ""` prints `Done` and leaves a controlled input unchanged

Logged by PR #410's `visual-validator`. Filling a React-controlled input with
an empty string changed nothing, so a clear-and-save test read as a save that
ignored empty fields. Read the field back with `get value <ref>` before
judging the save. A select-all then `press Backspace` may clear it (not tested).

## A screenshot with a relative path lands in the daemon's folder

Logged by PR #410's `perforation-agent`, again on PR #494 and on PR #493.
`agent-browser screenshot shot.png` resolves the path against the directory the
session's daemon started in, not the shell's (measured on 0.45.0, 2026-12-15).
On PR #410 and #494 that was another agent's scratchpad folder. On PR #493 it
was the repository root, where `git add` can pick the PNG up. Pass an absolute
path.

## No route holds a request pending

`agent-browser network route` answers a request with `--body` or fails it
with `--abort`, and has no form that leaves it pending. A loading state is
checked by sending CDP `Fetch.enable` with a `patterns` entry for the URL
yourself, on the port of `agent-browser get cdp-url`, and answering no
`Fetch.requestPaused` until the screen is read. The visual validation of
talos PR #464 did this for the counts on « Mémoire » (row M4).

## A routed read inside pragma's read-batch cannot be mocked alone

Logged by PR #410's `build-agent`. pragma sends its reads in one
`POST /api/read-batch`, so `network route` on `/api/concert-registrations/upcoming`
never matches. Faking one answer took an init script that rewrites `fetch`,
then a fresh session, because `--init-script` is ignored by a running daemon
(see above).

The public concert page at `/` is not batched. On PR #458 it sent a plain
`GET /api/concert-registrations/upcoming`, and `network route` with `--body`
answered it directly. The seeded concert has no poster and no prize, and no
poster can be seeded locally because no bucket runs here, so a check of the
poster layout routes that read with a `data:` URL SVG as `posterUrl`. After a
sign-up was submitted, the route stopped applying until `agent-browser close`
and a fresh `open`, so route again after any write.

## Related

- [`agent-browser-cdp-click-no-op-on-react-onclick.md`](./agent-browser-cdp-click-no-op-on-react-onclick.md)
- [`agent-browser-coarse-pointer-emulation.md`](./agent-browser-coarse-pointer-emulation.md)
- [`visual-validator-image-size-limit.md`](./visual-validator-image-size-limit.md)

## `cookies get` lists only the current page's origin

With the page on a routed `https://claude.ai` stub, `agent-browser cookies get` printed nothing, even right after `cookies set probe 1 --url http://localhost:5180`. It lists the cookies of the page's own origin. Open a page of the origin you want to read first (seen while validating PR #435's consent flow, 2026-11-29).

## `network route` cannot hold a response in flight

`agent-browser network route` aborts a request or answers it, and has no
delay. So "a tap during its own write does nothing" cannot be shown by
holding the write open. Two visual rounds of PR #465 graded P2.8
UNVERIFIABLE for this (2026-12-08). A component test that holds the request
open, as `ProposalBoard.test.tsx` does, is where that claim is checked.

## Traps seen on PR #480 (2026-12-10)

- `agent-browser wait --load networkidle` timed out after 25000 ms on the borsouvertures Explore screen, which had already rendered. Vite's dev server keeps a socket open, so the network never goes idle. Wait for an element instead.
- `agent-browser errors` printed a bare `✗` with no text after a React render error, while `agent-browser console` held the message. Read the console.
- `agent-browser console` keeps the lines of every earlier navigation. Run `console --clear` before each case you read on its own.

## Traps seen on PRs #494 and #496 (2026-12-13)

- `click @ref` refused with `covered by <::after>` where the `::after` belongs to the clicked button itself, a talos focus chip that widens its tap area that way. Tap it with `scripts/phone.sh touch`, which resolves the chip's button (seen by the visual validator).

- `agent-browser route <url> --abort` answers `Unknown command: route`, although `--help` lists routing. The command is `agent-browser network route <url> --abort` (measured on 0.45.0).
- `fill @ref ""` emptied the input on screen and left a React-controlled « Ajouter » enabled. Backspace presses fired the change and disabled it. Clear a controlled input with key presses (seen by the visual validator).
- `wait '[role=dialog]'` timed out after 25000 ms while `document.querySelector('dialog[open], [role=dialog]')` found the open talos day sheet. Wait with `wait --fn` on that query instead (seen by the visual validator).

Talos's opening animation covers the screen with a `fixed inset-0` layer that a tap or click closes, so the first input after a load lands on it. `scripts/phone.sh touch` now waits until nothing covers the target. `agent-browser click` does not, so wait for `[data-testid=opening]` to leave first.

## `find` and `text=` match the DOM text, while the snapshot shows the screen

_Measured on 0.45.0, 2026-12-15, on a `data:` page with
`<button style="text-transform:uppercase">Valider</button>`._ `snapshot` names
the button `"VALIDER"`, as the screen shows it. `find text VALIDER` answers
`No element found by text 'VALIDER'`, and `find text Valider` finds it. A label
uppercased by CSS behaves the same way: `find label 'ADRESSE E-MAIL' fill`
found nothing, and `find label 'Adresse e-mail' fill` filled the textbox.
`click 'text=Valider'` finds nothing with either spelling, so a `text=` target
belongs to `find` or to `scripts/phone.sh`, never to `click`.

So a name copied from a snapshot or a screenshot misses whenever the app
uppercases with CSS, as last-loop-lepin does. PR #493 lost time on this three
times, with `VALIDER`, `RUNNERS` and `KEYPAD`. Take the spelling from the i18n
catalogue or from `get text`, or target a CSS selector such as `[role=tab]`.
`scripts/phone.sh touch 'text=…'` also compares the rendered text since PR
#493's kaizen, so it accepts either spelling (measured on the same page).

## Traps seen on PR #493 (2026-12-11 to 2026-12-15)

- `select @ref` with a ref taken before a navigation printed `Done` and changed
  nothing. A ref from a fresh `snapshot` worked (observed by PR #493). Take a
  new snapshot after every navigation.
- `fill '(//input[@type="time"])[2]' '01:05'` printed `Done` and the time input
  kept its old value. `fill @ref` from a snapshot worked (observed by PR #493).
  Read a time or date field back with `get value`.
- At 375 and 390 px, `click @ref` refused a button as covered by
  `a.flex.min-h-11`, last-loop-lepin's fixed bottom navigation, even after
  `scrollintoview`. `scroll down 150` before the click cleared it (observed by
  PR #493). `scrollintoview` can park the target under any fixed bar.
- `tab` takes stable ids such as `t1`, or a label you assign, not a position
  (measured from `tab --help` on 0.45.0, whose main help still prints
  `tab [new|list|close|<n>]`). On PR #493 `tab 0` was refused and the next
  `find … click` ran on the other tab. Read the ids from `tab list`.
- `wait 'nav'` timed out after 25000 ms on `/` and `/compte` while the snapshot
  listed `navigation "Navigation principale"` (observed by PR #493; on a static
  `data:` page `wait nav` returned at once, measured). Like the dialog case
  above, wait with `wait --fn` on a `document.querySelector` instead.
- A `curl` cookie jar marks an HttpOnly cookie by starting its line with
  `#HttpOnly_`. A copy that drops comments with `grep -v '^#'` drops the
  session cookie, and the page reads signed out (observed by PR #493). Strip
  the `#HttpOnly_` prefix instead of the line before `cookies set`.
- The Google sign-in button needs `/api/auth/config` mocked locally; see
  [`last-loop-lepin-google-sign-in-runs-only-in-prod.md`](./last-loop-lepin-google-sign-in-runs-only-in-prod.md).

## The error buffer outlives a navigation, and a probe page needs no server

Seen on PR #507's sweep (2026-12-16).

- `agent-browser errors` lists every page error since the session started or
  was last cleared. A TypeError thrown on one page was still listed after
  `open about:blank` (measured). `errors --clear` empties it.
  The `screenshot-page-health` hook reads and clears it after each screenshot.
- To try a check on a page that throws or loses an image, write the HTML to
  your scratchpad and `agent-browser open file://<absolute path>`. It loads,
  throws and reports like a served page (measured), so no `http.server` is
  started and none is left to stop.

## Traps seen on PR #511 (2026-12-16)

Each line was logged by a visual validator at the place named, and the sweep did not run it again.

- `agent-browser wait '<selector>'` timed out at 25 s while the element was already there. It happened with `[role=tab]` on the 3L home page and with `.leaflet-drag-target` in the `phone` session, where an `eval` in the same session read the class. Poll with an `eval` script instead. One cause is known: `wait` looks at the first match only. `wait 'section li'` waited on a 0 x 0 row of a hidden view while the list was drawn (PR #604). Name the visible container in the selector.
- `agent-browser fill <ref> ""` printed `Done` and left the input's value in place. `press Control+a` then `press Backspace` cleared it.
- `agent-browser find role button click --name <text>` printed `Done` with no button of that name. The page changed language anyway, so read the page state rather than the exit line.
- `agent-browser click 'text=AERIAL'` found nothing while the snapshot named the button AERIAL. A loop over basemaps then ran on the one already shown. Click through snapshot refs.
- `agent-browser press ArrowUp` on a focused Leaflet map moved it once, by 80 px, and not on the 49 presses after. Drag with `scripts/phone.sh swipe` instead.
- A session driven about forty times got HTTP 404 for IGN tiles (`data.geopf.fr`) that `curl` and a refetch in the page loaded with 200. A fresh session loaded 84 of 84. Close and reopen the session before calling a tile missing.

## Traps seen on PR #532 (2026-12-19)

Each line was logged by a visual validator, and the sweep did not run it again.

- `get text 'dialog'` returned an empty line while the open dialog held two labelled buttons (skull-king on `:5178`). Read the dialog through `snapshot`.
- `click @e30` failed with `Unknown ref: e30` right after `press Escape`, though a fresh snapshot listed the same button as `e30`. Take the snapshot after the key press, then click.
- skull-king has no in-app language control. Its English strings were reached by `eval` importing the i18next module at the `/@fs/.../apps/skull-king/node_modules/.vite/deps/i18next.js?v=` URL listed in `performance.getEntriesByType('resource')` and calling `changeLanguage('en')`. The root-relative `/node_modules/.vite/deps/i18next.js` import changed nothing.
- The fixed-bottom-bar refusal of PR #493 above came back on last-loop-lepin `/compte` at 375x812. Scroll first.

## `click` refuses a target covered by its own empty `::after`

On PR #515's sweep, `click @ref` on pragma's `a[data-variant]` buttons
(« Trouver un créneau » on `/sessions`, « Modifier » on a song) was refused
with « covered by <::after> ». `document.elementFromPoint` at the centre
returned the anchor itself, and its `::after` is absolute with empty content
(measured by the `visual-validator`, 2026-12-16 14:07). The click hit-test
counts the pseudo-element as another element. Click through
`eval "document.querySelector('<selector>').click()"`, or tap with
`scripts/phone.sh touch '<selector>'`.

## `record stop` on a WebGL canvas leaves an empty file

_Logged by `visual-validator` on PR #523._ On pragma's 3D stage at 1440 by
900, `record stop` printed "Recording encoder fell more than 500 ms behind
capture" and left a 0-byte `.webm`. A page that redraws a WebGL canvas every
frame outruns the encoder here. Show the change as a sequence of numbered
screenshots, before and after, which the *Screenshots* comment pairs.

On PR #558 the same empty file came from plain pages too, with this message or
"fell behind by more than 16 buffered frames", in eight agents' logs. Each time
the machine carried other agents' suites, at a load average above 30 on four
cores where one was written down. `record start --fps 6` to `12` and a second
take gave a file. On borso.fr's home the take held once the galaxy's WebGL
context was lost first.

## The clipboard refuses until a CDP grant is held open

_Logged by `visual-validator` on PR #525, and on PR #493 before it._ On
`http://localhost`, `agent-browser clipboard write` and `clipboard read` both
fail with `NotAllowedError: ... Write permission denied` (or `Read`). Headless
Chromium grants no clipboard permission. A `data:` page fails earlier, because
it is not a secure context and `navigator.clipboard` is undefined.

Grant it over CDP, with the page's origin, and keep that CDP session open
while you copy (measured 2026-12-18, `write` then `read` returned the text).
A grant sent from a process that exits at once is gone by the next command.

```js
// grant-clipboard.cjs <cdp-url> <origin>; run it in the background
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP(process.argv[2]);
  const session = await browser.newBrowserCDPSession();
  await session.send('Browser.grantPermissions', {
    origin: process.argv[3],
    permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
  });
  setInterval(() => {}, 60_000);
})();
```

A copy button the validator clicks is different. Its `writeText` runs on a
user gesture and succeeds with no grant, so the page's success message proves
nothing about the text (`visual-validator` on the PR #525 sweep, 2026-12-18).
Reading the text back still needs the grant.

Take the URL from `agent-browser get cdp-url`, start the script with
`run_in_background`, then click the page's copy button and read the text with
`agent-browser clipboard read`. Stop the script by its task id. Wrapping
`navigator.clipboard.writeText` with `eval` still works when only the argument
matters, but it never proves the browser accepted the write.

## Traps seen on PR #557 (2026-12-22)

Each was seen by its validators, on 0.45.0.

- `network route 'https://lichess.org/api/games/**' --allow-origin '*'` left the page's fetch failing. The same body on `'**/api/games/user/**' --allow-origin 'http://localhost:5173'` answered 200.
- One `eval` that walked 86 pages ended with `CDP command timed out: Runtime.evaluate`. Store the result on `window` and poll it.
- `checkVisibility()` answered true for an SVG circle inside a `<g>` that computes to `display: none`, and a vertical SVG line has a box of zero width. Compare pixels when a drawing's edge matters.

## Traps seen on PR #556 and PR #563 (December 2026)

- A fresh session prints that Chrome is behind the stable release and to run `agent-browser install`. Ignore it. The container's browser is the pinned one, and that command is forbidden here.
- A session started with no window size opens at 1280 x 577, under every size a screen must fit, so the scroll check printed a finding on a sound screen (PR #603). `.claude/settings.json` sets `AGENT_BROWSER_ARGS` to `--window-size=1280,863`, which gives 1280 x 720 (measured on 0.45.1). A command that sets its own `AGENT_BROWSER_ARGS` repeats that flag.
- `--lang=fr-FR` leaves `navigator.languages` at `en-US`. `AGENT_BROWSER_ARGS='--window-size=1280,863,--accept-lang=fr-FR,fr'` with `LANGUAGE=fr` changes it, before the daemon starts.
- `open` on another URL keeps the page it left, and its WebSocket, for over 60 s. `close` drops both within 3 s, so close the session to test a player who leaves.

## Playwright's first page is not always agent-browser's (PR #576, December 2026)

Attached with `connectOverCDP`, `browser.contexts()[0].pages()[0]` was Chrome's hidden `chrome://new-tab-page/` in two starts out of three (measured on 0.45.0). A script that navigates it leaves two tabs of the application. agent-browser then holds the one the script opened, which never received `set viewport`: its next screenshot came out at 1280 x 577 instead of 375 x 667. Pick the page by its URL, `pages().find((page) => page.url().startsWith(appUrl))`, and run `set viewport` again after a script that opened a page.

## Traps seen on PR #582 (December 2026)

- `network route` has no `--status`. It prints its usage and exits 1, so a script without `set -e` goes on with no route, and a deletion meant to be refused reached the server. To answer a status, use Playwright's `page.route` over CDP, or `Fetch` over raw CDP when the machine is loaded, because `page.route` then left pages blank for over 14 s.
- A script attached with `connectOverCDP` can print its last line and stay alive for 10 to 40 minutes after `browser.close()`. End it with `process.exit()`.
- Four sweeps in parallel on one session change each other's viewport, insets and network state. Run one sweep per session.
- A script written for another run can exit 0 and print nothing. Count the cases it measured before you read an empty answer as a pass.

## Traps seen on PR #616 (December 2026)

- While `agent-browser record` ran, Archipel ignored presses that it answered in six new games without recording. The webm also jumps every 4.27 s, at its keyframes, where the canvas read in the page does not. Frames taken with `Page.startScreencast` over CDP gave the film. Playwright's `recordVideo` left no file.
- An idle session keeps drawing. Eleven of them on pages with a live WebGL sea took about a third of a core each, and a test run of 107 s took over ten minutes. `.claude/settings.json` sets `AGENT_BROWSER_IDLE_TIMEOUT_MS` to ten minutes, so a session left longer than that starts again on an empty page, signed out. Close a session when its script ends.
- `reload` can time out after 25 s waiting for `load` on a running game, and the page is usable. Wait for an element instead.
