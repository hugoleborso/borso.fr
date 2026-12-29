import { numberLines, removeQuotedText } from './lines.utils.ts';
import { defineGate, judgeFindings } from './runner.core.ts';

const MOMENT =
  /(?:has|have|had) (?:never|not(?: yet)?) (?:been )?(?:run|tried|tested|used|executed)\b|\bnot (?:yet )?(?:tried|proven)\b|\b(?:not|never) (?:run|tested|used|executed) yet\b|\bno run (?:has|had|have)\b|\bas (?:it (?:is|does) )?today\b|\b(?:so far|for now|as of (?:today|now)|until now|may still change)\b|\bthe first (?:run|use|sweep) (?:will|settles)\b/iu;
const LIVING_DOCUMENT =
  /^(?:CLAUDE\.md|\.claude\/.+\.md|apps\/[^/]+\/[^/]+\.md|apps\/(?:.+\/)?INVARIANTS\.md|docs\/[^/]+\.md|docs\/(?:architecture|adr|knowledge|operator-backlog|standards)\/.+|docs\/features\/(?:.+\/)?(?:spec|plan)\/.+)$/u;
const VENDORED = /^\.claude\/skills\/(?:impeccable\/|humanizer\/SKILL\.md$)/u;
const PICTURE = /\.(?:png|jpe?g|gif|webp|avif|webm|mp4|mov|pdf)$/iu;

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. (?:CLAUDE\.md$|(?:docs|apps|\.claude)\/.*\.md$)/u,
  subjects: ({ list }) =>
    list(LIVING_DOCUMENT)
      .filter((path) => !VENDORED.test(path) && !PICTURE.test(path))
      .map((at) => ({ at })),
  judge: ({ at }, { read }) =>
    judgeFindings(
      numberLines(read(at))
        .filter(({ text }) => MOMENT.test(removeQuotedText(text)))
        .map(({ line, text }) => ({ line, why: text })),
    ),
  advice:
    'A living document states no moment, because nobody comes back to the line the day it stops being true. Say what holds whatever the day, name the command that answers, or write the behaviour in place of "as today". See docs/dantotsus/the-runbook-that-said-it-had-never-run.md.',
});
