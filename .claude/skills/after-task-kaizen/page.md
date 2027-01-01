# The kaizen page

The operator reads it to learn how his software fails and to accept or challenge what you propose. Each subject has its own page, shown as soon as its test passes. One command builds it:

```bash
pnpm exec tsx scripts/kaizen/kaizen-page.ts build <page.html> "<subject>" "<state>" <kaizen.json>...
```

It cuts each snippet from git, so no line of code is ever typed into a page. It reads what the last challenge still contests in the journal of `kaizen.js`, so nobody copies it, and the page says when it found none. Run it on the machine that ran the workflow. What a page holds is defined once, by `kaizenSchema` in `scripts/kaizen/kaizen-page.core.ts`: a point of the chain has its path, its commit and its lines, its sentence names something those lines hold, and a sentence that names nothing is refused. Change the page there, never in a built file.

A title is the gap to the standard in his words, « Archipel : le plateau fait 700 pixels de haut pendant un échange, au lieu de 824 », and never a story.

| Tab | What it holds |
| --- | --- |
| Problème | What he saw beside what he should have seen, the difference framed by `mark`, then his gestures and the figures |
| Cause | The root, as thought and actually, then the gesture that reproduces it. The chain under them goes from what he saw down to the root, repeated as its last link, each point with its real code, the value obtained and the value expected. What the last challenger still contests in the chain, and each disagreement left with him, stand under the root, for the operator to settle |
| Correction | What repairs this occurrence: the diff, then the same screen before and after |
| Éradication | Why the next one cannot be written: what disappears, its diff, the defect written again elsewhere and refused, the similar cases, the figure to check later |
| Changements visibles | Each screen that changes, before and after |

Every sentence there holds code, a measure or a limit, on one line of a phone when it can. Read each « parce que » of *Cause* aloud: the node below must cause the one above, on one screen, with one set of figures. What happened that day, such as a trial, a merge or a review, goes to the proof or to « Pourquoi personne ne l’a vu ».

An eradication ships with the kaizen: the exemption, copy or step that let the defect in is deleted, or code holds it, such as a type, a single function every path goes through, a constraint of the database, a size taken from its box. A lint rule or a test guards it and never stands alone in that tab. A question to ask in the spec, a step in a skill, a line in a document or anything someone must remember is a wish, so it never appears in that tab. When it is worth keeping, *Correction* says it, and it ships in its skill. Read the code after the fix before you claim it: the path that let the defect through is often still there.

A node that only retells the faulty line in words is no cause. The next one says why its author wrote it.

A reader who covers *Correction* and *Éradication* can guess both from *Cause*. When they cannot, the cause is not dug far enough, or the proposal answers something else. A step that is not done yet says « À décider », with what he would see change, what it costs and your recommendation.

The belief of the author is read, never supposed. The faulty commit's `Claude-Session` line names the conversation, and `list_events` reads it. Find the message where the line was decided, and what the agent had read at that moment.

A replay runs the version that was live when he saw the defect, which can differ from the parent of the fix. Check that commit out in a worktree and run it with `scripts/dev-server.sh`. Copy today's script in when that commit lacks it. Seed the values production holds when the defect depends on them, and say on the page that the data is seeded.

Then prove the cause: in that old version, change the faulty line alone and replay from the same saved data.

- Look for the real event in the production traces and logs, and re-read each dated fact there just before you publish.
- When the replay contradicts the dantotsu, correct the dantotsu in the same pull request.
- Two paths to one defect are two chains, behind a toggle.
- At 375 px, crop a screenshot to the part that differs, and quote its message in the caption.
- What you did not observe is written as a hypothesis, on the page too.
- The checks the defect went through stay in the dantotsu. One that must change is part of the eradication.
- Tell one story with one set of numbers. Give a count or a ratio its two terms and its unit.
- A diff he sees opens on one sentence: what happened before, what happens now.
- Every open item says what is done about it. An alert or a case left unstudied is unfinished work, so study it before the page.
- Run `/humanizer` on the text of a piece before its challenge. The challenger opens each name in the repository, and nothing rewrites a sentence he accepted.
- He answers by commenting on the page or in the chat, so no tab holds a button for it. A comment he sends to Claude wakes the session, so never go and look for one: that call asks him for a permission.
