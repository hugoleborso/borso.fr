import { type JSX, lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route } from 'react-router-dom';
import { AppShell } from './components/organisms/AppShell';
import { FOCUS_PATH } from './components/organisms/focus-choice.core';
import { LEARNINGS_PATH } from './components/organisms/learning-board.core';
import { PROPOSALS_PATH } from './components/organisms/proposal-board.core';
import { RequireSession } from './components/organisms/RequireSession';
import { TracedRoutes } from './observability/error-reporting.adapter';
import { ROUTINE_RUN_LIST_PATH } from './lib/routine-run.core';
import { TALK_PATH } from './lib/talk-to-talos.core';
import {
  BRAIN_ROUTE,
  buildTodoListHref,
  COMMITMENT_LIST_ROUTE,
  TODO_LIST_ROUTES,
} from './lib/wikilinks.core';
import {
  loadBrainEntryPage,
  loadBrainPage,
  loadCommitmentDetailPage,
  loadCommitmentsPage,
  loadConsentPage,
  loadDraftPage,
  loadDraftsPage,
  loadFocusPage,
  loadGraphPage,
  loadHistoryPage,
  loadLearningsPage,
  loadLoginPage,
  loadPastBriefPage,
  loadProposalPage,
  loadProposalsPage,
  loadRecurringTasksPage,
  loadRelationsPage,
  loadRoutineRunsPage,
  loadSettingsPage,
  loadTalkPage,
  loadTodayPage,
  loadTodoDetailPage,
  loadTodosPage,
  loadWeeklyReviewPage,
} from './screen-loaders.setup';

const LoginPage = lazy(async () => ({ default: (await loadLoginPage()).LoginPage }));
const ConsentPage = lazy(async () => ({ default: (await loadConsentPage()).ConsentPage }));
const TodayPage = lazy(async () => ({ default: (await loadTodayPage()).TodayPage }));
const TodosPage = lazy(async () => ({ default: (await loadTodosPage()).TodosPage }));
const ProposalsPage = lazy(async () => ({ default: (await loadProposalsPage()).ProposalsPage }));
const ProposalPage = lazy(async () => ({ default: (await loadProposalPage()).ProposalPage }));
const LearningsPage = lazy(async () => ({ default: (await loadLearningsPage()).LearningsPage }));
const CommitmentsPage = lazy(async () => ({
  default: (await loadCommitmentsPage()).CommitmentsPage,
}));
const TodoDetailPage = lazy(async () => ({
  default: (await loadTodoDetailPage()).TodoDetailPage,
}));
const CommitmentDetailPage = lazy(async () => ({
  default: (await loadCommitmentDetailPage()).CommitmentDetailPage,
}));
const BrainPage = lazy(async () => ({ default: (await loadBrainPage()).BrainPage }));
const BrainEntryPage = lazy(async () => ({
  default: (await loadBrainEntryPage()).BrainEntryPage,
}));
const GraphPage = lazy(async () => ({ default: (await loadGraphPage()).GraphPage }));
const FocusPage = lazy(async () => ({ default: (await loadFocusPage()).FocusPage }));
const RoutineRunsPage = lazy(async () => ({
  default: (await loadRoutineRunsPage()).RoutineRunsPage,
}));
const TalkPage = lazy(async () => ({ default: (await loadTalkPage()).TalkPage }));
const SettingsPage = lazy(async () => ({ default: (await loadSettingsPage()).SettingsPage }));
const RelationsPage = lazy(async () => ({ default: (await loadRelationsPage()).RelationsPage }));
const RecurringTasksPage = lazy(async () => ({
  default: (await loadRecurringTasksPage()).RecurringTasksPage,
}));
const DraftsPage = lazy(async () => ({ default: (await loadDraftsPage()).DraftsPage }));
const DraftPage = lazy(async () => ({ default: (await loadDraftPage()).DraftPage }));
const HistoryPage = lazy(async () => ({ default: (await loadHistoryPage()).HistoryPage }));
const PastBriefPage = lazy(async () => ({ default: (await loadPastBriefPage()).PastBriefPage }));
const WeeklyReviewPage = lazy(async () => ({
  default: (await loadWeeklyReviewPage()).WeeklyReviewPage,
}));

export function App(): JSX.Element {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <TracedRoutes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/oauth/consent" element={<ConsentPage />} />
          <Route element={<RequireSession />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<TodayPage />} />
              <Route path={FOCUS_PATH} element={<FocusPage />} />
              <Route path={TODO_LIST_ROUTES.main} element={<TodosPage />} />
              <Route
                path={TODO_LIST_ROUTES.work}
                element={<Navigate to={buildTodoListHref('work')} replace />}
              />
              <Route path={PROPOSALS_PATH} element={<ProposalsPage />} />
              <Route path={`${PROPOSALS_PATH}/:slug`} element={<ProposalPage />} />
              <Route path={LEARNINGS_PATH} element={<LearningsPage />} />
              <Route
                path={`${TODO_LIST_ROUTES.main}/:id`}
                element={<TodoDetailPage list="main" />}
              />
              <Route
                path={`${TODO_LIST_ROUTES.work}/:id`}
                element={<TodoDetailPage list="work" />}
              />
              <Route path={COMMITMENT_LIST_ROUTE} element={<CommitmentsPage />} />
              <Route path={`${COMMITMENT_LIST_ROUTE}/*`} element={<CommitmentDetailPage />} />
              <Route path="/relations" element={<RelationsPage />} />
              <Route path="/recurring" element={<RecurringTasksPage />} />
              <Route path="/drafts" element={<DraftsPage />} />
              <Route path="/drafts/:slug" element={<DraftPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/history/briefs/:date" element={<PastBriefPage />} />
              <Route path="/history/reviews/:week" element={<WeeklyReviewPage />} />
              <Route path={BRAIN_ROUTE} element={<BrainPage />} />
              <Route path="/brain/graph" element={<GraphPage />} />
              <Route path="/brain/page/*" element={<BrainEntryPage />} />
              <Route path={ROUTINE_RUN_LIST_PATH} element={<RoutineRunsPage />} />
              <Route path={TALK_PATH} element={<TalkPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </TracedRoutes>
      </Suspense>
    </BrowserRouter>
  );
}
