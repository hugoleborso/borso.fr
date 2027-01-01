const REPORTING_STAGES = ['preview', 'integ', 'prod'] as const;

const TRACE_SAMPLE_RATE = 1;

type ReportingStage = (typeof REPORTING_STAGES)[number];

export interface ErrorReportingInputs {
  readonly dsn: unknown;
  readonly stage: unknown;
  readonly release: unknown;
}

export interface ReportingProject {
  readonly dsn: string;
  readonly environment: ReportingStage;
  readonly tracesSampleRate: number;
}

export interface ErrorReportingSettings extends ReportingProject {
  readonly release?: string;
}

function isReportingStage(stage: unknown): stage is ReportingStage {
  return REPORTING_STAGES.some((reportingStage) => reportingStage === stage);
}

export function isConfiguredText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

export function selectReportingProject(dsn: unknown, stage: unknown): ReportingProject | undefined {
  if (!isConfiguredText(dsn) || !isReportingStage(stage)) return undefined;
  return { dsn, environment: stage, tracesSampleRate: TRACE_SAMPLE_RATE };
}

// @FollowsBlueprint core-decision
export function selectErrorReportingSettings(
  inputs: ErrorReportingInputs,
): ErrorReportingSettings | undefined {
  const project = selectReportingProject(inputs.dsn, inputs.stage);
  if (project === undefined) return undefined;
  return isConfiguredText(inputs.release) ? { ...project, release: inputs.release } : project;
}
