// @FollowsBlueprint core-lookup-table
import { sessionTitleIsTheOperators } from './checks/session-title-is-the-operators.core.ts';
import type { Check, HookEvent } from './check.core.ts';
import { agentAfterRoute } from './checks/agent-after-route.core.ts';
import { agentRunsInWorktree } from './checks/agent-runs-in-worktree.core.ts';
import { agentWorkFolder } from './checks/agent-work-folder.core.ts';
import { apiChangeNeedsValidation } from './checks/api-change-needs-validation.core.ts';
import { unfinishedChecksAreNoVerdict } from './checks/unfinished-checks-are-no-verdict.core.ts';
import { featureIsFinished } from './checks/feature-is-finished.core.ts';
import { formatWrite } from './checks/format-write.core.ts';
import { ghPrCreate } from './checks/gh-pr-create.core.ts';
import {
  knowledgeTriggersAfterTool,
  knowledgeTriggersBeforeTool,
  knowledgeTriggersOnChangedFiles,
  knowledgeTriggersOnFailure,
} from './checks/knowledge-triggers.core.ts';
import { lintWrite } from './checks/lint-write.core.ts';
import { mergeDeploysProd } from './checks/merge-deploys-prod.core.ts';
import { mergeStrandsNoWork } from './checks/merge-strands-no-work.core.ts';
import { mockupBeforeNewScreen } from './checks/mockup-before-new-screen.core.ts';
import { mockupCopy } from './checks/mockup-copy.core.ts';
import { mockupReadsVisualRules } from './checks/mockup-reads-visual-rules.core.ts';
import { noBroadKill } from './checks/no-broad-kill.core.ts';
import { noDiscardingReset } from './checks/no-discarding-reset.core.ts';
import { noHandDrawnArt } from './checks/no-hand-drawn-art.core.ts';
import { hookNamesAreOffered } from './checks/hook-names-are-offered.core.ts';
import { kaizenJudgesOpenIssues } from './checks/kaizen-judges-open-issues.core.ts';
import { kaizenSweepIsSeeded } from './checks/kaizen-sweep-is-seeded.core.ts';
import { noRelayedMergeClearance } from './checks/no-relayed-merge-clearance.core.ts';
import { noSharedCheckoutSwitch } from './checks/no-shared-checkout-switch.core.ts';
import { noSwallowedPush } from './checks/no-swallowed-push.core.ts';
import { noTestDoubleDash } from './checks/no-test-double-dash.core.ts';
import { noWholeBrowserSuite } from './checks/no-whole-browser-suite.core.ts';
import { npxRunsPnpmExec } from './checks/npx-runs-pnpm-exec.core.ts';
import { notificationGetsNoReply } from './checks/notification-gets-no-reply.core.ts';
import { onePullRequestPerSession } from './checks/one-pull-request-per-session.core.ts';
import { parentWritesFirst } from './checks/parent-writes-first.core.ts';
import { screenFits } from './checks/screen-fits.core.ts';
import { screensShown } from './checks/screens-shown.core.ts';
import { screenshotPageHealth } from './checks/screenshot-page-health.core.ts';
import { sessionEnv } from './checks/session-env.core.ts';
import { sessionStart } from './checks/session-start.core.ts';
import { specBriefRunsASkill } from './checks/spec-brief-runs-a-skill.core.ts';
import { subagentNoStaging } from './checks/subagent-no-staging.core.ts';
import { validationRunsAsItsAgent } from './checks/validation-runs-as-its-agent.core.ts';
import { worktreeAgentStartsOnBranch } from './checks/worktree-agent-starts-on-branch.core.ts';
import { worktreeDependencies } from './checks/worktree-dependencies.core.ts';

const GUARDS_BY_EVENT: Readonly<Record<HookEvent, readonly Check[]>> = {
  PreToolUse: [
    worktreeDependencies,
    mergeDeploysProd,
    ghPrCreate,
    apiChangeNeedsValidation,
    noBroadKill,
    noTestDoubleDash,
    noWholeBrowserSuite,
    noDiscardingReset,
    noSwallowedPush,
    npxRunsPnpmExec,
    noSharedCheckoutSwitch,
    subagentNoStaging,
    validationRunsAsItsAgent,
    knowledgeTriggersBeforeTool,
    noHandDrawnArt,
    mergeStrandsNoWork,
    onePullRequestPerSession,
    agentWorkFolder,
    agentRunsInWorktree,
    worktreeAgentStartsOnBranch,
    specBriefRunsASkill,
    noRelayedMergeClearance,
    parentWritesFirst,
    sessionTitleIsTheOperators,
    kaizenSweepIsSeeded,
    kaizenJudgesOpenIssues,
    mockupReadsVisualRules,
    mockupCopy,
  ],
  PostToolUse: [
    agentAfterRoute,
    mockupBeforeNewScreen,
    formatWrite,
    lintWrite,
    unfinishedChecksAreNoVerdict,
    knowledgeTriggersAfterTool,
    knowledgeTriggersOnChangedFiles,
    notificationGetsNoReply,
    screenshotPageHealth,
    screenFits,
  ],
  PostToolUseFailure: [knowledgeTriggersOnFailure, knowledgeTriggersOnChangedFiles],
  Stop: [screensShown, featureIsFinished],
  SessionStart: [sessionStart, sessionEnv],
};

export const CHECKS_BY_EVENT: Readonly<Record<HookEvent, readonly Check[]>> = {
  ...GUARDS_BY_EVENT,
  Stop: [...GUARDS_BY_EVENT.Stop, hookNamesAreOffered(Object.values(GUARDS_BY_EVENT).flat())],
};
