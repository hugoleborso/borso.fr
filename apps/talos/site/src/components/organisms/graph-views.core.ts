export type GraphView = 'around' | 'neglected' | 'topics' | 'week';

export const GRAPH_VIEWS: readonly GraphView[] = ['around', 'neglected', 'topics', 'week'];

export const GRAPH_PATH = '/brain/graph';

const VIEW_PARAMETER = 'view';
const FOCUS_PARAMETER = 'focus';

export interface GraphAddress {
  readonly view: GraphView;
  readonly focus: string | null;
}

function isGraphView(value: string | null): value is GraphView {
  return GRAPH_VIEWS.some((view) => view === value);
}

// @FollowsBlueprint core-view-intent
export function readGraphAddress(parameters: URLSearchParams): GraphAddress {
  const view = parameters.get(VIEW_PARAMETER);
  const focus = parameters.get(FOCUS_PARAMETER);
  return {
    view: isGraphView(view) ? view : 'around',
    focus: focus === '' ? null : focus,
  };
}

export function buildGraphHref(view: GraphView, focus: string | null): string {
  const parameters = new URLSearchParams({ [VIEW_PARAMETER]: view });
  if (focus !== null) parameters.set(FOCUS_PARAMETER, focus);
  return `${GRAPH_PATH}?${parameters.toString()}`;
}
