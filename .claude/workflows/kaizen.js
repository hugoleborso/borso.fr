export const meta = {
  name: 'kaizen',
  description: 'Take frictions to tested solutions, with a challenge after each station',
  whenToUse:
    "Frictions, defects or the operator's comments to analyse and solve. Pass { frictions: [{ id, what, source }], operatorWords, branch, workDir } as args, and { groups: [{ slug, title, shared, frictions, isWritten, refused }] } to go on from an earlier run: a written piece in workDir is challenged, or taken back on what refused it. It ends on the pieces of the page he challenges, before any merge.",
  phases: [
    { title: 'Group', detail: 'one agent groups the frictions, another challenges the groups' },
    { title: 'Analyse', detail: 'one agent per group, causes then solutions, and one challenger' },
    { title: 'Implement', detail: 'one agent for every accepted solution' },
    { title: 'Test', detail: 'one agent, which can send back to the implementation or the cause' },
  ],
};

const input = args || {};
const {
  frictions = [],
  operatorWords = [],
  branch = '',
  workDir = '',
  groups: earlier = [],
} = input;
if (frictions.length === 0 || branch === '' || workDir === '') {
  return { outcome: 'not-ready', reason: 'Pass frictions, branch and workDir.' };
}

const REFUSALS = 3;
const STATIONS = '.claude/skills/dantotsu/stations.md';
const CHAIN = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'];
const FACTS = ['F1', 'F2'];
const SOLUTION = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'];
const TEST = ['T1', 'T2', 'T3', 'T4'];

const TEXT = { type: 'string' };
const LINES = { type: 'array', items: TEXT };
const record = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
});
const GROUPS = {
  type: 'array',
  items: record({ slug: TEXT, title: TEXT, shared: TEXT, frictions: LINES }),
};
const GROUPING = record({ groups: GROUPS, changes: LINES });
const PIECE = record({
  status: { type: 'string', enum: ['done', 'blocked'] },
  summary: TEXT,
  blockedBy: TEXT,
  handedOver: GROUPS,
});
const WORK = record({
  status: { type: 'string', enum: ['done', 'blocked'] },
  sha: TEXT,
  summary: TEXT,
  blockedBy: TEXT,
  leftOut: { type: 'array', items: record({ slug: TEXT, reason: TEXT }) },
});
const grades = (ids) =>
  record(
    Object.fromEntries(
      ids.map((id) => [
        id,
        record({
          grade: { type: 'string', enum: ['holds', 'broken', 'not-judged'] },
          line: { type: 'string', description: 'the line of the piece that holds or breaks it' },
          ask: { type: 'string', description: 'when broken, the question its author must answer' },
        }),
      ]),
    ),
  );
const WHY = record({
  upper: TEXT,
  lower: TEXT,
  otherCause: { type: 'string', description: 'what else could have made the upper point happen' },
  ruledOutBy: { type: 'string', description: 'what you read or ran, empty when nothing does' },
});
const chainGrades = record(
  Object.fromEntries(
    CHAIN.map((id) => [
      id,
      record({
        grade: { type: 'string', enum: ['holds', 'broken'] },
        line: { type: 'string', description: 'the line of the piece that holds or breaks it' },
        ask: { type: 'string', description: 'when broken, the question its author must answer' },
        solutionThatChanges: {
          type: 'string',
          description:
            'when broken, what must be repaired or made impossible instead of what the piece proposes, and empty when the solution stays the same',
        },
      }),
    ]),
  ),
);
const REVIEW = record({
  whys: { type: 'array', items: WHY },
  whyUnderTheRoot: TEXT,
  chain: chainGrades,
  checkpoints: grades([...FACTS, ...SOLUTION]),
  notes: LINES,
});

function listBroken(checkpoints, ids) {
  return ids
    .filter((id) => checkpoints[id].grade !== 'holds')
    .map((id) => ({ checkpoint: id, line: checkpoints[id].line, ask: checkpoints[id].ask }));
}

function listRefused({ chain, checkpoints }) {
  const broken = listBroken(chain, CHAIN).filter(
    ({ checkpoint }) => chain[checkpoint].solutionThatChanges.trim() !== '',
  );
  return broken.length > 0 ? broken : listBroken(checkpoints, SOLUTION);
}

const listToPutRight = ({ chain, checkpoints }) => [
  ...listBroken(checkpoints, FACTS),
  ...listBroken(chain, CHAIN).filter(
    ({ checkpoint }) => chain[checkpoint].solutionThatChanges.trim() === '',
  ),
];

const words = operatorWords.map((said) => `- « ${said} »`).join('\n') || '- nothing yet';
const COMMON = `What the operator said, his words win over everything else:
${words}

Claude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. Run each git command alone on its line, and put multi-step work in a script file you run with \`bash <file>\`.
Keep each Bash call to one or two reads. Production is read only: SELECT, get, list and describe calls, never a write, a deploy or a load test against it.
The branch may already hold a first repair of a friction, and an entry in docs/dantotsus/ that the operator refused. Analyse the defect where it was born, before that repair, and keep, change or remove the repair on what you find.
These are the standards your work is held to. Read them whole, first: ${STATIONS}, .claude/skills/dantotsu/standard.md, .claude/skills/after-task-kaizen/page.md, and *How the skill applies here* in .claude/skills/humanizer/PROVENANCE.md, which says who reads the piece.`;
const startFrom = (commit) =>
  `Your worktree starts on main. Before you read or change anything, run \`git reset --hard ${commit}\` in it.`;
const ONLY_WORK_DIR = `Write every file you keep inside ${workDir}. Commit nothing.`;

const GIVE_BACK = `Last of all, once every file you keep is in ${workDir}, stop each server and database you started, then give the disk back: run \`git clean -fd\` in your worktree, then \`git reset --hard <the commit it opened on>\`, which \`git reflog\` shows. Claude Code removes a worktree only when it stands where it opened, and thirty left behind fill the disk and stop every other agent.`;

async function ask(prompt, options) {
  try {
    return await agent(prompt, options);
  } catch (error) {
    log(`${options.label} died: ${String(error).slice(0, 300)}`);
    return null;
  }
}

const show = (value) => JSON.stringify(value, null, 1);
const byId = new Map(frictions.map((friction) => [friction.id, friction]));

function keepEachFrictionOnce(groups, ids) {
  const left = new Set(ids);
  const kept = groups
    .map((group) => ({ ...group, frictions: group.frictions.filter((id) => left.delete(id)) }))
    .filter((group) => group.frictions.length > 0);
  const forgotten = [...left].map((id) => ({
    slug: `friction-${id}`,
    title: byId.get(id).what,
    shared: 'no group took it',
    frictions: [id],
  }));
  return [...kept, ...forgotten];
}

async function group() {
  phase('Group');
  const brief = `${COMMON}\n${startFrom(branch)} ${ONLY_WORK_DIR} ${GIVE_BACK}\n\nThe frictions:\n${show(frictions)}\n\n`;
  const first = await ask(
    `${brief}Group them. A group holds what looks alike or comes from the same way of working, so that one analysis answers all of it. Open each source before you place a friction. Leave \`changes\` empty.`,
    { label: 'Group', phase: 'Group', schema: GROUPING, isolation: 'worktree' },
  );
  if (first === null) return null;
  const challenged = await ask(
    `${brief}Another agent made these groups:\n${show(first.groups)}\n\nChallenge them against the checkpoints of *Groups*: open the sources yourself, look for one way of working under two groups and for two under one. Return the groups as they must be, and one line per change in \`changes\`.`,
    { label: 'Challenge groups', phase: 'Group', schema: GROUPING, isolation: 'worktree' },
  );
  if (challenged === null) return null;
  log(`${challenged.groups.length} groups, ${challenged.changes.length} changed`);
  return keepEachFrictionOnce(challenged.groups, [...byId.keys()]);
}

const folders = new Set();
function openFolder(subject) {
  let slug = subject.slug;
  while (folders.has(slug)) slug = `${slug}-bis`;
  folders.add(slug);
  return { ...subject, slug, piece: `${workDir}/${slug}/kaizen.json` };
}

const matchFriction = (id) => (text) => text === id || text.startsWith(`${id}:`);

function readHandedOver(subject, handedOver) {
  const others = handedOver
    .filter(({ slug }) => !folders.has(slug))
    .map((other) => {
      const named = subject.frictions.filter((id) => other.frictions.some(matchFriction(id)));
      return { ...other, frictions: named.length > 0 ? named : subject.frictions };
    });
  const given = new Set(handedOver.flatMap((other) => other.frictions));
  const own = subject.frictions.filter((id) => !given.has(id));
  return { subject: own.length === 0 ? subject : { ...subject, frictions: own }, others };
}

const ALREADY_WRITTEN = { status: 'done', handedOver: [] };

async function analyse(opened, commit, sentBack = []) {
  let subject = opened;
  let refused = sentBack;
  let studies = [];
  let facts = [];
  const settle = async (result) => [
    { ...result, subject, facts },
    ...(await Promise.all(studies)).flat(),
  ];
  for (let round = 1; round <= REFUSALS; round += 1) {
    const about = `${COMMON}\n${startFrom(commit)} ${ONLY_WORK_DIR} ${GIVE_BACK}\n\nThe group « ${subject.title} », which shares: ${subject.shared}\n${show(subject.frictions.map((id) => byId.get(id)))}\n\n`;
    const toAnswer =
      refused.length > 0
        ? `\nThe piece was refused on these checkpoints. Answer each one by going to see again, never by rewording:\n${show(refused)}\nPut these facts right on the way:\n${show(facts)}`
        : '';
    const piece =
      subject.isWritten && refused.length === 0 && round === 1
        ? ALREADY_WRITTEN
        : await ask(
            `${about}Find its root cause, then its solutions. An analysis comes first: go and see the traces, the logs, the database, the version that was live, and replay the gestures with scripts/dev-server.sh. Read the code at the version that failed, the commit that wrote it, its spec and its session. Only once the chain stands, build each option as a prototype in your worktree, run it on the defect, and keep its diff as a file.
Write the piece at ${subject.piece}, in French, in the shape scripts/kaizen/kaizen-page.core.ts declares, with its pictures and diffs beside it. \`pnpm exec tsx scripts/kaizen/kaizen-page.ts check ${subject.piece}\` must accept it: it cuts each snippet from git itself.
When some of these frictions turn out to have another cause, analyse one cause and return the others in \`handedOver\`, each \`frictions\` line starting with the id of its friction. Another agent takes them. Return blocked only when no path you have reaches a fact, and name the paths tried.${toAnswer}`,
            {
              label: `Analyse ${subject.slug} ${round}`,
              phase: 'Analyse',
              schema: PIECE,
              isolation: 'worktree',
            },
          );
    if (piece === null || piece.status === 'blocked') {
      return settle({ isAccepted: false, reason: piece ? piece.blockedBy : 'no answer' });
    }
    const handed = readHandedOver(subject, piece.handedOver);
    subject = handed.subject;
    studies = [...studies, ...handed.others.map((other) => analyse(openFolder(other), commit))];
    const review = await ask(
      `${about}You did not write ${subject.piece}. Read it with its pictures and its diffs, and grade each checkpoint of *Causal chain*, *Facts* and *Correction and eradication*.
Your work is the causal chain. Fill \`whys\` with every pair of points: ask « pourquoi ? » from the upper one, look in the code and the history for another cause that would explain it as well, and say what rules it out. Then ask why once more under the root, and write what you found in \`whyUnderTheRoot\`. A cause you found refuses the piece only when it asks for another solution: write that solution in \`solutionThatChanges\`. When the solution stays the same, leave it empty, and the point is put right on the way. When you grade a chain that no solution hangs on as broken, you send its author back into the archives for nothing. A detail of a figure, a time or a source is a fact: correct it, and spend no round on it. When a cause you found asks for another solution, grade the S ones not-judged. Otherwise judge the solutions as an experienced tech lead: look yourself for a better countermeasure, and check that the one chosen removes the root that was found.
It answers these frictions: ${subject.frictions.join(', ')}. Write your review in ${workDir}/${subject.slug}, as review-<the first number not taken>.md.`,
      {
        label: `Challenge ${subject.slug} ${round}`,
        phase: 'Analyse',
        schema: REVIEW,
        isolation: 'worktree',
        agentType: 'dantotsu-reviewer',
      },
    );
    if (review === null) return settle({ isAccepted: false, reason: 'no review' });
    refused = listRefused(review);
    facts = listToPutRight(review);
    log(
      `${subject.slug}, round ${round}: ${refused.map((one) => one.checkpoint).join(' ') || 'accepted'}`,
    );
    if (refused.length === 0) return settle({ isAccepted: true });
  }
  return settle({ isAccepted: false, reason: 'refused three times', refused });
}

const stop = (station, details) => ({ outcome: 'stopped', station, ...details });

const groups = earlier.length > 0 ? earlier : await group();
if (groups === null) return stop('Group', { reason: 'no answer' });

phase('Analyse');
const work = {
  studied: (
    await Promise.all(
      groups.map((subject) => analyse(openFolder(subject), branch, subject.refused)),
    )
  ).flat(),
};
let head = branch;
let toRepair = [];
let toRemove = [];
const stuck = [];
const refusals = new Map();
const isGivenUp = ({ slug }) => refusals.get(slug) === REFUSALS;

function setAsideStuck(findReason) {
  const leaving = work.studied.flatMap((study) => {
    const reason = findReason(study);
    return reason === undefined ? [] : [{ ...study, isAccepted: false, reason }];
  });
  const slugs = new Set(leaving.map(({ subject }) => subject.slug));
  work.studied = work.studied.filter(({ subject }) => !slugs.has(subject.slug));
  stuck.push(...leaving);
  for (const { subject, reason } of leaving) log(`${subject.slug} set aside: ${reason}`);
  return leaving.map(({ subject }) => subject.piece);
}

setAsideStuck(({ isAccepted, reason }) => (isAccepted ? undefined : reason));

for (let round = 1; work.studied.length > 0; round += 1) {
  const pieces = work.studied.map(({ subject }) => subject.piece);
  const facts = work.studied.flatMap(({ subject, facts: wrong }) =>
    wrong.map((fact) => ({ piece: subject.piece, ...fact })),
  );

  phase('Implement');
  const built = await ask(
    `${COMMON}\n${startFrom(head)}\n\nImplement the accepted solutions of these pieces, correction and eradication, all of them in one line of commits: ${pieces.join(', ')}. Each holds its cause, its chosen option and the diff of its prototype. When two of them change the same code, keep what both ask. Follow docs/standards/ and write the dantotsu each piece asks for, from docs/dantotsus/_template.md. Give each solution commits of its own. Commit in your worktree, push nothing, and return your last commit in \`sha\`.
One solution never holds the others back. When you cannot build one, leave no line of it, name the slug of its folder and the reason in \`leftOut\`, and build the rest.${
      facts.length > 0 ? `\nPut these facts right in the pieces first:\n${show(facts)}` : ''
    }${
      toRepair.length > 0
        ? `\nThe tester refused this. Repair the cause of each point:\n${show(toRepair)}`
        : ''
    }${
      toRemove.length > 0
        ? `\nThese solutions were given up. Take their commits out and leave every other solution working: ${toRemove.join(', ')}`
        : ''
    }`,
    { label: `Implement ${round}`, phase: 'Implement', schema: WORK, isolation: 'worktree' },
  );
  if (built === null || built.status === 'blocked') {
    return stop('Implement', { reason: built ? built.blockedBy : 'no answer', stuck, sha: head });
  }
  head = built.sha;
  const reasons = new Map(built.leftOut.map(({ slug, reason }) => [slug, reason]));
  setAsideStuck(({ subject }) => reasons.get(subject.slug));
  if (work.studied.length === 0) break;

  phase('Test');
  const tested = work.studied.map(({ subject }) => subject);
  const verdicts = await ask(
    `${COMMON}\n${startFrom(head)} Commit nothing. ${GIVE_BACK}\n\nYou built none of this. Test and challenge each solution on commit ${head}, against the checkpoints of *Test*: ${tested.map(({ piece }) => piece).join(', ')}. Replay the gestures of each piece on the version its chain shows failing and on ${head}, plant each defect again in another file and in another application, and look for the way through it.
Put the pictures and the final diffs beside each piece, name them in it, and check it with \`pnpm exec tsx scripts/kaizen/kaizen-page.ts check <piece>\`.
For each one, \`sendBackTo\` is \`nobody\` when every checkpoint holds, \`implementation\` when the code misses the accepted solution, \`cause\` when the solution is in place and the defect still finds a way.`,
    {
      label: `Test ${round}`,
      phase: 'Test',
      schema: record(
        Object.fromEntries(
          tested.map(({ slug }) => [
            slug,
            record({
              checkpoints: grades(TEST),
              sendBackTo: { type: 'string', enum: ['nobody', 'implementation', 'cause'] },
            }),
          ]),
        ),
      ),
      isolation: 'worktree',
    },
  );
  if (verdicts === null) return stop('Test', { reason: 'no answer', stuck, sha: head });

  const refused = tested
    .map((subject) => ({
      subject,
      sendBackTo: verdicts[subject.slug].sendBackTo,
      broken: listBroken(verdicts[subject.slug].checkpoints, TEST),
    }))
    .filter(({ sendBackTo, broken }) => sendBackTo !== 'nobody' || broken.length > 0);
  log(`Test, round ${round}: ${refused.length} of ${tested.length} refused`);
  if (refused.length === 0) {
    return {
      outcome: 'ready-for-the-operator',
      sha: head,
      pieces: tested.map(({ piece }) => piece),
      stuck,
    };
  }

  for (const { subject } of refused) {
    refusals.set(subject.slug, (refusals.get(subject.slug) ?? 0) + 1);
  }
  toRemove = setAsideStuck(({ subject }) =>
    isGivenUp(subject) ? 'refused three times by the tester' : undefined,
  );
  const open = refused.filter(({ subject }) => !isGivenUp(subject));
  const again = open.filter(({ sendBackTo }) => sendBackTo === 'cause');
  const backToCause = new Set(again.map(({ subject }) => subject.slug));
  if (again.length > 0) phase('Analyse');
  const reopened = await Promise.all(
    again.map(({ subject, broken }) => analyse(subject, head, broken)),
  );
  work.studied = [
    ...work.studied.filter(({ subject }) => !backToCause.has(subject.slug)),
    ...reopened.flat(),
  ];
  toRemove.push(...setAsideStuck(({ isAccepted, reason }) => (isAccepted ? undefined : reason)));
  const removed = new Set(toRemove);
  toRepair = open
    .filter(({ subject }) => !removed.has(subject.piece))
    .map(({ subject, broken }) => ({ piece: subject.piece, broken }));
}

return stop('Every group', { reason: 'no solution is left', stuck, sha: head });
