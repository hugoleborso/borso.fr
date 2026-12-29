import type { Context, ErrorHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { readChangeConflict } from '@borso/shared/persistence/database/change-conflict';
import { reportUnhandledError } from './error-reporting.adapter';
import { addWideEventFields } from '@borso/shared/observability/wide-event';

const CONFLICT_STATUS = 409;

const INTERNAL_SERVER_ERROR_STATUS = 500;
const INTERNAL_SERVER_ERROR_BODY = 'Internal Server Error';

type ReportFailure = (error: unknown) => void;

export function buildUnhandledErrorAnswer(reportFailure: ReportFailure): ErrorHandler {
  return (error: Error, context: Context): Response => {
    if (error instanceof HTTPException) {
      const refusal = error.getResponse();
      return context.newResponse(refusal.body, refusal);
    }
    const conflict = readChangeConflict(error);
    if (conflict !== null) {
      addWideEventFields({ 'change.conflicting_fields': [...conflict.fields] });
      return context.json(conflict, CONFLICT_STATUS);
    }
    reportFailure(error);
    return context.text(INTERNAL_SERVER_ERROR_BODY, INTERNAL_SERVER_ERROR_STATUS);
  };
}

export const answerUnhandledError = buildUnhandledErrorAnswer(reportUnhandledError);
