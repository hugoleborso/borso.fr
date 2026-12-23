---
summary: 'An installed iPhone web app can get a page one status bar shorter than the screen, such as 812 px of 874, and no source says which top inset iOS then reports. Test the short heights with the inset at 0 and counted.'
triggers:
  commands:
    - 'set viewport 375'
    - 'setSafeAreaInsetsOverride'
---

# An installed iPhone app is shorter than the screen

The operator reported on 2026-12-22 that the latest Safari makes installed apps
smaller. [WebKit 301994](https://bugs.webkit.org/show_bug.cgi?id=301994) holds
measures of a page 812 px high on a screen of 874.

The sizes PR #557 checked are 375×647, 375×762, 402×812 and 440×894, each with
the top inset at 0 and still counted. They are the screen minus its status bar.
No iPhone runs here, so the inset iOS reports in that state is unknown.

Never write a layout against a list of heights. Tie what must fit to the room
it has, with a size container, as
[`the-screen-sizes-that-never-held-the-next-one`](../dantotsus/the-screen-sizes-that-never-held-the-next-one.md)
shows.
