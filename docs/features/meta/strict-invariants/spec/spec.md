# Strict invariants

## Goal

An agent about to add a write path to an application reads the
`INVARIANTS.md` of the folder and learns which properties of the data that
path must keep. Today it cannot pick them out. PR #478 kept every rule a test
holds, so a file mixes true invariants, such as one mailbox signing up once
per concert, with behaviours of one route, such as tonight's concert staying
open all evening. The operator asked why the second kind is called an
invariant, and chose on 2026-12-10 to keep only the first kind.

## Behaviour

1. The word is defined once, in `docs/VOCABULARY.md`, and
   `docs/standards/01-naming.md` gives the one question that sorts a rule.
   Could a new route, assistant tool, script or second request at the same
   moment break it without touching the code that keeps it today?
2. Every rule in an `apps/**/INVARIANTS.md` answers yes. A rule that answers
   no leaves the file. Its test stays, because the test is what holds the
   behaviour.
3. The rules the six restore agents of PR #478 brought back, and that answer
   yes, come back with their test. The tests they wrote for rules that answer
   no also stay, when each one fails without the behaviour it checks.
4. A section left with no rule is removed, with the `Invariants:` line of its
   term in the application's `VOCABULARY.md`. A file left with no section is
   deleted.
   Evidence: `scripts/gates/vocabulary-paths.gate.ts` refuses a section with no
   rule.
5. A test cited for a kept rule asserts the property on the data, read back
   after the write, and not only the answer of one route.

6. A duty of every write, such as telling the open screens or phones what
   changed, is an invariant too, because a new write route can forget it.
7. A defect a kept rule reveals is fixed: a talos todo added with a separator
   in a pair, the last talos passkey removed by two requests at once, and two
   last-loop-lepin runners of one edition sharing a bib, a pragma song keeping
   the Spotify track of its old Deezer track, and a pragma username stored
   untrimmed.
8. The last-loop-lepin admin who gives a runner a bib another runner holds
   reads that the bib is taken, in fr and en, instead of the slug message.
9. The stop hook that asks for screenshots no longer counts a pushed test file
   under site/src as a screen change.
10. On the last-loop-lepin admin, the runner form's error shows in full
    whatever the number of runners, and the edition's dates fit a 375 px card.

## Out of scope

- A gate that sorts rules. Whether a rule answers yes is a reviewer's call.
- Nothing else a user of any application sees changes.
