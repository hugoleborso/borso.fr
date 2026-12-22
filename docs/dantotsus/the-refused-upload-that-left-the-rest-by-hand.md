---
date: 2026-12-22
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#495'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/pr/publish-screenshots.sh]
time-to-detect: 3 days
tags: [screenshots, pull-requests, scripts, aws, meta]
zone: scripts/pr/publish-screenshots.sh
recurs: none (the first entry on a refused upload)
---

# The refused upload that left the rest by hand

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Opening PR #549 from the Mac | one refused upload, then a second try, a second publish, two refused bodies and a Stop hook | one command, one link |
| The reason printed | « The grant of docs/aws-setup.md §12.6 is probably not applied » | the real one, `NoCredentials` |

PR #546 met the same refusal the same night, and its sweep closed it as already covered.

## Causal chain

- The session needed five more steps after the CDN refused the folder.
  - Why? `publish-screenshots.sh --pr` stopped, and printed instructions for the fallback.
    - Why did the instructions cost more steps? They rebuilt the link by hand from the branch and the validation folder, 169 characters, which `check-pr-body.ts` refuses.
      - Why print instructions at all? The same script already held the code that publishes to the orphan branch, forty lines below, and the refusal path never called it.

## Root cause of occurrence

*Thought a refused upload was a missing grant for the operator to apply, actually
every local session lacks AWS credentials, so the refusal is an ordinary day.*

## Detection failure causes

- **The script's test** asserted that the refusal exits 1 and names the orphan branch, so it held the manual step in place.
- **The sweep of PR #546** read the printed fallback as the cover (row 17), and did not count what following it costs.

## Countermeasure

The screenshots of PR #549 went to its orphan branch by hand.

## Eradication

**Type:** structural impossibility (level 1). The refusal path publishes the
folder itself, under `pr-<number>/<stamp>/`, and prints the one short URL. No
step is left between the refusal and the link.

**Reference:** the commit adding this file.

```diff
-    echo "[publish-screenshots] Publish the same files to the orphan branch with the second form of this command, ..." >&2
-    exit 1
+    publish_to_branch "pr-$number/$stamp" "$folder"/*
+    printf 'https://github.com/%s/tree/%s/%s\n' "$repository" "$orphan_branch" "pr-$number/$stamp"
```

**Proof it can fail:** `publish-screenshots.test.ts` refuses the upload with a
stub `aws` and reads the file back from the orphan branch of a real bare
repository.

**Similar instances:** the other refusal of this script, the dispatch of
`screenshots.yml`, leaves the URL valid, so it needs no fallback.
