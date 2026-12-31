# The deployed alarm on the iPhone simulator, 2026-12-31 21:50 UTC

48 cases of 48 give the expected answer on the preview of pull request 633, built from `09cdd9188`. Nothing was injected in the alarm. Each script adds one bar and one field to `/recover`, then moves them.

| State of the page | iOS 26.2 | iOS 27.2 |
| --- | --- | --- |
| At rest, zoomed, zoomed and scrolled, zoomed a little | 8 of 8, run 53040562069 | 8 of 8, run 53033700218 |
| Keyboard open, at rest and zoomed, scrolled or not | 8 of 8, run 53042055241 | 8 of 8, run 53035774307 |
| Toolbar folded, zoomed out again, after a bounce, after a pull, back from another app | 8 of 8, run 53043414214 | 8 of 8, run 53038468848 |

An element in its place gives no report. A bar moved by 60 px gives `tab-bar-off-layout-bottom`, and a field hidden by the keyboard gives `focused-field-off-screen`.

Runs are under https://github.com/hugoleborso/borso.fr/actions/runs/.

Not proven here: a real iPhone, and an iOS version other than these two. The bar while the keyboard closes was measured with the code injected, in `covering-tests-2026-12-31-keyboard-closing.md`.
