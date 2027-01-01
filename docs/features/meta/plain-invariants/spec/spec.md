# Plain invariants

## Goal

A person new to an application reads its `INVARIANTS.md` files and learns what
the application guarantees, and why, without reading code. Today they cannot.
The files copy the code instead: column lists, function names, file paths and
history notes. The operator saw it while explaining the files to another team,
whose own invariants had drifted the same way and who found most lines
redundant with the code or the tests.

On `main` at b68846335, the new checks below fail 1,458 times over 89 files
(measured): 607 rules name code in backticks, 609 rules have no test under
them, 226 rules run over 200 characters and 16 lines are prose outside any rule.

## Behaviour

1. Every line under a `## ` section of an `INVARIANTS.md` is a rule bullet, a
   bullet's indented continuation, a `Held by:` line or blank.
   Evidence: `scripts/gates/vocabulary-paths.gate.ts` refuses any other line.
2. A rule is one plain sentence, or two, of at most 200 characters, with no
   code in backticks. It says what is guaranteed and, when that is not
   obvious, why.
   Evidence: the same gate refuses a backtick and a longer rule.
3. Each rule is followed by one `Held by:` line, the test that holds it most
   directly. A test beside the `INVARIANTS.md` is named by its file name alone,
   any other by its path from the application folder. The operator asked for
   both after the first version grew the files, measured at 4,033 lines on
   `main` and 4,597 on the branch, because each rule listed every test that
   touched it with its full path.
   A sentence nothing checks is the defect of
   `docs/dantotsus/a-voided-punch-still-held-its-loop.md`.
   Evidence: the same gate refuses a rule with no `Held by:` line under it, a
   rule with two, a `Held by:` line with no rule above it, and a test beside
   the file named by its path.
4. A kept rule keeps one of the tests already cited for it, and every
   `Held by:` line names a test that exists. The one kept asserts every
   claim of the rule. When no single test does, the rule is split into rules
   that one test each holds, or narrowed to what its test asserts.
5. A section left with no rule is removed, with the `Invariants:` line of its
   term in the application's `VOCABULARY.md`.
   Evidence: the same gate refuses a section with no rule.
6. A claim a rule on `main` made, that no rule states now and that the code
   still makes true, comes back as a rule held by a new test. The operator
   chose it over dropping about 90 such rules. The new test fails when the
   behaviour is removed. A claim that only restates a type, a column or a
   signature stays out, and a claim the code contradicts stays out without
   changing the code.
7. A test title that says more than its test asserts is retitled, so the
   rule citing it stays true. A preview test claimed to drop the poster key,
   and the clone keeps it.

## Out of scope

- Changing production code, even where a dropped claim turns out false.
- `VOCABULARY.md` definitions, beyond removing an `Invariants:` line.
- Nothing a user of any application sees changes.
