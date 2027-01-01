import {
  isConfiguredText,
  type ReportingProject,
  selectReportingProject,
} from '../error-reporting.core';

const API_PATH_PREFIX = '/api/';

const TRAILING_SLASHES = /\/+$/;

const REGULAR_EXPRESSION_SYNTAX = /[.*+?^${}()|[\]\\/]/g;

export interface BrowserReportingInputs {
  readonly dsn: unknown;
  readonly stage: unknown;
  readonly apiBase: unknown;
  readonly pageOrigin: string;
}

export interface BrowserReportingSettings extends ReportingProject {
  readonly tracePropagationTargets: readonly RegExp[];
}

function escapeForRegularExpression(text: string): string {
  return text.replace(REGULAR_EXPRESSION_SYNTAX, '\\$&');
}

function selectApiOrigin(apiBase: unknown, pageOrigin: string): string {
  return isConfiguredText(apiBase) ? apiBase.replace(TRAILING_SLASHES, '') : pageOrigin;
}

function selectTracePropagationTargets(apiBase: unknown, pageOrigin: string): readonly RegExp[] {
  if (apiBase === null) return [];
  const apiOrigin = selectApiOrigin(apiBase, pageOrigin);
  return [new RegExp(`^${escapeForRegularExpression(`${apiOrigin}${API_PATH_PREFIX}`)}`)];
}

// @FollowsBlueprint core-decision
export function selectBrowserReportingSettings(
  inputs: BrowserReportingInputs,
): BrowserReportingSettings | undefined {
  const project = selectReportingProject(inputs.dsn, inputs.stage);
  if (project === undefined) return undefined;
  return {
    ...project,
    tracePropagationTargets: selectTracePropagationTargets(inputs.apiBase, inputs.pageOrigin),
  };
}
