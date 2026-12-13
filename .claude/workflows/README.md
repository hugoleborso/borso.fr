# Project workflows

A Dynamic Workflow saved here is available to every clone of this repository
as a named workflow, and `/feature-pipeline <spec-path>` executes it instead of
generating a script from scratch.

**Nothing is saved here yet.** Every launch regenerates the script from the
[`/feature-pipeline` contract](../commands/feature-pipeline.md). The
[operator runbook](../../docs/knowledge/dynamic-workflow-feature-pipeline.md)
says to commit the script after the first successful run, and nobody ever did.

That costs correctness nothing: the contract is the durable artefact and the
generated script is derived from it. This folder exists so that the sentences
pointing at it are true, because
[`scripts/check-named-paths-exist.sh`](../../scripts/check-named-paths-exist.sh)
refuses a path an instruction names and the tree does not have.

To save one: run `/feature-pipeline`, then `/workflows` → select the run →
press `s` → choose a path in this folder, and commit it. Update the two
documents above in the same commit, because they currently say no script is
committed.
