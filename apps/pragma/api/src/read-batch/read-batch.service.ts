import type { ReadBatch, ReadBatchAnswer } from '@domain/read-batch.core';
import {
  recordReadBatchSize,
  reportTaggedFailure,
} from '../helpers/observability/error-reporting.adapter';
import { buildItemRequest } from './read-batch.core';
import { addWideEventFields } from '@borso/shared/observability/wide-event';
import { selectRequestOutcome } from '@borso/shared/observability/wide-event-outcome';

export { parseJsonOrNull } from '../helpers/json/json.core';

const CONTENT_TYPE_HEADER = 'content-type';
const ETAG_HEADER = 'etag';

export const READ_BATCH_INVALID = 'read-batch-invalid';

export type RunRead = (request: Request) => Response | Promise<Response>;

export interface AnswerReadBatchParams {
  readonly batch: ReadBatch;
  readonly outerUrl: string;
  readonly outerHeaders: Headers;
  readonly runRead: RunRead;
}

// @FollowsBlueprint service-clock-injected
export async function answerReadBatch(params: AnswerReadBatchParams): Promise<ReadBatchAnswer> {
  recordReadBatchSize(params.batch.reads.length);
  const answers = await Promise.all(
    params.batch.reads.map(async (read) => {
      const response = await params.runRead(
        buildItemRequest(read, params.outerUrl, params.outerHeaders),
      );
      const etag = response.headers.get(ETAG_HEADER);
      return {
        status: response.status,
        contentType: response.headers.get(CONTENT_TYPE_HEADER),
        ...(etag === null ? {} : { etag }),
        body: await response.text(),
      };
    }),
  );
  addWideEventFields({
    'read_batch.outcomes': answers.map((answer) => selectRequestOutcome(answer.status)),
  });
  return { answers };
}

export function reportInvalidReadBatch(route: string): void {
  reportTaggedFailure({ name: READ_BATCH_INVALID, tags: { route } });
}
