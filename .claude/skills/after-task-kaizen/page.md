# The kaizen page

The operator reads it to learn how his software fails and to accept or challenge what you propose. Build it as [`humanizer/PROVENANCE.md`](../humanizer/PROVENANCE.md) says, one page per defect. Its title is the gap to the standard in his words, « Archipel : le plateau fait 700 pixels de haut pendant un échange, au lieu de 824 », and never a story.

It follows the sections of [`dantotsu/_template.md`](../../../docs/dantotsus/_template.md), one tab each, and each tab answers the one before it. The tabs inside *Correction* and *Éradication* keep the names below, on every page.

| Tab | What it holds |
| --- | --- |
| Problème | What he saw beside what he should have seen, replayed on the real screen, with the difference marked. His own words when he reported it |
| Cause | The causal chain, each node in screen words with what was measured, down to the faulty line and then past it, to the work condition that made its author write it. It ends on the root cause, one sentence: « il croyait …, en fait … », with something to press that shows it |
| Correction | **Le diff**: the lines of the pull request, copied. **La preuve**: the same screen replayed on the live version and on the branch, both pictures, and a table of what was measured on each |
| Éradication | **Le code**: the few lines that make the defect impossible to write, with their file and who calls them. **Défaut replanté**: the diff that plants it, the command run and its exact answer, then the same without it. **Alternatives**: one row per option tested, with its code, its link and the figure measured. **Limites**: each case it lets through, by its constant or its CSS |

Every sentence there holds code, a measure or a limit, on one line of a phone when it can. Read each « parce que » of *Cause* aloud: the node below must cause the one above, on one screen, with one set of figures.

An eradication is code that ships with the kaizen: a type, a single function every path goes through, a constraint of the database, a size taken from its box. A lint rule or a test guards it and never stands alone in that tab. A question to ask in the spec, a step in a skill, a line in a document or anything someone must remember is a wish, so it never appears in that tab. When it is worth keeping, *Correction* says it, and it ships in its skill. Read the code after the fix before you claim it: the path that let the defect through is often still there.

*Cause* and *Correction* show their code too, behind a toggle under the sentence it proves: the faulty lines, the document that led to them, then the same lines after the fix. A node that only retells the faulty line in words is no cause. The next one says why its author wrote it.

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
- Tell one story with one set of numbers. Say who each person is before you say what they thought, and give a count its unit.
- Before you send it, run `/humanizer` on the text, then hand the screenshots alone to a fresh `Explore` agent that knows nothing of the subject. It says what each view told it and what it had to read twice. Rewrite those, and repeat until nothing stops it.
- He answers by commenting on the page or in the chat, so no tab holds a button for it. A comment he sends to Claude wakes the session, so never go and look for one: that call asks him for a permission.
