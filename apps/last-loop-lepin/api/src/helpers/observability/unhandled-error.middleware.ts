import { buildUnhandledErrorAnswer } from '@borso/shared/observability/unhandled-error';
import { reportUnhandledError } from './error-reporting.adapter';

export const answerUnhandledError = buildUnhandledErrorAnswer(reportUnhandledError);
