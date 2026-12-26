---
summary: 'On the iPhone simulator of `scripts/iphone.sh`, a web app added to the home screen opened on a blank white page on iOS 27.2, and the runs on iOS 27.0 stopped earlier. Open the page edge to edge in a small Swift app instead, which showed a jump after a rotation that Chromium does not.'
triggers:
  commands:
    - 'scripts/iphone.sh'
---

# An installed app does not start on the iPhone simulator

Seen on 2026-12-26, while looking for a blur at the top of an installed app and
a jump after a rotation. The page works in Safari on the same simulator.

- iOS 27.2: borsouvertures, added to the home screen and started from there,
  stayed blank and white, with the inspector attached and without it.
- iOS 27.2: Skull King, tried as a control, never showed its icon on the home
  screen, so it proves nothing about the other app.
- iOS 27.0: one run stopped before the app loaded. Three got no Mac.

The cause of the blank page is unknown.

What works instead is a small Swift app whose only view is a `WKWebView` over
the whole screen, insets included. The same day it showed the tab bar of
borsouvertures laid out at the landscape width after each turn back to
portrait, which Chromium does not show. It turns the phone with
`requestGeometryUpdate`, opens the keyboard, reads the positions at each frame
and films the screen. Its files are under `scripts/browser/turn-shell/` in
commit `f0aa42dfffa188c49d22667044339236701194b1`, with the workflow step that runs them in
`.github/workflows/iphone.yml`. Fetch that commit, copy them on a branch, and
run `IPHONE_REF=<branch> scripts/iphone.sh`.

Safari is no substitute for it. On the same simulator, over 16 turns in Safari,
the `fixed` bars of Archipel and Last Loop Lépin were never at the width of the
other orientation, read at each frame
([run](https://github.com/hugoleborso/borso.fr/actions/runs/51974369805)). So a
clean turn in Safari says nothing about the page opened edge to edge.

It is not the installed app. `display-mode: standalone` was not checked in it,
and the blur iOS adds at the top of installed apps was not looked for there.
