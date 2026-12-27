# The kaizen page

The operator reads it to learn how his software fails and to accept or challenge what you propose. Build it as [`humanizer/PROVENANCE.md`](../humanizer/PROVENANCE.md) says, one page per defect. Its title is the gap to the standard in his words, « Archipel : le plateau fait 700 pixels de haut pendant un échange, au lieu de 824 », and never a story.

| Tab | What it holds |
| --- | --- |
| Problème | What he saw beside what he should have seen, replayed on the real screen, with the difference marked. His own words when he reported it |
| Cause | The causal chain of [`dantotsu/standard.md`](../dantotsu/standard.md), each node in screen words with what was measured. Then the one thing its author did not know, with something to press that shows it |
| Pas vu avant | Each check the defect went through, and why that check let it pass |
| Organisation | Where the rule lived and in how many places, beside the shape after the change and what it deletes |
| Proposition | What is already in production, then what waits for his go. For each, what he would see change, and your recommendation |

A replay runs the version that was live when he saw the defect, which can differ from the parent of the fix. Check that commit out in a worktree and run it with `scripts/dev-server.sh`. Copy today's script in when that commit lacks it. Seed the values production holds when the defect depends on them, and say on the page that the data is seeded.

Then prove the cause: in that old version, change the faulty line alone and replay from the same saved data.

- Look for the real event in the production traces and logs, and re-read each dated fact there just before you publish.
- When the replay contradicts the dantotsu, correct the dantotsu in the same pull request.
- Plant the defect again in today's code, in each place the rule applies. What stays green is the proposal.
- Two paths to one defect are two chains, behind a toggle.
- At 375 px, crop a screenshot to the part that differs, and quote its message in the caption.
- What you did not observe is written as a hypothesis, on the page too.
- A tab with nothing to say reads « Rien » and why.
- He answers by commenting on the page or in the chat, so the *Proposition* tab holds no button.
