---
summary: 'On the iPhone simulator of `scripts/iphone.sh`, a web app added to the home screen opened on a blank white page on iOS 27.2, and the runs on iOS 27.0 stopped earlier. A defect that only an installed app shows cannot be checked there yet.'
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

The cause of the blank page is unknown. A check in Safari itself is not a
substitute: both defects were reported in the installed app only. Say in the
pull request that such a defect is not reproduced, and ship no fix for it.
