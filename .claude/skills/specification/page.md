# The spec page

The operator reads the spec here and never opens `spec.md`. The page is a private artifact in short, plain French, built as [`humanizer/PROVENANCE.md`](../humanizer/PROVENANCE.md) says. Publish it with the session's artifact tool, write its link under the title of the spec as `Page: <url>`, and republish the same artifact at each change of the spec. Its HTML stays in the scratchpad.

One tab per step of the template:

| Tab | What it holds |
| --- | --- |
| Pourquoi | Who it is for, what changes for them, and the success figure with its baseline, threshold and delay |
| Résultat | What he will see, the link to the mockup artifact, and by name every changed screen that has no mockup. A screen that moves or waits on its own plays there at two or three speeds, and he picks one |
| Cas d'usage | The journey as a diagram, then the edge and error cases |
| Questions, options et décisions | His decisions and those made for him, under two separate headings. Each has its options and the reason each refused one was refused. Each library choice is a table comparing the candidates on the threshold of `docs/standards/13-dependencies.md` and on what each covers |
| Changements | The data and the parts that change, as a diagram |
| Mise en production | The alerts and what each one means, the success check, and what is needed from him |

The go has no tab. It is asked in the chat and recorded in `spec.md` alone.

Show him the page once each item of the table is on it. An item with nothing to say reads « Aucun » and why. After the go, `/check-feature-success` adds what was decided without him to the fourth tab.
