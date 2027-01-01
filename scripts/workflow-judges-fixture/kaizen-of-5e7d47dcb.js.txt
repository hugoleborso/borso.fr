export const meta = {
  name: 'kaizen',
  description: 'Analyse one defect to its root cause, with a reviewer after each station',
  whenToUse:
    'One defect to understand before any fix. Pass { slug, defect, evidence, operatorWords, branch, workDir } as args. It writes no product code and ends on the piece the page is built from.',
  phases: [
    { title: 'Facts', detail: 'what the user did and saw, replayed, then reviewed' },
    { title: 'Causes', detail: 'the causal chain down to a condition of work, then reviewed' },
    { title: 'Solutions', detail: 'options run on the defect, then reviewed' },
    { title: 'Page', detail: 'the words of the page, then read by someone who knows nothing' },
  ],
};

const input = args || {};
const {
  slug = '',
  defect = '',
  evidence = '',
  operatorWords = [],
  branch = '',
  workDir = '',
} = input;
if ([slug, defect, branch, workDir].includes('')) {
  return { outcome: 'not-ready', reason: 'Pass slug, defect, branch and workDir.' };
}

const ROUNDS = 3;
const STANDARD = '.claude/skills/dantotsu/standard.md';
const STATIONS = '.claude/skills/dantotsu/stations.md';

const PIECE = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['done', 'blocked'] },
    summary: { type: 'string' },
    blockedBy: { type: 'string' },
  },
  required: ['status', 'summary'],
};
const REVIEW = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['PASS', 'REFUSED'] },
    refused: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          line: { type: 'string', description: 'the line of the piece, quoted' },
          rule: { type: 'string', description: 'the rule of stations.md it breaks' },
          ask: { type: 'string', description: 'the question the author must answer' },
        },
        required: ['line', 'rule', 'ask'],
      },
    },
  },
  required: ['verdict', 'refused'],
};

const COMMON = `Defect: ${defect}
Evidence known so far: ${evidence}
What the operator said, his words win over everything else:
${operatorWords.map((words) => `- « ${words} »`).join('\n')}

Your worktree starts on main, not on this session's branch ${branch}. Before you read or change anything, run \`git reset --hard ${branch}\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to that branch's log.
Claude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. Run each git command alone on its line, and put multi-step work in a script file you run with \`bash <file>\`.
Keep each Bash call to one or two reads. Write every file inside ${workDir}, never in the repository, and commit nothing. Production is read only: SELECT, get, list and describe calls, never a write, a deploy or a load test against it.
Read whole, first: ${STATIONS}, then ${STANDARD}.`;

const STATION = [
  {
    title: 'Facts',
    file: '1-facts.md',
    work: 'Write station 1. Go and see: the traces, the logs, the metrics, the database, the version that was live, and the screen replayed locally with scripts/dev-server.sh. Save each picture and each raw answer beside the file and name it in the text. Return blocked only when no path you have reaches the fact, and name the paths tried.',
    judge:
      'Replay the timeline in your head gesture by gesture and say where you had to guess. Rerun two of its measures.',
  },
  {
    title: 'Causes',
    file: '2-causes.md',
    work: 'Write station 2 from the facts: the drawing of the causal chain, each node with its actual and expected value and its source, then the root and the belief behind it. Read the code at the version that failed, the commit that wrote it, its spec and its session. Read the documentation or the source of the platform or library that took part. Prove the root by a replay outside production where that alone changes. Write no solution.',
    judge:
      'Read each « because » aloud and refuse any that is the absence of a solution. Ask why once more under the root. List up to eight other ways the same belief can show, each one a case that can be run, in `ways`, at the end of your review file.',
  },
  {
    title: 'Solutions',
    file: '3-solutions.md',
    work: 'Write station 3 from the causes and from the ways its review lists. Build each option in your worktree as a prototype, run it on the defect and on each way, and keep its diff as a file in the work folder. Search what the installed libraries, the platform and large products offer, and open the pages. Write the correction and the eradication as two sections, each with its diff cut from the prototype, its measured impact and its cost. Ship nothing.',
    judge:
      'Refuse a correction that hides the problem, an eradication that a new screen or a new application escapes, and any case of our own code left under what can still happen. Look for the simpler answer in the library already installed.',
  },
];

const paths = (count) => STATION.slice(0, count).map(({ file }) => `${workDir}/${file}`);

async function passStation({ title, file, work, judge, reviewer }, index) {
  phase(title);
  const piece = `${workDir}/${file}`;
  const read = paths(index).flatMap((path) => [path, `${path}.review.md`]);
  let review = null;
  for (let round = 1; round <= ROUNDS; round += 1) {
    const sentBack = review
      ? `The reviewer refused your piece. Answer each point in the piece itself, by going to see again and never by rewording:\n${JSON.stringify(review.refused, null, 1)}`
      : '';
    const written = await agent(
      `${COMMON}\nPieces already accepted, with their reviews: ${read.join(', ') || 'none'}.\n\n${work}\nWrite the piece at ${piece}. ${sentBack}`,
      { label: `${title} ${round}`, phase: title, schema: PIECE, isolation: 'worktree' },
    );
    if (written === null || written.status === 'blocked') {
      return {
        isAccepted: false,
        station: title,
        reason: written ? written.blockedBy : 'no answer',
      };
    }
    review = await agent(
      `${COMMON}\nPieces already accepted: ${read.join(', ') || 'none'}.\n\nYou did not write ${piece}. Judge it against the rules every station refuses and those of station ${index + 1}, strictly: one broken rule is REFUSED. ${judge} Say what is wrong and what to ask, never the answer. Write your review at ${piece}.review.md.`,
      {
        label: `Review ${title} ${round}`,
        phase: title,
        schema: REVIEW,
        isolation: 'worktree',
        ...reviewer,
      },
    );
    if (review === null) return { isAccepted: false, station: title, reason: 'no review' };
    log(`${title}, round ${round}: ${review.verdict}, ${review.refused.length} refused`);
    if (review.verdict === 'PASS') return { isAccepted: true };
  }
  return {
    isAccepted: false,
    station: title,
    reason: 'refused three times',
    refused: review.refused,
  };
}

const EXPERT = { agentType: 'dantotsu-reviewer' };
for (const [index, station] of STATION.entries()) {
  const result = await passStation({ ...station, reviewer: EXPERT }, index);
  if (!result.isAccepted) return { outcome: 'stopped', ...result, pieces: paths(index + 1) };
}

const page = await passStation(
  {
    title: 'Page',
    file: '4-page.md',
    work: 'Write station 4 in French, for a phone: the words of the tabs Problème, Cause, Correction and Éradication of .claude/skills/after-task-kaizen/page.md, with the picture and the snippet each one shows, named by path, lines and commit. Add nothing the accepted pieces do not hold.',
    judge:
      'Read 4-page.md before anything else. Write what you understood of the gesture, the cause, the correction and the eradication, then compare with the accepted pieces. A difference, or a sentence read twice, is REFUSED.',
    reviewer: {},
  },
  STATION.length,
);
return {
  outcome: page.isAccepted ? 'ready-for-the-operator' : 'stopped',
  ...page,
  pieces: [...paths(STATION.length), `${workDir}/4-page.md`],
};
