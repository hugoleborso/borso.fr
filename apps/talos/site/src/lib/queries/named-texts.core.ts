import type { NamedPages, PageTitles } from '@domain/markdown-page.core';
import type { ReadyStep } from '@domain/todo.core';
import { nameLinkedPages, readTitleText } from '../plain-text.core';
import { selectPageLabel, selectPageName } from '../wikilinks.core';

function nameTitles<Key extends string, Item extends Readonly<Partial<Record<Key, string | null>>>>(
  item: Item,
  keys: readonly Key[],
  pageTitles: PageTitles | undefined,
): Item {
  const named = keys.flatMap((key): [string, string][] => {
    const title = item[key];
    return typeof title === 'string' ? [[key, readTitleText(title, pageTitles)]] : [];
  });
  return { ...item, ...Object.fromEntries(named) };
}

// @FollowsBlueprint core-view-projection
export function nameGraph<
  Node extends { readonly id: string; readonly title: string },
  Graph extends { readonly nodes: readonly Node[] },
>(graph: Graph & { readonly nodes: readonly Node[] }) {
  const pageTitles = Object.fromEntries(graph.nodes.map((node) => [node.id, node.title]));
  return { ...graph, nodes: graph.nodes.map((node) => nameTitles(node, ['title'], pageTitles)) };
}

interface CommitmentTexts extends NamedPages {
  readonly title: string;
  readonly action?: string;
  readonly counterpartName?: string;
}

export function nameCommitments<Commitment extends CommitmentTexts>(answer: {
  readonly items: readonly Commitment[];
}) {
  return {
    items: answer.items.map((commitment) =>
      nameTitles(commitment, ['title', 'action', 'counterpartName'], commitment.pageTitles),
    ),
  };
}

function nameReadyStep(ready: ReadyStep, pageTitles: PageTitles | undefined): ReadyStep {
  return {
    ...ready,
    recap: ready.recap === null ? null : nameLinkedPages(ready.recap, pageTitles),
  };
}

interface TodoTexts extends NamedPages {
  readonly text: string;
  readonly ready?: ReadyStep;
}

export function nameTodos<Todo extends TodoTexts>(answer: { readonly items: readonly Todo[] }) {
  return {
    items: answer.items.map((todo) => ({
      ...todo,
      text: nameLinkedPages(todo.text, todo.pageTitles),
      storedText: todo.text,
      ...(todo.ready === undefined ? {} : { ready: nameReadyStep(todo.ready, todo.pageTitles) }),
    })),
  };
}

interface Recipient {
  readonly name: string;
  readonly page?: string;
}

function nameRecipient(recipient: Recipient, pageTitles: PageTitles | undefined): Recipient {
  const { name, page } = recipient;
  const hasNoTitle = page !== undefined && pageTitles?.[page] === undefined;
  if (hasNoTitle && name === selectPageLabel(page)) {
    return { page, name: selectPageName(page) };
  }
  return nameTitles(recipient, ['name'], pageTitles);
}

interface DraftTexts extends NamedPages {
  readonly recipients: readonly Recipient[];
  readonly subject?: string;
  readonly body: string;
}

export function nameDrafts<Draft extends DraftTexts>(answer: { readonly items: readonly Draft[] }) {
  return {
    items: answer.items.map((draft) => ({
      ...draft,
      ...(draft.subject === undefined
        ? {}
        : { subject: nameLinkedPages(draft.subject, draft.pageTitles) }),
      recipients: draft.recipients.map((recipient) => nameRecipient(recipient, draft.pageTitles)),
      body: nameLinkedPages(draft.body, draft.pageTitles),
    })),
  };
}

interface ProposalTexts extends NamedPages {
  readonly title: string;
  readonly draft: string;
  readonly decisions: readonly string[];
}

export function nameProposal<Proposal extends ProposalTexts>(proposal: Proposal) {
  const { title, draft, decisions, pageTitles } = proposal;
  return {
    ...proposal,
    title: readTitleText(title, pageTitles),
    draft: nameLinkedPages(draft, pageTitles),
    decisions: decisions.map((decision) => nameLinkedPages(decision, pageTitles)),
  };
}

export function nameProposals<Proposal extends ProposalTexts>(proposals: readonly Proposal[]) {
  return proposals.map((proposal) => nameProposal(proposal));
}

interface TitledTexts {
  readonly title: string;
  readonly why?: string | null;
  readonly reason?: string | null;
  readonly what?: string;
}

function nameTitledItems<Item extends TitledTexts>(
  items: readonly Item[],
  pageTitles: PageTitles | undefined,
): Item[] {
  return items.map((item) => nameTitles(item, ['title', 'why', 'reason', 'what'], pageTitles));
}

export function nameFocus<Item extends TitledTexts, Focus extends NamedPages>(
  focus: Focus & { readonly items: readonly Item[] },
) {
  return { ...focus, items: nameTitledItems(focus.items, focus.pageTitles) };
}

export function nameTopics<Topic extends TitledTexts, Topics extends NamedPages>(
  answer: Topics & { readonly topics: readonly Topic[] },
) {
  return { ...answer, topics: nameTitledItems(answer.topics, answer.pageTitles) };
}

export function nameRecurringTasks<Task extends TitledTexts, Tasks extends NamedPages>(
  answer: Tasks & { readonly tasks: readonly Task[] },
) {
  return { ...answer, tasks: nameTitledItems(answer.tasks, answer.pageTitles) };
}

export function nameBirthdays<Birthday extends TitledTexts, Digest extends NamedPages>(
  digest: Digest & { readonly birthdays: readonly Birthday[] },
) {
  return { ...digest, birthdays: nameTitledItems(digest.birthdays, digest.pageTitles) };
}

export function nameLatePages<Page extends TitledTexts, Freshness extends NamedPages>(
  freshness: Freshness & { readonly pages: readonly Page[] },
) {
  return { ...freshness, pages: nameTitledItems(freshness.pages, freshness.pageTitles) };
}

export function nameReviews<Review extends TitledTexts, History extends NamedPages>(
  history: History & { readonly reviews: readonly Review[] },
) {
  return { ...history, reviews: nameTitledItems(history.reviews, history.pageTitles) };
}

export function nameReview<Review extends NamedPages & { readonly title: string }>(review: Review) {
  return { ...review, title: readTitleText(review.title, review.pageTitles) };
}

interface PlanTexts {
  readonly meetings: readonly TitledTexts[];
}

export function nameDayPlan<Plan extends PlanTexts>(
  answer: NamedPages & { readonly plan: Plan | null },
) {
  const { plan, pageTitles } = answer;
  if (plan === null) return { ...answer, plan };
  const meetings: Plan['meetings'][number][] = nameTitledItems(plan.meetings, pageTitles);
  return { ...answer, plan: { ...plan, meetings } };
}

interface WeekDayTexts {
  readonly evening: string | null;
  readonly sport: string | null;
}

interface WeekTexts {
  readonly advice: string | null;
  readonly days: readonly WeekDayTexts[];
}

export function nameWeekLoad<Week extends WeekTexts>(
  answer: NamedPages & { readonly week: Week | null },
) {
  const { week, pageTitles } = answer;
  if (week === null) return { ...answer, week };
  const days: Week['days'][number][] = week.days.map((day) =>
    nameTitles(day, ['evening', 'sport'], pageTitles),
  );
  return { ...answer, week: { ...nameTitles(week, ['advice'], pageTitles), days } };
}
