import { dirname } from 'node:path';
import { listTestTitles } from '../quality/test-titles.ts';
import { numberLines } from './lines.utils.ts';
import type { Repository } from './repository.types.ts';
import { defineGate, type Finding, judgeFindings, type Subject } from './runner.core.ts';

const REPOSITORY_GLOSSARY = 'docs/VOCABULARY.md';
const APPLICATION_GLOSSARY = /^apps\/[^/]+\/VOCABULARY\.md$/u;
const INVARIANTS = /^apps\/.+\/INVARIANTS\.md$/u;
const VOCABULARY_FILE = /\/(?:VOCABULARY|INVARIANTS)\.md$/u;
const RULE_CHARACTER_LIMIT = 200;
const COMMENT_CITATION =
  /(?:file )?header (?:names|says|records|states)|the comment (?:above|beside|on)\b/iu;

interface Term {
  readonly heading: string;
  readonly invariants: string | null;
  readonly rules: readonly Finding[];
}

interface HeldBy {
  readonly line: number;
  readonly text: string;
}

interface InvariantsReading {
  readonly sections: readonly { readonly line: number; readonly heading: string }[];
  readonly heldBy: readonly HeldBy[];
  readonly findings: readonly Finding[];
}

type LineReader = (path: string, repository: Repository) => readonly Finding[];

interface VocabularyFile extends Subject {
  readonly citedTests: readonly string[];
  readonly listFindings: LineReader;
}

const listCommentCitations: LineReader = (path, { read }) =>
  numberLines(read(path))
    .filter(({ text }) => COMMENT_CITATION.test(text))
    .map(({ line, text }) => ({ line, why: `sources a claim from a comment: ${text}` }));

function splitSections(document: string) {
  const sections: { heading: string; line: number; lines: HeldBy[] }[] = [];
  for (const { line, text } of numberLines(document)) {
    if (text.startsWith('## ')) sections.push({ heading: text.slice(3), line, lines: [] });
    else sections.at(-1)?.lines.push({ line, text });
  }
  return sections;
}

function readTerms(glossary: string): Term[] {
  return splitSections(glossary)
    .filter(({ lines }) => lines.some(({ text }) => text.startsWith('Lives in:')))
    .map(({ heading, lines }) => ({
      heading,
      invariants:
        lines.map(({ text }) => /^Invariants: `([^`]+)`$/u.exec(text)?.[1]).findLast(Boolean) ??
        null,
      rules: lines
        .filter(({ text }) => /^- (?!Code:|Not to be confused)/u.test(text))
        .map(({ line, text }) => ({
          line,
          why: `carries a rule in a term, move it to the INVARIANTS.md of the term's folder: ${text}`,
        })),
    }));
}

const listGlossaryFindings: LineReader = (glossary, repository) => {
  const { has, read } = repository;
  const folder = glossary === REPOSITORY_GLOSSARY ? '.' : dirname(glossary);
  const document = read(glossary);
  const terms = readTerms(document);
  const lineFindings = numberLines(document).flatMap(({ line, text }): Finding[] => {
    if (/^\s*Held by:/u.test(text)) {
      const why = `carries a Held by line, which belongs in the INVARIANTS.md of the term's folder: ${text}`;
      return [{ line, why }];
    }
    const home = /^Lives in: `([^`]+)`/u.exec(text)?.[1];
    if (home === undefined || has(`${folder}/${home}`)) return [];
    return [{ line, why: `points at ${home}, which is not in ${folder}` }];
  });
  const unreachable = terms.flatMap(({ heading, invariants }): Finding[] => {
    if (invariants === null) return [];
    const target = `${folder}/${invariants}`;
    if (!has(target)) {
      return [{ why: `sends ${heading} to ${invariants}, which is not in ${folder}` }];
    }
    const hasSection = splitSections(read(target)).some((section) => section.heading === heading);
    return hasSection
      ? []
      : [{ why: `sends ${heading} to ${invariants}, which has no section ## ${heading}` }];
  });
  return [
    ...lineFindings,
    ...terms.flatMap(({ rules }) => rules),
    ...unreachable,
    ...listCommentCitations(glossary, repository),
  ];
};

const listMapFindings: LineReader = (glossary, { read, has }) => {
  if (!has(REPOSITORY_GLOSSARY)) return [];
  const map = splitSections(read(REPOSITORY_GLOSSARY)).find(
    ({ heading }) => heading === 'Glossaries',
  );
  return map?.lines.some(({ text }) => text.includes(`(../${glossary})`))
    ? []
    : [{ why: `${REPOSITORY_GLOSSARY} does not list ${glossary} under ## Glossaries` }];
};

function listRuleTextFindings(line: number, rule: string): Finding[] {
  const length = [...rule].length;
  return [
    ...(rule.includes('`')
      ? [
          {
            line,
            why: 'a rule names code in backticks; say what it guarantees in plain words, the Held by line points at the code',
          },
        ]
      : []),
    ...(length > RULE_CHARACTER_LIMIT
      ? [
          {
            line,
            why: `a rule runs ${length} characters, over ${RULE_CHARACTER_LIMIT}; keep one rule per bullet and drop how it is done`,
          },
        ]
      : []),
  ];
}

function readRules(lines: readonly HeldBy[]) {
  const rules: { line: number; text: string; isOpen: boolean; held: number }[] = [];
  const heldBy: HeldBy[] = [];
  const findings: Finding[] = [];
  for (const { line, text } of lines) {
    const rule = rules.at(-1);
    if (text.startsWith('Held by:')) {
      if (rule === undefined) findings.push({ line, why: 'a Held by line with no rule above it' });
      else {
        rule.isOpen = false;
        rule.held += 1;
      }
      if (rule !== undefined && rule.held > 1) {
        const why =
          'a second Held by line under one rule; keep the test that holds the rule most directly';
        findings.push({ line, why });
      }
      heldBy.push({ line, text });
    } else if (/^\s+Held by:/u.test(text)) {
      findings.push({ line, why: `an indented Held by line; start it at column 0: ${text}` });
    } else if (text.startsWith('- ')) {
      rules.push({ line, text: text.slice(2), isOpen: true, held: 0 });
    } else if (text.trim() === '') {
      if (rule !== undefined) rule.isOpen = false;
    } else if (rule?.isOpen === true && /^ {2,}[^ ]/u.test(text)) {
      rule.text += ` ${text.trimStart()}`;
    } else {
      const why =
        'a line that is neither a rule bullet nor a Held by line; a definition belongs in VOCABULARY.md, the rest in the code';
      findings.push({ line, why });
    }
  }
  return { rules, heldBy, findings };
}

function readInvariants(document: string): InvariantsReading {
  const sections = splitSections(document);
  const readings = sections.map((section) => ({ section, ...readRules(section.lines) }));
  return {
    sections,
    heldBy: readings.flatMap(({ heldBy }) => heldBy),
    findings: readings.flatMap(({ section, rules, findings }) => [
      ...findings,
      ...rules.flatMap(({ line, text, held }) => [
        ...listRuleTextFindings(line, text),
        ...(held > 0
          ? []
          : [
              {
                line,
                why: 'a rule with no Held by line under it; name the test that holds it, or remove the rule',
              },
            ]),
      ]),
      ...(rules.length > 0
        ? []
        : [
            {
              line: section.line,
              why: 'a section with no rule; remove it and the Invariants line of its term',
            },
          ]),
    ]),
  };
}

function locateTest(invariants: string, file: string): string {
  const folder = file.includes('/') ? invariants.split('/', 2).join('/') : dirname(invariants);
  return `${folder}/${file}`;
}

function listCitedTests(invariants: string, document: string): string[] {
  return [...document.matchAll(/^Held by: `([^`]+)`/gmu)].map(([, file = '']) =>
    locateTest(invariants, file),
  );
}

function findHeldByProblem(invariants: string, text: string, repository: Repository) {
  const [, file = '', title = ''] = /^Held by: `([^`]*)` › (.*)$/u.exec(text) ?? [];
  if (file === '' || title === '') {
    return `a Held by line that is not \`<test file>\` › <test title>: ${text}`;
  }
  const test = locateTest(invariants, file);
  if (!repository.has(test)) return `holds an invariant with ${file}, which is not at ${test}`;
  if (file.includes('/') && dirname(test) === dirname(invariants)) {
    return `names ${file} by its path; a test beside the invariants is named by its file name alone`;
  }
  const isNamed = readTitlesOnce(test, repository).has(title);
  return isNamed ? null : `holds an invariant with a test ${file} does not have: ${title}`;
}

const titlesByRepository = new WeakMap<Repository, Map<string, ReadonlySet<string>>>();

function readTitlesOnce(test: string, repository: Repository): ReadonlySet<string> {
  const titlesByTest = titlesByRepository.get(repository) ?? new Map();
  titlesByRepository.set(repository, titlesByTest);
  const titles = titlesByTest.get(test) ?? new Set(listTestTitles(test, repository.read(test)));
  titlesByTest.set(test, titles);
  return titles;
}

const listInvariantsFindings: LineReader = (invariants, repository) => {
  const { sections, heldBy, findings } = readInvariants(repository.read(invariants));
  const application = invariants.split('/', 2).join('/');
  const glossary = `${application}/VOCABULARY.md`;
  const terms = repository.has(glossary) ? readTerms(repository.read(glossary)) : [];
  const orphans = sections.filter(
    ({ heading }) =>
      !terms.some(
        (term) => term.heading === heading && `${application}/${term.invariants}` === invariants,
      ),
  );
  return [
    ...findings,
    ...orphans.map(({ line, heading }) => ({
      line,
      why: `holds rules for ${heading}, and no term of ${glossary} sends its reader here`,
    })),
    ...heldBy.flatMap(({ line, text }) => {
      const why = findHeldByProblem(invariants, text, repository);
      return why === null ? [] : [{ line, why }];
    }),
    ...listCommentCitations(invariants, repository),
  ];
};

export const gate = defineGate<VocabularyFile>({
  judgedOn: 'tree',
  scope:
    /^. (?:apps\/[^/]+\/VOCABULARY\.md|apps\/.+\/INVARIANTS\.md|docs\/VOCABULARY\.md)$|^D (?:apps|docs|scripts|\.claude|\.husky|\.github)\/|^D CLAUDE\.md$|^M apps\/.+\.test\.tsx?$/u,
  subjects: ({ list, read }) => [
    ...list(/^docs\/VOCABULARY\.md$/u).map((at) => ({
      at,
      citedTests: [],
      listFindings: listGlossaryFindings,
    })),
    ...list(APPLICATION_GLOSSARY).flatMap((at) => [
      { at, citedTests: [], listFindings: listGlossaryFindings },
      { at, citedTests: [], listFindings: listMapFindings },
    ]),
    ...list(INVARIANTS).map((at) => ({
      at,
      citedTests: listCitedTests(at, read(at)),
      listFindings: listInvariantsFindings,
    })),
  ],
  isTouched: ({ citedTests }, { paths, hasRemoval }) =>
    hasRemoval ||
    [...paths].some((path) => VOCABULARY_FILE.test(path)) ||
    citedTests.some((test) => paths.has(test)),
  judge: ({ at, listFindings }, repository) => judgeFindings(listFindings(at, repository)),
  advice:
    'Define the word in VOCABULARY.md, state the rule in the INVARIANTS.md of its folder, and point at the test that holds it. See docs/standards/01-naming.md and docs/adr/2026-11-15T0628-glossary-and-invariants-are-two-files.md.',
});
