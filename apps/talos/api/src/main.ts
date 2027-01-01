import { selectErrorReportingSettings } from '@borso/shared/observability/error-reporting';
import { handle } from '@hono/aws-lambda';
import { createApp } from './app';
import { startErrorReporting } from './helpers/observability/error-reporting.adapter';
import { readErrorReportingInputs } from '@borso/shared/observability/error-reporting-inputs';

startErrorReporting(selectErrorReportingSettings({ ...readErrorReportingInputs(), stage: 'prod' }));

const app = createApp();

// @FollowsBlueprint api-lambda-entrypoint
export const handler = handle(app);
