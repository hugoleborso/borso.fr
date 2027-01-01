import { buildUnhandledErrorAnswer } from '@borso/shared/observability/unhandled-error';
import { reportUnexpectedFailure } from './error-reporting.adapter';

export const answerUnhandledError = buildUnhandledErrorAnswer(reportUnexpectedFailure);
