# Dantotsu — Radical Quality Improvement (the standard)

The Dantotsu standard. [`SKILL.md`](./SKILL.md) adapts it and holds each
section's checkpoints.

## Intent

> Inspire every developer to care about quality by fostering a deep
> understanding of their system — from business modeling to the
> lines of code they write every day.

## Typical mistakes

| Mistake | Consequences |
| --- | --- |
| Letting a developer write a Dantotsu without reviewing it with them | The developer won't be able to spot their own misconceptions and will likely stop doing the exercise, as they won't get much out of it |
| Stopping at just filling out the "Dantotsu form" | Developers will feel it's a waste of time and, to avoid hurting the tech lead's feelings, will say they don't have time for future sessions |
| "It was just a careless mistake" | Dantotsu becomes a bureaucratic activity documenting flaws, which kills the motivation to become a better engineer, in addition to overlooking improvement potential. |
| A title that tells a story ("The board that shrank at every offer") or names the user story, instead of the gap to the standard ("Archipel: the board is 700 px high under an offer instead of 824 px") | The reader cannot tell what was wrong, nor what right looks like, without opening the piece |
| Presenting the issue from a technical rather than a user perspective | The developer doesn't focus on the value their code brings to the end user |
| Investigating only a local bug without checking for similar cases in the codebase | Bugs aren't prevented from happening again elsewhere |
| Limiting the analysis to purely technical aspects (when we should look especially at business misunderstandings) | The developer doesn't improve their business modeling skills and will likely introduce similar defects again |
| Describing the cause as simply "the code that should have been written" | This doesn't build awareness of defect patterns and stays superficial — just replacing one line with another. |
| Describing the cause in overly broad terms (e.g., "Lack of knowledge about iFrame communications" instead of "I thought origin was a URL, but it's a scheme + hostname + port") | Overly vague knowledge gaps don't help the developer connect the dots between what they don't know and the code they write every day. |
| Including lots of unnecessary context | If it's poorly written, it's poorly understood. Allowing wordy explanations misses the opportunity for clarity and sharp thinking. |
| Facilitating Dantotsu like a courtroom where the developer must justify their mistake | Developers will prefer to avoid these sessions |

## How-to

### 1. Identify the User-Facing Defect

Add a visual that shows both the problematic situation and the
expected normal outcome.

Some tips:
- Take a screenshot and annotate the difference vs. the expected
  behavior
- If the bug has already been fixed, you can reproduce it by
  reverting the fix or checking out an earlier commit

Double-check that this faulty behavior isn't still occurring
elsewhere right now.

Confirm that the feature is still in use (if it is not, delete the
code: code that doesn't exist doesn't have bugs, security
vulnerabilities or performance issues)

### 2. Identify the Causal Chain

Trace the defect back through the machine until it shows what you did not
know. The chain is a drawing, read from the symptom at the top down to the
root cause, and « because » is true between every two nodes. It is not a
succession of events. Five things make it one:

1. **The symptom, as the user perceives it.** Actual beside expected, in the
   user's words and pictures.
2. **Observable nodes.** Each node is one state of the machine: the file, the
   expression, its ACTUAL value and its EXPECTED value. Read each value with a
   tool (a debugger, a log, a query, a browser measure). A node nobody
   observed is a guess, so mark it as a hypothesis or go and observe it. Two
   nodes stand side by side when both feed the one above.
3. **A reproducible trigger.** The user action, beside the chain, replayed at will
   in seconds. Build the replay first: it is what makes the nodes observable.
4. **One line of defect.** Actual equals expected below it and leaves expected
   at it, up to the symptom. It is the line the chosen fix changes. Two lines
   of defect mean two chains, or a fix not chosen yet.
5. **The root cause of occurrence at the very bottom.** The last node is the
   one the eradication treats. See step 3.

```
TRIGGER   a second movement on the same row

SYMPTOM   the user saves a second movement    ACTUAL "data has changed"   EXPECTED "saved"
  ↑ server/validation.ts   previousTotal !== expectedTotal   ACTUAL true   EXPECTED false
  ↑ client/validation.ts   sum from June to May              ACTUAL 51691.26000000002   EXPECTED 51691.26
  ↑ shared/model.ts        budget: Record<Month, number>     ❌ LINE OF DEFECT   EXPECTED a decimal type
ROOT      thought a JavaScript number holds cents exactly, actually it holds a binary approximation
```

If a node sits in one of your dependencies, read its code.

### 3. Identify the Root Cause of Occurrence

This is the technical or business misconception that led the
developer to write the faulty code.

To find it, try to fill in the blanks: *"The developer thought ___,
but actually ___"*. Write the "actually" part as one sentence
and prove it from first principles, with a demonstration anyone can replay,
such as `(0.1 + 0.2) + 0.3 !== 0.1 + (0.2 + 0.3)`. A sentence you cannot
demonstrate is still a hypothesis.

To validate it's the right root cause, try to answer this question
honestly: *"If the developer had known this, would they have written
correct code on the first try?"*

A common mistake is stopping at *"I wasn't paying attention"* (e.g.
*"I forgot the `name` field"*) → **there's no learning there**.

Instead, dig deeper:
- "When you wrote this line, what did you think was going to happen?"
- "How do you make sure this kind of thing doesn't happen again?"
  *(...imagine you're flying a plane)*
- "What makes this code error-prone or fragile?"
- "Can we connect this to a known gesture or mental model from the
  Theodo Academy?"

### 4. Identify Detection Failure Causes

A detection failure cause is something that prevented the defect
from being caught earlier.

It is a failure in an error detection system, and the reason why
that failure occurred.

Look at the following stages:
- Typing
- Linter
- Functional validation (locally)
- CI
- Code review
- PO/QA validation
- Monitoring (staging and production)

⚠️ Common traps to avoid:
- "There was no test": true, but not very insightful — most defects
  that happen were not tested
- "There was no manual check": same logic, but even worse — manual
  checks don't scale

### 5. Countermeasure

The minimal change (i.e. the fix) that restores the system's
functionality. It confirms the developer fully understood the
problem.

A good countermeasure:
- Cleans up the code
- Simplifies things
- Makes future work easier

A bad one just "adds an if statement"

### 6. Eradication

Identify other parts of the codebase where similar causes might
exist.

Make sure the same type of defect can't be reintroduced or can be
detected earlier by addressing root causes of occurrence and
detection failure causes.

**Examples:**
- Change the code pattern so the mistake is no longer possible
- Configure the linter to catch this type of issue
- Train the team again on the correct pattern and reasoning. In this
  repository that training is a knowledge entry only when it carries
  `triggers:` a hook can match, so it reaches the next person at the
  moment they repeat the mistake rather than waiting to be searched
  (see the ladder in [`SKILL.md`](./SKILL.md#the-entry))
- Update the alerting so the issue is visible earlier (e.g. in
  staging)
- Clean up excessive alerts to avoid developer fatigue

The core tool for eradication is to tell the Dantotsu story — walk
through these steps with everyone who might make the same mistake.

### 7. Go Further

Use **Weak Point Management** to track recurring patterns and defect
categories.

In this repository, an entry joins that map through its `zone:`,
`weak-point:` and `recurs:` front matter, which
[`SKILL.md`](./SKILL.md#front-matter) describes.

## Reframes

| Misconception | Reframe |
| --- | --- |
| The developer should be able to do their Dantotsu alone | The point of Dantotsu is to uncover reasoning errors. By definition, the developer who caused the defect doesn't have the knowledge to solve it correctly on their own |
| We're producing "Dantotsu sheets" to document quality issues | The goal is to spark conversations about defects to share tacit knowledge and build expertise |
| A good Dantotsu means filling in all fields and following the checklist | A good Dantotsu means the developer has deepened their understanding of the system |
| I do a Dantotsu when there's a major bug in production | I maintain a regular Dantotsu rhythm to raise the level of play and build a culture of technical excellence |
| An expert is someone who knows all the tidbits of a language/framework | A developer's mastery lies in the quality of their mental models on business modeling, system structure and failure modes |

## Reaching a root cause: the 4M

The causal chain does not stop at the faulty line. Below it, the chain goes
on with why the line was written so, such as the belief of its author or the
input it was built from. The commit and its date prove a node and are not one. Keep asking why until the answer is a
work condition someone can change. The 4M
break down the conditions in which someone produces value. A why that lands on
one of them has reached a root cause.

- **Man:** did the person know the standard? Were they trained on it?
- **Machine:** the tools used, such as the codebase, its blueprints, its
  gates and its examples.
- **Method:** the standard or the process followed.
- **Material:** the input from the previous workstation. For a developer it
  is the user story, the spec, the mockup and its validation steps.

A why that lands on a person's attention ("forgot", "did not notice") has not
reached one. Ask why again, until a Man, Machine, Method or Material cause
names what made the mistake easy. Tag each root cause with its M.

### The 4M when an agent wrote the line

An agent cannot be trained, so no countermeasure targets its knowledge. The
transcript still separates two causes that call for different fixes. Read it
to answer one question: was the document or tool that held the right answer
loaded in the agent's context when it wrote the line?

- **Material:** it was not. The spec, the doc, the brief or the tool was
  missing at that moment. The fix brings the information to that moment, such
  as a hook, a knowledge trigger or a line in the brief.
- **Man:** it was, and the model's prior contradicted or ignored it. Or the
  worker's state caused it: a saturated context, an effort level or a model
  unfit for the task. The fix is never one more document, because the
  document was already there. It is a gate that holds when the prior wins
  (Machine), or a change to the worker's conditions, such as a shorter
  session, one subagent per phase or a higher effort level.
- **Machine** and **Method** keep their meaning: the codebase, its gates and
  examples, and the process the agent followed.

The operator is a Man of the whole system. Seen from the agent's workstation,
what the operator hands over, a request, a decision or a mockup, is Material.

## Lessons from the simulators

The Theodo Academy simulators grade sample entries section by section. What
they teach, condensed:

### User impact

- Someone with no project context understands the defect from it. A sentence
  that needs the feature's context to read the screenshot fails.
- It shows the expected result next to the broken one, unless the expected
  result is common knowledge (an invoice, a login page).
- It says which users are affected, and which are not.

### Causal chain

- It starts at what the user saw and descends, cause by cause, through the
  faulty line, quoted with a comment on each step, to the root cause.
- Only the chain. Context the reader does not need distracts from the root
  cause and leads to the wrong countermeasure.
- A code block that explains why the faulty line was written, such as a type
  declaration, is not a link of the chain. It proves the root cause.
- What the IDE or the linter showed is not a cause. It belongs
  to detection.
- A point that states a missing solution ("we did not do X") is not a cause.

### Root cause of occurrence

- It is the misconception of the person who wrote the line, as *thought ___,
  actually ___*. Even months later, it is the belief we can be nearly sure
  they held.
- It is precise. "Lack of knowledge about iframes" fails. "Thought an origin
  was a URL, actually it is a scheme, a host and a port" passes.
- Typing is not a root cause. It only detects mistakes early, so it belongs
  in detection.
- A carelessness error teaches nothing. Look for what made it easy, such as
  a manual pagination with many variables to get right.
- It may name a misleading material, such as an unsafe example in a
  framework's documentation, or a browser API that hands out a URL and an
  origin as the same type.

### Detection failure causes

- Blaming someone's carefulness ("the PO did not test that value") teaches
  nothing and fails.
- A description of what happened ("we had to wait for QA") is not a cause.
- Good causes are systemic: tests run in UTC on CI and in Paris time on a
  laptop, a type assertion that silenced typing in the code and in its test,
  a lint rule installed but not configured.

### Countermeasure

- A good one removes the misconception and improves the code, such as a
  parsed payload instead of a type assertion, or a named `isTrustedOrigin`
  check instead of a string comparison.
- A fix that works without addressing the root cause fails, such as adding
  the missing dependency to an effect that should not exist.

### Eradication

- It repairs the failing systems: a lint rule, an environment variable set in
  every environment, every other occurrence replaced.
- An end-to-end test or a new written standard alone fails. A costly test and
  a document nobody reads add bulk without changing the system.
- Sharing the knowledge alone is acceptable for a genuine one-off. Watch the
  weak point if it comes back.
- A fix too large for the team is escalated, not dropped.
