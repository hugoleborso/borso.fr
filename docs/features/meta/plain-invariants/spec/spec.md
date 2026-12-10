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
   Evidence: `scripts/check-vocabulary-paths.sh` refuses any other line.
2. A rule is one plain sentence, or two, of at most 200 characters, with no
   code in backticks. It says what is guaranteed and, when that is not
   obvious, why.
   Evidence: the same gate refuses a backtick and a longer rule.
3. Each rule is followed by the `Held by:` lines of the tests that hold it.
   A rule no test holds is removed: the code already says how, and a sentence
   nothing checks is the defect of
   `docs/dantotsus/a-voided-punch-still-held-its-loop.md`.
   Evidence: the same gate refuses a rule with no `Held by:` line under it,
   and a `Held by:` line with no rule above it.
4. Every existing `Held by:` line that still holds a kept rule survives, and
   every one still names a test that exists.
5. A section left with no rule is removed, with the `Invariants:` line of its
   term in the application's `VOCABULARY.md`.
   Evidence: the same gate refuses a section with no rule.
6. A test title that says more than its test asserts is retitled, so the
   rule citing it stays true. A preview test claimed to drop the poster key,
   and the clone keeps it.

## Out of scope

- Writing new tests so that a removed rule can come back.
- `VOCABULARY.md` definitions, beyond removing an `Invariants:` line.
- Nothing a user of any application sees changes.
