# What the operator asked and corrected around PR #615

Restated in engineering words, with no quote, because the repository is public. One transcript read, the one of the session that shipped PR #606, ran its kaizen and shipped PR #615. Times are UTC, on 2026-12-27.

## The feature

- 01:26: the go for six applications. An action made offline fails at once and says so, instead of leaving later. It answers a closed question asked after the kaizen of PR #606 found the default network mode of the query library.
- 03:39: the go to merge, given before the pull request was open. The session merged at 08:56, once the reviews and CI were green.

## Corrections

- 01:30: asked why subagents stop to ask for permissions.
- 03:37: refused an explanation of mutation tests, which came from the operator. A term the operator brought to the repository is never explained back.
- 03:37: the punch screen of Last Loop is too crowded, because its tabs take too much room and the page holds too much. Not changed in PR #615, on the operator's word. Still to do.
- 03:38: asked why the session had been renamed again, and told it to move forward.

## Facts only that session holds

- Technical reviews of the whole branch: 1100, 1200, 1300 and 1430 failed, 1400 and 1500 passed. Most findings were in Last Loop, on forms and on lists kept from an earlier read, beside the change asked for. The later reviews, 1530 to 1630, read test changes only and passed.
- The pull request opened with a red `app-tests (last-loop-lepin)`. A gate that exists only in CI refused a test file of 34 s. Twenty of its tests each waited one second for the second try of a refused read. No local gate names such a file before the push.
- `archipel-table` then went red once, on a commit that changed no file of Archipel, after two green runs. `show()` in `apps/archipel/browser/browser-table.test-utils.ts` waits a fixed 100 ms. The test measured the turn mark while a transition took it from 16 to 14 px. With the processor slowed 12 times through the browser's own protocol, the old test failed and the new one passed. Eight busy loops on four cores had not shown it.
- Each new commit after a green run, a report included, cost one more whole CI run before the merge.
- The preview of Last Loop has no organiser an agent can sign in as, because the preview takes the production list of organisers. The video was filmed in Skull King.
