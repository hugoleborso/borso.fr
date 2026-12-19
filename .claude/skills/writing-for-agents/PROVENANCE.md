# Provenance

`SKILL.md` and `SKILL-MECHANICS.md` are verbatim copies of Matt Pocock's
`writing-for-agents` skill, published at
https://github.com/mattpocock/skills/tree/main/skills/productivity/writing-for-agents
under the MIT licence. The licence text is in `LICENSE` beside them.

Both files stay unchanged, so a later upstream update is a file copy rather
than a merge. Anything specific to this repository goes in the present file.

## Which skill applies to which document

`writing-for-agents` governs documents an agent consumes, which here means
every `SKILL.md` under `.claude/skills/`, `CLAUDE.md`, and anything under
`docs/standards/` that an agent reads while writing code.

The *Writing* section of `CLAUDE.md` governs prose a person reads, which means
commit bodies, pull request descriptions, the dantotsus, and the architecture
decision records.

## This repository's constraint on skills

CLAUDE.md keeps skills markdown only, with no `package.json` and no test
runner. `SKILL-MECHANICS.md` describes frontmatter and invocation choice, and
it does not conflict with that constraint.
